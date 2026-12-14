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
  id: string // e.g. 'FO-1024'
  clientName: string
  clientGender: 'M' | 'F'
  phone: string
  address: string
  cityShort: string
  dateShort: string // e.g. '28/11/2026'
  createdAtLabel: string // e.g. "aujourd’hui à 17 h 52"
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

export const INITIAL_TEAM_ORDERS: TeamOrder[] = [
  {
    id: 'FO-1024',
    clientName: 'Lamine Ndiaye',
    clientGender: 'M',
    phone: '78 000 00 01',
    address: 'Pikine, Dakar',
    cityShort: 'Pikine',
    dateShort: '28/11/2026',
    createdAtLabel: 'aujourd’hui à 17 h 52',
    modelName: 'Puma carrée noire',
    modelSubtitle: '+ verres correcteurs',
    modelImage: '/assets/monture-puma-carree-noire.png',
    hasPrescription: true,
    prescriptionStatus: 'Vérifiée',
    prescriptionVerifiedBy: 'Mangoné Bitéye',
    reception: 'Livraison',
    status: 'nouvelle',
    paymentBadge: 'Wave · avance payée',
    paymentMethodLabel: 'Wave',
    total: 37000,
    paidAmount: 27000,
    remainingAmount: 10000,
    paidBreakdownLabel: 'Payé par Wave (avance 25 000 + livraison)',
    remainingLabel: 'Reste à payer à la livraison',
    items: [
      {
        label: 'Puma carrée noire + verres correcteurs',
        subtitle: 'Sur commande · prête sous 48 h',
        amount: 35000,
      },
      {
        label: 'Livraison · Pikine, Dakar',
        amount: 2000,
      },
    ],
    noteFooter: 'Verres de vue à monter · lunettes prêtes sous 48 h',
    isToday: true,
  },
  {
    id: 'FO-1021',
    clientName: 'Ibrahima Fall',
    clientGender: 'M',
    phone: '78 000 00 07',
    address: 'Pikine, Thiaroye',
    cityShort: 'Pikine, Thiaroye',
    dateShort: '28/11/2026',
    createdAtLabel: 'aujourd’hui à 11 h 05',
    modelName: 'Boss ronde écaille',
    modelSubtitle: '+ verres correcteurs',
    modelImage: '/assets/monture-boss-ronde-ecaille.png',
    hasPrescription: true,
    prescriptionStatus: 'À vérifier',
    reception: 'Livraison',
    status: 'en-preparation',
    paymentBadge: 'Devis à envoyer',
    paymentMethodLabel: 'En attente de devis',
    total: 0,
    paidAmount: 0,
    remainingAmount: 0,
    items: [
      {
        label: 'Boss ronde écaille',
        subtitle: 'En attente de validation de l’ordonnance',
        amount: 15000,
      },
    ],
    noteFooter: 'Vérifiez l’ordonnance avant d’envoyer le devis à Ibrahima.',
    isToday: true,
  },
  {
    id: 'FO-1022',
    clientName: 'Sita Mbengue',
    clientGender: 'F',
    phone: '77 000 00 00',
    address: 'Dakar, Liberté 5',
    cityShort: 'Dakar, Liberté 5',
    dateShort: '28/11/2026',
    createdAtLabel: 'aujourd’hui à 10 h 05',
    modelName: 'Cartier soleil ronde',
    modelImage: '/assets/monture-cartier-soleil-ronde.png',
    hasPrescription: false,
    prescriptionStatus: 'Sans ordonnance',
    reception: 'Livraison',
    status: 'en-livraison',
    paymentBadge: 'Wave · payé',
    paymentMethodLabel: 'Wave · Payé intégralement',
    total: 17000,
    paidAmount: 17000,
    remainingAmount: 0,
    paidBreakdownLabel: 'Payé intégralement par Wave',
    items: [
      {
        label: 'Cartier soleil ronde',
        subtitle: 'En stock · livrée directement',
        amount: 15000,
      },
      {
        label: 'Livraison · Dakar, Liberté 5',
        amount: 2000,
      },
    ],
    noteFooter: 'Livreur en route vers Liberté 5 (arrivée prévue sous 45 min).',
    isToday: true,
  },
  {
    id: 'FO-1023',
    clientName: 'Moustapha Diop',
    clientGender: 'M',
    phone: '77 000 00 02',
    address: 'Retrait en boutique · Pikine',
    cityShort: 'Retrait boutique',
    dateShort: '27/11/2026',
    createdAtLabel: 'hier à 16 h 20',
    modelName: 'Boss ronde grise',
    modelSubtitle: '+ verres correcteurs',
    modelImage: '/assets/monture-boss-ronde-grise.png',
    hasPrescription: true,
    prescriptionStatus: 'Vérifiée',
    prescriptionVerifiedBy: 'Mangoné Bitéye',
    reception: 'Retrait boutique',
    status: 'prete',
    paymentBadge: 'En boutique',
    paymentMethodLabel: 'Paiement en boutique',
    total: 40000,
    paidAmount: 0,
    remainingAmount: 40000,
    remainingLabel: 'À encaisser au retrait en boutique',
    items: [
      {
        label: 'Boss ronde grise + verres correcteurs',
        subtitle: 'Montées et contrôlées · prêtes au comptoir',
        amount: 40000,
      },
    ],
    noteFooter: 'Lunettes prêtes au comptoir de Pikine, en face Saf Bar.',
    isToday: true,
  },
  {
    id: 'FO-1019',
    clientName: 'Aïda Faye',
    clientGender: 'F',
    phone: '77 000 00 08',
    address: 'Rufisque, Dakar',
    cityShort: 'Rufisque',
    dateShort: '27/11/2026',
    createdAtLabel: 'hier à 14 h 15',
    modelName: 'Œil-de-chat strass',
    modelSubtitle: '+ verres correcteurs',
    modelImage: '/assets/monture-oeil-de-chat-strass.png',
    hasPrescription: true,
    prescriptionStatus: 'Vérifiée',
    prescriptionVerifiedBy: 'Mangoné Bitéye',
    reception: 'Livraison',
    status: 'livree',
    paymentBadge: 'Wave · payé',
    paymentMethodLabel: 'Wave · Payé intégralement',
    total: 42000,
    paidAmount: 42000,
    remainingAmount: 0,
    paidBreakdownLabel: 'Payé intégralement par Wave',
    items: [
      {
        label: 'Œil-de-chat strass + verres correcteurs',
        subtitle: 'Livrées et validées par la cliente',
        amount: 40000,
      },
      {
        label: 'Livraison Rufisque',
        amount: 2000,
      },
    ],
    noteFooter: 'Commande livrée et réglée intégralement par Wave.',
    isToday: true,
  },
]

export const INITIAL_TEAM_PRESCRIPTIONS: TeamPrescription[] = [
  {
    id: 'rx-1024',
    orderId: 'FO-1024',
    clientName: 'Lamine Ndiaye',
    phone: '78 000 00 01',
    receivedLabel: 'Commande FO-1024 · Aujourd’hui, 17 h 40',
    frameName: 'Puma carrée noire',
    framePrice: 10000,
    status: 'Vérifiée',
    photoUrl: '/assets/ordonnance-exemple.png',
    odSphere: '−2,25',
    odCylinder: '—',
    odAxis: '—',
    ogSphere: '−1,75',
    ogCylinder: '—',
    ogAxis: '—',
    pupillaryDistance: '64 mm',
    recommendedLens: 'Correcteurs photogray',
    recommendedLensNote: 'correcteurs photogray + antireflet (cochés sur l’ordonnance)',
    clinicLabel: 'Ordonnance du 24/04/2025 · Clinique Yakaar, Tivaouane',
    defaultLensPrice: 25000,
  },
  {
    id: 'rx-1021',
    orderId: 'FO-1021',
    clientName: 'Ibrahima Fall',
    phone: '78 000 00 07',
    receivedLabel: 'Commande FO-1021 · Aujourd’hui, 11 h 05',
    frameName: 'Boss ronde écaille',
    framePrice: 15000,
    status: 'À vérifier',
    photoUrl: '/assets/ordonnance-exemple.png',
    odSphere: '−1,50',
    odCylinder: '−0,50',
    odAxis: '90°',
    ogSphere: '−1,25',
    ogCylinder: '−0,25',
    ogAxis: '85°',
    pupillaryDistance: '63 mm',
    recommendedLens: 'Correcteurs blue cut',
    recommendedLensNote: 'correcteurs blue cut anti-lumière bleue (travail sur écran)',
    clinicLabel: 'Ordonnance du 19/11/2026 · Centre Ophtalmologique de Pikine',
    defaultLensPrice: 25000,
  },
  {
    id: 'rx-1023',
    orderId: 'FO-1023',
    clientName: 'Moustapha Diop',
    phone: '77 000 00 02',
    receivedLabel: 'Commande FO-1023 · Hier, 16 h 20',
    frameName: 'Boss ronde grise',
    framePrice: 15000,
    status: 'Vérifiée',
    photoUrl: '/assets/ordonnance-exemple.png',
    odSphere: '+1,25',
    odCylinder: '—',
    odAxis: '—',
    ogSphere: '+1,00',
    ogCylinder: '—',
    ogAxis: '—',
    pupillaryDistance: '65 mm',
    recommendedLens: 'Correcteurs antireflet',
    recommendedLensNote: 'correcteurs antireflet confort de lecture',
    clinicLabel: 'Ordonnance du 10/11/2026 · Hôpital Principal de Dakar',
    defaultLensPrice: 25000,
  },
]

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

  // Sort so the exact 6 featured Figma rows appear first
  return mapped.sort((a, b) => {
    const ai = FEATURED_STOCK_ORDER.indexOf(a.id)
    const bi = FEATURED_STOCK_ORDER.indexOf(b.id)
    if (ai !== -1 && bi !== -1) return ai - bi
    if (ai !== -1) return -1
    if (bi !== -1) return 1
    return 0
  })
}

export const INITIAL_TEAM_CALLBACKS: TeamCallback[] = [
  {
    id: 'cb-lamine',
    clientName: 'Lamine Ndiaye',
    phone: '78 000 00 01',
    requestedAtLabel: 'Aujourd’hui, 10 h 12',
    moment: 'Matin',
    question: 'Quel verre pour lire mes dossiers au cabinet ?',
    status: 'À rappeler',
    note: 'Conseillé : verres correcteurs photogray avec antireflet, comme sur son ordonnance. Il a choisi la Puma carrée noire.',
  },
  {
    id: 'cb-ousmane',
    clientName: 'Ousmane Sow',
    phone: '76 000 00 05',
    requestedAtLabel: 'Aujourd’hui, 12 h 30',
    moment: 'Après-midi',
    question: 'Je n’ai pas d’ordonnance, comment faire ?',
    status: 'À rappeler',
    note: 'Expliqué : examen de vue chez l’ophtalmologue, puis envoyer la photo de l’ordonnance sur le site.',
  },
  {
    id: 'cb-mariama',
    clientName: 'Mariama Diallo',
    phone: '77 000 00 06',
    requestedAtLabel: 'Aujourd’hui, 15 h 05',
    moment: 'Soir',
    question: 'Le modèle papillon existe-t-il en marron ?',
    status: 'À rappeler',
    note: 'Oui, Ferragamo papillon écaille en stock. Photo envoyée par WhatsApp.',
  },
  {
    id: 'cb-cheikh',
    clientName: 'Cheikh Ndiaye',
    phone: '77 000 00 09',
    requestedAtLabel: 'Hier, 18 h 40',
    moment: 'Matin',
    question: 'Délai pour des lunettes de vue ?',
    status: 'Rappelé',
    note: 'Délai lunettes de vue : 48 h après l’avance. Il passe lundi avec son ordonnance pour faire le devis.',
    recalledBy: 'Mangoné Bitéye',
    recalledAtLabel: 'Hier à 18 h 52',
  },
  {
    id: 'cb-ndeye',
    clientName: 'Ndèye Astou Fall',
    phone: '77 000 00 10',
    requestedAtLabel: 'Hier, 16 h 15',
    moment: 'Après-midi',
    question: 'Peut-on payer l’avance par Orange Money ?',
    status: 'Rappelé',
    note: 'Confirmé : Wave et Orange Money acceptés pour l’avance, solde possible à la livraison.',
    recalledBy: 'Mangoné Bitéye',
    recalledAtLabel: 'Hier à 16 h 28',
  },
  {
    id: 'cb-abdou',
    clientName: 'Abdou Karim Sy',
    phone: '76 000 00 11',
    requestedAtLabel: '26/11, 11 h 20',
    moment: 'Matin',
    question: 'La boutique de Pikine est-elle ouverte le samedi ?',
    status: 'Rappelé',
    note: 'Oui, ouvert du lundi au samedi de 9 h à 19 h, en face Saf Bar.',
    recalledBy: 'Mangoné Bitéye',
    recalledAtLabel: '26/11 à 11 h 35',
  },
]

export const INITIAL_TEAM_NOTIFICATIONS: TeamNotification[] = [
  {
    id: 'notif-1024',
    title: 'Avance payée · FO-1024',
    body: 'Lamine Ndiaye a réglé 27 000 FCFA par Wave.',
    timeLabel: 'Il y a 5 min',
    unread: true,
    kind: 'payment',
    targetSection: 'commandes',
    targetId: 'FO-1024',
  },
  {
    id: 'notif-1021',
    title: 'Nouvelle ordonnance · FO-1021',
    body: 'Ibrahima Fall · À vérifier pour préparer le devis.',
    timeLabel: '11 h 05',
    unread: true,
    kind: 'prescription',
    targetSection: 'ordonnances',
    targetId: 'rx-1021',
  },
  {
    id: 'notif-rappels',
    title: '3 clients à rappeler',
    body: 'Dont Lamine Ndiaye : « Quel verre pour lire… »',
    timeLabel: 'Aujourd’hui',
    unread: false,
    kind: 'callback',
    targetSection: 'rappels',
  },
]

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
