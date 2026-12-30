import {
  getApiBaseUrl,
  getOrCreateClientDossierToken,
  getTeamAuthToken,
} from './boutiqueSync'

export type PushSubscribeOutcome =
  | { ok: true }
  | { ok: false; reason: 'ios-install-required' | 'unsupported' | 'denied' | 'unconfigured' | 'error'; message: string }

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  const output = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i)
  }
  return output
}

export function isIosDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false
  const iosStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  return iosStandalone || mediaStandalone
}

/**
 * Sur iPhone/iPad (iOS 16.4+), les notifications Web Push fonctionnent uniquement
 * après avoir ajouté le site à l'écran d'accueil.
 */
export function isIosInstallRequiredForPush(): boolean {
  return isIosDevice() && !isStandalonePwa()
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined') return false
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export async function registerFilaServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    // Vérification préalable pour éviter l'erreur console "An unknown error occurred when fetching the script"
    const probe = await fetch('/sw.js', { cache: 'no-store' })
    const ct = probe.headers.get('content-type') || ''
    if (!probe.ok || !ct.includes('javascript')) {
      return null
    }
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    return reg
  } catch {
    return null
  }
}

export type PushStatusKind =
  | 'active'
  | 'inactive'
  | 'denied'
  | 'unsupported'
  | 'ios-install-required'

export async function getDetailedPushStatus(): Promise<PushStatusKind> {
  if (isIosInstallRequiredForPush()) return 'ios-install-required'
  if (!isWebPushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const active = await hasActivePushSubscription()
  return active ? 'active' : 'inactive'
}

export async function unsubscribeTeamWebPush(): Promise<boolean> {
  if (!isWebPushSupported()) return false
  try {
    const reg = await navigator.serviceWorker.getRegistration('/')
    const sub = await reg?.pushManager.getSubscription()
    if (!sub) return true
    const endpoint = sub.endpoint
    await sub.unsubscribe()
    await fetch(`${getApiBaseUrl()}/api/push-subscribe`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    }).catch(() => {})
    return true
  } catch {
    return false
  }
}

export async function hasActivePushSubscription(): Promise<boolean> {
  if (!isWebPushSupported()) return false
  try {
    const reg = await navigator.serviceWorker.getRegistration('/')
    if (!reg) return false
    const sub = await reg.pushManager.getSubscription()
    return Boolean(sub && Notification.permission === 'granted')
  } catch {
    return false
  }
}

async function fetchPublicVapidKey(): Promise<string | null> {
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/push-subscribe`, {
      method: 'GET',
      cache: 'no-store',
    })
    if (!resp.ok) return null
    const json = (await resp.json()) as { publicKey?: string; configured?: boolean }
    if (!json.configured || !json.publicKey) return null
    return json.publicKey
  } catch {
    return null
  }
}

async function ensureBrowserSubscription(): Promise<
  { ok: true; subscription: PushSubscription } | { ok: false; outcome: PushSubscribeOutcome }
> {
  if (isIosInstallRequiredForPush()) {
    return {
      ok: false,
      outcome: {
        ok: false,
        reason: 'ios-install-required',
        message: 'Ajoutez le site à l\'écran d\'accueil pour recevoir les notifications sur iPhone.',
      },
    }
  }

  if (!isWebPushSupported()) {
    return {
      ok: false,
      outcome: {
        ok: false,
        reason: 'unsupported',
        message: 'Votre navigateur ne prend pas en charge les notifications push.',
      },
    }
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission()

  if (permission !== 'granted') {
    return {
      ok: false,
      outcome: {
        ok: false,
        reason: 'denied',
        message: 'Autorisez les notifications dans les réglages de votre navigateur pour les recevoir.',
      },
    }
  }

  const publicKey = await fetchPublicVapidKey()
  if (!publicKey) {
    return {
      ok: false,
      outcome: {
        ok: false,
        reason: 'unconfigured',
        message: 'Les notifications push ne sont pas encore configurées sur le serveur.',
      },
    }
  }

  const registration = (await registerFilaServiceWorker()) ?? (await navigator.serviceWorker.ready)
  if (!registration) {
    return {
      ok: false,
      outcome: {
        ok: false,
        reason: 'error',
        message: 'Impossible d\'enregistrer le service de notifications.',
      },
    }
  }

  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    })
  }

  return { ok: true, subscription }
}

/**
 * Abonne le téléphone / navigateur de l'opticien ou du gérant (lié à son compte connecté).
 */
export async function subscribeTeamWebPush(): Promise<PushSubscribeOutcome> {
  const token = getTeamAuthToken()
  if (!token) {
    return {
      ok: false,
      reason: 'error',
      message: 'Connectez-vous à l\'espace équipe pour activer les notifications.',
    }
  }

  try {
    const subRes = await ensureBrowserSubscription()
    if (!subRes.ok) return subRes.outcome

    const resp = await fetch(`${getApiBaseUrl()}/api/push-subscribe`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        scope: 'team',
        origin: window.location.origin,
        subscription: subRes.subscription.toJSON(),
      }),
    })

    if (!resp.ok) {
      return {
        ok: false,
        reason: 'error',
        message: 'Impossible d\'enregistrer les notifications sur le serveur.',
      }
    }
    return { ok: true }
  } catch {
    return {
      ok: false,
      reason: 'error',
      message: 'Une erreur est survenue lors de l\'activation des notifications.',
    }
  }
}

/**
 * Abonne le navigateur du client, lié UNIQUEMENT au numéro de commande/devis (sans numéro de téléphone).
 */
export async function subscribeClientWebPush(orderRef: string): Promise<PushSubscribeOutcome> {
  try {
    const subRes = await ensureBrowserSubscription()
    if (!subRes.ok) return subRes.outcome

    const resp = await fetch(`${getApiBaseUrl()}/api/push-subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scope: 'client',
        orderRef: orderRef.trim(),
        clientToken: getOrCreateClientDossierToken(),
        subscription: subRes.subscription.toJSON(),
      }),
    })

    if (!resp.ok) {
      return {
        ok: false,
        reason: 'error',
        message: 'Impossible d\'enregistrer votre alerte pour le moment.',
      }
    }
    return { ok: true }
  } catch {
    return {
      ok: false,
      reason: 'error',
      message: 'Une erreur est survenue lors de l\'activation des alertes.',
    }
  }
}
