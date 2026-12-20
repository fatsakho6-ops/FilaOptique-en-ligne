import { useState } from 'react'
import {
  SHIPPING_FEE_DAKAR,
  formatFcfa,
  type CartLineItem,
  type DeliveryMode,
  type PaymentMethod,
  type PlacedOrder,
} from '../data/orderTypes'

import { DEFAULT_PUBLIC_SETTINGS, type PublicShopSettings } from '../utils/shopSettings'

interface CommandePageProps {
  items: CartLineItem[]
  shopSettings?: PublicShopSettings
  initialDeliveryMode?: DeliveryMode
  onSubmitOrder: (order: PlacedOrder) => void
  onBackToCart: () => void
}

function RadioDot({ selected }: { selected: boolean }) {
  return (
    <span
      data-radio-ring="true"
      data-radio-selected={selected ? 'true' : 'false'}
      aria-hidden="true"
      className={`flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
        selected ? 'border-[#1b2a4a]' : 'border-[#c6cbd4]'
      }`}
    >
      {selected && (
        <span
          data-radio-dot="true"
          className="size-[10px] rounded-full bg-[#1b2a4a]"
        />
      )}
    </span>
  )
}

function getThumb(item: CartLineItem): string {
  return item.frame.image
}

export function CommandePage({
  items,
  shopSettings = DEFAULT_PUBLIC_SETTINGS,
  initialDeliveryMode = 'livraison',
  onSubmitOrder,
  onBackToCart,
}: CommandePageProps) {
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(initialDeliveryMode)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('wave')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [fieldError, setFieldError] = useState<{
    field: 'name' | 'phone' | 'address'
    message: string
  } | null>(null)
  const [pendingMobileOrder, setPendingMobileOrder] = useState<PlacedOrder | null>(null)

  const activeDeliveryFee = shopSettings.salesRules.deliveryFee ?? SHIPPING_FEE_DAKAR
  const subtotal = items.reduce((sum, item) => sum + item.frame.priceNumeric * item.quantity, 0)
  const shippingFee = deliveryMode === 'livraison' ? activeDeliveryFee : 0
  const total = subtotal + shippingFee

  const handleSelectDeliveryMode = (mode: DeliveryMode) => {
    setDeliveryMode(mode)
    setFieldError(null)
    if (mode === 'retrait' && paymentMethod === 'a-la-livraison') {
      setPaymentMethod('en-boutique')
    } else if (mode === 'livraison' && paymentMethod === 'en-boutique') {
      setPaymentMethod('wave')
    }
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const cleanName = fullName.trim()
    const cleanPhone = phone.trim()
    const cleanAddress = address.trim()

    if (!cleanName) {
      setFieldError({
        field: 'name',
        message: 'Veuillez renseigner votre prénom et nom.',
      })
      return
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 9) {
      setFieldError({
        field: 'phone',
        message: 'Saisissez un numéro sénégalais à 9 chiffres (ex. 77 000 00 00).',
      })
      return
    }
    if (deliveryMode === 'livraison' && !cleanAddress) {
      setFieldError({
        field: 'address',
        message: 'Indiquez votre quartier ou un repère proche pour faciliter la livraison.',
      })
      return
    }

    const now = new Date()
    const hh = String(now.getHours()).padStart(2, '0')
    const mm = String(now.getMinutes()).padStart(2, '0')
    const orderNum = `FO-${1022 + Math.floor(Math.random() * 75)}`

    const builtOrder: PlacedOrder = {
      orderNumber: orderNum,
      items,
      deliveryMode,
      paymentMethod,
      fullName: cleanName,
      phone: cleanPhone,
      address:
        deliveryMode === 'livraison'
          ? cleanAddress
          : 'Fila Optique - Pikine, en face Saf Bar',
      subtotal,
      shippingFee,
      total,
      createdAtLabel: `Aujourd’hui, ${hh} h ${mm}`,
    }

    if (paymentMethod === 'wave' || paymentMethod === 'orange-money') {
      setPendingMobileOrder(builtOrder)
      return
    }

    onSubmitOrder(builtOrder)
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col items-start gap-[20px] px-[16px] pt-[20px] pb-[108px] md:px-[24px] lg:px-[40px] lg:py-[32px]">
        <h1 className="font-serif text-[34px] font-bold text-[#1b2a4a] lg:text-[40px]">
          Finaliser <span className="italic text-[#8e6e30]">ma commande</span>
        </h1>
        <p className="font-sans text-[15px] text-[#49556e]">
          Votre panier est vide pour le moment.
        </p>
        <button
          type="button"
          data-btn-primary="true"
          onClick={onBackToCart}
          className="h-[48px] cursor-pointer rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15px] font-bold text-white"
        >
          Retour au panier
        </button>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[20px] px-[16px] pt-[16px] pb-[136px] md:px-[24px] lg:gap-[24px] lg:px-[40px] lg:py-[32px]">
      {/* Bandeau sauge Mobile (Figma 594:5659) */}
      <div className="flex w-full items-center gap-[8px] rounded-[12px] bg-[#e1e8e4] px-[14px] py-[10px] font-sans text-[13px] font-semibold text-[#1b2a4a] lg:hidden">
        <svg className="size-[16px] shrink-0 text-[#3d6b52]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span>Pas besoin de créer un compte</span>
      </div>

      {/* En-tête exact Figma 08 & 09 (Desktop) */}
      <div className="hidden w-full flex-wrap items-baseline justify-between gap-[16px] lg:flex">
        <h1 className="font-serif text-[38px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
          Finaliser <span className="italic text-[#8e6e30]">ma commande</span>
        </h1>
        <p className="font-sans text-[14px] font-semibold leading-[1.4] text-[#49556e]">
          Pas besoin de créer un compte
        </p>
      </div>

      <form
        id="commande-form"
        onSubmit={handleSubmit}
        className="flex w-full flex-col items-start gap-[24px] lg:flex-row lg:gap-[32px]"
      >
        {/* COLONNE GAUCHE : Réception, coordonnées, paiement (756px sur desktop) */}
        <section className="flex w-full min-w-0 flex-1 flex-col items-start gap-[24px] lg:max-w-[756px]">
          {/* 1. Comment recevoir votre commande ? */}
          <h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a]">
            1. Comment recevoir votre commande ?
          </h2>

          <div className="grid w-full grid-cols-1 gap-[16px] sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleSelectDeliveryMode('livraison')}
              className={`flex cursor-pointer items-center gap-[12px] rounded-[12px] p-[14px] text-left transition-all ${
                deliveryMode === 'livraison'
                  ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] text-[#1b2a4a]'
                  : 'border border-[#cbd5e1] bg-white text-[#1e293b] hover:border-[#1b2a4a]'
              }`}
            >
              <RadioDot selected={deliveryMode === 'livraison'} />
              <img
                src="/assets/checkout/icon-livraison.svg"
                alt=""
                aria-hidden="true"
                className="size-[26px] shrink-0"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-[2px] leading-[1.4]">
                <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                  Livraison à domicile
                </span>
                <span className="font-sans text-[13px] font-normal text-[#49556e]">
                  {formatFcfa(activeDeliveryFee)} (payés au livreur) -{' '}
                  {shopSettings.salesRules.delayText}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectDeliveryMode('retrait')}
              className={`flex cursor-pointer items-center gap-[12px] rounded-[12px] p-[14px] text-left transition-all ${
                deliveryMode === 'retrait'
                  ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] text-[#1b2a4a]'
                  : 'border border-[#cbd5e1] bg-white text-[#1e293b] hover:border-[#1b2a4a]'
              }`}
            >
              <RadioDot selected={deliveryMode === 'retrait'} />
              <img
                src="/assets/checkout/icon-retrait.svg"
                alt=""
                aria-hidden="true"
                className="size-[26px] shrink-0"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-[2px] leading-[1.4]">
                <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                  Retrait à la boutique
                </span>
                <span className="font-sans text-[13px] font-normal text-[#49556e]">
                  0 FCFA - Pikine, en face Saf Bar
                </span>
              </span>
            </button>
          </div>

          {/* 2. Vos coordonnées */}
          <h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a]">
            2. Vos coordonnées
          </h2>

          <div className="grid w-full grid-cols-1 gap-[16px] sm:grid-cols-2">
            <label className="flex flex-col gap-[6px]">
              <span className="font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
                Prénom et nom
              </span>
              <input
                type="text"
                value={fullName}
                aria-invalid={fieldError?.field === 'name'}
                onChange={(e) => {
                  setFullName(e.target.value)
                  if (fieldError?.field === 'name') setFieldError(null)
                }}
                placeholder="Sita Mbengue"
                className={`h-[48px] w-full rounded-[10px] border px-[14px] font-sans text-[16px] text-[#1b2a4a] placeholder:text-[#49556e]/75 focus:outline-none ${
                  fieldError?.field === 'name'
                    ? 'border-[#d92d20] bg-[#fef3f2]'
                    : 'border-[#d1d4db] bg-white focus:border-[#1b2a4a]'
                }`}
              />
              {fieldError?.field === 'name' && (
                <span className="font-sans text-[13px] font-medium text-[#b42318]">
                  {fieldError.message}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-[6px]">
              <span className="font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
                Téléphone
              </span>
              <input
                type="tel"
                value={phone}
                aria-invalid={fieldError?.field === 'phone'}
                onChange={(e) => {
                  setPhone(e.target.value)
                  if (fieldError?.field === 'phone') setFieldError(null)
                }}
                placeholder="77 000 00 00"
                className={`h-[48px] w-full rounded-[10px] border px-[14px] font-sans text-[16px] text-[#1b2a4a] placeholder:text-[#49556e]/75 focus:outline-none ${
                  fieldError?.field === 'phone'
                    ? 'border-[#d92d20] bg-[#fef3f2]'
                    : 'border-[#d1d4db] bg-white focus:border-[#1b2a4a]'
                }`}
              />
              {fieldError?.field === 'phone' && (
                <span className="font-sans text-[13px] font-medium text-[#b42318]">
                  {fieldError.message}
                </span>
              )}
            </label>
          </div>

          {deliveryMode === 'livraison' ? (
            <label className="flex w-full flex-col gap-[6px]">
              <span className="font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
                Adresse (quartier, repère)
              </span>
              <input
                type="text"
                value={address}
                aria-invalid={fieldError?.field === 'address'}
                onChange={(e) => {
                  setAddress(e.target.value)
                  if (fieldError?.field === 'address') setFieldError(null)
                }}
                placeholder="Liberté 5, près du rond-point"
                className={`h-[48px] w-full rounded-[10px] border px-[14px] font-sans text-[16px] text-[#1b2a4a] placeholder:text-[#49556e]/75 focus:outline-none ${
                  fieldError?.field === 'address'
                    ? 'border-[#d92d20] bg-[#fef3f2]'
                    : 'border-[#d1d4db] bg-white focus:border-[#1b2a4a]'
                }`}
              />
              {fieldError?.field === 'address' && (
                <span className="font-sans text-[13px] font-medium text-[#b42318]">
                  {fieldError.message}
                </span>
              )}
            </label>
          ) : (
            /* Encart sauge exact Figma 09 (783:5567) */
            <div className="flex w-full flex-col gap-[8px] rounded-[12px] bg-[#e1e8e4] p-[16px] leading-[1.4] text-[#1b2a4a]">
              <p className="font-sans text-[14px] font-semibold">
                Fila Optique - Pikine, en face Saf Bar
              </p>
              <p className="font-sans text-[13px] font-normal">
                Retrait en boutique - Nous vous prévenons quand votre commande est prête.
              </p>
            </div>
          )}

          {/* 3. Paiement */}
          <h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a]">
            3. Paiement
          </h2>

          <div className="grid w-full grid-cols-1 gap-[8px] sm:grid-cols-2">
            <button
              type="button"
              data-payment-card="true"
              data-payment-selected={paymentMethod === 'wave' ? 'true' : 'false'}
              onClick={() => setPaymentMethod('wave')}
              className={`flex cursor-pointer items-center gap-[12px] rounded-[12px] p-[14px] text-left transition-all ${
                paymentMethod === 'wave'
                  ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] text-[#1b2a4a]'
                  : 'border border-[#cbd5e1] bg-white text-[#1e293b] hover:border-[#1b2a4a]'
              }`}
            >
              <RadioDot selected={paymentMethod === 'wave'} />
              <img
                src="/assets/checkout/logo-wave.png"
                alt="Wave"
                className="size-[36px] shrink-0 rounded-[18px] bg-white object-contain"
              />
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">Wave</span>
            </button>

            <button
              type="button"
              data-payment-card="true"
              data-payment-selected={paymentMethod === 'orange-money' ? 'true' : 'false'}
              onClick={() => setPaymentMethod('orange-money')}
              className={`flex cursor-pointer items-center gap-[12px] rounded-[12px] p-[14px] text-left transition-all ${
                paymentMethod === 'orange-money'
                  ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] text-[#1b2a4a]'
                  : 'border border-[#cbd5e1] bg-white text-[#1e293b] hover:border-[#1b2a4a]'
              }`}
            >
              <RadioDot selected={paymentMethod === 'orange-money'} />
              <img
                src="/assets/checkout/logo-orange-money.png"
                alt="Orange Money"
                className="size-[36px] shrink-0 rounded-[8px] border border-[#e0e3e8] bg-white object-contain"
              />
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                Orange Money
              </span>
            </button>

            <button
              type="button"
              data-payment-card="true"
              data-payment-selected={paymentMethod === 'a-la-livraison' ? 'true' : 'false'}
              onClick={() => {
                setPaymentMethod('a-la-livraison')
                setDeliveryMode('livraison')
              }}
              className={`flex cursor-pointer items-center gap-[12px] rounded-[12px] p-[14px] text-left transition-all ${
                paymentMethod === 'a-la-livraison'
                  ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] text-[#1b2a4a]'
                  : 'border border-[#cbd5e1] bg-white text-[#1e293b] hover:border-[#1b2a4a]'
              }`}
            >
              <RadioDot selected={paymentMethod === 'a-la-livraison'} />
              <img
                src="/assets/checkout/icon-paiement-livraison.svg"
                alt=""
                aria-hidden="true"
                className="size-[26px] shrink-0"
              />
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                À la livraison
              </span>
            </button>

            <button
              type="button"
              data-payment-card="true"
              data-payment-selected={paymentMethod === 'en-boutique' ? 'true' : 'false'}
              onClick={() => {
                setPaymentMethod('en-boutique')
                setDeliveryMode('retrait')
              }}
              className={`flex cursor-pointer items-center gap-[12px] rounded-[12px] p-[14px] text-left transition-all ${
                paymentMethod === 'en-boutique'
                  ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] text-[#1b2a4a]'
                  : 'border border-[#cbd5e1] bg-white text-[#1e293b] hover:border-[#1b2a4a]'
              }`}
            >
              <RadioDot selected={paymentMethod === 'en-boutique'} />
              <img
                src="/assets/checkout/icon-paiement-boutique.svg"
                alt=""
                aria-hidden="true"
                className="size-[26px] shrink-0"
              />
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                En boutique
              </span>
            </button>
          </div>

          {fieldError && (
            <div
              role="alert"
              className="flex w-full items-start gap-[10px] rounded-[12px] border border-[#f5d0ce] bg-[#fef3f2] px-[16px] py-[12px] font-sans text-[13.5px] font-medium text-[#b42318]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="mt-[1px] shrink-0">
                <circle cx="12" cy="12" r="10" stroke="#B42318" strokeWidth="1.9" />
                <path d="M12 8v4M12 16h.01" stroke="#B42318" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span>
                {fieldError.message} Besoin d’aide ? Appelez notre boutique au 77 243 58 22.
              </span>
            </div>
          )}
        </section>

        {/* COLONNE DROITE : Votre commande (412px exact Figma 783:5508) */}
        <aside className="flex w-full shrink-0 flex-col items-start gap-[24px] rounded-[12px] bg-white p-[24px] lg:w-[412px]">
          <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Votre commande
          </h2>

          <div className="flex w-full flex-col gap-[16px]">
            {items.map((item) => (
              <div key={item.frame.id} className="flex w-full items-center gap-[16px]">
                <div
                  data-studio-photo="true"
                  className="flex h-[72px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-white p-2"
                >
                  <img
                    src={getThumb(item)}
                    alt={item.frame.name}
                    decoding="async"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-[4px] leading-[1.4]">
                  <p className="truncate font-sans text-[14px] font-semibold text-[#1b2a4a]">
                    {item.frame.name}
                  </p>
                  <p className="font-sans text-[13px] font-normal text-[#475569]">
                    Quantité : {item.quantity}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex w-full items-baseline justify-between gap-[16px] text-[#1b2a4a]">
            <span className="font-sans text-[13px] font-normal leading-[1.4]">Sous-total</span>
            <span className="font-sans text-[16px] font-normal leading-[1.5] whitespace-nowrap">
              {formatFcfa(subtotal)}
            </span>
          </div>

          <div className="flex w-full items-baseline justify-between gap-[16px] text-[#1b2a4a]">
            <span className="font-sans text-[13px] font-normal leading-[1.4]">
              {deliveryMode === 'livraison' ? 'Livraison à domicile' : 'Retrait en boutique'}
            </span>
            <span className="font-sans text-[16px] font-normal leading-[1.5] whitespace-nowrap">
              {deliveryMode === 'livraison' ? formatFcfa(shippingFee) : 'Gratuit'}
            </span>
          </div>

          <div className="flex w-full items-baseline justify-between gap-[16px] border-t border-[#eef0f4] pt-[16px] text-[#1b2a4a]">
            <span className="font-sans text-[14px] font-semibold leading-[1.4]">Total</span>
            <span className="font-sans text-[18px] font-bold leading-[1.3] whitespace-nowrap">
              {formatFcfa(total)}
            </span>
          </div>

          <button
            type="submit"
            data-btn-primary="true"
            className="hidden h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-semibold leading-[1.2] text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33] lg:flex"
          >
            Valider la commande
          </button>

          <p className="font-sans text-[13px] font-normal leading-[1.4] text-[#49556e]">
            Wave, Orange Money ou paiement à la réception
          </p>
        </aside>
      </form>

      {/* Barre d'action fixe Mobile (Figma 594:5659) */}
      <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#e8eaef] bg-white/98 px-[16px] pt-[10px] pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(27,42,74,0.08)] backdrop-blur-xs lg:hidden">
        <div className="mb-[8px] flex items-baseline justify-between">
          <span className="font-sans text-[12.5px] font-medium text-[#49556e]">
            Total à régler
          </span>
          <span className="font-sans text-[16px] font-bold text-[#1b2a4a]">
            {formatFcfa(total)}
          </span>
        </div>
        <button
          type="submit"
          form="commande-form"
          data-btn-primary="true"
          className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-bold leading-[1.2] text-white shadow-[0px_4px_10px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
        >
          Valider la commande
        </button>
      </div>

      {/* Modale rassurante de confirmation Wave / Orange Money (Figma 34) */}
      {pendingMobileOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Validation du paiement mobile"
          onClick={() => setPendingMobileOrder(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] rounded-t-[26px] border border-[#f3ecde] bg-white px-[22px] pt-[14px] pb-[28px] shadow-[0_24px_56px_-4px_rgba(15,25,51,0.22)] sm:rounded-[24px] sm:p-[32px]"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-[14px] h-[4px] w-[44px] rounded-full bg-[#d1d4db] sm:hidden"
            />
            <div className="flex items-center gap-[14px]">
              <div
                className={`flex size-[52px] shrink-0 items-center justify-center rounded-full ${
                  pendingMobileOrder.paymentMethod === 'wave'
                    ? 'bg-[#e0f2fe] text-[#0284c7]'
                    : 'bg-[#fff3e6] text-[#ea580c]'
                }`}
              >
                <img
                  src={
                    pendingMobileOrder.paymentMethod === 'wave'
                      ? '/assets/checkout/logo-wave.png'
                      : '/assets/checkout/logo-orange-money.png'
                  }
                  alt={pendingMobileOrder.paymentMethod === 'wave' ? 'Wave' : 'Orange Money'}
                  className="size-[32px] rounded-full object-contain"
                />
              </div>
              <div>
                <p className="font-sans text-[12px] font-semibold text-[#8e6e30]">
                  Paiement{' '}
                  {pendingMobileOrder.paymentMethod === 'wave' ? 'Wave' : 'Orange Money'} - Fila
                  Optique
                </p>
                <h2 className="font-serif text-[28px] font-bold leading-[1.12] text-[#1b2a4a]">
                  Validez sur votre téléphone
                </h2>
              </div>
            </div>

            <div className="mt-[20px] flex items-center justify-between gap-4 rounded-[14px] border border-[#f3ecde] bg-[#faf8f4] px-[18px] py-[16px]">
              <div>
                <p className="font-sans text-[12px] font-semibold text-[#49556e] uppercase">
                  Notification envoyée au
                </p>
                <p className="mt-[2px] font-sans text-[16px] font-bold text-[#1b2a4a]">
                  {pendingMobileOrder.phone}
                </p>
              </div>
              <div className="text-right">
                <p className="font-sans text-[12px] font-semibold text-[#49556e] uppercase">
                  Montant à valider
                </p>
                <p className="mt-[2px] font-sans text-[18px] font-bold text-[#1b2a4a]">
                  {formatFcfa(pendingMobileOrder.total)}
                </p>
              </div>
            </div>

            <ol className="mt-[20px] space-y-[12px] font-sans text-[14px] leading-[1.5] text-[#1b2a4a]">
              <li className="flex items-start gap-[12px]">
                <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[12.5px] font-bold text-[#1b2a4a]">
                  1
                </span>
                <span>
                  Ouvrez la notification{' '}
                  {pendingMobileOrder.paymentMethod === 'wave' ? 'Wave' : 'Orange Money'} reçue sur
                  votre téléphone.
                </span>
              </li>
              <li className="flex items-start gap-[12px]">
                <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[12.5px] font-bold text-[#1b2a4a]">
                  2
                </span>
                <span>
                  Vérifiez le bénéficiaire « Fila Optique Pikine -{' '}
                  {formatFcfa(pendingMobileOrder.total)} ».
                </span>
              </li>
              <li className="flex items-start gap-[12px]">
                <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[12.5px] font-bold text-[#1b2a4a]">
                  3
                </span>
                <span>
                  Saisissez votre code secret pour confirmer votre commande{' '}
                  <strong>{pendingMobileOrder.orderNumber}</strong>.
                </span>
              </li>
            </ol>

            <div className="mt-[24px] flex flex-col gap-[10px]">
              <button
                type="button"
                data-btn-primary="true"
                onClick={() => {
                  const confirmed = pendingMobileOrder
                  setPendingMobileOrder(null)
                  onSubmitOrder(confirmed)
                }}
                className="flex h-[48px] w-full cursor-pointer items-center justify-center gap-[8px] rounded-[12px] bg-[#1b2a4a] px-[20px] font-sans text-[14.5px] font-bold text-white transition-colors hover:bg-[#24375f]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M20 6 9 17l-5-5"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                J’ai validé sur{' '}
                {pendingMobileOrder.paymentMethod === 'wave' ? 'Wave' : 'Orange Money'} - Confirmer
              </button>
              <button
                type="button"
                onClick={() => setPendingMobileOrder(null)}
                className="flex h-[44px] w-full cursor-pointer items-center justify-center rounded-[12px] border border-[#d1d4db] bg-white px-[20px] font-sans text-[14px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
              >
                Changer de moyen de paiement
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
