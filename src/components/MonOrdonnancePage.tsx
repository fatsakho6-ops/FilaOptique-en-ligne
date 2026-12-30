import { useCallback, useEffect, useRef, useState } from 'react'
import type { FrameProduct } from '../data/accueilData'
import {
  analyzeRegionClarity,
  enhanceScannerCapture,
  type ClarityReport,
} from '../utils/scannerClarity'
import { BoutonPrincipal, BoutonSecondaire } from './DesignPrimitives'

export interface PrescriptionSubmissionPayload {
  fullName: string
  phone: string
  fileName: string
  previewUrl: string | null
  isPdf: boolean
  frame: FrameProduct | null
}

interface MonOrdonnancePageProps {
  selectedFrame: FrameProduct | null
  onNavigateHome: () => void
  onNavigateCatalogFemme: () => void
  onSubmitSuccess: (payload: PrescriptionSubmissionPayload) => void
  onOpenCallbackModal: () => void
}

export function MonOrdonnancePage({
  selectedFrame,
  onNavigateHome,
  onNavigateCatalogFemme,
  onSubmitSuccess,
  onOpenCallbackModal,
}: MonOrdonnancePageProps) {
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileSizeLabel, setFileSizeLabel] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [rawCaptureUrl, setRawCaptureUrl] = useState<string | null>(null)
  const [enhancedCaptureUrl, setEnhancedCaptureUrl] = useState<string | null>(null)
  const [useEnhancedScan, setUseEnhancedScan] = useState(true)
  const [isPdf, setIsPdf] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [docClarity, setDocClarity] = useState<ClarityReport | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanTimerRef = useRef<number | null>(null)

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraOpen(false)
    setCameraStarting(false)
    setDocClarity(null)
  }, [])

  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [stopCamera])

  const attachFile = (file: File) => {
    stopCamera()
    setCameraError(null)
    setFormError(null)

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }

    const pdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    setIsPdf(pdf)
    setFileName(file.name)
    setFileSizeLabel(`${Math.max(1, Math.round(file.size / 1024))} Ko`)
    setRawCaptureUrl(null)
    setEnhancedCaptureUrl(null)

    if (!pdf) {
      // Compresse la photo en Data URL JPEG HD (1400px) pour qu'elle soit lisible et synchronisée dans le cloud (jamais blob: cassé)
      const objectUrl = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        URL.revokeObjectURL(objectUrl)
        const maxSide = 1400
        const scale = Math.min(maxSide / img.naturalWidth, maxSide / img.naturalHeight, 1)
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          setPreviewUrl(canvas.toDataURL('image/jpeg', 0.88))
        }
      }
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof reader.result === 'string') setPreviewUrl(reader.result)
        }
        reader.readAsDataURL(file)
      }
      img.src = objectUrl
    } else {
      setPreviewUrl(null)
    }
  }

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      attachFile(file)
    }
    event.target.value = ''
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      attachFile(file)
    }
  }

  const startPrescriptionCamera = async () => {
    stopCamera()
    setCameraError(null)
    setFormError(null)
    setCameraStarting(true)
    setCameraOpen(true)

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      stopCamera()
      setCameraError(
        'Votre navigateur ne permet pas d\'ouvrir la caméra. Choisissez un document ou une photo déjà enregistrée.',
      )
      return
    }

    try {
      // Prefer HD back camera on mobile/tablet, automatically falls back to HD webcam on laptop
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        })
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
      }

      streamRef.current = stream
      const video = videoRef.current
      if (!video) {
        stopCamera()
        return
      }
      video.srcObject = stream
      await video.play()
      setCameraStarting(false)

      // Real-time document sharpness & lighting scanner analysis
      const probe = document.createElement('canvas')
      probe.width = 480
      probe.height = 360
      const pCtx = probe.getContext('2d', { willReadFrequently: true })
      scanTimerRef.current = window.setInterval(() => {
        const v = videoRef.current
        if (!v || !pCtx || v.readyState < 2 || v.videoWidth === 0) return
        pCtx.drawImage(v, 0, 0, probe.width, probe.height)
        const report = analyzeRegionClarity(
          pCtx,
          probe.width * 0.1,
          probe.height * 0.1,
          probe.width * 0.8,
          probe.height * 0.8,
          'document',
        )
        setDocClarity(report)
      }, 320)
    } catch (err) {
      stopCamera()
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Accès à la caméra refusé. Autorisez la caméra dans votre navigateur ou importez votre document.'
          : 'Aucune caméra détectée ou caméra déjà utilisée. Vous pouvez choisir un document sur votre appareil.'
      setCameraError(message)
    }
  }

  const capturePrescriptionPhoto = () => {
    const video = videoRef.current
    if (!video || video.readyState < 2 || video.videoWidth === 0) return

    // Crop cleanly to the inner scanner document frame (6% border trim) at full HD resolution
    const marginX = Math.round(video.videoWidth * 0.05)
    const marginY = Math.round(video.videoHeight * 0.05)
    const cropW = Math.max(320, video.videoWidth - marginX * 2)
    const cropH = Math.max(240, video.videoHeight - marginY * 2)

    const canvas = document.createElement('canvas')
    canvas.width = cropW
    canvas.height = cropH
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(video, marginX, marginY, cropW, cropH, 0, 0, cropW, cropH)

    const rawUrl = canvas.toDataURL('image/jpeg', 0.94)
    const enhancedUrl = enhanceScannerCapture(canvas, 'document')

    stopCamera()
    setIsPdf(false)
    setRawCaptureUrl(rawUrl)
    setEnhancedCaptureUrl(enhancedUrl)
    setUseEnhancedScan(true)
    setPreviewUrl(enhancedUrl)
    setFileName('ordonnance-scan-hd.jpg')
    setFileSizeLabel('Scan HD amélioré')
    setFormError(null)
  }

  const handleToggleScanEnhancement = () => {
    if (!rawCaptureUrl || !enhancedCaptureUrl) return
    const nextEnhanced = !useEnhancedScan
    setUseEnhancedScan(nextEnhanced)
    setPreviewUrl(nextEnhanced ? enhancedCaptureUrl : rawCaptureUrl)
    setFileSizeLabel(nextEnhanced ? 'Scan HD amélioré' : 'Photo originale')
  }

  const handleClearDocument = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl(null)
    setRawCaptureUrl(null)
    setEnhancedCaptureUrl(null)
    setFileName(null)
    setFileSizeLabel(null)
    setIsPdf(false)
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    if (!fileName) {
      setFormError('Veuillez prendre en photo ou importer votre ordonnance avant d\'envoyer.')
      return
    }
    if (!fullName.trim()) {
      setFormError('Veuillez indiquer votre prénom et nom.')
      return
    }
    if (!phone.trim()) {
      setFormError('Veuillez indiquer votre numéro de téléphone pour recevoir le devis.')
      return
    }

    setFormError(null)
    onSubmitSuccess({
      fullName: fullName.trim(),
      phone: phone.trim(),
      fileName,
      previewUrl,
      isPdf,
      frame: selectedFrame,
    })
  }

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[20px] px-[20px] pt-[16px] pb-[112px] sm:px-[24px] lg:gap-[24px] lg:px-[40px] lg:py-[32px]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf"
        className="sr-only"
        onChange={handleFileInputChange}
      />

      {/* Fil d'Ariane (Desktop) */}
      <nav
        aria-label="Fil d'Ariane"
        className="hidden w-full flex-wrap items-center gap-[8px] font-sans text-[13px] font-normal leading-[1.4] text-[#49556e] lg:flex"
      >
        <button
          type="button"
          onClick={onNavigateHome}
          className="cursor-pointer transition-colors hover:text-[#1b2a4a]"
        >
          Accueil
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={onNavigateCatalogFemme}
          className="cursor-pointer transition-colors hover:text-[#1b2a4a]"
        >
          Lunettes de vue
        </button>
        <span aria-hidden="true">/</span>
        <span>Mon ordonnance</span>
      </nav>

      {/* Titre H1 */}
      <h1 className="w-full px-[2px] font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a] sm:text-[44px] lg:text-[48px]">
        Vos lunettes de vue, accompagnées par{' '}
        <span className="italic text-[#8e6e30]">un opticien</span>
      </h1>

      {/* Transmission et explications */}
      <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
        {/* Colonne gauche : Formulaire ordonnance (700px sur desktop) */}
        <form
          onSubmit={handleSubmit}
          className="flex w-full shrink-0 flex-col items-start gap-[24px] rounded-[12px] bg-white p-[24px] sm:p-[32px] lg:w-[700px]"
        >
          <h2 className="w-full font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Envoyez la photo de votre <span className="italic text-[#8e6e30]">ordonnance</span>
          </h2>

          <p className="w-full font-sans text-[16px] font-normal leading-[1.5] text-[#1b2a4a]">
            Monture de vue :{' '}
            {selectedFrame ? (
              <strong>
                {selectedFrame.name} ({selectedFrame.price})
              </strong>
            ) : (
              'à choisir avec votre opticien'
            )}
          </p>

          {/* Zone de dépôt / Caméra en direct */}
          <div
            onDragOver={(event) => {
              event.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex w-full flex-col items-start gap-[16px] rounded-[12px] border border-dashed p-[24px] transition-colors sm:p-[32px] ${
              isDragging
                ? 'border-[#c5a059] bg-[#f3ecde]/60'
                : 'border-[#d1d4db] bg-[#f8f9fa]'
            }`}
          >
            {cameraOpen ? (
              <div className="flex w-full flex-col gap-[14px]">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px] bg-[#1b2a4a]">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="size-full object-cover"
                  />

                  {/* Cadre Scanner Document HD avec coins lumineux */}
                  <div className="pointer-events-none absolute inset-[16px]">
                    <div
                      className={`size-full rounded-[10px] border-2 transition-colors ${
                        docClarity?.isClear
                          ? 'border-[#22c55e]/90'
                          : 'border-dashed border-[#c5a059]/90'
                      }`}
                    />
                    {/* 4 coins de visée scanner */}
                    <span
                      className={`absolute top-0 left-0 h-[24px] w-[24px] rounded-tl-[8px] border-t-4 border-l-4 ${
                        docClarity?.isClear ? 'border-[#22c55e]' : 'border-[#c5a059]'
                      }`}
                    />
                    <span
                      className={`absolute top-0 right-0 h-[24px] w-[24px] rounded-tr-[8px] border-t-4 border-r-4 ${
                        docClarity?.isClear ? 'border-[#22c55e]' : 'border-[#c5a059]'
                      }`}
                    />
                    <span
                      className={`absolute bottom-0 left-0 h-[24px] w-[24px] rounded-bl-[8px] border-b-4 border-l-4 ${
                        docClarity?.isClear ? 'border-[#22c55e]' : 'border-[#c5a059]'
                      }`}
                    />
                    <span
                      className={`absolute right-0 bottom-0 h-[24px] w-[24px] rounded-br-[8px] border-r-4 border-b-4 ${
                        docClarity?.isClear ? 'border-[#22c55e]' : 'border-[#c5a059]'
                      }`}
                    />
                  </div>

                  {/* Indicateurs de netteté et lumière en direct */}
                  {!cameraStarting && (
                    <div className="pointer-events-none absolute top-[24px] left-1/2 flex -translate-x-1/2 flex-col items-center gap-[6px]">
                      <span
                        className={`rounded-[999px] px-[14px] py-[5px] font-sans text-[12px] font-bold shadow-md whitespace-nowrap ${
                          docClarity?.isClear
                            ? 'bg-[#16a34a] text-white'
                            : 'bg-[#1b2a4a]/90 text-white'
                        }`}
                      >
                        {docClarity?.isClear
                          ? 'Document net et bien éclairé - Prêt à scanner'
                          : docClarity?.summary ?? 'Cadrez toute l\'ordonnance bien à plat'}
                      </span>
                      {docClarity && (
                        <div className="flex items-center gap-[6px]">
                          <span
                            className={`rounded-full px-[10px] py-[2px] font-sans text-[11px] font-semibold ${
                              !docClarity.isTooDark && !docClarity.isOverexposed
                                ? 'bg-[#dcfce7] text-[#166534]'
                                : 'bg-[#fef3c7] text-[#92400e]'
                            }`}
                          >
                            {!docClarity.isTooDark && !docClarity.isOverexposed
                              ? 'Lumière'
                              : '- Lumière'}
                          </span>
                          <span
                            className={`rounded-full px-[10px] py-[2px] font-sans text-[11px] font-semibold ${
                              !docClarity.isBlurry
                                ? 'bg-[#dcfce7] text-[#166534]'
                                : 'bg-[#fef3c7] text-[#92400e]'
                            }`}
                          >
                            {!docClarity.isBlurry ? 'Texte net' : '- Stabilisez'}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <span className="pointer-events-none absolute bottom-[12px] left-1/2 -translate-x-1/2 rounded-[999px] bg-[#1b2a4a]/80 px-[14px] py-[5px] font-sans text-[11px] font-semibold text-white whitespace-nowrap">
                    Posez l'ordonnance à plat - tous les chiffres doivent être visibles
                  </span>

                  {cameraStarting && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#1b2a4a]/60 font-sans text-[14px] font-semibold text-white">
                      Ouverture du scanner d'ordonnance HD...
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-[12px]">
                  <BoutonPrincipal
                    onClick={capturePrescriptionPhoto}
                    className="flex-1"
                  >
                    Scanner l'ordonnance (net)
                  </BoutonPrincipal>
                  <BoutonSecondaire onClick={stopCamera}>Annuler</BoutonSecondaire>
                </div>
              </div>
            ) : fileName ? (
              <div className="flex w-full flex-col gap-[14px]">
                {previewUrl && !isPdf ? (
                  <div className="relative max-h-[280px] w-full overflow-hidden rounded-[10px] border border-[#d1d4db] bg-white">
                    <img
                      src={previewUrl}
                      alt="Aperçu de votre ordonnance"
                      className="max-h-[280px] w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-[12px] rounded-[10px] border border-[#d1d4db] bg-white p-[16px]">
                    <span className="flex size-[40px] items-center justify-center rounded-[8px] bg-[#e1e8e4] font-sans text-[13px] font-bold text-[#1b2a4a]">
                      PDF
                    </span>
                    <div>
                      <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                        {fileName}
                      </p>
                      <p className="font-sans text-[12px] text-[#49556e]">{fileSizeLabel}</p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-[10px]">
                  <p className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
                    Document prêt : {fileName}{' '}
                    {fileSizeLabel && (
                      <span className="font-normal text-[#49556e]">({fileSizeLabel})</span>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-[8px]">
                    {rawCaptureUrl && enhancedCaptureUrl && (
                      <button
                        type="button"
                        onClick={handleToggleScanEnhancement}
                        className={`cursor-pointer rounded-[8px] px-[12px] py-[6px] font-sans text-[12px] font-semibold transition-colors ${
                          useEnhancedScan
                            ? 'bg-[#e1e8e4] text-[#1b2a4a]'
                            : 'border border-[#d1d4db] bg-white text-[#49556e]'
                        }`}
                      >
                        {useEnhancedScan ? 'Mode Scan net' : 'Activer Scan net'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={startPrescriptionCamera}
                      className="cursor-pointer rounded-[8px] border border-[#1b2a4a] bg-white px-[12px] py-[6px] font-sans text-[13px] font-semibold text-[#1b2a4a] hover:bg-[#f8f9fa]"
                    >
                      Rescanner
                    </button>
                    <button
                      type="button"
                      onClick={handleClearDocument}
                      className="cursor-pointer rounded-[8px] bg-[#e1e8e4] px-[12px] py-[6px] font-sans text-[13px] font-semibold text-[#1b2a4a] hover:bg-[#d1d4db]"
                    >
                      Retirer
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <h3 className="w-full font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a]">
                  Ajoutez votre ordonnance
                </h3>
                <p className="w-full font-sans text-[16px] font-normal leading-[1.5] text-[#49556e]">
                  Glissez votre document ici, prenez une photo directement ou choisissez un fichier
                  sur votre appareil.
                </p>

                <div className="flex w-full flex-wrap items-center gap-[12px]">
                  <BoutonSecondaire
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-[260px]"
                  >
                    Choisir un document
                  </BoutonSecondaire>

                  <button
                    type="button"
                    onClick={startPrescriptionCamera}
                    className="inline-flex h-[48px] w-full cursor-pointer items-center justify-center gap-[8px] rounded-[12px] bg-[#1b2a4a] px-[22px] font-sans text-[15px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33] sm:w-auto"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M4 8a2 2 0 0 1 2-2h2l1.4-2h5.2L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z"
                        stroke="#FFFFFF"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12.5" r="3" stroke="#FFFFFF" strokeWidth="1.9" />
                    </svg>
                    <span>Prendre en photo (caméra)</span>
                  </button>
                </div>

                <p className="w-full font-sans text-[13px] font-normal leading-[1.4] text-[#49556e]">
                  Toute l'ordonnance doit être visible, nette et lisible.
                </p>
              </>
            )}

            {cameraError && (
              <p className="w-full rounded-[8px] bg-[#f3ecde] px-[12px] py-[8px] font-sans text-[13px] text-[#8e4b10]">
                {cameraError}
              </p>
            )}
          </div>

          {/* Vos coordonnées */}
          <div className="grid w-full grid-cols-1 gap-[16px] sm:grid-cols-2">
            <label className="flex flex-col items-start gap-[6px]">
              <span className="font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
                Prénom et nom
              </span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  setFormError(null)
                }}
                placeholder="Sita Mbengue"
                className="h-[48px] w-full rounded-[8px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[16px] font-normal text-[#1b2a4a] placeholder:text-[#49556e]/70 focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>

            <label className="flex flex-col items-start gap-[6px]">
              <span className="font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
                Téléphone
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  setFormError(null)
                }}
                placeholder="77 000 00 00"
                className="h-[48px] w-full rounded-[8px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[16px] font-normal text-[#1b2a4a] placeholder:text-[#49556e]/70 focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>
          </div>

          {formError && (
            <p className="w-full rounded-[8px] border border-[#c5a059] bg-[#f3ecde] px-[14px] py-[10px] font-sans text-[13px] font-semibold text-[#8e4b10]">
              {formError}
            </p>
          )}

          <BoutonPrincipal type="submit" className="w-full">
            Envoyer à l'opticien
          </BoutonPrincipal>
        </form>

        {/* Colonne droite : Vérification par l'opticien */}
        <aside
          aria-label="Vérification par l'opticien"
          className="flex w-full min-w-0 flex-1 flex-col items-start gap-[24px] rounded-[12px] bg-[#e1e8e4] p-[24px] sm:p-[32px]"
        >
          <h2 className="w-full font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Un opticien <span className="italic text-[#8e6e30]">vous accompagne</span>
          </h2>

          <p className="w-full font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
            1. Photographiez toute l'ordonnance
          </p>

          <p className="w-full font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
            2. Vérifiez la lumière et la netteté
          </p>

          <p className="w-full font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
            3. Recevez votre devis par SMS et WhatsApp
          </p>

          <p className="w-full font-sans text-[16px] font-normal leading-[1.5] text-[#1b2a4a]">
            L'opticien vérifie votre ordonnance et vous envoie un devis par SMS et WhatsApp.
          </p>

          <p className="w-full font-sans text-[14px] font-semibold leading-[1.4] text-[#1b2a4a]">
            Je n'ai pas d'ordonnance : être rappelé
          </p>

          <BoutonSecondaire onClick={onOpenCallbackModal} className="w-full">
            Être rappelé
          </BoutonSecondaire>
        </aside>
      </div>
    </main>
  )
}
