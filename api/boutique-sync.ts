import type { IncomingMessage, ServerResponse } from 'node:http'
import { list, put } from '@vercel/blob'
import { encryptRxBuffer, setSecureCors, verifyTeamRequest } from './_lib/teamAuth.js'
import {
  buildCallbackWhatsAppMessage,
  buildOrderWhatsAppMessage,
  buildPrescriptionWhatsAppMessage,
  sendOpticianWhatsApp,
} from './_lib/whatsappNotify.js'
import { sendWebPushToClient, sendWebPushToTeam } from './_lib/webPush.js'

const BLOB_PATHNAME = 'fila-optique-live-sync-v2.json'

interface SyncRecord {
  id: string
  clientToken?: string
  [key: string]: unknown
}

interface BoutiqueSyncState {
  updatedAt: number
  orders: SyncRecord[]
  prescriptions: SyncRecord[]
  callbacks: SyncRecord[]
  notifications: SyncRecord[]
  proformas: SyncRecord[]
  activeClientProforma: SyncRecord | null
}

const EMPTY_STATE: BoutiqueSyncState = {
  updatedAt: 0,
  orders: [],
  prescriptions: [],
  callbacks: [],
  notifications: [],
  proformas: [],
  activeClientProforma: null,
}

let memoryFallbackState: BoutiqueSyncState = { ...EMPTY_STATE }

type VercelReq = IncomingMessage & { body?: unknown }

function sendJson(req: IncomingMessage, res: ServerResponse, statusCode: number, payload: unknown) {
  setSecureCors(req, res)
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

async function readBody(req: VercelReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>
  }
  const chunks: Buffer[] = []
  let total = 0
  const maxBytes = 6 * 1024 * 1024
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buf.length
    if (total > maxBytes) {
      throw new Error('Fichier trop volumineux.')
    }
    chunks.push(buf)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
}

async function loadState(): Promise<BoutiqueSyncState> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return memoryFallbackState
  }
  try {
    const { blobs } = await list({ prefix: BLOB_PATHNAME, limit: 5 })
    const exact = blobs.find((b) => b.pathname === BLOB_PATHNAME) ?? blobs[0]
    if (!exact?.url) {
      return { ...EMPTY_STATE }
    }
    const resp = await fetch(`${exact.url}?t=${Date.now()}`, { cache: 'no-store' })
    if (!resp.ok) {
      return { ...EMPTY_STATE }
    }
    const parsed = (await resp.json()) as Partial<BoutiqueSyncState>
    return {
      updatedAt: parsed.updatedAt ?? 0,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : [],
      callbacks: Array.isArray(parsed.callbacks) ? parsed.callbacks : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      proformas: Array.isArray(parsed.proformas) ? parsed.proformas : [],
      activeClientProforma: parsed.activeClientProforma ?? null,
    }
  } catch {
    return memoryFallbackState
  }
}

async function saveState(state: BoutiqueSyncState): Promise<void> {
  state.updatedAt = Date.now()
  memoryFallbackState = state
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return
  }
  await put(BLOB_PATHNAME, JSON.stringify(state), {
    access: 'public',
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: 'application/json',
    cacheControlMaxAge: 0,
  })
}

function upsertFront(listItems: SyncRecord[], item: SyncRecord, maxItems = 40): SyncRecord[] {
  return [item, ...listItems.filter((x) => x.id !== item.id)].slice(0, maxItems)
}

export default async function handler(req: VercelReq, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    setSecureCors(req, res)
    res.statusCode = 204
    res.end()
    return
  }

  try {
    if (req.method === 'GET') {
      const reqUrl = new URL(req.url || '/', 'https://fila-optique-en-ligne.vercel.app')
      const clientToken = (reqUrl.searchParams.get('clientToken') || '').trim()

      // 1. Requête authentifiée équipe (opticien / gérant uniquement) -> renvoie tout l'espace équipe
      const teamMember = verifyTeamRequest(req)
      if (teamMember) {
        const state = await loadState()
        sendJson(req, res, 200, state)
        return
      }

      // 2. Client authentifié par son jeton privé de dossier -> renvoie UNIQUEMENT sa propre proforma
      if (clientToken && clientToken.length >= 16) {
        const state = await loadState()
        const matched =
          state.proformas.find((p) => p.clientToken === clientToken) ??
          (state.activeClientProforma?.clientToken === clientToken
            ? state.activeClientProforma
            : null)
        sendJson(req, res, 200, { activeClientProforma: matched })
        return
      }

      // 3. Toute autre lecture non authentifiée est strictement refusée (401)
      sendJson(req, res, 401, {
        error: 'Accès protégé. Connectez-vous à l’espace équipe pour consulter les commandes et ordonnances.',
      })
      return
    }

    if (req.method !== 'POST') {
      sendJson(req, res, 405, { error: 'Méthode non autorisée.' })
      return
    }

    const body = await readBody(req)
    const action = typeof body.action === 'string' ? body.action : ''

    // =========================================================================
    // ACTIONS RÉSERVÉES À L'ÉQUIPE CONNECTÉE (Vérification serveur obligatoire)
    // =========================================================================
    if (action === 'update-order-status' || action === 'send-proforma' || action === 'reset-all') {
      const teamMember = verifyTeamRequest(req)
      if (!teamMember) {
        sendJson(req, res, 401, {
          error: 'Action réservée à l’équipe connectée.',
        })
        return
      }

      if (action === 'reset-all') {
        const fresh: BoutiqueSyncState = {
          updatedAt: Date.now(),
          orders: [],
          prescriptions: [],
          callbacks: [],
          notifications: [],
          proformas: [],
          activeClientProforma: null,
        }
        await saveState(fresh)
        sendJson(req, res, 200, { ok: true, updatedAt: fresh.updatedAt })
        return
      }

      const state = await loadState()

      if (action === 'update-order-status' && typeof body.orderId === 'string' && typeof body.status === 'string') {
        const targetOrder = state.orders.find((o) => o.id === body.orderId)
        state.orders = state.orders.map((o) =>
          o.id === body.orderId ? { ...o, status: body.status } : o,
        )
        await saveState(state)

        // Notification push au client quand ses lunettes sont prêtes (sans données sensibles)
        if (body.status === 'prete' || body.status === 'en-livraison') {
          await sendWebPushToClient(
            {
              orderRef: body.orderId,
              clientToken:
                typeof targetOrder?.clientToken === 'string' ? targetOrder.clientToken : undefined,
            },
            {
              title: 'Fila Optique',
              body: 'Vos lunettes sont prêtes : livraison ou retrait',
              url: '/suivi',
              tag: `ready-${body.orderId}`,
            },
          )
        }

        sendJson(req, res, 200, { ok: true, updatedAt: state.updatedAt })
        return
      }

      if (action === 'send-proforma' && body.proforma && typeof body.proforma === 'object') {
        const pf = body.proforma as SyncRecord
        // Rattacher le clientToken de l'ordonnance correspondante pour que seul ce client voie sa proforma
        if (!pf.clientToken && typeof pf.orderId === 'string') {
          const matchingRx = state.prescriptions.find((r) => r.orderId === pf.orderId)
          if (matchingRx?.clientToken) {
            pf.clientToken = matchingRx.clientToken
          }
        }
        state.activeClientProforma = pf
        state.proformas = upsertFront(state.proformas, pf)
        await saveState(state)

        // Notification push au client : devis prêt (aucune donnée d'ordonnance ni téléphone)
        await sendWebPushToClient(
          {
            orderRef: typeof pf.orderId === 'string' ? pf.orderId : undefined,
            clientToken: typeof pf.clientToken === 'string' ? pf.clientToken : undefined,
          },
          {
            title: 'Fila Optique',
            body: 'Votre devis Fila Optique est prêt',
            url: '/facture-proforma',
            tag: `devis-${String(pf.orderId || pf.proformaNumber || 'pret')}`,
          },
        )

        sendJson(req, res, 200, { ok: true, updatedAt: state.updatedAt })
        return
      }
    }

    // =========================================================================
    // ACTIONS PUBLIQUES CLIENT (Écriture seule — ne retourne aucune donnée d'autres clients)
    // =========================================================================
    if (action === 'upload-rx-photo' && typeof body.dataUrl === 'string') {
      const match = body.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
      if (!match) {
        sendJson(req, res, 400, { error: 'Format de photo d’ordonnance invalide.' })
        return
      }
      const rawBuf = Buffer.from(match[2], 'base64')
      const encryptedBuf = encryptRxBuffer(rawBuf)
      const privatePath = `rx-private/rx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.enc`

      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        sendJson(req, res, 200, { ok: true, privateUrl: body.dataUrl })
        return
      }

      await put(privatePath, encryptedBuf, {
        access: 'public',
        contentType: 'application/octet-stream',
        addRandomSuffix: false,
      })

      // Retourne UNIQUEMENT l'endpoint proxy authentifié /api/rx-photo?id=... (illisible sans session équipe)
      sendJson(req, res, 200, {
        ok: true,
        privateUrl: `/api/rx-photo?id=${encodeURIComponent(privatePath)}`,
      })
      return
    }

    const state = await loadState()

    if (action === 'add-order' && body.order && typeof body.order === 'object') {
      const orderRec = body.order as SyncRecord
      state.orders = upsertFront(state.orders, orderRec)
      if (body.notification && typeof body.notification === 'object') {
        state.notifications = upsertFront(state.notifications, body.notification as SyncRecord)
      }
      await saveState(state)

      const orderId = String(orderRec.id || 'FO-0000')
      const modelName = String(orderRec.modelName || 'Monture')
      const totalNum = Number(orderRec.total || 0)
      const amountLabel =
        Number.isFinite(totalNum) && totalNum > 0
          ? `${Math.round(totalNum).toLocaleString('fr-FR')} FCFA`
          : 'Montant à confirmer'
      const paidAmount = Number(orderRec.paidAmount || 0)

      // Push Équipe (aucun numéro de téléphone, aucune donnée médicale)
      const pushPromises: Promise<unknown>[] = [
        sendWebPushToTeam({
          title: 'Fila Optique · Équipe',
          body: `Nouvelle commande ${orderId} · ${modelName} · ${amountLabel}`,
          url: `/equipe?order=${encodeURIComponent(orderId)}`,
          tag: `order-${orderId}`,
        }),
        sendOpticianWhatsApp(buildOrderWhatsAppMessage(orderRec)),
      ]
      if (Number.isFinite(paidAmount) && paidAmount > 0) {
        pushPromises.push(
          sendWebPushToTeam({
            title: 'Fila Optique · Paiement',
            body: `Avance reçue pour ${orderId}`,
            url: `/equipe?order=${encodeURIComponent(orderId)}`,
            tag: `advance-${orderId}`,
          }),
        )
      }
      await Promise.allSettled(pushPromises)

      sendJson(req, res, 200, { ok: true, updatedAt: state.updatedAt })
      return
    }

    if (action === 'add-prescription' && body.prescription && typeof body.prescription === 'object') {
      const rxRec = body.prescription as SyncRecord
      state.prescriptions = upsertFront(state.prescriptions, rxRec)
      if (body.notification && typeof body.notification === 'object') {
        state.notifications = upsertFront(state.notifications, body.notification as SyncRecord)
      }
      await saveState(state)

      const refId = String(rxRec.orderId || rxRec.id || 'D-0000')
      const frameName = String(rxRec.frameName || 'Monture à confirmer')

      // Push Équipe : aucune donnée d'ordonnance ni téléphone dans la notification
      await Promise.allSettled([
        sendWebPushToTeam({
          title: 'Fila Optique · Équipe',
          body: `Nouvelle commande ${refId} · ${frameName} · Devis à préparer`,
          url: `/equipe?rx=${encodeURIComponent(String(rxRec.id || refId))}`,
          tag: `rx-${refId}`,
        }),
        sendOpticianWhatsApp(buildPrescriptionWhatsAppMessage(rxRec)),
      ])

      sendJson(req, res, 200, { ok: true, updatedAt: state.updatedAt })
      return
    }

    if (action === 'add-callback' && body.callback && typeof body.callback === 'object') {
      const cbRec = body.callback as SyncRecord
      state.callbacks = upsertFront(state.callbacks, cbRec)
      if (body.notification && typeof body.notification === 'object') {
        state.notifications = upsertFront(state.notifications, body.notification as SyncRecord)
      }
      await saveState(state)
      const wa = await sendOpticianWhatsApp(buildCallbackWhatsAppMessage(cbRec))
      sendJson(req, res, 200, {
        ok: true,
        updatedAt: state.updatedAt,
        whatsappNotified: wa.sent,
      })
      return
    }

    sendJson(req, res, 400, { error: 'Action de synchronisation inconnue.' })
  } catch (err: unknown) {
    sendJson(req, res, 500, {
      error: err instanceof Error ? err.message : 'Erreur serveur de synchronisation.',
    })
  }
}
