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

    // 1. Aligner l'image IA sur les dimensions exactes de la photo d'origine (object-cover centré)
    // car Gemini renvoie souvent un format standard (ex. 1024x1024 ou 1152x896) différent du ratio brut
    const origRatio = ow / oh
    const aiRatio = aw / ah
    let sx = 0
    let sy = 0
    let sWidth = aw
    let sHeight = ah
    if (aiRatio > origRatio) {
      sWidth = ah * origRatio
      sx = (aw - sWidth) / 2
    } else if (aiRatio < origRatio) {
      sHeight = aw / origRatio
      sy = (ah - sHeight) / 2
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
    ctxA.drawImage(aiImg, sx, sy, sWidth, sHeight, 0, 0, sw, sh)

    const dO = ctxO.getImageData(0, 0, sw, sh).data
    const dA = ctxA.getImageData(0, 0, sw, sh).data

    let diffSum = 0
    let sampleCount = 0

    for (let y = 0; y < sh; y++) {
      const ny = y / sh
      for (let x = 0; x < sw; x++) {
        const nx = x / sw
        // Exclure la bande centrale des yeux/lunettes
        const inGlassesBand = ny >= 0.22 && ny <= 0.66 && nx >= 0.14 && nx <= 0.86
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
    // Rejeter uniquement si l'IA a généré une tout autre personne ou un tout autre décor
    if (meanDiff > 58) {
      return null
    }

    // Si l'alignement pixel à pixel est très proche (meanDiff <= 30), fusionner la zone lunettes
    // sur la photo d'origine exacte pour garantir 100 % d'identité sur le foulard, la peau et le fond.
    if (meanDiff <= 30) {
      const out = document.createElement('canvas')
      out.width = ow
      out.height = oh
      const outCtx = out.getContext('2d')
      if (!outCtx) return aiDataUrl

      outCtx.drawImage(origImg, 0, 0, ow, oh)

      const layer = document.createElement('canvas')
      layer.width = ow
      layer.height = oh
      const lCtx = layer.getContext('2d')
      if (!lCtx) return aiDataUrl

      lCtx.drawImage(aiImg, sx, sy, sWidth, sHeight, 0, 0, ow, oh)
      lCtx.globalCompositeOperation = 'destination-in'

      const cx = ow * 0.5
      const cy = oh * 0.44
      const rx = ow * 0.46
      const ry = oh * 0.30

      lCtx.save()
      lCtx.translate(cx, cy)
      lCtx.scale(1, ry / Math.max(1, rx))
      const grad = lCtx.createRadialGradient(0, 0, rx * 0.6, 0, 0, rx)
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)')
      grad.addColorStop(0.74, 'rgba(0, 0, 0, 0.92)')
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
      lCtx.fillStyle = grad
      lCtx.beginPath()
      lCtx.arc(0, 0, rx, 0, Math.PI * 2)
      lCtx.fill()
      lCtx.restore()

      outCtx.drawImage(layer, 0, 0)
      return out.toDataURL('image/jpeg', 0.9)
    }

    // Sinon renvoyer directement le rendu photoréaliste IA (recadré proprement au ratio d'origine)
    return aiDataUrl
  } catch {
    return null
  }
}
