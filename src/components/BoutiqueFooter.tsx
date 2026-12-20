import { WHATSAPP_URL } from '../data/accueilData'
import { DEFAULT_PUBLIC_SETTINGS, type PublicShopSettings } from '../utils/shopSettings'

interface BoutiqueFooterProps {
  shopSettings?: PublicShopSettings
  onNavigateHome: () => void
  onOpenFemme: () => void
  onOpenHomme: () => void
  onOpenVue: () => void
  onOpenSoleil: () => void
  onOpenTryOn: () => void
  onOpenPrescription: () => void
  onOpenGuide: () => void
  onOpenCallback: () => void
  onOpenTrackOrder: () => void
  onOpenBoutique: () => void
  onOpenAide: () => void
  onOpenMentionsLegales?: () => void
  onOpenConfidentialite?: () => void
  onOpenEquipe: () => void
}

export function BoutiqueFooter({
  shopSettings = DEFAULT_PUBLIC_SETTINGS,
  onNavigateHome,
  onOpenFemme,
  onOpenHomme,
  onOpenVue,
  onOpenSoleil,
  onOpenTryOn,
  onOpenPrescription,
  onOpenGuide,
  onOpenCallback,
  onOpenTrackOrder,
  onOpenBoutique,
  onOpenAide,
  onOpenMentionsLegales,
  onOpenConfidentialite,
  onOpenEquipe,
}: BoutiqueFooterProps) {
  return (
    <footer className="mt-auto w-full bg-[#1b2a4a] text-white">
      {/* Corps principal 4 colonnes */}
      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-[32px] px-[20px] pt-[40px] pb-[32px] sm:grid-cols-2 lg:grid-cols-[1.35fr_0.9fr_1fr_1.15fr] lg:gap-[40px] lg:px-[40px] lg:pt-[52px] lg:pb-[40px]">
        {/* Colonne 1 : Maison Fila Optique */}
        <div className="flex flex-col items-start gap-[14px]">
          <button
            type="button"
            onClick={onNavigateHome}
            aria-label="Fila Optique - Retour à l’accueil"
            className="cursor-pointer rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a059]"
          >
            <img
              src="/assets/logo-fila-optique-blanc.png"
              alt="Fila Optique"
              width={158}
              height={44}
              className="h-[42px] w-[150px] object-contain"
            />
          </button>

          <p className="max-w-[300px] font-sans text-[13.5px] leading-[1.6] text-white/80">
            Votre opticien à Pikine, Dakar. Montures soigneusement choisies, verres correcteurs sur
            mesure et conseil personnalisé en boutique comme sur WhatsApp.
          </p>

          <div className="mt-[4px] flex flex-col gap-[6px] font-sans text-[13px] text-white/85">
            <button
              type="button"
              onClick={onOpenBoutique}
              className="inline-flex cursor-pointer items-center gap-[8px] text-left transition-colors hover:text-[#e3c683]"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="shrink-0 text-[#c5a059]" aria-hidden="true">
                <path
                  d="M12 21s-7-5.7-7-11a7 7 0 1 1 14 0c0 5.3-7 11-7 11Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
              </svg>
              <span>{shopSettings.shopInfo.address}</span>
            </button>
            <p className="inline-flex items-center gap-[8px] text-white/75">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="shrink-0 text-[#c5a059]" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <span className="whitespace-nowrap">{shopSettings.shopInfo.hours}</span>
            </p>
            <div className="flex flex-wrap items-center gap-x-[12px] gap-y-[4px]">
              <a
                href={`tel:+221${shopSettings.shopInfo.phonePrimary.replace(/\D/g, '').replace(/^221/, '')}`}
                className="inline-flex items-center gap-[8px] font-medium text-white/90 transition-colors hover:text-[#e3c683]"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="shrink-0 text-[#c5a059]" aria-hidden="true">
                  <path
                    d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{shopSettings.shopInfo.phonePrimary}</span>
              </a>
              {shopSettings.shopInfo.phoneSecondary && (
                <a
                  href={`tel:+221${shopSettings.shopInfo.phoneSecondary.replace(/\D/g, '').replace(/^221/, '')}`}
                  className="font-medium text-white/80 transition-colors hover:text-[#e3c683]"
                >
                  - {shopSettings.shopInfo.phoneSecondary}
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Colonne 2 : Collections */}
        <div className="flex flex-col items-start gap-[12px]">
          <h3 className="font-serif text-[20px] font-semibold tracking-[0.01em] text-[#e3c683]">
            Collections
          </h3>
          <ul className="flex flex-col gap-[9px] font-sans text-[13.5px] text-white/80">
            <li>
              <button
                type="button"
                onClick={onOpenFemme}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Lunettes Femme
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenHomme}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Lunettes Homme
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenVue}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Lunettes de vue
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenSoleil}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Lunettes de soleil
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenTryOn}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Essayer sur ma photo
              </button>
            </li>
          </ul>
        </div>

        {/* Colonne 3 : Services & Accompagnement */}
        <div className="flex flex-col items-start gap-[12px]">
          <h3 className="font-serif text-[20px] font-semibold tracking-[0.01em] text-[#e3c683]">
            Services boutique
          </h3>
          <ul className="flex flex-col gap-[9px] font-sans text-[13.5px] text-white/80">
            <li>
              <button
                type="button"
                onClick={onOpenPrescription}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Envoyer mon ordonnance
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenTrackOrder}
                className="cursor-pointer font-semibold text-[#e3c683] transition-colors hover:text-white"
              >
                Suivre ma commande
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenGuide}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Guide des verres
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenCallback}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Être rappelé par l’opticien
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenAide}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Questions fréquentes
              </button>
            </li>
          </ul>
        </div>

        {/* Colonne 4 : Conseil direct & Moyens de paiement */}
        <div className="flex flex-col items-start gap-[14px]">
          <h3 className="font-serif text-[20px] font-semibold tracking-[0.01em] text-[#e3c683]">
            Un conseil rapide ?
          </h3>
          <p className="font-sans text-[13.5px] leading-[1.55] text-white/80">
            Notre équipe répond directement sur WhatsApp pour vous aider à choisir votre taille ou
            lire votre ordonnance.
          </p>

          <a
            href={shopSettings.shopInfo.whatsappUrl || WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-[42px] items-center gap-[9px] rounded-[10px] bg-[#6b8e78] px-[18px] font-sans text-[13.5px] font-semibold text-white transition-all hover:brightness-105"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"
                stroke="#FFFFFF"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Écrire sur WhatsApp</span>
          </a>

          <div className="mt-[4px] flex flex-col gap-[8px]">
            <span className="font-sans text-[12px] font-medium text-white/65">
              Paiements acceptés
            </span>
            <div className="flex flex-wrap items-center gap-[8px]">
              <span className="inline-flex items-center gap-[6px] rounded-[8px] bg-white/10 px-[10px] py-[5px] font-sans text-[12px] font-semibold text-white/95">
                <img
                  src="/assets/checkout/logo-wave.png"
                  alt="Logo Wave"
                  loading="lazy"
                  className="size-[16px] rounded-full bg-white object-contain"
                />
                Wave
              </span>
              <span className="inline-flex items-center gap-[6px] rounded-[8px] bg-white/10 px-[10px] py-[5px] font-sans text-[12px] font-semibold text-white/95">
                <img
                  src="/assets/checkout/logo-orange-money.png"
                  alt="Logo Orange Money"
                  loading="lazy"
                  className="size-[16px] rounded-[4px] bg-white object-contain"
                />
                Orange Money
              </span>
              <span className="inline-flex items-center rounded-[8px] bg-white/10 px-[10px] py-[5px] font-sans text-[12px] font-semibold text-white/90">
                Espèces en boutique
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bandeau inférieur discret */}
      <div className="border-t border-white/12">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col items-start justify-between gap-[10px] px-[20px] pt-[16px] pb-[92px] font-sans text-[12.5px] text-white/65 sm:flex-row sm:items-center lg:px-[40px] lg:py-[18px]">
          <p>
            © Fila Optique - Pikine, Dakar - Magnone Biteye - NINEA 010039510
          </p>
          <div className="flex flex-wrap items-center gap-[18px]">
            {onOpenMentionsLegales && (
              <button
                type="button"
                onClick={onOpenMentionsLegales}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Mentions légales
              </button>
            )}
            {onOpenConfidentialite && (
              <button
                type="button"
                onClick={onOpenConfidentialite}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Confidentialité
              </button>
            )}
            <button
              type="button"
              onClick={onOpenBoutique}
              className="cursor-pointer transition-colors hover:text-white"
            >
              Plan et horaires
            </button>
            <button
              type="button"
              onClick={onOpenEquipe}
              className="cursor-pointer font-semibold text-[#e3c683] transition-colors hover:text-white"
            >
              Espace équipe
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
