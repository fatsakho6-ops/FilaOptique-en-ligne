import * as THREE from 'three'
import type { FrameShape, OpticalSpec } from '../data/accueilData'

export interface Glasses3DAssembly {
  root: THREE.Group
  shadowPlane: THREE.Mesh
  dispose: () => void
}

/**
 * Generates a realistic studio softbox PMREM environment map so acetate has crisp glossy
 * highlights and gold hinges/rims gleam realistically like real boutique lighting.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()

  const envScene = new THREE.Scene()
  envScene.background = new THREE.Color(0x20242c)

  // Overhead studio softbox (creates that signature luxury white specular highlight on the browline!)
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 9),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  )
  topBox.position.set(0, 9.5, 4)
  topBox.rotation.x = Math.PI * 0.42
  envScene.add(topBox)

  // Front-left warm softbox
  const leftBox = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff4e2, side: THREE.DoubleSide }),
  )
  leftBox.position.set(-10, 3, 6)
  leftBox.lookAt(0, 0, 0)
  envScene.add(leftBox)

  // Front-right soft cool fill reflector
  const rightBox = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 12),
    new THREE.MeshBasicMaterial({ color: 0xdbe7f7, side: THREE.DoubleSide }),
  )
  rightBox.position.set(10, 2, 5)
  rightBox.lookAt(0, 0, 0)
  envScene.add(rightBox)

  // Warm floor bounce (mimics natural skin/table reflection beneath the frame)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: 0x5c4738, side: THREE.DoubleSide }),
  )
  floor.position.set(0, -10, 0)
  floor.rotation.x = -Math.PI / 2
  envScene.add(floor)

  const envRT = pmrem.fromScene(envScene, 0.04)
  pmrem.dispose()

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose()
      if (obj.material instanceof THREE.Material) obj.material.dispose()
    }
  })

  return envRT.texture
}

/**
 * Generates a realistic mottled tortoiseshell CanvasTexture for écaille acetate frames.
 */
function createTortoiseshellTexture(baseHex: string, amberHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 256, 256)

  // Layered organic translucent amber & dark espresso spots
  let seed = 42
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  for (let i = 0; i < 65; i++) {
    const x = rand() * 256
    const y = rand() * 256
    const r = 10 + rand() * 28
    const grad = ctx.createRadialGradient(x, y, r * 0.1, x, y, r)
    if (i % 3 === 0) {
      grad.addColorStop(0, amberHex)
      grad.addColorStop(0.55, 'rgba(176, 98, 30, 0.65)')
      grad.addColorStop(1, 'rgba(62, 31, 14, 0)')
    } else {
      grad.addColorStop(0, 'rgba(24, 12, 6, 0.85)')
      grad.addColorStop(1, 'rgba(24, 12, 6, 0)')
    }
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.ellipse(x, y, r * 1.25, r * 0.82, rand() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(0.035, 0.035)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Generates a subtle vertical gradient tint texture for sunglasses & photogray lenses.
 */
function createLensGradientTexture(topCss: string, bottomCss: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 0, 128)
  grad.addColorStop(0, topCss)
  grad.addColorStop(1, bottomCss)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 128)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Creates a soft contact-shadow texture projected right behind the glasses onto the face.
 */
function createFaceShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 512, 256)

  // Soft shadow under left & right lower rims + bridge
  const drawBlob = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    const grad = ctx.createRadialGradient(cx, cy, rx * 0.15, cx, cy, rx)
    grad.addColorStop(0, `rgba(18, 12, 10, ${alpha})`)
    grad.addColorStop(0.65, `rgba(18, 12, 10, ${alpha * 0.4})`)
    grad.addColorStop(1, 'rgba(18, 12, 10, 0)')
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(1, ry / rx)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  drawBlob(148, 146, 98, 62, 0.32)
  drawBlob(364, 146, 98, 62, 0.32)
  drawBlob(256, 104, 34, 24, 0.24)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Generates smooth 2D points for a single lens opening (in mm, centered at (cx, cy)).
 * side = -1 for viewer-left lens (-x), +1 for viewer-right lens (+x).
 */
function sampleLensPoints(
  shape: FrameShape,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  side: -1 | 1,
  count = 48,
): THREE.Vector2[] {
  const pts: THREE.Vector2[] = []

  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2
    const cos = Math.cos(t)
    const sin = Math.sin(t)
    let u = cos // -1..1 horizontal (local to lens; +side is outer temple edge)
    let v = sin // -1..1 vertical (+1 is top brow)

    const outerDir = u * side // > 0 toward outer temple, < 0 toward nose bridge

    switch (shape) {
      case 'ronde':
      case 'soleil-ronde': {
        // Classic round panto with subtle flattened top brow
        if (v > 0) v *= 0.94
        if (v < 0) v *= 0.98
        break
      }

      case 'hexagonale': {
        // Soft rounded geometric hexagon
        const p = 3.2
        const r = Math.pow(Math.pow(Math.abs(cos), p) + Math.pow(Math.abs(sin), p), -1 / p)
        u = cos * r * 0.96
        v = sin * r * 0.96
        // Slight hexagonal bevel at top-outer and bottom-inner
        if (v > 0.35 && outerDir > 0.2) v *= 0.93
        if (v < -0.35) v *= 0.95
        break
      }

      case 'oeil-de-chat': {
        // Ultra-smooth sculpted cat-eye (continuous C2 smooth browline, zero kink!)
        const p = 2.45
        const r = Math.pow(Math.pow(Math.abs(cos), p) + Math.pow(Math.abs(sin), p), -1 / p)
        u = cos * r
        v = sin * r * 0.88
        // Smooth continuous upward wing sweep across the entire browline (no discontinuity at outerDir=0)
        const wingBlend = (outerDir + 1) * 0.5 // smooth 0..1 from nose bridge to outer temple
        const topSmooth = Math.max(0, (v + 0.35) / 1.35)
        v += wingBlend * wingBlend * topSmooth * 0.28 - (1 - wingBlend) * topSmooth * 0.08
        u += side * wingBlend * topSmooth * 0.1
        if (v < 0) {
          u *= 1 - Math.abs(v) * 0.14
        }
        break
      }

      case 'papillon': {
        // Smooth luxury butterfly silhouette (Ferragamo / Prada)
        const p = 2.7
        const r = Math.pow(Math.pow(Math.abs(cos), p) + Math.pow(Math.abs(sin), p), -1 / p)
        u = cos * r
        v = sin * r * 0.96
        const wingBlend = (outerDir + 1) * 0.5
        const topSmooth = Math.max(0, (v + 0.4) / 1.4)
        v += wingBlend * wingBlend * topSmooth * 0.22 - (1 - wingBlend) * topSmooth * 0.05
        u += side * wingBlend * topSmooth * 0.08
        if (v < 0) {
          u *= 1 - Math.abs(v) * 0.1
        }
        break
      }

      case 'rectangulaire': {
        const p = 4.6
        const r = Math.pow(Math.pow(Math.abs(cos), p) + Math.pow(Math.abs(sin), p), -1 / p)
        u = cos * r
        v = sin * r * 0.78
        if (v < 0 && outerDir < 0) {
          v *= 0.92
        }
        break
      }

      case 'soleil-carree': {
        const p = 4.2
        const r = Math.pow(Math.pow(Math.abs(cos), p) + Math.pow(Math.abs(sin), p), -1 / p)
        u = cos * r
        v = sin * r * 0.94
        if (v < 0) {
          u *= 1 - Math.abs(v) * 0.09
        }
        break
      }

      case 'carree':
      default: {
        // Modern soft square optical frame (Cartier / Gucci)
        const p = 3.8
        const r = Math.pow(Math.pow(Math.abs(cos), p) + Math.pow(Math.abs(sin), p), -1 / p)
        u = cos * r
        v = sin * r * 0.95
        if (v < 0) {
          u *= 1 - Math.abs(v) * 0.1
        }
        if (outerDir > 0 && v > 0) {
          v += outerDir * 0.05
        }
        break
      }
    }

    pts.push(new THREE.Vector2(cx + u * rx, cy + v * ry))
  }

  return pts
}

/**
 * Builds a single sculpted 3D rim ring (outer contour + inner lens hole) with realistic
 * variable thickness: thicker along the browline & outer wing, sleeker along the lower rim!
 */
function buildSculptedRimMesh(
  shape: FrameShape,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  side: -1 | 1,
  rimMm: number,
  depthMm: number,
  material: THREE.Material,
): THREE.Mesh {
  const innerPts = sampleLensPoints(shape, cx, cy, rx, ry, side, 56)

  // Compute outer contour with variable luxury acetate thickness
  const outerPts = innerPts.map((pt) => {
    const dx = pt.x - cx
    const dy = pt.y - cy
    const len = Math.max(0.001, Math.hypot(dx, dy))
    const nx = dx / len
    const ny = dy / len
    const outerFactor = nx * side // > 0 on outer temple side
    const topFactor = Math.max(0, ny)

    // Cat-eye & papillon have a distinctly thicker, sculpted wing at top-outer corner
    let localThick = rimMm
    if (shape === 'oeil-de-chat' || shape === 'papillon') {
      localThick *= 0.85 + topFactor * 0.42 + Math.max(0, outerFactor) * topFactor * 0.65
    } else if (shape === 'soleil-carree' || shape === 'carree') {
      localThick *= 0.92 + topFactor * 0.25 + Math.max(0, outerFactor) * topFactor * 0.28
    } else {
      localThick *= 0.95 + topFactor * 0.15
    }

    return new THREE.Vector2(pt.x + nx * localThick, pt.y + ny * localThick)
  })

  const rimShape = new THREE.Shape(outerPts)
  // Holes must wind opposite to outer shape (innerPts are CCW, so reverse for CW hole)
  const holePath = new THREE.Path([...innerPts].reverse())
  rimShape.holes.push(holePath)

  const bevel = Math.min(rimMm * 0.34, depthMm * 0.28)
  const geom = new THREE.ExtrudeGeometry(rimShape, {
    depth: depthMm,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.72,
    bevelSegments: 4,
    curveSegments: 24,
  })
  geom.translate(0, 0, -depthMm * 0.5)

  return new THREE.Mesh(geom, material)
}

/**
 * Builds a single 3D curved lens mesh fitting cleanly inside the rim opening.
 */
function buildLensMesh(
  shape: FrameShape,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  side: -1 | 1,
  material: THREE.Material,
): THREE.Mesh {
  const pts = sampleLensPoints(shape, cx, cy, rx * 1.015, ry * 1.015, side, 48)
  const lensShape = new THREE.Shape(pts)
  const geom = new THREE.ShapeGeometry(lensShape, 24)

  // Add subtle realistic convex meniscus curvature (lens bulges gently forward by ~1.8mm)
  const pos = geom.attributes.position
  const uv = geom.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const nx = (x - cx) / Math.max(1, rx)
    const ny = (y - cy) / Math.max(1, ry)
    const distSq = Math.min(1, nx * nx + ny * ny)
    const bulgeZ = (1 - distSq) * 1.75
    pos.setZ(i, bulgeZ)
    // Normalize UVs 0..1 across lens height for smooth vertical sunglasses gradient
    uv.setXY(i, (nx + 1) * 0.5, (ny + 1) * 0.5)
  }
  geom.computeVertexNormals()

  return new THREE.Mesh(geom, material)
}

/**
 * Builds a realistic 3D sculpted temple arm (branche) that sweeps back from the outer hinge
 * and curves naturally downward behind the ear!
 */
function buildTempleArm(
  side: -1 | 1,
  hingeX: number,
  hingeY: number,
  armHeightMm: number,
  armThickMm: number,
  frameMaterial: THREE.Material,
  metalMaterial: THREE.Material,
): THREE.Group {
  const group = new THREE.Group()

  // 3D curve along -Z from front endpiece (z=0) to behind ear (z=-136mm)
  const splayOut = side * 3.2
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(hingeX, hingeY, -1.2),
    new THREE.Vector3(hingeX + splayOut * 0.55, hingeY + 0.4, -32),
    new THREE.Vector3(hingeX + splayOut, hingeY + 0.2, -78),
    new THREE.Vector3(hingeX + splayOut * 0.72, hingeY - 2.2, -104),
    new THREE.Vector3(hingeX + splayOut * 0.15, hingeY - 12.5, -122),
    new THREE.Vector3(hingeX - side * 2.2, hingeY - 24.5, -135),
  ])

  const segments = 32
  const frames = curve.computeFrenetFrames(segments, false)
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const radialSegs = 10
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const pt = curve.getPointAt(t)
    const N = frames.normals[i]
    const B = frames.binormals[i]

    // Temple tapers elegantly toward the mid-arm, then slightly widens at the ergonomic ear tip
    const taperH =
      t < 0.72
        ? 1 - t * 0.34
        : 0.75 + Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.16
    const h = armHeightMm * 0.5 * taperH
    const w = armThickMm * 0.5 * (1 - t * 0.18)

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2
      const ca = Math.cos(a)
      const sa = Math.sin(a)

      // Align ellipse: height along global Y, thickness along global X
      const vx = pt.x + ca * w
      const vy = pt.y + sa * h
      const vz = pt.z + (N.z * ca * 0.05 + B.z * sa * 0.05)

      positions.push(vx, vy, vz)
      const nLen = Math.max(0.001, Math.hypot(ca / Math.max(0.1, w), sa / Math.max(0.1, h)))
      normals.push(ca / w / nLen, sa / h / nLen, 0)
      uvs.push(t * 4, j / radialSegs)
    }
  }

  const ringStride = radialSegs + 1
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j
      const b = (i + 1) * ringStride + j
      const c = (i + 1) * ringStride + (j + 1)
      const d = i * ringStride + (j + 1)
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  const armGeom = new THREE.BufferGeometry()
  armGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  armGeom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  armGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  armGeom.setIndex(indices)
  armGeom.computeVertexNormals()

  const armMesh = new THREE.Mesh(armGeom, frameMaterial)
  group.add(armMesh)

  // Signature luxury metallic hinge & decorative gold bar wrapping front corner -> temple start
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(armThickMm * 1.4, armHeightMm * 0.5, 9.0),
    metalMaterial,
  )
  plaque.position.set(hingeX + side * 0.45, hingeY + 0.1, -3.2)
  group.add(plaque)

  // Crisp luxury front gold wing pin (just like the reference cat-eye in boutique!)
  const frontPin = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 1.55, 1.6),
    metalMaterial,
  )
  frontPin.position.set(hingeX - side * 1.6, hingeY + 0.15, 1.65)
  group.add(frontPin)

  return group
}

/**
 * Builds the complete 3D photorealistic luxury eyewear model (1 unit = 1 mm, centered at nose bridge).
 */
export function buildGlasses3D(spec: OpticalSpec): Glasses3DAssembly {
  const root = new THREE.Group()
  const disposables: Array<{ dispose: () => void }> = []

  const isMetalFrame = spec.rimThickness <= 1.65
  const totalWidth = spec.frameWidthMm // e.g. 127..145 mm
  const bridgeWidth = totalWidth * 0.135 // ~18 mm
  const lensWidth = totalWidth * 0.395   // ~53 mm
  const rx = lensWidth * 0.5
  const heightRatio =
    spec.shape === 'rectangulaire'
      ? 0.64
      : spec.shape === 'ronde' || spec.shape === 'soleil-ronde'
        ? 0.9
        : spec.shape === 'papillon'
          ? 0.85
          : 0.8
  const ry = rx * heightRatio

  const leftCx = -(bridgeWidth * 0.5 + rx)
  const rightCx = bridgeWidth * 0.5 + rx
  const lensCy = -ry * 0.08 // Eyes sit naturally in upper-middle third of lens

  const rimMm = isMetalFrame ? 1.15 : 1.75 + spec.rimThickness * 0.46
  const depthMm = isMetalFrame ? 1.75 : 3.5

  // 1. Primary frame PBR material (glossy clearcoated Italian acetate OR brushed/polished metal)
  let tortTex: THREE.CanvasTexture | null = null
  if (spec.isTortoiseshell && spec.rimColorAlt) {
    tortTex = createTortoiseshellTexture(spec.rimColor, spec.rimColorAlt)
    disposables.push(tortTex)
  }

  const frameMaterial = new THREE.MeshPhysicalMaterial({
    color: tortTex ? 0xffffff : new THREE.Color(spec.rimColor),
    map: tortTex,
    metalness: isMetalFrame ? 0.88 : 0.04,
    roughness: isMetalFrame ? 0.2 : 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.92,
    envMapIntensity: isMetalFrame ? 1.6 : 1.45,
  })
  disposables.push(frameMaterial)

  // 2. Metallic hinge / gold accent PBR material
  const accentMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.templeAccentColor),
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.75,
  })
  disposables.push(accentMaterial)

  // 3. Bridge material (gold metal for hybrid frames like Dior/Cartier, else matching acetate)
  const isMetallicBridge =
    spec.bridgeColor.toLowerCase() !== spec.rimColor.toLowerCase() || isMetalFrame
  const bridgeMaterial = isMetallicBridge
    ? new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(spec.bridgeColor),
        metalness: 0.92,
        roughness: 0.18,
        clearcoat: 0.85,
        envMapIntensity: 1.7,
      })
    : frameMaterial
  if (bridgeMaterial !== frameMaterial) disposables.push(bridgeMaterial)

  // 4. Physically based optical lens material
  const isSunglasses = Boolean(spec.lensGradientBottom)
  let lensTex: THREE.CanvasTexture | null = null
  if (spec.lensGradientBottom) {
    lensTex = createLensGradientTexture(spec.lensTint, spec.lensGradientBottom)
    disposables.push(lensTex)
  }

  const lensMaterial = new THREE.MeshPhysicalMaterial({
    color: lensTex ? 0xffffff : new THREE.Color(0xdff0ff),
    map: lensTex,
    transparent: true,
    opacity: isSunglasses ? 0.82 : 0.13,
    roughness: 0.03,
    metalness: isSunglasses ? 0.12 : 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.95,
    envMapIntensity: isSunglasses ? 1.55 : 1.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  disposables.push(lensMaterial)

  // 5. Left & Right sculpted 3D rims + curved lenses (with subtle realistic 4° wrap curvature!)
  const frontGroup = new THREE.Group()
  for (const [cx, side] of [
    [leftCx, -1],
    [rightCx, 1],
  ] as Array<[number, -1 | 1]>) {
    const eyeGroup = new THREE.Group()
    const rimMesh = buildSculptedRimMesh(
      spec.shape,
      0,
      lensCy,
      rx,
      ry,
      side,
      rimMm,
      depthMm,
      frameMaterial,
    )
    const lensMesh = buildLensMesh(spec.shape, 0, lensCy, rx, ry, side, lensMaterial)
    lensMesh.position.z = 0.25

    eyeGroup.add(rimMesh)
    eyeGroup.add(lensMesh)
    eyeGroup.position.set(cx, 0, 0)
    // Gentle wrap-around curvature so outer edges hug the face naturally
    eyeGroup.rotation.y = -side * 0.065
    frontGroup.add(eyeGroup)

    // Optional crystal strass sparkles at outer brow wing
    if (spec.hasStrass) {
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.95,
        roughness: 0.05,
        envMapIntensity: 2.2,
      })
      disposables.push(crystalMat)
      for (let k = 0; k < 3; k++) {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), crystalMat)
        gem.position.set(
          cx + side * (rx + rimMm * 0.45 - k * 2.4),
          lensCy + ry * 0.56 + k * 0.35,
          depthMm * 0.58,
        )
        frontGroup.add(gem)
      }
    }
  }

  // 6. Sculpted 3D Nose Bridge (integrated flush with inner rims)
  const bridgeY =
    spec.shape === 'oeil-de-chat' || spec.shape === 'papillon'
      ? lensCy + ry * 0.36
      : lensCy + ry * 0.3
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-(bridgeWidth * 0.68), bridgeY - 0.8, 0.15),
    new THREE.Vector3(-(bridgeWidth * 0.3), bridgeY + 1.1, 0.9),
    new THREE.Vector3(0, bridgeY + 1.55, 1.15),
    new THREE.Vector3(bridgeWidth * 0.3, bridgeY + 1.1, 0.9),
    new THREE.Vector3(bridgeWidth * 0.68, bridgeY - 0.8, 0.15),
  ])
  const bridgeRadius = isMetallicBridge ? 0.95 : Math.min(2.1, rimMm * 0.68)
  const bridgeGeom = new THREE.TubeGeometry(bridgeCurve, 20, bridgeRadius, 10, false)
  const bridgeMesh = new THREE.Mesh(bridgeGeom, bridgeMaterial)
  frontGroup.add(bridgeMesh)

  // Translucent silicone nose pads + fine metal arms (gives real depth on the nose!)
  const padMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4efe8,
    transparent: true,
    opacity: 0.58,
    roughness: 0.25,
    clearcoat: 0.6,
  })
  disposables.push(padMat)
  for (const side of [-1, 1] as const) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 10), padMat)
    pad.scale.set(0.42, 1.35, 0.72)
    pad.position.set(side * (bridgeWidth * 0.46), lensCy + ry * 0.04, -3.4)
    pad.rotation.y = side * 0.35
    frontGroup.add(pad)

    if (isMetallicBridge) {
      const wireCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (bridgeWidth * 0.54), lensCy + ry * 0.18, -0.4),
        new THREE.Vector3(side * (bridgeWidth * 0.5), lensCy + ry * 0.08, -2.6),
      ])
      const wire = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 8, 0.48, 6, false), accentMaterial)
      frontGroup.add(wire)
    }
  }

  root.add(frontGroup)

  // 7. Real 3D Curved Temples (Branches) + Luxury Hinges
  const hingeY =
    spec.shape === 'oeil-de-chat' || spec.shape === 'papillon'
      ? lensCy + ry * 0.5
      : lensCy + ry * 0.38
  const outerHingeOffset = bridgeWidth * 0.5 + lensWidth + rimMm * 0.75
  const armHeight = isMetalFrame ? 2.6 : Math.min(6.4, rimMm * 1.45)
  const armThick = isMetalFrame ? 1.8 : 3.0

  for (const side of [-1, 1] as const) {
    const temple = buildTempleArm(
      side,
      side * outerHingeOffset,
      hingeY,
      armHeight,
      armThick,
      isMetalFrame ? accentMaterial : frameMaterial,
      accentMaterial,
    )
    root.add(temple)
  }

  // 8. Soft contact shadow plane right behind the front frame (used in AR mirror mode)
  const shadowTex = createFaceShadowTexture()
  disposables.push(shadowTex)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  })
  disposables.push(shadowMat)
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(totalWidth * 1.15, ry * 2.8),
    shadowMat,
  )
  shadowPlane.position.set(0, lensCy - 3.5, -5.5)
  shadowPlane.renderOrder = -2
  root.add(shadowPlane)

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
      }
    })
    disposables.forEach((d) => d.dispose())
  }

  return { root, shadowPlane, dispose }
}

/**
 * Builds an invisible depth-writing 3D head occluder mesh placed behind the glasses front
 * so temple arms naturally disappear behind the user's temples/hair when turning their head!
 */
export function createHeadOccluder(): THREE.Mesh {
  const geom = new THREE.SphereGeometry(1, 24, 20)
  const mat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
  })
  const mesh = new THREE.Mesh(geom, mat)
  mesh.renderOrder = -10
  return mesh
}
