import fs from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { GoogleGenAI } from '@google/genai'

const EXACT_TRYON_PROMPT =
  "Edit the first photo so the person is wearing the exact optical eyeglasses frame shown in the second photo. Keep the frame's exact shape, thickness, color, bridge, hinges, and proportions from the second photo without altering or distorting its design. CRITICAL: These are CLEAR OPTICAL EYEGLASSES — the lenses MUST be 100% crystal-clear transparent glass with only a very subtle natural reflection so the person's eyes, pupils, and eyelids remain completely clear and clearly visible (NEVER dark or tinted lenses). Place the frame naturally resting on the bridge of the nose with the top rim just below the eyebrows, realistic 3D perspective, soft natural contact shadows on the nose and cheeks, and matching ambient lighting. If the person in the first photo is already wearing glasses, remove them completely first. Preserve 100% of the person's face, skin texture, expression, headscarf/hair, clothing, pose, and background. Natural, photorealistic photograph."

const EXACT_SUNGLASSES_TRYON_PROMPT =
  "Edit the first photo so the person is wearing the exact sunglasses shown in the second photo. Keep the frame's exact shape, thickness, color, bridge, hinges, proportions, and especially the exact DARK TINTED / SMOKED SUNGLASSES LENSES from the second photo without altering its design or making the lenses clear. CRITICAL: These are SUNGLASSES — the lenses MUST stay dark smoked tinted (dark black/charcoal/green-smoked tint matching the exact darkness and color of the lenses in the second photo, roughly 75% to 85% opacity so the eyes underneath are heavily shaded and barely visible, NEVER clear or transparent optical lenses). If the person in the first photo is already wearing glasses, remove them completely and naturally reconstruct the eyebrows, skin, and nose bridge underneath before placing the sunglasses. Fit the sunglasses naturally on the bridge of the nose with realistic 3D perspective, soft natural contact shadows on the nose and cheeks, and subtle natural exterior light reflections on the dark tinted lens surface. Preserve 100% of the person's face, skin texture, expression, headscarf/hair, clothing, pose, and background lighting. Natural, authentic, high-resolution photograph."

const EXACT_PHOTOGRAY_TRYON_PROMPT =
  "Edit the first photo so the person is wearing the exact photogray eyeglasses shown in the second photo. Keep the frame's exact shape, thickness, color, bridge, hinges, proportions, and the exact subtle lens tint shown in the second photo without altering or distorting its design. If the person in the first photo is already wearing glasses, remove them completely and naturally reconstruct the eyes, eyebrows, skin, and nose bridge underneath before placing the new frame. Fit the glasses naturally on the bridge of the nose with realistic perspective, soft natural shadows on the skin, and subtle realistic lens reflections. Preserve 100% of the person's face, skin texture, expression, headscarf/hair, clothing, pose, and background lighting. Natural, authentic, high-resolution photograph."

const REMOVE_GLASSES_PROMPT =
  "Edit this portrait to completely remove any existing eyeglasses the person is wearing (rims, lenses, reflections, shadows, nose pads, and temple arms) and naturally restore the skin, eyes, eyebrows, and nose bridge underneath. Preserve 100% of the person's facial identity, skin texture, expression, hairstyle or headscarf, clothing, pose, and lighting. Do not add any new glasses. High resolution, sharp focus, photorealistic studio portrait quality."

interface TryOnRequestBody {
  mode?: 'try-on' | 'remove-glasses'
  userImageDataUrl?: string
  frameImagePath?: string
  frameImageDataUrl?: string
  frameName?: string
  frameColorLabel?: string | null
  frameType?: 'Vue' | 'Soleil' | 'Photogray'
}

type VercelReq = IncomingMessage & { body?: unknown }

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

function buildTryOnPrompt(body: TryOnRequestBody): string {
  const isSunglasses =
    body.frameType === 'Soleil' ||
    (typeof body.frameName === 'string' && /soleil/i.test(body.frameName))
  const basePrompt = isSunglasses
    ? EXACT_SUNGLASSES_TRYON_PROMPT
    : body.frameType === 'Photogray'
      ? EXACT_PHOTOGRAY_TRYON_PROMPT
      : EXACT_TRYON_PROMPT

  if (body.frameColorLabel && body.frameColorLabel.trim()) {
    return `${basePrompt} IMPORTANT FRAME COLOR: Render the frame material in the exact selected color "${body.frameColorLabel.trim()}" as shown in the second photo (while preserving the frame's exact silhouette, bridge, hinges, and proportions).`
  }
  return basePrompt
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
  if (!match) {
    throw new Error('Format de photo client invalide.')
  }
  return { mimeType: match[1], data: match[2] }
}

function inferMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg'
  if (ext === '.webp') return 'image/webp'
  return 'image/png'
}

async function readBody(req: VercelReq): Promise<TryOnRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as TryOnRequestBody
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as TryOnRequestBody
  }
  const chunks: Buffer[] = []
  let total = 0
  const maxBytes = 10 * 1024 * 1024
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buf.length
    if (total > maxBytes) {
      throw new Error('Image trop volumineuse.')
    }
    chunks.push(buf)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? (JSON.parse(raw) as TryOnRequestBody) : {}
}

function getRequestOrigin(req: VercelReq): string {
  const protoHeader = req.headers['x-forwarded-proto']
  const proto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader || 'https'
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host
  const host = Array.isArray(hostHeader)
    ? hostHeader[0]
    : hostHeader || process.env.VERCEL_URL || 'fila-optique-en-ligne.vercel.app'
  return `${proto}://${host}`
}

function resolveApiKey(): { provider: 'openrouter' | 'google'; key: string } {
  const openRouterEnv = (process.env.OPENROUTER_API_KEY || '').trim()
  if (openRouterEnv) {
    return { provider: 'openrouter', key: openRouterEnv }
  }
  const geminiEnv = (process.env.GEMINI_API_KEY || '').trim()
  if (geminiEnv) {
    return {
      provider: geminiEnv.startsWith('sk-or-') ? 'openrouter' : 'google',
      key: geminiEnv,
    }
  }
  return { provider: 'google', key: '' }
}

async function loadFrameImage(
  req: VercelReq,
  body: TryOnRequestBody,
): Promise<{ mimeType: string; data: string }> {
  if (body.frameImageDataUrl && body.frameImageDataUrl.startsWith('data:')) {
    return parseDataUrl(body.frameImageDataUrl)
  }
  const frameImagePath = body.frameImagePath || ''
  if (!frameImagePath) {
    throw new Error('Chemin de la monture manquant.')
  }
  if (frameImagePath.startsWith('data:')) {
    return parseDataUrl(frameImagePath)
  }

  const cleanedRel = frameImagePath.replace(/^\/+/, '').replace(/\.\./g, '')

  // 1. Try local filesystem first (if public/ is bundled alongside the function)
  try {
    const publicDir = path.resolve(process.cwd(), 'public')
    const fullPath = path.resolve(publicDir, cleanedRel)
    if (fullPath.startsWith(publicDir)) {
      const fileBuf = await fs.readFile(fullPath)
      return {
        mimeType: inferMimeType(fullPath),
        data: fileBuf.toString('base64'),
      }
    }
  } catch {
    // Fallback to fetching from the deployed Vercel static CDN origin
  }

  // 2. Fetch the static HD frame asset from the live Vercel deployment origin
  const origin = getRequestOrigin(req)
  const targetUrl = new URL(`/${cleanedRel}`, origin)
  const resp = await fetch(targetUrl.toString())
  if (!resp.ok) {
    throw new Error(`Impossible de charger le visuel de la monture (${resp.status}).`)
  }
  const mimeType = resp.headers.get('content-type')?.split(';')[0] || inferMimeType(cleanedRel)
  const arrayBuf = await resp.arrayBuffer()
  return {
    mimeType,
    data: Buffer.from(arrayBuf).toString('base64'),
  }
}

async function callOpenRouterGeminiImage(params: {
  apiKey: string
  prompt: string
  userDataUrl: string
  frameDataUrl?: string
  referer: string
}): Promise<{ imageDataUrl: string; modelUsed: string }> {
  // OpenRouter répartit google/gemini-2.5-flash-image sur plusieurs nœuds amont :
  // un retry rapide sur 502/503/429 permet d'obtenir un rendu réaliste fiable en ~8-10 s.
  const attempts = [
    'google/gemini-2.5-flash-image',
    'google/gemini-2.5-flash-image',
    'google/gemini-2.5-flash-image',
    'google/gemini-3.1-flash-image-preview',
  ]
  const content: Array<
    { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
  > = [
    { type: 'text', text: params.prompt },
    { type: 'image_url', image_url: { url: params.userDataUrl } },
  ]
  if (params.frameDataUrl) {
    content.push({ type: 'image_url', image_url: { url: params.frameDataUrl } })
  }

  let lastErr = 'Impossible de générer l’image via OpenRouter.'
  const allErrors: string[] = []
  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i]
    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': params.referer,
        'X-Title': 'Fila Optique Virtual Try-On',
      },
      body: JSON.stringify({
        model,
        modalities: ['image', 'text'],
        provider: { allow_fallbacks: true },
        messages: [{ role: 'user', content }],
      }),
    })

    const json = (await resp.json().catch(() => null)) as {
      error?: { message?: string; code?: number; metadata?: { raw?: unknown; provider_name?: string } }
      choices?: Array<{
        message?: {
          images?: Array<{ image_url?: { url?: string } }>
          content?: string | Array<{ type?: string; image_url?: { url?: string } }>
        }
      }>
    } | null

    if (!resp.ok) {
      const meta = json?.error?.metadata
      const rawDetail =
        meta?.raw === undefined ? '' : typeof meta.raw === 'string' ? meta.raw : JSON.stringify(meta.raw)
      lastErr = [
        json?.error?.message || `Erreur OpenRouter (${resp.status}).`,
        meta?.provider_name ? `fournisseur: ${meta.provider_name}` : '',
        rawDetail ? `détail: ${rawDetail.slice(0, 400)}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
      console.error(`[virtual-try-on] ${model} → ${resp.status} ${lastErr}`)
      allErrors.push(`[${i + 1}] ${model} (${resp.status}): ${lastErr}`)
      if (resp.status === 401 || resp.status === 402 || resp.status === 403) {
        throw new Error(lastErr)
      }
      // Limite de débit chez le fournisseur : attendre un peu plus avant de réessayer
      const rateLimited = resp.status === 429 || /rate-limit|rate limit|quota/i.test(lastErr)
      await new Promise((r) => setTimeout(r, rateLimited ? 1500 * (i + 1) : 400))
      continue
    }

    const msg = json?.choices?.[0]?.message
    const fromImages = msg?.images?.[0]?.image_url?.url
    if (fromImages && fromImages.startsWith('data:image/')) {
      return { imageDataUrl: fromImages, modelUsed: `${model} (openrouter)` }
    }
    if (Array.isArray(msg?.content)) {
      const part = msg.content.find((c) => c.image_url?.url?.startsWith('data:image/'))
      if (part?.image_url?.url) {
        return { imageDataUrl: part.image_url.url, modelUsed: `${model} (openrouter)` }
      }
    }
    lastErr = `Le modèle ${model} n’a retourné aucune image.`
    allErrors.push(`[${i + 1}] ${model}: aucune image`)
  }
  throw new Error(allErrors.length ? allErrors.join(' | ') : lastErr)
}

export default async function handler(req: VercelReq, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Méthode non autorisée. Utilisez POST.' })
    return
  }

  try {
    const { provider, key: apiKey } = resolveApiKey()
    if (!apiKey) {
      sendJson(res, 400, {
        error:
          'Clé API absente sur Vercel. Ajoutez OPENROUTER_API_KEY (ou GEMINI_API_KEY) dans Project Settings → Environment Variables sur Vercel puis redéployez.',
        code: 'MISSING_API_KEY',
      })
      return
    }

    const body = await readBody(req)
    if (!body.userImageDataUrl) {
      sendJson(res, 400, { error: 'Photo client manquante.' })
      return
    }

    const mode = body.mode === 'remove-glasses' ? 'remove-glasses' : 'try-on'
    const userImg = parseDataUrl(body.userImageDataUrl)

    if (provider === 'openrouter') {
      let frameDataUrl: string | undefined
      if (mode === 'try-on') {
        const frameImg = await loadFrameImage(req, body)
        frameDataUrl = `data:${frameImg.mimeType};base64,${frameImg.data}`
      }
      const result = await callOpenRouterGeminiImage({
        apiKey,
        prompt: mode === 'remove-glasses' ? REMOVE_GLASSES_PROMPT : buildTryOnPrompt(body),
        userDataUrl: body.userImageDataUrl,
        frameDataUrl,
        referer: getRequestOrigin(req),
      })
      sendJson(res, 200, {
        imageDataUrl: result.imageDataUrl,
        modelUsed: result.modelUsed,
        mode,
      })
      return
    }

    const candidateModels = [
      'gemini-2.5-flash-image',
      'gemini-3.1-flash-image',
      'gemini-3.1-flash-lite-image',
    ]

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = []
    if (mode === 'remove-glasses') {
      parts.push({ text: REMOVE_GLASSES_PROMPT })
      parts.push({ inlineData: userImg })
    } else {
      const frameImg = await loadFrameImage(req, body)
      parts.push({ text: buildTryOnPrompt(body) })
      parts.push({ inlineData: userImg })
      parts.push({ inlineData: frameImg })
    }

    const client = new GoogleGenAI({ apiKey })
    let lastErrMsg = 'Impossible d’ajuster la monture pour le moment.'

    for (const model of candidateModels) {
      try {
        const response = await client.models.generateContent({
          model,
          contents: [{ role: 'user', parts }],
          config: { responseModalities: ['IMAGE', 'TEXT'] },
        })
        const respParts = response.candidates?.[0]?.content?.parts ?? []
        for (const part of respParts) {
          if (part.inlineData?.data) {
            const mime = part.inlineData.mimeType || 'image/png'
            sendJson(res, 200, {
              imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
              modelUsed: `${model} (gemini-api)`,
              mode,
            })
            return
          }
        }
      } catch (err: unknown) {
        lastErrMsg = err instanceof Error ? err.message : String(err)
      }
    }

    sendJson(res, 502, { error: lastErrMsg })
  } catch (err: unknown) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Erreur serveur lors de l’essayage.',
    })
  }
}
