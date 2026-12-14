import type { FrameProduct } from './accueilData'
import type { FrameColorId } from './frame360Views'

export interface CartLineItem {
  frame: FrameProduct
  quantity: number
  colorId?: FrameColorId
  colorLabel?: string
}

export type DeliveryMode = 'livraison' | 'retrait'

export type PaymentMethod = 'wave' | 'orange-money' | 'a-la-livraison' | 'en-boutique'

export interface PlacedOrder {
  orderNumber: string
  items: CartLineItem[]
  deliveryMode: DeliveryMode
  paymentMethod: PaymentMethod
  fullName: string
  phone: string
  address: string
  subtotal: number
  shippingFee: number
  total: number
  createdAtLabel: string
}

export const SHIPPING_FEE_DAKAR = 2000

export function formatFcfa(amount: number): string {
  const formatted = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${formatted} FCFA`
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'wave':
      return 'Wave'
    case 'orange-money':
      return 'Orange Money'
    case 'a-la-livraison':
      return 'À la livraison'
    case 'en-boutique':
      return 'En boutique'
  }
}

export function getFrameOrderImage(frame: FrameProduct): string {
  return frame.image
}
