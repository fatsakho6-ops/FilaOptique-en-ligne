import type { FrameShape, OpticalSpec } from '../data/accueilData'
import type { FaceMetrics } from './faceTryOnEngine'

export interface ManualAdjustment {
  offsetY: number // -25 to +25 px
  scale: number   // 0.85 to 1.15
  tiltDeg: number // -10 to +10 deg
}

export const DEFAULT_ADJUSTMENT: ManualAdjustment = {
  offsetY: 0,
  scale: 1,
  tiltDeg: 0,
}

/**
 * Traces a single lens path centered at (cx, cy) with given half-width (rx) and half-height (ry).
 * side = -1 for viewer-left lens, +1 for viewer-right lens.
 */
function traceLensPath(
  ctx: CanvasRenderingContext2D,
  shape: FrameShape,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  side: -1 | 1,
) {
  ctx.beginPath()

  switch (shape) {
    case 'ronde':
    case 'soleil-ronde': {
      ctx.ellipse(cx, cy, rx, ry * 0.96, 0, 0, Math.PI * 2)
      ctx.closePath()
      return
    }

    case 'hexagonale': {
      const s = side
      const pts: Array<[number, number]> = [
        [cx - s * rx * 0.88, cy - ry * 0.4],
        [cx - s * rx * 0.34, cy - ry * 0.92],
        [cx + s * rx * 0.56, cy - ry * 0.9],
        [cx + s * rx * 0.95, cy - ry * 0.28],
        [cx + s * rx * 0.78, cy + ry * 0.7],
        [cx - s * rx * 0.08, cy + ry * 0.95],
        [cx - s * rx * 0.86, cy + ry * 0.5],
      ]
      ctx.moveTo(
        (pts[pts.length - 1][0] + pts[0][0]) / 2,
        (pts[pts.length - 1][1] + pts[0][1]) / 2,
      )
      for (let i = 0; i < pts.length; i++) {
        const curr = pts[i]
        const next = pts[(i + 1) % pts.length]
        ctx.quadraticCurveTo(
          curr[0],
          curr[1],
          (curr[0] + next[0]) / 2,
          (curr[1] + next[1]) / 2,
        )
      }
      ctx.closePath()
      return
    }

    case 'oeil-de-chat': {
      const s = side
      ctx.moveTo(cx - s * rx * 0.84, cy - ry * 0.44)
      ctx.bezierCurveTo(
        cx - s * rx * 0.32,
        cy - ry * 0.88,
        cx + s * rx * 0.54,
        cy - ry * 1.04,
        cx + s * rx * 1.02,
        cy - ry * 0.74,
      )
      ctx.bezierCurveTo(
        cx + s * rx * 0.96,
        cy + ry * 0.16,
        cx + s * rx * 0.64,
        cy + ry * 0.86,
        cx + s * rx * 0.02,
        cy + ry * 0.9,
      )
      ctx.bezierCurveTo(
        cx - s * rx * 0.64,
        cy + ry * 0.9,
        cx - s * rx * 0.94,
        cy + ry * 0.24,
        cx - s * rx * 0.84,
        cy - ry * 0.44,
      )
      ctx.closePath()
      return
    }

    case 'papillon': {
      const s = side
      ctx.moveTo(cx - s * rx * 0.86, cy - ry * 0.5)
      ctx.bezierCurveTo(
        cx - s * rx * 0.34,
        cy - ry * 0.96,
        cx + s * rx * 0.6,
        cy - ry * 1.08,
        cx + s * rx * 1.04,
        cy - ry * 0.6,
      )
      ctx.bezierCurveTo(
        cx + s * rx * 1.0,
        cy + ry * 0.32,
        cx + s * rx * 0.66,
        cy + ry * 0.94,
        cx + s * rx * 0.04,
        cy + ry * 0.94,
      )
      ctx.bezierCurveTo(
        cx - s * rx * 0.66,
        cy + ry * 0.94,
        cx - s * rx * 0.96,
        cy + ry * 0.32,
        cx - s * rx * 0.86,
        cy - ry * 0.5,
      )
      ctx.closePath()
      return
    }

    case 'rectangulaire': {
      const r = Math.min(rx, ry) * 0.32
      const x = cx - rx
      const y = cy - ry * 0.76
      const w = rx * 2
      const h = ry * 1.52
      ctx.roundRect(x, y, w, h, [r, r, r * 1.3, r * 1.3])
      ctx.closePath()
      return
    }

    case 'soleil-carree': {
      const s = side
      ctx.moveTo(cx - s * rx * 0.88, cy - ry * 0.74)
      ctx.bezierCurveTo(
        cx - s * rx * 0.2,
        cy - ry * 0.88,
        cx + s * rx * 0.5,
        cy - ry * 0.88,
        cx + s * rx * 0.96,
        cy - ry * 0.7,
      )
      ctx.bezierCurveTo(
        cx + s * rx * 1.0,
        cy + ry * 0.16,
        cx + s * rx * 0.82,
        cy + ry * 0.86,
        cx + s * rx * 0.1,
        cy + ry * 0.9,
      )
      ctx.bezierCurveTo(
        cx - s * rx * 0.66,
        cy + ry * 0.9,
        cx - s * rx * 0.94,
        cy + ry * 0.28,
        cx - s * rx * 0.88,
        cy - ry * 0.74,
      )
      ctx.closePath()
      return
    }

    case 'carree':
    default: {
      const r = Math.min(rx, ry) * 0.38
      const x = cx - rx
      const y = cy - ry * 0.86
      const w = rx * 2
      const h = ry * 1.72
      ctx.roundRect(x, y, w, h, [r * 0.85, r * 0.85, r * 1.25, r * 1.25])
      ctx.closePath()
      return
    }
  }
}

/**
 * Draws realistic, sleek, properly proportioned optical glasses onto the face canvas.
 */
export function drawRealisticGlasses(
  ctx: CanvasRenderingContext2D,
  metrics: FaceMetrics,
  spec: OpticalSpec,
  adjustment: ManualAdjustment = DEFAULT_ADJUSTMENT,
) {
  // Exact real-world millimetric width mapped into canvas pixels
  const totalWidthPx = spec.frameWidthMm * metrics.pxPerMm * adjustment.scale
  const bridgeHalfWidth = totalWidthPx * 0.068
  const lensWidth = totalWidthPx * 0.412
  const rx = lensWidth * 0.5
  const heightFactor =
    spec.shape === 'rectangulaire'
      ? 0.62
      : spec.shape === 'ronde' || spec.shape === 'soleil-ronde'
        ? 0.88
        : spec.shape === 'papillon'
          ? 0.84
          : 0.78
  const ry = rx * heightFactor

  const leftCx = -(bridgeHalfWidth + rx)
  const rightCx = bridgeHalfWidth + rx
  const lensCy = ry * 0.12

  // Refined luxury optical rim thickness (sleek, never clunky)
  const strokePx = Math.max(1.8, (totalWidthPx / 102) * spec.rimThickness)
  const yawScaleX = Math.max(0.84, 1 - Math.abs(metrics.yawRatio) * 0.55)
  const rollAngle = metrics.rollRad + (adjustment.tiltDeg * Math.PI) / 180

  ctx.save()
  ctx.translate(metrics.bridgeX, metrics.bridgeY + adjustment.offsetY)
  ctx.rotate(rollAngle)
  ctx.scale(yawScaleX, 1)

  // 1. Soft natural skin contact shadow beneath the frame
  ctx.save()
  ctx.translate(0, strokePx * 0.85)
  ctx.globalAlpha = 0.22
  ctx.strokeStyle = 'rgba(20, 16, 18, 0.75)'
  ctx.lineWidth = strokePx * 1.3
  ctx.filter = `blur(${Math.max(2, strokePx * 0.9)}px)`
  for (const [cx, side] of [
    [leftCx, -1],
    [rightCx, 1],
  ] as Array<[number, -1 | 1]>) {
    traceLensPath(ctx, spec.shape, cx, lensCy, rx, ry, side)
    ctx.stroke()
  }
  ctx.restore()

  // 2. Subtle receding temple arms toward the ears
  const armY = lensCy - ry * 0.38
  const outerLeftX = leftCx - rx * 0.97
  const outerRightX = rightCx + rx * 0.97
  const templeLen = totalWidthPx * 0.065

  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = spec.rimColor
  ctx.lineWidth = Math.max(2, strokePx * 0.72)

  ctx.beginPath()
  ctx.moveTo(outerLeftX, armY)
  ctx.lineTo(outerLeftX - templeLen * (1 - metrics.yawRatio * 1.1), armY + ry * 0.06)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(outerRightX, armY)
  ctx.lineTo(outerRightX + templeLen * (1 + metrics.yawRatio * 1.1), armY + ry * 0.06)
  ctx.stroke()
  ctx.restore()

  // 3. Lenses (clear anti-reflective / UV sunglasses / photogray + crisp diagonal specular reflection)
  for (const [cx, side] of [
    [leftCx, -1],
    [rightCx, 1],
  ] as Array<[number, -1 | 1]>) {
    ctx.save()
    traceLensPath(ctx, spec.shape, cx, lensCy, rx, ry, side)
    ctx.clip()

    if (spec.lensGradientBottom) {
      const grad = ctx.createLinearGradient(cx, lensCy - ry, cx, lensCy + ry)
      grad.addColorStop(0, spec.lensTint)
      grad.addColorStop(1, spec.lensGradientBottom)
      ctx.fillStyle = grad
    } else {
      ctx.fillStyle = spec.lensTint
    }
    ctx.fillRect(cx - rx * 1.2, lensCy - ry * 1.2, rx * 2.4, ry * 2.4)

    // Subtle realistic diagonal glass specular sheen
    const sheenGrad = ctx.createLinearGradient(
      cx - rx * 0.9,
      lensCy - ry * 0.95,
      cx + rx * 0.55,
      lensCy + ry * 0.85,
    )
    sheenGrad.addColorStop(0, 'rgba(255,255,255,0)')
    sheenGrad.addColorStop(0.3, 'rgba(255,255,255,0.14)')
    sheenGrad.addColorStop(0.37, 'rgba(255,255,255,0.02)')
    sheenGrad.addColorStop(0.56, 'rgba(255,255,255,0.07)')
    sheenGrad.addColorStop(0.68, 'rgba(255,255,255,0)')
    ctx.fillStyle = sheenGrad
    ctx.fillRect(cx - rx * 1.2, lensCy - ry * 1.2, rx * 2.4, ry * 2.4)

    ctx.restore()
  }

  // 4. Translucent nose pads for thin metallic frames
  if (spec.rimThickness <= 1.8) {
    ctx.save()
    ctx.fillStyle = 'rgba(248, 244, 236, 0.52)'
    ctx.strokeStyle = 'rgba(180, 160, 120, 0.5)'
    ctx.lineWidth = 0.7
    for (const s of [-1, 1] as const) {
      ctx.beginPath()
      ctx.ellipse(
        s * (bridgeHalfWidth * 0.72),
        lensCy - ry * 0.04,
        strokePx * 0.75,
        strokePx * 1.45,
        s * 0.2,
        0,
        Math.PI * 2,
      )
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  // 5. Nose bridge arch
  ctx.save()
  ctx.strokeStyle = spec.bridgeColor
  ctx.lineWidth = Math.max(1.8, strokePx * 0.82)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-bridgeHalfWidth * 1.06, lensCy - ry * 0.22)
  ctx.quadraticCurveTo(0, lensCy - ry * 0.42, bridgeHalfWidth * 1.06, lensCy - ry * 0.22)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)'
  ctx.lineWidth = Math.max(0.7, strokePx * 0.16)
  ctx.beginPath()
  ctx.moveTo(-bridgeHalfWidth * 0.75, lensCy - ry * 0.26)
  ctx.quadraticCurveTo(0, lensCy - ry * 0.44, bridgeHalfWidth * 0.75, lensCy - ry * 0.26)
  ctx.stroke()
  ctx.restore()

  // 6. Rims (with tortoiseshell gradient & subtle inner bevel — no floating double outline)
  for (const [cx, side] of [
    [leftCx, -1],
    [rightCx, 1],
  ] as Array<[number, -1 | 1]>) {
    ctx.save()
    traceLensPath(ctx, spec.shape, cx, lensCy, rx, ry, side)
    if (spec.isTortoiseshell && spec.rimColorAlt) {
      const tortGrad = ctx.createLinearGradient(cx - rx, lensCy - ry, cx + rx, lensCy + ry)
      tortGrad.addColorStop(0, spec.rimColor)
      tortGrad.addColorStop(0.25, spec.rimColorAlt)
      tortGrad.addColorStop(0.52, spec.rimColor)
      tortGrad.addColorStop(0.78, spec.rimColorAlt)
      tortGrad.addColorStop(1, spec.rimColor)
      ctx.strokeStyle = tortGrad
    } else {
      ctx.strokeStyle = spec.rimColor
    }
    ctx.lineWidth = strokePx
    ctx.lineJoin = 'round'
    ctx.stroke()

    // Fine inner bevel reflection right along the rim edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
    ctx.lineWidth = Math.max(0.8, strokePx * 0.15)
    ctx.stroke()
    ctx.restore()

    // 7. Refined metallic hinge accent at outer temples
    const hingeX = cx + side * rx * 0.96
    const hingeY = lensCy - ry * 0.4
    ctx.save()
    ctx.fillStyle = spec.templeAccentColor
    ctx.beginPath()
    ctx.roundRect(
      hingeX - strokePx * 0.95,
      hingeY - strokePx * 0.28,
      strokePx * 1.9,
      strokePx * 0.56,
      strokePx * 0.25,
    )
    ctx.fill()

    if (spec.hasStrass) {
      ctx.fillStyle = '#ffffff'
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath()
        ctx.arc(hingeX + i * strokePx * 0.4, hingeY, strokePx * 0.16, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }

  ctx.restore()
}
