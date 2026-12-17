import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import React, { useRef } from 'react'
import { type CanvasTexture, DoubleSide, type Group } from 'three'
import type { MatStdProps } from '../../../shared/scene/meshParts.tsx'
import { KEEPSAKE_META } from '../../config/catalog.ts'
import { getConfig } from '../../config/rules.ts'
import { THEME } from '../../config/theme.ts'
import type { HiddenKeepsakeState, KeepsakeType, Position3D } from '../../types.ts'
import { KeepsakeIcon } from '../../ui/icons/GameplayIcons.tsx'
import { env as e, GroupParts, type PartSpec, type Phys } from '../environment/envMaterials.tsx'
import { createCompassRoseTexture, createPaintedClockFaceTexture } from '../textures/decor.ts'

const SUN_EXT = 13.5
let _tex: { compassTex: CanvasTexture; watchTex: CanvasTexture } | null = null
function getSharedTex() {
  if (!_tex) {
    _tex = { compassTex: createCompassRoseTexture(), watchTex: createPaintedClockFaceTexture() }
  }
  return _tex
}

const GOLD_MAT = e.met('#d97706', 0.88, 0.2)
const WATCH_PARTS: readonly PartSpec[] = [
  e.cyl([0, 0.27, 0], [0.036, 0.042, 0.08, 8], GOLD_MAT),
  e.tor([0, 0.33, 0], [0.068, 0.018, 4, 10], GOLD_MAT),
]
const MUSICBOX_TRIM: readonly PartSpec[] = [
  e.box([0, 0.09, 0], [0.4, 0.03, 0.32], { ...GOLD_MAT, metalness: 0.86, roughness: 0.24 }),
  e.cyl([0, 0.14, 0], [0.045, 0.045, 0.2, 12], GOLD_MAT, e.rz90),
]
const REVEAL_TORUS = [
  e.tor(undefined, [0.52, 0.032, 10, 28], e.glow('#f59e0b', '#d97706', 1.35), e.rxp90),
]
const BADGE_CLS =
  'pointer-events-none select-none inline-flex items-center justify-center gap-1.5 h-[26px] px-2.5 rounded-[9px] bg-gradient-to-b from-[#281b3d]/95 to-[#140e24]/95 backdrop-blur-md border border-[#e6b04c]/80 text-[#f7e7c4] text-[11px] font-bold tracking-[0.04em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_6px_18px_rgba(0,0,0,0.68)]'
const SHADOW_PROPS = {
  'shadow-radius': 3,
  'shadow-camera-near': 1,
  'shadow-camera-far': 55,
  'shadow-camera-left': -SUN_EXT,
  'shadow-camera-right': SUN_EXT,
  'shadow-camera-top': SUN_EXT,
  'shadow-camera-bottom': -SUN_EXT,
  'shadow-bias': -0.0003,
  'shadow-normalBias': 0.03,
} as const
const AMULET_BASE = e.glow('#93c5fd', '#2563eb', 1, {
  metalness: 0.82,
  roughness: 0.18,
  clearcoat: 0.5,
})
const BOX_BASE = e.glow('#831843', '#be185d', 1, { roughness: 0.35, clearcoat: 0.45 })
const LID_MIRROR = { color: '#e2e8f0', metalness: 0.9, roughness: 0.12, side: DoubleSide }

function getKeepsakeParts(
  type: KeepsakeType,
  em: number,
  fade: { transparent: boolean; opacity: number },
): { parts: PartSpec[]; lid?: PartSpec[] } {
  if (type === 'compass' || type === 'watch') {
    const isC = type === 'compass'
    const { compassTex, watchTex } = getSharedTex()
    const [r, dz] = isC ? [0.26, 0.048] : [0.24, 0.054]
    const bodyPhys: Phys = {
      color: isC ? '#d97706' : '#ca8a04',
      emissive: isC ? '#b45309' : '#a16207',
      emissiveIntensity: em * 0.45,
      metalness: isC ? 0.86 : 0.88,
      roughness: 0.2,
      clearcoat: 0.4,
      ...fade,
    }
    const dialStd: MatStdProps = {
      ...e.texGlow(
        isC ? compassTex : watchTex,
        isC ? '#fbbf24' : '#fde68a',
        em * (isC ? 0.25 : 0.22),
      ),
      ...(isC ? fade : {}),
    }
    const faces = e.s2.flatMap((s): PartSpec[] => [
      e.cir([0, 0, s * dz], [isC ? 0.21 : 0.195, 16], dialStd, [0, s < 0 ? Math.PI : 0, 0]),
      ...(isC ? [e.tor([0, 0, s * 0.05], [0.22, 0.025, 5, 16], GOLD_MAT)] : []),
    ])
    const top = isC
      ? [e.tor([0, 0.3, 0], [0.072, 0.02, 4, 10], { ...GOLD_MAT, roughness: 0.22 })]
      : WATCH_PARTS
    return {
      parts: [
        e.cyl(undefined, [r, r, isC ? 0.09 : 0.1, 14], bodyPhys, {
          rot: e.rxp90,
          castShadow: true,
        }),
        ...faces,
        ...top,
      ],
    }
  }
  if (type === 'musicbox') {
    return {
      parts: [
        e.box(
          undefined,
          [0.38, 0.2, 0.3],
          { ...BOX_BASE, emissiveIntensity: em * 0.42, ...fade },
          true,
        ),
        ...MUSICBOX_TRIM,
        e.oct([0, 0.22, 0], 0.085, e.glow('#f472b6', '#ec4899', em * 1.15)),
      ],
      lid: [
        e.box([0, 0.02, 0.15], [0.38, 0.035, 0.3], { color: '#9d174d', roughness: 0.38, ...fade }),
        e.plane([0, 0, 0.15], [0.3, 0.22], LID_MIRROR, { rot: e.rxp90 }),
      ],
    }
  }
  return {
    parts: [
      e.tor(
        undefined,
        [0.2, 0.05, 6, 14],
        { ...AMULET_BASE, emissiveIntensity: em * 0.7, ...fade },
        true,
      ),
      e.tor([0, 0.26, 0], [0.055, 0.016, 8, 16], {
        color: '#93c5fd',
        metalness: 0.85,
        roughness: 0.2,
      }),
      e.oct(undefined, 0.135, e.glow('#bae6fd', '#38bdf8', em * 1.15)),
    ],
  }
}

export const KeepsakeModel = React.memo(
  ({
    type,
    scale = 1,
    bright = true,
  }: {
    type: KeepsakeType
    scale?: number
    bright?: boolean
  }) => {
    const { parts, lid } = getKeepsakeParts(type, bright ? 0.95 : 0.25, {
      transparent: !bright,
      opacity: bright ? 1 : 0.32,
    })
    return (
      <GroupParts scale={scale} parts={parts}>
        {lid ? <GroupParts pos={[0, 0.1, -0.15]} rot={[-1.05, 0, 0]} parts={lid} /> : null}
      </GroupParts>
    )
  },
)

function KeepsakePickupMeshInner({
  keepsake,
  alcoves,
  showHtml,
  canTake = false,
  onTakeTap,
  htmlScale = 1,
}: {
  keepsake: HiddenKeepsakeState
  alcoves: readonly Position3D[]
  showHtml: boolean
  canTake?: boolean
  onTakeTap?: () => void
  htmlScale?: number
}) {
  const ref = useRef<Group>(null)
  const pos = alcoves[keepsake.alcoveIndex] ?? alcoves[0]
  const kt = keepsake.keepsakeType

  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.getElapsedTime()
      ref.current.position.set(pos[0], pos[1] + 0.42 + Math.sin(t * 4) * 0.14, pos[2])
      ref.current.rotation.y = t * 2.1
    }
  })

  if (!keepsake.active) {
    return null
  }
  const revealed = keepsake.revealedTimer > 0
  const floorRing = [
    e.b(
      ['rng', [0.66, 0.94, 28]],
      e.fade('#f59e0b', 0.85, { side: DoubleSide }),
      [pos[0], 0.04, pos[2]],
      e.rxp90,
    ),
  ]

  return (
    <group>
      <GroupParts
        gRef={ref}
        pos={[pos[0], pos[1] + 0.42, pos[2]]}
        parts={revealed ? REVEAL_TORUS : undefined}
      >
        <KeepsakeModel type={kt} scale={revealed ? 1.2 : 0.65} bright={revealed} />
      </GroupParts>
      {revealed ? <GroupParts parts={floorRing} /> : null}
      {revealed && showHtml ? (
        <Html
          position={[pos[0], pos[1] + 1.35, pos[2]]}
          center
          distanceFactor={15 * htmlScale}
          zIndexRange={[10, 0]}
        >
          {canTake && onTakeTap ? (
            <button
              type="button"
              aria-label={`Take ${KEEPSAKE_META[kt].label}`}
              onPointerDown={(ev) => {
                ev.stopPropagation()
                onTakeTap()
              }}
              onPointerUp={(ev) => ev.stopPropagation()}
              onClick={(ev) => ev.stopPropagation()}
              className="pointer-events-auto cursor-pointer select-none inline-flex items-center justify-center gap-1.5 h-[28px] px-3 rounded-[9px] bg-gradient-to-b from-[#472911]/95 to-[#261508]/95 backdrop-blur-md border border-[#f6da92] text-[#fff8ea] text-[11px] font-bold tracking-[0.04em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.35),0_8px_20px_rgba(0,0,0,0.72)] active:scale-95 transition-transform focus:outline-none"
              style={{ fontFamily: THEME.displayFont }}
            >
              <KeepsakeIcon type={kt} size={13} className="block shrink-0" />
              <span className="gl-display-text">Take {KEEPSAKE_META[kt].label}</span>
            </button>
          ) : (
            <div className={BADGE_CLS} style={{ fontFamily: THEME.displayFont }}>
              <KeepsakeIcon type={kt} size={13} className="block shrink-0" />
              <span className="gl-display-text">{KEEPSAKE_META[kt].label}</span>
            </div>
          )}
        </Html>
      ) : null}
    </group>
  )
}

export const KeepsakePickupMesh = React.memo(KeepsakePickupMeshInner)

export const SunLight = React.memo(({ isMobileDevice }: { isMobileDevice: boolean }) => {
  const s = isMobileDevice ? 1024 : 2048
  return (
    <>
      <directionalLight
        position={[8, 18, 10]}
        intensity={getConfig('sunIntensity')}
        color={getConfig('sunColor')}
        castShadow
        shadow-mapSize={[s, s]}
        {...SHADOW_PROPS}
      />
      <directionalLight position={[-9, 10, -14]} intensity={0.85} color="#6a8bc4" />
    </>
  )
})
