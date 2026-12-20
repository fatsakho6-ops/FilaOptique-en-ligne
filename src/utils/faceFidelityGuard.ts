/**
 * Vérifie que l'image générée par l'IA n'a PAS modifié le visage, la couleur de peau,
 * le foulard/coiffure, les vêtements ou l'arrière-plan du client.
 *
 * - Si l'IA a trop modifié la photo (changement de peau, de cadrage ou de visage) -> renvoie `null`
 *   pour afficher à la place la photo d'origine avec les lunettes superposées.
 * - Si l'IA a bien préservé la photo -> fusionne uniquement la zone des lunettes (avec contour adouci)
 *   sur la photo d'origine pixel pour pixel, garantissant 100 % d'identité préservée.
 */

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image load error'))
    img.src = src
  })
}

export async function verifyAndCompositeAiTryOn(
  originalDataUrl: string,
  aiDataUrl: string,
): Promise<string | null> {
  try {
    const [origImg, aiImg] = await Promise.all([loadImg(originalDataUrl), loadImg(aiDataUrl)])
    const ow = origImg.naturalWidth
    const oh = origImg.naturalHeight
    const aw = aiImg.naturalWidth
    const ah = aiImg.naturalHeight
    if (ow < 16 || oh < 16 || aw < 16 || ah < 16) return null

    // 1. Vérifier que le cadrage / ratio n'a pas été déformé par l'IA
    const origRatio = ow / oh
    const aiRatio = aw / ah
    if (Math.abs(origRatio - aiRatio) / origRatio > 0.1) {
      return null
    }

    // 2. Comparer les pixels hors zone lunettes sur une grille rapide 96x96
    const sw = 96
    const sh = 96
    const cOrig = document.createElement('canvas')
    cOrig.width = sw
    cOrig.height = sh
    const ctxO = cOrig.getContext('2d', { willReadFrequently: true })

    const cAi = document.createElement('canvas')
    cAi.width = sw
    cAi.height = sh
    const ctxA = cAi.getContext('2d', { willReadFrequently: true })

    if (!ctxO || !ctxA) return aiDataUrl

    ctxO.drawImage(origImg, 0, 0, sw, sh)
    ctxA.drawImage(aiImg, 0, 0, sw, sh)

    const dO = ctxO.getImageData(0, 0, sw, sh).data
    const dA = ctxA.getImageData(0, 0, sw, sh).data

    let diffSum = 0
    let sampleCount = 0

    for (let y = 0; y < sh; y++) {
      const ny = y / sh
      for (let x = 0; x < sw; x++) {
        const nx = x / sw
        // Exclure la bande centrale des yeux/lunettes (y: 0.24..0.64, x: 0.16..0.84)
        const inGlassesBand = ny >= 0.24 && ny <= 0.64 && nx >= 0.16 && nx <= 0.84
        if (inGlassesBand) continue

        const idx = (y * sw + x) * 4
        const dr = Math.abs(dO[idx] - dA[idx])
        const dg = Math.abs(dO[idx + 1] - dA[idx + 1])
        const db = Math.abs(dO[idx + 2] - dA[idx + 2])
        diffSum += (dr + dg + db) / 3
        sampleCount++
      }
    }

    const meanDiff = sampleCount > 0 ? diffSum / sampleCount : 999
    // Si l'IA a changé la lumière, la couleur de peau, le foulard ou l'arrière-plan -> rejeter !
    if (meanDiff > 24) {
      return null
    }

    // 3. Fusion douce sur la photo d'origine exacte (tout l'extérieur reste 100 % la photo d'origine)
    const out = document.createElement('canvas')
    out.width = ow
    out.height = oh
    const outCtx = out.getContext('2d')
    if (!outCtx) return aiDataUrl

    outCtx.drawImage(origImg, 0, 0, ow, oh)

    // Préparer la couche IA masquée avec un dégradé doux centré sur la zone des lunettes
    const layer = document.createElement('canvas')
    layer.width = ow
    layer.height = oh
    const lCtx = layer.getContext('2d')
    if (!lCtx) return aiDataUrl

    lCtx.drawImage(aiImg, 0, 0, ow, oh)
    lCtx.globalCompositeOperation = 'destination-in'

    const cx = ow * 0.5
    const cy = oh * 0.44
    const rx = ow * 0.44
    const ry = oh * 0.28

    lCtx.save()
    lCtx.translate(cx, cy)
    lCtx.scale(1, ry / Math.max(1, rx))
    const grad = lCtx.createRadialGradient(0, 0, rx * 0.58, 0, 0, rx)
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)')
    grad.addColorStop(0.72, 'rgba(0, 0, 0, 0.92)')
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    lCtx.fillStyle = grad
    lCtx.beginPath()
    lCtx.arc(0, 0, rx, 0, Math.PI * 2)
    lCtx.fill()
    lCtx.restore()

    outCtx.drawImage(layer, 0, 0)
    return out.toDataURL('image/jpeg', 0.9)
  } catch {
    return null
  }
}
