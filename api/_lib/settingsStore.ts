import { list, put } from '@vercel/blob'
import {
  authenticateAgainstRoster,
  getDefaultTeamMembers,
  hashPassword,
  isManagerRole,
  normalizePhone,
  safeEqualHex,
  type StoredTeamMember,
  type TeamMemberInfo,
} from './teamAuth.js'

const SETTINGS_BLOB_PATH = 'fila-optique-settings-v1.json'

export interface ShopInfoSettings {
  address: string
  phonePrimary: string
  phoneSecondary: string
  hours: string
  whatsappUrl: string
}

export interface SalesRulesSettings {
  advanceAmount: number
  deliveryFee: number
  delayText: string
}

export interface ServerBoutiqueSettings {
  updatedAt: number
  shopInfo: ShopInfoSettings
  salesRules: SalesRulesSettings
  teamMembers: StoredTeamMember[]
}

export const DEFAULT_SHOP_INFO: ShopInfoSettings = {
  address: 'Pikine, en face Saf Bar, Dakar',
  phonePrimary: '77 243 58 22',
  phoneSecondary: '33 834 60 90',
  hours: 'Lun - Sam - 9 h 00 - 20 h 00',
  whatsappUrl: 'https://wa.me/221772435822',
}

export const DEFAULT_SALES_RULES: SalesRulesSettings = {
  advanceAmount: 25000,
  deliveryFee: 2000,
  delayText: 'Le délai dépend de la commande',
}

function createDefaultSettings(): ServerBoutiqueSettings {
  return {
    updatedAt: 0,
    shopInfo: { ...DEFAULT_SHOP_INFO },
    salesRules: { ...DEFAULT_SALES_RULES },
    teamMembers: getDefaultTeamMembers(),
  }
}

let memorySettings: ServerBoutiqueSettings = createDefaultSettings()

export async function loadServerSettings(): Promise<ServerBoutiqueSettings> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return memorySettings
  }
  try {
    const { blobs } = await list({ prefix: SETTINGS_BLOB_PATH, limit: 5 })
    const exact = blobs.find((b) => b.pathname === SETTINGS_BLOB_PATH)
    if (!exact) return memorySettings
    const resp = await fetch(exact.url, { cache: 'no-store' })
    if (!resp.ok) return memorySettings
    const parsed = (await resp.json()) as Partial<ServerBoutiqueSettings>
    memorySettings = {
      updatedAt: parsed.updatedAt ?? Date.now(),
      shopInfo: {
        ...DEFAULT_SHOP_INFO,
        ...(parsed.shopInfo || {}),
      },
      salesRules: {
        ...DEFAULT_SALES_RULES,
        ...(parsed.salesRules || {}),
      },
      teamMembers:
        Array.isArray(parsed.teamMembers) && parsed.teamMembers.length > 0
          ? parsed.teamMembers
          : getDefaultTeamMembers(),
    }
    return memorySettings
  } catch {
    return memorySettings
  }
}

export async function saveServerSettings(next: ServerBoutiqueSettings): Promise<void> {
  next.updatedAt = Date.now()
  memorySettings = next
  if (!process.env.BLOB_READ_WRITE_TOKEN) return
  await put(SETTINGS_BLOB_PATH, JSON.stringify(next), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
  })
}

export function sanitizeTeamMembers(members: StoredTeamMember[]): TeamMemberInfo[] {
  return members.map((m) => ({
    id: m.id,
    name: m.name,
    role: m.role,
    phone: m.phone,
    isManager: isManagerRole(m),
  }))
}

export async function authenticatePersistedTeamMember(
  phoneRaw: string,
  passwordRaw: string,
): Promise<TeamMemberInfo | null> {
  const settings = await loadServerSettings()
  return authenticateAgainstRoster(settings.teamMembers, phoneRaw, passwordRaw)
}

export async function changePersistedPassword(
  memberId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const cleanCurrent = currentPassword.trim()
  const cleanNew = newPassword.trim()
  if (cleanNew.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
    }
  }
  const settings = await loadServerSettings()
  const target = settings.teamMembers.find((m) => m.id === memberId)
  if (!target) {
    return { ok: false, status: 404, error: 'Compte membre introuvable.' }
  }
  if (!safeEqualHex(target.passwordHash, hashPassword(cleanCurrent))) {
    return { ok: false, status: 400, error: 'Le mot de passe actuel est incorrect.' }
  }
  target.passwordHash = hashPassword(cleanNew)
  await saveServerSettings(settings)
  return { ok: true }
}

export async function addPersistedTeamMember(input: {
  name: string
  role: string
  phone: string
  password: string
  isManager?: boolean
}): Promise<{ ok: true; members: TeamMemberInfo[] } | { ok: false; status: number; error: string }> {
  const name = input.name.trim()
  const role = input.role.trim() || 'Opticien'
  const phone = normalizePhone(input.phone)
  const password = input.password.trim()

  if (!name || phone.length < 8) {
    return { ok: false, status: 400, error: 'Veuillez renseigner un nom et un numéro valide.' }
  }
  if (password.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'Le mot de passe initial doit contenir au moins 6 caractères.',
    }
  }

  const settings = await loadServerSettings()
  if (settings.teamMembers.some((m) => normalizePhone(m.phone) === phone)) {
    return {
      ok: false,
      status: 409,
      error: 'Un membre de l’équipe utilise déjà ce numéro de téléphone.',
    }
  }

  const newMember: StoredTeamMember = {
    id: `membre-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    role,
    phone,
    isManager: Boolean(input.isManager || /g[eé]rant/i.test(role)),
    passwordHash: hashPassword(password),
  }

  settings.teamMembers = [...settings.teamMembers, newMember]
  await saveServerSettings(settings)
  return { ok: true, members: sanitizeTeamMembers(settings.teamMembers) }
}

export async function removePersistedTeamMember(
  targetId: string,
  requesterId: string,
): Promise<{ ok: true; members: TeamMemberInfo[] } | { ok: false; status: number; error: string }> {
  if (!targetId) {
    return { ok: false, status: 400, error: 'Membre non précisé.' }
  }
  if (targetId === requesterId || targetId === 'gerant-magnone') {
    return {
      ok: false,
      status: 400,
      error: 'Impossible de retirer le compte gérant principal actif.',
    }
  }

  const settings = await loadServerSettings()
  const before = settings.teamMembers.length
  settings.teamMembers = settings.teamMembers.filter((m) => m.id !== targetId)
  if (settings.teamMembers.length === before) {
    return { ok: false, status: 404, error: 'Membre introuvable.' }
  }
  await saveServerSettings(settings)
  return { ok: true, members: sanitizeTeamMembers(settings.teamMembers) }
}
