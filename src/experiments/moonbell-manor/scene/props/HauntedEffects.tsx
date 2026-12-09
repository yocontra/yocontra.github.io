import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import React, { useEffect, useMemo, useRef } from 'react'
import type { Group, Mesh } from 'three'
import { THEME } from '../../config/theme.ts'
import type { WorldPopup } from '../../types.ts'
import { createArcaneSigilShaderMaterial } from '../shaders.ts'

const POPUP_TONE_STYLES: Record<WorldPopup['tone'], { cls: string; gem: string }> = {
  emerald: {
    cls: 'from-[#12423d]/95 to-[#0a2322]/95 border-[#5eead4]/85 text-[#d6faf5]',
    gem: '#6ee7d8',
  },
  violet: {
    cls: 'from-[#3a195c]/95 to-[#1f0d33]/95 border-[#d8b4fe]/85 text-[#f3e8ff]',
    gem: '#d8b4fe',
  },
  teal: {
    cls: 'from-[#133e45]/95 to-[#0a2228]/95 border-[#4ad4c4]/85 text-[#d6faf5]',
    gem: '#5eead4',
  },
  rose: {
    cls: 'from-[#4a1528]/95 to-[#290b17]/95 border-[#e06c86]/85 text-[#fde4e9]',
    gem: '#fda4af',
  },
  gold: {
    cls: 'from-[#422610]/95 to-[#241308]/95 border-[#e6b04c]/90 text-[#f7e7c4]',
    gem: '#f6da92',
  },
}

/**
 * 60-FPS Ref-Driven World-Space Score & Combo Popup (zero React re-renders while floating!).
 * Strictly uses zIndexRange={[10, 0]} and unmounts when paused or not playing.
 */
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
    const elapsed = popup.maxLife - popup.life
    const progress = Math.min(1, Math.max(0, elapsed / Math.max(0.1, popup.maxLife)))
    if (groupRef.current) {
      groupRef.current.position.y = popup.y + progress * 1.25
    }
    if (badgeRef.current) {
      const opacity = progress < 0.72 ? 1 : Math.max(0, (1 - progress) / 0.28)
      const scale = 0.92 + Math.sin(Math.min(1, progress * 3.4) * Math.PI * 0.5) * 0.16
      badgeRef.current.style.opacity = String(opacity)
      badgeRef.current.style.transform = `scale(${scale})`
    }
  })

  if (!showHtml) {
    return null
  }

  const toneStyle = POPUP_TONE_STYLES[popup.tone]

  return (
    <group ref={groupRef} position={[popup.x, popup.y, popup.z]}>
      <Html center distanceFactor={14.5 * htmlScale} zIndexRange={[10, 0]}>
        <div
          ref={badgeRef}
          className={`pointer-events-none select-none inline-flex items-center justify-center gap-1.5 h-[26px] px-3 rounded-[9px] bg-gradient-to-b border backdrop-blur-md text-[11.5px] font-bold tracking-[0.06em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(246,218,146,0.28),0_6px_18px_rgba(0,0,0,0.68)] ${toneStyle.cls}`}
          style={{
            textShadow: '0 1px 2px rgba(0,0,0,0.85)',
            fontFamily: THEME.displayFont,
          }}
        >
          <svg
            width="9"
            height="9"
            viewBox="0 0 12 12"
            fill="none"
            className="block shrink-0"
            aria-hidden="true"
          >
            <polygon points="6,0.5 11.5,6 6,11.5 0.5,6" fill={toneStyle.gem} />
          </svg>
          <span className="gl-display-text">{popup.text}</span>
        </div>
      </Html>
    </group>
  )
}

/**
 * 60-FPS Ref-Driven World-Space Score & Combo Popup (zero React re-renders while floating!).
 * Strictly uses zIndexRange={[10, 0]} and unmounts when paused or not playing.
 */
export const FloatingScorePopup = React.memo(FloatingScorePopupInner)

/** Grounded soft lantern light pool & animated GLSL Arcane Compass Aura beneath the Caretaker's boots. */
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
    let colorHex = '#e6b04c'
    if (inEctoplasm) {
      colorHex = '#10b981'
    } else if (feverActive) {
      colorHex = '#2dd4bf'
    }
    sigilMat.uniforms.uColor.value.set(colorHex)
    let intensity = 0.48
    if (feverActive) {
      intensity = 0.92
    } else if (inEctoplasm) {
      intensity = 0.86
    }
    sigilMat.uniforms.uIntensity.value = intensity
    if (ringRef.current) {
      const sc = 1 + Math.sin(t * (feverActive ? 6 : 2.5)) * 0.04
      ringRef.current.scale.set(sc, sc, 1)
    }
  })

  return (
    <group position={[0, 0.036, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[0.48, 20]} />
        <meshBasicMaterial color="#080612" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <mesh
        ref={ringRef}
        position={[0, 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={3}
        material={sigilMat}
      >
        <planeGeometry args={[feverActive ? 1.72 : 1.48, feverActive ? 1.72 : 1.48]} />
      </mesh>
    </group>
  )
}
