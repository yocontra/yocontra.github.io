import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import React, { type RefObject, useEffect, useMemo, useRef } from 'react'
import {
  Color,
  type Group,
  type InstancedMesh,
  Matrix4,
  type Mesh,
  type MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three'
import { IconSvg } from '../../../shared/ui/svgParts.tsx'
import { THEME } from '../../config/theme.ts'
import type { BellWaveState, SparkParticle, WorldPopup } from '../../types.ts'
import { env as e, GeoMeshes, setInstMatrix } from '../environment/envMaterials.tsx'
import { createArcaneSigilShaderMaterial } from '../shaders.ts'
import { createBellSonarTexture } from '../textures/signage.ts'

export const MAX_SPARKS = 144
const _color = new Color()
const _matrix = new Matrix4()
const _at = new Vector3()
const _size = new Vector3()
const _flight = new Vector3()
const _turn = new Quaternion()
const _up = new Vector3(0, 1, 0)
const POPUP_TONES: Record<WorldPopup['tone'], readonly [string, string]> = {
  emerald: ['from-[#12423d]/95 to-[#0a2322]/95 border-[#5eead4]/85 text-[#d6faf5]', '#6ee7d8'],
  violet: ['from-[#3a195c]/95 to-[#1f0d33]/95 border-[#d8b4fe]/85 text-[#f3e8ff]', '#d8b4fe'],
  teal: ['from-[#133e45]/95 to-[#0a2228]/95 border-[#4ad4c4]/85 text-[#d6faf5]', '#5eead4'],
  rose: ['from-[#4a1528]/95 to-[#290b17]/95 border-[#e06c86]/85 text-[#fde4e9]', '#fda4af'],
  gold: ['from-[#422610]/95 to-[#241308]/95 border-[#e6b04c]/90 text-[#f7e7c4]', '#f6da92'],
}
const POPUP_CLS =
  'pointer-events-none select-none inline-flex items-center justify-center gap-1.5 h-[26px] px-3 rounded-[9px] bg-gradient-to-b border text-[11.5px] font-bold tracking-[0.06em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_6px_18px_rgba(0,0,0,0.68)]'
const POPUP_STYLE = { textShadow: '0 1px 2px rgba(0,0,0,0.85)', fontFamily: THEME.displayFont }

function FloatingScorePopupInner({
  popup,
  showHtml,
  htmlScale = 1,
}: {
  popup: WorldPopup
  showHtml: boolean
  htmlScale?: number
  key?: React.Key
}) {
  const groupRef = useRef<Group>(null)
  const badgeRef = useRef<HTMLDivElement>(null)

  useFrame(() => {
    const p = Math.min(1, Math.max(0, (popup.maxLife - popup.life) / Math.max(0.1, popup.maxLife)))
    if (groupRef.current) {
      groupRef.current.position.y = popup.y + p * 1.25
    }
    if (badgeRef.current) {
      badgeRef.current.style.opacity = String(p < 0.72 ? 1 : Math.max(0, (1 - p) / 0.28))
      badgeRef.current.style.transform = `scale(${0.92 + Math.sin(Math.min(1, p * 3.4) * Math.PI * 0.5) * 0.16})`
    }
  })

  if (!showHtml) {
    return null
  }
  const [cls, gem] = POPUP_TONES[popup.tone]
  return (
    <group ref={groupRef} position={[popup.x, popup.y, popup.z]}>
      <Html
        center
        distanceFactor={14.5 * htmlScale}
        zIndexRange={[10, 0]}
        calculatePosition={(label, camera, size) => {
          const at = _at.setFromMatrixPosition(label.matrixWorld).project(camera)
          // A long label near a table at the side stays inside the screen.
          const half = Math.min(150, popup.text.length * 3.8 + 24) + 4
          const x = ((at.x + 1) * size.width) / 2
          return [Math.max(half, Math.min(size.width - half, x)), ((1 - at.y) * size.height) / 2]
        }}
      >
        <div ref={badgeRef} className={`${POPUP_CLS} ${cls}`} style={POPUP_STYLE}>
          <IconSvg
            size={9}
            viewBox="0 0 12 12"
            className="block shrink-0"
            shapes={[['pg', '6,0.5 11.5,6 6,11.5 0.5,6', { fill: gem }]]}
          />
          <span className="gl-display-text">{popup.text}</span>
        </div>
      </Html>
    </group>
  )
}

export const FloatingScorePopup = React.memo(FloatingScorePopupInner)

export function CaretakerFloorAura({
  feverActive,
  inEctoplasm,
}: {
  feverActive: boolean
  inEctoplasm: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  const sigilMat = useMemo(() => createArcaneSigilShaderMaterial('#f59e0b'), [])
  useEffect(() => () => sigilMat.dispose(), [sigilMat])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    sigilMat.uniforms.uTime.value = t * (feverActive ? 2.2 : 1.0)
    let [colorHex, intensity] = ['#e6b04c', 0.48]
    if (feverActive) {
      ;[colorHex, intensity] = [inEctoplasm ? '#10b981' : '#2dd4bf', 0.92]
    } else if (inEctoplasm) {
      ;[colorHex, intensity] = ['#10b981', 0.86]
    }
    sigilMat.uniforms.uColor.value.set(colorHex)
    sigilMat.uniforms.uIntensity.value = intensity
    if (ringRef.current) {
      const s = 1 + Math.sin(t * (feverActive ? 6 : 2.5)) * 0.04
      ringRef.current.scale.set(s, s, 1)
    }
  })

  const dim = feverActive ? 1.72 : 1.48
  return (
    <group position={[0, 0.036, 0]}>
      <GeoMeshes
        items={[
          e.b(['cir', [0.48, 20]], e.fade('#080612', 0.45), undefined, {
            rot: e.rx90,
            renderOrder: 2,
          }),
          e.sh('plane', [dim, dim], [0, 0.008, 0], {
            ref: ringRef,
            rot: e.rx90,
            renderOrder: 3,
            material: sigilMat,
          }),
        ]}
      />
    </group>
  )
}

function advanceSpark(
  mesh: InstancedMesh,
  index: number,
  p: SparkParticle | undefined,
  dt: number,
): boolean {
  if (!p?.active) {
    setInstMatrix(mesh, index, [0, -50, 0], { scale: [0, 0, 0] })
    return false
  }
  if (dt > 0) {
    p.life -= dt
    if (p.life <= 0) {
      p.active = false
      setInstMatrix(mesh, index, [0, -50, 0], { scale: [0, 0, 0] })
      return false
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.z += p.vz * dt
    p.vy -= 3.1 * dt
  }
  const ratio = Math.max(0, p.life / p.maxLife)
  const sc = p.size * ratio
  // An ember streaks along its flight and shrinks as it cools.
  _flight.set(p.vx, p.vy, p.vz)
  const pace = _flight.length()
  _turn.setFromUnitVectors(_up, _flight.normalize())
  _at.set(p.x, p.y, p.z)
  _size.set(sc, sc * (1 + pace * 0.42), sc)
  mesh.setMatrixAt(index, _matrix.compose(_at, _turn, _size))
  _color.set(p.colorHex).multiplyScalar(2.2)
  mesh.setColorAt(index, _color)
  return true
}

function SparkBurstSystemInner({
  sparksRef,
  paused,
}: {
  sparksRef: RefObject<SparkParticle[]>
  paused: boolean
}) {
  const meshRef = useRef<InstancedMesh>(null)
  const hadActiveRef = useRef(true)

  useFrame((_, delta) => {
    const mesh = meshRef.current
    if (!mesh) {
      return
    }
    const dt = paused ? 0 : Math.min(delta, 0.05)
    const list = sparksRef.current
    if (!(list.some((s) => s.active) || hadActiveRef.current)) {
      return
    }
    let stillActive = false
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (advanceSpark(mesh, i, list[i], dt)) {
        stillActive = true
      }
    }
    hadActiveRef.current = stillActive
    mesh.instanceMatrix.needsUpdate = true
    if (stillActive && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_SPARKS]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}

export const SparkBurstSystem = React.memo(SparkBurstSystemInner)

function BellSonarWaveInner({ bellWaveRef }: { bellWaveRef: RefObject<BellWaveState> }) {
  const ringRef = useRef<Mesh>(null)
  const matRef = useRef<MeshBasicMaterial>(null)
  const sonarTex = useMemo(() => createBellSonarTexture(), [])
  useEffect(() => () => sonarTex.dispose(), [sonarTex])

  useFrame((_, delta) => {
    const [w, mesh, mat] = [bellWaveRef.current, ringRef.current, matRef.current]
    if (!(mesh && mat)) {
      return
    }
    if (!w.active) {
      mesh.visible = false
      return
    }
    w.progress += Math.min(delta, 0.05) * 1.85
    if (w.progress >= 1) {
      w.active = false
      mesh.visible = false
      return
    }
    mesh.visible = true
    mesh.position.set(w.x, 0.072, w.z)
    const d = 1.6 + w.progress * 23.0
    mesh.scale.set(d, d, 1)
    mesh.rotation.z = w.progress * 1.4
    mat.opacity = (1 - w.progress) * 0.92
  })

  const sonarMat = { map: sonarTex, transparent: true, opacity: 0.9, depthWrite: false }
  return (
    <GeoMeshes
      items={[
        e.b(['plane', [1, 1]], sonarMat, undefined, {
          ref: ringRef,
          matRef,
          visible: false,
          rot: e.rx90,
          renderOrder: 6,
        }),
      ]}
    />
  )
}

export const BellSonarWave = React.memo(BellSonarWaveInner)
