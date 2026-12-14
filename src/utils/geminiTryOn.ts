import type { FrameProduct } from '../data/accueilData'
import { getTryOnColorFrontImagePath } from '../data/frame360Views'
import { getCustomFrameAssets } from './customFrameAssets'

const SESSION_KEY_STORAGE = 'fila_optique_gemini_api_key'

export interface GeminiServerStatus {
  configured: boolean
  sdk: string
  models: string[]
}

export function getSavedGeminiApiKey(): string {
  if (typeof window !== 'undefined') {
    return window.localStorage.getItem(SESSION_KEY_STORAGE) ?? ''
  }
  return ''
}

export function saveGeminiApiKey(key: string) {
  if (typeof window !== 'undefined') {
    const cleaned = key.trim()
    if (cleaned) {
      window.localStorage.setItem(SESSION_KEY_STORAGE, cleaned)
    } else {
      window.localStorage.removeItem(SESSION_KEY_STORAGE)
    }
  }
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

/**
 * Returns the official high-resolution front-facing frame photo for Gemini Image 2,
 * using the authentic real studio photograph for the selected color variation.
 */
export function getHighResFrameImagePath(frame: FrameProduct): string {
  const customFront = getCustomFrameAssets(frame.id)?.face360
  if (customFront) {
    return customFront
  }
  return getTryOnColorFrontImagePath(frame)
}

async function callVirtualTryOnApi(
  payload: Record<string, unknown>,
  optionalSessionApiKey?: string,
): Promise<{ imageDataUrl: string; modelUsed: string }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (optionalSessionApiKey?.trim()) {
    headers['x-gemini-api-key'] = optionalSessionApiKey.trim()
  }

  const res = await fetch('/api/virtual-try-on', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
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
}

/**
 * Step 1 (optional standalone): Image-to-Image glasses removal via secure /api/virtual-try-on route
 * using @google/genai. Restores natural skin, eyes, eyebrows & nose bridge with zero overlap.
 */
export async function removeExistingGlassesAI(params: {
  apiKey?: string
  userFaceDataUrl: string
}): Promise<string> {
  const { imageDataUrl } = await callVirtualTryOnApi(
    {
      mode: 'remove-glasses',
      userImageDataUrl: params.userFaceDataUrl,
    },
    params.apiKey,
  )
  return imageDataUrl
}

/**
 * Full Studio Photorealistic Virtual Try-On via secure /api/virtual-try-on (@google/genai):
 * Sends Image 1 (client face photo) + Image 2 (authentic HD catalog frame photo in the selected color).
 */
export async function generatePhotorealisticAITryOn(params: {
  apiKey?: string
  userFaceDataUrl: string
  frame: FrameProduct
  faceWidthMm?: number | null
  quality?: 'ultra-4k' | 'hd'
  lightingMode?: 'studio' | 'natural'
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
    params.apiKey,
  )
}
