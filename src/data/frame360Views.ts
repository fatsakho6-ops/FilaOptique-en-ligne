import type { FrameProduct } from './accueilData'
import { getCustomFrameAssets } from '../utils/customFrameAssets'

export interface Frame360Angle {
  id: 'face' | 'trois-quarts' | 'cote' | 'arriere' | 'dessus'
  label: string
  src: string
  objectFit: 'contain' | 'cover'
}

export type FrameColorId = string

export function getTryOnColorFrontImagePath(frame: FrameProduct): string {
  if (frame.id === 'oeil-de-chat-strass') {
    return '/assets/360/oeil-de-chat-dore-face.webp'
  }
  return `/assets/360/${frame.id}-face.webp`
}

export function getFramePrimaryPhoto(frame: FrameProduct): {
  src: string
  objectFit: 'contain' | 'cover'
  customCrop?: boolean
} {
  return {
    src: frame.image,
    objectFit: frame.imageContain ? 'contain' : 'cover',
    customCrop: frame.imageCustomCrop,
  }
}

export interface FrameMeasurements360 {
  sizeHeading: string
  dimensionsLine: string
  totalWidthMm: number
  lensWidthMm: number
  lensHeightMm: number
  bridgeMm: number
  templeMm: number
}

/**
 * The 16 catalog models that have COMPLETE 5-angle + 3x3 macro studio 360° sheets
 * saved as lossless high-definition PNGs (Face, Trois-quarts, Côté, Arrière, Dessus + Planche macro).
 */
export const FULL_SHEET_360_IDS: ReadonlySet<string> = new Set([
  'soleil-ronde-vintage',
  'oeil-de-chat-strass',
  'ferragamo-papillon',
  'cartier-soleil-ronde',
  'dior-hexagonale',
  'gucci-carree',
  'puma-carree-noire',
  'louis-vuitton-vert',
  'carree-ecaille',
  'boss-ronde-noire',
  'boss-ronde-grise',
  'boss-ronde-ecaille',
  'monture-fine-metal',
  'moscot-soleil',
  'prada-papillon',
  'cartier-carree',
])

const EXACT_SHEET_MEASUREMENTS: Record<
  string,
  { total: number; lensW: number; lensH: number; bridge: number; temple: number }
> = {
  'soleil-ronde-vintage': { total: 138, lensW: 48, lensH: 44, bridge: 21, temple: 145 },
  'oeil-de-chat-strass': { total: 138, lensW: 52, lensH: 43, bridge: 17, temple: 135 },
  'ferragamo-papillon': { total: 142, lensW: 54, lensH: 46, bridge: 17, temple: 142 },
  'cartier-soleil-ronde': { total: 142, lensW: 51, lensH: 44, bridge: 19, temple: 145 },
  'dior-hexagonale': { total: 142, lensW: 54, lensH: 46, bridge: 18, temple: 140 },
  'gucci-carree': { total: 144, lensW: 53, lensH: 47, bridge: 17, temple: 145 },
  'puma-carree-noire': { total: 140, lensW: 53, lensH: 41, bridge: 17, temple: 142 },
  'louis-vuitton-vert': { total: 142, lensW: 53, lensH: 44, bridge: 18, temple: 145 },
  'carree-ecaille': { total: 140, lensW: 51, lensH: 43, bridge: 20, temple: 145 },
  'boss-ronde-noire': { total: 138, lensW: 44, lensH: 41, bridge: 26, temple: 148 },
  'boss-ronde-grise': { total: 138, lensW: 44, lensH: 41, bridge: 26, temple: 145 },
  'boss-ronde-ecaille': { total: 138, lensW: 44, lensH: 40, bridge: 26, temple: 148 },
  'monture-fine-metal': { total: 138, lensW: 52, lensH: 44, bridge: 19, temple: 140 },
  'moscot-soleil': { total: 144, lensW: 53, lensH: 46, bridge: 19, temple: 145 },
  'prada-papillon': { total: 140, lensW: 53, lensH: 44, bridge: 17, temple: 140 },
  'cartier-carree': { total: 142, lensW: 52, lensH: 44, bridge: 19, temple: 145 },
}

export function getFramePlancheUrl(frameId: string): string | null {
  if (FULL_SHEET_360_IDS.has(frameId)) {
    return `/assets/360/${frameId}-planche.webp`
  }
  return null
}

/**
 * ALL 22 catalog models have their own dedicated transparent RGBA front cutout
 * in `public/assets/tryon/<id>.png`and `public/images/montures/<id>.png`.
 */
export function hasExactFrontTryOn(_frameId: string): boolean {
  return true
}

export function getTryOnFrontPngUrl(frameId: string): string {
  const custom = getCustomFrameAssets(frameId)
  if (custom?.tryOnFacePng) {
    return custom.tryOnFacePng
  }
  return `/images/montures/${frameId}.png?v=3`
}

/**
 * Returns lossless high-definition PNG 360° views for every model (zero JPEG compression):
 * - 16 full studio 3×3 sheet models: 5 seamless white-studio angles (Face, Trois-quarts, Côté, Arrière, Dessus)
 * - 6 remaining models: 4 lossless PNG angles (overridable via Studio Photos Boutique).
 */
export function getFrame360Views(frame: FrameProduct): Frame360Angle[] {
  const assetKey = frame.id
  const custom = getCustomFrameAssets(frame.id)

  // « Œil-de-chat strass » utilise ses vues 360° noires authentiques d'origine
  if (assetKey === 'oeil-de-chat-strass') {
    return [
      {
        id: 'face',
        label: 'Face',
        src: '/assets/360/oeil-de-chat-dore-face.webp',
        objectFit: 'contain',
      },
      {
        id: 'trois-quarts',
        label: 'Trois-quarts',
        src: '/assets/monture-oeil-de-chat-strass.webp',
        objectFit: 'cover',
      },
      {
        id: 'cote',
        label: 'Côté',
        src: '/assets/360/oeil-de-chat-dore-cote.webp',
        objectFit: 'contain',
      },
      {
        id: 'arriere',
        label: 'Arrière',
        src: '/assets/360/oeil-de-chat-dore-arriere.webp',
        objectFit: 'contain',
      },
    ]
  }

  if (FULL_SHEET_360_IDS.has(assetKey)) {
    return [
      {
        id: 'face',
        label: 'Face',
        src: custom?.face360 ?? `/assets/360/${assetKey}-face.webp`,
        objectFit: 'contain',
      },
      {
        id: 'trois-quarts',
        label: 'Trois-quarts',
        src: custom?.troisQuarts360 ?? `/assets/360/${assetKey}-trois-quarts.webp`,
        objectFit: 'contain',
      },
      {
        id: 'cote',
        label: 'Côté',
        src: custom?.cote360 ?? `/assets/360/${assetKey}-cote.webp`,
        objectFit: 'contain',
      },
      {
        id: 'arriere',
        label: 'Arrière',
        src: custom?.arriere360 ?? `/assets/360/${assetKey}-arriere.webp`,
        objectFit: 'contain',
      },
      {
        id: 'dessus',
        label: 'Dessus',
        src: `/assets/360/${assetKey}-dessus.webp`,
        objectFit: 'contain',
      },
    ]
  }

  return [
    {
      id: 'face',
      label: 'Face',
      src: custom?.face360 ?? `/assets/360/${assetKey}-face.webp`,
      objectFit: 'contain',
    },
    {
      id: 'trois-quarts',
      label: 'Trois-quarts',
      src: custom?.troisQuarts360 ?? frame.image,
      objectFit: 'contain',
    },
    {
      id: 'cote',
      label: 'Côté',
      src: custom?.cote360 ?? `/assets/360/${assetKey}-cote.webp`,
      objectFit: 'contain',
    },
    {
      id: 'arriere',
      label: 'Arrière',
      src: custom?.arriere360 ?? `/assets/360/${assetKey}-arriere.webp`,
      objectFit: 'contain',
    },
  ]
}

const preloadedUrls = new Set<string>()

export function preloadFrame360Views(frame: FrameProduct) {
  if (typeof window === 'undefined') return
  const views = getFrame360Views(frame)
  for (const v of views) {
    if (!preloadedUrls.has(v.src)) {
      preloadedUrls.add(v.src)
      const img = new Image()
      img.decoding = 'async'
      img.src = v.src
    }
  }
}

export function getFrameMeasurements360(frame: FrameProduct): FrameMeasurements360 {
  const exact = EXACT_SHEET_MEASUREMENTS[frame.id]
  if (exact) {
    const sizeHeading =
      exact.total <= 134
        ? 'Taille S (fine)'
        : exact.total >= 143
          ? 'Taille L (large)'
          : 'Taille M (moyenne)'
    return {
      sizeHeading,
      dimensionsLine: `${exact.lensW} - ${exact.bridge} - ${exact.temple} mm - verre, pont, branche (largeur totale environ ${exact.total} mm)`,
      totalWidthMm: exact.total,
      lensWidthMm: exact.lensW,
      lensHeightMm: exact.lensH,
      bridgeMm: exact.bridge,
      templeMm: exact.temple,
    }
  }

  const width = frame.optical.frameWidthMm
  const sizeHeading =
    frame.optical.sizeLabel.startsWith('S')
      ? 'Taille S (fine)'
      : frame.optical.sizeLabel.startsWith('L')
        ? 'Taille L (large)'
        : 'Taille M (moyenne)'

  const bridge = width >= 141 ? 18 : 17
  const lens = Math.max(48, Math.min(57, Math.round((width - bridge - 13) / 2)))
  const temple = frame.category === 'Homme' ? 145 : 142

  return {
    sizeHeading,
    dimensionsLine: `${lens} - ${bridge} - ${temple} mm - verre, pont, branche (largeur totale environ ${width} mm)`,
    totalWidthMm: width,
    lensWidthMm: lens,
    lensHeightMm: 43,
    bridgeMm: bridge,
    templeMm: temple,
  }
}
