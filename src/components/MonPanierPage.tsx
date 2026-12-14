import type { FrameProduct } from '../data/accueilData'
import { formatFcfa, type CartLineItem } from '../data/orderTypes'

interface MonPanierPageProps {
  items: CartLineItem[]
  onUpdateQuantity: (frameId: string, delta: number) => void
  onRemoveItem: (frameId: string) => void
  onProceedToCheckout: () => void
  onContinueShopping: () => void
  onNavigateHome: () => void
  onOpenProduct: (frame: FrameProduct) => void
  onOpenTryOn?: () => void
  onOpenTrackOrder?: () => void
}

function getCartThumb(item: CartLineItem): string {
  return item.frame.image
}

export function MonPanierPage({
  items,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
  onContinueShopping,
  onNavigateHome,
  onOpenProduct,
  onOpenTryOn,
  onOpenTrackOrder,
}: MonPanierPageProps) {
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.frame.priceNumeric * item.quantity, 0)

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[20px] px-[16px] pt-[16px] pb-[112px] md:px-[24px] lg:gap-[24px] lg:px-[40px] lg:py-[32px]">
      {/* Fil d'Ariane (Desktop) */}
      <nav
        aria-label="Fil d’Ariane"
        className="hidden items-center gap-2 font-sans text-[13px] font-normal leading-[1.4] text-[#49556e] lg:flex"
      >
        <button
          type="button"
          onClick={onNavigateHome}
          className="cursor-pointer transition-colors hover:text-[#1b2a4a]"
        >
          Accueil
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#1b2a4a]">Mon panier</span>
      </nav>

      {/* Titre H1 exact Figma (Desktop — sur mobile le titre est dans la barre du haut) */}
      <h1 className="hidden font-serif text-[38px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px] lg:block">
        Mon <span className="italic text-[#8e6e30]">panier</span>
      </h1>

      {items.length === 0 ? (
        <section className="mx-auto my-[12px] flex w-full max-w-[560px] flex-col items-center gap-[18px] rounded-[24px] border border-[#f3ecde] bg-white px-[28px] py-[40px] text-center shadow-[0_18px_44px_-4px_rgba(15,25,51,0.08)] sm:px-[40px]">
          <div className="flex size-[68px] items-center justify-center rounded-full bg-[#f3ecde] text-[#8e6e30]">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <path
                d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"
                stroke="#8E6E30"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M3 6h18M16 10a4 4 0 0 1-8 0"
                stroke="#8E6E30"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Votre panier est vide
          </h2>
          <p className="max-w-[440px] font-sans text-[15px] leading-[1.55] text-[#49556e]">
            Parcourez nos 22 montures Femme &amp; Homme ou essayez-les directement sur votre visage
            avec votre photo.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-[12px] pt-[4px]">
            <button
              type="button"
              data-btn-primary="true"
              onClick={onContinueShopping}
              className="flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[14.5px] font-bold text-white shadow-[0_4px_10px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
            >
              Découvrir les montures
            </button>
            {onOpenTryOn && (
              <button
                type="button"
                data-btn-secondary="true"
                onClick={onOpenTryOn}
                className="flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] border border-[#1b2a4a] bg-white px-[22px] font-sans text-[14.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
              >
                Essayer avec ma photo
              </button>
            )}
          </div>
          {onOpenTrackOrder && (
            <button
              type="button"
              onClick={onOpenTrackOrder}
              className="mt-[4px] cursor-pointer font-sans text-[13.5px] font-semibold text-[#8e6e30] transition-colors hover:text-[#1b2a4a] hover:underline"
            >
              Vous avez déjà commandé ? Suivre ma commande →
            </button>
          )}
        </section>
      ) : (
        <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
          {/* COLONNE GAUCHE : Articles + bloc sauge + Continuer mes achats */}
          <section className="flex w-full min-w-0 flex-1 flex-col items-start gap-[24px]">
            {items.map((item) => {
              const { frame, quantity } = item
              const thumb = getCartThumb(item)
              return (
              <article
                key={frame.id}
                className="flex w-full flex-col items-start gap-[20px] rounded-[12px] border border-[#e2e8f0] bg-white p-[24px] sm:flex-row sm:gap-[24px]"
              >
                <button
                  type="button"
                  data-studio-photo="true"
                  onClick={() => onOpenProduct(frame)}
                  className="flex h-[172px] w-full shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[12px] bg-white p-3 sm:w-[220px]"
                >
                  <img
                    src={thumb}
                    alt={frame.name}
                    decoding="async"
                    className="max-h-full max-w-full object-contain transition-transform duration-200 hover:scale-105"
                  />
                </button>

                <div className="flex min-w-0 flex-1 flex-col items-start gap-[12px]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(frame)}
                    className="cursor-pointer text-left font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a] transition-colors hover:text-[#7a5c1e]"
                  >
                    {frame.name}
                  </button>

                  <p className="font-sans text-[13px] font-normal leading-[1.4] text-[#475569]">
                    {frame.type === 'Soleil'
                      ? `Lunettes de soleil ${frame.category.toLowerCase()}`
                      : frame.type === 'Photogray'
                        ? `Lunettes Photogray ${frame.category.toLowerCase()}`
                        : `Lunettes de vue ${frame.category.toLowerCase()}`}
                  </p>

                  <p className="font-sans text-[18px] font-bold leading-[1.3] text-[#1b2a4a]">
                    {formatFcfa(frame.priceNumeric * quantity)}
                  </p>

                  <div className="flex flex-wrap items-center gap-[24px]">
                    <div
                      aria-label={`Quantité pour ${frame.name}`}
                      className="inline-flex items-center gap-[14px] rounded-[999px] border border-[#d1d4db] px-[12px] py-[4px] font-sans text-[14px] font-semibold text-[#1b2a4a]"
                    >
                      <button
                        type="button"
                        aria-label="Diminuer la quantité"
                        onClick={() => onUpdateQuantity(frame.id, -1)}
                        className="cursor-pointer px-1 leading-[1.4] transition-colors hover:text-[#8e6e30]"
                      >
                        −
                      </button>
                      <span className="min-w-[14px] text-center leading-[1.4]">{quantity}</span>
                      <button
                        type="button"
                        aria-label="Augmenter la quantité"
                        onClick={() => onUpdateQuantity(frame.id, 1)}
                        className="cursor-pointer px-1 leading-[1.4] transition-colors hover:text-[#8e6e30]"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(frame.id)}
                      className="cursor-pointer font-sans text-[13px] font-normal leading-[1.4] text-[#49556e] transition-colors hover:text-[#1b2a4a] hover:underline"
                    >
                      Retirer
                    </button>
                  </div>
                </div>
              </article>
              )
            })}

            {/* Bloc sauge exact Figma (783:5404) */}
            <div className="flex w-full flex-col gap-[8px] rounded-[12px] bg-[#e1e8e4] p-[24px] leading-[1.4] text-[#1b2a4a]">
              <p className="font-sans text-[14px] font-semibold">
                À vous de choisir : livraison ou retrait gratuit
              </p>
              <p className="font-sans text-[13px] font-normal">
                Livraison à Dakar ou retrait à la boutique de Pikine — le délai dépend de la commande.
              </p>
            </div>

            {/* Bouton secondaire exact Figma (783:5407) */}
            <button
              type="button"
              data-btn-secondary="true"
              onClick={onContinueShopping}
              className="flex h-[48px] cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[16px] font-bold leading-[1.2] text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
            >
              Continuer mes achats
            </button>
          </section>

          {/* COLONNE DROITE : Récapitulatif (412px exact Figma 783:5409) */}
          <aside className="flex w-full shrink-0 flex-col items-start gap-[24px] rounded-[12px] bg-white p-[24px] lg:w-[412px]">
            <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
              Récapitulatif
            </h2>

            <div className="flex w-full items-baseline justify-between gap-[16px] text-[#1b2a4a]">
              <span className="font-sans text-[13px] font-normal leading-[1.4]">
                Quantité : {totalQuantity}
              </span>
              <span className="font-sans text-[16px] font-normal leading-[1.5] whitespace-nowrap">
                {formatFcfa(subtotal)}
              </span>
            </div>

            <div className="flex w-full items-baseline justify-between gap-[16px] text-[#1b2a4a]">
              <span className="font-sans text-[13px] font-normal leading-[1.4]">
                Livraison ou retrait
              </span>
              <span className="font-sans text-[16px] font-normal leading-[1.5] whitespace-nowrap">
                À choisir ensuite
              </span>
            </div>

            <div className="flex w-full items-baseline justify-between gap-[16px] border-t border-[#eef0f4] pt-[16px] text-[#1b2a4a]">
              <span className="font-sans text-[14px] font-semibold leading-[1.4]">
                Total hors livraison
              </span>
              <span className="font-sans text-[18px] font-bold leading-[1.3] whitespace-nowrap">
                {formatFcfa(subtotal)}
              </span>
            </div>

            <button
              type="button"
              data-btn-primary="true"
              onClick={onProceedToCheckout}
              className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[16px] font-bold leading-[1.2] text-white drop-shadow-[0px_4px_6px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
            >
              Passer la commande
            </button>

            <p className="font-sans text-[13px] font-normal leading-[1.4] text-[#49556e]">
              Wave, Orange Money, à la livraison ou en boutique
            </p>
          </aside>
        </div>
      )}
    </main>
  )
}
