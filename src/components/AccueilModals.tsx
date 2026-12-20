import { useEffect, useState } from 'react'
import { WHATSAPP_URL, type FrameProduct } from '../data/accueilData'
import { formatFcfa } from '../data/orderTypes'
import { saveImageToPhoneGallery } from '../utils/saveImageToGallery'
import { DEFAULT_PUBLIC_SETTINGS, type PublicShopSettings } from '../utils/shopSettings'
import type { CatalogSortOrder } from './CataloguePage'
import type { TryOnResultPayload } from './EssayagePhotoPage'
import type { PrescriptionSubmissionPayload } from './MonOrdonnancePage'
import {
  BadgeDisponibilite,
  BoutonPrimaire,
  BoutonPrincipal,
  BoutonSecondaire,
  SignatureFilDor,
} from './DesignPrimitives'

export type ModalKind =
  | null
  | { type: 'boutique' }
  | { type: 'aide' }
  | { type: 'panier' }
  | { type: 'tri' }
  | { type: 'zoom'; frame: FrameProduct }
  | { type: 'resultat-essayage'; payload: TryOnResultPayload }
  | { type: 'ordonnance-recue'; payload: PrescriptionSubmissionPayload }
  | { type: 'rappel' }
  | { type: 'produit'; frame: FrameProduct }
  | { type: 'suivre-commande' }
  | { type: 'mentions-legales' }
  | { type: 'confidentialite' }

interface AccueilModalsProps {
  modal: ModalKind
  shopSettings?: PublicShopSettings
  onClose: () => void
  cartItems: FrameProduct[]
  onAddToCart: (frame: FrameProduct) => void
  onRemoveFromCart: (index: number) => void
  sortOrder: CatalogSortOrder
  onChangeSortOrder: (order: CatalogSortOrder) => void
  onChooseFrameFromTryOn: (frame: FrameProduct) => void
  onNavigateHome: () => void
  onNavigateCatalogFemme: () => void
  onTrackOrder?: (orderNumber: string, phone: string) => void
}

export function AccueilModals({
  modal,
  shopSettings = DEFAULT_PUBLIC_SETTINGS,
  onClose,
  cartItems,
  onAddToCart,
  onRemoveFromCart,
  sortOrder,
  onChangeSortOrder,
  onChooseFrameFromTryOn,
  onNavigateHome,
  onNavigateCatalogFemme,
  onTrackOrder,
}: AccueilModalsProps) {
  const [callbackPhone, setCallbackPhone] = useState('')
  const [callbackSent, setCallbackSent] = useState(false)
  const [trackOrderNum, setTrackOrderNum] = useState('FO-1022')
  const [trackPhone, setTrackPhone] = useState('77 000 00 00')
  const [trackError, setTrackError] = useState<string | null>(null)

  useEffect(() => {
    if (!modal) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [modal, onClose])

  useEffect(() => {
    if (modal?.type !== 'rappel') {
      setCallbackSent(false)
    }
  }, [modal])

  if (!modal) return null

  if (modal.type === 'zoom') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Photo agrandie - ${modal.frame.name}`}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2a4a]/80 p-[20px] backdrop-blur-[2px]"
      >
        <div
          onClick={(event) => event.stopPropagation()}
          className="flex w-full max-w-[1000px] flex-col gap-[20px] overflow-hidden rounded-[12px] bg-white p-[20px] shadow-[0px_24px_60px_rgba(27,42,74,0.35)]"
        >
          <div
            className={`relative h-[65vh] max-h-[624px] w-full overflow-hidden rounded-[12px] ${
              modal.frame.imageContain ? 'bg-[#f5f5f5]' : 'bg-white'
            }`}
          >
            <img
              src={modal.frame.image}
              alt={modal.frame.name}
              className={`size-full ${
                modal.frame.imageContain ? 'object-contain' : 'object-cover'
              }`}
            />
          </div>
          <div className="flex items-center justify-between px-[4px] font-sans text-[16px] font-normal leading-[1.5] text-[#1b2a4a]">
            <p>{modal.frame.name}</p>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer transition-colors hover:text-[#8e6e30]"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (modal.type === 'resultat-essayage') {
    const { payload } = modal
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Résultat essayage - ${payload.frame.name}`}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2a4a]/75 p-[20px] backdrop-blur-[2px]"
      >
        <div
          onClick={(event) => event.stopPropagation()}
          className="flex max-h-[92vh] w-full max-w-[730px] flex-col gap-[16px] overflow-y-auto rounded-[12px] bg-white p-[24px] shadow-[0px_24px_60px_rgba(27,42,74,0.32)] sm:p-[32px]"
        >
          <div className="flex w-full items-start justify-between gap-[16px] text-[#1b2a4a]">
            <h2 className="font-serif text-[24px] font-semibold leading-[1.2]">
              {payload.frame.name}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 cursor-pointer font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a] hover:text-[#8e6e30]"
            >
              Fermer
            </button>
          </div>

          <p className="font-sans text-[14.5px] leading-[1.5] text-[#475569]">
            <strong className="text-[#1b2a4a]">
              Monture {payload.frame.optical.sizeLabel} - {payload.frame.optical.frameWidthMm} mm
            </strong>{' '}
            - Aperçu indicatif. Un essai en boutique permet de confirmer le confort et la taille.
          </p>

          <div className="relative aspect-[666/504] w-full overflow-hidden rounded-[24px] bg-[#f8f9fa]">
            <img
              src={payload.snapshotDataUrl}
              alt={`Résultat essayage ${payload.frame.name}`}
              className="size-full object-cover"
            />
          </div>

          <div className="flex flex-wrap gap-[12px]">
            <BoutonPrincipal
              onClick={() => {
                onChooseFrameFromTryOn(payload.frame)
                onClose()
              }}
              className="flex-1"
            >
              Choisir cette monture
            </BoutonPrincipal>
            <button
              type="button"
              onClick={() => {
                void saveImageToPhoneGallery(
                  payload.snapshotDataUrl,
                  `fila-optique-${payload.frame.id}`,
                )
              }}
              className="inline-flex h-[48px] cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[20px] font-sans text-[15px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
            >
              Enregistrer dans ma galerie
            </button>
            <BoutonSecondaire onClick={onClose} className="flex-1">
              Comparer les modèles
            </BoutonSecondaire>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2a4a]/55 p-[20px] backdrop-blur-[2px]"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-[560px] overflow-y-auto rounded-[12px] bg-white p-[24px] shadow-[0px_20px_50px_rgba(27,42,74,0.28)] sm:p-[32px]"
      >
        {modal.type !== 'tri' && modal.type !== 'ordonnance-recue' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="absolute top-[16px] right-[16px] flex size-[36px] cursor-pointer items-center justify-center rounded-full bg-[#f8f9fa] font-sans text-[18px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#e1e8e4]"
          >
            ×
          </button>
        )}

        {modal.type === 'ordonnance-recue' && (
          <div className="flex flex-col items-start gap-[16px]">
            <div className="flex w-full items-start justify-between gap-[16px] text-[#1b2a4a]">
              <h2 className="font-serif text-[24px] font-semibold leading-[1.2]">
                Demande transmise à l’opticien
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 cursor-pointer font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a] hover:text-[#8e6e30]"
              >
                Fermer
              </button>
            </div>

            <p className="w-full font-sans text-[16px] font-normal leading-[1.5] text-[#1b2a4a]">
              Merci <strong>{modal.payload.fullName}</strong> ! Notre opticien vérifie votre
              ordonnance et vous prépare un devis par SMS et WhatsApp au{' '}
              <strong>{modal.payload.phone}</strong>.
            </p>

            <div className="flex w-full items-center gap-[12px] rounded-[12px] bg-[#f8f9fa] p-[12px]">
              {modal.payload.previewUrl && !modal.payload.isPdf ? (
                <img
                  src={modal.payload.previewUrl}
                  alt="Ordonnance transmise"
                  className="h-[56px] w-[72px] rounded-[8px] object-cover"
                />
              ) : (
                <span className="flex h-[56px] w-[72px] items-center justify-center rounded-[8px] bg-[#e1e8e4] font-sans text-[12px] font-bold text-[#1b2a4a]">
                  DOC
                </span>
              )}
              <div className="min-w-0 flex-1 text-[13px]">
                <p className="truncate font-semibold text-[#1b2a4a]">{modal.payload.fileName}</p>
                <p className="text-[#49556e]">
                  {modal.payload.frame
                    ? `Monture : ${modal.payload.frame.name} (${modal.payload.frame.price})`
                    : 'Monture à choisir avec votre opticien'}
                </p>
              </div>
            </div>

            <a
              href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                `Bonjour Fila Optique, je m'appelle ${modal.payload.fullName} (${modal.payload.phone}). Je viens de transmettre mon ordonnance${
                  modal.payload.frame ? `pour la monture ${modal.payload.frame.name}`: ''
                } et je souhaite recevoir mon devis.`,
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-[48px] w-full items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33]"
            >
              Confirmer aussi sur WhatsApp
            </a>

            <BoutonSecondaire
              onClick={() => {
                onClose()
                onNavigateHome()
              }}
              className="w-full"
            >
              Revenir à l’accueil
            </BoutonSecondaire>

            <BoutonSecondaire
              onClick={() => {
                onClose()
                onNavigateCatalogFemme()
              }}
              className="w-full"
            >
              Continuer à découvrir les modèles
            </BoutonSecondaire>
          </div>
        )}

        {modal.type === 'rappel' && (
          <div className="flex flex-col gap-[16px]">
            <SignatureFilDor />
            <h2 className="font-serif text-[30px] font-bold leading-[1.15] text-[#1b2a4a]">
              Être rappelé par <span className="italic text-[#8e6e30]">un opticien</span>
            </h2>
            {callbackSent ? (
              <>
                <p className="font-sans text-[15px] leading-[1.55] text-[#1b2a4a]">
                  C’est noté ! Notre opticien de Pikine vous rappellera rapidement au{' '}
                  <strong>{callbackPhone}</strong> pour vous conseiller et planifier un examen ou
                  un essai en boutique.
                </p>
                <BoutonSecondaire onClick={onClose} className="w-full">
                  Fermer
                </BoutonSecondaire>
              </>
            ) : (
              <>
                <p className="font-sans text-[15px] leading-[1.55] text-[#49556e]">
                  Vous n’avez pas encore d’ordonnance ? Laissez votre numéro et notre opticien vous
                  rappelle gratuitement.
                </p>
                <label className="flex flex-col gap-[6px]">
                  <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                    Votre numéro de téléphone
                  </span>
                  <input
                    type="tel"
                    value={callbackPhone}
                    onChange={(e) => setCallbackPhone(e.target.value)}
                    placeholder="77 000 00 00"
                    className="h-[48px] w-full rounded-[8px] border border-[#d1d4db] px-[14px] font-sans text-[16px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
                  />
                </label>
                <div className="flex flex-wrap gap-[12px]">
                  <BoutonPrincipal
                    onClick={() => {
                      if (callbackPhone.trim()) setCallbackSent(true)
                    }}
                    className="flex-1"
                  >
                    Demander un rappel
                  </BoutonPrincipal>
                  <a
                    href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                      'Bonjour Fila Optique, je n’ai pas d’ordonnance et je souhaite être rappelé par un opticien.',
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-[48px] items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[20px] font-sans text-[15px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#eef2f6]"
                  >
                    WhatsApp direct
                  </a>
                </div>
              </>
            )}
          </div>
        )}

        {modal.type === 'tri' && (
          <div className="flex flex-col items-start gap-[16px]">
            <div className="flex w-full items-start justify-between gap-[16px] text-[#1b2a4a]">
              <h2 className="font-serif text-[24px] font-semibold leading-[1.2]">
                Trier les modèles
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 cursor-pointer font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a] transition-colors hover:text-[#8e6e30]"
              >
                Fermer
              </button>
            </div>

            <p className="w-full font-sans text-[16px] font-normal leading-[1.5] text-[#1b2a4a]">
              Choisissez l’ordre d’affichage.
            </p>

            {(
              [
                { id: 'selection', label: 'Notre sélection' },
                { id: 'price-asc', label: 'Prix croissant' },
                { id: 'price-desc', label: 'Prix décroissant' },
              ] as const
            ).map((option) => {
              const isActive = sortOrder === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    onChangeSortOrder(option.id)
                    onClose()
                  }}
                  className={`flex h-[48px] w-full cursor-pointer items-center justify-between rounded-[12px] px-[18px] font-sans text-[15px] transition-all ${
                    isActive
                      ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] font-bold text-[#1b2a4a]'
                      : 'border border-[#cbd5e1] bg-white font-semibold text-[#1e293b] hover:border-[#1b2a4a]'
                  }`}
                >
                  <span>{option.label}</span>
                  {isActive && (
                    <svg className="size-[16px] shrink-0 text-[#1b2a4a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {modal.type === 'boutique' && (
          <div className="flex flex-col gap-[16px]">
            <SignatureFilDor />
            <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
              Notre boutique à <span className="italic text-[#8e6e30]">Pikine</span>
            </h2>
            <p className="font-sans text-[15px] leading-[1.55] text-[#49556e]">
              Retrouvez votre opticien sur place à <strong>{shopSettings.shopInfo.address}</strong>{' '}
              pour essayer vos montures, faire vérifier votre ordonnance ou ajuster vos lunettes.
            </p>
            <div className="grid grid-cols-1 gap-[12px] rounded-[12px] bg-[#f8f9fa] p-[16px] text-[14px] text-[#1b2a4a] sm:grid-cols-2">
              <div>
                <p className="font-semibold">Téléphones &amp; horaires</p>
                <p className="text-[#49556e]">
                  {shopSettings.shopInfo.phonePrimary}
                  {shopSettings.shopInfo.phoneSecondary
                    ? `- ${shopSettings.shopInfo.phoneSecondary}`
                    : ''}
                </p>
                <p className="text-[12.5px] text-[#49556e]">{shopSettings.shopInfo.hours}</p>
              </div>
              <div>
                <p className="font-semibold">Livraison partout au Sénégal</p>
                <p className="text-[#49556e]">
                  {formatFcfa(shopSettings.salesRules.deliveryFee)} (au livreur) -{' '}
                  {shopSettings.salesRules.delayText}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-[12px] pt-[8px]">
              <a
                href={shopSettings.shopInfo.whatsappUrl || WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-[48px] items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33]"
              >
                Écrire sur WhatsApp
              </a>
              <BoutonSecondaire onClick={onClose}>Fermer</BoutonSecondaire>
            </div>
          </div>
        )}

        {modal.type === 'aide' && (
          <div className="flex flex-col gap-[16px]">
            <SignatureFilDor />
            <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
              Conseiller <span className="italic text-[#7a5c1e]">Fila Optique</span>
            </h2>
            <p className="font-sans text-[15px] leading-[1.55] text-[#475569]">
              Notre opticien vous conseille sur le choix de la monture, vos verres (vue, soleil ou
              photogray) et la vérification de votre ordonnance avant fabrication.
            </p>
            <ul className="flex flex-col gap-[10px] rounded-[12px] border border-[#cbd5e1] bg-[#eef2f6] p-[16px] text-[14px] font-medium text-[#1e293b]">
              <li>- Prix et stock affichés en direct sur chaque modèle</li>
              <li>- Essai virtuel avec caméra ou photo + vérification de la taille</li>
              <li>- Ordonnance vérifiée par notre opticien avant montage</li>
              <li>
                - Livraison partout au Sénégal ({formatFcfa(shopSettings.salesRules.deliveryFee)} -{' '}
                {shopSettings.salesRules.delayText}) ou retrait gratuit à{' '}
                {shopSettings.shopInfo.address}
              </li>
            </ul>

            <div className="flex flex-col gap-[8px] rounded-[12px] border border-[#e6dcc4] bg-[#faf8f3] p-[16px]">
              <h3 className="font-serif text-[20px] font-bold text-[#1b2a4a]">
                Retours et échanges
              </h3>
              <p className="font-sans text-[13.5px] leading-[1.55] text-[#475569]">
                <strong className="text-[#1b2a4a]">Montures seules (soleil ou sans correction) :</strong>{' '}
                échange possible en boutique sous 7 jours si la monture est intacte, non portée et
                dans son étui d’origine.
              </p>
              <p className="font-sans text-[13.5px] leading-[1.55] text-[#475569]">
                <strong className="text-[#1b2a4a]">Lunettes avec verres correcteurs :</strong> les
                verres étant taillés sur mesure selon votre ordonnance, ils ne sont pas remboursables,
                mais Magnone Biteye assure gratuitement tout réglage de monture et la vérification
                de votre confort visuel à la boutique de Pikine.
              </p>
            </div>
            <div className="flex flex-wrap gap-[12px] pt-[8px]">
              <a
                href={shopSettings.shopInfo.whatsappUrl || WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-[48px] items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33]"
              >
                Contacter l’opticien sur WhatsApp
              </a>
              <BoutonSecondaire onClick={onClose}>Fermer</BoutonSecondaire>
            </div>
          </div>
        )}

        {modal.type === 'mentions-legales' && (
          <div className="flex flex-col gap-[14px]">
            <SignatureFilDor />
            <h2 className="font-serif text-[30px] font-bold leading-[1.15] text-[#1b2a4a]">
              Mentions <span className="italic text-[#7a5c1e]">légales</span>
            </h2>
            <div className="flex flex-col gap-[10px] rounded-[12px] border border-[#e2e8f0] bg-[#f8f9fa] p-[16px] font-sans text-[14px] leading-[1.6] text-[#1e293b]">
              <p>
                <strong>Boutique :</strong> Fila Optique
              </p>
              <p>
                <strong>Opticien responsable &amp; gérant :</strong> Magnone Biteye
              </p>
              <p>
                <strong>Adresse :</strong> {shopSettings.shopInfo.address} (Pikine Nord, en face
                Saf Bar, Dakar, Sénégal)
              </p>
              <p>
                <strong>Téléphones :</strong> {shopSettings.shopInfo.phonePrimary}
                {shopSettings.shopInfo.phoneSecondary
                  ? ` / ${shopSettings.shopInfo.phoneSecondary}`
                  : ''}
              </p>
              <p>
                <strong>NINEA :</strong> 010039510
              </p>
              <p>
                <strong>Horaires :</strong> {shopSettings.shopInfo.hours}
              </p>
            </div>
            <div className="pt-[4px]">
              <BoutonSecondaire onClick={onClose}>Fermer</BoutonSecondaire>
            </div>
          </div>
        )}

        {modal.type === 'confidentialite' && (
          <div className="flex flex-col gap-[14px]">
            <SignatureFilDor />
            <h2 className="font-serif text-[30px] font-bold leading-[1.15] text-[#1b2a4a]">
              Politique de <span className="italic text-[#7a5c1e]">confidentialité</span>
            </h2>
            <div className="flex flex-col gap-[12px] font-sans text-[14px] leading-[1.6] text-[#475569]">
              <p>
                <strong className="text-[#1b2a4a]">1. Photo d’essayage virtuel :</strong> votre
                photo sert uniquement à générer votre aperçu avec la monture choisie. Elle n’est
                jamais conservée sur nos serveurs et est effacée dès la fin de votre visite.
              </p>
              <p>
                <strong className="text-[#1b2a4a]">2. Ordonnance optique :</strong> la photo de
                votre ordonnance est chiffrée lors de l’envoi et reste strictement accessible à
                l’opticien et au gérant de Fila Optique pour préparer votre devis et vos verres.
              </p>
              <p>
                <strong className="text-[#1b2a4a]">3. Coordonnées client :</strong> votre nom,
                numéro de téléphone et adresse de livraison servent uniquement à traiter votre
                commande, vous appeler quand vos lunettes sont prêtes et assurer la livraison partout
                au Sénégal. Aucune donnée n’est vendue ni partagée à des tiers.
              </p>
            </div>
            <div className="pt-[4px]">
              <BoutonSecondaire onClick={onClose}>Fermer</BoutonSecondaire>
            </div>
          </div>
        )}

        {modal.type === 'produit' && (
          <div className="flex flex-col gap-[16px]">
            <div
              className={`relative h-[220px] w-full overflow-hidden rounded-[12px] ${
                modal.frame.imageContain ? 'bg-[#f5f5f5]' : 'bg-[#f8f9fa]'
              }`}
            >
              <img
                src={modal.frame.image}
                alt={modal.frame.name}
                className={`size-full ${
                  modal.frame.imageContain ? 'object-contain' : 'object-cover'
                }`}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-[12px]">
              <div>
                <p className="font-sans text-[13px] font-semibold tracking-[0.8px] text-[#8e6e30] uppercase">
                  {modal.frame.brand} - {modal.frame.category} - {modal.frame.type}
                </p>
                <h2 className="font-serif text-[30px] font-bold leading-[1.15] text-[#1b2a4a]">
                  {modal.frame.name}
                </h2>
              </div>
              <BadgeDisponibilite inStock={modal.frame.inStock} />
            </div>
            <p className="font-sans text-[22px] font-bold text-[#1b2a4a]">
              {modal.frame.price}
            </p>
            <p className="font-sans text-[15px] leading-[1.55] text-[#49556e]">
              {modal.frame.description}
            </p>
            <div className="flex flex-wrap gap-[12px] pt-[8px]">
              <BoutonPrimaire
                onClick={() => {
                  onAddToCart(modal.frame)
                  onClose()
                }}
              >
                Ajouter au panier
              </BoutonPrimaire>
              <BoutonSecondaire onClick={onClose}>Fermer</BoutonSecondaire>
            </div>
          </div>
        )}

        {modal.type === 'panier' && (
          <div className="flex flex-col gap-[16px]">
            <SignatureFilDor />
            <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
              Mon <span className="italic text-[#8e6e30]">panier</span> ({cartItems.length})
            </h2>
            {cartItems.length === 0 ? (
              <p className="font-sans text-[15px] text-[#49556e]">
                Votre panier est vide. Sélectionnez une monture dans la collection pour l’ajouter.
              </p>
            ) : (
              <>
                <ul className="flex flex-col gap-[12px]">
                  {cartItems.map((item, idx) => (
                    <li
                      key={`${item.id}-${idx}`}
                      className="flex items-center justify-between gap-[12px] rounded-[12px] border border-[#d1d4db] p-[12px]"
                    >
                      <div className="flex items-center gap-[12px]">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-[48px] w-[64px] rounded-[8px] object-cover"
                        />
                        <div>
                          <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                            {item.name}
                          </p>
                          <p className="font-sans text-[14px] font-bold text-[#8e6e30]">
                            {item.price}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveFromCart(idx)}
                        className="cursor-pointer font-sans text-[13px] font-semibold text-[#49556e] underline hover:text-[#1b2a4a]"
                      >
                        Retirer
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-between border-t border-[#d1d4db] pt-[12px] font-sans text-[16px] font-bold text-[#1b2a4a]">
                  <span>Total montures</span>
                  <span>
                    {cartItems
                      .reduce((sum, item) => sum + item.priceNumeric, 0)
                      .toLocaleString('fr-FR')}{' '}
                    FCFA
                  </span>
                </div>
              </>
            )}
            <div className="flex flex-wrap gap-[12px] pt-[4px]">
              {cartItems.length > 0 && (
                <a
                  href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                    `Bonjour Fila Optique, je souhaite commander : ${cartItems
                      .map((i) => `${i.name} (${i.price})`)
                      .join(', ')}.`,
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-[48px] items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33]"
                >
                  Finaliser sur WhatsApp
                </a>
              )}
              <BoutonSecondaire onClick={onClose}>Continuer ma visite</BoutonSecondaire>
            </div>
          </div>
        )}

        {modal.type === 'suivre-commande' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const cleanRef = trackOrderNum.trim().toUpperCase()
              const digits = trackPhone.replace(/\D/g, '')
              if (!cleanRef || !cleanRef.startsWith('FO')) {
                setTrackError('Indiquez votre numéro de commande (ex. FO-1022 ou FO-1024).')
                return
              }
              if (digits.length < 9) {
                setTrackError('Saisissez un numéro sénégalais à 9 chiffres (ex. 77 000 00 00).')
                return
              }
              setTrackError(null)
              onTrackOrder?.(cleanRef, trackPhone.trim())
              onClose()
            }}
            className="flex flex-col gap-[16px]"
          >
            <div className="flex items-center gap-[12px]">
              <div className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <rect x="1" y="3" width="15" height="13" rx="1.5" stroke="#6B8E78" strokeWidth="1.9" />
                  <path d="M16 8h4l3 3v5h-7V8z" stroke="#6B8E78" strokeWidth="1.9" strokeLinejoin="round" />
                  <circle cx="5.5" cy="18.5" r="2.5" stroke="#6B8E78" strokeWidth="1.9" />
                  <circle cx="18.5" cy="18.5" r="2.5" stroke="#6B8E78" strokeWidth="1.9" />
                </svg>
              </div>
              <div>
                <p className="font-sans text-[12px] font-semibold text-[#6b8e78]">
                  Boutique Fila Optique
                </p>
                <h2 className="font-serif text-[28px] font-bold leading-[1.12] text-[#1b2a4a]">
                  Suivre ma commande
                </h2>
              </div>
            </div>

            <p className="font-sans text-[14px] leading-[1.5] text-[#49556e]">
              Retrouvez en temps réel la fabrication de vos verres, votre livraison ou votre retrait
              en boutique à Pikine.
            </p>

            <label className="flex flex-col gap-[6px]">
              <span className="font-sans text-[13.5px] font-semibold text-[#1b2a4a]">
                Numéro de commande
              </span>
              <input
                type="text"
                value={trackOrderNum}
                onChange={(e) => {
                  setTrackOrderNum(e.target.value)
                  setTrackError(null)
                }}
                placeholder="FO-1024"
                className="h-[46px] w-full rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] font-sans text-[15px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
              />
            </label>

            <label className="flex flex-col gap-[6px]">
              <span className="font-sans text-[13.5px] font-semibold text-[#1b2a4a]">
                Numéro de téléphone
              </span>
              <input
                type="tel"
                value={trackPhone}
                onChange={(e) => {
                  setTrackPhone(e.target.value)
                  setTrackError(null)
                }}
                placeholder="77 000 00 00"
                className={`h-[46px] w-full rounded-[10px] border px-[14px] font-sans text-[15px] text-[#1b2a4a] outline-none ${
                  trackError
                    ? 'border-[#d92d20] bg-[#fef3f2]'
                    : 'border-[#d1d4db] bg-white focus:border-[#1b2a4a]'
                }`}
              />
            </label>

            {trackError && (
              <p
                role="alert"
                className="rounded-[10px] border border-[#f5d0ce] bg-[#fef3f2] px-[14px] py-[10px] font-sans text-[13px] font-medium text-[#b42318]"
              >
                {trackError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-[10px] pt-[4px]">
              <BoutonPrincipal type="submit" className="flex-1">
                Voir l’avancement
              </BoutonPrincipal>
              <BoutonSecondaire onClick={onClose}>Fermer</BoutonSecondaire>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
