import type {
  TeamCallback,
  TeamNotification,
  TeamOrder,
  TeamOrderStatus,
  TeamPrescription,
} from '../data/equipeData'
import { formatFcfa, type PlacedOrder } from '../data/orderTypes'
import type { ProformaInvoiceData } from '../data/proformaTypes'

export interface TeamMemberSession {
  id: string
  name: string
  role: string
  phone: string
  isManager?: boolean
}

export interface LiveBoutiqueSyncState {
  updatedAt: number
  orders: TeamOrder[]
  prescriptions: TeamPrescription[]
  callbacks: TeamCallback[]
  notifications: TeamNotification[]
  proformas: ProformaInvoiceData[]
  activeClientProforma: ProformaInvoiceData | null
}

const TEAM_TOKEN_KEY = 'fila_team_bearer_v1'
const TEAM_MEMBER_KEY = 'fila_team_member_v1'
const CLIENT_DOSSIER_TOKEN_KEY = 'fila_client_dossier_token_v1'

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host.endsWith('.vercel.app')) {
      return 'https://fila-optique-en-ligne.vercel.app'
    }
  }
  return ''
}

export function getTeamAuthToken(): string {
  if (typeof window === 'undefined') return ''
  return window.sessionStorage.getItem(TEAM_TOKEN_KEY) || ''
}

export function getStoredTeamMember(): TeamMemberSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(TEAM_MEMBER_KEY)
    return raw ? (JSON.parse(raw) as TeamMemberSession) : null
  } catch {
    return null
  }
}

export function clearTeamSessionStorage() {
  if (typeof window === 'undefined') return
  window.sessionStorage.removeItem(TEAM_TOKEN_KEY)
  window.sessionStorage.removeItem(TEAM_MEMBER_KEY)
  window.sessionStorage.removeItem('fila_equipe_auth')
}

export async function loginTeamServer(
  phone: string,
  password: string,
): Promise<{ ok: true; member: TeamMemberSession } | { ok: false; error: string }> {
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/team-auth`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password }),
    })
    const json = (await resp.json().catch(() => null)) as {
      ok?: boolean
      token?: string
      member?: TeamMemberSession
      error?: string
    } | null

    if (!resp.ok || !json?.ok || !json.token || !json.member) {
      return {
        ok: false,
        error: json?.error || 'Téléphone ou mot de passe incorrect.',
      }
    }

    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(TEAM_TOKEN_KEY, json.token)
      window.sessionStorage.setItem(TEAM_MEMBER_KEY, JSON.stringify(json.member))
    }
    return { ok: true, member: json.member }
  } catch {
    return {
      ok: false,
      error: 'Impossible de joindre le serveur d’authentification. Réessayez.',
    }
  }
}

export async function verifyTeamSessionServer(): Promise<TeamMemberSession | null> {
  const token = getTeamAuthToken()
  if (!token) return null
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/team-auth`, {
      method: 'GET',
      credentials: 'include',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!resp.ok) {
      clearTeamSessionStorage()
      return null
    }
    const json = (await resp.json()) as { authenticated?: boolean; member?: TeamMemberSession }
    if (json.authenticated && json.member) {
      window.sessionStorage.setItem(TEAM_MEMBER_KEY, JSON.stringify(json.member))
      return json.member
    }
    clearTeamSessionStorage()
    return null
  } catch {
    return getStoredTeamMember()
  }
}

export async function logoutTeamServer(): Promise<void> {
  clearTeamSessionStorage()
  try {
    await fetch(`${getApiBaseUrl()}/api/team-auth`, {
      method: 'DELETE',
      credentials: 'include',
    })
  } catch {
    // ignore
  }
}

export function getOrCreateClientDossierToken(): string {
  if (typeof window === 'undefined') return ''
  let tok = window.localStorage.getItem(CLIENT_DOSSIER_TOKEN_KEY) || ''
  if (!tok || tok.length < 16) {
    const bytes = new Uint8Array(18)
    crypto.getRandomValues(bytes)
    tok = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    window.localStorage.setItem(CLIENT_DOSSIER_TOKEN_KEY, tok)
  }
  return tok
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

export function cleanLegacyTestLocalStorage() {
  if (typeof window === 'undefined') return
  const MIGRATION_KEY = 'fila_optique_clean_migration_v4'
  if (window.localStorage.getItem(MIGRATION_KEY) === 'done') return

  const legacyKeys = [
    'fila_optique_live_sync_v1',
    'fila_optique_live_sync_v2',
    'fila_optique_proformas_v1',
    'fila_optique_proformas_v2',
    'fila_optique_active_client_proforma_v1',
    'fila_optique_active_client_proforma_v2',
    'fila_optique_invoices_list_v1',
    'fila_optique_invoices_list_v2',
    'fila_optique_client_invoice_v1',
    'fila_optique_client_invoice_v2',
    'fila_optique_gemini_api_key',
  ]
  for (const k of legacyKeys) {
    window.localStorage.removeItem(k)
  }
  window.localStorage.setItem(MIGRATION_KEY, 'done')
}

export async function fetchAuthorizedRxPhotoBlobUrl(photoPath: string): Promise<string | null> {
  if (!photoPath) return null
  if (photoPath.startsWith('data:image/')) return photoPath
  const token = getTeamAuthToken()
  if (!token) return null
  const fullUrl = photoPath.startsWith('http')
    ? photoPath
    : `${getApiBaseUrl()}${photoPath.startsWith('/') ? '' : '/'}${photoPath}`

  try {
    const resp = await fetch(fullUrl, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
      cache: 'no-store',
    })
    if (!resp.ok) return null
    const blob = await resp.blob()
    return URL.createObjectURL(blob)
  } catch {
    return null
  }
}

export async function fetchTeamLiveSync(): Promise<LiveBoutiqueSyncState | null> {
  const token = getTeamAuthToken()
  if (!token) return null
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/boutique-sync?t=${Date.now()}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
      cache: 'no-store',
    })
    if (resp.status === 401) {
      clearTeamSessionStorage()
      return null
    }
    if (!resp.ok) return null
    const remote = (await resp.json()) as Partial<LiveBoutiqueSyncState>
    return {
      updatedAt: remote.updatedAt ?? 0,
      orders: Array.isArray(remote.orders) ? remote.orders : [],
      prescriptions: Array.isArray(remote.prescriptions) ? remote.prescriptions : [],
      callbacks: Array.isArray(remote.callbacks) ? remote.callbacks : [],
      notifications: Array.isArray(remote.notifications) ? remote.notifications : [],
      proformas: Array.isArray(remote.proformas) ? remote.proformas : [],
      activeClientProforma: remote.activeClientProforma ?? null,
    }
  } catch {
    return null
  }
}

export async function fetchClientOwnProforma(): Promise<ProformaInvoiceData | null> {
  if (typeof window === 'undefined') return null
  const clientToken = window.localStorage.getItem(CLIENT_DOSSIER_TOKEN_KEY) || ''
  if (!clientToken || clientToken.length < 16) return null
  try {
    const resp = await fetch(
      `${getApiBaseUrl()}/api/boutique-sync?clientToken=${encodeURIComponent(clientToken)}&t=${Date.now()}`,
      { cache: 'no-store' },
    )
    if (!resp.ok) return null
    const json = (await resp.json()) as { activeClientProforma?: ProformaInvoiceData | null }
    return json.activeClientProforma ?? null
  } catch {
    return null
  }
}

async function postPublicClientEvent(payload: Record<string, unknown>): Promise<void> {
  try {
    await fetch(`${getApiBaseUrl()}/api/boutique-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    // ignore network outage
  }
}

async function postAuthenticatedTeamEvent(payload: Record<string, unknown>): Promise<boolean> {
  const token = getTeamAuthToken()
  if (!token) return false
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/boutique-sync`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    })
    return resp.ok
  } catch {
    return false
  }
}

export async function uploadPrivatePrescriptionPhoto(dataUrl: string): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return ''
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/boutique-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upload-rx-photo', dataUrl }),
    })
    if (resp.ok) {
      const json = (await resp.json()) as { privateUrl?: string }
      if (json.privateUrl) return json.privateUrl
    }
  } catch {
    // ignore
  }
  return ''
}

export async function resetAllBoutiqueSyncData(): Promise<boolean> {
  return postAuthenticatedTeamEvent({ action: 'reset-all' })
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
    modelImage: primary?.frame.image ?? '/assets/cartier-soleil-ronde.webp',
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
      ...(order.shippingFee > 0 ? [{ label: 'Livraison Dakar (livreur)', amount: order.shippingFee }] : []),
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

  await postPublicClientEvent({
    action: 'add-order',
    order: { ...teamOrder, clientToken: getOrCreateClientDossierToken() },
    notification,
  })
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
  const clientToken = getOrCreateClientDossierToken()

  // Chiffre et stocke la photo d'ordonnance sur un stockage privé accessible uniquement par l'équipe
  const privatePhotoPath = params.previewUrl
    ? await uploadPrivatePrescriptionPhoto(params.previewUrl)
    : ''

  const teamRx: TeamPrescription & { clientToken?: string } = {
    id: rxId,
    orderId,
    clientToken,
    clientName: params.fullName || 'Client boutique',
    phone: params.phone || '77 000 00 00',
    receivedLabel: `Aujourd’hui, ${timeStr}`,
    frameName: params.frameName || 'Cartier carrée',
    framePrice: params.framePrice || 15000,
    status: 'À vérifier',
    photoUrl: privatePhotoPath,
    odSphere: 'À lire',
    odCylinder: '—',
    odAxis: '—',
    ogSphere: 'À lire',
    ogCylinder: '—',
    ogAxis: '—',
    pupillaryDistance: 'À lire',
    recommendedLens: 'Correcteurs antireflet',
    recommendedLensNote: 'Ordonnance reçue en ligne · lecture directe par l’opticien',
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

  await postPublicClientEvent({ action: 'add-prescription', prescription: teamRx, notification })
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

  await postPublicClientEvent({ action: 'add-callback', callback: teamCb, notification })
}

export async function syncAgentProformaToClient(proforma: ProformaInvoiceData): Promise<boolean> {
  return postAuthenticatedTeamEvent({ action: 'send-proforma', proforma })
}

export async function syncAgentOrderStatus(
  orderId: string,
  status: TeamOrderStatus,
): Promise<boolean> {
  return postAuthenticatedTeamEvent({ action: 'update-order-status', orderId, status })
}
