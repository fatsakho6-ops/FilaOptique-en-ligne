import { useRef, useState } from 'react'
import { WHATSAPP_URL } from '../data/accueilData'

interface BeforeAfterCompareStageProps {
  beforeSrc: string
  afterSrc: string
  isGeminiStudioRender: boolean
  compareEnabled: boolean
  isLoading: boolean
  loadingLabel: string
  frameName: string
}

export function BeforeAfterCompareStage({
  beforeSrc,
  afterSrc,
  isGeminiStudioRender,
  compareEnabled,
  isLoading,
  loadingLabel,
  frameName,
}: BeforeAfterCompareStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [splitPercent, setSplitPercent] = useState(50)
  const [dragging, setDragging] = useState(false)

  const updateSplitFromClientX = (clientX: number) => {
    const el = containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100
    setSplitPercent(Math.max(4, Math.min(96, pct)))
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!compareEnabled || (e.target as HTMLElement).closest('a, button')) return
    setDragging(true)
    updateSplitFromClientX(e.clientX)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    updateSplitFromClientX(e.clientX)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    setDragging(false)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      // ignore
    }
  }

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative aspect-[4/4.35] w-full overflow-hidden rounded-[16px] bg-[#141d2e] shadow-[0_12px_36px_rgba(27,42,74,0.16)] select-none ${
        compareEnabled ? (dragging ? 'cursor-ew-resize' : 'cursor-col-resize') : 'cursor-default'
      }`}
    >
      {/* RIGHT / FULL LAYER: Après (Rendu IA Ultra-HD ou aperçu instantané) */}
      <img
        src={afterSrc}
        alt={`Après - Essai virtuel avec ${frameName}`}
        draggable={false}
        className="absolute inset-0 size-full object-cover"
      />

      {/* LEFT CLIPPED LAYER: Avant (Photo originale / sans lunettes) */}
      {compareEnabled && (
        <img
          src={beforeSrc}
          alt="Avant - Photo originale du client"
          draggable={false}
          className="absolute inset-0 size-full object-cover"
          style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)`}}
        />
      )}

      {/* Top-left Avant badges */}
      {compareEnabled && (
        <div className="pointer-events-none absolute top-3 left-3 flex flex-col items-start gap-1.5">
          <span className="rounded-[8px] bg-[#0f172a]/72 px-2.5 py-1 font-sans text-[11px] font-semibold text-white backdrop-blur-xs">
            Photo originale (sans lunettes)
          </span>
          <span className="rounded-[8px] bg-[#0f172a]/72 px-2.5 py-0.5 font-sans text-[11px] font-medium text-white/95 backdrop-blur-xs">
            Avant
          </span>
        </div>
      )}

      {/* Top-right Après badges */}
      <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-end gap-1.5">
        <span className="rounded-[8px] bg-[#0f172a]/72 px-2.5 py-1 font-sans text-[12px] font-semibold text-white backdrop-blur-xs">
          {isGeminiStudioRender ? 'Votre aperçu' : 'Aperçu rapide'}
        </span>
        <span className="rounded-[8px] bg-[#0f172a]/72 px-2.5 py-0.5 font-sans text-[12px] font-medium text-white/95 backdrop-blur-xs">
          Avec la monture
        </span>
      </div>

      {/* Draggable vertical split divider & circular <> handle */}
      {compareEnabled && (
        <div
          className="pointer-events-none absolute inset-y-0 z-10 w-[2px] -translate-x-1/2 bg-white/95 shadow-[0_0_12px_rgba(0,0,0,0.45)]"
          style={{ left: `${splitPercent}%`}}
        >
          <div className="absolute top-1/2 left-1/2 flex size-[36px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#e2e8f0] bg-white text-[13px] font-bold text-[#1b2a4a] shadow-lg">
            &lt; &gt;
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0f172a]/65 px-6 text-center text-white backdrop-blur-[3px]">
          <div className="relative flex size-[48px] items-center justify-center">
            <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-white/20 border-t-[#c5a059]" />
          </div>
          <p className="font-sans text-[15px] font-bold">{loadingLabel}</p>
          <p className="max-w-[340px] font-sans text-[13px] text-white/85">
            Nous ajustons délicatement la monture sur votre visage pour un rendu naturel...
          </p>
        </div>
      )}

      {/* Bottom-right Optician Help Pill */}
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noreferrer"
        className="absolute right-3 bottom-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#0f172a]/80 px-3.5 py-1.5 font-sans text-[12px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-[#1b2a4a]"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>Besoin d’aide ?</span>
      </a>
    </div>
  )
}
