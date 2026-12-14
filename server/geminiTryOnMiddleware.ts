import fs from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'
import { GoogleGenAI } from '@google/genai'

const EXACT_TRYON_PROMPT =
  "Edit the first photo so the person is wearing the exact eyeglasses frame shown in the second photo. Keep the frame's exact shape, thickness, color, bridge, hinges, and proportions from the second photo without altering or distorting its design. If the person in the first photo is already wearing glasses, remove them completely and naturally reconstruct the eyes, eyebrows, skin, and nose bridge underneath before placing the new frame. Fit the glasses naturally on the bridge of the nose with realistic perspective, soft natural shadows on the skin, and subtle realistic lens reflections. Preserve 100% of the person's face, skin texture, expression, headscarf/hair, clothing, pose, and background lighting. Natural, authentic, high-resolution photograph."

const EXACT_SUNGLASSES_TRYON_PROMPT =
  "Edit the first photo so the person is wearing the exact sunglasses shown in the second photo. Keep the frame's exact shape, thickness, color, bridge, hinges, proportions, and especially the exact DARK TINTED / SMOKED SUNGLASSES LENSES from the second photo without altering its design or making the lenses clear. CRITICAL: These are SUNGLASSES — the lenses MUST stay dark smoked tinted (dark black/charcoal/green-smoked tint matching the exact darkness and color of the lenses in the second photo, roughly 75% to 85% opacity so the eyes underneath are heavily shaded and barely visible, NEVER clear or transparent optical lenses). If the person in the first photo is already wearing glasses, remove them completely and naturally reconstruct the eyebrows, skin, and nose bridge underneath before placing the sunglasses. Fit the sunglasses naturally on the bridge of the nose with realistic 3D perspective, soft natural contact shadows on the nose and cheeks, and subtle natural exterior light reflections on the dark tinted lens surface. Preserve 100% of the person's face, skin texture, expression, headscarf/hair, clothing, pose, and background lighting. Natural, authentic, high-resolution photograph."

const EXACT_PHOTOGRAY_TRYON_PROMPT =
  "Edit the first photo so the person is wearing the exact photogray eyeglasses shown in the second photo. Keep the frame's exact shape, thickness, color, bridge, hinges, proportions, and the exact subtle lens tint shown in the second photo without altering or distorting its design. If the person in the first photo is already wearing glasses, remove them completely and naturally reconstruct the eyes, eyebrows, skin, and nose bridge underneath before placing the new frame. Fit the glasses naturally on the bridge of the nose with realistic perspective, soft natural shadows on the skin, and subtle realistic lens reflections. Preserve 100% of the person's face, skin texture, expression, headscarf/hair, clothing, pose, and background lighting. Natural, authentic, high-resolution photograph."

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

const REMOVE_GLASSES_PROMPT =
  "Edit this portrait to completely remove any existing eyeglasses the person is wearing (rims, lenses, reflections, shadows, nose pads, and temple arms) and naturally restore the skin, eyes, eyebrows, and nose bridge underneath. Preserve 100% of the person's facial identity, skin texture, expression, hairstyle or headscarf, clothing, pose, and lighting. Do not add any new glasses. High resolution, sharp focus, photorealistic studio portrait quality."

interface TryOnRequestBody {
  mode?: 'try-on' | 'remove-glasses'
  userImageDataUrl?: string
  frameImagePath?: string
  frameName?: string
  frameColorLabel?: string | null
  frameType?: 'Vue' | 'Soleil' | 'Photogray'
  frameWidthMm?: number | null
  faceWidthMm?: number | null
  quality?: 'ultra-4k' | 'hd'
  lightingMode?: 'studio' | 'natural'
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req: IncomingMessage): Promise<TryOnRequestBody> {
  const chunks: Buffer[] = []
  let totalBytes = 0
  const maxBytes = 25 * 1024 * 1024 // 25 MB limit for HD photos
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += buf.length
    if (totalBytes > maxBytes) {
      throw new Error('Image trop volumineuse (max 25 Mo).')
    }
    chunks.push(buf)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? (JSON.parse(raw) as TryOnRequestBody) : {}
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
  if (!match) {
    throw new Error('Format de photo client invalide (Data URL base64 attendue).')
  }
  return { mimeType: match[1], data: match[2] }
}

function inferMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg'
  if (ext === '.webp') return 'image/webp'
  return 'image/png'
}

async function loadFrameImageFromPublic(
  rootDir: string,
  frameImagePath: string,
): Promise<{ mimeType: string; data: string }> {
  if (frameImagePath.startsWith('data:')) {
    return parseDataUrl(frameImagePath)
  }

  // Sanitize path strictly inside public/ to prevent path traversal
  const cleanedRel = frameImagePath.replace(/^\/+/, '').replace(/\.\./g, '')
  const publicDir = path.resolve(rootDir, 'public')
  const fullPath = path.resolve(publicDir, cleanedRel)
  if (!fullPath.startsWith(publicDir)) {
    throw new Error('Chemin d’image de monture non autorisé.')
  }

  const fileBuf = await fs.readFile(fullPath)
  return {
    mimeType: inferMimeType(fullPath),
    data: fileBuf.toString('base64'),
  }
}

async function callOpenRouterGeminiImage(params: {
  apiKey: string
  prompt: string
  userDataUrl: string
  frameDataUrl?: string
}): Promise<{ imageDataUrl: string; modelUsed: string }> {
  const models = ['google/gemini-2.5-flash-image', 'google/gemini-2.5-flash-image-preview']
  const content: Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }> = [
    { type: 'text', text: params.prompt },
    { type: 'image_url', image_url: { url: params.userDataUrl } },
  ]
  if (params.frameDataUrl) {
    content.push({ type: 'image_url', image_url: { url: params.frameDataUrl } })
  }

  let lastErr = 'Impossible de générer l’image via OpenRouter.'
  for (const model of models) {
    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://127.0.0.1:5173',
        'X-Title': 'Fila Optique Virtual Try-On',
      },
      body: JSON.stringify({
        model,
        modalities: ['image', 'text'],
        messages: [{ role: 'user', content }],
      }),
    })

    const json = (await resp.json().catch(() => null)) as {
      error?: { message?: string }
      choices?: Array<{
        message?: {
          images?: Array<{ image_url?: { url?: string } }>
          content?: string | Array<{ type?: string; image_url?: { url?: string } }>
        }
      }>
    } | null

    if (!resp.ok) {
      lastErr = json?.error?.message || `Erreur OpenRouter (${resp.status}).`
      if (resp.status === 401 || resp.status === 402 || resp.status === 403) {
        throw new Error(lastErr)
      }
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
  }
  throw new Error(lastErr)
}

export function geminiTryOnServerPlugin(): Plugin {
  let rootDir = process.cwd()
  let serverEnvKey = ''

  const resolveApiKey = (req: IncomingMessage): { provider: 'openrouter' | 'google'; key: string } => {
    const freshEnv = loadEnv('development', rootDir, '')
    const openRouterEnv = (freshEnv.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY || '').trim()
    if (openRouterEnv) {
      return { provider: 'openrouter', key: openRouterEnv }
    }
    const headerVal = req.headers['x-gemini-api-key']
    if (typeof headerVal === 'string' && headerVal.trim()) {
      const cleaned = headerVal.trim()
      return { provider: cleaned.startsWith('sk-or-') ? 'openrouter' : 'google', key: cleaned }
    }
    const geminiEnv = (freshEnv.GEMINI_API_KEY || process.env.GEMINI_API_KEY || serverEnvKey || '').trim()
    if (geminiEnv) {
      return { provider: geminiEnv.startsWith('sk-or-') ? 'openrouter' : 'google', key: geminiEnv }
    }
    return { provider: 'google', key: '' }
  }

  const attachRoutes = (middlewares: {
    use: (
      handler: (
        req: IncomingMessage,
        res: ServerResponse,
        next: () => void,
      ) => void | Promise<void>,
    ) => void
  }) => {
    middlewares.use(async (req, res, next) => {
      const urlPath = (req.url || '').split('?')[0]

      if (urlPath === '/api/virtual-try-on/status' && req.method === 'GET') {
        const freshEnv = loadEnv('development', rootDir, '')
        const hasOpenRouter = Boolean(
          (freshEnv.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY || '').trim(),
        )
        const hasGemini = Boolean(
          (freshEnv.GEMINI_API_KEY || process.env.GEMINI_API_KEY || serverEnvKey || '').trim(),
        )
        sendJson(res, 200, {
          configured: hasOpenRouter || hasGemini,
          provider: hasOpenRouter ? 'openrouter' : 'google',
          sdk: hasOpenRouter ? 'openrouter/gemini-2.5-flash-image' : '@google/genai',
          models: ['gemini-2.5-flash-image', 'gemini-3.1-flash-image'],
        })
        return
      }

      if (urlPath !== '/api/virtual-try-on') {
        next()
        return
      }

      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'Méthode non autorisée. Utilisez POST.' })
        return
      }

      try {
        const { provider, key: apiKey } = resolveApiKey(req)
        if (!apiKey) {
          sendJson(res, 400, {
            error:
              'Clé API absente. Ajoutez OPENROUTER_API_KEY ou GEMINI_API_KEY dans le fichier .env du projet.',
            code: 'MISSING_API_KEY',
          })
          return
        }

        const body = await readJsonBody(req)
        if (!body.userImageDataUrl) {
          sendJson(res, 400, { error: 'Photo client manquante.' })
          return
        }

        const mode = body.mode === 'remove-glasses' ? 'remove-glasses' : 'try-on'
        const userImg = parseDataUrl(body.userImageDataUrl)

        if (provider === 'openrouter') {
          let frameDataUrl: string | undefined
          if (mode === 'try-on') {
            if (!body.frameImagePath) {
              sendJson(res, 400, { error: 'Chemin de la monture manquant.' })
              return
            }
            const frameImg = await loadFrameImageFromPublic(rootDir, body.frameImagePath)
            frameDataUrl = `data:${frameImg.mimeType};base64,${frameImg.data}`
          }
          const result = await callOpenRouterGeminiImage({
            apiKey,
            prompt: mode === 'remove-glasses' ? REMOVE_GLASSES_PROMPT : buildTryOnPrompt(body),
            userDataUrl: body.userImageDataUrl,
            frameDataUrl,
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
          'gemini-3-pro-image',
        ]

        const parts: Array<
          { text: string } | { inlineData: { mimeType: string; data: string } }
        > = []

        if (mode === 'remove-glasses') {
          parts.push({ text: REMOVE_GLASSES_PROMPT })
          parts.push({ inlineData: userImg })
        } else {
          if (!body.frameImagePath) {
            sendJson(res, 400, { error: 'Chemin de la monture manquant.' })
            return
          }
          const frameImg = await loadFrameImageFromPublic(rootDir, body.frameImagePath)
          parts.push({ text: buildTryOnPrompt(body) })
          parts.push({ inlineData: userImg })
          parts.push({ inlineData: frameImg })
        }

        // Try Gemini Developer API first; if key is an AQ.* key and hits quota, also try Vertex AI Express Mode
        const clients: Array<{ label: string; client: GoogleGenAI }> = [
          { label: 'gemini-api', client: new GoogleGenAI({ apiKey }) },
        ]
        if (apiKey.startsWith('AQ.')) {
          clients.push({
            label: 'vertex-express',
            client: new GoogleGenAI({ vertexai: true, apiKey }),
          })
        }

        let lastErrMsg = 'Impossible de générer le rendu photo-réaliste Gemini.'
        let hitQuota429 = false

        for (const { label, client } of clients) {
          for (const model of candidateModels) {
            try {
              const response = await client.models.generateContent({
                model,
                contents: [{ role: 'user', parts }],
                config: {
                  responseModalities: ['IMAGE', 'TEXT'],
                },
              })

              const respParts = response.candidates?.[0]?.content?.parts ?? []
              for (const part of respParts) {
                if (part.inlineData?.data) {
                  const mime = part.inlineData.mimeType || 'image/png'
                  sendJson(res, 200, {
                    imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
                    modelUsed: `${model} (${label})`,
                    mode,
                  })
                  return
                }
              }
              lastErrMsg = `Le modèle ${model} n’a retourné aucune image.`
            } catch (modelErr: unknown) {
              const msg = modelErr instanceof Error ? modelErr.message : String(modelErr)
              lastErrMsg = msg
              if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
                hitQuota429 = true
                // Move to next client if quota is exhausted across Gemini Developer API
                break
              }
              if (
                label === 'gemini-api' &&
                (msg.includes('API_KEY_INVALID') || msg.includes('401'))
              ) {
                sendJson(res, 401, {
                  error:
                    'Clé API Gemini invalide ou expirée. Vérifiez GEMINI_API_KEY dans votre fichier .env.',
                  detail: msg,
                })
                return
              }
            }
          }
        }

        if (hitQuota429) {
          sendJson(res, 429, {
            error:
              'Votre clé Gemini est valide mais le quota de génération d’images est à 0 sur le plan gratuit. Activez la facturation sur Google AI Studio (aistudio.google.com) ou activez Vertex AI sur votre projet Google Cloud, puis réessayez.',
            code: 'QUOTA_EXCEEDED',
            detail: lastErrMsg,
          })
          return
        }

        sendJson(res, 502, {
          error: lastErrMsg,
        })
      } catch (err: unknown) {
        sendJson(res, 500, {
          error: err instanceof Error ? err.message : 'Erreur serveur lors de l’essayage IA.',
        })
      }
    })
  }

  return {
    name: 'fila-optique-gemini-tryon-api',
    configResolved(config) {
      rootDir = config.root
      const env = loadEnv(config.mode, rootDir, '')
      serverEnvKey = (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim()
    },
    configureServer(server) {
      attachRoutes(server.middlewares)
    },
    configurePreviewServer(server) {
      attachRoutes(server.middlewares)
    },
  }
}
