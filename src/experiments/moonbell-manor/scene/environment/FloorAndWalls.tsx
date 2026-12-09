import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { type BufferGeometry, type CanvasTexture, DoubleSide } from 'three'
import type { MapLayoutDef } from '../../config/maps.ts'

const CORNER_PILLAR_POSITIONS: readonly [number, number][] = [
  [-7.6, -7.2],
  [7.6, -7.2],
  [-7.6, 7.0],
  [7.6, 7.0],
]

function ManorPerimeterWalls({
  wallpaperTex,
  woodTex,
  woodBump,
  windowPaneTex,
  curtainTex,
  curtainGeo,
  newelGeo,
  runnerTex,
}: {
  wallpaperTex: CanvasTexture
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  windowPaneTex: CanvasTexture
  curtainTex: CanvasTexture
  curtainGeo: BufferGeometry
  newelGeo: BufferGeometry
  runnerTex: CanvasTexture
}) {
  return (
    <>
      <RigidBody type="fixed" colliders={false} position={[0, 0, -7.8]}>
        <CuboidCollider args={[8.6, 2.4, 0.45]} position={[0, 2.4, 0]} />
        <mesh position={[0, 2.35, 0]} receiveShadow castShadow>
          <boxGeometry args={[17.2, 4.7, 0.6]} />
          <meshStandardMaterial map={wallpaperTex} roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.72, 0.32]} receiveShadow>
          <boxGeometry args={[16.8, 1.44, 0.12]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.03}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0, 1.46, 0.36]}>
          <boxGeometry args={[16.9, 0.1, 0.18]} />
          <meshStandardMaterial map={woodTex} color="#c2a495" roughness={0.56} />
        </mesh>
        <mesh position={[0, 4.6, 0.36]}>
          <boxGeometry args={[17.1, 0.22, 0.24]} />
          <meshStandardMaterial map={woodTex} roughness={0.66} />
        </mesh>

        {[-4.6, 4.6].map((wx) => (
          <group key={wx} position={[wx, 2.65, 0.34]}>
            <mesh>
              <boxGeometry args={[2.2, 2.15, 0.08]} />
              <meshStandardMaterial
                map={windowPaneTex}
                emissiveMap={windowPaneTex}
                emissive="#6d92cf"
                emissiveIntensity={0.78}
                roughness={0.22}
                metalness={0.14}
              />
            </mesh>
            <mesh position={[0, 0, 0.06]}>
              <boxGeometry args={[0.1, 2.2, 0.08]} />
              <meshStandardMaterial map={woodTex} roughness={0.68} />
            </mesh>
            <mesh position={[0, 0.15, 0.06]}>
              <boxGeometry args={[2.25, 0.1, 0.08]} />
              <meshStandardMaterial map={woodTex} roughness={0.68} />
            </mesh>
            <mesh position={[0, -1.12, 0.12]}>
              <boxGeometry args={[2.45, 0.14, 0.24]} />
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.025}
                roughness={0.58}
              />
            </mesh>
            {[-1.12, 1.12].map((cx) => (
              <mesh key={cx} geometry={curtainGeo} position={[cx, -1.2, 0.14]} castShadow>
                <meshPhysicalMaterial
                  map={curtainTex}
                  roughness={0.82}
                  sheen={0.55}
                  sheenColor="#fda4af"
                />
              </mesh>
            ))}
            <mesh position={[0, 1.14, 0.16]} castShadow>
              <boxGeometry args={[2.62, 0.16, 0.28]} />
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.025}
                roughness={0.56}
              />
            </mesh>
            <mesh position={[0, 1.04, 0.3]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.02, 0.02, 2.52, 8]} />
              <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
            </mesh>
          </group>
        ))}
      </RigidBody>

      <RigidBody type="fixed" colliders={false} position={[-8.2, 0, 0]}>
        <CuboidCollider args={[0.45, 2.4, 8.0]} position={[0, 2.4, 0]} />
        <mesh position={[0, 2.15, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.6, 4.3, 16.0]} />
          <meshStandardMaterial map={wallpaperTex} roughness={0.86} />
        </mesh>
        <mesh position={[0.32, 0.68, 0]}>
          <boxGeometry args={[0.12, 1.36, 15.6]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.03}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0.36, 1.38, 0]}>
          <boxGeometry args={[0.16, 0.1, 15.6]} />
          <meshStandardMaterial map={woodTex} color="#c2a495" roughness={0.56} />
        </mesh>
      </RigidBody>

      <RigidBody type="fixed" colliders={false} position={[8.2, 0, 0]}>
        <CuboidCollider args={[0.45, 2.4, 8.0]} position={[0, 2.4, 0]} />
        <mesh position={[0, 2.15, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.6, 4.3, 16.0]} />
          <meshStandardMaterial map={wallpaperTex} roughness={0.86} />
        </mesh>
        <mesh position={[-0.32, 0.68, 0]}>
          <boxGeometry args={[0.12, 1.36, 15.6]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.03}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[-0.36, 1.38, 0]}>
          <boxGeometry args={[0.16, 0.1, 15.6]} />
          <meshStandardMaterial map={woodTex} color="#c2a495" roughness={0.56} />
        </mesh>
      </RigidBody>

      <RigidBody type="fixed" colliders={false} position={[0, 0, 7.6]}>
        <CuboidCollider args={[8.6, 2.0, 0.45]} position={[0, 1.5, 0]} />
        <mesh position={[-4.75, 0.08, 0]} receiveShadow castShadow>
          <boxGeometry args={[6.6, 0.16, 0.36]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.025}
            roughness={0.66}
          />
        </mesh>
        <mesh position={[4.75, 0.08, 0]} receiveShadow castShadow>
          <boxGeometry args={[6.6, 0.16, 0.36]} />
          <meshStandardMaterial
            map={woodTex}
            bumpMap={woodBump}
            bumpScale={0.025}
            roughness={0.66}
          />
        </mesh>
        <mesh position={[-4.75, 0.72, 0]} castShadow>
          <boxGeometry args={[6.75, 0.09, 0.44]} />
          <meshStandardMaterial map={woodTex} color="#c4a696" roughness={0.52} />
        </mesh>
        <mesh position={[4.75, 0.72, 0]} castShadow>
          <boxGeometry args={[6.75, 0.09, 0.44]} />
          <meshStandardMaterial map={woodTex} color="#c4a696" roughness={0.52} />
        </mesh>
        {[-1.55, 1.55].map((dx) => (
          <group key={dx} position={[dx, 0, 0]}>
            <mesh geometry={newelGeo} castShadow receiveShadow>
              <meshStandardMaterial
                map={woodTex}
                bumpMap={woodBump}
                bumpScale={0.03}
                roughness={0.56}
              />
            </mesh>
            <mesh position={[0, 1.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.2, 0.025, 6, 14]} />
              <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
            </mesh>
            <mesh position={[0, 1.44, 0]}>
              <cylinderGeometry args={[0.13, 0.1, 0.24, 6]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#d97706"
                emissiveIntensity={1.25}
                roughness={0.22}
              />
            </mesh>
            <mesh position={[0, 1.62, 0]}>
              <coneGeometry args={[0.17, 0.14, 6]} />
              <meshStandardMaterial color="#272034" metalness={0.82} roughness={0.34} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.025, -0.38]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.75, 1.25]} />
          <meshStandardMaterial map={runnerTex} roughness={0.9} />
        </mesh>
      </RigidBody>
    </>
  )
}

/** Structural manor floor, carpets, perimeter walls, corner columns, and cobwebs. */
export function ManorStructure({
  layout,
  floorTex,
  floorBump,
  rugTex,
  wallpaperTex,
  woodTex,
  woodBump,
  windowPaneTex,
  curtainTex,
  curtainGeo,
  newelGeo,
  runnerTex,
  mossStoneTex,
  mossStoneBump,
  cobwebTex,
}: {
  layout: MapLayoutDef
  floorTex: CanvasTexture
  floorBump: CanvasTexture
  rugTex: CanvasTexture
  wallpaperTex: CanvasTexture
  woodTex: CanvasTexture
  woodBump: CanvasTexture
  windowPaneTex: CanvasTexture
  curtainTex: CanvasTexture
  curtainGeo: BufferGeometry
  newelGeo: BufferGeometry
  runnerTex: CanvasTexture
  mossStoneTex: CanvasTexture
  mossStoneBump: CanvasTexture
  cobwebTex: CanvasTexture
}) {
  return (
    <group>
      <RigidBody type="fixed" friction={1} colliders={false}>
        <CuboidCollider args={[12, 0.5, 12]} position={[0, -0.5, 0]} />
        <mesh position={[0, -0.25, 0]} receiveShadow>
          <boxGeometry args={[16.8, 0.5, 15.6]} />
          <meshStandardMaterial
            map={floorTex}
            bumpMap={floorBump}
            bumpScale={0.045}
            roughness={0.68}
            metalness={0.05}
          />
        </mesh>
      </RigidBody>

      <mesh position={[0, -0.62, 0]} receiveShadow>
        <boxGeometry args={[52, 0.4, 52]} />
        <meshStandardMaterial color="#100d1c" roughness={0.95} />
      </mesh>

      {layout.floorStyle !== 'checker' && layout.floorStyle !== 'starlight' && (
        <group position={[0, 0.014, layout.shift === 2 ? -0.1 : 1.1]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[10.4, 7.2]} />
            <meshStandardMaterial map={rugTex} roughness={0.94} />
          </mesh>
          {[-5.3, 5.3].map((fx) => (
            <mesh key={fx} position={[fx, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.22, 7.0]} />
              <meshStandardMaterial color="#8f7858" roughness={0.95} />
            </mesh>
          ))}
        </group>
      )}

      {layout.fountain ? (
        <mesh
          position={[layout.fountain.pos[0], 0.018, layout.fountain.pos[2]]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[2.1, 2.32, 36]} />
          <meshStandardMaterial color="#b45309" metalness={0.8} roughness={0.3} />
        </mesh>
      ) : null}

      <ManorPerimeterWalls
        wallpaperTex={wallpaperTex}
        woodTex={woodTex}
        woodBump={woodBump}
        windowPaneTex={windowPaneTex}
        curtainTex={curtainTex}
        curtainGeo={curtainGeo}
        newelGeo={newelGeo}
        runnerTex={runnerTex}
      />

      {CORNER_PILLAR_POSITIONS.map(([px, pz]) => (
        <group key={`corner-${px}-${pz}`} position={[px, 0, pz]}>
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.36, 0.42, 0.48, 8]} />
            <meshStandardMaterial
              map={mossStoneTex}
              bumpMap={mossStoneBump}
              bumpScale={0.04}
              roughness={0.82}
            />
          </mesh>
          <mesh position={[0, 2.38, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.3, 3.85, 8]} />
            <meshStandardMaterial
              map={woodTex}
              bumpMap={woodBump}
              bumpScale={0.03}
              roughness={0.64}
            />
          </mesh>
          <mesh position={[0, 4.28, 0]}>
            <cylinderGeometry args={[0.38, 0.28, 0.24, 8]} />
            <meshStandardMaterial map={woodTex} color="#c2a496" roughness={0.56} />
          </mesh>
          <mesh position={[0, 2.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.29, 0.028, 6, 8]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 3.12, 0]}>
            <cylinderGeometry args={[0.14, 0.18, 0.34, 6]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#d97706"
              emissiveIntensity={1.25}
              roughness={0.26}
            />
          </mesh>
          <mesh position={[0, 3.35, 0]}>
            <coneGeometry args={[0.22, 0.16, 6]} />
            <meshStandardMaterial color="#2c2338" metalness={0.82} roughness={0.34} />
          </mesh>
        </group>
      ))}

      <mesh position={[-6.7, 3.85, -7.35]}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial
          map={cobwebTex}
          transparent
          opacity={0.48}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[6.7, 3.85, -7.35]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial
          map={cobwebTex}
          transparent
          opacity={0.48}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}
