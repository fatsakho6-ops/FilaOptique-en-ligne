import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  MEN_CATALOG_FRAMES,
  WHATSAPP_URL,
  WOMEN_CATALOG_FRAMES,
  type FrameProduct,
} from '../data/accueilData'
import { getTryOnFrontPngUrl, preloadFrame360Views } from '../data/frame360Views'
import { renderAnatomicalFallbackTryOn } from '../utils/faceTryOnEngine'
import { generatePhotorealisticAITryOn } from '../utils/geminiTryOn'
import { saveImageToPhoneGallery } from '../utils/saveImageToGallery'

export interface TryOnResultPayload {
  snapshotDataUrl: string
  frame: FrameProduct
}

interface EssayagePhotoPageProps {
  selectedFrame: FrameProduct
  autoStartCamera?: boolean
  onSelectFrame: (frame: FrameProduct) => void
  onOpenResultModal: (payload: TryOnResultPayload) => void
  onChooseFrameForOrder: (frame: FrameProduct) => void
  onOpenStudio?: (frameId: string) => void
}

/**
 * Compression rapide côté navigateur (Canvas max 1024px) :
 * la photo reste 100 % sur le téléphone de l'utilisateur.
 */
function compressClientPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const maxSide = 1024
      const w = img.naturalWidth
      const h = img.naturalHeight
      const scale = Math.min(maxSide / w, maxSide / h, 1)
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Impossible de préparer la photo.'))
        return
      }
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.88))
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Impossible de lire le fichier photo.'))
    }
    img.src = objectUrl
  })
}

async function fetchUrlAsCompressedDataUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const maxSide = 1024
      const scale = Math.min(maxSide / img.naturalWidth, maxSide / img.naturalHeight, 1)
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Impossible de préparer le portrait.'))
        return
      }
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.88))
    }
    img.onerror = () => reject(new Error('Impossible de charger le portrait.'))
    img.src = url
  })
}

export function EssayagePhotoPage({
  selectedFrame,
  autoStartCamera = false,
  onSelectFrame,
  onOpenResultModal,
}: EssayagePhotoPageProps) {
  const [catalogTab, setCatalogTab] = useState<'femme' | 'homme'>(
    selectedFrame.category === 'Homme' ? 'homme' : 'femme',
  )
  const [userPhotoDataUrl, setUserPhotoDataUrl] = useState<string | null>(null)
  const [resultsByFrame, setResultsByFrame] = useState<Record<string, string>>({})
  const [showOriginal, setShowOriginal] = useState(false)
  const [showPhotoSourceMenu, setShowPhotoSourceMenu] = useState(false)

  // Live selfie camera
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)

  // Local MediaPipe rendering state + manual fine-tuning (haut/bas, grand/petit)
  const [isApplying, setIsApplying] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [scaleMultiplier, setScaleMultiplier] = useState(1)
  const [verticalOffsetRatio, setVerticalOffsetRatio] = useState(0)

  // Option facultative « Rendu réaliste (IA) » (n'envoie JAMAIS la photo sans "Oui" explicite)
  const [confirmingAiRender, setConfirmingAiRender] = useState(false)
  const [isGeneratingAi, setIsGeneratingAi] = useState(false)
  const [aiResultByFrame, setAiResultByFrame] = useState<Record<string, string>>({})

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const requestSeqRef = useRef(0)

  useEffect(() => {
    setCatalogTab(selectedFrame.category === 'Homme' ? 'homme' : 'femme')
    setShowOriginal(false)
    setErrorMessage(null)
    setConfirmingAiRender(false)
  }, [selectedFrame])

  // Filtrage strict par catégorie de la monture en cours d'essai (Soleil / Vue / Photogray)
  const activeLensType = selectedFrame.type
  const womenSameCategory = useMemo(
    () => WOMEN_CATALOG_FRAMES.filter((f) => f.type === activeLensType),
    [activeLensType],
  )
  const menSameCategory = useMemo(
    () => MEN_CATALOG_FRAMES.filter((f) => f.type === activeLensType),
    [activeLensType],
  )
  const allSameCategoryFrames = useMemo(
    () => [...womenSameCategory, ...menSameCategory],
    [womenSameCategory, menSameCategory],
  )
  const catalogFrames = useMemo(() => {
    const tabList = catalogTab === 'femme' ? womenSameCategory : menSameCategory
    if (tabList.length > 0) return tabList
    return allSameCategoryFrames
  }, [catalogTab, womenSameCategory, menSameCategory, allSameCategoryFrames])

  const activeCategoryBadge =
    activeLensType === 'Soleil'
      ? 'Lunettes de soleil'
      : activeLensType === 'Photogray'
        ? 'Photogray'
        : 'Lunettes de vue'

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraOpen(false)
    setCameraStarting(false)
  }, [])

  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [stopCamera])

  const openCamera = useCallback(async () => {
    setShowPhotoSourceMenu(false)
    setCameraError(null)
    setErrorMessage(null)
    setCameraOpen(true)
    setCameraStarting(true)

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraOpen(false)
      setCameraStarting(false)
      setCameraError(
        'La caméra n’est pas disponible sur ce navigateur. Importez une photo depuis votre appareil.',
      )
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play()
      }
      setCameraStarting(false)
    } catch {
      stopCamera()
      setCameraError(
        'Accès à la caméra refusé. Autorisez la caméra ou importez votre photo.',
      )
    }
  }, [stopCamera])

  useEffect(() => {
    if (autoStartCamera) {
      void openCamera()
    }
  }, [autoStartCamera, openCamera])

  const defaultPortraitUrl =
    selectedFrame.category === 'Homme'
      ? '/assets/essayage-demo-homme.webp'
      : '/assets/essayage-demo-portrait.webp'

  /**
   * Essayage 100 % local dans le téléphone grâce à MediaPipe FaceLandmarker :
   * positionne, redimensionne et incline la monture sur les yeux et le nez,
   * sans jamais envoyer la photo sur un serveur externe.
   */
  const runLocalTryOn = useCallback(
    async (
      frame: FrameProduct,
      options?: {
        explicitPhoto?: string | null
        openModalAfter?: boolean
        scaleOverride?: number
        offsetOverride?: number
      },
    ) => {
      const seq = ++requestSeqRef.current
      setIsApplying(true)
      setErrorMessage(null)
      setShowOriginal(false)

      try {
        const sourcePhoto =
          options?.explicitPhoto ??
          userPhotoDataUrl ??
          (await fetchUrlAsCompressedDataUrl(defaultPortraitUrl))

        const finalImageDataUrl = await renderAnatomicalFallbackTryOn({
          userFaceDataUrl: sourcePhoto,
          framePngUrl: getTryOnFrontPngUrl(frame.id),
          frameWidthMm: frame.optical.frameWidthMm,
          frameType: frame.type,
          scaleMultiplier: options?.scaleOverride ?? scaleMultiplier,
          verticalOffsetRatio: options?.offsetOverride ?? verticalOffsetRatio,
        })

        if (requestSeqRef.current !== seq) return

        setResultsByFrame((prev) => ({
          ...prev,
          [frame.id]: finalImageDataUrl,
        }))

        if (options?.openModalAfter) {
          onOpenResultModal({
            snapshotDataUrl: finalImageDataUrl,
            frame,
          })
        }
      } catch (err) {
        if (requestSeqRef.current !== seq) return
        console.error('[Fila Optique Local Try-On]', err)
        setErrorMessage(
          'Impossible de poser la monture sur cette photo. Essayez avec une photo de face bien éclairée.',
        )
      } finally {
        if (requestSeqRef.current === seq) {
          setIsApplying(false)
        }
      }
    },
    [
      userPhotoDataUrl,
      defaultPortraitUrl,
      onOpenResultModal,
      scaleMultiplier,
      verticalOffsetRatio,
    ],
  )

  const handleAdjustManual = (nextScale: number, nextOffset: number) => {
    const clampedScale = Math.max(0.76, Math.min(1.26, Number(nextScale.toFixed(2))))
    const clampedOffset = Math.max(-0.2, Math.min(0.2, Number(nextOffset.toFixed(3))))
    setScaleMultiplier(clampedScale)
    setVerticalOffsetRatio(clampedOffset)
    // Si le client ajuste manuellement, on affiche immédiatement le rendu local ajusté
    setAiResultByFrame((prev) => {
      if (!prev[selectedFrame.id]) return prev
      const copy = { ...prev }
      delete copy[selectedFrame.id]
      return copy
    })
    void runLocalTryOn(selectedFrame, {
      explicitPhoto: userPhotoDataUrl,
      scaleOverride: clampedScale,
      offsetOverride: clampedOffset,
    })
  }

  const handleConfirmAiRender = async () => {
    setConfirmingAiRender(false)
    setIsGeneratingAi(true)
    setErrorMessage(null)
    setShowOriginal(false)

    try {
      const sourcePhoto =
        userPhotoDataUrl ?? (await fetchUrlAsCompressedDataUrl(defaultPortraitUrl))
      const { imageDataUrl } = await generatePhotorealisticAITryOn({
        userFaceDataUrl: sourcePhoto,
        frame: selectedFrame,
      })
      setAiResultByFrame((prev) => ({
        ...prev,
        [selectedFrame.id]: imageDataUrl,
      }))
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setErrorMessage(
        msg && msg.length < 180
          ? msg
          : 'Le rendu IA est momentanément indisponible. Votre aperçu local reste actif.',
      )
    } finally {
      setIsGeneratingAi(false)
    }
  }

  // Pose automatiquement la monture sélectionnée sur le visage dès le chargement ou changement de modèle
  useEffect(() => {
    if (cameraOpen) return
    if (resultsByFrame[selectedFrame.id]) return
    void runLocalTryOn(selectedFrame, { explicitPhoto: userPhotoDataUrl })
  }, [cameraOpen, selectedFrame, userPhotoDataUrl, resultsByFrame, runLocalTryOn])

  const handleCaptureSelfie = () => {
    const video = videoRef.current
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Patientez une seconde le temps que l’image de la caméra apparaisse.')
      return
    }

    const maxSide = 1024
    const scale = Math.min(maxSide / video.videoWidth, maxSide / video.videoHeight, 1)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    const capturedDataUrl = canvas.toDataURL('image/jpeg', 0.88)
    stopCamera()
    setUserPhotoDataUrl(capturedDataUrl)
    setResultsByFrame({})
    setAiResultByFrame({})
    setScaleMultiplier(1)
    setVerticalOffsetRatio(0)
    setShowOriginal(false)
    setErrorMessage(null)

    void runLocalTryOn(selectedFrame, {
      explicitPhoto: capturedDataUrl,
      scaleOverride: 1,
      offsetOverride: 0,
    })
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    try {
      stopCamera()
      setShowPhotoSourceMenu(false)
      const compressedDataUrl = await compressClientPhoto(file)
      setUserPhotoDataUrl(compressedDataUrl)
      setResultsByFrame({})
      setAiResultByFrame({})
      setScaleMultiplier(1)
      setVerticalOffsetRatio(0)
      setShowOriginal(false)
      setErrorMessage(null)

      void runLocalTryOn(selectedFrame, {
        explicitPhoto: compressedDataUrl,
        scaleOverride: 1,
        offsetOverride: 0,
      })
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Impossible de charger cette photo.',
      )
    }
  }

  const handleSelectFrameThumbnail = (frame: FrameProduct) => {
    onSelectFrame(frame)
    setShowOriginal(false)
    setErrorMessage(null)

    if (!resultsByFrame[frame.id]) {
      void runLocalTryOn(frame, { explicitPhoto: userPhotoDataUrl })
    }
  }

  const activePreviewImage =
    aiResultByFrame[selectedFrame.id] ?? resultsByFrame[selectedFrame.id] ?? null
  const generatedForActiveFrame = activePreviewImage
  const originalSrc = userPhotoDataUrl ?? defaultPortraitUrl
  const displayedPhotoSrc =
    generatedForActiveFrame && !showOriginal ? generatedForActiveFrame : originalSrc
  const isManualAdjusted = scaleMultiplier !== 1 || verticalOffsetRatio !== 0

  const handleClickSeeResult = () => {
    if (generatedForActiveFrame) {
      onOpenResultModal({
        snapshotDataUrl: generatedForActiveFrame,
        frame: selectedFrame,
      })
      return
    }
    void runLocalTryOn(selectedFrame, { openModalAfter: true })
  }

  const currentStep = generatedForActiveFrame ? 3 : userPhotoDataUrl ? 2 : 1
  const currentStepLabel =
    currentStep === 1 ? 'Ma photo' : currentStep === 2 ? 'Ma monture' : 'Résultat'

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[16px] px-[16px] pt-[14px] pb-[48px] md:px-[24px] lg:gap-[24px] lg:px-[40px] lg:py-[32px]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleFileChange}
      />

      {/* Indicateur d'étapes Mobile */}
      <div className="flex w-full flex-col gap-[8px] lg:hidden">
        <div className="flex w-full items-center gap-[6px]">
          {[1, 2, 3].map((step) => (
            <span
              key={step}
              className={`h-[4px] flex-1 rounded-full transition-colors ${
                step <= currentStep ? 'bg-[#c5a059]' : 'bg-[#e5e7eb]'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between font-sans text-[12.5px]">
          <span className="text-[#49556e]">Étape {currentStep} sur 3</span>
          <span className="font-semibold text-[#1b2a4a]">{currentStepLabel}</span>
        </div>
      </div>

      {/* En-tête Desktop */}
      <div className="hidden w-full flex-wrap items-baseline justify-between gap-[24px] lg:flex">
        <h1 className="font-serif text-[38px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
          Essayez avant de{' '}
          <span className="italic text-[#7a5c1e]">choisir</span>
        </h1>

        <p
          aria-label="Étapes de l’essayage"
          className="font-sans text-[14px] font-semibold leading-[1.4] text-[#49556e]"
        >
          <span className={currentStep === 1 ? 'text-[#1b2a4a]' : ''}>1 · Ma photo</span>
          <span className="mx-3 text-[#c8cdd6]">/</span>
          <span className={currentStep === 2 ? 'text-[#1b2a4a]' : ''}>2 · Ma monture</span>
          <span className="mx-3 text-[#c8cdd6]">/</span>
          <span className={currentStep === 3 ? 'text-[#1b2a4a]' : ''}>3 · Résultat</span>
        </p>
      </div>

      {/* Corps en 2 colonnes sur desktop, ordre strict sur mobile :
          1. Photo -> 2. Rangée montures (Femme/Homme + vignettes) -> 3. Prix & stock -> 4. Voir le résultat -> 5. Tout le reste */}
      <div className="flex w-full flex-col items-start gap-[18px] lg:flex-row lg:gap-[32px]">
        {/* COLONNE GAUCHE : Photo du client */}
        <section className="flex w-full shrink-0 flex-col gap-[10px] lg:w-[666px] lg:gap-[12px]">
          <div className="relative h-[360px] w-full overflow-hidden rounded-[20px] bg-[#eceae5] sm:h-[504px] sm:rounded-[28.8px]">
            {cameraOpen ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="block size-full -scale-x-100 object-cover"
                />
                {!cameraStarting && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-[68%] w-[52%] rounded-full border-2 border-dashed border-white/85 shadow-[0_0_0_9999px_rgba(27,42,74,0.32)]" />
                  </div>
                )}

                {cameraStarting && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#1b2a4a]/65 text-white">
                    <div className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    <p className="font-sans text-[14px] font-medium">
                      Ouverture de la caméra…
                    </p>
                  </div>
                )}

                {!cameraStarting && (
                  <div className="absolute right-[20px] bottom-[20px] left-[20px] flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="h-[44px] cursor-pointer rounded-full bg-white px-[22px] font-sans text-[13px] font-semibold text-[#1b2a4a] shadow-md transition-colors hover:bg-[#f8f9fa]"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureSelfie}
                      className="h-[44px] cursor-pointer rounded-full bg-[#1b2a4a] px-[24px] font-sans text-[13.5px] font-semibold text-white shadow-md transition-colors hover:bg-[#24375f]"
                    >
                      Prendre la photo
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <img
                  src={displayedPhotoSrc}
                  alt={`Aperçu photo · ${selectedFrame.name}`}
                  className="block size-full object-cover"
                />

                {/* Badge haut gauche : "Votre photo" */}
                <div className="absolute top-[16px] left-[16px] flex items-center gap-[8px] rounded-full bg-white px-[16px] py-[8px] shadow-xs sm:top-[21.6px] sm:left-[21.6px] sm:px-[20px] sm:py-[10px]">
                  <svg
                    className="size-[18px] text-[#1b2a4a]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 8a2 2 0 0 1 2-2h2l1.4-2h5.2L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z"
                    />
                    <circle cx="12" cy="12.5" r="3" />
                  </svg>
                  <span className="font-sans text-[13px] font-normal leading-[1.4] text-[#1b2a4a]">
                    Votre photo
                  </span>
                </div>

                {/* Bouton haut droit : "Changer" */}
                <button
                  type="button"
                  onClick={() => setShowPhotoSourceMenu((prev) => !prev)}
                  className="absolute top-[16px] right-[16px] cursor-pointer rounded-full bg-white px-[18px] py-[9px] font-sans text-[13px] font-normal leading-[1.4] text-[#1b2a4a] shadow-xs transition-colors hover:bg-[#f8f9fa] sm:top-[21.6px] sm:right-[21.6px] sm:px-[21.6px] sm:py-[10.8px]"
                >
                  Changer
                </button>

                {/* Menu Importer / Selfie */}
                {showPhotoSourceMenu && (
                  <div className="absolute top-[64px] right-[16px] z-20 flex flex-col gap-1 rounded-[14px] border border-[#e5e7eb] bg-white p-2 shadow-lg sm:top-[74px] sm:right-[21.6px]">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPhotoSourceMenu(false)
                        fileInputRef.current?.click()
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-[10px] px-3.5 py-2 text-left font-sans text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
                    >
                      Importer une photo
                    </button>
                    <button
                      type="button"
                      onClick={() => void openCamera()}
                      className="flex cursor-pointer items-center gap-2 rounded-[10px] px-3.5 py-2 text-left font-sans text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
                    >
                      Prendre un selfie
                    </button>
                  </div>
                )}

                {/* Bouton discret "Voir l'original" si une monture est posée */}
                {generatedForActiveFrame && !isApplying && (
                  <button
                    type="button"
                    onClick={() => setShowOriginal((prev) => !prev)}
                    className="absolute right-[16px] bottom-[16px] cursor-pointer rounded-full bg-white/92 px-[16px] py-[8px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] shadow-xs backdrop-blur-xs transition-colors hover:bg-white sm:right-[21.6px] sm:bottom-[21.6px]"
                  >
                    {showOriginal ? 'Voir avec la monture' : 'Voir l’original'}
                  </button>
                )}

                {/* Indicateur léger pendant le placement local ou rendu IA */}
                {(isApplying || isGeneratingAi) && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#1b2a4a]/35 backdrop-blur-[1.5px]">
                    <div className="size-9 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
                    <p className="rounded-full bg-[#1b2a4a]/90 px-4 py-1.5 font-sans text-[13px] font-medium text-white shadow-sm">
                      {isGeneratingAi
                        ? `Rendu réaliste (IA) de ${selectedFrame.name}…`
                        : `Placement de ${selectedFrame.name}…`}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Réglage à la main : plus haut / plus bas & plus grand / plus petit */}
          {!cameraOpen && (
            <div className="flex flex-wrap items-center justify-between gap-[8px] rounded-[12px] border border-[#e2e8f0] bg-white px-[12px] py-[8px]">
              <div className="flex flex-wrap items-center gap-[6px]">
                <button
                  type="button"
                  onClick={() => handleAdjustManual(scaleMultiplier, verticalOffsetRatio - 0.025)}
                  className="inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-[8px] border border-[#cbd5e1] bg-[#f8f9fa] px-[10px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] transition-colors hover:border-[#1b2a4a] hover:bg-[#eef2f6]"
                >
                  ↑ Plus haut
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustManual(scaleMultiplier, verticalOffsetRatio + 0.025)}
                  className="inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-[8px] border border-[#cbd5e1] bg-[#f8f9fa] px-[10px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] transition-colors hover:border-[#1b2a4a] hover:bg-[#eef2f6]"
                >
                  ↓ Plus bas
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustManual(scaleMultiplier + 0.05, verticalOffsetRatio)}
                  className="inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-[8px] border border-[#cbd5e1] bg-[#f8f9fa] px-[10px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] transition-colors hover:border-[#1b2a4a] hover:bg-[#eef2f6]"
                >
                  + Plus grand
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustManual(scaleMultiplier - 0.05, verticalOffsetRatio)}
                  className="inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-[8px] border border-[#cbd5e1] bg-[#f8f9fa] px-[10px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] transition-colors hover:border-[#1b2a4a] hover:bg-[#eef2f6]"
                >
                  − Plus petit
                </button>
              </div>
              {isManualAdjusted && (
                <button
                  type="button"
                  onClick={() => handleAdjustManual(1, 0)}
                  className="cursor-pointer font-sans text-[12px] font-semibold text-[#7a5c1e] underline underline-offset-2 hover:text-[#1b2a4a]"
                >
                  Réinitialiser
                </button>
              )}
            </div>
          )}

          {cameraError && (
            <p className="rounded-[12px] bg-[#f3ecde] px-4 py-2.5 font-sans text-[13px] text-[#1b2a4a]">
              {cameraError}
            </p>
          )}

          {/* Petite ligne unique de confidentialité sous la photo (la photo ne quitte jamais le téléphone) */}
          <p className="font-sans text-[12.5px] font-medium leading-[1.45] text-[#475569]">
            Votre photo reste sur votre téléphone, elle n’est ni envoyée ni gardée.
          </p>
        </section>

        {/* COLONNE DROITE (et juste sous la photo sur mobile) :
            1. Rangée des montures (Femme / Homme + vignettes)
            2. Prix & stock
            3. Bouton « Voir le résultat »
            4. Tout le reste en dessous (Taille de la monture, aide, changer photo, mention indicative) */}
        <aside className="flex w-full min-w-0 flex-1 flex-col items-start gap-[18px]">
          {/* 1. RANGÉE DES MONTURES (Femme / Homme + vignettes défilables) */}
          <div className="flex w-full flex-col gap-[10px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {womenSameCategory.length > 0 && (
                  <button
                    type="button"
                    data-active-pill={catalogTab === 'femme' ? 'true' : undefined}
                    onClick={() => setCatalogTab('femme')}
                    className={`cursor-pointer rounded-full px-3.5 py-1.5 font-sans text-[12.5px] font-semibold transition-colors ${
                      catalogTab === 'femme'
                        ? 'bg-[#1b2a4a] text-white'
                        : 'border border-[#cbd5e1] bg-white text-[#475569] hover:text-[#1b2a4a]'
                    }`}
                  >
                    Femme ({womenSameCategory.length})
                  </button>
                )}
                {menSameCategory.length > 0 && (
                  <button
                    type="button"
                    data-active-pill={catalogTab === 'homme' ? 'true' : undefined}
                    onClick={() => setCatalogTab('homme')}
                    className={`cursor-pointer rounded-full px-3.5 py-1.5 font-sans text-[12.5px] font-semibold transition-colors ${
                      catalogTab === 'homme'
                        ? 'bg-[#1b2a4a] text-white'
                        : 'border border-[#cbd5e1] bg-white text-[#475569] hover:text-[#1b2a4a]'
                    }`}
                  >
                    Homme ({menSameCategory.length})
                  </button>
                )}
              </div>
              <span className="rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[10px] py-[3px] font-sans text-[11.5px] font-semibold text-[#7a5c1e]">
                {activeCategoryBadge}
              </span>
            </div>

            <div className="flex w-full gap-[8px] overflow-x-auto px-0.5 py-1.5 [scrollbar-width:thin]">
              {catalogFrames.map((frame) => {
                const isSelected = frame.id === selectedFrame.id
                return (
                  <button
                    key={frame.id}
                    type="button"
                    data-studio-photo="true"
                    onClick={() => handleSelectFrameThumbnail(frame)}
                    onMouseEnter={() => preloadFrame360Views(frame)}
                    title={`${frame.name} — ${frame.price}`}
                    className={`flex h-[72px] w-[92px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] p-2 transition-all ${
                      isSelected
                        ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] shadow-xs'
                        : 'border border-[#cbd5e1] bg-white hover:border-[#1b2a4a]'
                    }`}
                  >
                    <img
                      src={`/images/montures/${frame.id}.png`}
                      alt={frame.name}
                      width={64}
                      height={40}
                      loading="lazy"
                      decoding="async"
                      style={{ imageRendering: '-webkit-optimize-contrast' }}
                      className="h-[40px] w-[64px] object-contain transition-all duration-200"
                    />
                  </button>
                )
              })}
            </div>
          </div>

          {/* 2. NOM, PRIX ET STOCK */}
          <div className="flex w-full flex-col items-start gap-[8px]">
            <h2 className="font-serif text-[26px] font-bold leading-[1.15] text-[#1b2a4a]">
              {selectedFrame.name}
            </h2>
            <div className="flex flex-wrap items-center gap-[12px]">
              <p className="font-sans text-[20px] font-bold leading-[1.3] text-[#1b2a4a]">
                {selectedFrame.price}
              </p>
              <span
                className={`inline-flex items-center gap-[6px] rounded-[999px] px-[10px] py-[4px] font-sans text-[13px] font-semibold leading-[1.4] ${
                  selectedFrame.inStock
                    ? 'bg-[#e1e8e4] text-[#1b2a4a]'
                    : 'border border-[#c5a059] bg-[#fbf7ee] text-[#7a5c1e]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-[8px] rounded-full ${
                    selectedFrame.inStock ? 'bg-[#3d6b52]' : 'bg-[#c5a059]'
                  }`}
                />
                <span>{selectedFrame.inStock ? 'En stock' : 'Sur commande'}</span>
              </span>
            </div>
          </div>

          {/* 3. BOUTON PRINCIPAL « VOIR LE RÉSULTAT » */}
          <button
            type="button"
            data-btn-primary="true"
            disabled={isApplying || isGeneratingAi}
            onClick={handleClickSeeResult}
            className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-semibold leading-[1.2] text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33] disabled:cursor-wait disabled:opacity-65"
          >
            {isApplying ? 'Placement en cours…' : 'Voir le résultat'}
          </button>

          {/* Option facultative « Rendu réaliste (IA) » avec confirmation unique avant tout envoi */}
          <div className="flex w-full flex-col gap-[8px]">
            <button
              type="button"
              disabled={isGeneratingAi}
              onClick={() => setConfirmingAiRender(true)}
              className="flex h-[44px] w-full cursor-pointer items-center justify-center gap-[8px] rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[18px] font-sans text-[14px] font-semibold text-[#7a5c1e] transition-colors hover:bg-[#f3ecde] disabled:cursor-wait disabled:opacity-65"
            >
              {isGeneratingAi
                ? 'Génération du rendu réaliste…'
                : aiResultByFrame[selectedFrame.id]
                  ? 'Refaire le rendu réaliste (IA)'
                  : 'Rendu réaliste (IA)'}
            </button>

            {confirmingAiRender && (
              <div className="flex flex-col gap-[10px] rounded-[12px] border border-[#cbd5e1] bg-[#eef2f6] p-[12px]">
                <p className="font-sans text-[13px] font-medium leading-[1.45] text-[#1b2a4a]">
                  Votre photo sera envoyée à un service d’IA pour ce rendu, puis supprimée.
                  Continuer ?
                </p>
                <div className="flex items-center gap-[8px]">
                  <button
                    type="button"
                    onClick={() => void handleConfirmAiRender()}
                    className="h-[36px] cursor-pointer rounded-[8px] bg-[#1b2a4a] px-[18px] font-sans text-[13px] font-semibold text-white transition-colors hover:bg-[#111c33]"
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingAiRender(false)}
                    className="h-[36px] cursor-pointer rounded-[8px] border border-[#cbd5e1] bg-white px-[16px] font-sans text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
                  >
                    Non
                  </button>
                </div>
              </div>
            )}
          </div>

          {errorMessage && (
            <div className="flex w-full flex-col gap-2 rounded-[12px] border border-[#e6d7b8] bg-white p-3.5">
              <p className="font-sans text-[13px] leading-[1.45] text-[#7c5c1f]">
                {errorMessage}
              </p>
            </div>
          )}

          {/* 4. TOUT LE RESTE EN DESSOUS : Taille de la monture + aide + boutons secondaires + mention */}
          <div className="flex w-full flex-col gap-[10px] rounded-[14px] border border-[#e2e8f0] bg-white p-[16px]">
            <div className="flex items-center gap-[8px]">
              <span className="inline-flex items-center rounded-[999px] border border-[#c5a059] bg-[#fbf7ee] px-[12px] py-[4px] font-sans text-[13px] font-semibold text-[#7a5c1e]">
                Monture {selectedFrame.optical.sizeLabel} · {selectedFrame.optical.frameWidthMm} mm
              </span>
            </div>
            <p className="font-sans text-[13px] leading-[1.55] text-[#475569]">
              Pour connaître votre taille, regardez les chiffres à l’intérieur de la branche de vos
              lunettes actuelles (ex. 52□18 140), ou{' '}
              <a
                href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                  `Bonjour Fila Optique, j’ai besoin d’un conseil de taille pour la monture ${selectedFrame.name} (Monture ${selectedFrame.optical.sizeLabel} · ${selectedFrame.optical.frameWidthMm} mm).`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#1b2a4a] underline underline-offset-2 hover:text-[#7a5c1e]"
              >
                demandez conseil à l’opticien sur WhatsApp
              </a>
              .
            </p>
          </div>

          {generatedForActiveFrame && (
            <button
              type="button"
              onClick={() => {
                void saveImageToPhoneGallery(
                  generatedForActiveFrame,
                  `fila-optique-${selectedFrame.id}`,
                )
              }}
              className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[20px] font-sans text-[14.5px] font-semibold text-[#7a5c1e] transition-colors hover:bg-[#f3ecde]"
            >
              Enregistrer dans ma galerie
            </button>
          )}

          <button
            type="button"
            data-btn-secondary="true"
            onClick={() => setShowPhotoSourceMenu((prev) => !prev)}
            className="flex h-[46px] w-full cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[15px] font-semibold leading-[1.2] text-[#1b2a4a] transition-colors hover:bg-[#eef2f6]"
          >
            Changer ma photo
          </button>

          {/* Conseil photo + mention indicative */}
          <div className="w-full rounded-[12px] bg-[#f3ecde] p-[14px]">
            <p className="font-sans text-[13px] font-normal leading-[1.45] text-[#1b2a4a]">
              Une photo de face, bien éclairée et sans lunettes, pour un meilleur aperçu.
            </p>
          </div>

          <p className="font-sans text-[13px] font-normal leading-[1.45] text-[#49556e]">
            Aperçu indicatif. Un essai en boutique permet de confirmer le confort et la taille.
          </p>
        </aside>
      </div>
    </main>
  )
}
