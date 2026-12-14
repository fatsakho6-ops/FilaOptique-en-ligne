import { useState } from 'react'
import { WHATSAPP_URL, type FrameProduct } from '../data/accueilData'
import { FULL_SHEET_360_IDS } from '../data/frame360Views'
import { formatFcfa } from '../data/orderTypes'
import { type ProformaInvoiceData } from '../data/proformaTypes'
import { FactureProformaDocument } from './FactureProformaDocument'
import { PushOptInBanner } from './PushOptInBanner'

export interface PrescriptionFlowData {
  fullName: string
  phone: string
  previewUrl: string
  frame: FrameProduct
  sentTimeLabel: string
  quoteNumber: string
  proformaNumber: string
  lensPrice: number
}

function getFrameThumb(frame: FrameProduct): string {
  if (FULL_SHEET_360_IDS.has(frame.id)) {
    return `/assets/360/${frame.id}-trois-quarts.webp`
  }
  return frame.image
}

/* ============================================================================
 * ÉCRAN 12 : Vérifier et envoyer l'ordonnance (Figma 804:747)
 * ========================================================================== */
interface VerifierOrdonnancePageProps {
  data: PrescriptionFlowData
  onUpdateContact: (fullName: string, phone: string) => void
  onRetakePhoto: () => void
  onChangeFrame: () => void
  onConfirmSend: () => void
  onNavigateHome: () => void
}

export function VerifierOrdonnancePage({
  data,
  onUpdateContact,
  onRetakePhoto,
  onChangeFrame,
  onConfirmSend,
  onNavigateHome,
}: VerifierOrdonnancePageProps) {
  const [name, setName] = useState(data.fullName)
  const [phone, setPhone] = useState(data.phone)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim() || phone.replace(/\D/g, '').length < 8) {
      setError('Veuillez vérifier votre prénom/nom et votre numéro de téléphone.')
      return
    }
    onUpdateContact(name.trim(), phone.trim())
    onConfirmSend()
  }

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[24px] px-[20px] py-[32px] md:px-[40px]">
      <nav className="flex flex-wrap items-center gap-2 font-sans text-[13px] text-[#49556e]">
        <button type="button" onClick={onNavigateHome} className="cursor-pointer hover:text-[#1b2a4a]">
          Accueil
        </button>
        <span>/</span>
        <span>Lunettes de vue</span>
        <span>/</span>
        <button type="button" onClick={onRetakePhoto} className="cursor-pointer hover:text-[#1b2a4a]">
          Mon ordonnance
        </button>
        <span>/</span>
        <span className="text-[#1b2a4a]">Vérifier</span>
      </nav>

      <div className="flex w-full flex-wrap items-end justify-between gap-[16px]">
        <h1 className="font-serif text-[38px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
          Vérifier et <span className="italic text-[#8e6e30]">envoyer</span>
        </h1>
        <p className="inline-flex items-center rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[12px] py-[4px] font-sans text-[13px] font-semibold text-[#7a5c1e]">
          Étape 3 sur 3 · Mon ordonnance
        </p>
      </div>

      <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-[24px] rounded-[12px] bg-white p-[24px] sm:p-[32px] lg:w-[700px] lg:shrink-0"
        >
          <div className="flex flex-col items-start gap-[24px] sm:flex-row sm:items-center">
            <div className="h-[200px] w-[150px] shrink-0 overflow-hidden rounded-[10px] border border-[#e5e7eb] bg-[#f8f9fa]">
              <img
                src={data.previewUrl}
                alt="Votre ordonnance"
                className="size-full object-cover"
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col items-start gap-[10px]">
              <span className="rounded-[999px] bg-[#e1e8e4] px-[12px] py-[6px] font-sans text-[13px] font-medium text-[#3d6b52]">
                ✓ La photo est nette et lisible
              </span>
              <p className="font-sans text-[16px] leading-[1.5] text-[#49556e]">
                Toute l’ordonnance est visible, signée et lisible. L’opticien va la vérifier avant
                de préparer votre devis.
              </p>
              <button
                type="button"
                onClick={onRetakePhoto}
                className="cursor-pointer font-sans text-[14px] font-semibold text-[#7a5c1e] underline underline-offset-2 hover:text-[#1b2a4a]"
              >
                Reprendre la photo
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
            <label className="flex flex-col gap-[6px]">
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                Prénom et nom
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setError(null)
                }}
                placeholder="Sita Mbengue"
                className="h-[48px] rounded-[8px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[16px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-[6px]">
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">Téléphone</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  setError(null)
                }}
                placeholder="77 000 00 00"
                className="h-[48px] rounded-[8px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[16px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-[16px] rounded-[12px] bg-[#f8f9fa] p-[16px]">
            <div className="flex h-[80px] w-[110px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-white p-2">
              <img
                src={getFrameThumb(data.frame)}
                alt={data.frame.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <span className="font-sans text-[13px] text-[#49556e]">Pour quelle monture ?</span>
              <span className="font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a]">
                {data.frame.name}
              </span>
              <span className="font-sans text-[13px] text-[#49556e]">
                Verres selon votre ordonnance
              </span>
            </div>
            <span className="font-sans text-[18px] font-bold text-[#1b2a4a]">
              {data.frame.price}
            </span>
          </div>

          <button
            type="button"
            onClick={onChangeFrame}
            className="cursor-pointer self-start font-sans text-[14px] font-semibold text-[#7a5c1e] underline underline-offset-2 hover:text-[#1b2a4a]"
          >
            Changer de monture (essayer d’autres lunettes de vue)
          </button>

          {error && (
            <p className="rounded-[10px] bg-[#f3ecde] px-4 py-2.5 font-sans text-[13px] font-semibold text-[#7c5c1f]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[16px] font-bold text-white drop-shadow-[0px_4px_6px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
          >
            Envoyer à l’opticien
          </button>
        </form>

        {/* Panneau sauge : Suite en atelier */}
        <aside className="flex w-full min-w-0 flex-1 flex-col gap-[16px] rounded-[16px] border border-[#dfcfa8] bg-[#faf8f3] p-[24px] sm:p-[28px]">
          <h2 className="font-serif text-[30px] font-bold leading-[1.15] text-[#1b2a4a]">
            La suite <span className="italic text-[#8e6e30]">à la boutique</span>
          </h2>

          {[
            {
              code: '01',
              title: 'Vérification par l’opticien',
              desc: 'En quelques minutes pendant les horaires d’ouverture',
              state: 'done',
            },
            {
              code: '02',
              title: 'Réception de votre devis',
              desc: `Par SMS et WhatsApp au ${phone || '77 000 00 00'}`,
              state: 'active',
            },
            {
              code: '03',
              title: 'Avance pour les verres',
              desc: `${formatFcfa(data.lensPrice)} par Wave ou Orange Money`,
              state: 'pending',
            },
            {
              code: '04',
              title: 'Préparation & remise',
              desc: 'Le délai dépend de la commande · livraison 2 000 FCFA ou retrait gratuit à Pikine',
              state: 'pending',
            },
          ].map((step) => (
            <div
              key={step.code}
              className={`flex items-start gap-[12px] rounded-[12px] border-l-[3px] bg-white px-[14px] py-[12px] ${
                step.state === 'done'
                  ? 'border-[#6b8e78]'
                  : step.state === 'active'
                    ? 'border-[#c5a059]'
                    : 'border-[#d7dbe2]'
              }`}
            >
              <span className="font-serif text-[18px] font-bold leading-[1.2] text-[#8e6e30]">
                {step.code}
              </span>
              <div className="flex flex-col gap-[2px] leading-[1.4]">
                <p
                  className={`font-sans text-[14px] font-semibold ${
                    step.state === 'pending' ? 'text-[#49556e]' : 'text-[#1b2a4a]'
                  }`}
                >
                  {step.title}
                </p>
                <p className="font-sans text-[13px] text-[#49556e]">{step.desc}</p>
              </div>
            </div>
          ))}

          <p className="font-sans text-[12.5px] leading-[1.45] text-[#49556e]">
            Votre ordonnance sert uniquement à préparer vos verres chez Fila Optique.
          </p>
        </aside>
      </div>
    </main>
  )
}

/* ============================================================================
 * ÉCRAN 13 : Ordonnance envoyée (Figma 804:844)
 * ========================================================================== */
interface OrdonnanceEnvoyeePageProps {
  data: PrescriptionFlowData
  activeProforma?: ProformaInvoiceData | null
  onOpenQuote: () => void
  onOpenProforma?: () => void
  onNavigateHome: () => void
}

export function OrdonnanceEnvoyeePage({
  data,
  activeProforma,
  onOpenQuote,
  onOpenProforma,
  onNavigateHome,
}: OrdonnanceEnvoyeePageProps) {
  const firstName = data.fullName.trim().split(/\s+/)[0] || 'Client'
  const hasProformaReady = Boolean(activeProforma)
  const opticianWhatsappUrl = `${WHATSAPP_URL}?text=${encodeURIComponent(
    `Bonjour Fila Optique, je viens d’envoyer mon ordonnance sur le site.\nNom : ${data.fullName || 'Client'}\nTéléphone : ${data.phone || '—'}\nMonture souhaitée : ${data.frame.name} (${formatFcfa(data.frame.priceNumeric)})\nRéférence : ${data.quoteNumber || 'En cours'}`,
  )}`

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[24px] px-[20px] py-[32px] md:px-[40px]">
      <nav className="flex flex-wrap items-center gap-2 font-sans text-[13px] text-[#49556e]">
        <button type="button" onClick={onNavigateHome} className="cursor-pointer hover:text-[#1b2a4a]">
          Accueil
        </button>
        <span>/</span>
        <span>Lunettes de vue</span>
        <span>/</span>
        <span>Mon ordonnance</span>
        <span>/</span>
        <span className="text-[#1b2a4a]">Envoyée</span>
      </nav>

      <section className="flex w-full flex-col gap-[8px] rounded-[12px] bg-[#e1e8e4] px-[28px] py-[28px] sm:px-[32px]">
        <h1 className="font-serif text-[38px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
          C’est envoyé, {firstName} !
        </h1>
        <p className="font-sans text-[16px] leading-[1.5] text-[#49556e]">
          L’opticien vérifie votre ordonnance. Vous recevez votre devis par SMS et WhatsApp.
        </p>
      </section>

      <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
        <section className="flex w-full flex-col gap-[20px] rounded-[12px] bg-white p-[24px] sm:p-[32px] lg:w-[700px] lg:shrink-0">
          <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Où en est <span className="italic text-[#8e6e30]">ma demande</span> ?
          </h2>

          <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-3">
            {[
              { code: '01', title: 'Ordonnance reçue', subtitle: data.sentTimeLabel, status: 'Validé' },
              { code: '02', title: 'Vérification opticien', subtitle: 'Magnone Biteye · Pikine', status: 'Validé' },
              { code: '03', title: 'Devis prêt', subtitle: 'Envoyé par SMS & WhatsApp', status: 'En cours' },
            ].map((step) => (
              <div
                key={step.code}
                className={`flex flex-col gap-[6px] rounded-[12px] border p-[14px] ${
                  step.status === 'En cours'
                    ? 'border-[#1b2a4a] bg-[#faf8f3]'
                    : 'border-[#dce5df] bg-[#f7faf8]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif text-[18px] font-bold text-[#8e6e30]">{step.code}</span>
                  <span
                    className={`rounded-[6px] px-[8px] py-[2px] font-sans text-[11px] font-semibold ${
                      step.status === 'En cours'
                        ? 'bg-[#1b2a4a] text-white'
                        : 'bg-[#e1e8e4] text-[#2f5b43]'
                    }`}
                  >
                    {step.status}
                  </span>
                </div>
                <p className="font-sans text-[13.5px] font-semibold text-[#1b2a4a]">{step.title}</p>
                <p className="font-sans text-[12px] text-[#49556e]">{step.subtitle}</p>
              </div>
            ))}
          </div>

          <div
            className={`flex flex-col gap-[6px] rounded-[12px] p-[20px] leading-[1.4] ${
              hasProformaReady
                ? 'border border-[#6b8e78] bg-[#e1e8e4]'
                : 'border border-[#e6dcc4] bg-[#f3ecde]'
            }`}
          >
            <p className="font-sans text-[14.5px] font-semibold text-[#1b2a4a]">
              {hasProformaReady
                ? `Votre ${activeProforma?.invoiceCategory === 'definitive' ? 'Facture définitive' : 'Facture proforma'} N° ${activeProforma?.proformaNumber} est prête !`
                : 'En attente de validation par votre opticien…'}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">
              {hasProformaReady
                ? `Établie par Magnone Biteye pour ${activeProforma?.firstName} ${activeProforma?.lastName}. Cliquez ci-dessous pour la consulter.`
                : 'Votre photo d’ordonnance a bien été transmise à l’espace opticien. Cette page s’actualise automatiquement dès que votre facture proforma est prête.'}
            </p>
          </div>

          {!hasProformaReady && (
            <PushOptInBanner
              orderRef={data.quoteNumber || 'DEVIS'}
              buttonLabel="Être prévenu quand mon devis est prêt"
              helperText="Une notification apparaît sur votre téléphone dès que l’opticien envoie votre devis, sans stocker votre numéro."
            />
          )}

          <a
            href={opticianWhatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="flex h-[48px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#16a34a] px-[20px] font-sans text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#15803d]"
          >
            Voir mon devis sur WhatsApp
          </a>

          <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
            {hasProformaReady ? (
              <button
                type="button"
                data-btn-primary="true"
                onClick={onOpenProforma ?? onOpenQuote}
                className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[16px] font-bold text-white drop-shadow-[0px_4px_6px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
              >
                Voir ma facture proforma
              </button>
            ) : (
              <button
                type="button"
                data-btn-primary="true"
                onClick={onOpenQuote}
                className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[16px] font-bold text-white drop-shadow-[0px_4px_6px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
              >
                Suivre mon devis
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[16px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
            >
              Retour à l’accueil
            </button>
          </div>
        </section>

        <aside className="flex w-full min-w-0 flex-1 flex-col gap-[16px] rounded-[12px] bg-white p-[24px] sm:p-[32px]">
          <h3 className="font-serif text-[24px] font-semibold text-[#1b2a4a]">Votre demande</h3>
          <div className="flex h-[220px] w-full items-center justify-center overflow-hidden rounded-[10px] bg-[#fafaf9] p-4">
            <img
              src={getFrameThumb(data.frame)}
              alt={data.frame.name}
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">{data.frame.name}</p>
          <p className="font-sans text-[13px] leading-[1.4] text-[#49556e]">
            Monture choisie + verres correcteurs selon votre ordonnance
          </p>
          <p className="font-sans text-[13px] leading-[1.4] text-[#49556e]">
            Le délai dépend de la commande après l’avance, puis livraison ou retrait à Pikine.
          </p>
        </aside>
      </div>
    </main>
  )
}

/* ============================================================================
 * ÉCRAN 14 : Mon devis (Figma 807:762)
 * ========================================================================== */
interface MonDevisPageProps {
  data: PrescriptionFlowData
  onOpenProforma: () => void
  onAcceptQuote: () => void
  onAskQuestion: () => void
  onNavigateHome: () => void
}

export function MonDevisPage({
  data,
  onOpenProforma,
  onAcceptQuote,
  onAskQuestion,
  onNavigateHome,
}: MonDevisPageProps) {
  const firstName = data.fullName.trim().split(/\s+/)[0] || 'Sita'
  const framePrice = data.frame.priceNumeric
  const lensPrice = data.lensPrice
  const total = framePrice + lensPrice

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[24px] px-[20px] py-[32px] md:px-[40px]">
      <nav className="flex flex-wrap items-center gap-2 font-sans text-[13px] text-[#49556e]">
        <button type="button" onClick={onNavigateHome} className="cursor-pointer hover:text-[#1b2a4a]">
          Accueil
        </button>
        <span>/</span>
        <span>Lunettes de vue</span>
        <span>/</span>
        <span className="text-[#1b2a4a]">Mon devis</span>
      </nav>

      <div className="flex w-full flex-wrap items-end justify-between gap-[16px]">
        <div className="flex flex-col gap-[4px]">
          <h1 className="font-serif text-[38px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
            Mon devis n° {data.quoteNumber}
          </h1>
          <p className="font-sans text-[16px] text-[#49556e]">
            Valable 7 jours · envoyé par l’opticien
          </p>
        </div>
        <span className="rounded-[999px] bg-[#e1e8e4] px-[14px] py-[6px] font-sans text-[13px] font-medium text-[#3d6b52]">
          ● Ordonnance vérifiée
        </span>
      </div>

      <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
        <section className="flex w-full flex-col gap-[18px] rounded-[12px] bg-white p-[24px] sm:p-[32px] lg:w-[700px] lg:shrink-0">
          <div className="flex items-center gap-[16px]">
            <div className="flex h-[86px] w-[120px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-[#fafaf9] p-2">
              <img
                src={getFrameThumb(data.frame)}
                alt={data.frame.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="flex flex-col gap-[2px]">
              <p className="font-serif text-[24px] font-semibold text-[#1b2a4a]">
                {data.frame.name}
              </p>
              <p className="font-sans text-[13px] text-[#49556e]">Monture + verres correcteurs</p>
            </div>
          </div>

          <hr className="border-[#d1d4db]" />

          <div className="flex items-baseline justify-between gap-4">
            <span className="font-sans text-[16px] text-[#1b2a4a]">Monture choisie</span>
            <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
              {formatFcfa(framePrice)}
            </span>
          </div>

          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-[2px]">
              <span className="font-sans text-[16px] text-[#1b2a4a]">
                Verres correcteurs photogray + antireflet
              </span>
              <span className="font-sans text-[13px] text-[#49556e]">
                OD −2,25 · OG −1,75 · écart des pupilles 64 mm
              </span>
            </div>
            <span className="shrink-0 font-sans text-[14px] font-semibold text-[#1b2a4a]">
              {formatFcfa(lensPrice)}
            </span>
          </div>

          <hr className="border-[#d1d4db]" />

          <div className="flex items-baseline justify-between gap-4">
            <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">Total</span>
            <span className="font-sans text-[18px] font-bold text-[#1b2a4a]">
              {formatFcfa(total)}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-4 text-[#3d6b52]">
            <span className="font-sans text-[16px]">Avance à payer (les verres)</span>
            <span className="font-sans text-[14px] font-semibold">{formatFcfa(lensPrice)}</span>
          </div>

          <div className="flex items-baseline justify-between gap-4 text-[#8e6e30]">
            <span className="font-sans text-[16px]">Reste à payer à la livraison</span>
            <span className="font-sans text-[14px] font-semibold">{formatFcfa(framePrice)}</span>
          </div>

          <button
            type="button"
            onClick={onOpenProforma}
            className="cursor-pointer self-start font-sans text-[14px] font-semibold text-[#7a5c1e] underline underline-offset-2 transition-colors hover:text-[#1b2a4a]"
          >
            Voir la facture proforma (ordonnance + prix) ›
          </button>

          <div className="flex flex-col gap-[6px] rounded-[12px] bg-[#f8f9fa] p-[20px]">
            <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
              Message de l’opticien
            </p>
            <p className="font-sans text-[16px] leading-[1.5] text-[#49556e]">
              « Bonjour {firstName}, j’ai bien lu votre ordonnance. Pour la monture choisie, je vous
              propose des verres correcteurs photogray avec antireflet, adaptés à votre vue. »
            </p>
          </div>
        </section>

        <aside className="flex w-full min-w-0 flex-1 flex-col gap-[16px] rounded-[12px] bg-white p-[24px] sm:p-[32px]">
          <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Récapitulatif
          </h2>

          <div className="flex items-baseline justify-between gap-4">
            <span className="font-sans text-[16px] text-[#1b2a4a]">Total du devis</span>
            <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
              {formatFcfa(total)}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
              À payer maintenant
            </span>
            <span className="font-sans text-[18px] font-bold text-[#1b2a4a]">
              {formatFcfa(lensPrice)}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <span className="font-sans text-[16px] text-[#1b2a4a]">À la livraison</span>
            <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
              {formatFcfa(framePrice)}
            </span>
          </div>

          <button
            type="button"
            onClick={onAcceptQuote}
            className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[20px] font-sans text-[15px] font-bold text-white drop-shadow-[0px_4px_6px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
          >
            Accepter et payer l’avance · {formatFcfa(lensPrice)}
          </button>

          <button
            type="button"
            onClick={onAskQuestion}
            className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[20px] font-sans text-[16px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
          >
            Poser une question
          </button>

          <p className="font-sans text-[13px] leading-[1.4] text-[#49556e]">
            Le délai dépend de la commande après l’avance, puis livraison (2 000 FCFA) ou retrait
            gratuit à Pikine.
          </p>
        </aside>
      </div>
    </main>
  )
}

/* ============================================================================
 * ÉCRAN 15 : Facture proforma officielle reçue par le client (Figma 807:864)
 * ========================================================================== */
interface FactureProformaPageProps {
  data: PrescriptionFlowData
  proforma?: ProformaInvoiceData | null
  onBackToQuote: () => void
  onNavigateHome: () => void
}

export function FactureProformaPage({
  data,
  proforma,
  onBackToQuote,
  onNavigateHome,
}: FactureProformaPageProps) {
  if (!proforma) {
    const waitingWa = `${WHATSAPP_URL}?text=${encodeURIComponent(
      `Bonjour Fila Optique, j’attends ma facture proforma pour mon ordonnance (${data.fullName || 'Client'} · ${data.phone || '—'}).`,
    )}`
    return (
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col items-center gap-[24px] px-[20px] py-[40px] md:px-[40px]">
        <section className="flex w-full max-w-[680px] flex-col items-center gap-[16px] rounded-[16px] border border-[#e2e8f0] bg-white p-[32px] text-center shadow-sm">
          <span className="rounded-full bg-[#f3ecde] px-[14px] py-[5px] font-sans text-[12.5px] font-semibold text-[#7a5c1e]">
            En attente de l’opticien
          </span>
          <h1 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Votre facture proforma est en cours de préparation
          </h1>
          <p className="font-sans text-[15px] leading-[1.55] text-[#49556e]">
            Dès que l’opticien Magnone Biteye aura lu votre ordonnance et cliqué sur « Envoyer la
            facture proforma au client », votre document officiel avec le cachet de la boutique
            s’affichera automatiquement ici.
          </p>
          <div className="mt-2 flex w-full flex-col gap-[12px] sm:flex-row">
            <a
              href={waitingWa}
              target="_blank"
              rel="noreferrer"
              className="flex h-[48px] flex-1 items-center justify-center rounded-[12px] bg-[#16a34a] px-[20px] font-sans text-[15px] font-bold text-white transition-colors hover:bg-[#15803d]"
            >
              Relancer l’opticien sur WhatsApp
            </a>
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex h-[48px] flex-1 cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[20px] font-sans text-[15px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
            >
              Retour à l’accueil
            </button>
          </div>
        </section>
      </main>
    )
  }

  const resolvedProforma: ProformaInvoiceData = proforma

  const isDefinitiveDoc = resolvedProforma.invoiceCategory === 'definitive'
  const docTitleLabel = isDefinitiveDoc ? 'Facture définitive' : 'Facture proforma'
  const correctionBadgeLabel =
    resolvedProforma.correctionType === 'progressif' ? 'Correcteur Progressif' : 'Correcteur Simple'

  const whatsappQuestionHref = `${WHATSAPP_URL}?text=${encodeURIComponent(
    `Bonjour Fila Optique, j'ai une question concernant ma ${docTitleLabel.toLowerCase()} N° ${resolvedProforma.proformaNumber} (${resolvedProforma.firstName} ${resolvedProforma.lastName}).`,
  )}`

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col items-center gap-[24px] px-[20px] py-[32px] md:px-[40px]">
      <nav className="fila-no-print flex w-full flex-wrap items-center gap-2 font-sans text-[13px] text-[#49556e]">
        <button type="button" onClick={onNavigateHome} className="cursor-pointer hover:text-[#1b2a4a]">
          Accueil
        </button>
        <span>/</span>
        <span>Lunettes de vue</span>
        <span>/</span>
        <button type="button" onClick={onBackToQuote} className="cursor-pointer hover:text-[#1b2a4a]">
          Mon devis
        </button>
        <span>/</span>
        <span className="text-[#1b2a4a]">
          {docTitleLabel} N° {resolvedProforma.proformaNumber}
        </span>
      </nav>

      {/* Bandeau de réception client */}
      <div className="fila-no-print flex w-full max-w-[820px] flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#cfe0d6] bg-[#e1e8e4] px-[18px] py-[12px] text-[#1b2a4a]">
        <div className="flex flex-col gap-[2px]">
          <p className="font-sans text-[13.5px] font-bold">
            {docTitleLabel} officielle établie par {resolvedProforma.gerantName} ·{' '}
            {correctionBadgeLabel}
          </p>
          <p className="font-sans text-[12.5px] opacity-85">
            {resolvedProforma.sentAtLabel ?? 'Prête pour votre mutuelle / IPM ou votre règlement en boutique.'}
          </p>
        </div>
        <span className="rounded-full bg-white px-[12px] py-[4px] font-sans text-[12px] font-bold text-[#1b2a4a]">
          N° {resolvedProforma.proformaNumber}
        </span>
      </div>

      {/* Document officiel centré 820px — identique au modèle papier Fila Optique */}
      <div className="w-full max-w-[820px]">
        <FactureProformaDocument proforma={resolvedProforma} />
      </div>

      <div className="fila-no-print grid w-full max-w-[820px] grid-cols-1 gap-[16px] sm:grid-cols-3">
        <button
          type="button"
          data-btn-primary="true"
          onClick={onBackToQuote}
          className="flex h-[48px] cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[20px] font-sans text-[15px] font-bold text-white drop-shadow-[0px_4px_6px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
        >
          Retour à mon devis
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex h-[48px] cursor-pointer items-center justify-center rounded-[12px] border border-[#c5a059] bg-[#f3ecde] px-[20px] font-sans text-[15px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#eadec7]"
        >
          Imprimer / PDF
        </button>
        <a
          href={whatsappQuestionHref}
          target="_blank"
          rel="noreferrer"
          data-btn-secondary="true"
          className="flex h-[48px] items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[20px] font-sans text-[15px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
        >
          Poser une question
        </a>
      </div>
    </main>
  )
}
