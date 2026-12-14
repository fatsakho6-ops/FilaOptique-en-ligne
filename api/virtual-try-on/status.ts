import type { IncomingMessage, ServerResponse } from 'node:http'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Méthode non autorisée.' }))
    return
  }

  const hasOpenRouter = Boolean((process.env.OPENROUTER_API_KEY || '').trim())
  const hasGemini = Boolean((process.env.GEMINI_API_KEY || '').trim())

  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(
    JSON.stringify({
      configured: hasOpenRouter || hasGemini,
      provider: hasOpenRouter ? 'openrouter' : 'google',
      sdk: hasOpenRouter ? 'openrouter/gemini-2.5-flash-image' : '@google/genai',
      models: ['gemini-2.5-flash-image', 'gemini-3.1-flash-image'],
    }),
  )
}
