import type { IncomingMessage, ServerResponse } from 'node:http'
import type { PushSubscription } from 'web-push'
import { setSecureCors, verifyTeamRequest } from './_lib/teamAuth.js'
import {
  getPublicVapidInfo,
  removePushSubscriptionByEndpoint,
  upsertClientPushSubscription,
  upsertTeamPushSubscription,
} from './_lib/webPush.js'

type VercelReq = IncomingMessage & { body?: unknown; url?: string }

function sendJson(req: VercelReq, res: ServerResponse, status: number, payload: unknown) {
  setSecureCors(req, res)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

async function readBody(req: VercelReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>
  }
  const chunks: Buffer[] = []
  for await (const c of req) {
    chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c))
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
}

function isValidPushSubscription(raw: unknown): raw is PushSubscription {
  if (!raw || typeof raw !== 'object') return false
  const obj = raw as Record<string, unknown>
  const keys = obj.keys as Record<string, unknown> | undefined
  return (
    typeof obj.endpoint === 'string' &&
    obj.endpoint.startsWith('https://') &&
    Boolean(keys) &&
    typeof keys?.p256dh === 'string' &&
    typeof keys?.auth === 'string'
  )
}

export default async function handler(req: VercelReq, res: ServerResponse) {
  setSecureCors(req, res)
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  // GET : retourne uniquement la clé publique VAPID (jamais la clé privée)
  if (req.method === 'GET') {
    sendJson(req, res, 200, getPublicVapidInfo())
    return
  }

  try {
    const body = await readBody(req)

    if (req.method === 'DELETE') {
      const endpoint = typeof body.endpoint === 'string' ? body.endpoint : ''
      if (endpoint) {
        await removePushSubscriptionByEndpoint(endpoint)
      }
      sendJson(req, res, 200, { ok: true })
      return
    }

    if (req.method !== 'POST') {
      sendJson(req, res, 405, { error: 'Méthode non autorisée.' })
      return
    }

    const scope = typeof body.scope === 'string' ? body.scope : ''
    const subscription = body.subscription
    if (!isValidPushSubscription(subscription)) {
      sendJson(req, res, 400, { error: 'Abonnement push invalide.' })
      return
    }

    // 1. Abonnement ÉQUIPE (vérification serveur obligatoire, lié au compte opticien/gérant)
    if (scope === 'team') {
      const member = verifyTeamRequest(req)
      if (!member) {
        sendJson(req, res, 401, { error: 'Connexion équipe requise pour activer ces alertes.' })
        return
      }
      const origin =
        typeof body.origin === 'string' && body.origin.startsWith('https://') ? body.origin : ''
      await upsertTeamPushSubscription({
        endpoint: subscription.endpoint,
        subscription,
        memberId: member.id,
        memberName: member.name,
        memberRole: member.role,
        origin,
        createdAt: Date.now(),
      })
      sendJson(req, res, 200, { ok: true, scope: 'team', member: member.name })
      return
    }

    // 2. Abonnement CLIENT (lié uniquement au numéro de commande/devis + jeton anonyme, SANS téléphone)
    if (scope === 'client') {
      const orderRef = typeof body.orderRef === 'string' ? body.orderRef.trim().slice(0, 32) : ''
      const clientToken =
        typeof body.clientToken === 'string' ? body.clientToken.trim().slice(0, 80) : ''
      if (!orderRef && !clientToken) {
        sendJson(req, res, 400, { error: 'Numéro de commande manquant.' })
        return
      }
      await upsertClientPushSubscription({
        endpoint: subscription.endpoint,
        subscription,
        orderRef,
        clientToken,
        createdAt: Date.now(),
      })
      sendJson(req, res, 200, { ok: true, scope: 'client', orderRef })
      return
    }

    sendJson(req, res, 400, { error: 'Type d’abonnement inconnu.' })
  } catch (err) {
    sendJson(req, res, 500, {
      error: err instanceof Error ? err.message : 'Erreur d’enregistrement push.',
    })
  }
}
