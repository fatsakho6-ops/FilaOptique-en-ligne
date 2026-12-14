import type { FrameProduct } from '../data/accueilData'
import type { FaceMetrics } from '../utils/faceTryOnEngine'

interface FaceMeshAnalysisCardProps {
  portraitSrc: string
  metrics: FaceMetrics | null
  frame: FrameProduct
  canvasW: number
  canvasH: number
  autoRemoveGlasses: boolean
  onToggleAutoRemove: () => void
  onOpenCamera: () => void
  onUploadPhoto: () => void
}

export function FaceMeshAnalysisCard({
  portraitSrc,
  metrics,
  frame,
  canvasW,
  canvasH,
  autoRemoveGlasses,
  onToggleAutoRemove,
  onOpenCamera,
  onUploadPhoto,
}: FaceMeshAnalysisCardProps) {
  // Normalized 0..100 SVG coordinates derived from real MediaPipe 478 landmarks
  const nx = (v: number) => (v / canvasW) * 100
  const ny = (v: number) => (v / canvasH) * 100

  const lx = metrics ? nx(metrics.leftEyeX) : 39
  const ly = metrics ? ny(metrics.leftEyeY) : 45
  const rx = metrics ? nx(metrics.rightEyeX) : 61
  const ry = metrics ? ny(metrics.rightEyeY) : 45
  const bx = metrics ? nx(metrics.bridgeX) : 50
  const by = metrics ? ny(metrics.bridgeY) : 45
  const ltx = metrics ? nx(metrics.leftTempleX) : 25
  const lty = metrics ? ny(metrics.leftTempleY) : 46
  const rtx = metrics ? nx(metrics.rightTempleX) : 75
  const rty = metrics ? ny(metrics.rightTempleY) : 46

  const spanX = Math.max(24, rtx - ltx)
  const browY = Math.max(14, by - spanX * 0.28)
  const noseTipY = Math.min(72, by + spanX * 0.28)
  const mouthY = Math.min(82, by + spanX * 0.48)
  const chinY = Math.min(92, by + spanX * 0.72)

  // Estimate displayed IPD in mm (around 62-65mm calibrated from real face width)
  const ipdMm = metrics
    ? Math.max(58, Math.min(70, Math.round(metrics.ipdPx / Math.max(0.1, metrics.pxPerMm))))
    : 64

  const boxLeft = Math.max(8, ltx - 5)
  const boxRight = Math.min(92, rtx + 5)
  const boxTop = Math.max(8, browY - 11)
  const boxBottom = Math.min(94, chinY + 4)

  const meshNodes: Array<[number, number]> = [
    [lx, ly],
    [rx, ry],
    [bx, by],
    [bx, browY],
    [lx, browY + 2],
    [rx, browY + 2],
    [ltx, lty],
    [rtx, rty],
    [ltx + 4, noseTipY + 4],
    [rtx - 4, noseTipY + 4],
    [bx, noseTipY],
    [lx + 2, mouthY],
    [rx - 2, mouthY],
    [bx, chinY],
  ]

  const meshEdges: Array<[number, number]> = [
    [0, 2],
    [1, 2],
    [0, 4],
    [1, 5],
    [4, 3],
    [5, 3],
    [3, 2],
    [0, 6],
    [1, 7],
    [4, 6],
    [5, 7],
    [6, 8],
    [7, 9],
    [0, 8],
    [1, 9],
    [2, 10],
    [0, 10],
    [1, 10],
    [8, 11],
    [9, 12],
    [10, 11],
    [10, 12],
    [11, 12],
    [11, 13],
    [12, 13],
    [8, 13],
    [9, 13],
  ]

  return (
    <aside className="flex w-full flex-col gap-3 rounded-[16px] border border-[#e5e7eb] bg-white p-4 shadow-[0_4px_18px_rgba(27,42,74,0.06)]">
      <h2 className="font-sans text-[14px] font-bold text-[#1b2a4a]">
        Étape 1 : Analyse &amp; Détection (Photo Client)
      </h2>

      {/* Portrait with live cyan MediaPipe 478 Face Mesh overlay */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[12px] bg-[#141d2e]">
        <img
          src={portraitSrc}
          alt="Analyse anatomique du visage client"
          className="size-full object-cover"
        />

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full"
        >
          {/* Corner framing brackets */}
          <path
            d={`M ${boxLeft} ${boxTop + 7} L ${boxLeft} ${boxTop} L ${boxLeft + 7} ${boxTop}
                M ${boxRight - 7} ${boxTop} L ${boxRight} ${boxTop} L ${boxRight} ${boxTop + 7}
                M ${boxLeft} ${boxBottom - 7} L ${boxLeft} ${boxBottom} L ${boxLeft + 7} ${boxBottom}
                M ${boxRight - 7} ${boxBottom} L ${boxRight} ${boxBottom} L ${boxRight} ${boxBottom - 7}`}
            fill="none"
            stroke="#5eead4"
            strokeWidth="0.9"
            strokeLinecap="round"
          />

          {/* Face Mesh edges */}
          {meshEdges.map(([a, b], idx) => (
            <line
              key={idx}
              x1={meshNodes[a][0]}
              y1={meshNodes[a][1]}
              x2={meshNodes[b][0]}
              y2={meshNodes[b][1]}
              stroke="rgba(103, 232, 249, 0.62)"
              strokeWidth="0.45"
            />
          ))}

          {/* Pupil-to-pupil IPD measurement bar */}
          <line
            x1={lx}
            y1={Math.max(12, ly - 11)}
            x2={rx}
            y2={Math.max(12, ry - 11)}
            stroke="#ffffff"
            strokeWidth="0.65"
          />
          <circle cx={lx} cy={ly} r="2.2" fill="none" stroke="#67e8f9" strokeWidth="0.7" />
          <circle cx={rx} cy={ry} r="2.2" fill="none" stroke="#67e8f9" strokeWidth="0.7" />

          {/* Glowing cyan landmark nodes */}
          {meshNodes.map(([x, y], idx) => (
            <circle key={idx} cx={x} cy={y} r="1.15" fill="#a5f3fc" />
          ))}
        </svg>

        {/* IPD label */}
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-[#0f172a]/75 px-2.5 py-0.5 font-sans text-[11px] font-semibold whitespace-nowrap text-white backdrop-blur-xs"
          style={{ top: `${Math.max(10, Math.min(34, ly - 19))}%` }}
        >
          Écart pupillaire : {ipdMm} mm
        </div>

        {/* Bottom-left active model pill */}
        <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-[8px] bg-[#0f172a]/80 px-2.5 py-1.5 font-sans text-[11px] font-medium text-white backdrop-blur-xs">
          <span aria-hidden="true">📷</span>
          <span className="truncate">
            Modèle : {frame.brand} - {frame.name}
          </span>
        </div>
      </div>

      {/* Existing glasses detection / AI removal badge */}
      <button
        type="button"
        onClick={onToggleAutoRemove}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors ${
          autoRemoveGlasses
            ? 'border-[#bbf7d0] bg-[#f0fdf4]'
            : 'border-[#e5e7eb] bg-[#f8f9fa] hover:border-[#1b2a4a]/30'
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`flex size-[20px] shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${
              autoRemoveGlasses ? 'bg-[#16a34a]' : 'bg-[#94a3b8]'
            }`}
          >
            ✓
          </span>
          <span className="font-sans text-[12px] font-semibold leading-[1.3] text-[#1b2a4a]">
            Retrait automatique de vos anciennes lunettes
          </span>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-sans text-[10px] font-bold ${
            autoRemoveGlasses
              ? 'bg-[#16a34a] text-white'
              : 'bg-[#e2e8f0] text-[#475569]'
          }`}
        >
          {autoRemoveGlasses ? 'Actif' : 'Off'}
        </span>
      </button>

      {/* Quick photo source buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpenCamera}
          className="cursor-pointer rounded-[10px] border border-[#1b2a4a] bg-white px-2.5 py-2 font-sans text-[12px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
        >
          Caméra selfie
        </button>
        <button
          type="button"
          onClick={onUploadPhoto}
          className="cursor-pointer rounded-[10px] border border-[#d1d4db] bg-[#f8f9fa] px-2.5 py-2 font-sans text-[12px] font-semibold text-[#1b2a4a] transition-colors hover:border-[#1b2a4a]"
        >
          Importer photo
        </button>
      </div>
    </aside>
  )
}
