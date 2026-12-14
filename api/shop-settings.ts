import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  isManagerRole,
  setSecureCors,
  verifyTeamRequest,
} from './_lib/teamAuth.js'
import {
  addPersistedTeamMember,
  changePersistedPassword,
  DEFAULT_SALES_RULES,
  DEFAULT_SHOP_INFO,
  loadServerSettings,
  removePersistedTeamMember,
  sanitizeTeamMembers,
  saveServerSettings,
} from './_lib/settingsStore.js'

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

export default async function handler(req: VercelReq, res: ServerResponse) {
  setSecureCors(req, res)
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  try {
    const reqUrl = new URL(req.url || '/api/shop-settings', 'http://localhost')

    // =========================================================================
    // GET ?public=1 : infos vitrine publiques pour le site client (JAMAIS de comptes équipe)
    // =========================================================================
    if (req.method === 'GET' && reqUrl.searchParams.get('public') === '1') {
      const settings = await loadServerSettings()
      sendJson(req, res, 200, {
        updatedAt: settings.updatedAt,
        shopInfo: settings.shopInfo,
        salesRules: settings.salesRules,
      })
      return
    }

    // =========================================================================
    // TOUT LE RESTE EST STRICTEMENT RÉSERVÉ À L'ÉQUIPE CONNECTÉE (401 sinon)
    // =========================================================================
    const member = verifyTeamRequest(req)
    if (!member) {
      sendJson(req, res, 401, {
        error: 'Accès protégé. Connectez-vous à l’espace équipe pour gérer les paramètres.',
      })
      return
    }

    const isManager = isManagerRole(member)

    if (req.method === 'GET') {
      const settings = await loadServerSettings()
      sendJson(req, res, 200, {
        updatedAt: settings.updatedAt,
        shopInfo: settings.shopInfo,
        salesRules: settings.salesRules,
        currentMember: { ...member, isManager },
        teamMembers: isManager ? sanitizeTeamMembers(settings.teamMembers) : [],
      })
      return
    }

    if (req.method !== 'POST') {
      sendJson(req, res, 405, { error: 'Méthode non autorisée.' })
      return
    }

    const body = await readBody(req)
    const action = typeof body.action === 'string' ? body.action : ''

    if (action === 'update-shop-info') {
      const settings = await loadServerSettings()
      const raw = (body.shopInfo || {}) as Record<string, unknown>
      const address =
        typeof raw.address === 'string' && raw.address.trim()
          ? raw.address.trim().slice(0, 160)
          : DEFAULT_SHOP_INFO.address
      const phonePrimary =
        typeof raw.phonePrimary === 'string' && raw.phonePrimary.trim()
          ? raw.phonePrimary.trim().slice(0, 32)
          : DEFAULT_SHOP_INFO.phonePrimary
      const phoneSecondary =
        typeof raw.phoneSecondary === 'string'
          ? raw.phoneSecondary.trim().slice(0, 32)
          : DEFAULT_SHOP_INFO.phoneSecondary
      const hours =
        typeof raw.hours === 'string' && raw.hours.trim()
          ? raw.hours.trim().slice(0, 120)
          : DEFAULT_SHOP_INFO.hours
      const waRaw = typeof raw.whatsappUrl === 'string' ? raw.whatsappUrl.trim() : ''
      const whatsappUrl =
        waRaw.startsWith('https://wa.me/') || waRaw.startsWith('https://api.whatsapp.com/')
          ? waRaw.slice(0, 180)
          : DEFAULT_SHOP_INFO.whatsappUrl

      settings.shopInfo = { address, phonePrimary, phoneSecondary, hours, whatsappUrl }
      await saveServerSettings(settings)
      sendJson(req, res, 200, {
        ok: true,
        updatedAt: settings.updatedAt,
        shopInfo: settings.shopInfo,
      })
      return
    }

    if (action === 'update-sales-rules') {
      const settings = await loadServerSettings()
      const raw = (body.salesRules || {}) as Record<string, unknown>
      const advanceNum = Number(raw.advanceAmount)
      const deliveryNum = Number(raw.deliveryFee)
      const advanceAmount =
        Number.isFinite(advanceNum) && advanceNum >= 0 && advanceNum <= 500000
          ? Math.round(advanceNum)
          : DEFAULT_SALES_RULES.advanceAmount
      const deliveryFee =
        Number.isFinite(deliveryNum) && deliveryNum >= 0 && deliveryNum <= 100000
          ? Math.round(deliveryNum)
          : DEFAULT_SALES_RULES.deliveryFee
      const delayText =
        typeof raw.delayText === 'string' && raw.delayText.trim()
          ? raw.delayText.trim().slice(0, 160)
          : DEFAULT_SALES_RULES.delayText

      settings.salesRules = { advanceAmount, deliveryFee, delayText }
      await saveServerSettings(settings)
      sendJson(req, res, 200, {
        ok: true,
        updatedAt: settings.updatedAt,
        salesRules: settings.salesRules,
      })
      return
    }

    if (action === 'change-password') {
      const resPwd = await changePersistedPassword(
        member.id,
        typeof body.currentPassword === 'string' ? body.currentPassword : '',
        typeof body.newPassword === 'string' ? body.newPassword : '',
      )
      if (!resPwd.ok) {
        sendJson(req, res, resPwd.status, { error: resPwd.error })
        return
      }
      sendJson(req, res, 200, { ok: true })
      return
    }

    if (action === 'add-member') {
      if (!isManager) {
        sendJson(req, res, 403, { error: 'Action réservée au gérant de la boutique.' })
        return
      }
      const resAdd = await addPersistedTeamMember({
        name: typeof body.name === 'string' ? body.name : '',
        role: typeof body.role === 'string' ? body.role : 'Opticien',
        phone: typeof body.phone === 'string' ? body.phone : '',
        password: typeof body.password === 'string' ? body.password : '',
        isManager: Boolean(body.isManager),
      })
      if (!resAdd.ok) {
        sendJson(req, res, resAdd.status, { error: resAdd.error })
        return
      }
      sendJson(req, res, 200, { ok: true, teamMembers: resAdd.members })
      return
    }

    if (action === 'remove-member') {
      if (!isManager) {
        sendJson(req, res, 403, { error: 'Action réservée au gérant de la boutique.' })
        return
      }
      const resRm = await removePersistedTeamMember(
        typeof body.memberId === 'string' ? body.memberId : '',
        member.id,
      )
      if (!resRm.ok) {
        sendJson(req, res, resRm.status, { error: resRm.error })
        return
      }
      sendJson(req, res, 200, { ok: true, teamMembers: resRm.members })
      return
    }

    sendJson(req, res, 400, { error: 'Action de paramètres inconnue.' })
  } catch (err) {
    sendJson(req, res, 500, {
      error: err instanceof Error ? err.message : 'Erreur serveur paramètres.',
    })
  }
}
