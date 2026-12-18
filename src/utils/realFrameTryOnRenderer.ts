import type { FrameProduct } from '../data/accueilData'
import {
  DEFAULT_SCENE_LIGHTING,
  type FaceMetrics,
  type SceneLighting,
} from './faceTryOnEngine'
import type { ManualAdjustment } from './glassesRenderer'

const imageCache = new Map<string, HTMLImageElement | 'loading' | 'error'>()
const pendingListeners = new Map<string, Set<() => void>>()

export function invalidateTryOnImageCache(url?: string) {
  if (url) {
    imageCache.delete(url)
    pendingListeners.delete(url)
  } else {
    imageCache.clear()
    pendingListeners.clear()
  }
}

interface FrameAnalysis {
  lensMask: HTMLCanvasElement
  leftHingeYRatio: number
  rightHingeYRatio: number
  bridgeYRatio: number
  hasClearLenses: boolean
}

const analysisCache = new WeakMap<HTMLImageElement, FrameAnalysis>()

// Reusable offscreen work canvases so 60fps webcam rendering causes zero GC allocations
let frameWorkCanvas: HTMLCanvasElement | null = null
let lensWorkCanvas: HTMLCanvasElement | null = null
let shadowWorkCanvas: HTMLCanvasElement | null = null

function getWorkCanvas(
  existing: HTMLCanvasElement | null,
  w: number,
  h: number,
): HTMLCanvasElement {
  const canvas = existing ?? document.createElement('canvas')
  const cw = Math.max(16, Math.ceil(w))
  const ch = Math.max(16, Math.ceil(h))
  if (canvas.width !== cw) canvas.width = cw
  if (canvas.height !== ch) canvas.height = ch
  return canvas
}

export function preloadTryOnImage(url: string, onLoaded?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(url)
  if (existing instanceof HTMLImageElement) {
    return existing
  }
  if (existing === 'error') {
    return null
  }
  if (existing === 'loading') {
    if (onLoaded) {
      let set = pendingListeners.get(url)
      if (!set) {
        set = new Set()
        pendingListeners.set(url, set)
      }
      set.add(onLoaded)
    }
    return null
  }

  imageCache.set(url, 'loading')
  const set = new Set<() => void>()
  if (onLoaded) set.add(onLoaded)
  pendingListeners.set(url, set)

  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    imageCache.set(url, img)
    const callbacks = pendingListeners.get(url)
    pendingListeners.delete(url)
    callbacks?.forEach((cb) => cb())
  }
  img.onerror = () => {
    imageCache.set(url, 'error')
    pendingListeners.delete(url)
  }
  img.src = url
  return null
}

/**
 * Analyzes a transparent front-view eyewear PNG once and extracts:
 * 1. A pixel-exact interior lens alpha mask (for anti-reflective glass reflections that NEVER leak outside rims)
 * 2. Exact left & right hinge Y positions (so perspective temple arms connect cleanly to the hinges)
 * 3. Exact bridge Y position (for realistic nose-pad contact shadows)
 */
function analyzeFrameImage(img: HTMLImageElement): FrameAnalysis {
  const cached = analysisCache.get(img)
  if (cached) return cached

  const aw = 220
  const ah = Math.max(40, Math.round((img.naturalHeight / img.naturalWidth) * aw))

  const probe = document.createElement('canvas')
  probe.width = aw
  probe.height = ah
  const pCtx = probe.getContext('2d', { willReadFrequently: true })

  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = aw
  maskCanvas.height = ah
  const mCtx = maskCanvas.getContext('2d')

  let leftHingeYRatio = 0.28
  let rightHingeYRatio = 0.28
  let bridgeYRatio = 0.34
  let hasClearLenses = true

  if (pCtx && mCtx) {
    pCtx.drawImage(img, 0, 0, aw, ah)
    const imgData = pCtx.getImageData(0, 0, aw, ah)
    const px = imgData.data
    const total = aw * ah

    // 1. Detect outer hinge Y positions from leftmost/rightmost opaque pixels
    let lSum = 0
    let lCnt = 0
    let rSum = 0
    let rCnt = 0
    const edgeBand = Math.max(4, Math.round(aw * 0.035))
    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < edgeBand; x++) {
        if (px[(y * aw + x) * 4 + 3] > 90) {
          lSum += y
          lCnt++
        }
        const rx = aw - 1 - x
        if (px[(y * aw + rx) * 4 + 3] > 90) {
          rSum += y
          rCnt++
        }
      }
    }
    if (lCnt > 0) leftHingeYRatio = Math.max(0.14, Math.min(0.55, lSum / lCnt / ah))
    if (rCnt > 0) rightHingeYRatio = Math.max(0.14, Math.min(0.55, rSum / rCnt / ah))

    // Detect central bridge Y
    let bSum = 0
    let bCnt = 0
    const midStart = Math.round(aw * 0.46)
    const midEnd = Math.round(aw * 0.54)
    for (let y = 0; y < Math.round(ah * 0.65); y++) {
      for (let x = midStart; x <= midEnd; x++) {
        if (px[(y * aw + x) * 4 + 3] > 110) {
          bSum += y
          bCnt++
        }
      }
    }
    if (bCnt > 0) bridgeYRatio = Math.max(0.18, Math.min(0.52, bSum / bCnt / ah))

    // 2. Flood-fill exterior transparent pixels starting from all 4 borders
    const exterior = new Uint8Array(total)
    const queue = new Int32Array(total)
    let qHead = 0
    let qTail = 0

    const tryEnqueue = (idx: number) => {
      if (exterior[idx]) return
      if (px[idx * 4 + 3] < 45) {
        exterior[idx] = 1
        queue[qTail++] = idx
      }
    }

    for (let x = 0; x < aw; x++) {
      tryEnqueue(x)
      tryEnqueue((ah - 1) * aw + x)
    }
    for (let y = 0; y < ah; y++) {
      tryEnqueue(y * aw)
      tryEnqueue(y * aw + (aw - 1))
    }

    while (qHead < qTail) {
      const idx = queue[qHead++]
      const x = idx % aw
      const y = (idx - x) / aw
      if (x > 0) tryEnqueue(idx - 1)
      if (x < aw - 1) tryEnqueue(idx + 1)
      if (y > 0) tryEnqueue(idx - aw)
      if (y < ah - 1) tryEnqueue(idx + aw)
    }

    // Count enclosed transparent pixels (= clear/semi-clear optical lens interiors!)
    const maskData = mCtx.createImageData(aw, ah)
    const md = maskData.data
    let interiorTransparent = 0

    for (let i = 0; i < total; i++) {
      if (!exterior[i] && px[i * 4 + 3] < 165) {
        interiorTransparent++
        const o = i * 4
        md[o] = 255
        md[o + 1] = 255
        md[o + 2] = 255
        md[o + 3] = 255
      }
    }

    if (interiorTransparent > total * 0.08) {
      hasClearLenses = true
      mCtx.putImageData(maskData, 0, 0)
    } else {
      // Dark/opaque sunglasses: build interior mask by eroding the non-exterior silhouette inward
      hasClearLenses = false
      const padX = Math.max(6, Math.round(aw * 0.055))
      const padY = Math.max(5, Math.round(ah * 0.11))
      const bridgeHalf = Math.round(aw * 0.065)
      const cx = Math.round(aw * 0.5)

      for (let y = padY; y < ah - padY; y++) {
        for (let x = padX; x < aw - padX; x++) {
          if (Math.abs(x - cx) < bridgeHalf) continue
          // Ensure surrounding neighborhood is also inside the silhouette (not exterior)
          if (
            !exterior[y * aw + x] &&
            !exterior[(y - padY) * aw + x] &&
            !exterior[(y + padY) * aw + x] &&
            !exterior[y * aw + (x - padX)] &&
            !exterior[y * aw + (x + padX)]
          ) {
            const o = (y * aw + x) * 4
            md[o] = 255
            md[o + 1] = 255
            md[o + 2] = 255
            md[o + 3] = 255
          }
        }
      }
      mCtx.putImageData(maskData, 0, 0)
    }
  }

  const result: FrameAnalysis = {
    lensMask: maskCanvas,
    leftHingeYRatio,
    rightHingeYRatio,
    bridgeYRatio,
    hasClearLenses,
  }
  analysisCache.set(img, result)
  return result
}

/**
 * Draws realistic perspective temple arms (branches) extending from the outer hinges
 * back toward the user's real temples, fading organically behind the head/hair/hijab.
 */
function drawPerspectiveTempleArms(
  ctx: CanvasRenderingContext2D,
  metrics: FaceMetrics,
  frame: FrameProduct,
  analysis: FrameAnalysis,
  targetWidth: number,
  targetHeight: number,
  drawX: number,
  drawY: number,
  rollAngle: number,
  yawCos: number,
  originX: number,
  originY: number,
  lighting: SceneLighting,
) {
  const cosR = Math.cos(rollAngle)
  const sinR = Math.sin(rollAngle)

  const localToWorld = (lx: number, ly: number) => {
    const sx = lx * yawCos
    return {
      x: originX + sx * cosR - ly * sinR,
      y: originY + sx * sinR + ly * cosR,
    }
  }

  const leftHinge = localToWorld(
    drawX + targetWidth * 0.025,
    drawY + targetHeight * analysis.leftHingeYRatio,
  )
  const rightHinge = localToWorld(
    drawX + targetWidth * 0.975,
    drawY + targetHeight * analysis.rightHingeYRatio,
  )

  const armThickness = Math.max(
    1.8,
    Math.min(5.2, frame.optical.rimThickness * metrics.pxPerMm * 0.95),
  )

  const drawSingleArm = (
    hinge: { x: number; y: number },
    templeX: number,
    templeY: number,
    side: -1 | 1,
  ) => {
    // 3D head orientation occlusion (yaw): hide far-side temple arm once head turns away
    const yawVisibility =
      side === -1 ? 0.78 + metrics.yawRad * 1.15 : 0.78 - metrics.yawRad * 1.15
    if (yawVisibility < 0.14) return
    const sideTurnFactor = Math.max(0.15, Math.min(1.0, yawVisibility))

    // Anchor target right at the user's real MediaPipe temple landmark (234 / 454),
    // stopping strictly at the ear / hair / headscarf occlusion boundary!
    const contour = side === -1 ? metrics.leftTempleContour : metrics.rightTempleContour
    const outerBoundaryX =
      contour.length > 0
        ? side === -1
          ? Math.min(...contour.map((p) => p.x))
          : Math.max(...contour.map((p) => p.x))
        : templeX

    const targetX = outerBoundaryX - side * metrics.faceWidthPx * 0.012
    const targetY = templeY - metrics.ipdPx * 0.045

    const dx = targetX - hinge.x
    const dy = targetY - hinge.y
    const dist = Math.hypot(dx, dy)
    if (dist < 2.5) return

    // Clamp arm reach so it stops cleanly behind the temple/ear/hijab contour
    const maxLen = Math.min(dist, targetWidth * 0.14 * sideTurnFactor + metrics.ipdPx * 0.05)
    const ux = dx / dist
    const uy = dy / dist
    const endX = hinge.x + ux * maxLen
    const endY = hinge.y + uy * maxLen

    // Clip strictly inside the visible face-side plane bounded by the temple contour (234/454)
    // so the rear portion of the temple arm is automatically masked behind ears/hair/hijab!
    ctx.save()
    ctx.beginPath()
    if (side === -1) {
      ctx.rect(outerBoundaryX - 2, 0, ctx.canvas.width - (outerBoundaryX - 2), ctx.canvas.height)
    } else {
      ctx.rect(0, 0, outerBoundaryX + 2, ctx.canvas.height)
    }
    ctx.clip()

    // 1. Soft warm skin shadow directly beneath the temple arm
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    const shGrad = ctx.createLinearGradient(hinge.x, hinge.y, endX, endY)
    shGrad.addColorStop(
      0,
      `rgba(${lighting.shadowR}, ${lighting.shadowG}, ${lighting.shadowB}, 0.28)`,
    )
    shGrad.addColorStop(
      1,
      `rgba(${lighting.shadowR}, ${lighting.shadowG}, ${lighting.shadowB}, 0)`,
    )
    ctx.strokeStyle = shGrad
    ctx.lineWidth = armThickness * 1.45
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(hinge.x, hinge.y + armThickness * 0.65)
    ctx.lineTo(endX, endY + armThickness * 0.85)
    ctx.stroke()
    ctx.restore()

    // 2. Sculpted temple arm fading smoothly as it tucks behind the ear/hair/hijab
    ctx.save()
    const armGrad = ctx.createLinearGradient(hinge.x, hinge.y, endX, endY)
    armGrad.addColorStop(0, frame.optical.rimColor)
    armGrad.addColorStop(0.6, frame.optical.templeAccentColor || frame.optical.rimColor)
    armGrad.addColorStop(1, 'rgba(20, 20, 20, 0)')

    ctx.strokeStyle = armGrad
    ctx.lineWidth = armThickness
    ctx.lineCap = 'round'
    ctx.globalAlpha = Math.min(0.9, 0.7 * sideTurnFactor + 0.2)
    ctx.beginPath()
    ctx.moveTo(hinge.x, hinge.y)
    ctx.lineTo(endX, endY)
    ctx.stroke()

    // Subtle metallic specular line along top edge of arm
    ctx.strokeStyle = `rgba(${lighting.ambientR}, ${lighting.ambientG}, ${lighting.ambientB}, 0.26)`
    ctx.lineWidth = Math.max(0.8, armThickness * 0.26)
    ctx.beginPath()
    ctx.moveTo(hinge.x, hinge.y - armThickness * 0.2)
    ctx.lineTo(hinge.x + ux * maxLen * 0.72, hinge.y + uy * maxLen * 0.72 - armThickness * 0.2)
    ctx.stroke()
    ctx.restore()

    ctx.restore()
  }

  drawSingleArm(leftHinge, metrics.leftTempleX, metrics.leftTempleY, -1)
  drawSingleArm(rightHinge, metrics.rightTempleX, metrics.rightTempleY, 1)
}

/**
 * Draws realistic anti-reflective glass reflections & subtle optical sheen strictly inside
 * the pixel-exact lens mask of the chosen frame.
 */
function drawRealisticGlassReflections(
  ctx: CanvasRenderingContext2D,
  analysis: FrameAnalysis,
  frame: FrameProduct,
  metrics: FaceMetrics,
  drawX: number,
  drawY: number,
  targetWidth: number,
  targetHeight: number,
  lighting: SceneLighting,
) {
  const lw = Math.min(480, Math.max(120, Math.round(targetWidth)))
  const lh = Math.max(48, Math.round(targetHeight * (lw / Math.max(1, targetWidth))))
  lensWorkCanvas = getWorkCanvas(lensWorkCanvas, lw, lh)
  const lCtx = lensWorkCanvas.getContext('2d')
  if (!lCtx) return

  lCtx.clearRect(0, 0, lw, lh)

  // Draw the pixel-exact interior lens mask first
  lCtx.globalCompositeOperation = 'source-over'
  lCtx.drawImage(analysis.lensMask, 0, 0, lw, lh)

  // Clip all glass effects strictly inside the two lenses
  lCtx.globalCompositeOperation = 'source-in'

  const isSunglasses = frame.type === 'Soleil'
  const shiftX = Math.sin(metrics.yawRad) * lw * 0.14
  const shiftY = Math.sin(metrics.pitchRad) * lh * 0.18

  // 1. Ultra-subtle base glass presence so lenses feel like real curved optical glass
  const baseGrad = lCtx.createLinearGradient(0, 0, 0, lh)
  if (isSunglasses) {
    baseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.10)')
    baseGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)')
    baseGrad.addColorStop(1, 'rgba(255, 255, 255, 0.08)')
  } else {
    baseGrad.addColorStop(0, 'rgba(235, 246, 255, 0.055)')
    baseGrad.addColorStop(0.55, 'rgba(220, 238, 252, 0.015)')
    baseGrad.addColorStop(1, 'rgba(255, 255, 255, 0.045)')
  }
  lCtx.fillStyle = baseGrad
  lCtx.fillRect(0, 0, lw, lh)

  // 2. Soft curved window/screen specular light band across both lenses (glides as head moves!)
  const drawLensSheen = (cx: number, cy: number, rx: number, ry: number, intensity: number) => {
    lCtx.save()
    lCtx.translate(cx + shiftX * 0.55, cy + shiftY * 0.45)
    lCtx.rotate(-0.34)
    const sheen = lCtx.createLinearGradient(-rx, -ry, rx * 0.65, ry * 0.55)
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0)')
    sheen.addColorStop(
      0.34,
      `rgba(${lighting.ambientR}, ${lighting.ambientG}, ${lighting.ambientB}, ${(0.17 * intensity).toFixed(3)})`,
    )
    sheen.addColorStop(
      0.46,
      `rgba(255, 255, 255, ${(0.24 * intensity).toFixed(3)})`,
    )
    sheen.addColorStop(
      0.62,
      `rgba(${lighting.ambientR}, ${lighting.ambientG}, ${lighting.ambientB}, ${(0.07 * intensity).toFixed(3)})`,
    )
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)')
    lCtx.fillStyle = sheen
    lCtx.fillRect(-rx * 1.4, -ry * 1.4, rx * 2.8, ry * 2.8)
    lCtx.restore()
  }

  const sheenBoost = Math.max(0.75, Math.min(1.25, lighting.brightness))
  drawLensSheen(lw * 0.26, lh * 0.44, lw * 0.19, lh * 0.42, (isSunglasses ? 0.95 : 0.72) * sheenBoost)
  drawLensSheen(lw * 0.74, lh * 0.44, lw * 0.19, lh * 0.42, (isSunglasses ? 1.05 : 0.84) * sheenBoost)

  // 3. Signature real-world optical anti-reflective green/emerald coating glare (like real glasses!)
  if (!isSunglasses) {
    // Primary soft emerald-mint anti-reflet patch on outer upper quadrant of right lens
    const arX = lw * 0.78 + shiftX * 0.7
    const arY = lh * 0.38 + shiftY * 0.55
    const arRad = lw * 0.145
    const arGrad = lCtx.createRadialGradient(arX, arY, arRad * 0.08, arX, arY, arRad)
    arGrad.addColorStop(0, `rgba(115, 252, 162, ${(0.22 * sheenBoost).toFixed(3)})`)
    arGrad.addColorStop(0.45, `rgba(92, 232, 168, ${(0.11 * sheenBoost).toFixed(3)})`)
    arGrad.addColorStop(1, 'rgba(92, 232, 168, 0)')
    lCtx.fillStyle = arGrad
    lCtx.fillRect(0, 0, lw, lh)

    // Softer secondary anti-reflet whisper on the left lens outer edge
    const ar2X = lw * 0.21 + shiftX * 0.6
    const ar2Y = lh * 0.34 + shiftY * 0.5
    const ar2Rad = lw * 0.11
    const ar2Grad = lCtx.createRadialGradient(ar2X, ar2Y, ar2Rad * 0.1, ar2X, ar2Y, ar2Rad)
    ar2Grad.addColorStop(0, `rgba(130, 245, 195, ${(0.12 * sheenBoost).toFixed(3)})`)
    ar2Grad.addColorStop(0.6, `rgba(110, 225, 190, ${(0.04 * sheenBoost).toFixed(3)})`)
    ar2Grad.addColorStop(1, 'rgba(110, 225, 190, 0)')
    lCtx.fillStyle = ar2Grad
    lCtx.fillRect(0, 0, lw, lh)
  }

  lCtx.globalCompositeOperation = 'source-over'

  // Composite glass reflections smoothly with 'screen' blend mode so eyes behind stay crisp & natural
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = isSunglasses ? 0.85 : 0.92
  ctx.drawImage(lensWorkCanvas, drawX, drawY, targetWidth, targetHeight)
  ctx.restore()
}

/**
 * Draws a REAL photorealistic transparent front-view PNG of the actual eyewear frame
 * onto the user's face with human-grade realism:
 * - Perspective temple arms extending back to the user's temples & tucking naturally behind the face
 * - Warm skin-toned multi-layer contact shadows (multiply blend mode) on nose bridge & cheeks
 * - Pixel-exact curved optical glass lenses with anti-reflective green sheen & dynamic window reflection
 * - Ambient room color-temperature & camera focus matching (eliminates flat pasted sticker look)
 */
export function drawRealPhotoGlasses(
  ctx: CanvasRenderingContext2D,
  metrics: FaceMetrics,
  frame: FrameProduct,
  img: HTMLImageElement,
  adjustment: ManualAdjustment,
  lighting: SceneLighting = DEFAULT_SCENE_LIGHTING,
) {
  if (!img.naturalWidth || !img.naturalHeight) return

  const analysis = analyzeFrameImage(img)

  // Tightly cropped transparent PNG: width == exact physical outer frameWidthMm!
  const targetWidth = frame.optical.frameWidthMm * metrics.pxPerMm * adjustment.scale
  const aspect = img.naturalHeight / img.naturalWidth
  const targetHeight = targetWidth * aspect

  // Subtle 3D head-turn (yaw) and head-tilt (pitch) perspective foreshortening
  const yawCos = Math.max(0.74, Math.cos(metrics.yawRad * 0.92))
  const pitchCos = Math.max(0.86, Math.cos(metrics.pitchRad * 0.65))
  const rollAngle = metrics.rollRad + (adjustment.tiltDeg * Math.PI) / 180

  // Optical vertical alignment: nose bridge sits comfortably on nasal bone below brows
  const drawX = -targetWidth * 0.5
  const drawY = -targetHeight * 0.42

  // Subtle horizontal shift with yaw so bridge hugs the nose when turning
  const yawShiftX = Math.sin(metrics.yawRad) * targetWidth * 0.042
  const originX = metrics.bridgeX + yawShiftX
  const originY = metrics.bridgeY + adjustment.offsetY

  // LAYER 1: Perspective temple arms (branches) going back to the user's real temples
  drawPerspectiveTempleArms(
    ctx,
    metrics,
    frame,
    analysis,
    targetWidth,
    targetHeight,
    drawX,
    drawY,
    rollAngle,
    yawCos,
    originX,
    originY,
    lighting,
  )

  ctx.save()
  ctx.translate(originX, originY)
  ctx.rotate(rollAngle)
  ctx.scale(yawCos, pitchCos)

  // LAYER 2A: Warm skin-tinted diffused cheek & under-rim shadow (multiply keeps real skin texture!)
  const sw = Math.min(440, Math.max(120, Math.round(targetWidth)))
  const sh = Math.max(48, Math.round(targetHeight * (sw / Math.max(1, targetWidth))))
  shadowWorkCanvas = getWorkCanvas(shadowWorkCanvas, sw, sh)
  const sCtx = shadowWorkCanvas.getContext('2d')
  if (sCtx) {
    sCtx.clearRect(0, 0, sw, sh)
    sCtx.globalCompositeOperation = 'source-over'
    sCtx.drawImage(img, 0, 0, sw, sh)
    sCtx.globalCompositeOperation = 'source-in'
    sCtx.fillStyle = `rgb(${lighting.shadowR}, ${lighting.shadowG}, ${lighting.shadowB})`
    sCtx.fillRect(0, 0, sw, sh)
    sCtx.globalCompositeOperation = 'source-over'

    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    // Adapt drop-shadow intensity dynamically to ambient room brightness
    const shadowAlpha = Math.max(0.18, Math.min(0.32, 0.16 + lighting.brightness * 0.11))
    ctx.globalAlpha = shadowAlpha
    ctx.filter = `blur(${Math.max(2.8, targetWidth * 0.018).toFixed(1)}px)`
    ctx.translate(
      Math.sin(metrics.yawRad) * targetWidth * 0.012,
      Math.max(2.8, targetHeight * 0.058),
    )
    ctx.drawImage(shadowWorkCanvas, drawX, drawY, targetWidth, targetHeight)
    ctx.restore()
  }

  // LAYER 2B: Tight grounded nose-bridge & nose-pad contact shadows (anchors glasses onto the nose!)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  const bridgeLocalY = drawY + targetHeight * analysis.bridgeYRatio
  const padSpreadX = targetWidth * 0.068
  const padSpreadY = targetHeight * 0.14
  const padRadius = targetWidth * 0.048

  for (const side of [-1, 1] as const) {
    const px = side * padSpreadX
    const py = bridgeLocalY + padSpreadY
    const padGrad = ctx.createRadialGradient(px, py, padRadius * 0.1, px, py, padRadius)
    padGrad.addColorStop(
      0,
      `rgba(${lighting.shadowR}, ${lighting.shadowG}, ${lighting.shadowB}, 0.34)`,
    )
    padGrad.addColorStop(
      0.55,
      `rgba(${lighting.shadowR}, ${lighting.shadowG}, ${lighting.shadowB}, 0.14)`,
    )
    padGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = padGrad
    ctx.beginPath()
    ctx.ellipse(px, py, padRadius * 0.85, padRadius * 1.35, side * -0.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  // LAYER 3: Curved optical glass lenses + green anti-reflet & soft window specular reflection
  drawRealisticGlassReflections(
    ctx,
    analysis,
    frame,
    metrics,
    drawX,
    drawY,
    targetWidth,
    targetHeight,
    lighting,
  )

  // LAYER 4: Real photorealistic frame PNG - RAZOR SHARP (zero blur) matched smoothly to room lighting
  const fw = Math.min(1000, Math.max(240, Math.round(targetWidth * 1.5)))
  const fh = Math.max(80, Math.round(targetHeight * (fw / Math.max(1, targetWidth))))
  frameWorkCanvas = getWorkCanvas(frameWorkCanvas, fw, fh)
  const fCtx = frameWorkCanvas.getContext('2d')

  if (fCtx) {
    fCtx.clearRect(0, 0, fw, fh)
    fCtx.imageSmoothingEnabled = true
    fCtx.imageSmoothingQuality = 'high'
    const clampedBrightness = Math.max(0.8, Math.min(1.14, lighting.brightness * 0.96))

    // Draw razor-sharp frame PNG at high resolution with zero blur
    fCtx.save()
    fCtx.filter = `brightness(${clampedBrightness.toFixed(2)}) contrast(1.04)`
    fCtx.drawImage(img, 0, 0, fw, fh)
    fCtx.restore()

    // Subtle ambient room color temperature blend so frame harmonizes with the scene
    fCtx.save()
    fCtx.globalCompositeOperation = 'source-atop'
    fCtx.fillStyle = `rgba(${lighting.ambientR}, ${lighting.ambientG}, ${lighting.ambientB}, 0.08)`
    fCtx.fillRect(0, 0, fw, fh)
    fCtx.restore()

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(frameWorkCanvas, drawX, drawY, targetWidth, targetHeight)
  } else {
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, drawX, drawY, targetWidth, targetHeight)
  }

  ctx.restore()
}
