export type LensType = 'Vue' | 'Soleil' | 'Photogray'

export type FrameShape =
  | 'papillon'
  | 'carree'
  | 'hexagonale'
  | 'ronde'
  | 'oeil-de-chat'
  | 'rectangulaire'
  | 'soleil-ronde'
  | 'soleil-carree'

export interface OpticalSpec {
  frameWidthMm: number
  sizeLabel: 'S - Fin' | 'M - Standard' | 'L - Large'
  shape: FrameShape
  rimColor: string
  rimColorAlt?: string
  bridgeColor: string
  templeAccentColor: string
  rimThickness: number
  lensTint: string
  lensGradientBottom?: string
  hasStrass?: boolean
  isTortoiseshell?: boolean
}

export interface FrameProduct {
  id: string
  name: string
  brand: string
  category: 'Femme' | 'Homme'
  type: LensType
  compatibleTypes: LensType[]
  price: string
  priceNumeric: number
  inStock: boolean
  image: string
  imageCustomCrop?: boolean
  imageContain?: boolean
  description: string
  /** Exact 3 model-specific color variants */
  colors: [string, string, string]
  optical: OpticalSpec
}

export interface ServiceItem {
  id: 'opticien' | 'livraison' | 'essai'
  title: string
  subtitle: string
  icon: string
  iconAlt: string
  action: 'boutique' | 'essai'
}

export const WHATSAPP_URL = 'https://wa.me/221772435822'

export const BRANDS = [
  'Boss',
  'Prada',
  'Cartier',
  'Dior',
  'Gucci',
  'Ferragamo',
  'Louis Vuitton',
  'Puma',
  'Moscot',
] as const

export const WOMEN_BRANDS = new Set([
  'Prada',
  'Cartier',
  'Dior',
  'Gucci',
  'Ferragamo',
  'Moscot',
])

export const MEN_BRANDS = new Set(['Boss', 'Louis Vuitton', 'Puma'])

export const FEATURED_FRAMES: FrameProduct[] = [
  {
    id: 'boss-ronde-ecaille',
    name: 'Boss ronde écaille',
    brand: 'Boss',
    category: 'Homme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: true,
    image: '/assets/monture-boss-ronde-ecaille.webp',
    description:
      'Monture ronde en acétate écaille légère et équilibrée, compatible verres de vue et photogray.',
    colors: ['Noir Mat', 'Écaille Miel', 'Bleu Marine'],
    optical: {
      frameWidthMm: 137,
      sizeLabel: 'M - Standard',
      shape: 'ronde',
      rimColor: '#4e2a14',
      rimColorAlt: '#b86b28',
      bridgeColor: '#5c3217',
      templeAccentColor: '#c5a059',
      rimThickness: 2.3,
      lensTint: 'rgba(225, 240, 255, 0.08)',
      isTortoiseshell: true,
    },
  },
  {
    id: 'ferragamo-papillon',
    name: 'Ferragamo papillon',
    brand: 'Ferragamo',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '25 000 FCFA',
    priceNumeric: 25000,
    inStock: true,
    image: '/assets/monture-ferragamo-papillon.webp',
    description:
      'Silhouette papillon élégante avec finitions dorées sur les branches, pensée pour sublimer le regard.',
    colors: ['Noir', 'Écaille Marron', 'Ivoire / Crème'],
    optical: {
      frameWidthMm: 143,
      sizeLabel: 'L - Large',
      shape: 'papillon',
      rimColor: '#141519',
      bridgeColor: '#141519',
      templeAccentColor: '#d4af64',
      rimThickness: 2.6,
      lensTint: 'rgba(225, 240, 255, 0.09)',
    },
  },
  {
    id: 'cartier-soleil-ronde',
    name: 'Cartier soleil ronde',
    brand: 'Cartier',
    category: 'Femme',
    type: 'Soleil',
    compatibleTypes: ['Soleil'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: true,
    image: '/assets/monture-cartier-soleil-ronde.webp',
    imageCustomCrop: true,
    description:
      'Solaires rondes au pont métallique raffiné, protection UV optimale pour le soleil de Dakar.',
    colors: ['Noir & Or', 'Écaille Foncé', 'Argent Métal'],
    optical: {
      frameWidthMm: 136,
      sizeLabel: 'M - Standard',
      shape: 'soleil-ronde',
      rimColor: '#252a34',
      bridgeColor: '#c4c9d2',
      templeAccentColor: '#d4af64',
      rimThickness: 1.5,
      lensTint: 'rgba(24, 38, 60, 0.72)',
      lensGradientBottom: 'rgba(58, 76, 102, 0.48)',
    },
  },
  {
    id: 'puma-carree-noire',
    name: 'Puma carrée noire',
    brand: 'Puma',
    category: 'Homme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '10 000 FCFA',
    priceNumeric: 10000,
    inStock: true,
    image: '/assets/monture-puma-carree-noire.webp',
    description:
      'Monture carrée noire sobre et robuste, idéale pour un port quotidien confortable.',
    colors: ['Noir & Vert', 'Gris Anthracite', 'Bleu Sport'],
    optical: {
      frameWidthMm: 138,
      sizeLabel: 'M - Standard',
      shape: 'rectangulaire',
      rimColor: '#17191d',
      bridgeColor: '#17191d',
      templeAccentColor: '#9ca3af',
      rimThickness: 2.0,
      lensTint: 'rgba(225, 240, 255, 0.08)',
    },
  },
  {
    id: 'prada-papillon',
    name: 'Prada papillon',
    brand: 'Prada',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '25 000 FCFA',
    priceNumeric: 25000,
    inStock: true,
    image: '/assets/monture-prada-papillon.webp',
    description:
      'Ligne papillon contemporaine signée Prada, disponible immédiatement à la boutique de Pikine.',
    colors: ['Noir', 'Écaille Tortoise', 'Gris Fumé'],
    optical: {
      frameWidthMm: 144,
      sizeLabel: 'L - Large',
      shape: 'papillon',
      rimColor: '#121317',
      bridgeColor: '#121317',
      templeAccentColor: '#e2c585',
      rimThickness: 2.7,
      lensTint: 'rgba(225, 240, 255, 0.09)',
    },
  },
]

export const WOMEN_CATALOG_FRAMES: FrameProduct[] = [
  FEATURED_FRAMES[1], // Ferragamo papillon - 25 000 FCFA - En stock (143mm L)
  FEATURED_FRAMES[4], // Prada papillon - 25 000 FCFA - En stock (144mm L)
  {
    id: 'cartier-carree',
    name: 'Cartier carrée',
    brand: 'Cartier',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: false,
    image: '/assets/monture-cartier-carree.webp',
    description:
      'Monture carrée noire rehaussée de branches dorées délicates, disponible sur commande auprès de notre opticien.',
    colors: ['Noir & Or', 'Écaille Foncé', 'Argent Métal'],
    optical: {
      frameWidthMm: 136,
      sizeLabel: 'M - Standard',
      shape: 'carree',
      rimColor: '#14151a',
      bridgeColor: '#14151a',
      templeAccentColor: '#d4af64',
      rimThickness: 2.4,
      lensTint: 'rgba(225, 240, 255, 0.09)',
    },
  },
  {
    id: 'dior-hexagonale',
    name: 'Dior hexagonale',
    brand: 'Dior',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: true,
    image: '/assets/monture-dior-hexagonale.webp',
    description:
      'Forme géométrique hexagonale lumineuse aux détails dorés, compatible verres correcteurs et photogray.',
    colors: ['Noir Onyx', 'Écaille Blonde', 'Rose Cristal'],
    optical: {
      frameWidthMm: 135,
      sizeLabel: 'M - Standard',
      shape: 'hexagonale',
      rimColor: '#17191e',
      bridgeColor: '#c9a65b',
      templeAccentColor: '#d4af64',
      rimThickness: 2.1,
      lensTint: 'rgba(225, 240, 255, 0.08)',
    },
  },
  {
    id: 'gucci-carree',
    name: 'Gucci carrée',
    brand: 'Gucci',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: true,
    image: '/assets/monture-gucci-carree.webp',
    description:
      'Monture carrée iconique au style affirmé, livrée avec son étui et prête au montage de vos verres.',
    colors: ['Noir Brillant', 'Écaille Havane', 'Bordeaux'],
    optical: {
      frameWidthMm: 142,
      sizeLabel: 'L - Large',
      shape: 'carree',
      rimColor: '#15171c',
      bridgeColor: '#15171c',
      templeAccentColor: '#d4af64',
      rimThickness: 2.5,
      lensTint: 'rgba(225, 240, 255, 0.08)',
    },
  },
  {
    id: 'oeil-de-chat-strass',
    name: 'Œil-de-chat strass',
    brand: 'Fila Optique',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: true,
    image: '/assets/monture-oeil-de-chat-strass.webp',
    description:
      'Ligne œil-de-chat féminine soulignée d’une touche lumineuse sur les tempes, légère et agréable à porter.',
    colors: ['Noir', 'Écaille Brun', 'Prune / Violet'],
    optical: {
      frameWidthMm: 135,
      sizeLabel: 'M - Standard',
      shape: 'oeil-de-chat',
      rimColor: '#18191f',
      bridgeColor: '#18191f',
      templeAccentColor: '#e5e7eb',
      rimThickness: 2.1,
      lensTint: 'rgba(225, 240, 255, 0.08)',
      hasStrass: true,
    },
  },
  {
    id: 'oeil-de-chat-dore',
    name: 'Œil-de-chat doré',
    brand: 'Fila Optique',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: false,
    image: '/assets/monture-oeil-de-chat-dore.webp',
    description:
      'Monture œil-de-chat noire aux finitions or champagne, disponible rapidement sur commande à Pikine.',
    colors: ['Noir', 'Écaille Brun', 'Prune / Violet'],
    optical: {
      frameWidthMm: 136,
      sizeLabel: 'M - Standard',
      shape: 'oeil-de-chat',
      rimColor: '#18191e',
      bridgeColor: '#18191e',
      templeAccentColor: '#d4af64',
      rimThickness: 2.2,
      lensTint: 'rgba(225, 240, 255, 0.08)',
    },
  },
  {
    id: 'oeil-de-chat-noir',
    name: 'Œil-de-chat noir',
    brand: 'Fila Optique',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue'],
    price: '10 000 FCFA',
    priceNumeric: 10000,
    inStock: true,
    image: '/assets/monture-oeil-de-chat-noir.webp',
    imageContain: true,
    description:
      'Classique œil-de-chat noir épuré, idéal au quotidien avec un excellent rapport qualité-prix.',
    colors: ['Noir', 'Écaille Brun', 'Prune / Violet'],
    optical: {
      frameWidthMm: 129,
      sizeLabel: 'S - Fin',
      shape: 'oeil-de-chat',
      rimColor: '#1b1d24',
      bridgeColor: '#1b1d24',
      templeAccentColor: '#8e96a6',
      rimThickness: 1.9,
      lensTint: 'rgba(225, 240, 255, 0.08)',
    },
  },
  FEATURED_FRAMES[2], // Cartier soleil ronde - 15 000 FCFA - En stock (136mm M)
  {
    id: 'moscot-soleil',
    name: 'Moscot soleil',
    brand: 'Moscot',
    category: 'Femme',
    type: 'Soleil',
    compatibleTypes: ['Soleil'],
    price: '10 000 FCFA',
    priceNumeric: 10000,
    inStock: true,
    image: '/assets/monture-moscot-soleil.webp',
    description:
      'Solaires d’inspiration vintage signées Moscot, confortables et protectrices pour les journées ensoleillées.',
    colors: ['Noir Classique', 'Écaille Vintage', 'Cristal / Transparent'],
    optical: {
      frameWidthMm: 137,
      sizeLabel: 'M - Standard',
      shape: 'soleil-carree',
      rimColor: '#181a18',
      bridgeColor: '#181a18',
      templeAccentColor: '#c5a059',
      rimThickness: 2.6,
      lensTint: 'rgba(26, 40, 30, 0.78)',
      lensGradientBottom: 'rgba(42, 62, 46, 0.56)',
    },
  },
  {
    id: 'hexagonale-bordeaux',
    name: 'Hexagonale bordeaux',
    brand: 'Fila Optique',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: true,
    image: '/assets/monture-hexagonale-bordeaux.webp',
    description:
      'Monture hexagonale teinte bordeaux chaleureuse, parfaite pour apporter une note d’originalité élégante.',
    colors: ['Noir Onyx', 'Écaille Blonde', 'Rose Cristal'],
    optical: {
      frameWidthMm: 135,
      sizeLabel: 'M - Standard',
      shape: 'hexagonale',
      rimColor: '#69212c',
      rimColorAlt: '#8c3140',
      bridgeColor: '#69212c',
      templeAccentColor: '#d4af64',
      rimThickness: 2.3,
      lensTint: 'rgba(235, 225, 240, 0.08)',
    },
  },
  {
    id: 'monture-fine-metal',
    name: 'Monture fine métal',
    brand: 'Fila Optique',
    category: 'Femme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: false,
    image: '/assets/monture-fine-metal.webp',
    description:
      'Structure aérienne en métal fin doré, discrète sur le visage et disponible sur commande.',
    colors: ['Argent Métal', 'Écaille Foncé', 'Doré Métal'],
    optical: {
      frameWidthMm: 127,
      sizeLabel: 'S - Fin',
      shape: 'ronde',
      rimColor: '#b9934c',
      bridgeColor: '#c5a059',
      templeAccentColor: '#d4af64',
      rimThickness: 1.15,
      lensTint: 'rgba(220, 236, 255, 0.1)',
    },
  },
]

export const MEN_CATALOG_FRAMES: FrameProduct[] = [
  FEATURED_FRAMES[0], // Boss ronde écaille - 15 000 FCFA - En stock (137mm M)
  {
    id: 'boss-ronde-noire',
    name: 'Boss ronde noire',
    brand: 'Boss',
    category: 'Homme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: true,
    image: '/assets/collection-homme.png',
    description:
      'Monture ronde noire au fini mat élégant, confortable toute la journée et compatible verres de vue ou photogray.',
    colors: ['Noir Mat', 'Écaille Miel', 'Bleu Marine'],
    optical: {
      frameWidthMm: 138,
      sizeLabel: 'M - Standard',
      shape: 'ronde',
      rimColor: '#191c22',
      bridgeColor: '#191c22',
      templeAccentColor: '#9ca3af',
      rimThickness: 2.4,
      lensTint: 'rgba(225, 240, 255, 0.08)',
    },
  },
  {
    id: 'boss-ronde-grise',
    name: 'Boss ronde grise',
    brand: 'Boss',
    category: 'Homme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '10 000 FCFA',
    priceNumeric: 10000,
    inStock: false,
    image: '/assets/monture-boss-ronde-grise.webp',
    description:
      'Acétate gris translucide moderne signé Boss, disponible rapidement sur commande à la boutique de Pikine.',
    colors: ['Noir Mat', 'Écaille Miel', 'Bleu Marine'],
    optical: {
      frameWidthMm: 130,
      sizeLabel: 'S - Fin',
      shape: 'ronde',
      rimColor: '#6d6970',
      bridgeColor: '#6d6970',
      templeAccentColor: '#c5a059',
      rimThickness: 2.3,
      lensTint: 'rgba(225, 240, 255, 0.08)',
    },
  },
  FEATURED_FRAMES[3], // Puma carrée noire - 10 000 FCFA - En stock (138mm M)
  {
    id: 'carree-ecaille',
    name: 'Carrée écaille',
    brand: 'Fila Optique',
    category: 'Homme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '15 000 FCFA',
    priceNumeric: 15000,
    inStock: false,
    image: '/assets/monture-carree-ecaille.webp',
    description:
      'Ligne carrée en écaille foncée intemporelle, disponible sur commande et adaptable à votre ordonnance.',
    colors: ['Écaille Foncé', 'Noir Mat', 'Bleu Marine'],
    optical: {
      frameWidthMm: 143,
      sizeLabel: 'L - Large',
      shape: 'carree',
      rimColor: '#3d2415',
      rimColorAlt: '#8f5222',
      bridgeColor: '#3d2415',
      templeAccentColor: '#c5a059',
      rimThickness: 2.4,
      lensTint: 'rgba(225, 240, 255, 0.08)',
      isTortoiseshell: true,
    },
  },
  {
    id: 'louis-vuitton-soleil',
    name: 'Louis Vuitton soleil',
    brand: 'Louis Vuitton',
    category: 'Homme',
    type: 'Soleil',
    compatibleTypes: ['Soleil'],
    price: '13 000 FCFA',
    priceNumeric: 13000,
    inStock: true,
    image: '/assets/monture-lv-soleil.webp',
    description:
      'Solaires structurées noires au style affirmé, verres teintés protecteurs pour la lumière intense.',
    colors: ['Noir & Ruthenium', 'Écaille Ambre', 'Doré Métal'],
    optical: {
      frameWidthMm: 145,
      sizeLabel: 'L - Large',
      shape: 'soleil-carree',
      rimColor: '#111216',
      bridgeColor: '#111216',
      templeAccentColor: '#d4af64',
      rimThickness: 2.9,
      lensTint: 'rgba(15, 18, 24, 0.84)',
      lensGradientBottom: 'rgba(35, 42, 52, 0.62)',
    },
  },
  {
    id: 'louis-vuitton-vert',
    name: 'Louis Vuitton vert',
    brand: 'Louis Vuitton',
    category: 'Homme',
    type: 'Soleil',
    compatibleTypes: ['Soleil'],
    price: '13 000 FCFA',
    priceNumeric: 13000,
    inStock: true,
    image: '/assets/monture-lv-vert.webp',
    description:
      'Solaires homme au profil vert foncé contemporain, disponibles immédiatement en boutique ou livraison partout au Sénégal.',
    colors: ['Noir & Ruthenium', 'Écaille Ambre', 'Doré Métal'],
    optical: {
      frameWidthMm: 145,
      sizeLabel: 'L - Large',
      shape: 'soleil-carree',
      rimColor: '#1b2b25',
      bridgeColor: '#1b2b25',
      templeAccentColor: '#b9bec7',
      rimThickness: 2.6,
      lensTint: 'rgba(20, 36, 32, 0.8)',
      lensGradientBottom: 'rgba(44, 68, 60, 0.56)',
    },
  },
  {
    id: 'soleil-ronde-vintage',
    name: 'Soleil ronde vintage',
    brand: 'Fila Optique',
    category: 'Homme',
    type: 'Soleil',
    compatibleTypes: ['Soleil'],
    price: '13 000 FCFA',
    priceNumeric: 13000,
    inStock: true,
    image: '/assets/monture-soleil-ronde-vintage.webp',
    description:
      'Solaires rondes rétro au pont métal fin, légères et équilibrées pour un look chic décontracté.',
    colors: ['Écaille Vintage', 'Noir Classique', 'Gris Fumé'],
    optical: {
      frameWidthMm: 128,
      sizeLabel: 'S - Fin',
      shape: 'soleil-ronde',
      rimColor: '#29221d',
      bridgeColor: '#c5a059',
      templeAccentColor: '#c5a059',
      rimThickness: 1.5,
      lensTint: 'rgba(28, 25, 22, 0.78)',
      lensGradientBottom: 'rgba(60, 52, 42, 0.54)',
    },
  },
  {
    id: 'photogray-carre',
    name: 'Photogray carré',
    brand: 'Fila Optique',
    category: 'Homme',
    type: 'Photogray',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '13 000 FCFA',
    priceNumeric: 13000,
    inStock: true,
    image: '/assets/monture-photogray-carre.webp',
    description:
      'Monture carrée équipée de verres photogray qui s’adaptent automatiquement à la luminosité extérieure.',
    colors: ['Noir Mat', 'Gris Anthracite', 'Bleu Sport'],
    optical: {
      frameWidthMm: 143,
      sizeLabel: 'L - Large',
      shape: 'carree',
      rimColor: '#15171c',
      bridgeColor: '#15171c',
      templeAccentColor: '#9ca3af',
      rimThickness: 2.7,
      lensTint: 'rgba(54, 72, 118, 0.34)',
      lensGradientBottom: 'rgba(90, 112, 158, 0.18)',
    },
  },
  {
    id: 'rectangle-bleu-nuit',
    name: 'Rectangle bleu nuit',
    brand: 'Fila Optique',
    category: 'Homme',
    type: 'Vue',
    compatibleTypes: ['Vue', 'Photogray'],
    price: '13 000 FCFA',
    priceNumeric: 13000,
    inStock: true,
    image: '/assets/monture-rectangle-bleu-nuit.webp',
    description:
      'Monture rectangulaire bleu nuit discrète et soignée, parfaite pour un usage professionnel quotidien.',
    colors: ['Bleu Marine', 'Noir Mat', 'Gris Anthracite'],
    optical: {
      frameWidthMm: 130,
      sizeLabel: 'S - Fin',
      shape: 'rectangulaire',
      rimColor: '#1b2a4a',
      bridgeColor: '#1b2a4a',
      templeAccentColor: '#7b8ca8',
      rimThickness: 1.9,
      lensTint: 'rgba(210, 232, 255, 0.12)',
    },
  },
]

export const ALL_FRAMES: FrameProduct[] = [
  ...WOMEN_CATALOG_FRAMES,
  ...MEN_CATALOG_FRAMES,
]

export function findFrameById(id: string): FrameProduct | undefined {
  return ALL_FRAMES.find((frame) => frame.id === id)
}

const FRAME_STOCK_COUNTS: Record<string, number> = {
  'boss-ronde-ecaille': 6,
  'puma-carree-noire': 9,
  'louis-vuitton-soleil': 2,
  'photogray-carre': 5,
  'monture-fine-metal': 0,
  'hexagonale-bordeaux': 4,
  'cartier-carree': 7,
  'cartier-soleil-ronde': 3,
  'ferragamo-papillon': 2,
  'prada-papillon': 3,
  'dior-hexagonale': 4,
  'gucci-carree': 5,
  'oeil-de-chat-strass': 3,
  'oeil-de-chat-dore': 6,
  'oeil-de-chat-noir': 8,
  'moscot-soleil': 4,
  'boss-ronde-noire': 7,
  'boss-ronde-grise': 3,
  'carree-ecaille': 6,
  'louis-vuitton-vert': 2,
  'soleil-ronde-vintage': 4,
  'rectangle-bleu-nuit': 8,
}

export function getFrameStockCount(frame: FrameProduct): number {
  if (!frame.inStock) return 0
  return FRAME_STOCK_COUNTS[frame.id] ?? 5
}

export const SERVICES: ServiceItem[] = [
  {
    id: 'opticien',
    title: 'Opticien sur place',
    subtitle: 'Conseil à la boutique de Pikine',
    icon: '/assets/icon-shield.svg',
    iconAlt: 'Bouclier de garantie opticien',
    action: 'boutique',
  },
  {
    id: 'livraison',
    title: 'Livraison - 2 000 FCFA',
    subtitle: 'Le délai dépend de la commande',
    icon: '/assets/icon-truck.svg',
    iconAlt: 'Camion de livraison rapide',
    action: 'boutique',
  },
  {
    id: 'essai',
    title: 'Essai avec votre photo',
    subtitle: 'Trouvez la monture qui vous va',
    icon: '/assets/icon-camera.svg',
    iconAlt: 'Appareil photo pour essayage virtuel',
    action: 'essai',
  },
]

export const COLLECTIONS = [
  {
    id: 'femme' as const,
    title: 'Femme',
    image: '/assets/monture-prada-papillon.webp',
    imageAlt: 'Collection de lunettes Femme Fila Optique',
    buttonLabel: 'Voir les modèles',
  },
  {
    id: 'homme' as const,
    title: 'Homme',
    image: '/assets/collection-homme.png',
    imageAlt: 'Collection de lunettes Homme Fila Optique',
    buttonLabel: 'Voir les modèles',
  },
]
