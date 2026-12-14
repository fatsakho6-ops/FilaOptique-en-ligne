import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  MEN_CATALOG_FRAMES,
  WOMEN_CATALOG_FRAMES,
  type FrameProduct,
} from '../data/accueilData'
import {
  checkGeminiServerStatus,
  generatePhotorealisticAITryOn,
  type GeminiServerStatus,
} from '../utils/geminiTryOn'
import { getTryOnFrontPngUrl, preloadFrame360Views } from '../data/frame360Views'
import {
  evaluateFrameFit,
  getDefaultMmForFaceCategory,
  getFaceSizeCategory,
  measureFaceWidthFromImageUrl,
  renderAnatomicalFallbackTryOn,
  type FaceSizeCategory,
} from '../utils/faceTryOnEngine'
import { saveImageToPhoneGallery } from '../utils/saveImageToGallery'

export interface TryOnResultPayload {
  snapshotDataUrl: string
  frame: FrameProduct
  faceWidthMm: number | null
  fitBadge: string | null
  fitHeadline: string | null
  fitStatus: 'ideal' | 'too-small' | 'too-large' | null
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
 * Fast browser-side portrait compression (Canvas max 1200px, JPEG 0.88)
 * so display, AI try-on transfer, and download remain sharp and snappy.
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
      resolve(canvas.toDataURL('image/jpeg', 0.85))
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
      resolve(canvas.toDataURL('image/jpeg', 0.85))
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

  // Server Gemini / OpenRouter try-on state (zero client-side API key)
  const [, setServerStatus] = useState<GeminiServerStatus>({
    configured: false,
    sdk: '@google/genai',
    models: [],
  })
  const [aiPrivacyConsent, setAiPrivacyConsent] = useState(false)
  const [consentWarning, setConsentWarning] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Real face-width measurement (Petit / Moyen / Grand)
  const [measuredFaceWidthMm, setMeasuredFaceWidthMm] = useState<number | null>(null)
  const [isMeasuringFace, setIsMeasuringFace] = useState(false)
  const [manualFaceCategory, setManualFaceCategory] = useState<FaceSizeCategory | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const requestSeqRef = useRef(0)

  useEffect(() => {
    void checkGeminiServerStatus().then(setServerStatus)
  }, [])

  useEffect(() => {
    setCatalogTab(selectedFrame.category === 'Homme' ? 'homme' : 'femme')
    setShowOriginal(false)
    setErrorMessage(null)
  }, [selectedFrame])

  // Filtrage strict par catégorie de la monture en cours d'essai (Soleil -> uniquement Soleil, Vue -> uniquement Vue, Photogray -> uniquement Photogray)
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
      ? 'Lunettes de soleil uniquement'
      : activeLensType === 'Photogray'
        ? 'Photogray uniquement'
        : 'Lunettes de vue uniquement'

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

  const runTryOn = useCallback(
    async (
      frame: FrameProduct,
      options?: {
        explicitPhoto?: string | null
        openModalAfter?: boolean
      },
    ) => {
      if (!aiPrivacyConsent) {
        setConsentWarning(true)
        setErrorMessage(
          'Veuillez d’abord cocher votre accord ci-dessous avant d’envoyer votre photo au service d’essayage IA (elle n’est jamais conservée).',
        )
        return
      }
      setConsentWarning(false)

      const cacheKey = frame.id

      const seq = ++requestSeqRef.current
      setIsGenerating(true)
      setErrorMessage(null)
      setShowOriginal(false)

      try {
        const sourcePhoto =
          options?.explicitPhoto ??
          userPhotoDataUrl ??
          (await fetchUrlAsCompressedDataUrl(defaultPortraitUrl))

        let finalImageDataUrl: string | null = null
        try {
          const { imageDataUrl } = await generatePhotorealisticAITryOn({
            userFaceDataUrl: sourcePhoto,
            frame,
          })
          finalImageDataUrl = imageDataUrl
        } catch (apiErr) {
          console.warn('[Fila Optique Try-On] Fallback anatomique MediaPipe activé :', apiErr)
          finalImageDataUrl = await renderAnatomicalFallbackTryOn({
            userFaceDataUrl: sourcePhoto,
            framePngUrl: getTryOnFrontPngUrl(frame.id),
            frameWidthMm: frame.optical.frameWidthMm,
          })
        }

        if (requestSeqRef.current !== seq || !finalImageDataUrl) return

        setResultsByFrame((prev) => ({
          ...prev,
          [cacheKey]: finalImageDataUrl,
        }))

        if (options?.openModalAfter) {
          const activeWidth = manualFaceCategory
            ? getDefaultMmForFaceCategory(manualFaceCategory)
            : (measuredFaceWidthMm ?? 136)
          const modalVerdict = evaluateFrameFit(activeWidth, frame, allSameCategoryFrames)
          onOpenResultModal({
            snapshotDataUrl: finalImageDataUrl,
            frame,
            faceWidthMm: modalVerdict.faceWidthMm,
            fitBadge: modalVerdict.shortBadge,
            fitHeadline: modalVerdict.headline,
            fitStatus: modalVerdict.status,
          })
        }
      } catch (err) {
        if (requestSeqRef.current !== seq) return
        console.error('[Fila Optique Try-On]', err)
        const serverMsg = err instanceof Error ? err.message : ''
        setErrorMessage(
          serverMsg && serverMsg.length < 180
            ? serverMsg
            : 'Impossible d’ajuster la monture sur cette photo pour le moment. Essayez avec une photo de face bien éclairée.',
        )
      } finally {
        if (requestSeqRef.current === seq) {
          setIsGenerating(false)
        }
      }
    },
    [
      aiPrivacyConsent,
      userPhotoDataUrl,
      defaultPortraitUrl,
      onOpenResultModal,
      manualFaceCategory,
      measuredFaceWidthMm,
      allSameCategoryFrames,
    ],
  )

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

    const capturedDataUrl = canvas.toDataURL('image/jpeg', 0.85)
    stopCamera()
    setUserPhotoDataUrl(capturedDataUrl)
    setResultsByFrame({})
    setShowOriginal(false)
    setErrorMessage(null)

    void runTryOn(selectedFrame, { explicitPhoto: capturedDataUrl })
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
      setShowOriginal(false)
      setErrorMessage(null)

      void runTryOn(selectedFrame, { explicitPhoto: compressedDataUrl })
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
      void runTryOn(frame, { explicitPhoto: userPhotoDataUrl })
    }
  }

  const generatedForActiveFrame = resultsByFrame[selectedFrame.id] ?? null
  const originalSrc = userPhotoDataUrl ?? defaultPortraitUrl
  const displayedPhotoSrc =
    generatedForActiveFrame && !showOriginal ? generatedForActiveFrame : originalSrc

  // Measure real face width silently whenever the portrait changes
  useEffect(() => {
    let cancelled = false
    setIsMeasuringFace(true)
    setManualFaceCategory(null)
    void measureFaceWidthFromImageUrl(originalSrc).then((mm) => {
      if (cancelled) return
      setMeasuredFaceWidthMm(mm)
      setIsMeasuringFace(false)
    })
    return () => {
      cancelled = true
    }
  }, [originalSrc])

  const effectiveFaceWidthMm = manualFaceCategory
    ? getDefaultMmForFaceCategory(manualFaceCategory)
    : (measuredFaceWidthMm ?? 136)

  const activeFaceCategory = manualFaceCategory ?? getFaceSizeCategory(effectiveFaceWidthMm)

  const fitVerdict = useMemo(
    () => evaluateFrameFit(effectiveFaceWidthMm, selectedFrame, allSameCategoryFrames),
    [effectiveFaceWidthMm, selectedFrame, allSameCategoryFrames],
  )

  // Normalized marker position on the 0%..100% scale (diffMm -14..+14)
  const fitGaugePercent = Math.max(6, Math.min(94, 50 + (fitVerdict.diffMm / 14) * 44))

  const handleClickSeeResult = () => {
    if (generatedForActiveFrame) {
      onOpenResultModal({
        snapshotDataUrl: generatedForActiveFrame,
        frame: selectedFrame,
        faceWidthMm: fitVerdict.faceWidthMm,
        fitBadge: fitVerdict.shortBadge,
        fitHeadline: fitVerdict.headline,
        fitStatus: fitVerdict.status,
      })
      return
    }
    void runTryOn(selectedFrame, { openModalAfter: true })
  }

  const currentStep = generatedForActiveFrame ? 3 : userPhotoDataUrl ? 2 : 1
  const currentStepLabel =
    currentStep === 1 ? 'Ma photo' : currentStep === 2 ? 'Ma monture' : 'Résultat'

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[18px] px-[16px] pt-[14px] pb-[112px] md:px-[24px] lg:gap-[24px] lg:px-[40px] lg:py-[32px]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleFileChange}
      />

      {/* Indicateur d'étapes Mobile (3 segments or · Figma 59:922) */}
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

      {/* En-tête exact Figma 783:4666 (Desktop) */}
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

      {/* Corps en 2 colonnes fidèle à Figma 783:4666 */}
      <div className="flex w-full flex-col items-start gap-[24px] lg:flex-row lg:gap-[32px]">
        {/* COLONNE GAUCHE : Aperçu de l'essayage (666px sur desktop) */}
        <section className="flex w-full shrink-0 flex-col gap-[12px] lg:w-[666px] lg:gap-[16px]">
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

                {/* Badge haut gauche exact Figma : icône caméra + "Votre photo" */}
                <div className="absolute top-[21.6px] left-[21.6px] flex items-center gap-[10px] rounded-full bg-white px-[20px] py-[10px] shadow-xs">
                  <svg
                    className="size-[20px] text-[#1b2a4a]"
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

                {/* Bouton haut droit exact Figma : "Changer" */}
                <button
                  type="button"
                  onClick={() => setShowPhotoSourceMenu((prev) => !prev)}
                  className="absolute top-[21.6px] right-[21.6px] cursor-pointer rounded-full bg-white px-[21.6px] py-[10.8px] font-sans text-[13px] font-normal leading-[1.4] text-[#1b2a4a] shadow-xs transition-colors hover:bg-[#f8f9fa]"
                >
                  Changer
                </button>

                {/* Menu discret Importer / Selfie quand on clique sur "Changer" ou "Changer ma photo" */}
                {showPhotoSourceMenu && (
                  <div className="absolute top-[74px] right-[21.6px] z-20 flex flex-col gap-1 rounded-[14px] border border-[#e5e7eb] bg-white p-2 shadow-lg">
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

                {/* Pastille discrète d'ajustement taille en bas à gauche de la photo */}
                {!isGenerating && (
                  <div
                    className={`absolute bottom-[21.6px] left-[21.6px] inline-flex items-center gap-[8px] rounded-full px-[14px] py-[8px] font-sans text-[12.5px] font-semibold shadow-xs backdrop-blur-xs ${
                      fitVerdict.status === 'ideal'
                        ? 'bg-[#e1e8e4]/95 text-[#1b2a4a]'
                        : fitVerdict.status === 'too-large'
                          ? 'bg-[#fef3f2]/95 text-[#b42318]'
                          : 'bg-[#fff7ed]/95 text-[#9a3412]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-[8px] rounded-full ${
                        fitVerdict.status === 'ideal'
                          ? 'bg-[#3d6b52]'
                          : fitVerdict.status === 'too-large'
                            ? 'bg-[#d92d20]'
                            : 'bg-[#d97706]'
                      }`}
                    />
                    <span>
                      {isMeasuringFace
                        ? 'Mesure du visage…'
                        : `${fitVerdict.shortBadge} · Visage ${activeFaceCategory.toLowerCase()}`}
                    </span>
                  </div>
                )}

                {/* Discret bouton "Voir l'original" si un essai est généré */}
                {generatedForActiveFrame && !isGenerating && (
                  <button
                    type="button"
                    onClick={() => setShowOriginal((prev) => !prev)}
                    className="absolute right-[21.6px] bottom-[21.6px] cursor-pointer rounded-full bg-white/92 px-[16px] py-[8px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] shadow-xs backdrop-blur-xs transition-colors hover:bg-white"
                  >
                    {showOriginal ? 'Voir avec la monture' : 'Voir l’original'}
                  </button>
                )}

                {/* Indicateur de chargement fluide pendant l'essayage */}
                {isGenerating && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#1b2a4a]/45 backdrop-blur-[2px]">
                    <div className="size-10 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
                    <p className="rounded-full bg-[#1b2a4a]/90 px-4 py-1.5 font-sans text-[13.5px] font-medium text-white shadow-sm">
                      Application de {selectedFrame.name}…
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {cameraError && (
            <p className="rounded-[12px] bg-[#f3ecde] px-4 py-2.5 font-sans text-[13px] text-[#1b2a4a]">
              {cameraError}
            </p>
          )}

          {/* Mention exacte sous la photo (Figma 783:5336) */}
          <p className="font-sans text-[13px] font-normal leading-[1.4] text-[#49556e]">
            Aperçu indicatif. Un essai en boutique permet de confirmer le confort et la taille.
          </p>
        </section>

        {/* COLONNE DROITE : Comparer les montures (exact Figma 783:5337) */}
        <aside className="flex w-full min-w-0 flex-1 flex-col items-start gap-[20px]">
          <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Comparer les{' '}
            <span className="italic text-[#7a5c1e]">montures</span>
          </h2>

          <div className="flex flex-col items-start gap-[10px]">
            <p className="font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a]">
              {selectedFrame.name}
            </p>
            <p className="font-sans text-[18px] font-bold leading-[1.3] text-[#1b2a4a]">
              {selectedFrame.price}
            </p>
            <div className="flex flex-wrap items-center gap-[8px]">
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
              <span className="inline-flex items-center rounded-[999px] border border-[#d1d4db] bg-white px-[10px] py-[4px] font-sans text-[12.5px] font-semibold text-[#475569]">
                Monture {selectedFrame.optical.sizeLabel} · {selectedFrame.optical.frameWidthMm} mm
              </span>
            </div>
          </div>

          {/* Carte Vérification Taille & Ajustement du visage (Petit / Moyen / Grand) */}
          <div
            data-fit-card={fitVerdict.status}
            className={`flex w-full flex-col gap-[12px] rounded-[14px] border p-[16px] ${
              fitVerdict.status === 'ideal'
                ? 'border-[#cfe0d6] bg-[#f4f8f5]'
                : fitVerdict.status === 'too-large'
                  ? 'border-[#f5d0ce] bg-[#fef6f5]'
                  : 'border-[#fed7aa] bg-[#fffaf3]'
            }`}
          >
            {/* Ligne haute : Taille du visage (auto-mesurée ou ajustable Petit / Moyen / Grand) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans text-[12.5px] font-semibold text-[#49556e]">
                {measuredFaceWidthMm && !manualFaceCategory
                  ? `Votre visage (~${measuredFaceWidthMm} mm)`
                  : 'Taille de votre visage'}
              </span>
              <div
                role="group"
                aria-label="Taille de votre visage"
                className="inline-flex rounded-full border border-[#d1d4db] bg-white p-[2px]"
              >
                {(['Petit', 'Moyen', 'Grand'] as const).map((cat) => {
                  const active = activeFaceCategory === cat
                  return (
                    <button
                      key={cat}
                      type="button"
                      data-active-pill={active ? 'true' : undefined}
                      onClick={() => setManualFaceCategory(cat)}
                      className={`cursor-pointer rounded-full px-[10px] py-[3px] font-sans text-[12px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#1b2a4a] text-white'
                          : 'text-[#49556e] hover:text-[#1b2a4a]'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Verdict principal */}
            <div className="flex items-start gap-[10px]">
              <span
                className={`mt-[2px] flex size-[22px] shrink-0 items-center justify-center rounded-full text-white ${
                  fitVerdict.status === 'ideal'
                    ? 'bg-[#6b8e78]'
                    : fitVerdict.status === 'too-large'
                      ? 'bg-[#d92d20]'
                      : 'bg-[#d97706]'
                }`}
              >
                {fitVerdict.status === 'ideal' ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M20 6 9 17l-5-5"
                      stroke="#FFFFFF"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 8v5M12 16.5h.01"
                      stroke="#FFFFFF"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`font-sans text-[14px] font-bold leading-[1.35] ${
                    fitVerdict.status === 'ideal'
                      ? 'text-[#1b2a4a]'
                      : fitVerdict.status === 'too-large'
                        ? 'text-[#b42318]'
                        : 'text-[#9a3412]'
                  }`}
                >
                  {fitVerdict.headline}
                </p>
                <p className="mt-[4px] font-sans text-[13px] leading-[1.48] text-[#49556e]">
                  {fitVerdict.detail}
                </p>
              </div>
            </div>

            {/* Jauge visuelle simple : Trop petite — Idéale — Trop grande */}
            <div className="pt-[2px]">
              <div className="relative h-[7px] w-full overflow-hidden rounded-full bg-[#e5e7eb]">
                <div className="absolute inset-y-0 left-0 w-[32%] bg-[#fed7aa]" />
                <div className="absolute inset-y-0 left-[32%] w-[36%] bg-[#6b8e78]" />
                <div className="absolute inset-y-0 right-0 w-[32%] bg-[#fecaca]" />
                <span
                  aria-hidden="true"
                  style={{ left: `${fitGaugePercent}%` }}
                  className="absolute top-1/2 size-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#1b2a4a] shadow-sm transition-all duration-200"
                />
              </div>
              <div className="mt-[5px] flex justify-between font-sans text-[12px] text-[#49556e]">
                <span>Trop petite</span>
                <span className="font-semibold text-[#3d6b52]">Idéale</span>
                <span>Trop grande</span>
              </div>
            </div>

            {/* Recommandations en 1 clic si la monture est trop grande ou trop petite */}
            {fitVerdict.status !== 'ideal' && fitVerdict.recommendations.length > 0 && (
              <div className="border-t border-black/8 pt-[10px]">
                <p className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                  Modèles mieux adaptés à votre visage :
                </p>
                <div className="mt-[8px] flex flex-wrap gap-[8px]">
                  {fitVerdict.recommendations.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => handleSelectFrameThumbnail(rec)}
                      className="inline-flex cursor-pointer items-center gap-[6px] rounded-full border border-[#1b2a4a]/25 bg-white px-[12px] py-[5px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] transition-colors hover:border-[#c5a059] hover:bg-[#c5a059] hover:text-[#0f172a]"
                    >
                      <span>{rec.name}</span>
                      <span className="opacity-80">{rec.optical.frameWidthMm} mm</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <p className="font-sans text-[16px] font-normal leading-[1.5] text-[#49556e]">
            {userPhotoDataUrl
              ? 'Votre photo est prête. Comparez les autres modèles ci-dessous.'
              : 'Choisissez un modèle ci-dessous pour comparer sur votre visage.'}
          </p>

          {/* Rangée horizontale des vignettes HD 2x filtrées strictement par catégorie (Soleil / Vue / Photogray) */}
          <div className="flex w-full flex-col gap-[10px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {womenSameCategory.length > 0 && (
                  <button
                    type="button"
                    data-active-pill={catalogTab === 'femme' ? 'true' : undefined}
                    onClick={() => setCatalogTab('femme')}
                    className={`cursor-pointer rounded-full px-3 py-1 font-sans text-[12px] font-semibold transition-colors ${
                      catalogTab === 'femme'
                        ? 'bg-[#1b2a4a] text-white'
                        : 'bg-white text-[#49556e] hover:text-[#1b2a4a]'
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
                    className={`cursor-pointer rounded-full px-3 py-1 font-sans text-[12px] font-semibold transition-colors ${
                      catalogTab === 'homme'
                        ? 'bg-[#1b2a4a] text-white'
                        : 'bg-white text-[#49556e] hover:text-[#1b2a4a]'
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
                      src={`/images/montures/${frame.id}.webp`}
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

          {/* Consentement vie privée explicite avant tout envoi de photo à l'IA (OpenRouter / Gemini) */}
          <label
            className={`flex w-full cursor-pointer items-start gap-[10px] rounded-[12px] border p-[14px] transition-colors ${
              consentWarning
                ? 'border-[#b42318] bg-[#fef3f2]'
                : aiPrivacyConsent
                  ? 'border-[#6b8e78] bg-[#f4f8f5]'
                  : 'border-[#cbd5e1] bg-[#f8f9fa]'
            }`}
          >
            <input
              type="checkbox"
              checked={aiPrivacyConsent}
              onChange={(e) => {
                const checked = e.target.checked
                setAiPrivacyConsent(checked)
                if (checked) {
                  setConsentWarning(false)
                  setErrorMessage(null)
                }
              }}
              className="mt-[3px] size-[18px] shrink-0 cursor-pointer accent-[#1b2a4a]"
            />
            <span className="font-sans text-[12.5px] leading-[1.45] text-[#1b2a4a]">
              <strong>Accord confidentialité :</strong> j’accepte que ma photo soit transmise
              temporairement au service d’IA (OpenRouter / Gemini) uniquement pour afficher cet
              essayage. <strong>Ma photo n’est ni conservée ni stockée.</strong>
            </span>
          </label>

          {/* Bloc beige exact Figma (783:5351) */}
          <div className="w-full rounded-[12px] bg-[#f3ecde] p-[16px]">
            <p className="font-sans text-[13px] font-normal leading-[1.4] text-[#1b2a4a]">
              Une photo de face, bien éclairée et sans lunettes, pour un meilleur aperçu.
            </p>
          </div>

          {/* Message d'aide discret en cas de souci réseau ou photo */}
          {errorMessage && (
            <div className="flex w-full flex-col gap-2 rounded-[12px] border border-[#e6d7b8] bg-white p-3.5">
              <p className="font-sans text-[13px] leading-[1.45] text-[#7c5c1f]">
                {errorMessage}
              </p>
            </div>
          )}

          {/* Boutons exacts Figma : "Voir le résultat" + "Changer ma photo" */}
          <button
            type="button"
            data-btn-primary="true"
            disabled={isGenerating}
            onClick={handleClickSeeResult}
            className="hidden h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-semibold leading-[1.2] text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33] disabled:cursor-wait disabled:opacity-65 lg:flex"
          >
            {isGenerating ? 'Application en cours…' : 'Voir le résultat'}
          </button>

          {generatedForActiveFrame && (
            <button
              type="button"
              onClick={() => {
                void saveImageToPhoneGallery(
                  generatedForActiveFrame,
                  `fila-optique-${selectedFrame.id}`,
                )
              }}
              className="flex h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[20px] font-sans text-[15px] font-bold text-[#7a5c1e] transition-colors hover:bg-[#f3ecde]"
            >
              Enregistrer dans ma galerie
            </button>
          )}

          <button
            type="button"
            data-btn-secondary="true"
            onClick={() => setShowPhotoSourceMenu((prev) => !prev)}
            className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[15.5px] font-semibold leading-[1.2] text-[#1b2a4a] transition-colors hover:bg-[#eef2f6]"
          >
            Changer ma photo
          </button>
        </aside>
      </div>

      {/* Barre d'action fixe Mobile (Figma 59:922) */}
      <div className="fixed right-0 bottom-0 left-0 z-40 flex items-center gap-[10px] border-t border-[#e2e8f0] bg-white/98 px-[16px] pt-[12px] pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(27,42,74,0.08)] backdrop-blur-xs lg:hidden">
        {generatedForActiveFrame && (
          <button
            type="button"
            onClick={() => {
              void saveImageToPhoneGallery(
                generatedForActiveFrame,
                `fila-optique-${selectedFrame.id}`,
              )
            }}
            className="flex h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[14px] font-sans text-[13.5px] font-bold text-[#7a5c1e]"
          >
            Galerie ↓
          </button>
        )}
        <button
          type="button"
          data-btn-primary="true"
          disabled={isGenerating}
          onClick={handleClickSeeResult}
          className="flex h-[48px] flex-1 cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[20px] font-sans text-[15.5px] font-semibold leading-[1.2] text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33] disabled:cursor-wait disabled:opacity-65"
        >
          {isGenerating ? 'Application en cours…' : 'Voir le résultat'}
        </button>
      </div>
    </main>
  )
}
