import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  clearSessionCookie,
  createTeamSessionToken,
  setSecureCors,
  setSessionCookie,
  verifyTeamRequest,
} from './_lib/teamAuth.js'
import { authenticatePersistedTeamMember } from './_lib/settingsStore.js'

type VercelReq = IncomingMessage & { body?: unknown }

function sendJson(req: IncomingMessage, res: ServerResponse, statusCode: number, payload: unknown) {
  setSecureCors(req, res)
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

async function readBody(req: VercelReq): Promise<{ phone?: string; password?: string }> {
  if (req.body && typeof req.body === 'object') {
    return req.body as { phone?: string; password?: string }
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as { phone?: string; password?: string }
  }
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? (JSON.parse(raw) as { phone?: string; password?: string }) : {}
}

export default async function handler(req: VercelReq, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    setSecureCors(req, res)
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method === 'GET') {
    const member = verifyTeamRequest(req)
    if (!member) {
      sendJson(req, res, 401, { authenticated: false })
      return
    }
    sendJson(req, res, 200, { authenticated: true, member })
    return
  }

  if (req.method === 'DELETE') {
    clearSessionCookie(res)
    sendJson(req, res, 200, { ok: true })
    return
  }

  if (req.method !== 'POST') {
    sendJson(req, res, 405, { error: 'Méthode non autorisée.' })
    return
  }

  try {
    const body = await readBody(req)
    const member = await authenticatePersistedTeamMember(body.phone || '', body.password || '')
    if (!member) {
      sendJson(req, res, 401, {
        error: 'Téléphone ou mot de passe incorrect. Vérifiez vos identifiants équipe.',
      })
      return
    }
    const token = createTeamSessionToken(member)
    setSessionCookie(res, token)
    sendJson(req, res, 200, { ok: true, token, member })
  } catch {
    sendJson(req, res, 400, { error: 'Requête de connexion invalide.' })
  }
}
