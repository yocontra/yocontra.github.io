import { useMemo } from 'react'
import { getSharedModelAssets } from '../assets/index.ts'

function CoachUndercarriageAndWheels() {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const springs: [number, number, number, number][] = [
    [-0.68, 0.58, -1.2, 0],
    [0.68, 0.58, -1.2, 0],
    [-0.68, 0.48, 1.12, Math.PI],
    [0.68, 0.48, 1.12, Math.PI],
  ]
  const wheels: [number, number, number, number][] = [
    [-0.98, 0.606, -0.96, 0.56],
    [0.98, 0.606, -0.96, 0.56],
    [-0.98, 0.476, 0.98, 0.43],
    [0.98, 0.476, 0.98, 0.43],
  ]

  return (
    <>
      <mesh position={[0, 0.606, -0.96]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.055, 0.055, 1.98, 10]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#262538"
          metalness={0.76}
          roughness={0.36}
        />
      </mesh>
      <mesh position={[0, 0.476, 0.98]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 1.96, 10]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#262538"
          metalness={0.76}
          roughness={0.36}
        />
      </mesh>
      <mesh position={[0, 0.6, 0.02]} castShadow>
        <boxGeometry args={[1.48, 0.14, 2.75]} />
        <meshStandardMaterial
          map={assets.woodTex}
          bumpMap={assets.woodBump}
          bumpScale={0.04}
          color="#543825"
          roughness={0.86}
          metalness={0}
        />
      </mesh>
      {springs.map(([sx, sy, sz, sRot]) => (
        <mesh
          key={`cspr-${sx}-${sz}`}
          geometry={assets.coachSpringGeom}
          position={[sx, sy, sz]}
          rotation={[0, sRot, 0]}
          castShadow
        >
          <meshStandardMaterial
            map={assets.wroughtIronTex}
            color="#262538"
            metalness={0.78}
            roughness={0.34}
          />
        </mesh>
      ))}
      {[-0.52, 0.52].map((sx) => (
        <mesh
          key={`sh-${sx}`}
          position={[sx, 0.44, 2.28]}
          rotation={[Math.PI / 2 + 0.14, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.04, 0.055, 1.9, 10]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.86} metalness={0} />
        </mesh>
      ))}
      <mesh position={[0, 0.54, 1.56]}>
        <boxGeometry args={[1.26, 0.06, 0.08]} />
        <meshStandardMaterial
          map={assets.wroughtIronTex}
          color="#262538"
          metalness={0.74}
          roughness={0.36}
        />
      </mesh>
      {wheels.map(([wx, wy, wz, wr]) => (
        <group key={`cw-${wx}-${wz}`} position={[wx, wy, wz]} rotation={[0, Math.PI / 2, 0]}>
          <mesh castShadow>
            <torusGeometry args={[wr, 0.046, 10, 22]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262538"
              metalness={0.74}
              roughness={0.36}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[wr - 0.04, 0.028, 8, 20]} />
            <meshStandardMaterial map={assets.woodTex} roughness={0.82} />
          </mesh>
          {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((ang) => (
            <mesh key={`cs-${ang}`} rotation={[0, 0, ang]}>
              <boxGeometry args={[wr * 1.88, 0.032, 0.032]} />
              <meshStandardMaterial map={assets.woodTex} roughness={0.84} metalness={0} />
            </mesh>
          ))}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.095, 0.095, 0.16, 12]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
          </mesh>
        </group>
      ))}
    </>
  )
}

function CoachCabinAndHeadlamps() {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const urnFinials: [number, number, number][] = [
    [-0.72, 2.38, 0.72],
    [0.72, 2.38, 0.72],
    [-0.72, 2.38, -1.2],
    [0.72, 2.38, -1.2],
  ]

  return (
    <>
      <mesh
        geometry={assets.carriageCabinGeom}
        position={[0, 1.56, -0.24]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={assets.leatherCoachTex} roughness={0.7} metalness={0.18} />
      </mesh>
      <mesh position={[0, 1.32, -0.24]}>
        <boxGeometry args={[1.64, 0.055, 2.16]} />
        <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
      </mesh>
      {[-0.86, 0.86].map((sx) => (
        <group key={`cstep-${sx}`} position={[sx, 0.68, -0.24]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.05, 0.42]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262538"
              metalness={0.76}
              roughness={0.36}
            />
          </mesh>
          {[-0.16, 0.16].map((hz) => (
            <mesh key={`chs-${hz}`} position={[sx > 0 ? -0.08 : 0.08, 0.12, hz]}>
              <boxGeometry args={[0.03, 0.24, 0.035]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262538"
                metalness={0.76}
                roughness={0.36}
              />
            </mesh>
          ))}
          <mesh position={[sx > 0 ? -0.02 : 0.02, 0.62, 0.22]}>
            <boxGeometry args={[0.04, 0.04, 0.16]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
          </mesh>
        </group>
      ))}
      {[-0.8, 0.8].map((sideX) => (
        <group key={`cgw-${sideX}`} position={[sideX, 1.72, -0.24]}>
          <mesh>
            <boxGeometry args={[0.04, 0.64, 1.24]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.35} />
          </mesh>
          <mesh position={[sideX > 0 ? 0.025 : -0.025, 0, 0]}>
            <boxGeometry args={[0.025, 0.68, 0.07]} />
            <meshStandardMaterial map={assets.wroughtIronTex} color="#262538" roughness={0.62} />
          </mesh>
          {[-0.5, 0.5].map((cz) => (
            <mesh key={`ccurt-${cz}`} position={[sideX > 0 ? 0.015 : -0.015, 0.04, cz]}>
              <boxGeometry args={[0.03, 0.56, 0.18]} />
              <meshStandardMaterial map={assets.velvetTex} color="#7c283d" roughness={0.84} />
            </mesh>
          ))}
        </group>
      ))}
      <group position={[0, 2.38, -0.24]}>
        {[-0.68, 0.68].map((gx) => (
          <group key={`rgl-${gx}`}>
            <mesh position={[gx, 0.14, 0]}>
              <boxGeometry args={[0.035, 0.035, 1.88]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262538"
                metalness={0.78}
                roughness={0.34}
              />
            </mesh>
            {[-0.92, -0.32, 0.32, 0.92].map((pz) => (
              <mesh key={`rgp-${pz}`} position={[gx, 0.06, pz]}>
                <cylinderGeometry args={[0.016, 0.018, 0.16, 6]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#262538"
                  metalness={0.78}
                  roughness={0.34}
                />
              </mesh>
            ))}
          </group>
        ))}
        {[-0.94, 0.94].map((gz) => (
          <mesh key={`rgz-${gz}`} position={[0, 0.14, gz]}>
            <boxGeometry args={[1.38, 0.035, 0.035]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262538"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
        ))}
      </group>
      {urnFinials.map((fp) => (
        <mesh key={`cf-${fp[0]}-${fp[2]}`} geometry={assets.urnGeom} position={fp} scale={0.58}>
          <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
        </mesh>
      ))}
      {[-0.86, 0.86].map((lx) => (
        <group key={`cl-${lx}`} position={[lx, 1.82, 0.96]}>
          <mesh
            position={[lx > 0 ? -0.1 : 0.1, -0.06, -0.06]}
            rotation={[0, 0, lx > 0 ? -0.35 : 0.35]}
          >
            <boxGeometry args={[0.22, 0.035, 0.035]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#1d2030"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0, -0.24, 0]}>
            <coneGeometry args={[0.042, 0.24, 8]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#1a1d2b"
              metalness={0.8}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0, -0.02, 0]} castShadow>
            <boxGeometry args={[0.17, 0.24, 0.17]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#1a1d2b"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          <mesh position={[0, -0.02, 0.088]}>
            <boxGeometry args={[0.12, 0.17, 0.02]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.75}
              roughness={0.22}
            />
          </mesh>
          <mesh position={[lx > 0 ? 0.088 : -0.088, -0.02, 0]}>
            <boxGeometry args={[0.02, 0.17, 0.12]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.5}
              roughness={0.22}
            />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.2, 0.03, 0.2]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.19, 0]}>
            <cylinderGeometry args={[0.055, 0.095, 0.12, 8]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#1a1d2b"
              metalness={0.8}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <coneGeometry args={[0.08, 0.08, 8]} />
            <meshStandardMaterial map={assets.brassTex} metalness={0.84} roughness={0.26} />
          </mesh>
        </group>
      ))}
    </>
  )
}

export function MourningCoachLandmark({ y }: { y: number }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <group position={[14.8, y, 14.2]} rotation={[0, -Math.PI * 0.56, 0]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.55, 24]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.44} depthWrite={false} />
      </mesh>
      <CoachUndercarriageAndWheels />
      <group position={[0, 0.92, 1.18]}>
        <mesh position={[0, 0.14, -0.05]} castShadow>
          <boxGeometry args={[1.38, 0.34, 0.52]} />
          <meshStandardMaterial map={assets.leatherCoachTex} roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.35, -0.05]} castShadow>
          <boxGeometry args={[1.34, 0.12, 0.46]} />
          <meshStandardMaterial map={assets.velvetTex} color="#7c283d" roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.16, 0.32]} rotation={[-0.38, 0, 0]} castShadow>
          <boxGeometry args={[1.34, 0.36, 0.06]} />
          <meshStandardMaterial map={assets.leatherCoachTex} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.5, -0.26]}>
          <boxGeometry args={[1.38, 0.04, 0.04]} />
          <meshStandardMaterial map={assets.brassTex} metalness={0.8} roughness={0.28} />
        </mesh>
        <mesh position={[0.62, 0.65, 0.2]} rotation={[0.18, 0, -0.14]}>
          <cylinderGeometry args={[0.012, 0.022, 1.05, 6]} />
          <meshStandardMaterial map={assets.woodTex} roughness={0.85} />
        </mesh>
      </group>
      <CoachCabinAndHeadlamps />
    </group>
  )
}
