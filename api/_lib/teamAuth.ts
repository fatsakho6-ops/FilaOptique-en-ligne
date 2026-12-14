import crypto from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

export interface TeamMemberInfo {
  id: string
  name: string
  role: string
  phone: string
  isManager?: boolean
}

export interface StoredTeamMember extends TeamMemberInfo {
  passwordHash: string // sha256(salt + ':' + password)
}

const PASSWORD_SALT = 'fila-optique-pikine-2026-v1'
const SESSION_COOKIE_NAME = 'fila_team_session'
const SESSION_TTL_MS = 12 * 60 * 60 * 1000 // 12 heures

export function hashPassword(password: string): string {
  return crypto
    .createHash('sha256')
    .update(`${PASSWORD_SALT}:${password}`)
    .digest('hex')
}

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '').replace(/^221/, '')
}

export function isManagerRole(member: Pick<TeamMemberInfo, 'id' | 'role' | 'isManager'>): boolean {
  return Boolean(
    member.isManager ||
      member.id === 'gerant-magnone' ||
      /g[eé]rant/i.test(member.role || ''),
  )
}

function getSigningSecret(): string {
  return (
    process.env.TEAM_SESSION_SECRET ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    process.env.OPENROUTER_API_KEY ||
    'fila-optique-dev-fallback-secret-change-in-prod'
  )
}

export function getDefaultTeamMembers(): StoredTeamMember[] {
  const envJson = (process.env.TEAM_ACCOUNTS_JSON || '').trim()
  if (envJson) {
    try {
      const parsed = JSON.parse(envJson) as Array<{
        id: string
        name: string
        role: string
        phone: string
        isManager?: boolean
        password?: string
        passwordHash?: string
      }>
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((m) => ({
          id: m.id,
          name: m.name,
          role: m.role,
          phone: normalizePhone(m.phone),
          isManager: Boolean(m.isManager || /g[eé]rant/i.test(m.role)),
          passwordHash: m.passwordHash || hashPassword(m.password || ''),
        }))
      }
    } catch {
      // fallback to built-in team roster
    }
  }

  // Comptes nominatifs individuels de l'équipe Fila Optique (vérifiés côté serveur uniquement)
  return [
    {
      id: 'gerant-magnone',
      name: 'Magnone Biteye',
      role: 'Opticien et gérant',
      phone: '772435822',
      isManager: true,
      passwordHash: hashPassword('Fila@2026!'),
    },
    {
      id: 'opticien-pikine',
      name: 'Opticien Comptoir Pikine',
      role: 'Opticien adjoint',
      phone: '779209797',
      isManager: false,
      passwordHash: hashPassword('Opticien@2026!'),
    },
  ]
}

export function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function authenticateAgainstRoster(
  members: StoredTeamMember[],
  phoneRaw: string,
  passwordRaw: string,
): TeamMemberInfo | null {
  const phone = normalizePhone(phoneRaw)
  const password = passwordRaw.trim()
  if (!phone || !password) return null

  const candidateHash = hashPassword(password)
  for (const member of members) {
    if (normalizePhone(member.phone) === phone && safeEqualHex(member.passwordHash, candidateHash)) {
      return {
        id: member.id,
        name: member.name,
        role: member.role,
        phone: normalizePhone(member.phone),
        isManager: isManagerRole(member),
      }
    }
  }
  return null
}

export function authenticateTeamMember(
  phoneRaw: string,
  passwordRaw: string,
): TeamMemberInfo | null {
  return authenticateAgainstRoster(getDefaultTeamMembers(), phoneRaw, passwordRaw)
}

export function createTeamSessionToken(member: TeamMemberInfo): string {
  const payload = {
    sub: member.id,
    name: member.name,
    role: member.role,
    phone: member.phone,
    isManager: isManagerRole(member),
    exp: Date.now() + SESSION_TTL_MS,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url')
  return `${encoded}.${sig}`
}

export function verifyTeamSessionToken(token: string): TeamMemberInfo | null {
  if (!token || !token.includes('.')) return null
  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url')
  if (!safeEqualHex(sig, expectedSig)) return null

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string
      name?: string
      role?: string
      phone?: string
      isManager?: boolean
      exp?: number
    }
    if (!parsed.exp || Date.now() > parsed.exp || !parsed.sub || !parsed.name) {
      return null
    }
    return {
      id: parsed.sub,
      name: parsed.name,
      role: parsed.role || 'Équipe Fila Optique',
      phone: parsed.phone || '',
      isManager: isManagerRole({
        id: parsed.sub,
        role: parsed.role || '',
        isManager: parsed.isManager,
      }),
    }
  } catch {
    return null
  }
}

function parseCookie(req: IncomingMessage, name: string): string | null {
  const cookieHeader = req.headers.cookie
  if (!cookieHeader) return null
  const parts = cookieHeader.split(';')
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=')
    if (k === name) {
      return decodeURIComponent(rest.join('='))
    }
  }
  return null
}

export function verifyTeamRequest(req: IncomingMessage): TeamMemberInfo | null {
  const authHeader = req.headers.authorization
  const bearer = Array.isArray(authHeader) ? authHeader[0] : authHeader
  if (bearer && bearer.startsWith('Bearer ')) {
    const member = verifyTeamSessionToken(bearer.slice(7).trim())
    if (member) return member
  }
  const cookieToken = parseCookie(req, SESSION_COOKIE_NAME)
  if (cookieToken) {
    return verifyTeamSessionToken(cookieToken)
  }
  return null
}

export function setSessionCookie(res: ServerResponse, token: string) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000)
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`,
  )
}

export function clearSessionCookie(res: ServerResponse) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0`,
  )
}

const ALLOWED_ORIGINS = new Set([
  'https://fila-optique-en-ligne.vercel.app',
  'https://fila-optique-agent.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

export function setSecureCors(req: IncomingMessage, res: ServerResponse) {
  const originHeader = req.headers.origin
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader || ''
  if (origin && (ALLOWED_ORIGINS.has(origin) || origin.endsWith('.vercel.app'))) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Credentials', 'true')
  }
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
}

function getRxEncryptionKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(`fila-rx-aes256:${getSigningSecret()}`)
    .digest()
}

export function encryptRxBuffer(plain: Buffer): Buffer {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', getRxEncryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()])
  const authTag = cipher.getAuthTag()
  // Format: [12-byte IV][16-byte AuthTag][Ciphertext]
  return Buffer.concat([iv, authTag, encrypted])
}

export function decryptRxBuffer(packed: Buffer): Buffer {
  const iv = packed.subarray(0, 12)
  const authTag = packed.subarray(12, 28)
  const ciphertext = packed.subarray(28)
  const decipher = crypto.createDecipheriv('aes-256-gcm', getRxEncryptionKey(), iv)
  decipher.setAuthTag(authTag)
  return Buffer.concat([decipher.update(ciphertext), decipher.final()])
}
