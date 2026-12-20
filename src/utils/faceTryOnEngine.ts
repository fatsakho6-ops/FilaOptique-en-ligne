import {
  FaceLandmarker,
  FilesetResolver,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import type { FrameProduct } from '../data/accueilData'

export interface FaceContourPoint {
  x: number
  y: number
}

export interface FaceMetrics {
  bridgeX: number
  bridgeY: number
  noseTopX: number
  noseTopY: number
  noseSaddleX: number
  noseSaddleY: number
  leftEyeX: number
  leftEyeY: number
  rightEyeX: number
  rightEyeY: number
  leftTempleX: number
  leftTempleY: number
  rightTempleX: number
  rightTempleY: number
  /** Ordered outer temple/cheek boundary points for realistic 3D temple-arm occlusion */
  leftTempleContour: FaceContourPoint[]
  rightTempleContour: FaceContourPoint[]
  ipdPx: number
  faceWidthPx: number
  pxPerMm: number
  estimatedFaceWidthMm: number
  rollRad: number
  yawRad: number
  pitchRad: number
  yawRatio: number
  framingStatus: 'ok' | 'too-far' | 'too-close'
}

export interface SceneLighting {
  brightness: number
  ambientR: number
  ambientG: number
  ambientB: number
  shadowR: number
  shadowG: number
  shadowB: number
}

export const DEFAULT_SCENE_LIGHTING: SceneLighting = {
  brightness: 1.0,
  ambientR: 225,
  ambientG: 214,
  ambientB: 204,
  shadowR: 62,
  shadowG: 38,
  shadowB: 26,
}

export type FitVerdictStatus = 'ideal' | 'too-small' | 'too-large'

export interface FitVerdict {
  status: FitVerdictStatus
  shortBadge: string
  headline: string
  detail: string
  faceWidthMm: number
  frameWidthMm: number
  diffMm: number
  recommendations: FrameProduct[]
}

const AVERAGE_ADULT_IPD_MM = 63
const AVERAGE_OUTER_CANTHUS_MM = 92

let imageLandmarkerPromise: Promise<FaceLandmarker> | null = null
let videoLandmarkerPromise: Promise<FaceLandmarker> | null = null

async function createLandmarker(runningMode: 'IMAGE' | 'VIDEO'): Promise<FaceLandmarker> {
  const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm')

  const baseConfig = {
    runningMode,
    numFaces: 2, // Detect up to 2 faces so we always lock onto the closest foreground person!
    outputFacialTransformationMatrixes: true,
    minFaceDetectionConfidence: 0.45,
    minFacePresenceConfidence: 0.45,
    minTrackingConfidence: 0.45,
  } as const

  try {
    return await FaceLandmarker.createFromOptions(vision, {
      ...baseConfig,
      baseOptions: {
        modelAssetPath: '/mediapipe/face_landmarker.task',
        delegate: 'GPU',
      },
    })
  } catch {
    return await FaceLandmarker.createFromOptions(vision, {
      ...baseConfig,
      baseOptions: {
        modelAssetPath: '/mediapipe/face_landmarker.task',
        delegate: 'CPU',
      },
    })
  }
}

export function getImageFaceLandmarker(): Promise<FaceLandmarker> {
  if (!imageLandmarkerPromise) {
    imageLandmarkerPromise = createLandmarker('IMAGE')
  }
  return imageLandmarkerPromise
}

export function getVideoFaceLandmarker(): Promise<FaceLandmarker> {
  if (!videoLandmarkerPromise) {
    videoLandmarkerPromise = createLandmarker('VIDEO')
  }
  return videoLandmarkerPromise
}

/**
 * Picks the largest (closest foreground) face when multiple people appear in frame.
 */
export function selectPrimaryFaceIndex(allFaces: NormalizedLandmark[][]): number {
  if (!allFaces || allFaces.length === 0) return -1
  if (allFaces.length === 1) return 0

  let bestIndex = 0
  let bestSpan = -1
  for (let i = 0; i < allFaces.length; i++) {
    const lm = allFaces[i]
    if (!lm || lm.length < 468) continue
    const span = Math.hypot(lm[454].x - lm[234].x, lm[454].y - lm[234].y)
    if (span > bestSpan) {
      bestSpan = span
      bestIndex = i
    }
  }
  return bestIndex
}

export function extractFaceMetrics(
  landmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
  mirrored = false,
  transformationMatrix?: { data: number[] } | null,
): FaceMetrics | null {
  if (!landmarks || landmarks.length < 468) return null

  const mapX = (x: number) => (mirrored ? (1 - x) * canvasWidth : x * canvasWidth)
  const mapY = (y: number) => y * canvasHeight

  // 478-point Face Landmarker iris centers (468 = left iris, 473 = right iris)
  const hasIris = landmarks.length >= 478
  const rawLeftEye = hasIris
    ? landmarks[468]
    : {
        x: (landmarks[33].x + landmarks[133].x) / 2,
        y: (landmarks[159].y + landmarks[145].y) / 2,
      }
  const rawRightEye = hasIris
    ? landmarks[473]
    : {
        x: (landmarks[362].x + landmarks[263].x) / 2,
        y: (landmarks[386].y + landmarks[374].y) / 2,
      }

  const rawLeftOuterCorner = landmarks[33]
  const rawRightOuterCorner = landmarks[263]
  const rawLeftTemple = landmarks[234]
  const rawRightTemple = landmarks[454]
  const rawLeftUpperTemple = landmarks[127]
  const rawRightUpperTemple = landmarks[356]
  // Nasal bridge landmarks: 168 (glabella / top of bridge) and 6 (nasal saddle where bridge rests!)
  const rawNoseTop = landmarks[168]
  const rawNoseSaddle = landmarks[6]
  const rawNoseTip = landmarks[1]
  const rawForehead = landmarks[10]
  const rawChin = landmarks[152]

  let lx = mapX(rawLeftEye.x)
  let ly = mapY(rawLeftEye.y)
  let rx = mapX(rawRightEye.x)
  let ry = mapY(rawRightEye.y)

  let ltX = mapX(rawLeftTemple.x)
  let rtX = mapX(rawRightTemple.x)
  let ltY = mapY(rawLeftUpperTemple.y) * 0.62 + mapY(rawLeftTemple.y) * 0.38
  let rtY = mapY(rawRightUpperTemple.y) * 0.62 + mapY(rawRightTemple.y) * 0.38

  // Extract outer temple/ear-side contour points for 3D temple-arm masking (behind ears/hair/hijab)
  let leftContourIndices = [162, 127, 234, 93, 132]
  let rightContourIndices = [389, 356, 454, 323, 361]

  if (lx > rx) {
    ;[lx, rx] = [rx, lx]
    ;[ly, ry] = [ry, ly]
  }
  if (ltX > rtX) {
    ;[ltX, rtX] = [rtX, ltX]
    ;[ltY, rtY] = [rtY, ltY]
    ;[leftContourIndices, rightContourIndices] = [rightContourIndices, leftContourIndices]
  }

  const leftTempleContour: FaceContourPoint[] = leftContourIndices.map((idx) => ({
    x: mapX(landmarks[idx].x),
    y: mapY(landmarks[idx].y),
  }))
  const rightTempleContour: FaceContourPoint[] = rightContourIndices.map((idx) => ({
    x: mapX(landmarks[idx].x),
    y: mapY(landmarks[idx].y),
  }))

  const eyeMidX = (lx + rx) / 2
  const eyeMidY = (ly + ry) / 2
  const noseTopX = mapX(rawNoseTop.x)
  const noseTopY = mapY(rawNoseTop.y)
  const noseSaddleX = mapX(rawNoseSaddle.x)
  const noseSaddleY = mapY(rawNoseSaddle.y)

  const ipdPx = Math.hypot(rx - lx, ry - ly)
  const outerCanthusPx = Math.hypot(
    mapX(rawRightOuterCorner.x) - mapX(rawLeftOuterCorner.x),
    mapY(rawRightOuterCorner.y) - mapY(rawLeftOuterCorner.y),
  )
  const faceWidthPx = Math.hypot(rtX - ltX, rtY - ltY)

  if (ipdPx < 12 || faceWidthPx < 30) return null

  // Dual anatomical calibration (pupil-to-pupil 468/473 IPD + outer eye corners) for exact mm sizing
  const pxPerMmIpd = ipdPx / AVERAGE_ADULT_IPD_MM
  const pxPerMmCanthus = outerCanthusPx / AVERAGE_OUTER_CANTHUS_MM
  const pxPerMm = pxPerMmIpd * 0.68 + pxPerMmCanthus * 0.32

  // Exact anatomical optical bridge anchor combining nasal saddle (6), top bridge (168), and pupil line
  const bridgeX = noseSaddleX * 0.56 + noseTopX * 0.16 + eyeMidX * 0.28
  const bridgeY = noseSaddleY * 0.54 + noseTopY * 0.14 + eyeMidY * 0.32 + ipdPx * 0.015

  // Roll from exact iris centers (468 & 473)
  const rollRad = Math.atan2(ry - ly, rx - lx)

  // True 3D Head Yaw & Pitch: prefer MediaPipe 4x4 facialTransformationMatrix when available
  const span = Math.max(1, rtX - ltX)
  const noseTipX = mapX(rawNoseTip.x)
  const yawRatio = (noseTipX - ltX) / span - 0.5
  let yawRad = Math.max(-0.85, Math.min(0.85, yawRatio * 2.15))

  const foreheadY = mapY(rawForehead.y)
  const chinY = mapY(rawChin.y)
  const faceHeightPx = Math.max(1, chinY - foreheadY)
  const eyeVerticalRatio = (eyeMidY - foreheadY) / faceHeightPx
  let pitchRad = Math.max(-0.55, Math.min(0.55, (eyeVerticalRatio - 0.46) * 2.2))

  if (transformationMatrix && transformationMatrix.data && transformationMatrix.data.length === 16) {
    // Row-major 4x4 rotation matrix from MediaPipe FaceLandmarker
    const m = transformationMatrix.data
    const r02 = m[2]
    const r12 = m[6]
    const r22 = m[10]
    const matYaw = Math.atan2(r02, Math.max(0.001, Math.hypot(r12, r22)))
    const matPitch = Math.atan2(-r12, Math.max(0.001, r22))
    const signedMatYaw = mirrored ? -matYaw : matYaw
    if (Number.isFinite(signedMatYaw)) {
      yawRad = Math.max(-0.85, Math.min(0.85, signedMatYaw * 0.65 + yawRad * 0.35))
    }
    if (Number.isFinite(matPitch)) {
      pitchRad = Math.max(-0.55, Math.min(0.55, matPitch * 0.6 + pitchRad * 0.4))
    }
  }

  // Compensate faceWidthPx for yaw foreshortening so face mm stays rock-steady as head turns
  const yawCompensatedFacePx = faceWidthPx / Math.max(0.75, Math.cos(yawRad))
  const rawFaceWidthMm = yawCompensatedFacePx / pxPerMm
  const estimatedFaceWidthMm = Math.max(118, Math.min(158, Math.round(rawFaceWidthMm)))

  let framingStatus: FaceMetrics['framingStatus'] = 'ok'
  if (faceWidthPx < canvasWidth * 0.2) {
    framingStatus = 'too-far'
  } else if (faceWidthPx > canvasWidth * 0.78) {
    framingStatus = 'too-close'
  }

  return {
    bridgeX,
    bridgeY,
    noseTopX,
    noseTopY,
    noseSaddleX,
    noseSaddleY,
    leftEyeX: lx,
    leftEyeY: ly,
    rightEyeX: rx,
    rightEyeY: ry,
    leftTempleX: ltX,
    leftTempleY: ltY,
    rightTempleX: rtX,
    rightTempleY: rtY,
    leftTempleContour,
    rightTempleContour,
    ipdPx,
    faceWidthPx,
    pxPerMm,
    estimatedFaceWidthMm,
    rollRad,
    yawRad,
    pitchRad,
    yawRatio,
    framingStatus,
  }
}

export function smoothFaceMetrics(
  prev: FaceMetrics | null,
  next: FaceMetrics,
  alpha = 0.42,
): FaceMetrics {
  if (!prev) return next
  const lerp = (a: number, b: number) => a + (b - a) * alpha
  const lerpContour = (a: FaceContourPoint[], b: FaceContourPoint[]): FaceContourPoint[] =>
    b.map((pt, i) => ({
      x: lerp(a[i]?.x ?? pt.x, pt.x),
      y: lerp(a[i]?.y ?? pt.y, pt.y),
    }))
  return {
    bridgeX: lerp(prev.bridgeX, next.bridgeX),
    bridgeY: lerp(prev.bridgeY, next.bridgeY),
    noseTopX: lerp(prev.noseTopX, next.noseTopX),
    noseTopY: lerp(prev.noseTopY, next.noseTopY),
    noseSaddleX: lerp(prev.noseSaddleX, next.noseSaddleX),
    noseSaddleY: lerp(prev.noseSaddleY, next.noseSaddleY),
    leftEyeX: lerp(prev.leftEyeX, next.leftEyeX),
    leftEyeY: lerp(prev.leftEyeY, next.leftEyeY),
    rightEyeX: lerp(prev.rightEyeX, next.rightEyeX),
    rightEyeY: lerp(prev.rightEyeY, next.rightEyeY),
    leftTempleX: lerp(prev.leftTempleX, next.leftTempleX),
    leftTempleY: lerp(prev.leftTempleY, next.leftTempleY),
    rightTempleX: lerp(prev.rightTempleX, next.rightTempleX),
    rightTempleY: lerp(prev.rightTempleY, next.rightTempleY),
    leftTempleContour: lerpContour(prev.leftTempleContour, next.leftTempleContour),
    rightTempleContour: lerpContour(prev.rightTempleContour, next.rightTempleContour),
    ipdPx: lerp(prev.ipdPx, next.ipdPx),
    faceWidthPx: lerp(prev.faceWidthPx, next.faceWidthPx),
    pxPerMm: lerp(prev.pxPerMm, next.pxPerMm),
    estimatedFaceWidthMm: Math.round(
      lerp(prev.estimatedFaceWidthMm, next.estimatedFaceWidthMm),
    ),
    rollRad: lerp(prev.rollRad, next.rollRad),
    yawRad: lerp(prev.yawRad, next.yawRad),
    pitchRad: lerp(prev.pitchRad, next.pitchRad),
    yawRatio: lerp(prev.yawRatio, next.yawRatio),
    framingStatus: next.framingStatus,
  }
}

/**
 * Samples ambient scene brightness, room color temperature, and warm skin shadow tint
 * around the user's face so glasses, reflections, and contact shadows blend organically.
 */
export function sampleSceneLighting(
  ctx: CanvasRenderingContext2D,
  metrics: FaceMetrics,
): SceneLighting {
  try {
    const sampleSize = 36
    const sx = Math.max(0, Math.round(metrics.bridgeX - sampleSize / 2))
    const sy = Math.max(0, Math.round(metrics.bridgeY - sampleSize * 0.8))
    const data = ctx.getImageData(sx, sy, sampleSize, sampleSize).data
    let rSum = 0
    let gSum = 0
    let bSum = 0
    let lumSum = 0
    const count = Math.max(1, data.length / 4)
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      rSum += r
      gSum += g
      bSum += b
      lumSum += (0.299 * r + 0.587 * g + 0.114 * b) / 255
    }
    const avgR = rSum / count
    const avgG = gSum / count
    const avgB = bSum / count
    const avgLum = lumSum / count

    // Normalize ambient color tint around neutral so it softly warms/cools the frame
    const maxCh = Math.max(1, avgR, avgG, avgB)
    const ambientR = Math.round(180 + (avgR / maxCh) * 75)
    const ambientG = Math.round(180 + (avgG / maxCh) * 75)
    const ambientB = Math.round(180 + (avgB / maxCh) * 75)

    // Warm organic skin shadow color (darker, slightly warmer version of skin undertone)
    const shadowR = Math.max(24, Math.min(88, Math.round(avgR * 0.36)))
    const shadowG = Math.max(16, Math.min(64, Math.round(avgG * 0.28)))
    const shadowB = Math.max(12, Math.min(54, Math.round(avgB * 0.24)))

    const brightness = Math.max(0.74, Math.min(1.26, 0.62 + avgLum * 0.88))

    return { brightness, ambientR, ambientG, ambientB, shadowR, shadowG, shadowB }
  } catch {
    return DEFAULT_SCENE_LIGHTING
  }
}

export function sampleSceneBrightness(
  ctx: CanvasRenderingContext2D,
  metrics: FaceMetrics,
): number {
  return sampleSceneLighting(ctx, metrics).brightness
}

export type FaceSizeCategory = 'Petit' | 'Moyen' | 'Grand'

export function getFaceSizeCategory(faceWidthMm: number): FaceSizeCategory {
  if (faceWidthMm <= 132) return 'Petit'
  if (faceWidthMm >= 141) return 'Grand'
  return 'Moyen'
}

export function getDefaultMmForFaceCategory(category: FaceSizeCategory): number {
  if (category === 'Petit') return 129
  if (category === 'Grand') return 144
  return 136
}

/**
 * Measures real temple-to-temple face width (in mm) directly from a portrait image
 * using the local 478-point MediaPipe Face Landmarker.
 */
export async function measureFaceWidthFromImageUrl(imageUrl: string): Promise<number | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.crossOrigin = 'anonymous'
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Image non lisible'))
      el.src = imageUrl
    })

    const landmarker = await getImageFaceLandmarker()
    const detection = landmarker.detect(img)
    const faces = detection.faceLandmarks
    if (!faces || faces.length === 0) return null

    const bestIdx = selectPrimaryFaceIndex(faces)
    if (bestIdx < 0) return null

    const matrix = detection.facialTransformationMatrixes?.[bestIdx] ?? null
    const metrics = extractFaceMetrics(
      faces[bestIdx],
      img.naturalWidth,
      img.naturalHeight,
      false,
      matrix,
    )
    if (!metrics) return null
    return Math.max(120, Math.min(156, Math.round(metrics.estimatedFaceWidthMm)))
  } catch {
    return null
  }
}

export function evaluateFrameFit(
  faceWidthMm: number,
  frame: FrameProduct,
  catalogPool: FrameProduct[],
): FitVerdict {
  const frameWidthMm = frame.optical.frameWidthMm
  const diffMm = frameWidthMm - faceWidthMm
  const faceCat = getFaceSizeCategory(faceWidthMm)

  const recommendations = catalogPool
    .filter((candidate) => {
      if (candidate.id === frame.id) return false
      const d = candidate.optical.frameWidthMm - faceWidthMm
      return d >= -4 && d <= 5
    })
    .sort(
      (a, b) =>
        Math.abs(a.optical.frameWidthMm - faceWidthMm) -
        Math.abs(b.optical.frameWidthMm - faceWidthMm),
    )
    .slice(0, 3)

  if (diffMm < -4) {
    return {
      status: 'too-small',
      shortBadge: 'Trop petite',
      headline: 'Cette monture est trop petite pour votre visage',
      detail: `Votre visage mesure environ ${faceWidthMm} mm (${faceCat}) alors que ce modèle fait ${frameWidthMm} mm (${frame.optical.sizeLabel}). Les branches risquent de serrer aux tempes : privilégiez un modèle plus large.`,
      faceWidthMm,
      frameWidthMm,
      diffMm,
      recommendations,
    }
  }

  if (diffMm > 5) {
    return {
      status: 'too-large',
      shortBadge: 'Trop grande',
      headline: 'Cette monture est trop grande pour votre visage',
      detail: `Votre visage mesure environ ${faceWidthMm} mm (${faceCat}) alors que ce modèle fait ${frameWidthMm} mm (${frame.optical.sizeLabel}). Elle risque de dépasser aux tempes et de glisser sur le nez : essayez un modèle plus fin.`,
      faceWidthMm,
      frameWidthMm,
      diffMm,
      recommendations,
    }
  }

  return {
    status: 'ideal',
    shortBadge: 'Taille adaptée',
    headline: 'Taille idéale pour votre visage',
    detail: `Votre visage (~${faceWidthMm} mm - ${faceCat}) s’accorde très bien avec cette monture de ${frameWidthMm} mm (${frame.optical.sizeLabel}). Le maintien sur le nez et aux tempes est équilibré.`,
    faceWidthMm,
    frameWidthMm,
    diffMm,
    recommendations,
  }
}

const cachedMetricsByFaceSrc = new Map<string, FaceMetrics | null>()

/**
 * Processes the cropped frame cutout on an offscreen canvas so that:
 * - 'Vue': interior lens apertures are 100% crystal-clear transparent (eyes fully visible)
 *          with only a subtle realistic diagonal optical reflection.
 * - 'Photogray': interior lens apertures have a very light photochromic tint (~14%) + subtle sheen.
 * - 'Soleil': dark tinted sunglasses lenses remain completely untouched.
 */
function prepareLensFilteredFrameCanvas(
  frameImg: HTMLImageElement,
  cropX: number,
  cropY: number,
  cropW: number,
  cropH: number,
  frameType: 'Vue' | 'Soleil' | 'Photogray',
): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = cropW
  out.height = cropH
  const ctx = out.getContext('2d')
  if (!ctx) return out

  ctx.drawImage(frameImg, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH)
  if (frameType === 'Soleil') {
    // Ajouter un reflet extérieur discret sur les verres solaires déjà légèrement translucides
    ctx.save()
    const halfW = cropW * 0.5
    for (const startX of [0, halfW]) {
      const grad = ctx.createLinearGradient(startX, 0, startX + halfW, cropH)
      grad.addColorStop(0.18, 'rgba(255,255,255,0)')
      grad.addColorStop(0.32, 'rgba(255,255,255,0.12)')
      grad.addColorStop(0.42, 'rgba(255,255,255,0)')
      ctx.globalCompositeOperation = 'source-atop'
      ctx.fillStyle = grad
      ctx.fillRect(startX, 0, halfW, cropH)
    }
    ctx.restore()
    return out
  }

  const imgData = ctx.getImageData(0, 0, cropW, cropH)
  const data = imgData.data
  const total = cropW * cropH
  const outside = new Uint8Array(total)
  const queue = new Int32Array(total)
  let head = 0
  let tail = 0

  // For Vue / Photogray frames, any pixel with alpha <= 110 is either background or semi-transparent lens
  const isPassable = (idx: number) => data[idx * 4 + 3] <= 110

  const enqueueIfPassable = (x: number, y: number) => {
    const idx = y * cropW + x
    if (!outside[idx] && isPassable(idx)) {
      outside[idx] = 1
      queue[tail++] = idx
    }
  }

  for (let x = 0; x < cropW; x++) {
    enqueueIfPassable(x, 0)
    enqueueIfPassable(x, cropH - 1)
  }
  for (let y = 0; y < cropH; y++) {
    enqueueIfPassable(0, y)
    enqueueIfPassable(cropW - 1, y)
  }

  while (head < tail) {
    const idx = queue[head++]
    const x = idx % cropW
    const y = (idx - x) / cropW
    if (x > 0) enqueueIfPassable(x - 1, y)
    if (x + 1 < cropW) enqueueIfPassable(x + 1, y)
    if (y > 0) enqueueIfPassable(x, y - 1)
    if (y + 1 < cropH) enqueueIfPassable(x, y + 1)
  }

  // Every non-outside pixel with alpha <= 110 is strictly inside the left or right lens aperture
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      const idx = y * cropW + x
      if (outside[idx] || !isPassable(idx)) continue

      // Local normalized coordinate inside left or right half for a natural diagonal optical glint
      const halfW = cropW * 0.5
      const localX = (x < halfW ? x : x - halfW) / Math.max(1, halfW)
      const localY = y / Math.max(1, cropH)
      // Diagonal reflection band near upper-left of each lens
      const diag = localX * 0.85 + localY * 0.72
      const band1 = Math.exp(-Math.pow((diag - 0.48) / 0.085, 2))
      const band2 = Math.exp(-Math.pow((diag - 0.67) / 0.045, 2)) * 0.45
      const sheen = Math.max(0, Math.min(1, band1 + band2))

      const p = idx * 4
      if (frameType === 'Vue') {
        // Crystal-clear transparent optical lens with only a very subtle white reflection
        const sheenAlpha = Math.round(sheen * 38)
        data[p] = 255
        data[p + 1] = 255
        data[p + 2] = 255
        data[p + 3] = sheenAlpha
      } else {
        // Photogray: very light photochromic smoke nuance + subtle reflection (eyes fully visible)
        const baseAlpha = 36
        const sheenBoost = Math.round(sheen * 34)
        const mix = sheen * 0.65
        data[p] = Math.round(122 * (1 - mix) + 255 * mix)
        data[p + 1] = Math.round(132 * (1 - mix) + 255 * mix)
        data[p + 2] = Math.round(148 * (1 - mix) + 255 * mix)
        data[p + 3] = Math.min(72, baseAlpha + sheenBoost)
      }
    }
  }

  ctx.putImageData(imgData, 0, 0)
  return out
}

/**
 * Samples average lighting brightness of the client's portrait around the eyes/cheeks
 * so the overlaid frame naturally matches dark or bright photos.
 */
function samplePortraitBrightnessFactor(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  sampleSpan: number,
  canvasW: number,
  canvasH: number,
): number {
  try {
    const sx = Math.max(0, Math.round(centerX - sampleSpan * 0.45))
    const sy = Math.max(0, Math.round(centerY - sampleSpan * 0.25))
    const sw = Math.max(4, Math.min(canvasW - sx, Math.round(sampleSpan * 0.9)))
    const sh = Math.max(4, Math.min(canvasH - sy, Math.round(sampleSpan * 0.6)))
    const { data } = ctx.getImageData(sx, sy, sw, sh)
    let sum = 0
    let count = 0
    for (let i = 0; i < data.length; i += 16) {
      sum += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
      count++
    }
    if (count === 0) return 1
    const avgLuma = sum / count // 0..255 (typical balanced portrait ~125..155)
    return Math.max(0.8, Math.min(1.15, 0.72 + (avgLuma / 255) * 0.56))
  } catch {
    return 1
  }
}

/**
 * Local in-browser renderer using MediaPipe 478-point Face Landmarker + transparent PNG frame.
 * - Calibrates width to temple-to-temple face width
 * - Centers bridge on the top of the nose
 * - Tilts along the eye line
 * - Adapts brightness to the portrait & adds soft contact shadows on nose and cheeks
 * - Supports user manual fine-tuning (up/down, larger/smaller)
 */
export async function renderAnatomicalFallbackTryOn(params: {
  userFaceDataUrl: string
  framePngUrl: string
  frameWidthMm: number
  frameType?: 'Vue' | 'Soleil' | 'Photogray'
  scaleMultiplier?: number
  verticalOffsetRatio?: number
}): Promise<string> {
  const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error(`Impossible de charger ${src}`))
      img.src = src
    })

  const [faceImg, frameImg] = await Promise.all([
    loadImage(params.userFaceDataUrl),
    loadImage(params.framePngUrl),
  ])

  const w = faceImg.naturalWidth
  const h = faceImg.naturalHeight
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponible.')

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(faceImg, 0, 0, w, h)

  // Compute tight non-transparent bounding box of the frame image so width scales accurately
  const fCanvas = document.createElement('canvas')
  fCanvas.width = frameImg.naturalWidth
  fCanvas.height = frameImg.naturalHeight
  const fCtx = fCanvas.getContext('2d')
  let cropX = 0
  let cropY = 0
  let cropW = frameImg.naturalWidth
  let cropH = frameImg.naturalHeight

  if (fCtx) {
    fCtx.drawImage(frameImg, 0, 0)
    const { data, width: fw, height: fh } = fCtx.getImageData(
      0,
      0,
      fwOr(frameImg.naturalWidth),
      fwOr(frameImg.naturalHeight),
    )
    let minX = fw
    let minY = fh
    let maxX = 0
    let maxY = 0
    for (let y = 0; y < fh; y += 2) {
      for (let x = 0; x < fw; x += 2) {
        if (data[(y * fw + x) * 4 + 3] > 28) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }
    if (maxX > minX && maxY > minY) {
      cropX = Math.max(0, minX - 2)
      cropY = Math.max(0, minY - 2)
      cropW = Math.min(fw - cropX, maxX - minX + 4)
      cropH = Math.min(fh - cropY, maxY - minY + 4)
    }
  }

  let anchorX = w * 0.5
  let anchorY = h * 0.43
  let targetW = w * 0.44
  let rollRad = 0
  let yawRatio = 0
  let yawRad = 0

  try {
    let metrics = cachedMetricsByFaceSrc.get(params.userFaceDataUrl)
    if (metrics === undefined) {
      const landmarker = await getImageFaceLandmarker()
      const detection = landmarker.detect(faceImg)
      const faces = detection.faceLandmarks
      const bestIdx = selectPrimaryFaceIndex(faces)
      if (bestIdx >= 0) {
        const matrix = detection.facialTransformationMatrixes?.[bestIdx] ?? null
        metrics = extractFaceMetrics(faces[bestIdx], w, h, false, matrix)
      } else {
        metrics = null
      }
      if (cachedMetricsByFaceSrc.size > 6) {
        cachedMetricsByFaceSrc.clear()
      }
      cachedMetricsByFaceSrc.set(params.userFaceDataUrl, metrics)
    }

    if (metrics) {
      // Descendre la monture pour que le haut du cadre soit juste sous les sourcils
      // et que le pont repose naturellement sur le haut du nez
      const eyeMidY = (metrics.leftEyeY + metrics.rightEyeY) / 2
      anchorX = metrics.noseTopX * 0.3 + metrics.noseSaddleX * 0.7
      anchorY = metrics.noseSaddleY * 0.38 + eyeMidY * 0.62 + metrics.ipdPx * 0.24
      // Largeur calée fidèlement aux tempes (évite l'effet monture trop large)
      const sizeRatio = Math.max(0.92, Math.min(1.06, params.frameWidthMm / 138))
      targetW = metrics.faceWidthPx * 0.91 * sizeRatio
      // Inclinaison alignée sur la ligne des yeux (iris 468 & 473)
      rollRad = metrics.rollRad
      // Rotation gauche/droite de la tête, pour la perspective
      yawRatio = metrics.yawRatio
      yawRad = metrics.yawRad
    }
  } catch {
    // Keep sensible portrait fallback placement if MediaPipe cannot initialize
  }

  // Réglages manuels client : plus grand / plus petit & plus haut / plus bas
  const scaleMult = Math.max(0.75, Math.min(1.28, params.scaleMultiplier ?? 1))
  const vOffsetRatio = Math.max(-0.22, Math.min(0.22, params.verticalOffsetRatio ?? 0))
  targetW = targetW * scaleMult
  anchorY = anchorY + targetW * vOffsetRatio

  const targetH = targetW * (cropH / Math.max(1, cropW))
  const preparedFrame = prepareLensFilteredFrameCanvas(
    frameImg,
    cropX,
    cropY,
    cropW,
    cropH,
    params.frameType ?? 'Vue',
  )

  // Perspective quand la tête est un peu tournée : le côté le plus proche paraît
  // un peu plus grand, le côté éloigné un peu plus petit, et la face se resserre.
  const warped = warpFrameForHeadTurn(preparedFrame, cropW, cropH, targetW, targetH, yawRatio, yawRad)

  // Adaptation douce de la luminosité de la monture à celle de la photo
  const brightnessFactor = samplePortraitBrightnessFactor(ctx, anchorX, anchorY, targetW, w, h)

  ctx.save()
  ctx.translate(anchorX, anchorY)
  ctx.rotate(rollRad)

  // 1. Ombre douce de contact sur le haut du nez (pont nasal)
  const noseShadowGrad = ctx.createRadialGradient(
    0,
    -targetH * 0.02,
    targetW * 0.01,
    0,
    targetH * 0.05,
    targetW * 0.13,
  )
  noseShadowGrad.addColorStop(0, 'rgba(22, 12, 6, 0.28)')
  noseShadowGrad.addColorStop(1, 'rgba(22, 12, 6, 0)')
  ctx.fillStyle = noseShadowGrad
  ctx.beginPath()
  ctx.ellipse(0, targetH * 0.03, targetW * 0.12, targetH * 0.12, 0, 0, Math.PI * 2)
  ctx.fill()

  // 2. Ombre douce projetée sous les cercles de la monture sur les joues
  ctx.save()
  ctx.globalAlpha = 0.26
  ctx.filter = `blur(${Math.max(3, Math.round(targetW * 0.018))}px) brightness(0.15)`
  ctx.drawImage(warped.canvas, -warped.bridgeX, -warped.bridgeY + Math.max(3, targetH * 0.075))
  ctx.restore()

  // 3. Pose de la monture HD adaptée à la luminosité de la photo + ombre de contact fine
  ctx.filter = `brightness(${brightnessFactor.toFixed(2)}) contrast(1.03)`
  ctx.shadowColor = 'rgba(20, 12, 8, 0.22)'
  ctx.shadowBlur = Math.max(4, targetW * 0.016)
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = Math.max(2, targetH * 0.035)
  ctx.drawImage(warped.canvas, -warped.bridgeX, -warped.bridgeY)
  ctx.restore()

  return canvas.toDataURL('image/jpeg', 0.9)
}

/**
 * Déforme légèrement la monture selon la rotation de la tête (gauche/droite).
 * Renvoie une image déjà à la taille finale, et la position du pont (bridgeX, bridgeY)
 * à poser sur le nez. Visage de face : aucune déformation.
 */
function warpFrameForHeadTurn(
  frame: HTMLCanvasElement,
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  yawRatio: number,
  yawRad: number,
): { canvas: HTMLCanvasElement; bridgeX: number; bridgeY: number } {
  const BRIDGE_RATIO = 0.42
  // a > 0 : la moitié gauche (sur la photo) est la plus proche, donc plus grande
  const a = Math.max(-0.16, Math.min(0.16, yawRatio * 0.7))
  // Resserrement léger de la face (la largeur du visage mesurée est déjà en partie raccourcie)
  const squeeze = Math.max(0.86, Math.sqrt(Math.max(0, Math.cos(yawRad))))
  const halfW = targetW / 2
  const leftW = halfW * squeeze * (1 + a)
  const rightW = halfW * squeeze * (1 - a)
  const hMax = 1 + Math.abs(a) * 0.5
  const outW = Math.max(1, Math.ceil(leftW + rightW))
  const outH = Math.max(1, Math.ceil(targetH * hMax))
  const bridgeY = targetH * BRIDGE_RATIO * hMax

  const out = document.createElement('canvas')
  out.width = outW
  out.height = outH
  const o = out.getContext('2d')
  if (!o) return { canvas: frame, bridgeX: halfW, bridgeY: targetH * BRIDGE_RATIO }
  o.imageSmoothingEnabled = true
  o.imageSmoothingQuality = 'high'

  // Visage de face : simple mise à l'échelle, sans découpage
  if (Math.abs(a) < 0.015 && squeeze > 0.985) {
    o.drawImage(frame, 0, 0, srcW, srcH, 0, bridgeY - targetH * BRIDGE_RATIO, targetW, targetH)
    return { canvas: out, bridgeX: halfW, bridgeY }
  }

  // Découpage en bandes verticales : largeur et hauteur varient d'un côté à l'autre
  const strips = 64
  const xAt = (u: number) => (u <= 0.5 ? (u / 0.5) * leftW : leftW + ((u - 0.5) / 0.5) * rightW)
  for (let i = 0; i < strips; i++) {
    const u0 = i / strips
    const u1 = (i + 1) / strips
    const t = (u0 + u1) - 1 // -1 à gauche, +1 à droite
    const hf = 1 - a * 0.5 * t
    const dh = targetH * hf
    const dx0 = xAt(u0)
    const dx1 = xAt(u1)
    o.drawImage(
      frame,
      u0 * srcW,
      0,
      (u1 - u0) * srcW,
      srcH,
      dx0,
      bridgeY - targetH * BRIDGE_RATIO * hf,
      dx1 - dx0 + 0.6, // léger chevauchement pour éviter les fines lignes entre bandes
      dh,
    )
  }
  return { canvas: out, bridgeX: leftW, bridgeY }
}

function fwOr(n: number): number {
  return Math.max(1, n)
}

export interface PreparedLiveFrame {
  canvas: HTMLCanvasElement
  width: number
  height: number
}

const preparedLiveFrameCache = new Map<string, PreparedLiveFrame>()

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Impossible de charger la monture.'))
    img.src = src
  })
}

/**
 * Charge et prépare une fois une monture PNG transparente pour le Miroir en direct (30 FPS, 0 FCFA).
 */
export async function loadPreparedTryOnFrame(
  framePngUrl: string,
  frameType: 'Vue' | 'Soleil' | 'Photogray' = 'Vue',
): Promise<PreparedLiveFrame> {
  const cacheKey = `${framePngUrl}::${frameType}`
  const existing = preparedLiveFrameCache.get(cacheKey)
  if (existing) return existing

  const frameImg = await loadImageElement(framePngUrl)
  const fw = fwOr(frameImg.naturalWidth)
  const fh = fwOr(frameImg.naturalHeight)
  const probe = document.createElement('canvas')
  probe.width = fw
  probe.height = fh
  const pCtx = probe.getContext('2d')

  let cropX = 0
  let cropY = 0
  let cropW = fw
  let cropH = fh
  if (pCtx) {
    pCtx.drawImage(frameImg, 0, 0)
    const { data } = pCtx.getImageData(0, 0, fw, fh)
    let minX = fw
    let minY = fh
    let maxX = 0
    let maxY = 0
    for (let y = 0; y < fh; y += 2) {
      for (let x = 0; x < fw; x += 2) {
        if (data[(y * fw + x) * 4 + 3] > 28) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }
    if (maxX > minX && maxY > minY) {
      cropX = Math.max(0, minX - 2)
      cropY = Math.max(0, minY - 2)
      cropW = Math.min(fw - cropX, maxX - minX + 4)
      cropH = Math.min(fh - cropY, maxY - minY + 4)
    }
  }

  const canvas = prepareLensFilteredFrameCanvas(frameImg, cropX, cropY, cropW, cropH, frameType)
  const result: PreparedLiveFrame = { canvas, width: cropW, height: cropH }
  preparedLiveFrameCache.set(cacheKey, result)
  return result
}

export interface SmoothedMirrorPose {
  anchorX: number
  anchorY: number
  targetW: number
  rollRad: number
  yawRatio: number
  yawRad: number
}

/**
 * Pose la monture en temps réel sur un canvas vidéo (Miroir en direct, style Le Petit Lunetier)
 * avec lissage anti-tremblement, branches 3D vers les tempes, placement naturel sous les sourcils
 * et ombres de contact réalistes sur le nez et les joues.
 */
export function drawLiveMirrorFrame(
  ctx: CanvasRenderingContext2D,
  prepared: PreparedLiveFrame,
  metrics: FaceMetrics,
  frameWidthMm: number,
  prevPose?: SmoothedMirrorPose | null,
  templeColor = '#1e1c1a',
  ambientBrightness = 1.0,
): SmoothedMirrorPose {
  const eyeMidY = (metrics.leftEyeY + metrics.rightEyeY) / 2
  const rawAnchorX = metrics.noseTopX * 0.3 + metrics.noseSaddleX * 0.7
  // Placement naturel : le pont repose sur le nez et le haut de la monture reste sous les sourcils
  const rawAnchorY = metrics.noseSaddleY * 0.38 + eyeMidY * 0.62 + metrics.ipdPx * 0.24
  const sizeRatio = Math.max(0.92, Math.min(1.06, frameWidthMm / 138))
  // Largeur fidèle aux tempes (évite l'effet monture trop large qui flotte)
  const rawTargetW = metrics.faceWidthPx * 0.91 * sizeRatio

  // Lissage temporel fluide (EMA) pour un maintien physique naturel sans micro-tremblements
  const alpha = 0.42
  const pose: SmoothedMirrorPose = prevPose
    ? {
        anchorX: prevPose.anchorX + (rawAnchorX - prevPose.anchorX) * alpha,
        anchorY: prevPose.anchorY + (rawAnchorY - prevPose.anchorY) * alpha,
        targetW: prevPose.targetW + (rawTargetW - prevPose.targetW) * alpha,
        rollRad: prevPose.rollRad + (metrics.rollRad - prevPose.rollRad) * alpha,
        yawRatio: prevPose.yawRatio + (metrics.yawRatio - prevPose.yawRatio) * alpha,
        yawRad: prevPose.yawRad + (metrics.yawRad - prevPose.yawRad) * alpha,
      }
    : {
        anchorX: rawAnchorX,
        anchorY: rawAnchorY,
        targetW: rawTargetW,
        rollRad: metrics.rollRad,
        yawRatio: metrics.yawRatio,
        yawRad: metrics.yawRad,
      }

  const targetH = pose.targetW * (prepared.height / Math.max(1, prepared.width))
  const warped = warpFrameForHeadTurn(
    prepared.canvas,
    prepared.width,
    prepared.height,
    pose.targetW,
    targetH,
    pose.yawRatio,
    pose.yawRad,
  )

  ctx.save()
  ctx.translate(pose.anchorX, pose.anchorY)
  ctx.rotate(pose.rollRad)

  // 0. Branches discrètes en perspective 3D (qui filent vers les tempes quand on tourne la tête)
  const hingeY = -warped.bridgeY + targetH * 0.28
  const leftEdgeX = -warped.bridgeX + pose.targetW * 0.03
  const rightEdgeX = warped.canvas.width - warped.bridgeX - pose.targetW * 0.03
  const templeThick = Math.max(2.2, pose.targetW * 0.022)
  const turn = Math.max(-1, Math.min(1, pose.yawRatio * 2.4))

  // Branche gauche (plus visible quand la tête tourne vers la droite)
  const leftTempleLen = pose.targetW * (0.14 + Math.max(0, turn) * 0.14)
  ctx.save()
  ctx.strokeStyle = templeColor
  ctx.lineWidth = templeThick
  ctx.lineCap = 'round'
  ctx.globalAlpha = Math.max(0.28, 0.72 + turn * 0.22)
  ctx.beginPath()
  ctx.moveTo(leftEdgeX, hingeY)
  ctx.quadraticCurveTo(
    leftEdgeX - leftTempleLen * 0.5,
    hingeY - targetH * 0.04,
    leftEdgeX - leftTempleLen,
    hingeY + targetH * 0.02,
  )
  ctx.stroke()
  ctx.restore()

  // Branche droite (plus visible quand la tête tourne vers la gauche)
  const rightTempleLen = pose.targetW * (0.14 + Math.max(0, -turn) * 0.14)
  ctx.save()
  ctx.strokeStyle = templeColor
  ctx.lineWidth = templeThick
  ctx.lineCap = 'round'
  ctx.globalAlpha = Math.max(0.28, 0.72 - turn * 0.22)
  ctx.beginPath()
  ctx.moveTo(rightEdgeX, hingeY)
  ctx.quadraticCurveTo(
    rightEdgeX + rightTempleLen * 0.5,
    hingeY - targetH * 0.04,
    rightEdgeX + rightTempleLen,
    hingeY + targetH * 0.02,
  )
  ctx.stroke()
  ctx.restore()

  // 1. Ombre de contact douce sur l'arête du nez (ancre visuellement les lunettes sur la peau)
  const noseShadow = ctx.createRadialGradient(
    0,
    -targetH * 0.02,
    pose.targetW * 0.01,
    0,
    targetH * 0.05,
    pose.targetW * 0.12,
  )
  noseShadow.addColorStop(0, 'rgba(18, 10, 5, 0.32)')
  noseShadow.addColorStop(1, 'rgba(18, 10, 5, 0)')
  ctx.fillStyle = noseShadow
  ctx.beginPath()
  ctx.ellipse(0, targetH * 0.04, pose.targetW * 0.11, targetH * 0.12, 0, 0, Math.PI * 2)
  ctx.fill()

  // 2. Ombre douce portée sous le bas de la monture sur les pommettes
  ctx.save()
  ctx.globalAlpha = 0.26
  ctx.filter = `blur(${Math.max(3, Math.round(pose.targetW * 0.016))}px) brightness(0.12)`
  ctx.drawImage(warped.canvas, -warped.bridgeX, -warped.bridgeY + Math.max(3, targetH * 0.08))
  ctx.restore()

  // 3. Pose de la monture HD adaptée à la luminosité réelle de la webcam
  const safeBrightness = Math.max(0.76, Math.min(1.18, ambientBrightness))
  ctx.filter = `brightness(${safeBrightness.toFixed(2)}) contrast(0.99) saturate(0.96)`
  ctx.shadowColor = 'rgba(16, 10, 6, 0.26)'
  ctx.shadowBlur = Math.max(3, pose.targetW * 0.014)
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = Math.max(2, targetH * 0.032)
  ctx.drawImage(warped.canvas, -warped.bridgeX, -warped.bridgeY)
  ctx.restore()

  return pose
}
