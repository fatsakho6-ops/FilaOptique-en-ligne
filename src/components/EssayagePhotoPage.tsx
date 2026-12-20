import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ALL_FRAMES,
  getFrameStockCount,
  MEN_CATALOG_FRAMES,
  WHATSAPP_URL,
  WOMEN_CATALOG_FRAMES,
  type FrameProduct,
} from '../data/accueilData'
import { getTryOnFrontPngUrl, preloadFrame360Views } from '../data/frame360Views'
import {
  drawLiveMirrorFrame,
  extractFaceMetrics,
  getVideoFaceLandmarker,
  loadPreparedTryOnFrame,
  renderAnatomicalFallbackTryOn,
  selectPrimaryFaceIndex,
  type PreparedLiveFrame,
  type SmoothedMirrorPose,
} from '../utils/faceTryOnEngine'
import { verifyAndCompositeAiTryOn } from '../utils/faceFidelityGuard'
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
  onAddToCart?: (frame: FrameProduct) => void
  onOpenStudio?: (frameId: string) => void
}

function compressClientPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const maxSide = 576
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
      resolve(canvas.toDataURL('image/jpeg', 0.78))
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
      const maxSide = 768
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
      resolve(canvas.toDataURL('image/jpeg', 0.82))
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
  onChooseFrameForOrder,
  onAddToCart,
}: EssayagePhotoPageProps) {
  const [catalogTab, setCatalogTab] = useState<'femme' | 'homme'>(
    selectedFrame.category === 'Homme' ? 'homme' : 'femme',
  )
  const [lensTypeTab, setLensTypeTab] = useState<'Vue' | 'Soleil' | 'Photogray'>(selectedFrame.type)
  const [userPhotoDataUrl, setUserPhotoDataUrl] = useState<string | null>(null)

  // Cache en mémoire pendant la visite uniquement (effacé à la fermeture, rien gardé sur le serveur)
  const [localResultsByFrame, setLocalResultsByFrame] = useState<Record<string, string>>({})
  const [aiResultsByFrame, setAiResultsByFrame] = useState<Record<string, string>>({})

  const [showOriginal, setShowOriginal] = useState(false)
  const [showPhotoSourceMenu, setShowPhotoSourceMenu] = useState(false)

  // Mode Miroir en direct (style Le Petit Lunetier, 30 FPS temps réel gratuit)
  const [liveMirrorMode, setLiveMirrorMode] = useState(false)
  const [liveMirrorReady, setLiveMirrorReady] = useState(false)

  // Mode Comparaison côte à côte de 2 montures essayées (style EasyLunettes)
  const [compareMode, setCompareMode] = useState(false)
  const [compareLeftId, setCompareLeftId] = useState<string | null>(null)
  const [compareRightId, setCompareRightId] = useState<string | null>(null)

  // Caméra selfie / miroir
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)

  // État discret non-bloquant du rendu IA en cours + fondu doux à l'arrivée
  const [aiPendingFrameId, setAiPendingFrameId] = useState<string | null>(null)
  const [aiFadedInSrc, setAiFadedInSrc] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const cameraInputRef = useRef<HTMLInputElement | null>(null)
  const carouselRef = useRef<HTMLDivElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const liveRafRef = useRef<number | null>(null)
  const preparedLiveFrameRef = useRef<PreparedLiveFrame | null>(null)
  const selectedFrameRef = useRef<FrameProduct>(selectedFrame)
  const streamRef = useRef<MediaStream | null>(null)
  const localSeqRef = useRef(0)
  const aiAbortRef = useRef<AbortController | null>(null)
  const aiInFlightKeyRef = useRef<string | null>(null)
  const aiCacheRef = useRef<Record<string, string>>({})
  const localCacheRef = useRef<Record<string, string>>({})

  useEffect(() => {
    selectedFrameRef.current = selectedFrame
    setCatalogTab(selectedFrame.category === 'Homme' ? 'homme' : 'femme')
    setShowOriginal(false)
  }, [selectedFrame])

  // Précharge la monture courante pour le Miroir en direct (changement instantané 0 ms)
  useEffect(() => {
    if (!liveMirrorMode) return
    let active = true
    void loadPreparedTryOnFrame(getTryOnFrontPngUrl(selectedFrame.id), selectedFrame.type)
      .then((prepared) => {
        if (active) preparedLiveFrameRef.current = prepared
      })
      .catch(() => {
        // ignore
      })
    return () => {
      active = false
    }
  }, [liveMirrorMode, selectedFrame.id, selectedFrame.type])

  // Annule toute requête IA en cours en quittant la page
  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort()
    }
  }, [])

  // Filtre interactif par catégorie (Vue / Soleil / Photogray) + Femme / Homme
  const matchesLensCategory = useCallback(
    (f: FrameProduct) =>
      f.type === lensTypeTab ||
      (lensTypeTab === 'Photogray' && Boolean(f.compatibleTypes?.includes('Photogray'))),
    [lensTypeTab],
  )
  const womenSameCategory = useMemo(
    () => WOMEN_CATALOG_FRAMES.filter(matchesLensCategory),
    [matchesLensCategory],
  )
  const menSameCategory = useMemo(
    () => MEN_CATALOG_FRAMES.filter(matchesLensCategory),
    [matchesLensCategory],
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

  const scrollCarouselBy = (delta: number) => {
    carouselRef.current?.scrollBy({ left: delta, behavior: 'smooth' })
  }

  const stopCamera = useCallback(() => {
    if (liveRafRef.current !== null) {
      window.cancelAnimationFrame(liveRafRef.current)
      liveRafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraOpen(false)
    setCameraStarting(false)
    setLiveMirrorMode(false)
    setLiveMirrorReady(false)
  }, [])

  const startLiveMirror = useCallback(async () => {
    setShowPhotoSourceMenu(false)
    setCompareMode(false)
    setCameraError(null)
    setLiveMirrorMode(true)
    setLiveMirrorReady(false)
    setCameraOpen(true)
    setCameraStarting(true)

    if (!navigator.mediaDevices?.getUserMedia) {
      stopCamera()
      setCameraError(
        'Le miroir en direct n’est pas disponible sur ce navigateur. Utilisez "Prendre un selfie" ou "Importer une photo".',
      )
      return
    }

    let stream: MediaStream
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        })
      } catch (firstErr: unknown) {
        const errName = firstErr instanceof Error ? firstErr.name : ''
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          throw firstErr
        }
        // Fallback simple si facingMode n'est pas supporté sur la webcam
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      }
    } catch {
      stopCamera()
      setCameraError('Caméra indisponible ? Importez simplement une photo de face.')
      return
    }

    streamRef.current = stream

    // Attendre que l'élément <video> soit monté par React (évite videoRef.current === null)
    let video = videoRef.current
    for (let i = 0; i < 12 && !video; i++) {
      await new Promise((r) => window.requestAnimationFrame(r))
      video = videoRef.current
    }
    if (!video || !streamRef.current) {
      stopCamera()
      return
    }

    try {
      video.srcObject = stream
      video.setAttribute('playsinline', 'true')
      video.muted = true
      await video.play()
    } catch {
      // Sur certains navigateurs mobiles, play() peut nécessiter un second essai silencieux
    }

    setCameraStarting(false)
    setLiveMirrorReady(true)

    // Charger MediaPipe + monture EN ARRIÈRE-PLAN sans jamais bloquer ni couper la vidéo en direct
    try {
      const [landmarker, prepared] = await Promise.all([
        getVideoFaceLandmarker(),
        loadPreparedTryOnFrame(
          getTryOnFrontPngUrl(selectedFrameRef.current.id),
          selectedFrameRef.current.type,
        ),
      ])
      if (!streamRef.current) return
      preparedLiveFrameRef.current = prepared

      let lastVideoTime = -1
      let smoothedPose: SmoothedMirrorPose | null = null
      let frameCounter = 0
      let liveBrightness = 1.0
      const probeCanvas = document.createElement('canvas')
      probeCanvas.width = 24
      probeCanvas.height = 18
      const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true })

      const tick = () => {
        const v = videoRef.current
        const canvas = liveCanvasRef.current
        if (!v || !canvas || !streamRef.current) return
        if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
          if (canvas.width !== v.videoWidth || canvas.height !== v.videoHeight) {
            canvas.width = v.videoWidth
            canvas.height = v.videoHeight
          }
          const ctx = canvas.getContext('2d')
          if (ctx && v.currentTime !== lastVideoTime) {
            lastVideoTime = v.currentTime
            frameCounter++
            // Échantillonne la luminosité réelle de la caméra toutes les 10 images (0 impact FPS)
            if (probeCtx && frameCounter % 10 === 1) {
              probeCtx.drawImage(v, 0, 0, 24, 18)
              const px = probeCtx.getImageData(6, 4, 12, 10).data
              let sum = 0
              const count = px.length / 4
              for (let i = 0; i < px.length; i += 4) {
                sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
              }
              const avgLum = count > 0 ? sum / count : 135
              const targetB = Math.max(0.76, Math.min(1.16, 0.68 + (avgLum / 255) * 0.62))
              liveBrightness = liveBrightness * 0.7 + targetB * 0.3
            }

            ctx.clearRect(0, 0, canvas.width, canvas.height)
            try {
              const det = landmarker.detectForVideo(v, performance.now())
              const idx = selectPrimaryFaceIndex(det.faceLandmarks)
              if (idx >= 0 && preparedLiveFrameRef.current) {
                const matrix = det.facialTransformationMatrixes?.[idx] ?? null
                const metrics = extractFaceMetrics(
                  det.faceLandmarks[idx],
                  canvas.width,
                  canvas.height,
                  true,
                  matrix,
                )
                if (metrics) {
                  smoothedPose = drawLiveMirrorFrame(
                    ctx,
                    preparedLiveFrameRef.current,
                    metrics,
                    selectedFrameRef.current.optical.frameWidthMm,
                    smoothedPose,
                    liveBrightness,
                  )
                }
              } else {
                smoothedPose = null
              }
            } catch {
              // Ignore single-frame detection glitch smoothly
            }
          }
        }
        liveRafRef.current = window.requestAnimationFrame(tick)
      }
      liveRafRef.current = window.requestAnimationFrame(tick)
    } catch {
      // Si MediaPipe ne démarre pas sur un appareil ancien, la vidéo reste active pour prendre un selfie
    }
  }, [stopCamera])

  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [stopCamera])

  const openCamera = useCallback(async () => {
    setShowPhotoSourceMenu(false)
    setCameraError(null)

    // Sur téléphone (iPhone / Android), ouvrir l'appareil photo natif en selfie (capture="user") :
    // fiable à 100%, ne bloque jamais sur les permissions Safari / navigateur WhatsApp / appel en cours.
    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
    if (isMobileDevice && cameraInputRef.current) {
      cameraInputRef.current.click()
      return
    }

    setCameraOpen(true)
    setCameraStarting(true)

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraOpen(false)
      setCameraStarting(false)
      if (cameraInputRef.current) {
        cameraInputRef.current.click()
        return
      }
      setCameraError(
        'La caméra n’est pas disponible sur ce navigateur. Importez une photo depuis votre appareil.',
      )
      return
    }

    try {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        })
      } catch (firstErr: unknown) {
        const errName = firstErr instanceof Error ? firstErr.name : ''
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          throw firstErr
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      }
      streamRef.current = stream
      let video = videoRef.current
      for (let i = 0; i < 12 && !video; i++) {
        await new Promise((r) => window.requestAnimationFrame(r))
        video = videoRef.current
      }
      if (video) {
        video.srcObject = stream
        video.setAttribute('playsinline', 'true')
        video.muted = true
        await video.play().catch(() => {})
      }
      setCameraStarting(false)
    } catch {
      stopCamera()
      setCameraError('Caméra indisponible ? Importez simplement une photo de face.')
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
   * 1 clic sur une monture :
   * 1) Pose immédiate dans le téléphone (MediaPipe < 1 s)
   * 2) En parallèle, lance automatiquement /api/virtual-try-on (timeout 10 s, annule la requête précédente)
   * 3) Quand l'IA répond, fondu doux automatique à la place de l'aperçu local
   * 4) Si l'IA échoue ou dépasse 10 s, garde silencieusement l'aperçu local sans message d'erreur
   */
  const runInstantAndAutoAiTryOn = useCallback(
    async (
      frame: FrameProduct,
      options?: {
        explicitPhoto?: string | null
      },
    ) => {
      const seq = ++localSeqRef.current
      setShowOriginal(false)

      // 1. Préparer la photo source (photo du client ou portrait démo)
      const clientPhoto = options?.explicitPhoto ?? userPhotoDataUrl
      const isRealClientPhoto = Boolean(clientPhoto)
      let sourcePhoto: string
      try {
        sourcePhoto =
          clientPhoto ?? (await fetchUrlAsCompressedDataUrl(defaultPortraitUrl))
      } catch {
        return
      }

      // 2. Lancer en VRAI PARALLÈLE : pose locale immédiate (MediaPipe) + rendu réaliste IA (uniquement sur la vraie photo du client)
      const localPromise = localCacheRef.current[frame.id]
        ? Promise.resolve()
        : renderAnatomicalFallbackTryOn({
            userFaceDataUrl: sourcePhoto,
            framePngUrl: getTryOnFrontPngUrl(frame.id),
            frameWidthMm: frame.optical.frameWidthMm,
            frameType: frame.type,
          })
            .then((localUrl) => {
              if (localSeqRef.current === seq) {
                localCacheRef.current = { ...localCacheRef.current, [frame.id]: localUrl }
                setLocalResultsByFrame((prev) => ({ ...prev, [frame.id]: localUrl }))
              }
            })
            .catch(() => {
              // Keep base photo if local render cannot initialize
            })

      // Ne jamais consommer de crédit IA payant sur le portrait de démonstration par défaut
      if (!isRealClientPhoto) {
        await localPromise
        return
      }

      // 3. Si déjà en cache IA ou déjà en cours pour exactement cette photo + monture -> ne pas relancer (évite tout doublon facturé)
      const requestKey = `${sourcePhoto.length}:${sourcePhoto.slice(-24)}:${frame.id}`
      if (aiCacheRef.current[frame.id] || aiInFlightKeyRef.current === requestKey) {
        await localPromise
        return
      }

      // Annuler toute requête IA précédente avant de lancer la nouvelle monture
      aiAbortRef.current?.abort()
      const controller = new AbortController()
      aiAbortRef.current = controller
      aiInFlightKeyRef.current = requestKey
      setAiPendingFrameId(frame.id)

      const aiPromise = generatePhotorealisticAITryOn({
        userFaceDataUrl: sourcePhoto,
        frame,
        signal: controller.signal,
        timeoutMs: 25000,
      })
        .then(async ({ imageDataUrl }) => {
          if (controller.signal.aborted) return
          // Vérifier que l'IA n'a pas altéré le visage / la peau / le foulard / le fond ;
          // si l'IA a modifié le visage, on garde la photo d'origine avec les lunettes superposées.
          const safeComposite = await verifyAndCompositeAiTryOn(sourcePhoto, imageDataUrl)
          if (controller.signal.aborted || !safeComposite) return
          aiCacheRef.current = { ...aiCacheRef.current, [frame.id]: safeComposite }
          setAiResultsByFrame((prev) => ({ ...prev, [frame.id]: safeComposite }))
        })
        .catch(() => {
          // Échec ou crédit épuisé : on garde silencieusement la pose automatique sur le visage
        })
        .finally(() => {
          if (aiAbortRef.current === controller) {
            aiAbortRef.current = null
            aiInFlightKeyRef.current = null
            setAiPendingFrameId((curr) => (curr === frame.id ? null : curr))
          }
        })

      await Promise.all([localPromise, aiPromise])
    },
    [userPhotoDataUrl, defaultPortraitUrl],
  )

  // Déclenchement unique (1 seul appel par monture, zéro doublon)
  useEffect(() => {
    if (cameraOpen) return
    if (localCacheRef.current[selectedFrame.id] && (!userPhotoDataUrl || aiCacheRef.current[selectedFrame.id])) {
      return
    }
    void runInstantAndAutoAiTryOn(selectedFrame, { explicitPhoto: userPhotoDataUrl })
  }, [cameraOpen, selectedFrame, userPhotoDataUrl, runInstantAndAutoAiTryOn])

  const resetCachesForNewPhoto = () => {
    aiAbortRef.current?.abort()
    aiAbortRef.current = null
    aiInFlightKeyRef.current = null
    setAiPendingFrameId(null)
    aiCacheRef.current = {}
    localCacheRef.current = {}
    setAiResultsByFrame({})
    setLocalResultsByFrame({})
    setShowOriginal(false)
  }

  const handleCaptureSelfie = () => {
    const video = videoRef.current
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Patientez une seconde le temps que l’image de la caméra apparaisse.')
      return
    }

    const maxSide = 576
    const scale = Math.min(maxSide / video.videoWidth, maxSide / video.videoHeight, 1)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    const capturedDataUrl = canvas.toDataURL('image/jpeg', 0.78)
    stopCamera()
    resetCachesForNewPhoto()
    setUserPhotoDataUrl(capturedDataUrl)
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    try {
      stopCamera()
      setShowPhotoSourceMenu(false)
      const compressedDataUrl = await compressClientPhoto(file)
      resetCachesForNewPhoto()
      setUserPhotoDataUrl(compressedDataUrl)
    } catch {
      // Ignore unreadable file silently
    }
  }

  const handleSelectFrameThumbnail = (frame: FrameProduct) => {
    onSelectFrame(frame)
    setShowOriginal(false)
  }

  const originalSrc = userPhotoDataUrl ?? defaultPortraitUrl
  const localSrc = localResultsByFrame[selectedFrame.id] ?? null
  const aiSrc = aiResultsByFrame[selectedFrame.id] ?? null
  const bestAvailableSrc = aiSrc ?? localSrc ?? originalSrc
  const isAiRunningForCurrent = aiPendingFrameId === selectedFrame.id && !aiSrc

  // Liste des montures déjà essayées pendant cette visite (pour comparaison côte à côte style EasyLunettes)
  const triedEntries = useMemo(() => {
    const ids = Array.from(
      new Set([...Object.keys(aiResultsByFrame), ...Object.keys(localResultsByFrame)]),
    )
    return ids
      .map((id) => {
        const frame = ALL_FRAMES.find((f) => f.id === id)
        const src = aiResultsByFrame[id] ?? localResultsByFrame[id]
        if (!frame || !src) return null
        return { frame, src }
      })
      .filter((item): item is { frame: FrameProduct; src: string } => item !== null)
  }, [aiResultsByFrame, localResultsByFrame])

  useEffect(() => {
    if (triedEntries.length >= 2) {
      setCompareLeftId((prev) =>
        prev && triedEntries.some((e) => e.frame.id === prev) ? prev : triedEntries[0].frame.id,
      )
      setCompareRightId((prev) =>
        prev && triedEntries.some((e) => e.frame.id === prev)
          ? prev
          : triedEntries[triedEntries.length - 1].frame.id,
      )
    } else if (compareMode) {
      setCompareMode(false)
    }
  }, [triedEntries, compareMode])

  const compareLeftEntry =
    triedEntries.find((e) => e.frame.id === compareLeftId) ?? triedEntries[0] ?? null
  const compareRightEntry =
    triedEntries.find((e) => e.frame.id === compareRightId) ??
    triedEntries[1] ??
    triedEntries[0] ??
    null

  const handleClickSeeResult = () => {
    onOpenResultModal({
      snapshotDataUrl: bestAvailableSrc,
      frame: selectedFrame,
    })
  }

  const currentStep = aiSrc || localSrc ? 3 : userPhotoDataUrl ? 2 : 1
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
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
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
          Essayez avant de <span className="italic text-[#7a5c1e]">choisir</span>
        </h1>

        <p
          aria-label="Étapes de l’essayage"
          className="font-sans text-[14px] font-semibold leading-[1.4] text-[#49556e]"
        >
          <span className={currentStep === 1 ? 'text-[#1b2a4a]' : ''}>1 - Ma photo</span>
          <span className="mx-3 text-[#c8cdd6]">/</span>
          <span className={currentStep === 2 ? 'text-[#1b2a4a]' : ''}>2 - Ma monture</span>
          <span className="mx-3 text-[#c8cdd6]">/</span>
          <span className={currentStep === 3 ? 'text-[#1b2a4a]' : ''}>3 - Résultat</span>
        </p>
      </div>

      {/* Corps 2 colonnes équilibrées (zéro débordement sur tous les écrans) */}
      <div className="grid w-full grid-cols-1 items-start gap-[20px] lg:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] lg:gap-[32px]">
        {/* COLONNE GAUCHE : Sélecteur Photo / Miroir en direct / Comparer 2 montures */}
        <section className="flex w-full min-w-0 flex-col gap-[12px]">
          {/* Barre de modes (le meilleur de Le Petit Lunetier + EasyLunettes, simple et accessible) */}
          <div
            role="tablist"
            aria-label="Mode d'essayage virtuel"
            className="flex flex-wrap items-center gap-[8px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!liveMirrorMode && !compareMode}
              data-active-pill={!liveMirrorMode && !compareMode ? 'true' : undefined}
              onClick={() => {
                if (cameraOpen) stopCamera()
                setCompareMode(false)
              }}
              className={`inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-full px-[14px] font-sans text-[13px] font-semibold transition-colors ${
                !liveMirrorMode && !compareMode
                  ? 'bg-[#1b2a4a] text-white'
                  : 'border border-[#cbd5e1] bg-white text-[#475569] hover:border-[#1b2a4a] hover:text-[#1b2a4a]'
              }`}
            >
              <span>Sur ma photo</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={liveMirrorMode}
              data-active-pill={liveMirrorMode ? 'true' : undefined}
              onClick={() => {
                if (liveMirrorMode) {
                  stopCamera()
                } else {
                  void startLiveMirror()
                }
              }}
              className={`inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-full px-[14px] font-sans text-[13px] font-semibold transition-colors ${
                liveMirrorMode
                  ? 'bg-[#1b2a4a] text-white'
                  : 'border border-[#cbd5e1] bg-white text-[#475569] hover:border-[#1b2a4a] hover:text-[#1b2a4a]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-[7px] rounded-full ${liveMirrorMode ? 'animate-pulse bg-[#34d399]' : 'bg-[#c5a059]'}`}
              />
              <span>Miroir en direct</span>
            </button>

            {triedEntries.length >= 2 && (
              <button
                type="button"
                role="tab"
                aria-selected={compareMode}
                data-active-pill={compareMode ? 'true' : undefined}
                onClick={() => {
                  if (cameraOpen) stopCamera()
                  setCompareMode((prev) => !prev)
                }}
                className={`inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-full px-[14px] font-sans text-[13px] font-semibold transition-colors ${
                  compareMode
                    ? 'bg-[#1b2a4a] text-white'
                    : 'border border-[#c5a059] bg-[#fbf7ee] text-[#7a5c1e] hover:bg-[#f3ecde]'
                }`}
              >
                <span>Comparer ({triedEntries.length})</span>
              </button>
            )}
          </div>

          {compareMode && compareLeftEntry && compareRightEntry ? (
            /* VUE COMPARAISON CÔTÉ À CÔTE (style EasyLunettes) */
            <div className="grid w-full grid-cols-1 gap-[12px] rounded-[20px] border border-[#e2e8f0] bg-white p-[14px] shadow-[0_8px_28px_rgba(27,42,74,0.08)] sm:grid-cols-2 sm:p-[16px]">
              {[
                {
                  slot: 'Gauche',
                  entry: compareLeftEntry,
                  selectedId: compareLeftEntry.frame.id,
                  onChangeId: setCompareLeftId,
                },
                {
                  slot: 'Droite',
                  entry: compareRightEntry,
                  selectedId: compareRightEntry.frame.id,
                  onChangeId: setCompareRightId,
                },
              ].map(({ slot, entry, selectedId, onChangeId }) => (
                <div
                  key={slot}
                  className="flex flex-col gap-[10px] rounded-[14px] border border-[#e2e8f0] bg-[#f8f9fa] p-[10px]"
                >
                  <select
                    aria-label={`Monture ${slot}`}
                    value={selectedId}
                    onChange={(e) => onChangeId(e.target.value)}
                    className="h-[36px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[10px] font-sans text-[13px] font-semibold text-[#1b2a4a]"
                  >
                    {triedEntries.map((item) => (
                      <option key={item.frame.id} value={item.frame.id}>
                        {item.frame.name} - {item.frame.price}
                      </option>
                    ))}
                  </select>

                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px] bg-[#eceae5]">
                    <img
                      src={entry.src}
                      alt={`Essai ${entry.frame.name}`}
                      className="block size-full object-cover"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-[8px]">
                    <div className="min-w-0">
                      <p className="truncate font-serif text-[17px] font-bold text-[#1b2a4a]">
                        {entry.frame.name}
                      </p>
                      <p className="font-sans text-[13px] font-bold text-[#7a5c1e]">
                        {entry.frame.price}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-btn-primary="true"
                      onClick={() => onChooseFrameForOrder(entry.frame)}
                      className="h-[34px] shrink-0 cursor-pointer rounded-[10px] bg-[#1b2a4a] px-[12px] font-sans text-[12.5px] font-semibold text-white transition-colors hover:bg-[#111c33]"
                    >
                      Choisir
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
          <div className="relative aspect-[4/3] max-h-[520px] w-full overflow-hidden rounded-[20px] bg-[#eceae5] shadow-[0_8px_28px_rgba(27,42,74,0.08)] sm:rounded-[24px]">
            {cameraOpen ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  autoPlay
                  muted
                  className="block size-full -scale-x-100 object-cover"
                />
                {liveMirrorMode && (
                  <canvas
                    ref={liveCanvasRef}
                    className="pointer-events-none absolute inset-0 block size-full object-cover"
                  />
                )}
                {!cameraStarting && !liveMirrorMode && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-[68%] w-[52%] rounded-full border-2 border-dashed border-white/85 shadow-[0_0_0_9999px_rgba(27,42,74,0.32)]" />
                  </div>
                )}

                {liveMirrorMode && liveMirrorReady && (
                  <div className="pointer-events-none absolute top-[14px] left-[14px] inline-flex items-center gap-[7px] rounded-full bg-[#1b2a4a]/85 px-[12px] py-[6px] font-sans text-[12px] font-semibold text-white backdrop-blur-xs">
                    <span className="size-[7px] animate-pulse rounded-full bg-[#34d399]" />
                    <span>Miroir en direct - {selectedFrame.name}</span>
                  </div>
                )}

                {cameraStarting && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#1b2a4a]/65 text-white">
                    <div className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    <p className="font-sans text-[14px] font-medium">
                      {liveMirrorMode ? 'Préparation du miroir en direct...' : 'Ouverture de la caméra...'}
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
                      {liveMirrorMode ? 'Quitter le miroir' : 'Annuler'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureSelfie}
                      className="h-[44px] cursor-pointer rounded-full bg-[#1b2a4a] px-[24px] font-sans text-[13.5px] font-semibold text-white shadow-md transition-colors hover:bg-[#24375f]"
                    >
                      {liveMirrorMode ? 'Capturer pour rendu réaliste' : 'Prendre la photo'}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Couche 1 : Aperçu immédiat dans le téléphone (MediaPipe) ou photo originale */}
                <img
                  src={showOriginal ? originalSrc : (localSrc ?? originalSrc)}
                  alt={`Aperçu photo - ${selectedFrame.name}`}
                  className="block size-full object-cover"
                />

                {/* Couche 2 : Rendu réaliste IA qui apparaît automatiquement en fondu doux */}
                {aiSrc && !showOriginal && (
                  <img
                    key={aiSrc}
                    src={aiSrc}
                    alt={`Rendu réaliste - ${selectedFrame.name}`}
                    onLoad={() => setAiFadedInSrc(aiSrc)}
                    className={`pointer-events-none absolute inset-0 block size-full object-cover transition-opacity duration-500 ease-out ${
                      aiFadedInSrc === aiSrc ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}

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

                {/* Petit indicateur discret NON-BLOQUANT pendant le rendu réaliste IA */}
                {isAiRunningForCurrent && !showOriginal && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="pointer-events-none absolute bottom-[16px] left-[16px] inline-flex items-center gap-[8px] rounded-full bg-[#1b2a4a]/88 px-[14px] py-[7px] font-sans text-[12px] font-medium text-white shadow-sm backdrop-blur-xs sm:bottom-[21.6px] sm:left-[21.6px]"
                  >
                    <span className="size-[7px] animate-pulse rounded-full bg-[#c5a059]" />
                    <span>Rendu réaliste...</span>
                  </div>
                )}

                {/* Bouton discret "Voir l'original" */}
                {(localSrc || aiSrc) && (
                  <button
                    type="button"
                    onClick={() => setShowOriginal((prev) => !prev)}
                    className="absolute right-[16px] bottom-[16px] cursor-pointer rounded-full bg-white/92 px-[16px] py-[8px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] shadow-xs backdrop-blur-xs transition-colors hover:bg-white sm:right-[21.6px] sm:bottom-[21.6px]"
                  >
                    {showOriginal ? 'Voir avec la monture' : 'Voir l’original'}
                  </button>
                )}
              </>
            )}
          </div>
          )}

          {cameraError && (
            <p className="rounded-[12px] bg-[#f3ecde] px-4 py-2.5 font-sans text-[13px] text-[#1b2a4a]">
              {cameraError}
            </p>
          )}

          {/* Mention indicative calme sous la photo (desktop) */}
          <p className="hidden font-sans text-[12.5px] font-normal leading-[1.45] text-[#49556e] lg:block">
            Aperçu indicatif. Un essai en boutique permet de confirmer le confort et la taille.
          </p>
        </section>

        {/* COLONNE DROITE (et juste sous la photo sur mobile) : Carte structurée, espacements harmonieux */}
        <aside className="flex w-full min-w-0 flex-col gap-[18px] rounded-[20px] border border-[#e2e8f0] bg-white p-[18px] shadow-[0_6px_24px_rgba(27,42,74,0.06)] sm:p-[24px]">
          {/* 1. RANGÉE DES MONTURES (Femme / Homme + Vue / Soleil / Photogray + flèches + noms) */}
          <div className="flex w-full flex-col gap-[10px]">
            <div className="flex flex-wrap items-center justify-between gap-[8px]">
              <div className="flex flex-wrap items-center gap-[6px]">
                {womenSameCategory.length > 0 && (
                  <button
                    type="button"
                    data-active-pill={catalogTab === 'femme' ? 'true' : undefined}
                    onClick={() => setCatalogTab('femme')}
                    className={`h-[30px] cursor-pointer rounded-full px-[12px] font-sans text-[12px] font-semibold transition-colors ${
                      catalogTab === 'femme'
                        ? 'bg-[#1b2a4a] text-white'
                        : 'border border-[#cbd5e1] bg-[#f8f9fa] text-[#475569] hover:border-[#1b2a4a] hover:text-[#1b2a4a]'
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
                    className={`h-[30px] cursor-pointer rounded-full px-[12px] font-sans text-[12px] font-semibold transition-colors ${
                      catalogTab === 'homme'
                        ? 'bg-[#1b2a4a] text-white'
                        : 'border border-[#cbd5e1] bg-[#f8f9fa] text-[#475569] hover:border-[#1b2a4a] hover:text-[#1b2a4a]'
                    }`}
                  >
                    Homme ({menSameCategory.length})
                  </button>
                )}
              </div>

              {/* Filtre Vue / Soleil / Photogray */}
              <div className="flex flex-wrap items-center gap-[5px]">
                {(['Vue', 'Soleil', 'Photogray'] as const).map((lens) => {
                  const active = lensTypeTab === lens
                  return (
                    <button
                      key={lens}
                      type="button"
                      data-active-pill={active ? 'true' : undefined}
                      onClick={() => setLensTypeTab(lens)}
                      className={`h-[28px] cursor-pointer rounded-full px-[10px] font-sans text-[11.5px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#1b2a4a] text-white'
                          : 'border border-[#c5a059]/60 bg-[#fbf7ee] text-[#7a5c1e] hover:bg-[#f3ecde]'
                      }`}
                    >
                      {lens}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Carrousel avec flèches visibles + nom sous chaque miniature */}
            <div className="relative flex w-full items-center gap-[6px]">
              <button
                type="button"
                onClick={() => scrollCarouselBy(-220)}
                aria-label="Voir les montures précédentes"
                className="flex size-[30px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#cbd5e1] bg-white text-[#1b2a4a] shadow-xs transition-colors hover:border-[#1b2a4a] hover:bg-[#eef2f6]"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>

              <div
                ref={carouselRef}
                className="flex min-w-0 flex-1 gap-[10px] overflow-x-auto px-[2px] py-[4px] [scrollbar-width:thin]"
              >
                {catalogFrames.map((frame) => {
                  const isSelected = frame.id === selectedFrame.id
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => handleSelectFrameThumbnail(frame)}
                      onMouseEnter={() => preloadFrame360Views(frame)}
                      title={`${frame.name} - ${frame.price}`}
                      className={`flex w-[108px] shrink-0 cursor-pointer flex-col items-center gap-[5px] rounded-[12px] p-[6px] transition-all ${
                        isSelected
                          ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] shadow-xs'
                          : 'border border-[#e2e8f0] bg-[#f8f9fa] hover:border-[#1b2a4a] hover:bg-white'
                      }`}
                    >
                      <div
                        data-studio-photo="true"
                        className="flex h-[48px] w-full items-center justify-center rounded-[8px] bg-white p-1"
                      >
                        <img
                          src={`/images/montures/${frame.id}.png?v=3`}
                          alt={frame.name}
                          width={64}
                          height={40}
                          loading="lazy"
                          decoding="async"
                          style={{ imageRendering: '-webkit-optimize-contrast' }}
                          className="h-[38px] w-[64px] object-contain"
                        />
                      </div>
                      <span className="w-full whitespace-normal break-words text-center font-sans text-[11px] font-semibold leading-[1.25] text-[#1b2a4a]">
                        {frame.name}
                      </span>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={() => scrollCarouselBy(220)}
                aria-label="Voir les montures suivantes"
                className="flex size-[30px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#cbd5e1] bg-white text-[#1b2a4a] shadow-xs transition-colors hover:border-[#1b2a4a] hover:bg-[#eef2f6]"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </div>

          {/* 2. NOM, PRIX, STOCK & TAILLE */}
          <div className="flex w-full flex-col gap-[8px] border-t border-[#eceef2] pt-[16px]">
            <h2 className="font-serif text-[26px] font-bold leading-[1.15] text-[#1b2a4a]">
              {selectedFrame.name}
            </h2>
            <div className="flex flex-wrap items-center gap-[10px]">
              <p className="font-sans text-[20px] font-bold leading-[1.2] text-[#1b2a4a]">
                {selectedFrame.price}
              </p>
              {(() => {
                const qty = getFrameStockCount(selectedFrame)
                const isLow = qty > 0 && qty <= 4
                return (
                  <span
                    className={`inline-flex h-[28px] items-center gap-[6px] rounded-full px-[10px] font-sans text-[12.5px] font-semibold ${
                      qty === 0
                        ? 'border border-[#c5a059] bg-[#fbf7ee] text-[#7a5c1e]'
                        : isLow
                          ? 'border border-[#fed7aa] bg-[#fff3e6] text-[#9a3412]'
                          : 'bg-[#e1e8e4] text-[#1b2a4a]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-[7px] rounded-full ${
                        qty === 0 ? 'bg-[#c5a059]' : isLow ? 'bg-[#ea580c]' : 'bg-[#3d6b52]'
                      }`}
                    />
                    <span>
                      {qty === 0
                        ? 'Sur commande'
                        : isLow
                          ? qty === 1
                            ? 'Il reste 1 article'
                            : `Il reste ${qty} articles`
                          : `En stock (${qty})`}
                    </span>
                  </span>
                )
              })()}
              <span className="inline-flex h-[28px] items-center rounded-full border border-[#e2e8f0] bg-[#f8f9fa] px-[10px] font-sans text-[12px] font-semibold text-[#475569]">
                Monture {selectedFrame.optical.sizeLabel} - {selectedFrame.optical.frameWidthMm} mm
              </span>
            </div>
          </div>

          {/* 3. ACTIONS ALIGNÉES (Voir le résultat + Ajouter au panier + Importer / Selfie + WhatsApp) */}
          <div className="flex w-full flex-col gap-[10px]">
            <div className="grid w-full grid-cols-1 gap-[10px] sm:grid-cols-2">
              <button
                type="button"
                data-btn-primary="true"
                onClick={handleClickSeeResult}
                className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[16px] font-sans text-[14.5px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33]"
              >
                Voir le résultat
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onAddToCart) {
                    onAddToCart(selectedFrame)
                  } else {
                    onChooseFrameForOrder(selectedFrame)
                  }
                }}
                className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#c5a059] px-[16px] font-sans text-[14.5px] font-bold text-[#1b2a4a] shadow-xs transition-all hover:brightness-95"
              >
                Ajouter au panier
              </button>
            </div>

            {/* Conseil clair avant que le client importe sa photo */}
            {!userPhotoDataUrl && (
              <p className="rounded-[10px] bg-[#f3ecde] px-[12px] py-[8px] font-sans text-[12.5px] font-medium leading-[1.4] text-[#1b2a4a]">
                Photo de face, bien éclairée, sans vos lunettes actuelles.
              </p>
            )}

            <div className="grid w-full grid-cols-1 gap-[10px] sm:grid-cols-2">
              <button
                type="button"
                data-btn-secondary="true"
                onClick={() => {
                  setShowPhotoSourceMenu(false)
                  fileInputRef.current?.click()
                }}
                className="flex h-[44px] w-full cursor-pointer items-center justify-center gap-[8px] rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[14px] font-sans text-[13.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#eef2f6]"
              >
                <svg
                  className="size-[17px] shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                <span>{userPhotoDataUrl ? 'Changer la photo' : 'Importer une photo'}</span>
              </button>

              <button
                type="button"
                data-btn-secondary="true"
                onClick={() => void openCamera()}
                className="flex h-[44px] w-full cursor-pointer items-center justify-center gap-[8px] rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[14px] font-sans text-[13.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#eef2f6]"
              >
                <svg
                  className="size-[17px] shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 8a2 2 0 0 1 2-2h2l1.4-2h5.2L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" />
                  <circle cx="12" cy="12.5" r="3" />
                </svg>
                <span>Prendre un selfie</span>
              </button>
            </div>

            {(localSrc || aiSrc) && (
              <button
                type="button"
                onClick={() => {
                  void saveImageToPhoneGallery(bestAvailableSrc, `fila-optique-${selectedFrame.id}`)
                }}
                className="flex h-[44px] w-full cursor-pointer items-center justify-center rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[16px] font-sans text-[14px] font-semibold text-[#7a5c1e] transition-colors hover:bg-[#f3ecde]"
              >
                Enregistrer dans ma galerie
              </button>
            )}

            <a
              href={`https://wa.me/221772435822?text=${encodeURIComponent(
                `Bonjour Fila Optique, je viens d'essayer la monture ${selectedFrame.name} (${selectedFrame.price}) sur le site. Pouvez-vous me donner votre avis ?`,
              )}`}
              target="_blank"
              rel="noreferrer"
              className="flex h-[44px] w-full items-center justify-center gap-[8px] rounded-[12px] border border-[#6b8e78] bg-[#e1e8e4] px-[16px] font-sans text-[13.5px] font-semibold text-[#1b2a4a] transition-colors hover:brightness-95"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              <span>Envoyer mon essai à l&apos;opticien sur WhatsApp</span>
            </a>

            <p className="font-sans text-[12px] leading-[1.45] text-[#475569]">
              Votre photo est utilisée par une IA uniquement pour cet essayage, puis supprimée.
            </p>
          </div>

          {/* 4. AIDE TAILLE VISUELLE (style EasyLunettes) & CONSEIL PHOTO */}
          <div className="flex w-full flex-col gap-[12px] border-t border-[#eceef2] pt-[16px]">
            {/* Mini-schéma visuel des 3 mesures gravées sur la branche */}
            <div className="flex w-full items-center justify-between gap-[12px] rounded-[12px] border border-[#e2e8f0] bg-[#f8f9fa] px-[14px] py-[10px]">
              <svg
                width="108"
                height="40"
                viewBox="0 0 108 40"
                fill="none"
                aria-hidden="true"
                className="shrink-0 text-[#1b2a4a]"
              >
                <rect x="6" y="10" width="36" height="22" rx="7" stroke="currentColor" strokeWidth="2.2" />
                <rect x="66" y="10" width="36" height="22" rx="7" stroke="currentColor" strokeWidth="2.2" />
                <path d="M42 18c4-3 20-3 24 0" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="6" y1="6" x2="42" y2="6" stroke="#c5a059" strokeWidth="1.6" />
                <line x1="44" y1="6" x2="64" y2="6" stroke="#c5a059" strokeWidth="1.6" />
              </svg>
              <div className="grid flex-1 grid-cols-3 gap-[6px] text-center font-sans">
                <div>
                  <p className="text-[12.5px] font-bold text-[#1b2a4a]">52</p>
                  <p className="text-[11px] text-[#475569]">Verre</p>
                </div>
                <div>
                  <p className="text-[12.5px] font-bold text-[#1b2a4a]">18</p>
                  <p className="text-[11px] text-[#475569]">Pont</p>
                </div>
                <div>
                  <p className="text-[12.5px] font-bold text-[#1b2a4a]">140</p>
                  <p className="text-[11px] text-[#475569]">Branche</p>
                </div>
              </div>
            </div>

            <p className="font-sans text-[13px] leading-[1.55] text-[#475569]">
              Pour connaître votre taille, regardez ces 3 chiffres à l’intérieur de la branche de
              vos lunettes actuelles, ou{' '}
              <a
                href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                  `Bonjour Fila Optique, j’ai besoin d’un conseil de taille pour la monture ${selectedFrame.name} (Monture ${selectedFrame.optical.sizeLabel} - ${selectedFrame.optical.frameWidthMm} mm).`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#1b2a4a] underline underline-offset-2 hover:text-[#7a5c1e]"
              >
                demandez conseil à l’opticien sur WhatsApp
              </a>
              .
            </p>

            <div className="w-full rounded-[10px] bg-[#f3ecde] px-[14px] py-[11px]">
              <p className="font-sans text-[12.5px] font-normal leading-[1.45] text-[#1b2a4a]">
                Une photo de face, bien éclairée et sans lunettes, pour un meilleur aperçu.
              </p>
            </div>

            <p className="font-sans text-[12.5px] font-normal leading-[1.45] text-[#49556e] lg:hidden">
              Aperçu indicatif. Un essai en boutique permet de confirmer le confort et la taille.
            </p>
          </div>
        </aside>
      </div>
    </main>
  )
}
