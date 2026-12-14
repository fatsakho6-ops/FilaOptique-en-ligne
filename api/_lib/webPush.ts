import { sendNotification, setVapidDetails, type PushSubscription } from 'web-push'
import { list, put } from '@vercel/blob'

const SUBS_BLOB_PATH = 'fila-optique-push-subs-v1.json'

export interface TeamPushSubRecord {
  endpoint: string
  subscription: PushSubscription
  memberId: string
  memberName: string
  memberRole: string
  origin: string
  createdAt: number
}

export interface ClientPushSubRecord {
  endpoint: string
  subscription: PushSubscription
  /** Numéro de commande ou référence devis uniquement — JAMAIS de numéro de téléphone */
  orderRef: string
  clientToken: string
  createdAt: number
}

interface PushSubscriptionsStore {
  updatedAt: number
  team: TeamPushSubRecord[]
  clients: ClientPushSubRecord[]
}

let memoryStore: PushSubscriptionsStore = {
  updatedAt: 0,
  team: [],
  clients: [],
}

function getVapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || ''
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || ''
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:contact@fila-optique.sn'
  return {
    publicKey,
    privateKey,
    subject,
    configured: Boolean(publicKey && privateKey),
  }
}

export function getPublicVapidInfo() {
  const cfg = getVapidConfig()
  return {
    publicKey: cfg.publicKey,
    configured: cfg.configured,
  }
}

function configureWebPush(): boolean {
  const cfg = getVapidConfig()
  if (!cfg.configured) return false
  try {
    setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey)
    return true
  } catch {
    return false
  }
}

async function loadSubsStore(): Promise<PushSubscriptionsStore> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return memoryStore
  }
  try {
    const { blobs } = await list({ prefix: SUBS_BLOB_PATH, limit: 5 })
    const exact = blobs.find((b) => b.pathname === SUBS_BLOB_PATH)
    if (!exact) return memoryStore
    const resp = await fetch(exact.url, { cache: 'no-store' })
    if (!resp.ok) return memoryStore
    const parsed = (await resp.json()) as Partial<PushSubscriptionsStore>
    memoryStore = {
      updatedAt: parsed.updatedAt ?? Date.now(),
      team: Array.isArray(parsed.team) ? parsed.team : [],
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
    }
    return memoryStore
  } catch {
    return memoryStore
  }
}

async function saveSubsStore(next: PushSubscriptionsStore): Promise<void> {
  next.updatedAt = Date.now()
  memoryStore = next
  if (!process.env.BLOB_READ_WRITE_TOKEN) return
  try {
    await put(SUBS_BLOB_PATH, JSON.stringify(next), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
    })
  } catch {
    // Non-blocking: ne jamais bloquer la boutique en cas d'erreur de sauvegarde push
  }
}

export async function upsertTeamPushSubscription(record: TeamPushSubRecord): Promise<void> {
  const store = await loadSubsStore()
  store.team = [record, ...store.team.filter((s) => s.endpoint !== record.endpoint)].slice(0, 30)
  await saveSubsStore(store)
}

export async function upsertClientPushSubscription(record: ClientPushSubRecord): Promise<void> {
  const store = await loadSubsStore()
  store.clients = [record, ...store.clients.filter((s) => s.endpoint !== record.endpoint)].slice(
    0,
    200,
  )
  await saveSubsStore(store)
}

export async function removePushSubscriptionByEndpoint(endpoint: string): Promise<void> {
  const store = await loadSubsStore()
  const before = store.team.length + store.clients.length
  store.team = store.team.filter((s) => s.endpoint !== endpoint)
  store.clients = store.clients.filter((s) => s.endpoint !== endpoint)
  if (store.team.length + store.clients.length !== before) {
    await saveSubsStore(store)
  }
}

export interface PushPayload {
  title: string
  body: string
  url: string
  tag: string
}

function isExpiredError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const status = (err as { statusCode?: number }).statusCode
  return status === 404 || status === 410
}

/**
 * Envoie une notification Web Push à tous les téléphones/postes abonnés de l'équipe.
 * Ne lève jamais d'erreur et nettoie automatiquement les abonnements expirés (404/410).
 */
export async function sendWebPushToTeam(payload: PushPayload): Promise<{ sent: number }> {
  if (!configureWebPush()) return { sent: 0 }
  try {
    const store = await loadSubsStore()
    if (store.team.length === 0) return { sent: 0 }

    const expiredEndpoints = new Set<string>()
    let sent = 0

    await Promise.all(
      store.team.map(async (sub) => {
        try {
          const targetUrl =
            sub.origin && payload.url.startsWith('/') ? `${sub.origin}${payload.url}` : payload.url
          await sendNotification(
            sub.subscription,
            JSON.stringify({ ...payload, url: targetUrl }),
            { TTL: 3600 },
          )
          sent++
        } catch (err) {
          if (isExpiredError(err)) {
            expiredEndpoints.add(sub.endpoint)
          }
        }
      }),
    )

    if (expiredEndpoints.size > 0) {
      store.team = store.team.filter((s) => !expiredEndpoints.has(s.endpoint))
      await saveSubsStore(store)
    }
    return { sent }
  } catch {
    return { sent: 0 }
  }
}

/**
 * Envoie une notification Web Push au client abonné (par numéro de commande/devis ou jeton anonyme).
 * Aucun numéro de téléphone ni donnée médicale n'est lu ou envoyé.
 */
export async function sendWebPushToClient(
  match: { orderRef?: string; clientToken?: string },
  payload: PushPayload,
): Promise<{ sent: number }> {
  if (!configureWebPush()) return { sent: 0 }
  try {
    const store = await loadSubsStore()
    const cleanRef = (match.orderRef || '').trim().toUpperCase()
    const cleanTok = (match.clientToken || '').trim()

    const targets = store.clients.filter((c) => {
      if (cleanTok && c.clientToken && c.clientToken === cleanTok) return true
      if (cleanRef && c.orderRef && c.orderRef.trim().toUpperCase() === cleanRef) return true
      return false
    })
    if (targets.length === 0) return { sent: 0 }

    const expiredEndpoints = new Set<string>()
    let sent = 0

    await Promise.all(
      targets.map(async (sub) => {
        try {
          await sendNotification(sub.subscription, JSON.stringify(payload), { TTL: 3600 })
          sent++
        } catch (err) {
          if (isExpiredError(err)) {
            expiredEndpoints.add(sub.endpoint)
          }
        }
      }),
    )

    if (expiredEndpoints.size > 0) {
      store.clients = store.clients.filter((s) => !expiredEndpoints.has(s.endpoint))
      await saveSubsStore(store)
    }
    return { sent }
  } catch {
    return { sent: 0 }
  }
}
