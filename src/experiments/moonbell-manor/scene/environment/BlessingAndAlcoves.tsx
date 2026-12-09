import { useFrame } from '@react-three/fiber'
import { CylinderCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  type CanvasTexture,
  DoubleSide,
  type Group,
  type Mesh,
  type ShaderMaterial,
} from 'three'
import {
  createShrineChaliceGeometry,
  createShrinePedestalGeometry,
} from '../geometries/architecture.ts'
import { createSculptedFlameGeometry, createTaperedTube } from '../geometries/primitives.ts'
import { createArcaneSigilShaderMaterial } from '../shaders.ts'
import { createShrineSealPlaqueTexture } from '../textures/signage.ts'

const SHRINE_RIB_ANGLES = [0, 1, 2, 3].map((ri) => (ri / 4) * Math.PI * 2 + Math.PI / 4)
const SHRINE_VOTIVE_ANGLES = [0, 1, 2].map((vi) => (vi / 3) * Math.PI * 2)

function getShrineHighlightValues(targetActive: boolean, blessHint: boolean) {
  if (targetActive) {
    return {
      sealEmissive: 0.95,
      bowlEmissive: 1.8,
      starScale: 1.2,
      starEmissive: 2.1,
      innerEmissive: 1.85,
      ringAEmissive: 1.55,
      ringBEmissive: 1.45,
      lightIntensity: 6.5,
    }
  }
  if (blessHint) {
    return {
      sealEmissive: 0.65,
      bowlEmissive: 1.25,
      starScale: 1.08,
      starEmissive: 1.55,
      innerEmissive: 1.2,
      ringAEmissive: 0.95,
      ringBEmissive: 0.85,
      lightIntensity: 4.4,
    }
  }
  return {
    sealEmissive: 0.1,
    bowlEmissive: 0.32,
    starScale: 0.88,
    starEmissive: 0.45,
    innerEmissive: 0.35,
    ringAEmissive: 0.15,
    ringBEmissive: 0.12,
    lightIntensity: 1.2,
  }
}

interface ShrineAnimationRefs {
  star: Group | null
  ringA: Mesh | null
  ringB: Mesh | null
  votives: Group | null
  beam: Mesh | null
}

function updateShrineFrame(
  refs: ShrineAnimationRefs,
  sigilMat: ShaderMaterial,
  flags: { targetActive: boolean; isHelpfulHighlight: boolean },
  t: number,
): void {
  const { targetActive, isHelpfulHighlight } = flags
  if (isHelpfulHighlight) {
    sigilMat.uniforms.uTime.value = t * (targetActive ? 1.9 : 1.35)
    sigilMat.uniforms.uColor.value.set(targetActive ? '#fef9c3' : '#fde047')
    sigilMat.uniforms.uIntensity.value = targetActive ? 1.0 : 0.82
  } else {
    sigilMat.uniforms.uIntensity.value = 0.0
  }

  if (refs.star) {
    refs.star.position.y = 1.48 + Math.sin(t * 3.1) * 0.055
    refs.star.rotation.y = t * (isHelpfulHighlight ? 1.35 : 0.65)
  }
  if (refs.ringA) {
    refs.ringA.rotation.x = Math.PI / 2 + Math.sin(t * 1.5) * 0.35
    refs.ringA.rotation.z = t * (isHelpfulHighlight ? 1.35 : 0.55)
  }
  if (refs.ringB) {
    refs.ringB.rotation.y = -t * (isHelpfulHighlight ? 1.75 : 0.7)
    refs.ringB.rotation.x = 0.62 + Math.cos(t * 1.2) * 0.25
  }
  if (refs.votives) {
    refs.votives.rotation.y = -t * 0.45
    refs.votives.position.y = 1.26 + Math.sin(t * 2.4) * 0.03
  }
  if (refs.beam) {
    refs.beam.visible = isHelpfulHighlight
    if (isHelpfulHighlight) {
      const pulse = 0.92 + Math.sin(t * 4.5) * 0.1
      refs.beam.scale.set(pulse, 1, pulse)
    }
  }
}

/**
 * Sculpted Victorian Celestial Blessing Shrine:
 * Stepped rune-carved octagonal stone plinth, lathe-turned fluted altar column,
 * 4 sweeping antique-brass Gothic flying-buttress ribs, scalloped celestial chalice,
 * painted Starlight Seal medallions, 3 floating sanctuary votive candles,
 * twin counter-rotating gimbal astrolabe rings, and an animated GLSL arcane floor sigil.
 */
export function SacredBlessingPedestal({
  position,
  targetActive,
  blessHint,
  runeStoneTex,
  stoneBump,
}: {
  position: [number, number, number]
  targetActive: boolean
  blessHint: boolean
  runeStoneTex: CanvasTexture
  stoneBump: CanvasTexture
}) {
  const starRef = useRef<Group>(null)
  const ringARef = useRef<Mesh>(null)
  const ringBRef = useRef<Mesh>(null)
  const votivesRef = useRef<Group>(null)
  const beamRef = useRef<Mesh>(null)

  const { pedestalGeo, chaliceGeo, ribGeo, flameGeo, sealTex, sigilMat } = useMemo(() => {
    const ped = createShrinePedestalGeometry()
    const chal = createShrineChaliceGeometry()
    const rib = createTaperedTube({
      points: [
        [0.44, 0.14, 0],
        [0.46, 0.42, 0],
        [0.27, 0.68, 0],
        [0.44, 1.02, 0],
        [0.39, 1.18, 0],
      ],
      radiusStart: 0.036,
      radiusEnd: 0.018,
      tubularSegments: 9,
      radialSegments: 6,
    })
    const fl = createSculptedFlameGeometry(0.034, 0.11)
    const sTex = createShrineSealPlaqueTexture()
    const sMat = createArcaneSigilShaderMaterial('#fef08a')
    return {
      pedestalGeo: ped,
      chaliceGeo: chal,
      ribGeo: rib,
      flameGeo: fl,
      sealTex: sTex,
      sigilMat: sMat,
    }
  }, [])

  useEffect(
    () => () => {
      pedestalGeo.dispose()
      chaliceGeo.dispose()
      ribGeo.dispose()
      flameGeo.dispose()
      sealTex.dispose()
      sigilMat.dispose()
    },
    [pedestalGeo, chaliceGeo, ribGeo, flameGeo, sealTex, sigilMat],
  )

  const isHelpfulHighlight = targetActive || blessHint
  const vis = getShrineHighlightValues(targetActive, blessHint)

  useFrame(({ clock }) => {
    updateShrineFrame(
      {
        star: starRef.current,
        ringA: ringARef.current,
        ringB: ringBRef.current,
        votives: votivesRef.current,
        beam: beamRef.current,
      },
      sigilMat,
      { targetActive, isHelpfulHighlight },
      clock.getElapsedTime(),
    )
  })

  return (
    <RigidBody type="fixed" colliders={false} position={position}>
      <CylinderCollider args={[0.65, 0.56]} position={[0, 0.65, 0]} />

      <mesh position={[0, 0.075, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.52, 0.58, 0.15, 8]} />
        <meshStandardMaterial
          map={runeStoneTex}
          bumpMap={stoneBump}
          bumpScale={0.05}
          roughness={0.78}
        />
      </mesh>
      <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.48, 0.025, 6, 8]} />
        <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
      </mesh>

      <mesh geometry={pedestalGeo} position={[0, 0.12, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={runeStoneTex}
          bumpMap={stoneBump}
          bumpScale={0.055}
          roughness={0.72}
        />
      </mesh>

      {SHRINE_RIB_ANGLES.map((rotY) => (
        <mesh key={`rib-${rotY.toFixed(3)}`} geometry={ribGeo} rotation={[0, rotY, 0]} castShadow>
          <meshStandardMaterial color="#c89643" metalness={0.88} roughness={0.22} />
        </mesh>
      ))}

      {([0.33, -0.33] as const).map((sz) => (
        <group key={sz} position={[0, 0.62, sz]} rotation={[0, sz < 0 ? Math.PI : 0, 0]}>
          <mesh>
            <torusGeometry args={[0.175, 0.022, 8, 22]} />
            <meshStandardMaterial color="#d4a24c" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <circleGeometry args={[0.165, 22]} />
            <meshStandardMaterial
              map={sealTex}
              emissiveMap={sealTex}
              emissive="#fef08a"
              emissiveIntensity={vis.sealEmissive}
              roughness={0.38}
            />
          </mesh>
        </group>
      ))}

      <mesh geometry={chaliceGeo} position={[0, 1.02, 0]} castShadow>
        <meshStandardMaterial color="#c89643" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[0, 1.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.31, 18]} />
        <meshStandardMaterial
          color={isHelpfulHighlight ? '#fef9c3' : '#a38954'}
          emissive="#fde047"
          emissiveIntensity={vis.bowlEmissive}
        />
      </mesh>

      <group ref={votivesRef} position={[0, 1.26, 0]}>
        {SHRINE_VOTIVE_ANGLES.map((a) => (
          <group
            key={`votive-${a.toFixed(3)}`}
            position={[Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48]}
          >
            <mesh position={[0, -0.06, 0]}>
              <cylinderGeometry args={[0.055, 0.035, 0.04, 8]} />
              <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.028, 0.032, 0.14, 8]} />
              <meshStandardMaterial color="#e8decb" roughness={0.55} />
            </mesh>
            <mesh geometry={flameGeo} position={[0, 0.085, 0]}>
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.65} />
            </mesh>
          </group>
        ))}
      </group>

      <group ref={starRef} position={[0, 1.48, 0]} scale={vis.starScale}>
        <mesh>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial
            color={isHelpfulHighlight ? '#ffffff' : '#d4c39c'}
            emissive="#fef08a"
            emissiveIntensity={vis.starEmissive}
          />
        </mesh>
        <mesh rotation={[Math.PI / 4, Math.PI / 4, 0]} scale={[0.78, 0.78, 0.78]}>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial
            color={isHelpfulHighlight ? '#e0f2fe' : '#94a3b8'}
            emissive="#93c5fd"
            emissiveIntensity={vis.innerEmissive}
          />
        </mesh>
        <mesh ref={ringARef}>
          <torusGeometry args={[0.36, 0.02, 6, 22]} />
          <meshStandardMaterial
            color={isHelpfulHighlight ? '#fef9c3' : '#b89452'}
            emissive="#fde047"
            emissiveIntensity={vis.ringAEmissive}
            metalness={0.8}
          />
        </mesh>
        <mesh ref={ringBRef}>
          <torusGeometry args={[0.28, 0.016, 6, 20]} />
          <meshStandardMaterial
            color={isHelpfulHighlight ? '#bae6fd' : '#7c8ea8'}
            emissive="#93c5fd"
            emissiveIntensity={vis.ringBEmissive}
            metalness={0.65}
          />
        </mesh>
      </group>

      <mesh ref={beamRef} position={[0, 1.95, 0]} visible={false}>
        <cylinderGeometry args={[0.26, 0.42, 1.9, 14, 1, true]} />
        <meshBasicMaterial
          color="#fef08a"
          transparent
          opacity={targetActive ? 0.18 : 0.1}
          side={DoubleSide}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>

      <pointLight
        color="#fef08a"
        intensity={vis.lightIntensity}
        distance={5.5}
        decay={1.8}
        position={[0, 1.65, 0]}
        castShadow={false}
      />

      <mesh
        position={[0, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={3}
        visible={isHelpfulHighlight}
        material={sigilMat}
      >
        <planeGeometry args={[targetActive ? 2.02 : 1.8, targetActive ? 2.02 : 1.8]} />
      </mesh>
    </RigidBody>
  )
}
