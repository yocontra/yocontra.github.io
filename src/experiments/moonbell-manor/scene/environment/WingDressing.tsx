import { useEffect, useMemo } from 'react'
import { type BufferGeometry, type CanvasTexture, DoubleSide } from 'three'
import { createFernFrondGeometry } from '../geometries/furniture.ts'
import { createSculptedFlameGeometry } from '../geometries/primitives.ts'
import { createManorBannerTexture } from '../textures/windowsAndPortraits.ts'

const BASKET_FERN_INDICES = [0, 1, 2, 3, 4, 5]
const IVY_HEIGHTS = [0.7, 1.4, 2.1, 2.8, 3.45]
const IVY_LEAF_INDICES = [0, 1, 2]
const LADDER_RUNG_YS = [0.4, 0.9, 1.4, 1.9, 2.4, 2.9, 3.3]
const BOOK_STACK_INDICES = [0, 1, 2, 3]
const TRIPOD_LEG_ANGLES = [0, 1, 2].map((li) => (li / 3) * Math.PI * 2)
const CART_CORNERS: readonly [number, number][] = [
  [-0.34, -0.22],
  [0.34, -0.22],
  [-0.34, 0.22],
  [0.34, 0.22],
]

function ConservatoryBaskets({ fernGeo }: { fernGeo: BufferGeometry }) {
  return (
    <group>
      {[-5.6, 5.6].map((x) =>
        [-4.2, 2.4].map((z) => (
          <group key={`${x}-${z}`} position={[x, 3.85, z]}>
            <mesh position={[0, -0.25, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.5, 6]} />
              <meshStandardMaterial color="#2c2438" metalness={0.8} />
            </mesh>
            <mesh position={[0, -0.55, 0]}>
              <cylinderGeometry args={[0.3, 0.16, 0.22, 12]} />
              <meshStandardMaterial color="#b45309" metalness={0.78} roughness={0.32} />
            </mesh>
            {BASKET_FERN_INDICES.map((bi) => (
              <mesh
                key={`bfern-${bi}`}
                geometry={fernGeo}
                position={[0, -0.46, 0]}
                rotation={[0.45, (bi / 6) * Math.PI * 2, 0]}
                scale={[0.85, 0.78, 0.85]}
              >
                <meshStandardMaterial
                  color={bi % 2 === 0 ? '#0f6a5e' : '#145348'}
                  emissive="#0d9488"
                  emissiveIntensity={0.26}
                  roughness={0.74}
                  side={DoubleSide}
                />
              </mesh>
            ))}
          </group>
        )),
      )}
      {[-7.4, 7.4].map((px) =>
        IVY_HEIGHTS.map((py, idx) => (
          <group key={`ivy-${px}-${py}`} position={[px, py, -6.92 + Math.sin(idx * 1.4) * 0.1]}>
            {IVY_LEAF_INDICES.map((bi) => (
              <mesh
                key={`leaf-${bi}`}
                geometry={fernGeo}
                rotation={[0.45, (bi / 3) * Math.PI * 2 + idx * 0.8, 0.2]}
                scale={[0.45, 0.42, 0.45]}
              >
                <meshStandardMaterial
                  color={bi % 2 === 0 ? '#146450' : '#0f4f40'}
                  roughness={0.78}
                  side={DoubleSide}
                />
              </mesh>
            ))}
          </group>
        )),
      )}
    </group>
  )
}

function LibraryLadderAndBooks() {
  return (
    <group>
      <group position={[2.72, 0, -6.78]} rotation={[-0.17, 0, 0]}>
        {[-0.26, 0.26].map((lx) => (
          <mesh key={lx} position={[lx, 1.75, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 3.5, 8]} />
            <meshStandardMaterial color="#4e2b1d" roughness={0.62} />
          </mesh>
        ))}
        {LADDER_RUNG_YS.map((ry) => (
          <mesh key={ry} position={[0, ry, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.02, 0.02, 0.52, 8]} />
            <meshStandardMaterial color="#633826" roughness={0.62} />
          </mesh>
        ))}
      </group>
      {([-3.35, 3.75] as const).map((bx) => {
        const bi = bx < 0 ? 0 : 1
        return (
          <group key={`bstack-${bx}`} position={[bx, 0, -6.85]}>
            {BOOK_STACK_INDICES.map((k) => (
              <mesh
                key={`book-${k}`}
                position={[0, 0.045 + k * 0.085, 0]}
                rotation={[0, k * 0.35 + bi, 0]}
                castShadow
              >
                <boxGeometry args={[0.4 - k * 0.03, 0.08, 0.3 - k * 0.02]} />
                <meshStandardMaterial
                  color={k % 2 === 0 ? '#581c87' : '#7f1d1d'}
                  roughness={0.72}
                />
              </mesh>
            ))}
          </group>
        )
      })}
    </group>
  )
}

function BanquetBanners({ bannerTex }: { bannerTex: CanvasTexture }) {
  return (
    <group>
      {[-2.58, 2.58].map((bx) => (
        <group key={`banner-${bx}`} position={[bx, 2.55, -7.42]}>
          <mesh position={[0, 0.72, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.92, 8]} />
            <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.05, 0.02]}>
            <boxGeometry args={[0.74, 1.32, 0.03]} />
            <meshStandardMaterial
              map={bannerTex}
              emissiveMap={bannerTex}
              emissive="#fbbf24"
              emissiveIntensity={0.14}
              roughness={0.82}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function AtriumTelescopes() {
  return (
    <group>
      {([-4.35, 4.35] as const).map((tx) => (
        <group key={`scope-${tx}`} position={[tx, 0, -6.75]} rotation={[0, tx < 0 ? 0.2 : -0.2, 0]}>
          {TRIPOD_LEG_ANGLES.map((a) => (
            <mesh
              key={`tleg-${a.toFixed(3)}`}
              position={[Math.cos(a) * 0.22, 0.54, Math.sin(a) * 0.22]}
              rotation={[Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24]}
              castShadow
            >
              <cylinderGeometry args={[0.024, 0.032, 1.15, 10]} />
              <meshStandardMaterial color="#3b2218" roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.095, 0.11, 0.12, 14]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
          </mesh>
          <group position={[0, 1.28, -0.05]} rotation={[0.55, 0, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.082, 0.11, 0.98, 18]} />
              <meshStandardMaterial color="#c89643" metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.56, 0]}>
              <cylinderGeometry args={[0.045, 0.068, 0.28, 14]} />
              <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0, -0.52, 0]}>
              <cylinderGeometry args={[0.125, 0.115, 0.16, 18]} />
              <meshStandardMaterial color="#92400e" metalness={0.86} roughness={0.24} />
            </mesh>
            <mesh position={[0, -0.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.11, 16]} />
              <meshPhysicalMaterial
                color="#93c5fd"
                emissive="#3b82f6"
                emissiveIntensity={0.45}
                roughness={0.1}
                clearcoat={1}
              />
            </mesh>
            {[-0.095, 0.095].map((kx) => (
              <mesh key={kx} position={[kx, 0.44, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.028, 0.028, 0.04, 10]} />
                <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.2} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </group>
  )
}

function ParlorTeaCart({
  woodTex,
  flameGeo,
}: {
  woodTex: CanvasTexture
  flameGeo: BufferGeometry
}) {
  return (
    <group position={[5.85, 0, -5.2]} rotation={[0, -0.55, 0]}>
      {[0.24, 0.78].map((ty) => (
        <mesh key={ty} position={[0, ty, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.78, 0.06, 0.52]} />
          <meshStandardMaterial map={woodTex} roughness={0.54} />
        </mesh>
      ))}
      {CART_CORNERS.map(([lx, lz]) => (
        <group key={`leg-${lx}-${lz}`} position={[lx, 0, lz]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.82, 8]} />
            <meshStandardMaterial color="#c89643" metalness={0.85} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.095, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.085, 0.016, 6, 14]} />
            <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.095, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.02, 0.02, 0.03, 8]} />
            <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.2} />
          </mesh>
        </group>
      ))}
      <mesh position={[-0.38, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.46, 8]} />
        <meshStandardMaterial color="#deb04c" metalness={0.88} roughness={0.2} />
      </mesh>
      <group position={[-0.16, 0.81, 0]}>
        <mesh position={[0, 0.11, 0]}>
          <sphereGeometry args={[0.1, 14, 12]} />
          <meshPhysicalMaterial
            color="#2dd4bf"
            emissive="#0d9488"
            emissiveIntensity={0.62}
            roughness={0.14}
            clearcoat={0.9}
          />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.032, 0.05, 0.1, 10]} />
          <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
        </mesh>
      </group>
      {[-0.08, 0.1].map((tz) => (
        <group key={`cup-${tz}`} position={[0.06, 0.82, tz]}>
          <mesh>
            <cylinderGeometry args={[0.065, 0.045, 0.015, 12]} />
            <meshStandardMaterial color="#e6dcc9" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.038, 0]}>
            <cylinderGeometry args={[0.042, 0.028, 0.06, 12]} />
            <meshStandardMaterial color="#f5efe4" roughness={0.35} />
          </mesh>
        </group>
      ))}
      <group position={[0.24, 0.81, 0]}>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.032, 0.055, 0.1, 10]} />
          <meshStandardMaterial color="#c89643" metalness={0.86} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.022, 0.025, 0.1, 10]} />
          <meshStandardMaterial color="#e6dcc9" roughness={0.55} />
        </mesh>
        <mesh geometry={flameGeo} position={[0, 0.19, 0]}>
          <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.55} />
        </mesh>
      </group>
    </group>
  )
}

/** 5. Room-Specific Signature Architectural & Props Dressing tailored to each of the 5 Manor Wings! */
export function WingSignatureDressing({
  shift,
  woodTex,
}: {
  shift: number
  woodTex: CanvasTexture
}) {
  const { flameGeo, bannerTex, fernGeo } = useMemo(
    () => ({
      flameGeo: createSculptedFlameGeometry(0.036, 0.11),
      bannerTex: createManorBannerTexture(),
      fernGeo: createFernFrondGeometry(),
    }),
    [],
  )
  useEffect(
    () => () => {
      flameGeo.dispose()
      bannerTex.dispose()
      fernGeo.dispose()
    },
    [flameGeo, bannerTex, fernGeo],
  )

  if (shift === 2) {
    return <ConservatoryBaskets fernGeo={fernGeo} />
  }
  if (shift === 3) {
    return <LibraryLadderAndBooks />
  }
  if (shift === 4) {
    return <BanquetBanners bannerTex={bannerTex} />
  }
  if (shift === 5) {
    return <AtriumTelescopes />
  }
  return <ParlorTeaCart woodTex={woodTex} flameGeo={flameGeo} />
}
