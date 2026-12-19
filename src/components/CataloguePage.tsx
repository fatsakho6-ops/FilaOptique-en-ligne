import { useMemo, useState } from 'react'
import {
  ALL_FRAMES,
  MEN_CATALOG_FRAMES,
  WOMEN_CATALOG_FRAMES,
  type FrameProduct,
  type LensType,
} from '../data/accueilData'
import { BoutonSecondaire } from './DesignPrimitives'
import { ProductCard } from './ProductCard'

export type CatalogGender = 'femme' | 'homme'
export type CatalogCategoryFilter = 'all' | LensType
export type CatalogPriceFilter = 'all' | number
export type CatalogAvailabilityFilter = 'all' | 'in-stock' | 'on-order'
export type CatalogSortOrder = 'selection' | 'price-asc' | 'price-desc'

export interface CatalogState {
  category: CatalogCategoryFilter
  price: CatalogPriceFilter
  availability: CatalogAvailabilityFilter
  brand: string | null
  sort: CatalogSortOrder
}

export const INITIAL_CATALOG_STATE: CatalogState = {
  category: 'all',
  price: 'all',
  availability: 'all',
  brand: null,
  sort: 'selection',
}

interface CataloguePageProps {
  gender: CatalogGender
  state: CatalogState
  searchQuery: string
  favorites: Record<string, boolean>
  onChangeState: (next: CatalogState) => void
  onResetAll: () => void
  onNavigateHome: () => void
  onOpenSortModal: () => void
  onOpenTryOnModal: () => void
  onToggleFavorite: (id: string) => void
  onSelectFrame: (frame: FrameProduct) => void
  onSwitchGender?: (nextGender: CatalogGender) => void
  onQuickAdd?: (frame: FrameProduct) => void
  onTryOnFrame?: (frame: FrameProduct) => void
}

const CATEGORY_PILLS: Array<{ id: CatalogCategoryFilter; label: string; shortLabel: string }> = [
  { id: 'all', label: 'Tous les modèles', shortLabel: 'Tous' },
  { id: 'Vue', label: 'Lunettes de vue', shortLabel: 'Vue' },
  { id: 'Soleil', label: 'Lunettes de soleil', shortLabel: 'Soleil' },
  { id: 'Photogray', label: 'Photogray', shortLabel: 'Photogray' },
]

const BRAND_FILTER_ORDER = [
  'Prada',
  'Dior',
  'Cartier',
  'Ferragamo',
  'Gucci',
  'Boss',
  'Fila Collection',
  'Louis Vuitton',
  'Puma',
  'Moscot',
] as const

function normalizeBrandLabel(brand: string): string {
  return brand === 'Fila Optique' ? 'Fila Collection' : brand
}

const AVAILABILITY_OPTIONS: Array<{ id: CatalogAvailabilityFilter; label: string }> = [
  { id: 'all', label: 'Tous les modèles' },
  { id: 'in-stock', label: 'En stock' },
  { id: 'on-order', label: 'Sur commande' },
]

const SORT_LABELS: Record<CatalogSortOrder, string> = {
  selection: 'Trier : sélection',
  'price-asc': 'Trier : prix croissant',
  'price-desc': 'Trier : prix décroissant',
}

export function CataloguePage({
  gender,
  state,
  searchQuery,
  favorites,
  onChangeState,
  onResetAll,
  onNavigateHome,
  onOpenSortModal,
  onOpenTryOnModal,
  onToggleFavorite,
  onSelectFrame,
  onSwitchGender,
  onQuickAdd,
  onTryOnFrame,
}: CataloguePageProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const activeFilterCount =
    (state.brand !== null ? 1 : 0) + (state.availability !== 'all' ? 1 : 0)
  const genderFrames = gender === 'femme' ? WOMEN_CATALOG_FRAMES : MEN_CATALOG_FRAMES
  const genderLabelCapitalized = gender === 'femme' ? 'Femme' : 'Homme'
  const genderLabelLower = gender === 'femme' ? 'femme' : 'homme'

  // Compteurs par marque sur l'ensemble du catalogue pour garantir des résultats cohérents
  const brandOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const f of ALL_FRAMES) {
      const label = normalizeBrandLabel(f.brand)
      counts.set(label, (counts.get(label) ?? 0) + 1)
    }
    return BRAND_FILTER_ORDER.map((label) => ({
      label,
      count: counts.get(label) ?? 0,
    })).filter((b) => b.count > 0)
  }, [])

  const handleSelectBrand = (brandLabel: string | null) => {
    if (brandLabel === null) {
      onChangeState({ ...state, brand: null })
      return
    }
    // Sélectionner une marque trie automatiquement du moins cher au plus cher (10 000 -> 15 000 -> 25 000 FCFA)
    onChangeState({
      ...state,
      brand: brandLabel,
      price: 'all',
      sort: 'price-asc',
    })
  }

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const normalizedTargetBrand = state.brand ? normalizeBrandLabel(state.brand) : null

    // Quand une marque précise est sélectionnée, on cherche dans tout le catalogue pour éviter 0 résultat si la marque est dans l'autre genre
    const sourcePool = normalizedTargetBrand ? ALL_FRAMES : genderFrames

    const filtered = sourcePool.filter((frame) => {
      if (state.category !== 'all') {
        const matchesType =
          frame.type === state.category ||
          (state.category === 'Photogray' && Boolean(frame.compatibleTypes?.includes('Photogray')))
        if (!matchesType) {
          return false
        }
      }
      if (state.price !== 'all' && frame.priceNumeric !== state.price) {
        return false
      }
      if (state.availability === 'in-stock' && !frame.inStock) {
        return false
      }
      if (state.availability === 'on-order' && frame.inStock) {
        return false
      }
      if (normalizedTargetBrand && normalizeBrandLabel(frame.brand) !== normalizedTargetBrand) {
        return false
      }
      if (query) {
        return (
          frame.name.toLowerCase().includes(query) ||
          frame.brand.toLowerCase().includes(query) ||
          normalizeBrandLabel(frame.brand).toLowerCase().includes(query) ||
          frame.type.toLowerCase().includes(query)
        )
      }
      return true
    })

    if (state.sort === 'price-asc' || normalizedTargetBrand) {
      return [...filtered].sort((a, b) => a.priceNumeric - b.priceNumeric)
    }
    if (state.sort === 'price-desc') {
      return [...filtered].sort((a, b) => b.priceNumeric - a.priceNumeric)
    }
    return filtered
  }, [genderFrames, state, searchQuery])

  const categorySummary =
    CATEGORY_PILLS.find((c) => c.id === state.category)?.label ?? 'Tous les modèles'
  const brandSummary = state.brand ? normalizeBrandLabel(state.brand) : 'Toutes les marques'
  const availabilitySuffix =
    state.availability === 'in-stock'
      ? ' - En stock'
      : state.availability === 'on-order'
        ? ' - Sur commande'
        : ''
  const searchSuffix = searchQuery.trim() ? `- « ${searchQuery.trim()} »`: ''

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[18px] px-[16px] pt-[16px] pb-[108px] md:px-[40px] lg:gap-[24px] lg:py-[32px]">
      {/* Mobile Segmented Switcher : Femme | Homme */}
      {onSwitchGender && (
        <div
          role="tablist"
          aria-label="Collection Femme ou Homme"
          className="grid w-full grid-cols-2 rounded-full border border-[#d1d4db] bg-white p-[4px] lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={gender === 'femme'}
            onClick={() => onSwitchGender('femme')}
            className={`h-[40px] cursor-pointer rounded-full font-sans text-[14px] font-semibold transition-colors ${
              gender === 'femme' ? 'bg-[#1b2a4a] text-white' : 'text-[#1b2a4a]'
            }`}
          >
            Femme
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={gender === 'homme'}
            onClick={() => onSwitchGender('homme')}
            className={`h-[40px] cursor-pointer rounded-full font-sans text-[14px] font-semibold transition-colors ${
              gender === 'homme' ? 'bg-[#1b2a4a] text-white' : 'text-[#1b2a4a]'
            }`}
          >
            Homme
          </button>
        </div>
      )}

      {/* Fil d'Ariane (desktop) */}
      <nav aria-label="Fil d’Ariane" className="hidden w-full lg:block">
        <button
          type="button"
          onClick={onNavigateHome}
          className="cursor-pointer text-left font-sans text-[13px] font-normal leading-[1.4] text-[#49556e] transition-colors hover:text-[#1b2a4a]"
        >
          {`Accueil  /  Catalogue  /  ${state.brand ? brandSummary : genderLabelCapitalized}`}
        </button>
      </nav>

      {/* Titre et tri */}
      <div className="flex w-full flex-wrap items-center justify-between gap-[12px] lg:items-start lg:gap-[24px]">
        <h1 className="min-w-0 flex-1 font-serif text-[30px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[40px] lg:text-[48px]">
          {state.brand ? (
            <>
              Collection <span className="italic text-[#8e6e30]">{brandSummary}</span>
            </>
          ) : (
            <>
              Les lunettes <span className="italic text-[#8e6e30]">{genderLabelLower}</span>
            </>
          )}
        </h1>

        <div className="flex items-center gap-[8px]">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex h-[38px] shrink-0 cursor-pointer items-center justify-center gap-[6px] rounded-[999px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[13.5px] font-semibold text-[#1b2a4a] lg:hidden"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 6h16M7 12h10M10 18h4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span>Filtrer</span>
            {activeFilterCount > 0 && (
              <span className="flex size-[18px] items-center justify-center rounded-full bg-[#c5a059] text-[11px] font-bold text-[#1b2a4a]">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSortModal}
            className="inline-flex h-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[999px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[13.5px] font-semibold leading-[1.4] text-[#1b2a4a] whitespace-nowrap transition-colors hover:border-[#1b2a4a] lg:h-[40px] lg:px-[18px] lg:text-[14px]"
          >
            {SORT_LABELS[state.sort]}
          </button>
        </div>
      </div>

      {/* Catégories de lunettes */}
      <div
        role="group"
        aria-label="Catégories de lunettes"
        className="flex w-full gap-[8px] overflow-x-auto pb-[2px] [scrollbar-width:none] lg:flex-wrap lg:overflow-visible"
      >
        {CATEGORY_PILLS.map((pill) => {
          const isActive = state.category === pill.id
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => onChangeState({ ...state, category: pill.id })}
              aria-pressed={isActive}
              className={`inline-flex h-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[999px] border px-[16px] font-sans text-[13.5px] font-semibold leading-[1.4] whitespace-nowrap transition-colors lg:h-[40px] lg:px-[18px] lg:text-[14px] ${
                isActive
                  ? 'border-[#1b2a4a] bg-[#1b2a4a] text-white'
                  : 'border-[#d1d4db] bg-white text-[#1b2a4a] hover:border-[#1b2a4a]'
              }`}
            >
              <span className="lg:hidden">{pill.shortLabel}</span>
              <span className="hidden lg:inline">{pill.label}</span>
            </button>
          )
        })}
      </div>

      {/* Filtres et résultats */}
      <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
        {/* Sidebar : Filtre Marques interactif + Disponibilité (Desktop) */}
        <aside
          aria-label="Filtres du catalogue"
          className="hidden w-full shrink-0 flex-col items-start gap-[18px] rounded-[14px] border border-[#eceef2] bg-white p-[22px] lg:flex lg:w-[248px]"
        >
          <h2 className="w-full font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a]">
            Affiner la sélection
          </h2>

          {/* Section Marques avec compteur de modèles et tri prix croissant automatique */}
          <div className="flex w-full flex-col gap-[8px]">
            <p className="w-full font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
              Marques
            </p>

            <button
              type="button"
              onClick={() => handleSelectBrand(null)}
              aria-pressed={state.brand === null}
              className={`flex w-full cursor-pointer items-center justify-between rounded-[8px] px-[10px] py-[6px] text-left font-sans text-[13px] leading-[1.4] transition-colors ${
                state.brand === null
                  ? 'bg-[#f3ecde] font-semibold text-[#1b2a4a]'
                  : 'font-normal text-[#49556e] hover:bg-[#f8f9fa] hover:text-[#1b2a4a]'
              }`}
            >
              <span>Toutes les marques</span>
              <span className="rounded-full bg-white px-[7px] py-[1px] text-[11.5px] font-semibold text-[#49556e]">
                {genderFrames.length}
              </span>
            </button>

            {brandOptions.map((option) => {
              const isSelected =
                state.brand !== null && normalizeBrandLabel(state.brand) === option.label
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => handleSelectBrand(option.label)}
                  aria-pressed={isSelected}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[8px] px-[10px] py-[6px] text-left font-sans text-[13px] leading-[1.4] transition-colors ${
                    isSelected
                      ? 'bg-[#1b2a4a] font-semibold text-white'
                      : 'font-normal text-[#49556e] hover:bg-[#f8f9fa] hover:text-[#1b2a4a]'
                  }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={`rounded-full px-[7px] py-[1px] text-[11.5px] font-semibold ${
                      isSelected
                        ? 'bg-[#c5a059] text-[#1b2a4a]'
                        : 'bg-[#f1f3f6] text-[#49556e]'
                    }`}
                  >
                    {option.count}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex w-full flex-col gap-[8px] border-t border-[#eef0f4] pt-[14px]">
            <p className="w-full font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
              Disponibilité
            </p>

            {AVAILABILITY_OPTIONS.map((option) => {
              const isSelected = state.availability === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChangeState({ ...state, availability: option.id })}
                  aria-pressed={isSelected}
                  className={`block w-full cursor-pointer rounded-[8px] px-[10px] py-[5px] text-left font-sans text-[13px] leading-[1.4] transition-colors hover:bg-[#f8f9fa] hover:text-[#1b2a4a] ${
                    isSelected && state.availability !== 'all'
                      ? 'bg-[#f3ecde] font-semibold text-[#8e6e30]'
                      : 'font-normal text-[#49556e]'
                  }`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>

          <BoutonSecondaire onClick={onResetAll} className="w-full">
            Tout réinitialiser
          </BoutonSecondaire>
        </aside>

        {/* Grille de produits */}
        <section
          aria-label={`Résultats du catalogue ${genderLabelCapitalized}`}
          className="flex w-full min-w-0 flex-1 flex-col items-start gap-[20px]"
        >
          <div className="flex w-full flex-wrap items-center justify-between gap-[8px]">
            <p className="font-sans text-[13px] font-normal leading-[1.4] text-[#49556e]">
              <strong className="font-semibold text-[#1b2a4a]">
                {filteredAndSorted.length} {filteredAndSorted.length > 1 ? 'modèles' : 'modèle'}
              </strong>{' '}
              - {categorySummary} - {brandSummary}
              {availabilitySuffix}
              {searchSuffix}
            </p>
            {state.brand && (
              <span className="rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[10px] py-[3px] font-sans text-[12px] font-semibold text-[#7a5c1e]">
                Trié du moins cher au plus cher (10 000 à 25 000 FCFA)
              </span>
            )}
          </div>

          {filteredAndSorted.length > 0 ? (
            <div className="grid w-full grid-cols-2 gap-x-[12px] gap-y-[16px] md:grid-cols-3 lg:grid-cols-4 lg:gap-x-[16px] lg:gap-y-[24px]">
              {filteredAndSorted.map((frame) => (
                <ProductCard
                  key={frame.id}
                  frame={frame}
                  isFavorite={Boolean(favorites[frame.id])}
                  onToggleFavorite={onToggleFavorite}
                  onSelect={onSelectFrame}
                  onQuickAdd={onQuickAdd}
                  onTryOn={onTryOnFrame}
                />
              ))}
            </div>
          ) : (
            <div className="flex w-full flex-col items-start gap-[12px] rounded-[12px] border border-[#d1d4db] bg-white p-[24px]">
              <p className="font-sans text-[15px] text-[#49556e]">
                Aucun modèle ne correspond à ces filtres.
              </p>
              <BoutonSecondaire onClick={onResetAll}>Tout réinitialiser</BoutonSecondaire>
            </div>
          )}
        </section>
      </div>

      {/* Conseil catalogue */}
      <section
        aria-label="Conseil catalogue"
        className="flex w-full flex-col items-start justify-between gap-[24px] rounded-[12px] bg-[#e1e8e4] p-[24px] sm:flex-row sm:items-center"
      >
        <p className="min-w-0 flex-1 font-sans text-[16px] font-normal leading-[1.5] text-[#1b2a4a]">
          Vous hésitez ? Essayez une monture avec votre photo, ou demandez conseil à notre opticien.
        </p>

        <BoutonSecondaire onClick={onOpenTryOnModal} className="w-full sm:w-[260px]">
          Essayer avec ma photo
        </BoutonSecondaire>
      </section>

      {/* Tiroir du bas Mobile : Filtres Marques & Disponibilité */}
      {mobileFiltersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filtrer les montures"
          onClick={() => setMobileFiltersOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/45 backdrop-blur-[2px] lg:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[84vh] w-full max-w-[480px] overflow-y-auto rounded-t-[26px] bg-white px-[22px] pt-[12px] pb-[28px] shadow-2xl"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-[12px] h-[4px] w-[42px] rounded-full bg-[#d1d4db]"
            />
            <div className="flex items-center justify-between border-b border-[#f3ecde] pb-[14px]">
              <h2 className="font-serif text-[26px] font-bold text-[#1b2a4a]">Filtrer</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Fermer les filtres"
                className="flex size-[34px] cursor-pointer items-center justify-center rounded-full border border-[#d1d4db]/70 bg-[#f8f9fa] text-[#49556e]"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M18 6 6 18M6 6l12 12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            <div className="mt-[18px] space-y-[18px]">
              <div>
                <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">Marques</p>
                <div className="mt-[10px] flex flex-wrap gap-[8px]">
                  <button
                    type="button"
                    onClick={() => handleSelectBrand(null)}
                    className={`h-[36px] cursor-pointer rounded-full border px-[14px] font-sans text-[13px] font-semibold transition-colors ${
                      state.brand === null
                        ? 'border-[#1b2a4a] bg-[#1b2a4a] text-white'
                        : 'border-[#d1d4db] bg-white text-[#1b2a4a]'
                    }`}
                  >
                    Toutes ({genderFrames.length})
                  </button>
                  {brandOptions.map((option) => {
                    const active =
                      state.brand !== null && normalizeBrandLabel(state.brand) === option.label
                    return (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => handleSelectBrand(option.label)}
                        className={`h-[36px] cursor-pointer rounded-full border px-[14px] font-sans text-[13px] font-semibold transition-colors ${
                          active
                            ? 'border-[#1b2a4a] bg-[#1b2a4a] text-white'
                            : 'border-[#d1d4db] bg-white text-[#1b2a4a]'
                        }`}
                      >
                        {option.label} ({option.count})
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">Disponibilité</p>
                <div className="mt-[10px] flex flex-wrap gap-[8px]">
                  {AVAILABILITY_OPTIONS.map((option) => {
                    const active = state.availability === option.id
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => onChangeState({ ...state, availability: option.id })}
                        className={`h-[36px] cursor-pointer rounded-full border px-[14px] font-sans text-[13px] font-semibold transition-colors ${
                          active
                            ? 'border-[#1b2a4a] bg-[#1b2a4a] text-white'
                            : 'border-[#d1d4db] bg-white text-[#1b2a4a]'
                        }`}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="mt-[24px] flex items-center gap-[10px] border-t border-[#f3ecde] pt-[16px]">
              <button
                type="button"
                onClick={onResetAll}
                className="flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] border border-[#d1d4db] bg-white px-[16px] font-sans text-[14px] font-semibold text-[#1b2a4a]"
              >
                Réinitialiser
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex h-[46px] flex-1 cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[20px] font-sans text-[14.5px] font-bold text-white"
              >
                Afficher les résultats ({filteredAndSorted.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
