import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { type CanvasTexture, type Group, type InstancedMesh, Object3D } from 'three'
import { createVictorianLampPostGeometry } from '../geometries/architecture.ts'
import { createMapleLeafGeometry, createSculptedFlameGeometry } from '../geometries/primitives.ts'
import { createSoftLightPoolMaterial } from '../shaders.ts'
import { createTavernSignboardTexture } from '../textures/signage.ts'

const _leafDummy = new Object3D()

const LAMP_RIB_ANGLES = [0, 1, 2, 3].map((ri) => (ri / 4) * Math.PI * 2 + Math.PI / 4)
const FENCE_PIKET_XS = Array.from({ length: 19 }, (_, i) => -8.1 + i * 0.9)

/** Exterior Diorama Framing: Textured Mossy Stone Steps, Streetlamps, Back Garden Fence & Autumn Leaves. */
export function ExteriorDioramaFraming({
  mossStoneTex,
  mossStoneBump,
}: {
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
}) {
  const leavesRef = useRef<InstancedMesh>(null)
  const signPivotRef = useRef<Group>(null)
  const { signTex, lampPoolMat, lampPostGeo, flameGeo, leafGeo } = useMemo(
    () => ({
      signTex: createTavernSignboardTexture(),
      lampPoolMat: createSoftLightPoolMaterial('#f59e0b', 0.2),
      lampPostGeo: createVictorianLampPostGeometry(),
      flameGeo: createSculptedFlameGeometry(0.06, 0.17),
      leafGeo: createMapleLeafGeometry(),
    }),
    [],
  )
  useEffect(
    () => () => {
      signTex.dispose()
      lampPoolMat.dispose()
      lampPostGeo.dispose()
      flameGeo.dispose()
      leafGeo.dispose()
    },
    [signTex, lampPoolMat, lampPostGeo, flameGeo, leafGeo],
  )

  const leaves = useMemo(() => {
    const arr: { x: number; z: number; rot: number; scale: number; phase: number }[] = []
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1
      arr.push({
        x: side * (1.8 + ((i * 23) % 62) / 10),
        z: 8.15 + ((i * 19) % 24) / 10,
        rot: i * 1.1,
        scale: 0.11 + (i % 3) * 0.04,
        phase: i * 0.7,
      })
    }
    return arr
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (signPivotRef.current) {
      signPivotRef.current.rotation.x = Math.sin(t * 1.45) * 0.07
    }
    const mesh = leavesRef.current
    if (!mesh) {
      return
    }
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i]
      _leafDummy.position.set(l.x + Math.sin(t * 0.4 + l.phase) * 0.04, -0.386, l.z)
      _leafDummy.rotation.set(-Math.PI / 2, 0, l.rot + Math.sin(t * 0.6 + l.phase) * 0.08)
      _leafDummy.scale.set(l.scale, l.scale * 0.65, 1)
      _leafDummy.updateMatrix()
      mesh.setMatrixAt(i, _leafDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      {[0, 1, 2].map((step) => (
        <mesh
          key={`step-${step}`}
          position={[0, -0.08 - step * 0.14, 8.05 + step * 0.46]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[3.2 + step * 0.36, 0.14, 0.5]} />
          <meshStandardMaterial
            map={mossStoneTex}
            bumpMap={mossStoneBump}
            bumpScale={0.04}
            color={step % 2 === 0 ? '#b8b4c8' : '#9c98ad'}
            roughness={0.86}
          />
        </mesh>
      ))}

      {([-2.85, 2.85] as const).map((lx) => (
        <group key={lx} position={[lx, -0.42, 8.45]}>
          <mesh geometry={lampPostGeo} castShadow>
            <meshStandardMaterial color="#211c2e" metalness={0.8} roughness={0.36} />
          </mesh>
          <mesh position={[0, 2.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.56, 8]} />
            <meshStandardMaterial color="#c89643" metalness={0.84} roughness={0.26} />
          </mesh>
          <mesh position={[0, 2.84, 0]}>
            <cylinderGeometry args={[0.2, 0.14, 0.38, 6]} />
            <meshPhysicalMaterial
              color="#f59e0b"
              emissive="#d97706"
              emissiveIntensity={0.85}
              transparent
              opacity={0.45}
              roughness={0.14}
              clearcoat={0.85}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={flameGeo} position={[0, 2.74, 0]}>
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.85}
              roughness={0.26}
            />
          </mesh>
          {LAMP_RIB_ANGLES.map((a) => (
            <mesh
              key={`rib-${a.toFixed(3)}`}
              position={[Math.cos(a) * 0.175, 2.84, Math.sin(a) * 0.175]}
              rotation={[Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]}
            >
              <cylinderGeometry args={[0.012, 0.012, 0.4, 6]} />
              <meshStandardMaterial color="#211c2e" metalness={0.82} roughness={0.34} />
            </mesh>
          ))}
          <mesh position={[0, 3.12, 0]}>
            <coneGeometry args={[0.26, 0.22, 6]} />
            <meshStandardMaterial color="#211c2e" metalness={0.82} roughness={0.34} />
          </mesh>
          <mesh position={[0, 3.26, 0]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color="#c89643" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={lampPoolMat}>
            <planeGeometry args={[3.0, 3.0]} />
          </mesh>
        </group>
      ))}

      <group position={[0, -0.4, -9.55]}>
        <mesh position={[0, 1.35, 0]}>
          <boxGeometry args={[16.8, 0.07, 0.07]} />
          <meshStandardMaterial color="#1a1726" metalness={0.78} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[16.8, 0.07, 0.07]} />
          <meshStandardMaterial color="#1a1726" metalness={0.78} roughness={0.4} />
        </mesh>
        {FENCE_PIKET_XS.map((fx) => (
          <group key={`piket-${fx.toFixed(2)}`} position={[fx, 0, 0]}>
            <mesh position={[0, 0.85, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 1.7, 6]} />
              <meshStandardMaterial color="#1a1726" metalness={0.78} roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.78, 0]}>
              <coneGeometry args={[0.05, 0.16, 4]} />
              <meshStandardMaterial color="#2a2438" metalness={0.82} roughness={0.35} />
            </mesh>
          </group>
        ))}
      </group>

      <group position={[-5.25, -0.4, 8.78]} rotation={[0, 0.24, 0]}>
        <mesh position={[0, 1.42, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.095, 2.84, 8]} />
          <meshStandardMaterial color="#1f1b2b" metalness={0.82} roughness={0.36} />
        </mesh>
        <mesh position={[0.72, 2.66, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 1.56, 8]} />
          <meshStandardMaterial color="#1f1b2b" metalness={0.82} roughness={0.36} />
        </mesh>
        <group ref={signPivotRef} position={[0.78, 2.62, 0]}>
          {[-0.42, 0.42].map((cx) => (
            <mesh key={cx} position={[cx, -0.14, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.28, 6]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
            </mesh>
          ))}
          <mesh position={[0, -0.62, 0]} castShadow>
            <boxGeometry args={[1.48, 0.78, 0.07]} />
            <meshStandardMaterial color="#2a192b" roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.62, 0.038]}>
            <planeGeometry args={[1.42, 0.72]} />
            <meshStandardMaterial
              map={signTex}
              emissiveMap={signTex}
              emissive="#fbbf24"
              emissiveIntensity={0.42}
              roughness={0.48}
            />
          </mesh>
          <mesh position={[0, -0.62, -0.038]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.42, 0.72]} />
            <meshStandardMaterial
              map={signTex}
              emissiveMap={signTex}
              emissive="#fbbf24"
              emissiveIntensity={0.42}
              roughness={0.48}
            />
          </mesh>
        </group>
      </group>

      <instancedMesh
        ref={leavesRef}
        args={[leafGeo, undefined, leaves.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#9a3412" roughness={0.86} />
      </instancedMesh>
    </group>
  )
}
