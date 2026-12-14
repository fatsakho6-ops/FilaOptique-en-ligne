import type {
  TeamCallback,
  TeamNotification,
  TeamOrder,
  TeamOrderStatus,
  TeamPrescription,
} from '../data/equipeData'
import { formatFcfa, type PlacedOrder } from '../data/orderTypes'
import type { ProformaInvoiceData } from '../data/proformaTypes'

export interface LiveBoutiqueSyncState {
  updatedAt: number
  orders: TeamOrder[]
  prescriptions: TeamPrescription[]
  callbacks: TeamCallback[]
  notifications: TeamNotification[]
  proformas: ProformaInvoiceData[]
  activeClientProforma: ProformaInvoiceData | null
}

const LOCAL_SYNC_KEY = 'fila_optique_live_sync_v2'

function getSyncEndpoint(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host.endsWith('.vercel.app')) {
      return 'https://fila-optique-en-ligne.vercel.app/api/boutique-sync'
    }
  }
  return '/api/boutique-sync'
}

function formatNowTime(): string {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${hh} h ${mm}`
}

function formatNowDateShort(): string {
  const now = new Date()
  const dd = String(now.getDate()).padStart(2, '0')
  const mo = String(now.getMonth() + 1).padStart(2, '0')
  const yyyy = now.getFullYear()
  return `${dd}/${mo}/${yyyy}`
}

function readLocalSync(): LiveBoutiqueSyncState {
  try {
    const raw = window.localStorage.getItem(LOCAL_SYNC_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LiveBoutiqueSyncState>
      return {
        updatedAt: parsed.updatedAt ?? 0,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : [],
        callbacks: Array.isArray(parsed.callbacks) ? parsed.callbacks : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        proformas: Array.isArray(parsed.proformas) ? parsed.proformas : [],
        activeClientProforma: parsed.activeClientProforma ?? null,
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    updatedAt: 0,
    orders: [],
    prescriptions: [],
    callbacks: [],
    notifications: [],
    proformas: [],
    activeClientProforma: null,
  }
}

function writeLocalSync(state: LiveBoutiqueSyncState) {
  try {
    window.localStorage.setItem(LOCAL_SYNC_KEY, JSON.stringify(state))
  } catch {
    // ignore quota errors
  }
}

async function postSyncEvent(payload: Record<string, unknown>): Promise<void> {
  try {
    await fetch(getSyncEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    // Local fallback already saved
  }
}

export async function fetchLiveBoutiqueSync(): Promise<LiveBoutiqueSyncState> {
  const local = readLocalSync()
  try {
    const resp = await fetch(`${getSyncEndpoint()}?t=${Date.now()}`, {
      cache: 'no-store',
    })
    if (!resp.ok) return local
    const remote = (await resp.json()) as Partial<LiveBoutiqueSyncState>
    const merged: LiveBoutiqueSyncState = {
      updatedAt: remote.updatedAt ?? local.updatedAt,
      orders: Array.isArray(remote.orders) ? remote.orders : local.orders,
      prescriptions: Array.isArray(remote.prescriptions)
        ? remote.prescriptions
        : local.prescriptions,
      callbacks: Array.isArray(remote.callbacks) ? remote.callbacks : local.callbacks,
      notifications: Array.isArray(remote.notifications)
        ? remote.notifications
        : local.notifications,
      proformas: Array.isArray(remote.proformas) ? remote.proformas : local.proformas,
      activeClientProforma: remote.activeClientProforma ?? local.activeClientProforma,
    }
    writeLocalSync(merged)
    return merged
  } catch {
    return local
  }
}

export async function syncClientOrderToTeam(order: PlacedOrder): Promise<void> {
  const primary = order.items[0]
  const timeStr = formatNowTime()
  const isDelivery = order.deliveryMode === 'livraison'
  const isPaidOnline = order.paymentMethod === 'wave' || order.paymentMethod === 'orange-money'
  const paymentMethodLabel =
    order.paymentMethod === 'wave'
      ? 'Wave'
      : order.paymentMethod === 'orange-money'
        ? 'Orange Money'
        : isDelivery
          ? 'À la livraison'
          : 'À la boutique'

  const modelName =
    order.items.length > 1
      ? `${primary?.frame.name ?? 'Monture'} (+${order.items.length - 1})`
      : (primary?.frame.name ?? 'Monture Fila Optique')

  const hasPrescription = order.items.some((i) => i.frame.type === 'Vue')

  const teamOrder: TeamOrder = {
    id: order.orderNumber,
    clientName: order.fullName,
    clientGender: 'F',
    phone: order.phone,
    address: isDelivery ? order.address : 'Retrait à la boutique · Pikine, en face Saf Bar',
    cityShort: isDelivery ? (order.address.split(',')[0]?.trim() || 'Dakar') : 'Pikine',
    dateShort: formatNowDateShort(),
    createdAtLabel: `aujourd’hui à ${timeStr}`,
    modelName,
    modelSubtitle: primary ? `${primary.frame.brand} · ${primary.frame.type}` : undefined,
    modelImage: primary?.frame.image ?? '/assets/cartier-soleil-ronde.png',
    hasPrescription,
    prescriptionStatus: hasPrescription ? 'À vérifier' : 'Sans ordonnance',
    reception: isDelivery ? 'Livraison' : 'Retrait boutique',
    status: 'nouvelle',
    paymentBadge: isPaidOnline ? `Payé · ${paymentMethodLabel}` : paymentMethodLabel,
    paymentMethodLabel,
    total: order.total,
    paidAmount: isPaidOnline ? order.total : 0,
    remainingAmount: isPaidOnline ? 0 : order.total,
    remainingLabel: isPaidOnline ? undefined : `À encaisser (${paymentMethodLabel})`,
    items: [
      ...order.items.map((it) => ({
        label: `${it.frame.name}${it.quantity > 1 ? ` × ${it.quantity}` : ''}`,
        subtitle: `${it.frame.brand} · ${it.frame.type}`,
        amount: it.frame.priceNumeric * it.quantity,
      })),
      ...(order.shippingFee > 0
        ? [{ label: 'Livraison Dakar', amount: order.shippingFee }]
        : []),
    ],
    isToday: true,
  }

  const notification: TeamNotification = {
    id: `notif-ord-${order.orderNumber}-${Date.now()}`,
    title: `Nouvelle commande · ${order.orderNumber}`,
    body: `${order.fullName} — ${modelName} (${formatFcfa(order.total)})`,
    timeLabel: `À l’instant (${timeStr})`,
    unread: true,
    kind: 'payment',
    targetSection: 'commandes',
    targetId: order.orderNumber,
  }

  const local = readLocalSync()
  local.orders = [teamOrder, ...local.orders.filter((o) => o.id !== teamOrder.id)]
  local.notifications = [notification, ...local.notifications]
  local.updatedAt = Date.now()
  writeLocalSync(local)

  await postSyncEvent({ action: 'add-order', order: teamOrder, notification })
}

export async function uploadPrescriptionPhotoToCloud(dataUrl: string): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return dataUrl
  }
  try {
    const resp = await fetch(getSyncEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upload-rx-photo', dataUrl }),
    })
    if (resp.ok) {
      const json = (await resp.json()) as { url?: string }
      if (json.url) return json.url
    }
  } catch {
    // Fallback to inline compressed Data URL if network hiccups
  }
  return dataUrl
}

export async function resetAllBoutiqueSyncData(): Promise<void> {
  const empty: LiveBoutiqueSyncState = {
    updatedAt: Date.now(),
    orders: [],
    prescriptions: [],
    callbacks: [],
    notifications: [],
    proformas: [],
    activeClientProforma: null,
  }
  writeLocalSync(empty)
  try {
    window.localStorage.removeItem('fila_optique_proformas_v2')
    window.localStorage.removeItem('fila_optique_active_client_proforma_v2')
    window.localStorage.removeItem('fila_optique_proformas_v1')
    window.localStorage.removeItem('fila_optique_active_client_proforma_v1')
  } catch {
    // ignore storage errors
  }
  await postSyncEvent({ action: 'reset-all' })
}

export async function syncClientPrescriptionToTeam(params: {
  fullName: string
  phone: string
  frameName: string
  framePrice: number
  quoteNumber: string
  previewUrl: string
}): Promise<TeamPrescription> {
  const timeStr = formatNowTime()
  const rxId = `rx-${Date.now()}`
  const orderId = params.quoteNumber || `D-${Math.floor(1030 + Math.random() * 890)}`

  // Upload real prescription photo to Vercel Blob so the optician sees the exact crisp image on any device!
  const permanentPhotoUrl = params.previewUrl
    ? await uploadPrescriptionPhotoToCloud(params.previewUrl)
    : ''

  const teamRx: TeamPrescription = {
    id: rxId,
    orderId,
    clientName: params.fullName || 'Client boutique',
    phone: params.phone || '77 000 00 00',
    receivedLabel: `Aujourd’hui, ${timeStr}`,
    frameName: params.frameName || 'Cartier carrée',
    framePrice: params.framePrice || 15000,
    status: 'À vérifier',
    photoUrl: permanentPhotoUrl,
    odSphere: 'À lire',
    odCylinder: '—',
    odAxis: '—',
    ogSphere: 'À lire',
    ogCylinder: '—',
    ogAxis: '—',
    pupillaryDistance: 'À lire',
    recommendedLens: 'Correcteurs antireflet',
    recommendedLensNote: 'Ordonnance reçue depuis la boutique en ligne · lisez la photo ci-dessus pour établir la proforma',
    clinicLabel: `Reçue en ligne · ${formatNowDateShort()}`,
    defaultLensPrice: 25000,
  }

  const notification: TeamNotification = {
    id: `notif-rx-${Date.now()}`,
    title: `Nouvelle ordonnance reçue`,
    body: `${teamRx.clientName} — ${teamRx.frameName} (${teamRx.phone})`,
    timeLabel: `À l’instant (${timeStr})`,
    unread: true,
    kind: 'prescription',
    targetSection: 'ordonnances',
    targetId: rxId,
  }

  const local = readLocalSync()
  local.prescriptions = [teamRx, ...local.prescriptions.filter((p) => p.id !== teamRx.id)]
  local.notifications = [notification, ...local.notifications]
  local.updatedAt = Date.now()
  writeLocalSync(local)

  await postSyncEvent({ action: 'add-prescription', prescription: teamRx, notification })
  return teamRx
}

export async function syncClientCallbackToTeam(params: {
  fullName: string
  phone: string
  moment: 'Matin' | 'Après-midi' | 'Soir'
  question: string
}): Promise<void> {
  const timeStr = formatNowTime()
  const cbId = `cb-${Date.now()}`

  const teamCb: TeamCallback = {
    id: cbId,
    clientName: params.fullName,
    phone: params.phone,
    requestedAtLabel: `Aujourd’hui, ${timeStr}`,
    moment: params.moment,
    question: params.question || 'Demande de conseil monture / verres',
    status: 'À rappeler',
    note: '',
  }

  const notification: TeamNotification = {
    id: `notif-cb-${Date.now()}`,
    title: `Nouvelle demande de rappel`,
    body: `${params.fullName} (${params.phone}) · ${params.moment}`,
    timeLabel: `À l’instant (${timeStr})`,
    unread: true,
    kind: 'callback',
    targetSection: 'rappels',
    targetId: cbId,
  }

  const local = readLocalSync()
  local.callbacks = [teamCb, ...local.callbacks.filter((c) => c.id !== teamCb.id)]
  local.notifications = [notification, ...local.notifications]
  local.updatedAt = Date.now()
  writeLocalSync(local)

  await postSyncEvent({ action: 'add-callback', callback: teamCb, notification })
}

export async function syncAgentProformaToClient(proforma: ProformaInvoiceData): Promise<void> {
  const local = readLocalSync()
  local.activeClientProforma = proforma
  local.proformas = [proforma, ...local.proformas.filter((p) => p.id !== proforma.id)]
  local.updatedAt = Date.now()
  writeLocalSync(local)

  await postSyncEvent({ action: 'send-proforma', proforma })
}

export async function syncAgentOrderStatus(
  orderId: string,
  status: TeamOrderStatus,
): Promise<void> {
  const local = readLocalSync()
  local.orders = local.orders.map((o) => (o.id === orderId ? { ...o, status } : o))
  local.updatedAt = Date.now()
  writeLocalSync(local)

  await postSyncEvent({ action: 'update-order-status', orderId, status })
}
