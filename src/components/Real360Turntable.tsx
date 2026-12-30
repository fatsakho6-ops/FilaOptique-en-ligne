import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FrameProduct } from '../data/accueilData'
import {
  getFrame360Views,
  getFramePlancheUrl,
  preloadFrame360Views,
} from '../data/frame360Views'
import { subscribeCustomFrameAssets } from '../utils/customFrameAssets'

interface Real360TurntableProps {
  frame: FrameProduct
  /** Preferred starting angle index (clamped automatically to available authentic views) */
  initialIndex?: number
  compact?: boolean
  onOpenStudio?: (frameId: string) => void
}

/**
 * Full-resolution HiDPI canvas renderer for 360° views:
 * - Uses full native `img.naturalWidth`and `img.naturalHeight`(never downscales on a small canvas)
 * - Scales backing store by `window.devicePixelRatio`for Retina / HiDPI clarity
 * - Zero intermediate JPEG/WebP compression
 * - Renders cleanly with `object-fit: contain`geometry and `image-rendering: high-quality`
 */
function HiDpi360AngleStage({
  src,
  alt,
}: {
  src: string
  alt: string
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const loadedImgRef = useRef<HTMLImageElement | null>(null)

  const paintNativeHiDpi = useCallback(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    const img = loadedImgRef.current
    if (!container || !canvas || !img || img.naturalWidth === 0 || img.naturalHeight === 0) return

    const rect = container.getBoundingClientRect()
    const cssW = Math.max(1, Math.round(rect.width))
    const cssH = Math.max(1, Math.round(rect.height))
    const dpr = Math.max(window.devicePixelRatio || 1, 2)

    // Never shrink backing canvas below native image resolution or HiDPI screen resolution
    const targetW = Math.max(Math.round(cssW * dpr), img.naturalWidth)
    const targetH = Math.max(Math.round(cssH * dpr), img.naturalHeight)

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }

    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, targetW, targetH)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    // Pure object-fit: contain math preserving exact native aspect ratio without distortion
    const padX = targetW * 0.05
    const padY = targetH * 0.06
    const availW = targetW - padX * 2
    const availH = targetH - padY * 2
    const scale = Math.min(availW / img.naturalWidth, availH / img.naturalHeight)
    const drawW = img.naturalWidth * scale
    const drawH = img.naturalHeight * scale
    const dx = (targetW - drawW) / 2
    const dy = (targetH - drawH) / 2

    ctx.drawImage(
      img,
      0,
      0,
      img.naturalWidth,
      img.naturalHeight,
      dx,
      dy,
      drawW,
      drawH,
    )
  }, [])

  useEffect(() => {
    let cancelled = false
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (cancelled) return
      loadedImgRef.current = img
      paintNativeHiDpi()
    }
    img.src = src

    return () => {
      cancelled = true
    }
  }, [src, paintNativeHiDpi])

  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => paintNativeHiDpi())
    ro.observe(container)
    return () => ro.disconnect()
  }, [paintNativeHiDpi])

  return (
    <div ref={containerRef} className="flex size-full items-center justify-center bg-white">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        style={{
          imageRendering: 'high-quality' as React.CSSProperties['imageRendering'],
          objectFit: 'contain',
        }}
        className="block size-full object-contain"
      />
    </div>
  )
}

export function Real360Turntable({
  frame,
  initialIndex = 0,
  compact = false,
  onOpenStudio,
}: Real360TurntableProps) {
  const [studioVersion, setStudioVersion] = useState(0)

  useEffect(() => {
    return subscribeCustomFrameAssets(() => setStudioVersion((v) => v + 1))
  }, [])

  const views = useMemo(
    () => getFrame360Views(frame),
    [frame, studioVersion],
  )
  const plancheUrl = useMemo(() => getFramePlancheUrl(frame.id), [frame.id])
  const safeInitial = useMemo(
    () => Math.max(0, Math.min(views.length - 1, initialIndex)),
    [views.length, initialIndex],
  )

  const [activeIndex, setActiveIndex] = useState(safeInitial)
  const [autoSpin, setAutoSpin] = useState(false)
  const [showPlancheModal, setShowPlancheModal] = useState(false)
  const [dragTiltDeg, setDragTiltDeg] = useState(0)
  const [isDragging, setIsDragging] = useState(false)

  const dragStartXRef = useRef<number | null>(null)
  const dragAccumRef = useRef(0)

  const canRotate = views.length > 1

  useEffect(() => {
    setActiveIndex(safeInitial)
    setAutoSpin(false)
    setDragTiltDeg(0)
    preloadFrame360Views(frame)
  }, [frame, safeInitial])

  const stepPrev = useCallback(() => {
    if (views.length <= 1) return
    setActiveIndex((prev) => (prev - 1 + views.length) % views.length)
  }, [views.length])

  const stepNext = useCallback(() => {
    if (views.length <= 1) return
    setActiveIndex((prev) => (prev + 1) % views.length)
  }, [views.length])

  useEffect(() => {
    if (!autoSpin || !canRotate) return
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % views.length)
    }, 1200)
    return () => window.clearInterval(timer)
  }, [autoSpin, canRotate, views.length])

  useEffect(() => {
    if (!canRotate) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setAutoSpin(false)
        stepPrev()
      } else if (e.key === 'ArrowRight') {
        setAutoSpin(false)
        stepNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [canRotate, stepPrev, stepNext])

  const currentView = views[Math.min(activeIndex, views.length - 1)] ?? views[0]

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canRotate || (e.target as HTMLElement).closest('button')) return
    setAutoSpin(false)
    setIsDragging(true)
    dragStartXRef.current = e.clientX
    dragAccumRef.current = 0
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || dragStartXRef.current === null) return
    const dx = e.clientX - dragStartXRef.current
    dragStartXRef.current = e.clientX
    dragAccumRef.current += dx

    setDragTiltDeg(Math.max(-7, Math.min(7, dragAccumRef.current * 0.1)))

    const threshold = 72
    if (dragAccumRef.current >= threshold) {
      stepNext()
      dragAccumRef.current = 0
      setDragTiltDeg(0)
    } else if (dragAccumRef.current <= -threshold) {
      stepPrev()
      dragAccumRef.current = 0
      setDragTiltDeg(0)
    }
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return
    setIsDragging(false)
    dragStartXRef.current = null
    dragAccumRef.current = 0
    setDragTiltDeg(0)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      // ignore if already released
    }
  }

  const stageHeightClass = compact ? 'h-[350px] sm:h-[385px]' : 'h-[340px] sm:h-[440px]'
  const gridColsClass =
    views.length >= 5
      ? 'grid-cols-5'
      : views.length === 4
        ? 'grid-cols-4'
        : views.length === 3
          ? 'grid-cols-3'
          : views.length === 2
            ? 'grid-cols-2'
            : 'grid-cols-1 max-w-[210px]'

  return (
    <div className="flex w-full flex-col gap-[16px]">
      {/* Main Full-Resolution Native HiDPI 360° Stage (NO idle 3D CSS transform blur!) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-full overflow-hidden rounded-[12px] bg-white shadow-[0_6px_24px_rgba(27,42,74,0.06)] select-none ${stageHeightClass} ${
          canRotate ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
      >
        <div
          className="flex size-full items-center justify-center"
          style={
            isDragging && dragTiltDeg !== 0
              ? { transform: `perspective(1000px) rotateY(${dragTiltDeg}deg)`}
              : undefined
          }
        >
          <HiDpi360AngleStage
            key={`${frame.id}-${currentView.id}`}
            src={currentView.src}
            alt={`${frame.name} - ${currentView.label}`}
          />
        </div>

        {/* Top-left Navy Position Pill */}
        <div className="pointer-events-none absolute top-[16px] left-[16px] rounded-[999px] bg-[#1B2A4A] px-[14px] py-[6px] text-[13px] font-normal leading-[1.4] text-white">
          {currentView.label} - {Math.min(activeIndex, views.length - 1) + 1}/{views.length}
        </div>

        {/* Top-right Controls: Macro 360° Sheet + Auto Spin */}
        <div className="absolute top-[16px] right-[16px] flex items-center gap-2">
          {plancheUrl && (
            <button
              type="button"
              onClick={() => {
                setAutoSpin(false)
                setShowPlancheModal(true)
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[999px] border border-[#C5A059] bg-[#FBF7EE] px-3 py-1.5 text-[12px] font-semibold text-[#7A5C1E] transition-colors hover:bg-[#f3ecde]"
            >
              Fiche macro 360°
            </button>
          )}
          {canRotate && (
            <button
              type="button"
              onClick={() => setAutoSpin((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[999px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                autoSpin
                  ? 'bg-[#1B2A4A] text-white shadow-sm'
                  : 'border border-[#CBD5E1] bg-white text-[#1B2A4A] hover:bg-[#EEF2F6]'
              }`}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={autoSpin ? 'animate-spin' : ''}
              >
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
              {autoSpin ? 'Pause 360°' : 'Tourner 360°'}
            </button>
          )}
        </div>

        {/* Left & Right Arrows */}
        {canRotate && (
          <>
            <button
              type="button"
              onClick={() => {
                setAutoSpin(false)
                stepPrev()
              }}
              aria-label="Angle précédent"
              className="absolute top-1/2 left-[16px] flex size-[48px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white text-[#1B2A4A] shadow-[0px_4px_12px_0px_rgba(26,41,74,0.15)] transition-transform hover:scale-105 hover:bg-[#F8F9FA]"
            >
              <span className="-mt-0.5 font-serif text-[32px] font-bold leading-[1]">&lt;</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoSpin(false)
                stepNext()
              }}
              aria-label="Angle suivant"
              className="absolute top-1/2 right-[16px] flex size-[48px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white text-[#1B2A4A] shadow-[0px_4px_12px_0px_rgba(26,41,74,0.15)] transition-transform hover:scale-105 hover:bg-[#F8F9FA]"
            >
              <span className="-mt-0.5 font-serif text-[32px] font-bold leading-[1]">&gt;</span>
            </button>

            <div className="pointer-events-none absolute bottom-[12px] left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-3.5 py-1 text-[11px] font-medium whitespace-nowrap text-[#49556E] backdrop-blur-sm">
              Glissez ou cliquez sur les flèches pour tourner à 360°
            </div>
          </>
        )}
      </div>

      {/* Crisp Lossless Angle Thumbnails (image-rendering: high-quality + object-fit: contain) */}
      <div className={`grid gap-[12px] ${gridColsClass}`}>
        {views.map((view, idx) => {
          const isActive = idx === Math.min(activeIndex, views.length - 1)
          return (
            <button
              key={view.id}
              type="button"
              onClick={() => {
                setAutoSpin(false)
                setActiveIndex(idx)
              }}
              className="group flex cursor-pointer flex-col items-center gap-[6px] focus:outline-none"
            >
              <div
                data-studio-photo="true"
                className={`relative flex w-full items-center justify-center overflow-hidden rounded-[10px] bg-white transition-all ${
                  compact ? 'h-[82px]' : 'h-[88px] sm:h-[108px]'
                } ${
                  isActive
                    ? 'border-2 border-[#1B2A4A] shadow-sm'
                    : 'border border-[#E5E7EB] opacity-90 group-hover:opacity-100'
                }`}
              >
                <div className="flex size-full items-center justify-center bg-white p-1.5">
                  <img
                    src={view.src}
                    alt={`${frame.name} - ${view.label}`}
                    decoding="async"
                    style={{
                      imageRendering: 'high-quality' as React.CSSProperties['imageRendering'],
                      objectFit: 'contain',
                    }}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              </div>
              <span
                className={`text-center leading-[1.4] transition-colors ${
                  isActive
                    ? 'text-[14px] font-semibold text-[#1B2A4A]'
                    : 'text-[13px] font-normal text-[#49556E]'
                }`}
              >
                {view.label}
              </span>
            </button>
          )
        })}
      </div>

      {views.length < 4 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#e5e7eb] bg-[#f8f9fa] px-3.5 py-2.5 text-[12px] leading-[1.45] text-[#49556E]">
          <p className="min-w-[200px] flex-1">
            <strong className="text-[#1B2A4A]">Fidélité 100 % originale :</strong> seules les
            photos authentiques de <strong>{frame.name}</strong> ({views.length}/4) sont affichées.
          </p>
          {onOpenStudio && (
            <button
              type="button"
              onClick={() => onOpenStudio(frame.id)}
              className="shrink-0 cursor-pointer rounded-[8px] border border-[#c5a059] bg-[#f3ecde] px-3 py-1.5 font-sans text-[12px] font-bold text-[#1B2A4A] transition-colors hover:bg-[#e9dfc9]"
            >
              + Ajouter Côté / Arrière
            </button>
          )}
        </div>
      )}

      {/* Full 3x3 Macro Studio Sheet Lightbox - Lossless 2x PNG + high-quality contain */}
      {showPlancheModal && plancheUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Planche 360° complète de ${frame.name}`}
          onClick={() => setShowPlancheModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B2A4A]/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-[16px] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
              <div>
                <p className="font-sans text-[11px] font-bold tracking-wider text-[#8E6E30] uppercase">
                  Planche studio 360° haute définition - Détails macro &amp; mesures
                </p>
                <h3 className="font-serif text-[22px] font-bold text-[#1B2A4A]">{frame.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPlancheModal(false)}
                aria-label="Fermer la planche"
                className="flex size-[34px] cursor-pointer items-center justify-center rounded-full bg-[#F8F9FA] text-[20px] text-[#1B2A4A] hover:bg-[#E5E7EB]"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-white p-4">
              <img
                src={plancheUrl}
                alt={`Planche 360° complète - ${frame.name}`}
                decoding="async"
                style={{
                  imageRendering: 'high-quality' as React.CSSProperties['imageRendering'],
                  objectFit: 'contain',
                }}
                className="max-h-[78vh] w-auto rounded-[8px] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
