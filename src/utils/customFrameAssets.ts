export interface CustomFrameAssets {
  frameId: string
  tryOnFacePng?: string
  face360?: string
  troisQuarts360?: string
  cote360?: string
  arriere360?: string
  updatedAt: number
}

const DB_NAME = 'fila_optique_studio_v1'
const STORE_NAME = 'frame_assets'

const memoryCache = new Map<string, CustomFrameAssets>()
const listeners = new Set<() => void>()
let dbInitPromise: Promise<void> | null = null

function notifyAll() {
  listeners.forEach((fn) => fn())
}

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'frameId' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export function initCustomFrameAssets(): Promise<void> {
  if (dbInitPromise) return dbInitPromise
  dbInitPromise = (async () => {
    if (typeof indexedDB === 'undefined') return
    try {
      const db = await openStudioDb()
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const all = await new Promise<CustomFrameAssets[]>((resolve, reject) => {
        const req = store.getAll()
        req.onsuccess = () => resolve((req.result as CustomFrameAssets[]) ?? [])
        req.onerror = () => reject(req.error)
      })
      for (const item of all) {
        memoryCache.set(item.frameId, item)
      }
      notifyAll()
    } catch {
      // Ignore if IndexedDB is unavailable in private browsing
    }
  })()
  return dbInitPromise
}

export function subscribeCustomFrameAssets(listener: () => void): () => void {
  listeners.add(listener)
  void initCustomFrameAssets()
  return () => {
    listeners.delete(listener)
  }
}

export function getCustomFrameAssets(frameId: string): CustomFrameAssets | undefined {
  return memoryCache.get(frameId)
}

export async function saveCustomFrameAssets(
  frameId: string,
  patch: Partial<Omit<CustomFrameAssets, 'frameId' | 'updatedAt'>>,
): Promise<CustomFrameAssets> {
  const existing = memoryCache.get(frameId)
  const merged: CustomFrameAssets = {
    ...(existing ?? { frameId, updatedAt: Date.now() }),
    ...patch,
    frameId,
    updatedAt: Date.now(),
  }
  memoryCache.set(frameId, merged)
  notifyAll()

  try {
    const db = await openStudioDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(merged)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // Kept in memory cache even if persistence fails
  }

  return merged
}

export async function resetCustomFrameAssets(frameId: string): Promise<void> {
  memoryCache.delete(frameId)
  notifyAll()
  try {
    const db = await openStudioDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(frameId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // ignore
  }
}

/**
 * Reads a user-uploaded File as a crisp resized JPEG data URL (max 1280px)
 * so boutique smartphone photos load instantaneously in the 360° viewer.
 */
export async function readOptimizedStudioPhoto(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = objectUrl
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Impossible de lire la photo'))
    })

    const maxDim = 1280
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return objectUrl
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', 0.92)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/**
 * 1-click browser white-background auto-cutout for boutique eyewear front photos!
 * Removes white/light-grey paper background + clear interior lens background,
 * crops tightly around the frame, and returns BOTH:
 * - transparentPng (for exact live Face Try-On)
 * - studioWhiteFaceJpg (for clean white-studio 360° Face view)
 */
export async function autoCutoutFrontEyewearPhoto(
  imageDataUrl: string,
  threshold = 212,
): Promise<{ transparentPng: string; studioWhiteFaceJpg: string }> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = imageDataUrl
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('Impossible de traiter cette image'))
  })

  const maxW = 1100
  const scale = Math.min(1, maxW / img.naturalWidth)
  const w = Math.max(40, Math.round(img.naturalWidth * scale))
  const h = Math.max(40, Math.round(img.naturalHeight * scale))

  const work = document.createElement('canvas')
  work.width = w
  work.height = h
  const ctx = work.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    return { transparentPng: imageDataUrl, studioWhiteFaceJpg: imageDataUrl }
  }

  ctx.drawImage(img, 0, 0, w, h)
  const imgData = ctx.getImageData(0, 0, w, h)
  const d = imgData.data

  const feather = 36
  let minX = w
  let minY = h
  let maxX = 0
  let maxY = 0

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = d[i]
      const g = d[i + 1]
      const b = d[i + 2]
      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const sat = maxC - minC
      const lum = 0.299 * r + 0.587 * g + 0.114 * b

      if (lum > threshold && sat < 26) {
        d[i + 3] = 0
      } else if (lum > threshold - feather && sat < 28) {
        const alpha = Math.round(((threshold - lum) / feather) * 255)
        d[i + 3] = Math.max(0, Math.min(255, alpha))
      } else {
        d[i + 3] = 255
      }

      if (d[i + 3] > 35) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  ctx.putImageData(imgData, 0, 0)

  if (maxX <= minX || maxY <= minY) {
    minX = 0
    maxX = w - 1
    minY = 0
    maxY = h - 1
  }

  const cw = maxX - minX + 1
  const ch = maxY - minY + 1
  const outW = 1000
  const outH = Math.max(1, Math.round((outW * ch) / cw))

  const tight = document.createElement('canvas')
  tight.width = outW
  tight.height = outH
  const tCtx = tight.getContext('2d')
  if (tCtx) {
    tCtx.imageSmoothingEnabled = true
    tCtx.imageSmoothingQuality = 'high'
    tCtx.drawImage(work, minX, minY, cw, ch, 0, 0, outW, outH)
  }
  const transparentPng = tight.toDataURL('image/png')

  // Also generate a crisp 1200x750 studio white Face view for the 360° viewer
  const studio = document.createElement('canvas')
  studio.width = 1200
  studio.height = 750
  const sCtx = studio.getContext('2d')
  if (sCtx) {
    sCtx.fillStyle = '#FFFFFF'
    sCtx.fillRect(0, 0, 1200, 750)
    sCtx.imageSmoothingEnabled = true
    sCtx.imageSmoothingQuality = 'high'
    const s = Math.min(940 / outW, 480 / outH)
    const dw = Math.round(outW * s)
    const dh = Math.round(outH * s)
    sCtx.drawImage(tight, Math.round((1200 - dw) / 2), Math.round((750 - dh) / 2), dw, dh)
  }
  const studioWhiteFaceJpg = studio.toDataURL('image/jpeg', 0.92)

  return { transparentPng, studioWhiteFaceJpg }
}
