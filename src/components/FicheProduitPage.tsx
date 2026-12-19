import { useEffect, useMemo, useState } from 'react'
import { getFrameStockCount, WHATSAPP_URL, type FrameProduct } from '../data/accueilData'
import { getFrame360Views } from '../data/frame360Views'
import { DEFAULT_PUBLIC_SETTINGS, type PublicShopSettings } from '../utils/shopSettings'
import type { CatalogGender } from './CataloguePage'
import {
  BadgeDisponibilite,
  BoutonPrincipal,
  BoutonSecondaire,
} from './DesignPrimitives'

interface FicheProduitPageProps {
  frame: FrameProduct
  shopSettings?: PublicShopSettings
  onNavigateHome: () => void
  onNavigateCatalog: (gender: CatalogGender) => void
  onOpenZoom: (frame: FrameProduct) => void
  onPrimaryAction: (frame: FrameProduct) => void
  onOpenTryOn: () => void
  onOpen360: () => void
}

function formatFcfa(amount: number): string {
  return `${amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`
}

export function FicheProduitPage({
  frame,
  shopSettings = DEFAULT_PUBLIC_SETTINGS,
  onNavigateHome,
  onNavigateCatalog,
  onOpenZoom,
  onPrimaryAction,
  onOpenTryOn,
  onOpen360,
}: FicheProduitPageProps) {
  const [activeThumbIdx, setActiveThumbIdx] = useState<number | null>(null)

  useEffect(() => {
    setActiveThumbIdx(null)
  }, [frame])

  const views360 = useMemo(() => getFrame360Views(frame), [frame])

  const genderSlug: CatalogGender = frame.category === 'Femme' ? 'femme' : 'homme'
  const isPrescriptionFrame = frame.type === 'Vue'

  const categoryHeading =
    frame.type === 'Soleil'
      ? `${frame.brand.toUpperCase()} - Lunettes de soleil ${genderSlug}`
      : frame.type === 'Photogray'
        ? `${frame.brand.toUpperCase()} - Lunettes photogray ${genderSlug}`
        : `${frame.brand.toUpperCase()} - Lunettes de vue ${genderSlug}`

  const withLensesTotal = formatFcfa(frame.priceNumeric + 25000)

  const priceNote = isPrescriptionFrame
    ? `Monture seule. Avec les verres de vue : ${withLensesTotal} au total.`
    : 'Prix complet - prêtes à porter (sans ordonnance)'

  const detailText = isPrescriptionFrame
    ? 'Monture légère et solide. L’opticien pose vos verres de vue selon votre ordonnance.'
    : frame.description

  const primaryCtaLabel = isPrescriptionFrame
    ? 'Commander avec mon ordonnance'
    : 'Ajouter au panier'

  const activeAngleView =
    activeThumbIdx !== null && views360[activeThumbIdx] ? views360[activeThumbIdx] : null

  const renderMainPhoto = (altText: string) => {
    if (activeAngleView) {
      return (
        <img
          src={activeAngleView.src}
          alt={`${altText} - ${activeAngleView.label}`}
          className={`pointer-events-none absolute inset-0 size-full ${
            activeAngleView.objectFit === 'cover' ? 'object-cover' : 'object-contain p-4'
          }`}
        />
      )
    }

    if (frame.imageCustomCrop) {
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden bg-white">
          <img
            src={frame.image}
            alt={altText}
            className="absolute top-0 left-[-6.53%] h-[119.05%] w-[113.06%] max-w-none"
          />
        </div>
      )
    }

    return (
      <img
        src={frame.image}
        alt={altText}
        className={`pointer-events-none absolute inset-0 size-full ${
          frame.imageContain ? 'object-contain p-4' : 'object-cover'
        }`}
      />
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[20px] px-[16px] pt-[16px] pb-[112px] md:px-[24px] lg:gap-[24px] lg:px-[40px] lg:py-[32px]">
      {/* Fil d'Ariane (Desktop - sur mobile le retour est dans la barre du haut) */}
      <nav
        aria-label="Fil d’Ariane"
        className="hidden w-full flex-wrap items-center gap-[6px] font-sans text-[13px] font-normal leading-[1.4] text-[#49556e] lg:flex"
      >
        <button
          type="button"
          onClick={onNavigateHome}
          className="cursor-pointer transition-colors hover:text-[#1b2a4a]"
        >
          Accueil
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() => onNavigateCatalog(genderSlug)}
          className="cursor-pointer transition-colors hover:text-[#1b2a4a]"
        >
          {frame.category}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#49556e]">{frame.name}</span>
      </nav>

      {/* Galerie et fiche produit */}
      <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
        {/* Colonne gauche : Galerie photos + miniatures 360° synchronisées avec la teinte */}
        <section
          aria-label={`Galerie ${frame.name}`}
          className="flex w-full shrink-0 flex-col items-start gap-[16px] lg:w-[656px]"
        >
          <button
            type="button"
            data-studio-photo="true"
            onClick={() => onOpenZoom(frame)}
            aria-label={`Agrandir la photo de ${frame.name}`}
            className="relative h-[260px] w-full shrink-0 cursor-zoom-in overflow-hidden rounded-[12px] border border-[#eceef2] bg-white sm:h-[418px]"
          >
            {renderMainPhoto(frame.name)}
          </button>

          {/* Autres vues 360° authentiques d'origine */}
          <div className="flex w-full flex-nowrap items-center gap-[8px] overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible lg:pb-0">
            {views360.map((view, idx) => {
              const isSelectedThumb = activeThumbIdx === idx
              return (
                <button
                  key={view.id}
                  type="button"
                  data-studio-photo="true"
                  onClick={() => setActiveThumbIdx(idx)}
                  aria-label={`${frame.name} - Vue ${view.label}`}
                  className={`relative flex h-[72px] w-[96px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[12px] bg-white transition-all ${
                    isSelectedThumb
                      ? 'border-2 border-[#1b2a4a] bg-[#eef2f6]'
                      : 'border border-[#cbd5e1] hover:border-[#1b2a4a]'
                  }`}
                >
                  <img
                    src={view.src}
                    alt={`${frame.name} - ${view.label}`}
                    className={
                      view.objectFit === 'cover'
                        ? 'size-full object-cover'
                        : 'h-[82%] w-[86%] object-contain'
                    }
                  />
                </button>
              )
            })}

            <button
              type="button"
              onClick={onOpen360}
              className="flex h-[72px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[16px] font-sans text-[#7a5c1e] transition-colors hover:bg-[#f3ecde]"
            >
              <span className="text-[14px] font-bold">Vue 360°</span>
              <span className="text-[11px] font-semibold text-[#475569]">
                {views360.length} angles réels
              </span>
            </button>
          </div>

          <p className="w-full font-sans text-[13px] font-normal leading-[1.4] text-[#49556e]">
            Largeur {frame.optical.frameWidthMm} mm ({frame.optical.sizeLabel}) - {views360.length}{' '}
            vues réelles
          </p>
        </section>

        {/* Colonne droite : Détails, sélecteur de couleurs et actions */}
        <section
          aria-label={`Choisir ${frame.name}`}
          className="flex w-full min-w-0 flex-1 flex-col items-start gap-[16px]"
        >
          <p className="w-full font-sans text-[14px] font-semibold leading-[1.4] text-[#7a5c1e]">
            {categoryHeading}
          </p>

          <h1 className="w-full font-serif text-[40px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
            {frame.name}
          </h1>

          {/* Prix et disponibilité (style Jumia avec quantité restante) */}
          <div className="flex w-full flex-col gap-[8px]">
            <div className="flex w-full items-center justify-between gap-[16px]">
              <p className="font-sans text-[18px] font-bold leading-[1.3] text-[#1b2a4a]">
                {frame.price}
              </p>
              <BadgeDisponibilite
                inStock={frame.inStock}
                stockCount={getFrameStockCount(frame)}
                detailed
              />
            </div>
            {(() => {
              const qty = getFrameStockCount(frame)
              if (qty > 0 && qty <= 4) {
                const pct = Math.max(18, Math.min(85, Math.round((qty / 10) * 100)))
                return (
                  <div className="flex w-full flex-col gap-[5px]">
                    <div className="h-[5px] w-full overflow-hidden rounded-full bg-[#e5e7eb]">
                      <div
                        className="h-full rounded-full bg-[#ea580c] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="font-sans text-[12px] font-semibold text-[#9a3412]">
                      {qty === 1
                        ? 'Dernier exemplaire disponible en boutique'
                        : `Stock limité : plus que ${qty} articles disponibles en boutique`}
                    </p>
                  </div>
                )
              }
              return null
            })()}
          </div>

          <p className="w-full font-sans text-[13px] font-normal leading-[1.4] text-[#49556e]">
            {priceNote}
          </p>

          {/* Livraison et retrait */}
          <div className="flex w-full flex-col items-start gap-[8px] rounded-[12px] bg-[#e1e8e4] p-[16px] leading-[1.4] text-[#1b2a4a]">
            <p className="w-full font-sans text-[14px] font-semibold">
              {frame.inStock
                ? `En stock - ${shopSettings.salesRules.delayText}`
                : `Sur commande - ${shopSettings.salesRules.delayText}`}
            </p>
            <p className="w-full font-sans text-[13px] font-normal">
              Livraison {formatFcfa(shopSettings.salesRules.deliveryFee)} (au livreur) ou retrait
              gratuit à {shopSettings.shopInfo.address}
            </p>
          </div>

          <p className="w-full font-sans text-[16px] font-normal leading-[1.5] text-[#1b2a4a]">
            {detailText}
          </p>

          <BoutonPrincipal
            onClick={() => onPrimaryAction(frame)}
            className="hidden w-full lg:flex"
          >
            {primaryCtaLabel}
          </BoutonPrincipal>

          <BoutonSecondaire onClick={onOpenTryOn} className="w-full">
            Essayer avec ma photo
          </BoutonSecondaire>

          <BoutonSecondaire onClick={onOpen360} className="w-full">
            Voir en 360°
          </BoutonSecondaire>

          <p className="w-full font-sans text-[13px] font-normal leading-[1.4] text-[#49556e]">
            Paiement Wave, Orange Money ou à la livraison
          </p>
        </section>
      </div>

      {/* Pastille WhatsApp flottante Mobile au-dessus de la barre d'action */}
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="Besoin d’aide sur WhatsApp"
        className="fixed right-[14px] bottom-[88px] z-30 inline-flex h-[42px] items-center gap-[8px] rounded-full bg-[#6b8e78] px-[16px] font-sans text-[13px] font-semibold text-white shadow-[0_8px_20px_rgba(27,42,74,0.22)] transition-transform active:scale-95 lg:hidden"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>Besoin d’aide ?</span>
      </a>

      {/* Barre d'action fixe Mobile */}
      <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#e8eaef] bg-white/98 px-[16px] pt-[12px] pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(27,42,74,0.08)] backdrop-blur-xs lg:hidden">
        <BoutonPrincipal onClick={() => onPrimaryAction(frame)} className="w-full">
          {primaryCtaLabel}
        </BoutonPrincipal>
      </div>
    </main>
  )
}
