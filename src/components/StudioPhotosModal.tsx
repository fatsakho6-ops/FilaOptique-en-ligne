import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MEN_CATALOG_FRAMES,
  WOMEN_CATALOG_FRAMES,
  type FrameProduct,
} from '../data/accueilData'

const ALL_CATALOG_FRAMES: FrameProduct[] = [...WOMEN_CATALOG_FRAMES, ...MEN_CATALOG_FRAMES]
import { getFrame360Views } from '../data/frame360Views'
import {
  autoCutoutFrontEyewearPhoto,
  getCustomFrameAssets,
  readOptimizedStudioPhoto,
  resetCustomFrameAssets,
  saveCustomFrameAssets,
  subscribeCustomFrameAssets,
} from '../utils/customFrameAssets'
import { BoutonPrincipal, BoutonSecondaire } from './DesignPrimitives'

interface StudioPhotosModalProps {
  initialFrameId?: string
  onClose: () => void
}

type AngleSlot = 'face' | 'trois-quarts' | 'cote' | 'arriere'

const SLOT_META: {
  key: AngleSlot
  label: string
  hint: string
}[] = [
  {
    key: 'face',
    label: '1 - Vue de Face (essayage + 360°)',
    hint: 'Monture bien droite de face sur papier blanc - détourée automatiquement pour le visage.',
  },
  {
    key: 'trois-quarts',
    label: '2 - Vue Trois-quarts',
    hint: 'Angle légèrement tourné montrant la face et le début de la branche.',
  },
  {
    key: 'cote',
    label: '3 - Vue de Côté (profil)',
    hint: 'Profil complet de la branche (logo, dorures, épaisseur) sur fond blanc.',
  },
  {
    key: 'arriere',
    label: '4 - Vue Arrière (dos)',
    hint: 'Intérieur de la monture, pont nasal et branches ouvertes.',
  },
]

export function StudioPhotosModal({ initialFrameId, onClose }: StudioPhotosModalProps) {
  const [selectedId, setSelectedId] = useState<string>(
    initialFrameId && ALL_CATALOG_FRAMES.some((f) => f.id === initialFrameId)
      ? initialFrameId
      : ALL_CATALOG_FRAMES[0].id,
  )
  const [version, setVersion] = useState(0)
  const [cutoutThreshold, setCutoutThreshold] = useState(212)
  const [rawFaceSource, setRawFaceSource] = useState<string | null>(null)
  const [busySlot, setBusySlot] = useState<AngleSlot | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const fileInputsRef = useRef<Record<AngleSlot, HTMLInputElement | null>>({
    face: null,
    'trois-quarts': null,
    cote: null,
    arriere: null,
  })

  useEffect(() => {
    return subscribeCustomFrameAssets(() => setVersion((v) => v + 1))
  }, [])

  useEffect(() => {
    setRawFaceSource(null)
    setStatusMessage(null)
  }, [selectedId])

  const selectedFrame: FrameProduct = useMemo(
    () => ALL_CATALOG_FRAMES.find((f) => f.id === selectedId) ?? ALL_CATALOG_FRAMES[0],
    [selectedId],
  )

  const customAssets = useMemo(
    () => getCustomFrameAssets(selectedFrame.id),
    [selectedFrame.id, version],
  )

  const current360Views = useMemo(
    () => getFrame360Views(selectedFrame),
    [selectedFrame, version],
  )

  const getPreviewForSlot = (slot: AngleSlot): string | null => {
    if (slot === 'face') {
      return customAssets?.tryOnFacePng ?? `/assets/tryon/${selectedFrame.id}.webp`
    }
    if (slot === 'trois-quarts') {
      return (
        customAssets?.troisQuarts360 ??
        current360Views.find((v) => v.id === 'trois-quarts')?.src ??
        selectedFrame.image
      )
    }
    if (slot === 'cote') {
      return customAssets?.cote360 ?? current360Views.find((v) => v.id === 'cote')?.src ?? null
    }
    return (
      customAssets?.arriere360 ?? current360Views.find((v) => v.id === 'arriere')?.src ?? null
    )
  }

  const handleUploadSlot = async (slot: AngleSlot, file: File) => {
    setBusySlot(slot)
    setStatusMessage(null)
    try {
      const optimizedDataUrl = await readOptimizedStudioPhoto(file)
      if (slot === 'face') {
        setRawFaceSource(optimizedDataUrl)
        const { transparentPng, studioWhiteFaceJpg } = await autoCutoutFrontEyewearPhoto(
          optimizedDataUrl,
          cutoutThreshold,
        )
        await saveCustomFrameAssets(selectedFrame.id, {
          tryOnFacePng: transparentPng,
          face360: studioWhiteFaceJpg,
        })
        setStatusMessage(
          `Vue de face détourée automatiquement et activée sur l'essayage + 360° pour ${selectedFrame.name} !`,
        )
      } else if (slot === 'trois-quarts') {
        await saveCustomFrameAssets(selectedFrame.id, { troisQuarts360: optimizedDataUrl })
        setStatusMessage(`Photo Trois-quarts enregistrée pour ${selectedFrame.name}.`)
      } else if (slot === 'cote') {
        await saveCustomFrameAssets(selectedFrame.id, { cote360: optimizedDataUrl })
        setStatusMessage(`Photo Côté ajoutée à la Vue 360° de ${selectedFrame.name} !`)
      } else {
        await saveCustomFrameAssets(selectedFrame.id, { arriere360: optimizedDataUrl })
        setStatusMessage(`Photo Arrière ajoutée à la Vue 360° de ${selectedFrame.name} !`)
      }
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Erreur lors du traitement de cette photo.',
      )
    } finally {
      setBusySlot(null)
    }
  }

  const handleThresholdChange = async (nextVal: number) => {
    setCutoutThreshold(nextVal)
    if (!rawFaceSource) return
    setBusySlot('face')
    try {
      const { transparentPng, studioWhiteFaceJpg } = await autoCutoutFrontEyewearPhoto(
        rawFaceSource,
        nextVal,
      )
      await saveCustomFrameAssets(selectedFrame.id, {
        tryOnFacePng: transparentPng,
        face360: studioWhiteFaceJpg,
      })
    } finally {
      setBusySlot(null)
    }
  }

  const handleDownloadCutout = () => {
    const png = customAssets?.tryOnFacePng ?? `/assets/tryon/${selectedFrame.id}.webp`
    const a = document.createElement('a')
    a.href = png
    a.download = `${selectedFrame.id}.png`
    a.click()
  }

  const handleResetFrame = async () => {
    await resetCustomFrameAssets(selectedFrame.id)
    setRawFaceSource(null)
    setStatusMessage(`Photos personnalisées réinitialisées pour ${selectedFrame.name}.`)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2a4a]/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Studio Photos Boutique - Import et détourage 360°"
    >
      <div className="flex max-h-[92vh] w-full max-w-[980px] flex-col overflow-hidden rounded-[18px] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#1b2a4a] px-6 py-4 text-white">
          <div>
            <p className="font-sans text-[12px] font-semibold tracking-wider text-[#c5a059] uppercase">
              Studio Photos Boutique - 0 frais
            </p>
            <h2 className="font-serif text-[26px] font-bold leading-tight">
              Photos exactes &amp; détourage automatique (22 montures)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le studio"
            className="flex size-[36px] cursor-pointer items-center justify-center rounded-full bg-white/10 text-[20px] text-white transition-colors hover:bg-white/20"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-6 md:flex-row">
          {/* Left column: Frame list with angle completion count */}
          <div className="flex w-full shrink-0 flex-col gap-2 md:w-[270px]">
            <p className="font-sans text-[12px] font-bold tracking-wide text-[#49556e] uppercase">
              Choisir une monture ({ALL_CATALOG_FRAMES.length})
            </p>
            <div className="flex max-h-[460px] flex-col gap-1.5 overflow-y-auto pr-1">
              {ALL_CATALOG_FRAMES.map((frame) => {
                const viewsCount = getFrame360Views(frame).length
                const active = frame.id === selectedFrame.id
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => setSelectedId(frame.id)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-[10px] border p-2 text-left transition-all ${
                      active
                        ? 'border-[#1b2a4a] bg-[#f3ecde]'
                        : 'border-[#e5e7eb] bg-white hover:border-[#1b2a4a]/40'
                    }`}
                  >
                    <img
                      src={frame.image}
                      alt={frame.name}
                      className="size-[40px] shrink-0 rounded-[6px] bg-white object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-sans text-[13px] font-semibold text-[#1b2a4a]">
                        {frame.name}
                      </p>
                      <p className="font-sans text-[11px] text-[#49556e]">
                        {frame.category} -{' '}
                        <span
                          className={
                            viewsCount >= 4
                              ? 'font-bold text-[#16a34a]'
                              : 'font-semibold text-[#8e6e30]'
                          }
                        >
                          {viewsCount}/4 vues 360°
                        </span>
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right column: 4 Photo upload & auto-cutout slots */}
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#f8f9fa] p-3.5">
              <div>
                <h3 className="font-serif text-[22px] font-bold text-[#1b2a4a]">
                  {selectedFrame.name}
                </h3>
                <p className="font-sans text-[12px] text-[#49556e]">
                  Astuce boutique : posez la monture sur une feuille blanche A4 bien éclairée et
                  importez Face, Côté et Arrière. Les changements s'appliquent instantanément !
                </p>
              </div>
              {customAssets && (
                <button
                  type="button"
                  onClick={handleResetFrame}
                  className="cursor-pointer rounded-[8px] border border-[#d1d4db] bg-white px-3 py-1.5 font-sans text-[12px] font-semibold text-[#49556e] hover:text-[#1b2a4a]"
                >
                  Réinitialiser
                </button>
              )}
            </div>

            {statusMessage && (
              <div className="rounded-[10px] border border-[#6b8e78]/50 bg-[#e1e8e4] px-3.5 py-2.5 font-sans text-[13px] font-semibold text-[#1b2a4a]">
                {statusMessage}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SLOT_META.map((slot) => {
                const preview = getPreviewForSlot(slot.key)
                const isFace = slot.key === 'face'
                const isBusy = busySlot === slot.key
                return (
                  <div
                    key={slot.key}
                    className="flex flex-col gap-2 rounded-[12px] border border-[#d1d4db] bg-white p-3"
                  >
                    <input
                      ref={(el) => {
                        fileInputsRef.current[slot.key] = el
                      }}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) void handleUploadSlot(slot.key, f)
                        e.target.value = ''
                      }}
                    />

                    <div className="flex items-center justify-between gap-2">
                      <p className="font-sans text-[13px] font-bold text-[#1b2a4a]">{slot.label}</p>
                      {preview ? (
                        <span className="rounded-full bg-[#dcfce7] px-2 py-0.5 font-sans text-[10px] font-bold text-[#166534]">
                          Prête
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 font-sans text-[10px] font-bold text-[#92400e]">
                          À ajouter
                        </span>
                      )}
                    </div>

                    <div
                      className="relative flex h-[120px] w-full items-center justify-center overflow-hidden rounded-[8px] border border-[#e5e7eb]"
                      style={
                        isFace
                          ? {
                              backgroundImage:
                                'linear-gradient(45deg, #eee 25%, transparent 25%), linear-gradient(-45deg, #eee 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #eee 75%), linear-gradient(-45deg, transparent 75%, #eee 75%)',
                              backgroundSize: '16px 16px',
                              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                            }
                          : { backgroundColor: '#ffffff' }
                      }
                    >
                      {preview ? (
                        <img
                          src={preview}
                          alt={`${selectedFrame.name} - ${slot.label}`}
                          className="max-h-[92%] max-w-[92%] object-contain"
                        />
                      ) : (
                        <p className="px-4 text-center font-sans text-[12px] text-[#49556e]">
                          Aucune photo {slot.key === 'cote' ? 'de côté' : 'arrière'} ajoutée
                        </p>
                      )}

                      {isBusy && (
                        <div className="absolute inset-0 flex items-center justify-center bg-[#1b2a4a]/60 font-sans text-[12px] font-semibold text-white">
                          Traitement...
                        </div>
                      )}
                    </div>

                    <p className="font-sans text-[11px] leading-[1.35] text-[#49556e]">
                      {slot.hint}
                    </p>

                    {isFace && rawFaceSource && (
                      <label className="flex flex-col gap-1 font-sans text-[11px] font-semibold text-[#1b2a4a]">
                        Sensibilité détourage fond blanc ({cutoutThreshold})
                        <input
                          type="range"
                          min={165}
                          max={245}
                          value={cutoutThreshold}
                          onChange={(e) => void handleThresholdChange(Number(e.target.value))}
                          className="accent-[#1b2a4a]"
                        />
                      </label>
                    )}

                    <div className="mt-auto flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => fileInputsRef.current[slot.key]?.click()}
                        className="flex-1 cursor-pointer rounded-[8px] bg-[#1b2a4a] px-3 py-2 font-sans text-[12px] font-semibold text-white transition-colors hover:bg-[#253a63]"
                      >
                        {preview ? 'Remplacer la photo' : '+ Importer / Caméra'}
                      </button>
                      {isFace && (
                        <button
                          type="button"
                          onClick={handleDownloadCutout}
                          title="Télécharger ce PNG détouré"
                          className="cursor-pointer rounded-[8px] border border-[#d1d4db] bg-white px-2.5 py-2 font-sans text-[11px] font-semibold text-[#1b2a4a] hover:bg-[#f8f9fa]"
                        >
                          PNG </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#e5e7eb] bg-[#f8f9fa] px-6 py-3.5">
          <p className="font-sans text-[12px] text-[#49556e]">
            Les photos ajoutées sont sauvegardées dans ce navigateur (IndexedDB) et visibles
            immédiatement dans l'Essayage et la Vue 360°.
          </p>
          <div className="flex gap-2">
            <BoutonSecondaire onClick={onClose} className="h-[40px] px-5 text-[14px]">
              Fermer
            </BoutonSecondaire>
            <BoutonPrincipal onClick={onClose} className="h-[40px] px-5 text-[14px]">
              Voir le résultat
            </BoutonPrincipal>
          </div>
        </div>
      </div>
    </div>
  )
}
