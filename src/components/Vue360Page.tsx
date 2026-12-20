import { useMemo } from 'react'
import type { FrameProduct } from '../data/accueilData'
import { getFrameMeasurements360 } from '../data/frame360Views'
import { BoutonPrincipal, BoutonSecondaire } from './DesignPrimitives'
import { Real360Turntable } from './Real360Turntable'

interface Vue360PageProps {
  frame: FrameProduct
  onGoHome: () => void
  onGoCategory: (category: 'femme' | 'homme') => void
  onBackToProduct: (frame: FrameProduct) => void
  onTryOn: (frame: FrameProduct) => void
  onOrderWithPrescription: (frame: FrameProduct) => void
  onOpenStudio?: (frameId: string) => void
}

export function Vue360Page({
  frame,
  onGoHome,
  onGoCategory,
  onBackToProduct,
  onTryOn,
  onOrderWithPrescription,
  onOpenStudio,
}: Vue360PageProps) {
  const measurements = useMemo(() => getFrameMeasurements360(frame), [frame])
  const categoryKey = frame.category === 'Homme' ? 'homme' : 'femme'
  const typeLabel =
    frame.type === 'Soleil'
      ? 'Lunettes de soleil'
      : frame.type === 'Photogray'
        ? 'Lunettes photogray'
        : 'Lunettes de vue'

  const isPrescriptionFrame = frame.type === 'Vue'
  const primaryCtaLabel = isPrescriptionFrame
    ? 'Commander avec mon ordonnance'
    : 'Ajouter au panier'

  return (
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-[16px] pt-[16px] pb-[112px] md:px-[24px] lg:px-[40px] lg:py-[32px]">
      {/* Breadcrumb (Desktop) */}
      <nav
        aria-label="Fil d'Ariane"
        className="mb-[24px] hidden flex-wrap items-center gap-1.5 text-[13px] font-normal leading-[1.4] text-[#49556E] lg:flex"
      >
        <button
          type="button"
          onClick={onGoHome}
          className="cursor-pointer transition-colors hover:text-[#1B2A4A]"
        >
          Accueil
        </button>
        <span>/</span>
        <button
          type="button"
          onClick={() => onGoCategory(categoryKey)}
          className="cursor-pointer transition-colors hover:text-[#1B2A4A]"
        >
          {frame.category}
        </button>
        <span>/</span>
        <button
          type="button"
          onClick={() => onGoCategory(categoryKey)}
          className="cursor-pointer transition-colors hover:text-[#1B2A4A]"
        >
          {typeLabel}
        </button>
        <span>/</span>
        <button
          type="button"
          onClick={() => onBackToProduct(frame)}
          className="cursor-pointer transition-colors hover:text-[#1B2A4A]"
        >
          {frame.name}
        </button>
        <span>/</span>
        <span className="font-medium text-[#1B2A4A]">Vue 360°</span>
      </nav>

      {/* Main 2-Column 360° Layout (Figma 809:905) */}
      <div className="flex flex-col items-start gap-[32px] lg:flex-row">
        {/* Left: Real Photographic 360° Viewer (656px) */}
        <div className="w-full shrink-0 lg:w-[656px]">
          <Real360Turntable
            frame={frame}
            initialIndex={frame.id === 'cartier-carree' ? 0 : 1}
            onOpenStudio={onOpenStudio}
          />
        </div>

        {/* Right: Info & Actions (Figma 809:927) */}
        <div className="flex min-w-0 flex-1 flex-col gap-[16px]">
          <p className="text-[14px] font-semibold leading-[1.4] text-[#7A5C1E]">
            {frame.brand.toUpperCase()} - {typeLabel} {frame.category.toLowerCase()}
          </p>

          <h1 className="font-serif text-[40px] font-bold leading-[1.1] text-[#1B2A4A] sm:text-[48px]">
            {frame.name}
          </h1>

          <p className="text-[16px] font-normal leading-[1.5] text-[#49556E]">
            Faites tourner la monture avec les flèches ou les vignettes : de face, de
            trois-quarts, de côté, de dos et de dessus. Vous voyez bien la forme avant de commander.
          </p>

          {/* Sage Size Box (Figma 809:931) */}
          <div className="flex w-full flex-col gap-[4px] rounded-[12px] bg-[#E1E8E4] p-[20px]">
            <p className="text-[14px] font-semibold leading-[1.4] text-[#1B2A4A]">
              {measurements.sizeHeading}
            </p>
            <p className="text-[13px] font-normal leading-[1.4] text-[#49556E]">
              {measurements.dimensionsLine}
            </p>
          </div>

          <p className="text-[18px] font-bold leading-[1.3] text-[#1B2A4A]">
            {isPrescriptionFrame
              ? `${frame.price} - Monture seule`
              : `${frame.price} - Prix complet - prêtes à porter`}
          </p>
          {isPrescriptionFrame && (
            <p className="text-[13.5px] leading-[1.45] text-[#49556E]">
              Monture seule. Le prix des verres dépend de votre ordonnance : l&apos;opticien vous
              envoie un devis.
            </p>
          )}

          <div className="mt-1 flex w-full flex-col gap-[12px]">
            <BoutonPrincipal
              className="hidden w-full lg:flex"
              onClick={() => onOrderWithPrescription(frame)}
            >
              {primaryCtaLabel}
            </BoutonPrincipal>

            <BoutonSecondaire className="w-full" onClick={() => onTryOn(frame)}>
              Essayer avec ma photo
            </BoutonSecondaire>

            <BoutonSecondaire className="w-full" onClick={() => onBackToProduct(frame)}>
              Retour à la fiche
            </BoutonSecondaire>
          </div>
        </div>
      </div>

      {/* Barre d'action fixe Mobile */}
      <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#e8eaef] bg-white/98 px-[16px] pt-[12px] pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(27,42,74,0.08)] backdrop-blur-xs lg:hidden">
        <BoutonPrincipal
          className="w-full"
          onClick={() => onOrderWithPrescription(frame)}
        >
          {primaryCtaLabel}
        </BoutonPrincipal>
      </div>
    </main>
  )
}
