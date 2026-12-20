import { useState } from 'react'
import { WHATSAPP_URL } from '../data/accueilData'
import { FULL_SHEET_360_IDS } from '../data/frame360Views'
import {
  formatFcfa,
  getPaymentMethodLabel,
  type CartLineItem,
  type PlacedOrder,
} from '../data/orderTypes'
import { PushOptInBanner } from './PushOptInBanner'

interface ConfirmationEtSuiviPageProps {
  mode: 'confirmation' | 'suivi'
  order: PlacedOrder
  onGoToTracking: () => void
  onNavigateHome: () => void
}

function getThumb(item: CartLineItem): string {
  if (FULL_SHEET_360_IDS.has(item.frame.id)) {
    return `/assets/360/${item.frame.id}-trois-quarts.webp`
  }
  return item.frame.image
}

export function ConfirmationEtSuiviPage({
  mode,
  order,
  onGoToTracking,
  onNavigateHome,
}: ConfirmationEtSuiviPageProps) {
  const [trackingStep, setTrackingStep] = useState<1 | 2 | 3 | 4>(mode === 'confirmation' ? 1 : 2)
  const activeStep = mode === 'confirmation' ? 1 : trackingStep

  const firstName = order.fullName.trim().split(/\s+/)[0] || 'Client'
  const isDelivery = order.deliveryMode === 'livraison'
  const hasPrescriptionFrame = order.items.some((i) => i.frame.type === 'Vue')

  const steps = isDelivery
    ? [
        {
          num: 1 as const,
          code: '01',
          shortLabel: 'Bon reçu',
          title: 'Bon enregistré à Pikine',
          subtitle: order.createdAtLabel,
          opticianNote:
            'Votre bon est bien arrivé au comptoir de Pikine. Nous vérifions la disponibilité et le centrage de votre monture avant sa mise en étui.',
        },
        {
          num: 2 as const,
          code: '02',
          shortLabel: 'Atelier',
          title: hasPrescriptionFrame ? 'Montage des verres' : 'Contrôle et mise en étui',
          subtitle: hasPrescriptionFrame ? 'Atelier optique - Le délai dépend de la commande' : 'Étui rigide et microfibre',
          opticianNote: hasPrescriptionFrame
            ? 'Magnone contrôle le centrage de vos verres correcteurs et ajuste l’équilibre des branches avant l’emballage.'
            : 'Magnone vérifie les charnières, nettoie les verres et prépare votre étui rigide Fila Optique avec sa chiffonnette.',
        },
        {
          num: 3 as const,
          code: '03',
          shortLabel: 'Coursier',
          title: 'En route vers votre quartier',
          subtitle: 'Appel 15 min avant arrivée',
          opticianNote:
            'Votre paire est confiée à notre coursier sur Dakar. Il vous appelle au téléphone juste avant son passage.',
        },
        {
          num: 4 as const,
          code: '04',
          shortLabel: 'Remise',
          title: 'Remise en main propre',
          subtitle: 'À votre adresse à Dakar',
          opticianNote:
            'Votre commande est bien livrée. Passez quand vous souhaitez à Pikine pour un réglage gratuit de vos branches.',
        },
      ]
    : [
        {
          num: 1 as const,
          code: '01',
          shortLabel: 'Bon reçu',
          title: 'Bon enregistré à Pikine',
          subtitle: order.createdAtLabel,
          opticianNote:
            'Votre bon est bien arrivé au comptoir de Pikine. Nous réservons votre monture à votre nom dès maintenant.',
        },
        {
          num: 2 as const,
          code: '02',
          shortLabel: 'Atelier',
          title: hasPrescriptionFrame ? 'Montage des verres' : 'Préparation au comptoir',
          subtitle: hasPrescriptionFrame ? 'Atelier optique - Le délai dépend de la commande' : 'Le délai dépend de la commande',
          opticianNote: hasPrescriptionFrame
            ? 'Magnone prépare vos verres selon votre correction et vérifie la tenue de la monture avant votre venue.'
            : 'Magnone prépare votre étui rigide, vérifie les branches et met votre paire de côté à votre nom.',
        },
        {
          num: 3 as const,
          code: '03',
          shortLabel: 'Prête',
          title: 'Vous attend en boutique',
          subtitle: 'Pikine, en face Saf Bar',
          opticianNote:
            'Votre paire est prête au comptoir. Nous prendrons 2 minutes sur place pour ajuster la monture à votre visage.',
        },
        {
          num: 4 as const,
          code: '04',
          shortLabel: 'Retirée',
          title: 'Retirée et ajustée',
          subtitle: 'Merci pour votre visite',
          opticianNote:
            'Merci pour votre passage chez Fila Optique. L’entretien et les petits réglages restent offerts à la boutique.',
        },
      ]

  const currentStepData = steps[activeStep - 1]
  const progressPercent = ((activeStep - 1) / (steps.length - 1)) * 100

  const itemsSummaryForWa = order.items
    .map((i) => `${i.frame.name} (${i.quantity})`)
    .join(', ')

  const whatsappFollowHref = `${WHATSAPP_URL}?text=${encodeURIComponent(
    `Bonjour Fila Optique, je souhaite suivre mon bon ${order.orderNumber} : ${itemsSummaryForWa} (${order.fullName} - ${order.phone}).`,
  )}`

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[24px] px-[16px] pt-[16px] pb-[112px] md:px-[24px] lg:gap-[28px] lg:px-[40px] lg:py-[32px]">
      {/* En-tête éditorial « Bon de commande optique » - signature unique Fila Optique */}
      <section className="relative overflow-hidden rounded-[18px] border border-[#dfcfa8] bg-[#faf8f3] p-[22px] sm:p-[28px] lg:p-[32px]">
        <div className="flex flex-col justify-between gap-[18px] md:flex-row md:items-end">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-[10px]">
            <div className="inline-flex items-center gap-[10px] rounded-[999px] border border-[#d6c294] bg-white px-[14px] py-[6px]">
              <img
                src="/assets/petites-lunettes.svg"
                alt=""
                aria-hidden="true"
                className="block h-[13px] w-auto shrink-0"
              />
              <span className="font-sans text-[12px] font-semibold tracking-[0.02em] text-[#8e6e30]">
                {mode === 'confirmation'
                  ? 'Bon confirmé - Boutique de Pikine'
                  : `Suivi atelier - Étape ${currentStepData.code} sur 04`}
              </span>
            </div>

            {mode === 'confirmation' ? (
              <>
                <h1 className="font-serif text-[34px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[46px]">
                  Merci {firstName}, votre paire est{' '}
                  <span className="italic text-[#8e6e30]">entre de bonnes mains</span>.
                </h1>
                <p className="max-w-[640px] font-sans text-[15px] leading-[1.55] text-[#49556e]">
                  Votre bon n° <strong className="text-[#1b2a4a]">{order.orderNumber}</strong> a été
                  transmis au comptoir de Pikine.{' '}
                  <strong className="text-[#1b2a4a]">
                    Nous vous appelons dès que votre commande est prête.
                  </strong>
                </p>
                <div className="flex flex-wrap items-center gap-[8px] font-sans text-[13px] font-semibold text-[#1b2a4a]">
                  <span className="rounded-[999px] border border-[#e6dcc4] bg-white px-[12px] py-[5px]">
                    Paiement : {getPaymentMethodLabel(order.paymentMethod)}
                  </span>
                  <span className="rounded-[999px] border border-[#e6dcc4] bg-white px-[12px] py-[5px]">
                    {isDelivery ? `Livraison : ${order.address}` : 'Retrait en boutique à Pikine'}
                  </span>
                  <span className="rounded-[999px] border border-[#e6dcc4] bg-white px-[12px] py-[5px]">
                    Total : {formatFcfa(order.total)}
                  </span>
                </div>
                <PushOptInBanner
                  orderRef={order.orderNumber}
                  buttonLabel="Être prévenu quand mon devis est prêt"
                  helperText="Recevez une alerte sur votre téléphone dès que votre devis ou vos lunettes sont prêts (sans numéro de téléphone)."
                />
                <a
                  href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                    `Bonjour Fila Optique, je viens de passer une commande sur le site.\nBon n° : ${order.orderNumber}\nClient : ${order.fullName || 'Client'}\nTéléphone : ${order.phone || '-'}\nMode : ${isDelivery ? `Livraison (${order.address})`: 'Retrait à la boutique de Pikine'}\nMontant total : ${formatFcfa(order.total)}`,
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex h-[44px] items-center justify-center rounded-[12px] bg-[#16a34a] px-[20px] font-sans text-[14.5px] font-bold text-white shadow-sm transition-colors hover:bg-[#15803d]"
                >
                  Voir mon devis sur WhatsApp
                </a>
              </>
            ) : (
              <>
                <h1 className="font-serif text-[34px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[46px]">
                  {currentStepData.title}
                </h1>
                <p className="max-w-[640px] font-sans text-[15px] leading-[1.55] text-[#49556e]">
                  Bon n° <strong className="text-[#1b2a4a]">{order.orderNumber}</strong> -{' '}
                  {order.fullName} - {isDelivery ? 'Livraison partout au Sénégal' : 'Retrait à Pikine'}
                </p>
              </>
            )}
          </div>

          {/* Cachet / Référence bon façon comptoir optique */}
          <div className="flex shrink-0 flex-row items-center justify-between gap-[16px] rounded-[14px] border border-[#e6dcc4] bg-white px-[18px] py-[14px] md:flex-col md:items-end md:gap-[4px]">
            <span className="font-sans text-[11.5px] font-semibold tracking-[0.06em] text-[#8e6e30] uppercase">
              Bon d’atelier
            </span>
            <span className="font-serif text-[26px] font-bold leading-none text-[#1b2a4a]">
              {order.orderNumber}
            </span>
            <span className="hidden font-sans text-[12px] text-[#49556e] md:block">
              {order.createdAtLabel}
            </span>
          </div>
        </div>
      </section>

      {/* Corps en 2 colonnes : Carnet d'atelier à gauche + Bon récapitulatif à droite */}
      <div className="flex w-full flex-col items-start gap-[24px] lg:flex-row lg:gap-[32px]">
        {/* COLONNE GAUCHE : Frise horizontale d'atelier + Mot de l'opticien + 4 cartes jalons */}
        <section className="flex w-full min-w-0 flex-1 flex-col gap-[22px] rounded-[18px] border border-[#eceef2] bg-white p-[20px] sm:p-[28px]">
          <div className="flex flex-wrap items-baseline justify-between gap-[12px]">
            <h2 className="font-serif text-[28px] font-bold leading-[1.15] text-[#1b2a4a] sm:text-[32px]">
              Carnet <span className="italic text-[#8e6e30]">d’atelier</span>
            </h2>
            <span className="font-sans text-[12.5px] font-medium text-[#49556e]">
              {mode === 'suivi'
                ? 'Cliquez sur une étape pour voir le détail'
                : 'Avancement en temps réel'}
            </span>
          </div>

          {/* Frise horizontale personnalisée 01 - 02 - 03 - 04 (remplace la liste verticale générique) */}
          <div className="rounded-[14px] bg-[#f8f9fa] px-[14px] py-[18px] sm:px-[22px]">
            <div className="relative">
              {/* Rail de fond */}
              <div
                aria-hidden="true"
                className="absolute top-[17px] right-[12%] left-[12%] h-[3px] rounded-full bg-[#e3e6ec]"
              />
              {/* Rail doré d'avancement */}
              <div
                aria-hidden="true"
                style={{ width: `${progressPercent * 0.76}%`}}
                className="absolute top-[17px] left-[12%] h-[3px] rounded-full bg-[#c5a059] transition-all duration-300"
              />

              <div className="relative grid grid-cols-4 gap-[6px]">
                {steps.map((step) => {
                  const isCurrent = step.num === activeStep
                  const isDone = step.num < activeStep
                  const Tag = mode === 'suivi' ? 'button' : 'div'

                  return (
                    <Tag
                      key={step.code}
                      {...(mode === 'suivi'
                        ? {
                            type: 'button' as const,
                            onClick: () => setTrackingStep(step.num),
                          }
                        : {})}
                      className={`flex flex-col items-center gap-[8px] text-center ${
                        mode === 'suivi' ? 'cursor-pointer' : ''
                      }`}
                    >
                      <span
                        className={`flex h-[34px] min-w-[42px] items-center justify-center rounded-[10px] border font-sans text-[12.5px] font-bold transition-all ${
                          isCurrent
                            ? 'border-[#c5a059] bg-[#1b2a4a] text-[#f3ecde] shadow-[0_6px_14px_rgba(27,42,74,0.2)]'
                            : isDone
                              ? 'border-[#c5a059] bg-[#f3ecde] text-[#1b2a4a]'
                              : 'border-[#d7dbe2] bg-white text-[#7b8496]'
                        }`}
                      >
                        {step.code}
                      </span>
                      <span
                        className={`font-sans text-[11.5px] leading-[1.25] sm:text-[12.5px] ${
                          isCurrent
                            ? 'font-bold text-[#1b2a4a]'
                            : isDone
                              ? 'font-semibold text-[#49556e]'
                              : 'font-normal text-[#7b8496]'
                        }`}
                      >
                        {step.shortLabel}
                      </span>
                    </Tag>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Mot humain de l'opticien pour l'étape en cours */}
          <div className="flex items-start gap-[14px] rounded-[14px] border-l-[4px] border-[#c5a059] bg-[#f4f7f5] p-[16px] sm:p-[18px]">
            <div className="flex size-[40px] shrink-0 items-center justify-center rounded-[12px] bg-[#1b2a4a] font-serif text-[16px] font-bold text-[#e3c683]">
              MB
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
              <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[2px]">
                <span className="font-sans text-[13px] font-bold text-[#1b2a4a]">
                  Magnone Biteye
                </span>
                <span className="font-sans text-[12px] text-[#49556e]">
                  - Opticien à Pikine
                </span>
              </div>
              <p className="font-sans text-[14px] leading-[1.55] text-[#1b2a4a]">
                « {currentStepData.opticianNote} »
              </p>
            </div>
          </div>

          {/* Grille 2x2 de cartes jalons façon fiches d'atelier */}
          <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
            {steps.map((step) => {
              const isCurrent = step.num === activeStep
              const isDone = step.num < activeStep
              const statusLabel = isCurrent ? 'En cours' : isDone ? 'Validé' : 'À venir'

              const cardClasses = `flex flex-col justify-between gap-[10px] rounded-[14px] border p-[15px] text-left transition-all ${
                isCurrent
                  ? 'border-[#1b2a4a] bg-[#faf8f3] shadow-[0_6px_18px_rgba(27,42,74,0.07)]'
                  : isDone
                    ? 'border-[#dce5df] bg-[#f7faf8]'
                    : 'border-[#eceef2] bg-white'
              } ${mode === 'suivi' ? 'cursor-pointer hover:border-[#c5a059]' : ''}`

              const content = (
                <>
                  <div className="flex items-center justify-between gap-[8px]">
                    <span className="font-serif text-[18px] font-bold text-[#8e6e30]">
                      {step.code}
                    </span>
                    <span
                      className={`rounded-[6px] px-[8px] py-[2px] font-sans text-[11px] font-semibold ${
                        isCurrent
                          ? 'bg-[#1b2a4a] text-white'
                          : isDone
                            ? 'bg-[#e1e8e4] text-[#2f5b43]'
                            : 'bg-[#f1f3f6] text-[#667085]'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div className="flex flex-col gap-[3px]">
                    <p
                      className={`font-sans text-[14px] font-semibold leading-[1.35] ${
                        isCurrent || isDone ? 'text-[#1b2a4a]' : 'text-[#49556e]'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="font-sans text-[12.5px] leading-[1.4] text-[#49556e]">
                      {step.subtitle}
                    </p>
                  </div>
                </>
              )

              return mode === 'suivi' ? (
                <button
                  key={step.code}
                  type="button"
                  onClick={() => setTrackingStep(step.num)}
                  className={cardClasses}
                >
                  {content}
                </button>
              ) : (
                <div key={step.code} className={cardClasses}>
                  {content}
                </div>
              )
            })}
          </div>
        </section>

        {/* COLONNE DROITE : Ticket / Bon récapitulatif de la boutique */}
        <aside className="flex w-full shrink-0 flex-col items-start gap-[20px] rounded-[18px] border border-[#e6dcc4] bg-white p-[20px] shadow-[0_12px_30px_rgba(27,42,74,0.05)] sm:p-[24px] lg:w-[440px]">
          <div className="flex w-full items-center justify-between border-b border-dashed border-[#d8ccb0] pb-[14px]">
            <div>
              <p className="font-sans text-[11.5px] font-semibold tracking-[0.05em] text-[#8e6e30] uppercase">
                Fila Optique - Pikine
              </p>
              <h2 className="font-serif text-[24px] font-bold leading-[1.2] text-[#1b2a4a]">
                Votre bon récapitulatif
              </h2>
            </div>
            <span className="rounded-[8px] bg-[#f3ecde] px-[10px] py-[4px] font-sans text-[12px] font-bold text-[#1b2a4a]">
              {order.orderNumber}
            </span>
          </div>

          <div className="flex w-full flex-col gap-[14px]">
            {order.items.map((item) => (
              <div key={item.frame.id} className="flex w-full items-center gap-[14px]">
                <div className="flex h-[76px] w-[96px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[#fafaf9] p-2">
                  <img
                    src={getThumb(item)}
                    alt={item.frame.name}
                    decoding="async"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <p className="font-serif text-[21px] font-semibold leading-[1.2] text-[#1b2a4a]">
                    {item.frame.name}
                  </p>
                  <p className="font-sans text-[12.5px] text-[#475569]">
                    Quantité : {item.quantity}
                  </p>
                  <p className="font-sans text-[16px] font-bold text-[#1b2a4a]">
                    {formatFcfa(item.frame.priceNumeric * item.quantity)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Détails séparés par filet pointillé façon bon d'opticien */}
          <div className="flex w-full flex-col gap-[12px] border-t border-dashed border-[#d8ccb0] pt-[16px]">
            <div className="flex w-full items-baseline justify-between gap-[12px]">
              <span className="font-sans text-[13px] text-[#49556e]">
                {isDelivery ? 'Livraison à domicile' : 'Retrait à Pikine'}
              </span>
              <span className="font-sans text-[13.5px] font-semibold text-[#1b2a4a]">
                {isDelivery ? formatFcfa(order.shippingFee) : 'Gratuit'}
              </span>
            </div>

            <div className="flex w-full items-baseline justify-between gap-[12px]">
              <span className="font-sans text-[13px] text-[#49556e]">Règlement</span>
              <span className="font-sans text-[13.5px] font-semibold text-[#1b2a4a]">
                {getPaymentMethodLabel(order.paymentMethod)}
              </span>
            </div>

            <div className="flex w-full items-baseline justify-between gap-[12px]">
              <span className="font-sans text-[13px] text-[#49556e]">Destinataire</span>
              <span className="text-right font-sans text-[13.5px] font-semibold text-[#1b2a4a]">
                {order.fullName} - {order.phone}
              </span>
            </div>

            <p className="rounded-[10px] bg-[#f8f9fa] px-[12px] py-[9px] font-sans text-[12.5px] leading-[1.45] text-[#49556e]">
              {order.address}
            </p>

            <div className="flex w-full items-baseline justify-between gap-[12px] border-t border-[#eef0f4] pt-[12px]">
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">Total</span>
              <span className="font-sans text-[19px] font-bold text-[#1b2a4a]">
                {formatFcfa(order.total)}
              </span>
            </div>
          </div>

          <div className="flex w-full flex-col gap-[10px]">
            {mode === 'confirmation' ? (
              <button
                type="button"
                onClick={onGoToTracking}
                className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-bold text-white shadow-[0px_4px_10px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
              >
                Suivre mon bon en détail
              </button>
            ) : (
              <a
                href={whatsappFollowHref}
                target="_blank"
                rel="noreferrer"
                className="flex h-[48px] w-full items-center justify-center gap-[8px] rounded-[12px] bg-[#6b8e78] px-[24px] font-sans text-[15.5px] font-bold text-white shadow-[0px_4px_10px_rgba(27,42,74,0.14)] transition-all hover:brightness-105"
              >
                Écrire à la boutique sur WhatsApp
              </a>
            )}

            <button
              type="button"
              onClick={onNavigateHome}
              className="flex h-[46px] w-full cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[15px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
            >
              Retour à l’accueil
            </button>
          </div>
        </aside>
      </div>
    </main>
  )
}
