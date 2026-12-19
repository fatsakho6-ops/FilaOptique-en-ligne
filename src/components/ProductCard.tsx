import { getFrameStockCount, type FrameProduct } from '../data/accueilData'
import { preloadFrame360Views } from '../data/frame360Views'
import { BadgeDisponibilite } from './DesignPrimitives'

interface ProductCardProps {
  frame: FrameProduct
  isFavorite: boolean
  onToggleFavorite: (id: string) => void
  onSelect: (frame: FrameProduct) => void
  onQuickAdd?: (frame: FrameProduct) => void
  onTryOn?: (frame: FrameProduct) => void
}

export function ProductCard({
  frame,
  isFavorite,
  onToggleFavorite,
  onSelect,
  onQuickAdd,
  onTryOn,
}: ProductCardProps) {
  const hdCardSrc = frame.image
  const useCustomCrop = Boolean(frame.imageCustomCrop)
  const useContain = Boolean(frame.imageContain)

  return (
    <article
      onClick={() => onSelect(frame)}
      onMouseEnter={() => preloadFrame360Views(frame)}
      onFocus={() => preloadFrame360Views(frame)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(frame)
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${frame.name}, ${frame.price}, ${frame.inStock ? 'en stock' : 'sur commande'}`}
      className="group flex min-w-0 cursor-pointer flex-col items-start overflow-hidden rounded-[16px] border border-[#d1d4db] bg-white shadow-[0px_2px_12px_0px_rgba(27,42,74,0.07)] transition-all duration-200 hover:border-[#c5a059] hover:ring-[0.5px] hover:ring-[#c5a059] hover:shadow-[0px_14px_30px_0px_rgba(27,42,74,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a059]"
    >
      <div
        data-studio-photo="true"
        className="relative h-[146px] w-full shrink-0 overflow-hidden bg-white"
      >
        {useCustomCrop ? (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <img
              src={hdCardSrc}
              alt={frame.name}
              loading="lazy"
              decoding="async"
              className="absolute top-0 left-[-6.53%] h-[119.05%] w-[113.06%] max-w-none transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </div>
        ) : useContain ? (
          <img
            src={hdCardSrc}
            alt={frame.name}
            loading="lazy"
            decoding="async"
            style={{ imageRendering: 'high-quality' as React.CSSProperties['imageRendering'] }}
            className="pointer-events-none absolute inset-0 size-full object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <img
            src={hdCardSrc}
            alt={frame.name}
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )}

        <button
          type="button"
          data-fav-btn="true"
          data-fav-active={isFavorite ? 'true' : 'false'}
          onClick={(event) => {
            event.stopPropagation()
            onToggleFavorite(frame.id)
          }}
          aria-label={
            isFavorite
              ? `Retirer ${frame.name} des favoris`
              : `Ajouter ${frame.name} aux favoris`
          }
          aria-pressed={isFavorite}
          className={`absolute top-[6px] right-[6px] z-10 flex size-[32px] cursor-pointer items-center justify-center rounded-[16px] transition-all duration-150 ${
            isFavorite
              ? 'bg-white text-[#e0245e] drop-shadow-[0px_2px_4px_rgba(224,36,94,0.25)]'
              : 'bg-white/90 text-[#1b2a4a] hover:bg-white'
          }`}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill={isFavorite ? 'currentColor' : 'none'}
            aria-hidden="true"
          >
            <path
              d="M12 20.5S3.5 15.1 3.5 9.1c0-2.7 2.1-4.8 4.7-4.8 1.6 0 3 .8 3.8 2.1.8-1.3 2.2-2.1 3.8-2.1 2.6 0 4.7 2.1 4.7 4.8 0 6-8.5 11.4-8.5 11.4Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {onTryOn ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onTryOn(frame)
            }}
            aria-label={`Essayer ${frame.name} virtuellement`}
            className="absolute bottom-[8px] left-[8px] z-10 inline-flex h-[28px] cursor-pointer items-center gap-[5px] rounded-[999px] border border-[#1b2a4a]/15 bg-white/95 px-[10px] font-sans text-[11.5px] font-semibold text-[#1b2a4a] shadow-xs backdrop-blur-xs transition-all duration-150 hover:border-[#c5a059] hover:bg-[#1b2a4a] hover:text-white active:scale-95"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0"
            >
              <path d="M4 8a2 2 0 0 1 2-2h2l1.4-2h5.2L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" />
              <circle cx="12" cy="12.5" r="3" />
            </svg>
            <span>Essayer</span>
          </button>
        ) : (
          <div className="pointer-events-none absolute bottom-[10px] left-[10px] flex items-center rounded-[999px] bg-white px-[10px] py-[6px] opacity-0 shadow-sm transition-opacity duration-200 group-hover:opacity-100">
            <span className="font-sans text-[13px] font-normal leading-[1.4] text-[#1b2a4a] whitespace-nowrap">
              Voir la monture
            </span>
          </div>
        )}
      </div>

      <div className="flex w-full min-w-0 flex-col items-start gap-[8px] px-[12px] pt-[12px] pb-[14px]">
        <h3 className="w-full truncate font-sans text-[13.5px] font-semibold leading-[1.35] text-[#1b2a4a] sm:text-[14px]">
          {frame.name}
        </h3>
        <div className="flex w-full min-w-0 items-center justify-between gap-[6px]">
          <p className="min-w-0 truncate font-sans text-[14.5px] font-bold leading-[1.25] text-[#1b2a4a] sm:text-[15.5px]">
            {frame.price}
          </p>
          {onQuickAdd && (
            <button
              type="button"
              data-quick-add="true"
              onClick={(event) => {
                event.stopPropagation()
                onQuickAdd(frame)
              }}
              aria-label={`Ajouter rapidement ${frame.name}`}
              title={`Ajouter ${frame.name}`}
              className="flex size-[28px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#1b2a4a] text-white shadow-xs transition-all hover:bg-[#c5a059] hover:text-[#1b2a4a] active:scale-95 sm:size-[30px]"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                aria-hidden="true"
                className="block"
              >
                <path
                  d="M7 2.5v9M2.5 7h9"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>
        <BadgeDisponibilite inStock={frame.inStock} stockCount={getFrameStockCount(frame)} />
      </div>
    </article>
  )
}
