import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { FrameProduct } from '../data/accueilData'
import { buildGlasses3D, createStudioEnvironment } from '../utils/glasses3DBuilder'

interface Glasses3DViewerProps {
  frame: FrameProduct
  className?: string
  compact?: boolean
}

type ViewPreset = 'front' | 'three-quarter' | 'profile' | 'top'

const PRESET_ANGLES: Record<ViewPreset, { yaw: number; pitch: number }> = {
  front: { yaw: 0, pitch: 0.08 },
  'three-quarter': { yaw: 0.62, pitch: 0.16 },
  profile: { yaw: Math.PI * 0.48, pitch: 0.06 },
  top: { yaw: 0.35, pitch: 0.82 },
}

export function Glasses3DViewer({
  frame,
  className = '',
  compact = false,
}: Glasses3DViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [autoRotate, setAutoRotate] = useState(true)
  const [zoom, setZoom] = useState(1)
  const [activePreset, setActivePreset] = useState<ViewPreset | null>('three-quarter')

  const targetAnglesRef = useRef({ yaw: 0.58, pitch: 0.16 })
  const currentAnglesRef = useRef({ yaw: 0.58, pitch: 0.16 })
  const autoRotateRef = useRef(autoRotate)
  autoRotateRef.current = autoRotate
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const draggingRef = useRef(false)
  const lastPointerRef = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const width = container.clientWidth || 640
    const height = container.clientHeight || 420

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearColor(0x000000, 0)

    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const envMap = createStudioEnvironment(renderer)
    scene.environment = envMap

    const camera = new THREE.PerspectiveCamera(32, width / height, 10, 2000)
    camera.position.set(0, 12, 290)
    camera.lookAt(0, 0, 0)

    // Boutique studio lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cbb8, 1.0))

    const keyLight = new THREE.DirectionalLight(0xfff9f0, 1.7)
    keyLight.position.set(-140, 200, 240)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0xdbe8ff, 0.9)
    rimLight.position.set(180, 90, -180)
    scene.add(rimLight)

    const pivot = new THREE.Group()
    scene.add(pivot)

    const glasses = buildGlasses3D(frame.optical)
    glasses.shadowPlane.visible = false
    glasses.root.position.set(0, 4, 48)
    pivot.add(glasses.root)

    // Optional automatic real .glb override: if public/models/<frame.id>.glb exists, load it!
    let loadedGlbRoot: THREE.Object3D | null = null
    let cancelled = false
    fetch(`/models/${frame.id}.glb`, { method: 'HEAD' })
      .then((res) => {
        if (!res.ok || cancelled) return
        const loader = new GLTFLoader()
        loader.load(`/models/${frame.id}.glb`, (gltf) => {
          if (cancelled) return
          const model = gltf.scene
          const box = new THREE.Box3().setFromObject(model)
          const size = new THREE.Vector3()
          const center = new THREE.Vector3()
          box.getSize(size)
          box.getCenter(center)
          const maxDim = Math.max(size.x, size.y, size.z, 0.001)
          const scaleFactor = frame.optical.frameWidthMm / maxDim
          model.scale.setScalar(scaleFactor)
          model.position.sub(center.multiplyScalar(scaleFactor))
          pivot.remove(glasses.root)
          pivot.add(model)
          loadedGlbRoot = model
        })
      })
      .catch(() => {})

    // Subtle soft elliptical turntable shadow underneath
    const shadowCanvas = document.createElement('canvas')
    shadowCanvas.width = 256
    shadowCanvas.height = 256
    const sctx = shadowCanvas.getContext('2d')!
    const grad = sctx.createRadialGradient(128, 128, 12, 128, 128, 118)
    grad.addColorStop(0, 'rgba(27, 42, 74, 0.22)')
    grad.addColorStop(0.6, 'rgba(27, 42, 74, 0.08)')
    grad.addColorStop(1, 'rgba(27, 42, 74, 0)')
    sctx.fillStyle = grad
    sctx.fillRect(0, 0, 256, 256)
    const shadowTex = new THREE.CanvasTexture(shadowCanvas)
    const floorShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(210, 180),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    )
    floorShadow.rotation.x = -Math.PI / 2
    floorShadow.position.set(0, -44, 0)
    scene.add(floorShadow)

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return
      const w = container.clientWidth
      const h = container.clientHeight
      if (w > 0 && h > 0) {
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.setSize(w, h)
      }
    })
    resizeObserver.observe(container)

    let rafId = 0
    const animate = () => {
      if (autoRotateRef.current && !draggingRef.current) {
        targetAnglesRef.current.yaw += 0.0085
      }

      currentAnglesRef.current.yaw +=
        (targetAnglesRef.current.yaw - currentAnglesRef.current.yaw) * 0.12
      currentAnglesRef.current.pitch +=
        (targetAnglesRef.current.pitch - currentAnglesRef.current.pitch) * 0.12

      pivot.rotation.y = currentAnglesRef.current.yaw
      pivot.rotation.x = currentAnglesRef.current.pitch

      const targetZ = 290 / zoomRef.current
      camera.position.z += (targetZ - camera.position.z) * 0.14
      camera.lookAt(0, -4, 0)

      renderer.render(scene, camera)
      rafId = requestAnimationFrame(animate)
    }
    rafId = requestAnimationFrame(animate)

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      if (loadedGlbRoot) {
        pivot.remove(loadedGlbRoot)
      }
      glasses.dispose()
      floorShadow.geometry.dispose()
      if (floorShadow.material instanceof THREE.Material) floorShadow.material.dispose()
      shadowTex.dispose()
      envMap.dispose()
      renderer.dispose()
    }
  }, [frame.id, frame.optical])

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true
    lastPointerRef.current = { x: event.clientX, y: event.clientY }
    setAutoRotate(false)
    setActivePreset(null)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    const dx = event.clientX - lastPointerRef.current.x
    const dy = event.clientY - lastPointerRef.current.y
    lastPointerRef.current = { x: event.clientX, y: event.clientY }

    targetAnglesRef.current.yaw += dx * 0.011
    targetAnglesRef.current.pitch = Math.max(
      -0.65,
      Math.min(1.05, targetAnglesRef.current.pitch + dy * 0.009),
    )
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const applyPreset = (preset: ViewPreset) => {
    setAutoRotate(false)
    setActivePreset(preset)
    targetAnglesRef.current = { ...PRESET_ANGLES[preset] }
  }

  return (
    <div
      className={`relative flex flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,#f4f2ec_65%,#e9e5dc_100%)] select-none ${className}`}
    >
      {/* Badge 360° en haut à gauche */}
      <div className="pointer-events-none absolute top-[16px] left-[16px] z-10 flex items-center gap-[8px] rounded-[999px] bg-white/95 px-[14px] py-[7px] shadow-sm">
        <span className="font-sans text-[12px] font-bold tracking-[0.6px] text-[#8e6e30]">
          360°
        </span>
        <span className="font-sans text-[12px] font-semibold text-[#1b2a4a]">
          Glissez pour tourner la monture
        </span>
      </div>

      {/* Contrôles haut droite : Auto-rotation & Zoom */}
      <div className="absolute top-[16px] right-[16px] z-10 flex items-center gap-[6px]">
        <button
          type="button"
          onClick={() => setAutoRotate((prev) => !prev)}
          className={`cursor-pointer rounded-[999px] px-[12px] py-[7px] font-sans text-[12px] font-semibold shadow-sm transition-colors ${
            autoRotate
              ? 'bg-[#1b2a4a] text-white'
              : 'bg-white/95 text-[#1b2a4a] hover:bg-white'
          }`}
        >
          {autoRotate ? 'Pause 360°' : 'Tourner 360°'}
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
          aria-label="Zoomer"
          className="flex size-[32px] cursor-pointer items-center justify-center rounded-full bg-white/95 font-sans text-[16px] font-bold text-[#1b2a4a] shadow-sm hover:bg-white"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
          aria-label="Dézoomer"
          className="flex size-[32px] cursor-pointer items-center justify-center rounded-full bg-white/95 font-sans text-[16px] font-bold text-[#1b2a4a] shadow-sm hover:bg-white"
        >
          −
        </button>
      </div>

      {/* Zone de rendu 3D WebGL interactive */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full flex-1 cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
      />

      {/* Barre inférieure : angles rapides + cotes millimétriques exactes */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-[8px] border-t border-[#d1d4db]/60 bg-white/90 px-[16px] py-[10px] backdrop-blur-[4px]">
        <div className="flex flex-wrap items-center gap-[6px]">
          {(
            [
              { id: 'front', label: 'Face' },
              { id: 'three-quarter', label: '3/4' },
              { id: 'profile', label: 'Profil & branches' },
              { id: 'top', label: 'Dessus' },
            ] as const
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`cursor-pointer rounded-[999px] px-[10px] py-[4px] font-sans text-[12px] font-semibold transition-colors ${
                activePreset === preset.id
                  ? 'bg-[#1b2a4a] text-white'
                  : 'bg-[#f8f9fa] text-[#1b2a4a] hover:bg-[#e1e8e4]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {!compact && (
          <p className="font-sans text-[12px] font-semibold text-[#49556e]">
            Largeur {frame.optical.frameWidthMm} mm · Pont 18 mm · Branches 142 mm ·{' '}
            {frame.optical.sizeLabel}
          </p>
        )}
      </div>
    </div>
  )
}
