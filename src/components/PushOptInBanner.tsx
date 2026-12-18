import { useEffect, useState } from 'react'
import {
  hasActivePushSubscription,
  isIosInstallRequiredForPush,
  subscribeClientWebPush,
} from '../utils/webPushClient'

interface PushOptInBannerProps {
  orderRef: string
  buttonLabel?: string
  helperText?: string
}

export function PushOptInBanner({
  orderRef,
  buttonLabel = 'Être prévenu quand mon devis est prêt',
  helperText = 'Recevez une alerte directement sur votre téléphone, sans partager votre numéro.',
}: PushOptInBannerProps) {
  const [subscribed, setSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)
  const iosNeedsHomeScreen = isIosInstallRequiredForPush()

  useEffect(() => {
    void hasActivePushSubscription().then((active) => {
      if (active) setSubscribed(true)
    })
  }, [])

  const handleActivate = async () => {
    setLoading(true)
    setFeedback(null)
    setIsError(false)
    const res = await subscribeClientWebPush(orderRef)
    setLoading(false)
    if (res.ok) {
      setSubscribed(true)
      setFeedback('Alerte activée. Vous serez prévenu dès que votre suivi avance.')
    } else {
      setIsError(res.reason !== 'ios-install-required')
      setFeedback(res.message)
    }
  }

  return (
    <div className="flex w-full flex-col gap-[10px] rounded-[12px] border border-[#cbd5e1] bg-[#eef2f6] p-[16px]">
      <div className="flex flex-col gap-[4px]">
        <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
          Notification instantanée sur votre téléphone
        </p>
        <p className="font-sans text-[12.5px] leading-[1.45] text-[#475569]">{helperText}</p>
      </div>

      {iosNeedsHomeScreen && (
        <p className="rounded-[10px] border border-[#c5a059] bg-[#fbf7ee] px-[12px] py-[9px] font-sans text-[12.5px] font-medium leading-[1.45] text-[#7a5c1e]">
          Sur iPhone : ajoutez le site à l’écran d’accueil pour recevoir les notifications
          (touchez Partager puis « Sur l’écran d’accueil »).
        </p>
      )}

      {subscribed ? (
        <div className="inline-flex items-center gap-[8px] rounded-[10px] bg-[#e1e8e4] px-[14px] py-[10px] font-sans text-[13.5px] font-semibold text-[#1b2a4a]">
          <span className="inline-flex size-[20px] items-center justify-center rounded-full bg-[#16a34a] text-white">
            <svg className="size-[12px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
          <span>Notifications activées pour la référence {orderRef}</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleActivate()}
          disabled={loading}
          className="inline-flex h-[46px] w-full cursor-pointer items-center justify-center gap-[8px] rounded-[12px] bg-[#1b2a4a] px-[18px] font-sans text-[14.5px] font-semibold text-white shadow-xs transition-colors hover:bg-[#111c33] disabled:cursor-not-allowed disabled:opacity-65"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M15 17H5l1.4-1.4A2 2 0 0 0 7 14.2V11a5 5 0 1 1 10 0v3.2c0 .5.2 1 .6 1.4L19 17h-4Zm-5 0v1a2 2 0 1 0 4 0v-1"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{loading ? 'Activation en cours...' : buttonLabel}</span>
        </button>
      )}

      {feedback && !subscribed && (
        <p
          className={`font-sans text-[12.5px] font-medium ${
            isError ? 'text-red-700' : 'text-[#7a5c1e]'
          }`}
        >
          {feedback}
        </p>
      )}
    </div>
  )
}
