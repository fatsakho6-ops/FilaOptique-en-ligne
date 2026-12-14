/**
 * Saves a try-on portrait photo cleanly to the user's phone gallery (iOS Photos / Android Galerie)
 * or downloads it on Desktop browsers.
 * Uses Web Share API with File on mobile so iPhone Safari opens the native "Enregistrer l'image" sheet.
 */
export async function saveImageToPhoneGallery(
  imageDataUrl: string,
  fileNameBase: string,
): Promise<'shared' | 'downloaded'> {
  const safeName = `${fileNameBase.replace(/[^a-z0-9-_]/gi, '-')}.jpg`

  // Normalize image to crisp JPEG blob for universal iPhone / Android Photos compatibility
  const blob = await new Promise<Blob>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas indisponible'))
        return
      }
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0)
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Export image impossible'))),
        'image/jpeg',
        0.92,
      )
    }
    img.onerror = async () => {
      try {
        const resp = await fetch(imageDataUrl)
        resolve(await resp.blob())
      } catch (e) {
        reject(e)
      }
    }
    img.src = imageDataUrl
  })

  const file = new File([blob], safeName, { type: 'image/jpeg' })

  // 1. Mobile native Share Sheet (iOS Safari / Android Chrome -> "Enregistrer l'image" dans Galerie / Photos)
  const nav = navigator as Navigator & {
    canShare?: (data: { files?: File[] }) => boolean
    share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>
  }
  const isTouchMobile =
    typeof window !== 'undefined' &&
    (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 900)

  if (isTouchMobile && typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: 'Mon essai Fila Optique',
      })
      return 'shared'
    } catch (err) {
      // User cancelled share sheet -> do not force fallback
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared'
      }
    }
  }

  // 2. Desktop / fallback clean Blob download
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = safeName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000)
  return 'downloaded'
}
