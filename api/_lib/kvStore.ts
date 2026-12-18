import { list, put } from '@vercel/blob'

function getUpstashConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ''
  ).trim()
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ''
  ).trim()
  if (!url || !token) return null
  return { url: url.replace(/\/+$/, ''), token }
}

export function hasPersistentStore(): boolean {
  return Boolean(getUpstashConfig() || process.env.BLOB_READ_WRITE_TOKEN)
}

async function upstashCommand<T = unknown>(args: Array<string | number>): Promise<T | null> {
  const cfg = getUpstashConfig()
  if (!cfg) return null
  const resp = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    cache: 'no-store',
  })
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '')
    throw new Error(`Upstash Redis error (${resp.status}): ${txt.slice(0, 200)}`)
  }
  const json = (await resp.json()) as { result?: T; error?: string }
  if (json.error) {
    throw new Error(`Upstash Redis error: ${json.error}`)
  }
  return json.result ?? null
}

/**
 * Lit un objet JSON persistant (Upstash Redis en priorité : 500k ops/mois gratuites, <20ms ;
 * secours Vercel Blob uniquement si Upstash n'est pas encore branché).
 */
export async function kvGetJson<T>(key: string): Promise<T | null> {
  if (getUpstashConfig()) {
    const raw = await upstashCommand<string | null>(['GET', key])
    if (!raw || typeof raw !== 'string') return null
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) return null
  try {
    const { blobs } = await list({ prefix: key, limit: 5 })
    const exact = blobs.find((b) => b.pathname === key) ?? blobs[0]
    if (!exact?.url) return null
    const resp = await fetch(`${exact.url}?t=${Date.now()}`, { cache: 'no-store' })
    if (!resp.ok) return null
    return (await resp.json()) as T
  } catch {
    return null
  }
}

/**
 * Enregistre un objet JSON persistant (Upstash Redis en priorité, secours Vercel Blob).
 */
export async function kvSetJson(key: string, value: unknown): Promise<void> {
  const serialized = JSON.stringify(value)
  if (getUpstashConfig()) {
    await upstashCommand(['SET', key, serialized])
    return
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) return
  await put(key, serialized, {
    access: 'public',
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: 'application/json',
    cacheControlMaxAge: 0,
  })
}

/**
 * Enregistre un Buffer binaire chiffré (photo d'ordonnance privée) dans Upstash Redis (base64) ou Vercel Blob.
 */
export async function kvSetBinary(key: string, buf: Buffer): Promise<void> {
  if (getUpstashConfig()) {
    // Stockage chiffré AES-256-GCM en base64 dans Upstash Redis (TTL 90 jours)
    await upstashCommand(['SET', key, buf.toString('base64'), 'EX', 90 * 24 * 3600])
    return
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) return
  await put(key, buf, {
    access: 'public',
    contentType: 'application/octet-stream',
    addRandomSuffix: false,
  })
}

/**
 * Lit un Buffer binaire chiffré depuis Upstash Redis ou Vercel Blob.
 */
export async function kvGetBinary(key: string): Promise<Buffer | null> {
  if (getUpstashConfig()) {
    const b64 = await upstashCommand<string | null>(['GET', key])
    if (!b64 || typeof b64 !== 'string') return null
    return Buffer.from(b64, 'base64')
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) return null
  try {
    const { blobs } = await list({ prefix: key, limit: 2 })
    const exact = blobs.find((b) => b.pathname === key) ?? blobs[0]
    if (!exact?.url) return null
    const blobResp = await fetch(exact.url, { cache: 'no-store' })
    if (!blobResp.ok) return null
    return Buffer.from(await blobResp.arrayBuffer())
  } catch {
    return null
  }
}
