import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  type BufferGeometry,
  type CanvasTexture,
  type Group,
  type InstancedMesh,
  Object3D,
  type PointLight,
} from 'three'
import { createGothicFireplaceArchGeometry } from '../geometries/architecture.ts'
import { createSculptedFlameGeometry } from '../geometries/primitives.ts'
import { createSpectralFlameShaderMaterial } from '../shaders.ts'
import { createGothicRoseWindowTexture } from '../textures/windowsAndPortraits.ts'

const _emberDummy = new Object3D()

/** Ornate Gothic Stained-Glass Rose Medallion set into the chimney breast above the mantel. */
export function StainedGlassRoseWindow({ witchingHour }: { witchingHour: boolean }) {
  const roseTex = useMemo(() => createGothicRoseWindowTexture(), [])

  useEffect(() => () => roseTex.dispose(), [roseTex])

  return (
    <group position={[0, 3.55, 0.59]}>
      <mesh>
        <circleGeometry args={[0.74, 24]} />
        <meshStandardMaterial
          map={roseTex}
          emissiveMap={roseTex}
          emissive="#ffffff"
          emissiveIntensity={witchingHour ? 1.15 : 0.72}
          roughness={0.25}
        />
      </mesh>
      <mesh>
        <torusGeometry args={[0.76, 0.06, 10, 28]} />
        <meshStandardMaterial color="#2c2238" metalness={0.78} roughness={0.35} />
      </mesh>
    </group>
  )
}

/** Sculpted Gothic Pointed-Arch Stone Fireplace with carved firebox cutout, scrolled corbels & GLSL flames. */
export function CozyFireplace({
  stoneTex,
  stoneBump,
  woodTex,
  woodBump,
  corbelGeo,
  clockFaceTex,
  witchingHour,
}: {
  stoneTex: CanvasTexture
  stoneBump: CanvasTexture
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  corbelGeo: BufferGeometry
  clockFaceTex: CanvasTexture
  witchingHour: boolean
}) {
  const flameRef = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)
  const embersRef = useRef<InstancedMesh>(null)

  const { archGeo, mainFlameGeo, sideFlameGeo, mainFlameMat, sideFlameMat } = useMemo(
    () => ({
      archGeo: createGothicFireplaceArchGeometry(),
      mainFlameGeo: createSculptedFlameGeometry(0.38, 1.02),
      sideFlameGeo: createSculptedFlameGeometry(0.23, 0.7),
      mainFlameMat: createSpectralFlameShaderMaterial('#fff6cc', '#ea580c'),
      sideFlameMat: createSpectralFlameShaderMaterial('#ccfbf1', '#0d9488'),
    }),
    [],
  )

  useEffect(
    () => () => {
      archGeo.dispose()
      mainFlameGeo.dispose()
      sideFlameGeo.dispose()
      mainFlameMat.dispose()
      sideFlameMat.dispose()
    },
    [archGeo, mainFlameGeo, sideFlameGeo, mainFlameMat, sideFlameMat],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    mainFlameMat.uniforms.uTime.value = t
    sideFlameMat.uniforms.uTime.value = t * 1.15 + 1.4
    mainFlameMat.uniforms.uOuterColor.value.set(witchingHour ? '#9333ea' : '#ea580c')
    mainFlameMat.uniforms.uInnerColor.value.set(witchingHour ? '#f5d0fe' : '#fff6cc')
    if (flameRef.current) {
      flameRef.current.scale.set(
        1 + Math.sin(t * 10) * 0.06,
        1 + Math.sin(t * 14.5) * 0.12,
        1 + Math.cos(t * 12) * 0.06,
      )
      flameRef.current.rotation.y = Math.sin(t * 6.5) * 0.1
    }
    if (lightRef.current) {
      lightRef.current.intensity = 13.2 + Math.sin(t * 4.2) * 0.75 + Math.cos(t * 6.8) * 0.4
    }
    if (embersRef.current) {
      for (let i = 0; i < 12; i++) {
        const phase = (t * 0.6 + i / 12) % 1
        _emberDummy.position.set(
          Math.sin(t * 2.8 + i * 2.1) * 0.42,
          0.45 + phase * 1.25,
          0.44 + Math.cos(t * 2.2 + i) * 0.12,
        )
        const s = Math.sin(phase * Math.PI) * 0.04
        _emberDummy.scale.setScalar(s)
        _emberDummy.updateMatrix()
        embersRef.current.setMatrixAt(i, _emberDummy.matrix)
      }
      embersRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group position={[0, 0, -7.22]}>
      <mesh position={[0, 3.42, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[3.22, 2.55, 1.1]} />
        <meshStandardMaterial
          map={stoneTex}
          bumpMap={stoneBump}
          bumpScale={0.08}
          roughness={0.92}
        />
      </mesh>
      <mesh geometry={archGeo} position={[0, 0.14, 0.25]} castShadow receiveShadow>
        <meshStandardMaterial
          map={stoneTex}
          bumpMap={stoneBump}
          bumpScale={0.08}
          color="#8a8494"
          roughness={0.88}
        />
      </mesh>
      <mesh position={[0, 1.05, -0.22]}>
        <boxGeometry args={[2.1, 1.85, 0.22]} />
        <meshStandardMaterial color="#120d18" roughness={0.98} />
      </mesh>
      <mesh position={[0, 0.11, 0.45]} receiveShadow castShadow>
        <boxGeometry args={[3.78, 0.22, 1.08]} />
        <meshStandardMaterial
          map={stoneTex}
          bumpMap={stoneBump}
          bumpScale={0.06}
          color="#6e6975"
          roughness={0.9}
        />
      </mesh>
      <mesh position={[0, 2.26, 0.42]} castShadow receiveShadow>
        <boxGeometry args={[3.74, 0.22, 0.88]} />
        <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.03} roughness={0.58} />
      </mesh>
      <mesh position={[0, 2.39, 0.44]} castShadow>
        <boxGeometry args={[3.88, 0.08, 0.96]} />
        <meshStandardMaterial
          map={woodTex}
          bumpMap={woodBump}
          bumpScale={0.025}
          color="#b8988a"
          roughness={0.52}
        />
      </mesh>
      {[-1.35, 1.35].map((bx) => (
        <mesh
          key={bx}
          geometry={corbelGeo}
          position={[bx, 1.98, 0.56]}
          rotation={[0, -Math.PI / 2, 0]}
          castShadow
        >
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.03}
            roughness={0.64}
          />
        </mesh>
      ))}
      {[-0.55, -0.28, 0, 0.28, 0.55].map((gx) => (
        <mesh key={gx} position={[gx, 0.36, 0.56]}>
          <cylinderGeometry args={[0.016, 0.016, 0.36, 8]} />
          <meshStandardMaterial color="#241e2e" metalness={0.82} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.48, 0.56]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 1.24, 8]} />
        <meshStandardMaterial color="#241e2e" metalness={0.82} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.26, 0.26]}>
        <boxGeometry args={[1.38, 0.14, 0.42]} />
        <meshStandardMaterial
          color="#c2410c"
          emissive="#ea580c"
          emissiveIntensity={1.2}
          roughness={0.7}
        />
      </mesh>
      <mesh position={[-0.24, 0.4, 0.26]} rotation={[0, 0.22, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.12, 1.1, 8]} />
        <meshStandardMaterial color="#27120a" roughness={0.95} />
      </mesh>
      <mesh position={[0.22, 0.44, 0.3]} rotation={[0, -0.32, Math.PI / 2]}>
        <cylinderGeometry args={[0.095, 0.11, 1.0, 8]} />
        <meshStandardMaterial color="#2f160c" roughness={0.95} />
      </mesh>
      <StainedGlassRoseWindow witchingHour={witchingHour} />
      <group ref={flameRef} position={[0, 0.34, 0.28]}>
        <mesh geometry={mainFlameGeo} material={mainFlameMat} position={[0, 0, 0]} />
        <mesh
          geometry={sideFlameGeo}
          material={sideFlameMat}
          position={[-0.26, 0.02, 0.05]}
          rotation={[0, 0.5, 0.18]}
        />
        <mesh
          geometry={sideFlameGeo}
          material={sideFlameMat}
          position={[0.26, 0.02, 0.05]}
          rotation={[0, -0.5, -0.18]}
        />
      </group>
      <instancedMesh ref={embersRef} args={[undefined, undefined, 12]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#5eead4" />
      </instancedMesh>
      <group position={[0, 2.66, 0.5]}>
        <mesh castShadow>
          <boxGeometry args={[0.66, 0.44, 0.28]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.02}
            roughness={0.54}
          />
        </mesh>
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.26, 20]} />
          <meshStandardMaterial map={woodTex} bumpMap={woodBump} bumpScale={0.02} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.1, 0.148]}>
          <circleGeometry args={[0.175, 22]} />
          <meshStandardMaterial map={clockFaceTex} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.1, 0.154]}>
          <torusGeometry args={[0.18, 0.022, 8, 22]} />
          <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>
      {[-1.25, 1.25].map((cx) => (
        <group key={cx} position={[cx, 2.43, 0.5]}>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 0.08, 14]} />
            <meshStandardMaterial color="#92400e" metalness={0.82} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.065, 0.075, 0.34, 12]} />
            <meshStandardMaterial color="#bfb39f" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.45, 0]}>
            <sphereGeometry args={[0.052, 10, 10]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}
      <pointLight
        ref={lightRef}
        color={witchingHour ? '#a855f7' : '#f59e42'}
        intensity={13.5}
        distance={13}
        decay={1.6}
        position={[0, 1.45, 1.45]}
        castShadow={false}
      />
    </group>
  )
}
