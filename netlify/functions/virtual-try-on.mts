import { GoogleGenAI } from '@google/genai'

declare const Netlify: {
  env: {
    get(key: string): string | undefined
  }
}

const EXACT_TRYON_PROMPT =
  "Edit the first photo so the person is wearing the exact eyeglasses frame shown in the second photo. Keep the frame's exact shape, thickness, color, bridge, hinges, and proportions from the second photo without altering or distorting its design. If the person in the first photo is already wearing glasses, remove them completely and naturally reconstruct the eyes, eyebrows, skin, and nose bridge underneath before placing the new frame. Fit the glasses naturally on the bridge of the nose with realistic perspective, soft natural shadows on the skin, and subtle realistic lens reflections. Preserve 100% of the person's face, skin texture, expression, headscarf/hair, clothing, pose, and background lighting. Natural, authentic, high-resolution photograph."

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
  frameName?: string
  frameColorLabel?: string | null
  frameType?: 'Vue' | 'Soleil' | 'Photogray'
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

function resolveApiKey(req: Request): { provider: 'openrouter' | 'google'; key: string } {
  const openRouterEnv = (Netlify.env.get('OPENROUTER_API_KEY') || '').trim()
  if (openRouterEnv) {
    return { provider: 'openrouter', key: openRouterEnv }
  }
  const headerVal = (req.headers.get('x-gemini-api-key') || '').trim()
  if (headerVal) {
    return { provider: headerVal.startsWith('sk-or-') ? 'openrouter' : 'google', key: headerVal }
  }
  const geminiEnv = (Netlify.env.get('GEMINI_API_KEY') || '').trim()
  if (geminiEnv) {
    return { provider: geminiEnv.startsWith('sk-or-') ? 'openrouter' : 'google', key: geminiEnv }
  }
  return { provider: 'google', key: '' }
}

async function fetchFrameImageFromSite(
  reqUrl: string,
  frameImagePath: string,
): Promise<{ mimeType: string; data: string }> {
  if (frameImagePath.startsWith('data:')) {
    return parseDataUrl(frameImagePath)
  }

  const origin = new URL(reqUrl).origin
  const cleanedPath = `/${frameImagePath.replace(/^\/+/, '').replace(/\.\./g, '')}`
  const targetUrl = new URL(cleanedPath, origin)
  if (targetUrl.origin !== origin) {
    throw new Error('Chemin d’image de monture non autorisé.')
  }

  const resp = await fetch(targetUrl.toString())
  if (!resp.ok) {
    throw new Error(`Impossible de charger le visuel de la monture (${resp.status}).`)
  }
  const mimeType = resp.headers.get('content-type')?.split(';')[0] || 'image/png'
  const arrayBuf = await resp.arrayBuffer()
  const base64 = Buffer.from(arrayBuf).toString('base64')
  return { mimeType, data: base64 }
}

async function callOpenRouterGeminiImage(params: {
  apiKey: string
  prompt: string
  userDataUrl: string
  frameDataUrl?: string
  referer: string
}): Promise<{ imageDataUrl: string; modelUsed: string }> {
  const models = ['google/gemini-2.5-flash-image', 'google/gemini-2.5-flash-image-preview']
  const content: Array<
    { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
  > = [
    { type: 'text', text: params.prompt },
    { type: 'image_url', image_url: { url: params.userDataUrl } },
  ]
  if (params.frameDataUrl) {
    content.push({ type: 'image_url', image_url: { url: params.frameDataUrl } })
  }

  let lastErr = 'Impossible de générer l’image.'
  for (const model of models) {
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
      lastErr = json?.error?.message || `Erreur serveur (${resp.status}).`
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

export default async (req: Request): Promise<Response> => {
  const url = new URL(req.url)

  if (url.pathname === '/api/virtual-try-on/status' && req.method === 'GET') {
    const hasOpenRouter = Boolean((Netlify.env.get('OPENROUTER_API_KEY') || '').trim())
    const hasGemini = Boolean((Netlify.env.get('GEMINI_API_KEY') || '').trim())
    return Response.json({
      configured: hasOpenRouter || hasGemini,
      provider: hasOpenRouter ? 'openrouter' : 'google',
      sdk: hasOpenRouter ? 'openrouter/gemini-2.5-flash-image' : '@google/genai',
      models: ['gemini-2.5-flash-image', 'gemini-3.1-flash-image'],
    })
  }

  if (req.method !== 'POST') {
    return Response.json({ error: 'Méthode non autorisée. Utilisez POST.' }, { status: 405 })
  }

  try {
    const { provider, key: apiKey } = resolveApiKey(req)
    if (!apiKey) {
      return Response.json(
        {
          error: 'Service d’essayage non configuré sur le serveur.',
          code: 'MISSING_API_KEY',
        },
        { status: 400 },
      )
    }

    const body = (await req.json().catch(() => ({}))) as TryOnRequestBody
    if (!body.userImageDataUrl) {
      return Response.json({ error: 'Photo client manquante.' }, { status: 400 })
    }

    const mode = body.mode === 'remove-glasses' ? 'remove-glasses' : 'try-on'
    const userImg = parseDataUrl(body.userImageDataUrl)

    if (provider === 'openrouter') {
      let frameDataUrl: string | undefined
      if (mode === 'try-on') {
        if (!body.frameImagePath) {
          return Response.json({ error: 'Chemin de la monture manquant.' }, { status: 400 })
        }
        const frameImg = await fetchFrameImageFromSite(req.url, body.frameImagePath)
        frameDataUrl = `data:${frameImg.mimeType};base64,${frameImg.data}`
      }

      const result = await callOpenRouterGeminiImage({
        apiKey,
        prompt: mode === 'remove-glasses' ? REMOVE_GLASSES_PROMPT : buildTryOnPrompt(body),
        userDataUrl: body.userImageDataUrl,
        frameDataUrl,
        referer: url.origin,
      })

      return Response.json({
        imageDataUrl: result.imageDataUrl,
        modelUsed: result.modelUsed,
        mode,
      })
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
      if (!body.frameImagePath) {
        return Response.json({ error: 'Chemin de la monture manquant.' }, { status: 400 })
      }
      const frameImg = await fetchFrameImageFromSite(req.url, body.frameImagePath)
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
            return Response.json({
              imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
              modelUsed: `${model} (gemini-api)`,
              mode,
            })
          }
        }
      } catch (err: unknown) {
        lastErrMsg = err instanceof Error ? err.message : String(err)
      }
    }

    return Response.json({ error: lastErrMsg }, { status: 502 })
  } catch (err: unknown) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur lors de l’essayage.' },
      { status: 500 },
    )
  }
}

export const config = {
  path: ['/api/virtual-try-on', '/api/virtual-try-on/status'],
  method: ['GET', 'POST'],
}
