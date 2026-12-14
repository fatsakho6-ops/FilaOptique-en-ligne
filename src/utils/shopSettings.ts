import { getApiBaseUrl, getTeamAuthToken, type TeamMemberSession } from './boutiqueSync'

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

export interface PublicShopSettings {
  updatedAt: number
  shopInfo: ShopInfoSettings
  salesRules: SalesRulesSettings
}

export interface TeamSettingsMember extends TeamMemberSession {
  isManager?: boolean
}

export interface TeamSettingsPayload extends PublicShopSettings {
  currentMember: TeamSettingsMember
  teamMembers: TeamSettingsMember[]
}

export const DEFAULT_SHOP_INFO: ShopInfoSettings = {
  address: 'Pikine, en face Saf Bar, Dakar',
  phonePrimary: '77 243 58 22',
  phoneSecondary: '33 834 60 90',
  hours: 'Lun – Sam · 9 h 00 – 20 h 00',
  whatsappUrl: 'https://wa.me/221772435822',
}

export const DEFAULT_SALES_RULES: SalesRulesSettings = {
  advanceAmount: 25000,
  deliveryFee: 2000,
  delayText: 'Le délai dépend de la commande',
}

export const DEFAULT_PUBLIC_SETTINGS: PublicShopSettings = {
  updatedAt: 0,
  shopInfo: { ...DEFAULT_SHOP_INFO },
  salesRules: { ...DEFAULT_SALES_RULES },
}

export async function fetchPublicShopSettings(): Promise<PublicShopSettings> {
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/shop-settings?public=1&t=${Date.now()}`, {
      cache: 'no-store',
    })
    if (!resp.ok) return DEFAULT_PUBLIC_SETTINGS
    const json = (await resp.json()) as Partial<PublicShopSettings>
    return {
      updatedAt: json.updatedAt ?? 0,
      shopInfo: { ...DEFAULT_SHOP_INFO, ...(json.shopInfo || {}) },
      salesRules: { ...DEFAULT_SALES_RULES, ...(json.salesRules || {}) },
    }
  } catch {
    return DEFAULT_PUBLIC_SETTINGS
  }
}

export async function fetchTeamShopSettings(): Promise<TeamSettingsPayload | null> {
  const token = getTeamAuthToken()
  if (!token) return null
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/shop-settings?t=${Date.now()}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!resp.ok) return null
    const json = (await resp.json()) as TeamSettingsPayload
    return {
      updatedAt: json.updatedAt ?? 0,
      shopInfo: { ...DEFAULT_SHOP_INFO, ...(json.shopInfo || {}) },
      salesRules: { ...DEFAULT_SALES_RULES, ...(json.salesRules || {}) },
      currentMember: json.currentMember,
      teamMembers: Array.isArray(json.teamMembers) ? json.teamMembers : [],
    }
  } catch {
    return null
  }
}

async function postTeamSettingsAction<T>(
  body: Record<string, unknown>,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const token = getTeamAuthToken()
  if (!token) return { ok: false, error: 'Session équipe requise.' }
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/shop-settings`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    })
    const json = (await resp.json().catch(() => ({}))) as T & { error?: string }
    if (!resp.ok) {
      return { ok: false, error: json.error || 'Échec de l’enregistrement.' }
    }
    return { ok: true, data: json }
  } catch {
    return { ok: false, error: 'Impossible de joindre le serveur.' }
  }
}

export function saveShopInfoServer(shopInfo: ShopInfoSettings) {
  return postTeamSettingsAction<{ ok: true; shopInfo: ShopInfoSettings }>({
    action: 'update-shop-info',
    shopInfo,
  })
}

export function saveSalesRulesServer(salesRules: SalesRulesSettings) {
  return postTeamSettingsAction<{ ok: true; salesRules: SalesRulesSettings }>({
    action: 'update-sales-rules',
    salesRules,
  })
}

export function changeTeamPasswordServer(currentPassword: string, newPassword: string) {
  return postTeamSettingsAction<{ ok: true }>({
    action: 'change-password',
    currentPassword,
    newPassword,
  })
}

export function addTeamMemberServer(input: {
  name: string
  role: string
  phone: string
  password: string
}) {
  return postTeamSettingsAction<{ ok: true; teamMembers: TeamSettingsMember[] }>({
    action: 'add-member',
    ...input,
  })
}

export function removeTeamMemberServer(memberId: string) {
  return postTeamSettingsAction<{ ok: true; teamMembers: TeamSettingsMember[] }>({
    action: 'remove-member',
    memberId,
  })
}

export function formatSenegalPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^221/, '')
  if (digits.length === 9) {
    return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7, 9)}`
  }
  return raw
}
