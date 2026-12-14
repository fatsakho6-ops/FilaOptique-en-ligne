import { ALL_FRAMES, type LensType } from './accueilData'
import { FULL_SHEET_360_IDS, getFrameMeasurements360 } from './frame360Views'

export type TeamOrderStatus =
  | 'nouvelle'
  | 'en-preparation'
  | 'prete'
  | 'en-livraison'
  | 'livree'
  | 'retiree'

export type TeamOrderTab = 'nouvelles' | 'en-preparation' | 'pretes' | 'terminees'

export interface TeamOrderItemLine {
  label: string
  subtitle?: string
  amount: number
}

export interface TeamOrder {
  id: string
  clientName: string
  clientGender: 'M' | 'F'
  phone: string
  address: string
  cityShort: string
  dateShort: string
  createdAtLabel: string
  modelName: string
  modelSubtitle?: string
  modelImage: string
  hasPrescription: boolean
  prescriptionStatus: 'Vérifiée' | 'À vérifier' | 'Sans ordonnance'
  prescriptionVerifiedBy?: string
  reception: 'Livraison' | 'Retrait boutique'
  status: TeamOrderStatus
  paymentBadge: string
  paymentMethodLabel: string
  total: number
  paidAmount: number
  remainingAmount: number
  remainingLabel?: string
  paidBreakdownLabel?: string
  items: TeamOrderItemLine[]
  noteFooter?: string
  isToday: boolean
}

export interface TeamPrescription {
  id: string
  orderId: string
  clientName: string
  phone: string
  receivedLabel: string
  frameName: string
  framePrice: number
  status: 'À vérifier' | 'Vérifiée' | 'Devis envoyé'
  photoUrl: string
  odSphere: string
  odCylinder: string
  odAxis: string
  ogSphere: string
  ogCylinder: string
  ogAxis: string
  pupillaryDistance: string
  recommendedLens: 'Correcteurs antireflet' | 'Correcteurs blue cut' | 'Correcteurs photogray'
  recommendedLensNote: string
  clinicLabel: string
  defaultLensPrice: number
}

export type TeamProductShape = 'Ronde' | 'Carrée' | 'Œil-de-chat' | 'Hexagonale'
export type TeamProductAudience = 'Femme' | 'Homme' | 'Mixte'

export interface TeamProduct {
  id: string
  name: string
  dimensions?: string
  type: LensType
  shape: TeamProductShape
  audience: TeamProductAudience
  price: number
  stock: number
  inStock: boolean
  image: string
  extraPhotos?: string[]
}

export interface TeamCallback {
  id: string
  clientName: string
  phone: string
  requestedAtLabel: string
  moment: 'Matin' | 'Après-midi' | 'Soir'
  question: string
  status: 'À rappeler' | 'Rappelé'
  note: string
  recalledBy?: string
  recalledAtLabel?: string
}

export interface TeamNotification {
  id: string
  title: string
  body: string
  timeLabel: string
  unread: boolean
  kind: 'payment' | 'prescription' | 'callback'
  targetSection: 'commandes' | 'ordonnances' | 'rappels'
  targetId?: string
}

export type TeamToastIcon = 'bag' | 'check' | 'message' | 'phone' | 'camera'

export interface TeamToastState {
  id: number
  message: string
  icon: TeamToastIcon
}

// Site vierge à 0 au démarrage : seules les vraies commandes, ordonnances et rappels clients apparaissent
export const INITIAL_TEAM_ORDERS: TeamOrder[] = []

export const INITIAL_TEAM_PRESCRIPTIONS: TeamPrescription[] = []

const CUSTOM_STOCK_OVERRIDES: Record<
  string,
  { stock: number; dimensions?: string; inStock?: boolean; price?: number }
> = {
  'boss-ronde-ecaille': { stock: 6, dimensions: '44 □ 26 – 148', inStock: true, price: 15000 },
  'puma-carree-noire': { stock: 9, dimensions: '53 □ 17 – 142', inStock: true, price: 10000 },
  'louis-vuitton-soleil': { stock: 2, inStock: true, price: 15000 },
  'photogray-carre': { stock: 5, inStock: true, price: 15000 },
  'monture-fine-metal': { stock: 0, inStock: false, price: 15000 },
  'hexagonale-bordeaux': { stock: 4, inStock: true, price: 15000 },
  'cartier-carree': { stock: 7, inStock: true, price: 15000 },
  'cartier-soleil-ronde': { stock: 3, inStock: true, price: 15000 },
  'ferragamo-papillon': { stock: 2, inStock: true, price: 15000 },
}

const FEATURED_STOCK_ORDER = [
  'boss-ronde-ecaille',
  'puma-carree-noire',
  'louis-vuitton-soleil',
  'photogray-carre',
  'monture-fine-metal',
  'hexagonale-bordeaux',
]

function mapOpticalShape(shape: string): TeamProductShape {
  if (shape.includes('ronde')) return 'Ronde'
  if (shape.includes('hex')) return 'Hexagonale'
  if (shape.includes('oeil') || shape.includes('papillon')) return 'Œil-de-chat'
  return 'Carrée'
}

export function buildInitialTeamProducts(): TeamProduct[] {
  const mapped = ALL_FRAMES.map((frame, idx): TeamProduct => {
    const ov = CUSTOM_STOCK_OVERRIDES[frame.id]
    const dims =
      ov?.dimensions ??
      (FULL_SHEET_360_IDS.has(frame.id)
        ? (() => {
            const m = getFrameMeasurements360(frame)
            return `${m.lensWidthMm} □ ${m.bridgeMm} – ${m.templeMm}`
          })()
        : undefined)
    const stock = ov?.stock ?? (frame.inStock ? 4 + ((idx * 3) % 6) : 0)
    return {
      id: frame.id,
      name: frame.name,
      dimensions: dims,
      type: frame.type,
      shape: mapOpticalShape(frame.optical.shape),
      audience: frame.category,
      price: ov?.price ?? frame.priceNumeric,
      stock,
      inStock: ov?.inStock ?? stock > 0,
      image: frame.image,
    }
  })

  return mapped.sort((a, b) => {
    const ai = FEATURED_STOCK_ORDER.indexOf(a.id)
    const bi = FEATURED_STOCK_ORDER.indexOf(b.id)
    if (ai !== -1 && bi !== -1) return ai - bi
    if (ai !== -1) return -1
    if (bi !== -1) return 1
    return 0
  })
}

export const INITIAL_TEAM_CALLBACKS: TeamCallback[] = []

export const INITIAL_TEAM_NOTIFICATIONS: TeamNotification[] = []

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

export function formatShortAmount(amount: number): string {
  if (amount <= 0) return '—'
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export function getOrderTabForStatus(status: TeamOrderStatus): TeamOrderTab {
  if (status === 'nouvelle') return 'nouvelles'
  if (status === 'en-preparation') return 'en-preparation'
  if (status === 'prete' || status === 'en-livraison') return 'pretes'
  return 'terminees'
}
