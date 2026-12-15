import type { FrameProduct } from '../data/accueilData'
import { getTryOnColorFrontImagePath } from '../data/frame360Views'
import { getCustomFrameAssets } from './customFrameAssets'

export interface GeminiServerStatus {
  configured: boolean
  sdk: string
  models: string[]
}

export async function checkGeminiServerStatus(): Promise<GeminiServerStatus> {
  try {
    const res = await fetch('/api/virtual-try-on/status')
    if (!res.ok) {
      return { configured: false, sdk: '@google/genai', models: [] }
    }
    return (await res.json()) as GeminiServerStatus
  } catch {
    return { configured: false, sdk: '@google/genai', models: [] }
  }
}

export function getHighResFrameImagePath(frame: FrameProduct): string {
  const customFront = getCustomFrameAssets(frame.id)?.face360
  if (customFront) {
    return customFront
  }
  return getTryOnColorFrontImagePath(frame)
}

async function callVirtualTryOnApi(
  payload: Record<string, unknown>,
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<{ imageDataUrl: string; modelUsed: string }> {
  const controller = new AbortController()
  const timeoutMs = options?.timeoutMs ?? 10000
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  const onExternalAbort = () => controller.abort()
  if (options?.signal) {
    if (options.signal.aborted) {
      window.clearTimeout(timer)
      controller.abort()
    } else {
      options.signal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  try {
    const res = await fetch('/api/virtual-try-on', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    const json = (await res.json().catch(() => null)) as {
      imageDataUrl?: string
      modelUsed?: string
      error?: string
    } | null

    if (!res.ok || !json?.imageDataUrl) {
      throw new Error(
        json?.error || `Erreur du serveur /api/virtual-try-on (${res.status}).`,
      )
    }

    return {
      imageDataUrl: json.imageDataUrl,
      modelUsed: json.modelUsed || 'gemini-2.5-flash-image',
    }
  } finally {
    window.clearTimeout(timer)
    if (options?.signal) {
      options.signal.removeEventListener('abort', onExternalAbort)
    }
  }
}

export async function removeExistingGlassesAI(params: {
  userFaceDataUrl: string
}): Promise<string> {
  const { imageDataUrl } = await callVirtualTryOnApi({
    mode: 'remove-glasses',
    userImageDataUrl: params.userFaceDataUrl,
  })
  return imageDataUrl
}

export async function generatePhotorealisticAITryOn(params: {
  userFaceDataUrl: string
  frame: FrameProduct
  faceWidthMm?: number | null
  quality?: 'ultra-4k' | 'hd'
  lightingMode?: 'studio' | 'natural'
  signal?: AbortSignal
  timeoutMs?: number
}): Promise<{ imageDataUrl: string; modelUsed: string }> {
  const basePath = getHighResFrameImagePath(params.frame)

  return callVirtualTryOnApi(
    {
      mode: 'try-on',
      userImageDataUrl: params.userFaceDataUrl,
      frameImagePath: basePath,
      frameName: `${params.frame.name} (${params.frame.brand})`,
      frameType: params.frame.type,
      frameWidthMm: params.frame.optical.frameWidthMm,
      faceWidthMm: params.faceWidthMm ?? null,
      quality: params.quality ?? 'ultra-4k',
      lightingMode: params.lightingMode ?? 'studio',
    },
    { signal: params.signal, timeoutMs: params.timeoutMs ?? 10000 },
  )
}
