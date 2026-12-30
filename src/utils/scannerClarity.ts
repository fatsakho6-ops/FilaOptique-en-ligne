export interface ClarityReport {
  brightness: number
  sharpness: number
  isTooDark: boolean
  isOverexposed: boolean
  isBlurry: boolean
  isClear: boolean
  summary: string
}

/**
 * Fast real-time image quality analyzer (brightness + Laplacian edge sharpness)
 * used by both the Face Scanner (Essayage) and Document Scanner (Ordonnance).
 */
export function analyzeRegionClarity(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  mode: 'portrait' | 'document',
): ClarityReport {
  const cw = ctx.canvas.width
  const ch = ctx.canvas.height
  const x = Math.max(0, Math.min(cw - 4, Math.round(rx)))
  const y = Math.max(0, Math.min(ch - 4, Math.round(ry)))
  const w = Math.max(4, Math.min(cw - x, Math.round(rw)))
  const h = Math.max(4, Math.min(ch - y, Math.round(rh)))

  try {
    const data = ctx.getImageData(x, y, w, h).data
    // Stride sampling for <1ms live frame execution
    const step = Math.max(2, Math.floor(Math.min(w, h) / 72))
    let lumSum = 0
    let edgeSum = 0
    let samples = 0

    const getLum = (px: number, py: number) => {
      const idx = (py * w + px) * 4
      return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
    }

    for (let py = step; py < h - step; py += step) {
      for (let px = step; px < w - step; px += step) {
        const c = getLum(px, py)
        const lap = Math.abs(
          4 * c -
            getLum(px - step, py) -
            getLum(px + step, py) -
            getLum(px, py - step) -
            getLum(px, py + step),
        )
        lumSum += c
        edgeSum += lap
        samples++
      }
    }

    const brightness = samples > 0 ? lumSum / samples : 128
    const sharpness = samples > 0 ? edgeSum / samples : 12

    const minBright = mode === 'document' ? 78 : 62
    const minSharp = mode === 'document' ? 6.2 : 4.2

    const isTooDark = brightness < minBright
    const isOverexposed = brightness > 236
    const isBlurry = sharpness < minSharp
    const isClear = !isTooDark && !isOverexposed && !isBlurry

    let summary =
      mode === 'document'
        ? 'Document net et bien éclairé'
        : 'Image claire et nette'
    if (isTooDark) {
      summary = 'Éclairage trop faible - rapprochez-vous d\'une source lumineuse'
    } else if (isOverexposed) {
      summary = 'Trop de contre-jour - évitez la lumière directe derrière vous'
    } else if (isBlurry) {
      summary =
        mode === 'document'
          ? 'Image floue - stabilisez la caméra et faites la mise au point'
          : 'Image légèrement floue - restez immobile une seconde'
    }

    return {
      brightness,
      sharpness,
      isTooDark,
      isOverexposed,
      isBlurry,
      isClear,
      summary,
    }
  } catch {
    return {
      brightness: 128,
      sharpness: 12,
      isTooDark: false,
      isOverexposed: false,
      isBlurry: false,
      isClear: true,
      summary: 'Image claire',
    }
  }
}

/**
 * Enhances a captured HD camera snapshot like a scanner:
 * - 'portrait': gentle brightness/contrast clarity boost + crisp micro-sharpening preserving skin tones
 * - 'document': crisp white-paper normalization + legible text contrast + unsharp sharpening
 */
export function enhanceScannerCapture(
  source: HTMLCanvasElement,
  mode: 'portrait' | 'document',
): string {
  const w = source.width
  const h = source.height
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const ctx = out.getContext('2d', { willReadFrequently: true })
  if (!ctx) return source.toDataURL('image/jpeg', 0.94)

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // First pass: clean brightness & contrast lift
  ctx.save()
  ctx.filter =
    mode === 'document'
      ? 'contrast(1.24) brightness(1.06) saturate(0.75)'
      : 'contrast(1.06) brightness(1.04) saturate(1.03)'
  ctx.drawImage(source, 0, 0, w, h)
  ctx.restore()

  // Second pass: crisp unsharp mask (3x3 sharpening kernel) so text & face details are razor-sharp
  try {
    const imgData = ctx.getImageData(0, 0, w, h)
    const src = new Uint8ClampedArray(imgData.data)
    const dst = imgData.data
    const amount = mode === 'document' ? 0.58 : 0.26

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4
        for (let c = 0; c < 3; c++) {
          const center = src[idx + c]
          const blur =
            (src[idx - 4 + c] +
              src[idx + 4 + c] +
              src[idx - w * 4 + c] +
              src[idx + w * 4 + c]) *
            0.25
          const sharpened = center + (center - blur) * amount
          dst[idx + c] = Math.max(0, Math.min(255, Math.round(sharpened)))
        }
      }
    }

    ctx.putImageData(imgData, 0, 0)
  } catch {
    // Fallback cleanly to first-pass enhanced image if getImageData fails
  }

  return out.toDataURL('image/jpeg', 0.95)
}

/**
 * Draws ANY uploaded portrait photo (vertical, horizontal, square, close-up, wide)
 * cleanly inside the try-on stage WITHOUT cropping the forehead or clipping the glasses!
 * Uses a soft studio-blurred backdrop + razor-sharp full-frame centered portrait.
 */
export function drawSmartPortraitCanvas(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  mirrored: boolean,
  mode: 'contain-studio' | 'cover',
) {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  if (mode === 'cover') {
    const scale = Math.max(dstW / srcW, dstH / srcH)
    const drawW = srcW * scale
    const drawH = srcH * scale
    const dx = (dstW - drawW) / 2
    const dy = (dstH - drawH) / 2

    ctx.save()
    if (mirrored) {
      ctx.translate(dstW, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(source, dx, dy, drawW, drawH)
    ctx.restore()
    return
  }

  // Smart studio contain: never crops top/bottom of close-up or vertical photos!
  const coverScale = Math.max(dstW / srcW, dstH / srcH)
  const bgW = srcW * coverScale
  const bgH = srcH * coverScale
  const bgX = (dstW - bgW) / 2
  const bgY = (dstH - bgH) / 2

  ctx.save()
  if (mirrored) {
    ctx.translate(dstW, 0)
    ctx.scale(-1, 1)
  }
  ctx.filter = 'blur(18px) brightness(0.92)'
  ctx.drawImage(source, bgX, bgY, bgW, bgH)
  ctx.restore()

  // Subtle neutral veil over blurred sides so main portrait pops cleanly
  ctx.save()
  ctx.fillStyle = 'rgba(244, 245, 247, 0.22)'
  ctx.fillRect(0, 0, dstW, dstH)
  ctx.restore()

  const containScale = Math.min(dstW / srcW, dstH / srcH)
  const fgW = srcW * containScale
  const fgH = srcH * containScale
  const fgX = (dstW - fgW) / 2
  const fgY = (dstH - fgH) / 2

  ctx.save()
  if (mirrored) {
    ctx.translate(dstW, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(source, fgX, fgY, fgW, fgH)
  ctx.restore()
}
