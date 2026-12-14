import * as THREE from 'three'
import type { OpticalSpec } from '../data/accueilData'
import type { FaceMetrics } from './faceTryOnEngine'
import type { ManualAdjustment } from './glassesRenderer'
import {
  buildGlasses3D,
  createHeadOccluder,
  createStudioEnvironment,
  type Glasses3DAssembly,
} from './glasses3DBuilder'

const FOV_DEG = 35

export class GlassesAROverlay {
  public readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly envMap: THREE.Texture
  private readonly headPivot: THREE.Group
  private readonly occluder: THREE.Mesh
  private readonly keyLight: THREE.DirectionalLight
  private readonly fillLight: THREE.DirectionalLight
  private readonly ambientLight: THREE.HemisphereLight
  private currentGlasses: Glasses3DAssembly | null = null
  private currentSpecKey: string | null = null
  private width: number
  private height: number

  constructor(width: number, height: number) {
    this.width = width
    this.height = height

    this.canvas = document.createElement('canvas')
    this.canvas.width = width
    this.canvas.height = height

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(width, height, false)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.setClearColor(0x000000, 0)

    this.scene = new THREE.Scene()
    this.envMap = createStudioEnvironment(this.renderer)
    this.scene.environment = this.envMap

    // Camera distance calibrated so that at z = 0, 1 world unit == 1 canvas pixel!
    const cameraZ = height / 2 / Math.tan((FOV_DEG * Math.PI) / 360)
    this.camera = new THREE.PerspectiveCamera(FOV_DEG, width / height, 10, cameraZ * 4)
    this.camera.position.set(0, 0, cameraZ)
    this.camera.lookAt(0, 0, 0)

    // Studio 3-point lighting that adapts dynamically to the user's room brightness
    this.ambientLight = new THREE.HemisphereLight(0xffffff, 0x5c4636, 0.9)
    this.scene.add(this.ambientLight)

    this.keyLight = new THREE.DirectionalLight(0xfff8ee, 1.55)
    this.keyLight.position.set(-140, 220, 320)
    this.scene.add(this.keyLight)

    this.fillLight = new THREE.DirectionalLight(0xdce8fa, 0.7)
    this.fillLight.position.set(180, 60, 240)
    this.scene.add(this.fillLight)

    // Pivot centered at the user's nose bridge (in pixels), scaled by pxPerMm
    this.headPivot = new THREE.Group()
    this.headPivot.visible = false
    this.scene.add(this.headPivot)

    // Invisible 3D head occluder mesh placed behind the glasses so temples vanish naturally behind the head!
    this.occluder = createHeadOccluder()
    this.headPivot.add(this.occluder)
  }

  public setFrame(spec: OpticalSpec, key: string) {
    if (this.currentSpecKey === key && this.currentGlasses) return
    if (this.currentGlasses) {
      this.headPivot.remove(this.currentGlasses.root)
      this.currentGlasses.dispose()
      this.currentGlasses = null
    }
    this.currentGlasses = buildGlasses3D(spec)
    this.currentGlasses.shadowPlane.visible = true
    this.headPivot.add(this.currentGlasses.root)
    this.currentSpecKey = key
  }

  public clear() {
    this.headPivot.visible = false
    this.renderer.clear()
  }

  public render(
    metrics: FaceMetrics | null,
    adjustment: ManualAdjustment,
    brightnessMultiplier = 1.0,
  ) {
    if (!metrics || !this.currentGlasses) {
      this.clear()
      return
    }

    // Adapt lighting smoothly to room / photo lighting
    this.ambientLight.intensity = 0.85 * brightnessMultiplier
    this.keyLight.intensity = 1.5 * brightnessMultiplier
    this.fillLight.intensity = 0.65 * brightnessMultiplier

    // Map canvas pixel coords (origin top-left) -> Three.js coords (origin center, +Y up)
    const worldX = metrics.bridgeX - this.width / 2
    const worldY = this.height / 2 - (metrics.bridgeY + adjustment.offsetY)

    this.headPivot.visible = true
    this.headPivot.position.set(worldX, worldY, 0)

    // Exact millimeter-to-pixel scale
    const scale = metrics.pxPerMm * adjustment.scale
    this.headPivot.scale.setScalar(scale)

    // True 3D head rotation (Euler YXZ: yaw -> pitch -> roll)
    const rollTotal = -metrics.rollRad - (adjustment.tiltDeg * Math.PI) / 180
    this.headPivot.rotation.set(metrics.pitchRad * 0.72, metrics.yawRad * 0.88, rollTotal, 'YXZ')

    // Size the invisible 3D head occluder to match the user's real head width (in mm)
    // Placed right behind the front bridge (z = -84 mm) so front stays visible while far temple hides behind temple/hair!
    const headHalfW = Math.max(54, metrics.estimatedFaceWidthMm * 0.485)
    this.occluder.scale.set(headHalfW, headHalfW * 1.28, 78)
    this.occluder.position.set(0, -6, -84)

    this.renderer.render(this.scene, this.camera)
  }

  public dispose() {
    if (this.currentGlasses) {
      this.currentGlasses.dispose()
      this.currentGlasses = null
    }
    this.occluder.geometry.dispose()
    if (this.occluder.material instanceof THREE.Material) {
      this.occluder.material.dispose()
    }
    this.envMap.dispose()
    this.renderer.dispose()
  }
}
