import type { IncomingMessage, ServerResponse } from 'node:http'
import { list, put } from '@vercel/blob'

const BLOB_PATHNAME = 'fila-optique-live-sync.json'

interface SyncRecord {
  id: string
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

function setCors(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  setCors(res)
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
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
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
    setCors(res)
    res.statusCode = 204
    res.end()
    return
  }

  try {
    if (req.method === 'GET') {
      const state = await loadState()
      sendJson(res, 200, state)
      return
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Méthode non autorisée.' })
      return
    }

    const body = await readBody(req)
    const action = typeof body.action === 'string' ? body.action : ''

    if (action === 'upload-rx-photo' && typeof body.dataUrl === 'string') {
      const match = body.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
      if (!match) {
        sendJson(res, 400, { error: 'Format de photo d’ordonnance invalide.' })
        return
      }
      const mimeType = match[1]
      const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg'
      const fileBuf = Buffer.from(match[2], 'base64')

      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        // Local dev fallback: return the compressed Data URL directly
        sendJson(res, 200, { ok: true, url: body.dataUrl })
        return
      }

      const uploaded = await put(`rx-photos/rx-${Date.now()}.${ext}`, fileBuf, {
        access: 'public',
        contentType: mimeType,
        addRandomSuffix: true,
      })
      sendJson(res, 200, { ok: true, url: uploaded.url })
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
      sendJson(res, 200, { ok: true, updatedAt: fresh.updatedAt })
      return
    }

    const state = await loadState()

    if (action === 'add-order' && body.order && typeof body.order === 'object') {
      state.orders = upsertFront(state.orders, body.order as SyncRecord)
      if (body.notification && typeof body.notification === 'object') {
        state.notifications = upsertFront(state.notifications, body.notification as SyncRecord)
      }
      await saveState(state)
      sendJson(res, 200, { ok: true, updatedAt: state.updatedAt })
      return
    }

    if (action === 'add-prescription' && body.prescription && typeof body.prescription === 'object') {
      state.prescriptions = upsertFront(state.prescriptions, body.prescription as SyncRecord)
      if (body.notification && typeof body.notification === 'object') {
        state.notifications = upsertFront(state.notifications, body.notification as SyncRecord)
      }
      await saveState(state)
      sendJson(res, 200, { ok: true, updatedAt: state.updatedAt })
      return
    }

    if (action === 'add-callback' && body.callback && typeof body.callback === 'object') {
      state.callbacks = upsertFront(state.callbacks, body.callback as SyncRecord)
      if (body.notification && typeof body.notification === 'object') {
        state.notifications = upsertFront(state.notifications, body.notification as SyncRecord)
      }
      await saveState(state)
      sendJson(res, 200, { ok: true, updatedAt: state.updatedAt })
      return
    }

    if (action === 'update-order-status' && typeof body.orderId === 'string' && typeof body.status === 'string') {
      state.orders = state.orders.map((o) =>
        o.id === body.orderId ? { ...o, status: body.status } : o,
      )
      await saveState(state)
      sendJson(res, 200, { ok: true, updatedAt: state.updatedAt })
      return
    }

    if (action === 'send-proforma' && body.proforma && typeof body.proforma === 'object') {
      const pf = body.proforma as SyncRecord
      state.activeClientProforma = pf
      state.proformas = upsertFront(state.proformas, pf)
      await saveState(state)
      sendJson(res, 200, { ok: true, updatedAt: state.updatedAt })
      return
    }

    sendJson(res, 400, { error: 'Action de synchronisation inconnue.' })
  } catch (err: unknown) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Erreur serveur de synchronisation.',
    })
  }
}
