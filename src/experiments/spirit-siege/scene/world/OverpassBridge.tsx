import { memo, useMemo } from 'react'
import type { CanvasTexture } from 'three'
import type { BiomePalette } from '../../config/biomes.ts'
import type { OverpassDef } from '../../types.ts'
import { getSharedModelAssets } from '../assets/index.ts'

const PIERS = [
  { id: 'sw', px: -0.86, pz: 1.32, hasLamp: true },
  { id: 'se', px: 0.86, pz: 1.32, hasLamp: false },
  { id: 'nw', px: -0.86, pz: -1.32, hasLamp: false },
  { id: 'ne', px: 0.86, pz: -1.32, hasLamp: true },
] as const

const LAMP_MULLIONS = [
  { id: 'fl', pos: [-0.12, 0.24, -0.12] as [number, number, number] },
  { id: 'fr', pos: [0.12, 0.24, -0.12] as [number, number, number] },
  { id: 'bl', pos: [-0.12, 0.24, 0.12] as [number, number, number] },
  { id: 'br', pos: [0.12, 0.24, 0.12] as [number, number, number] },
] as const

const ARCH_SIDES = [-0.92, 0.92] as const
const VOUSSOIR_ANGLES = [0.28, 0.56, 0.84, 1.14, 2.0, 2.3, 2.58, 2.86] as const
const RAIL_SIDES = [-0.96, 0.96] as const
const RAMP_SIDE_RAILS = [-0.95, 0.95] as const
const PICKET_ZS = [-0.95, -0.64, -0.32, 0, 0.32, 0.64, 0.95] as const
const RAMP_DIRS = [1, -1] as const
const STEP_INDICES = [0, 1, 2, 3, 4, 5, 6, 7] as const

function BridgePiers({ h, palette }: { h: number; palette: BiomePalette }) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <>
      {PIERS.map((pier) => (
        <group key={pier.id} position={[pier.px, 0, pier.pz]}>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.4, 0.56]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color="#94a3b8"
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, h * 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, h, 0.48]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color={palette.curbColor}
              roughness={0.82}
            />
          </mesh>
          <mesh position={[0, h + 0.32, 0]} castShadow>
            <boxGeometry args={[0.48, 0.58, 0.48]} />
            <meshStandardMaterial map={assets.stoneTex} color="#64748b" roughness={0.82} />
          </mesh>
          <mesh position={[0, h + 0.64, 0]}>
            <boxGeometry args={[0.54, 0.08, 0.54]} />
            <meshStandardMaterial map={assets.plasterTrimTex} color="#94a3b8" roughness={0.78} />
          </mesh>
          {pier.hasLamp ? (
            <group position={[0, h + 0.68, 0]}>
              <mesh position={[0, 0.04, 0]}>
                <boxGeometry args={[0.32, 0.08, 0.32]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#232638"
                  metalness={0.78}
                  roughness={0.34}
                />
              </mesh>
              <mesh position={[0, 0.24, 0]}>
                <boxGeometry args={[0.21, 0.32, 0.21]} />
                <meshStandardMaterial
                  color="#fef3c7"
                  emissive="#f59e0b"
                  emissiveIntensity={1.65}
                  roughness={0.3}
                />
              </mesh>
              {LAMP_MULLIONS.map((m) => (
                <mesh key={m.id} position={m.pos}>
                  <boxGeometry args={[0.032, 0.34, 0.032]} />
                  <meshStandardMaterial
                    map={assets.wroughtIronTex}
                    color="#1e2233"
                    metalness={0.8}
                    roughness={0.32}
                  />
                </mesh>
              ))}
              <mesh position={[0, 0.48, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.24, 0.18, 4]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#1e2233"
                  metalness={0.8}
                  roughness={0.32}
                />
              </mesh>
            </group>
          ) : (
            <group position={[0, h + 0.68, 0]}>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.14, 0.18, 0.12, 10]} />
                <meshStandardMaterial map={assets.stoneTex} color="#8a96a8" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.26, 0]} castShadow>
                <sphereGeometry args={[0.17, 12, 10]} />
                <meshStandardMaterial map={assets.stoneTex} color="#9aa6ba" roughness={0.8} />
              </mesh>
            </group>
          )}
        </group>
      ))}
    </>
  )
}

function BridgeDeckAndArches({
  h,
  cobbleTex,
  cobbleBump,
  palette,
}: {
  h: number
  cobbleTex: CanvasTexture
  cobbleBump: CanvasTexture
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  return (
    <>
      {ARCH_SIDES.map((fx) => (
        <group
          key={fx < 0 ? 'arch-l' : 'arch-r'}
          position={[fx, h - 1.38, 0]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <mesh castShadow>
            <torusGeometry args={[1.14, 0.14, 8, 20, Math.PI]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              bumpMap={assets.stoneBump}
              bumpScale={0.05}
              color={palette.curbColor}
              roughness={0.84}
            />
          </mesh>
          {VOUSSOIR_ANGLES.map((ang) => (
            <mesh
              key={`vs-${ang}`}
              position={[Math.cos(ang) * 1.14, Math.sin(ang) * 1.14, 0]}
              rotation={[0, 0, ang - Math.PI / 2]}
              castShadow
            >
              <boxGeometry args={[0.22, 0.24, 0.24]} />
              <meshStandardMaterial map={assets.stoneTex} color="#94a3b8" roughness={0.8} />
            </mesh>
          ))}
          <mesh position={[0, 1.16, 0]} castShadow>
            <boxGeometry args={[0.3, 0.32, 0.28]} />
            <meshStandardMaterial map={assets.stoneTex} color="#cbd5e1" roughness={0.76} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, h - 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 0.18, 2.75]} />
        <meshStandardMaterial
          map={cobbleTex}
          bumpMap={cobbleBump}
          bumpScale={0.07}
          roughness={0.8}
        />
      </mesh>
      <mesh position={[0, h - 0.2, 0]} castShadow>
        <boxGeometry args={[2.18, 0.1, 2.82]} />
        <meshStandardMaterial map={assets.stoneTex} color="#64748b" roughness={0.82} />
      </mesh>
      {RAIL_SIDES.map((rx) => (
        <group key={rx < 0 ? 'bpar-l' : 'bpar-r'} position={[rx, h, 0]}>
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[0.16, 0.22, 2.68]} />
            <meshStandardMaterial
              map={assets.stoneTex}
              color={palette.curbColor}
              roughness={0.84}
            />
          </mesh>
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[0.1, 0.06, 2.7]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262438"
              metalness={0.72}
              roughness={0.38}
            />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[0.06, 0.04, 2.66]} />
            <meshStandardMaterial
              map={assets.wroughtIronTex}
              color="#262438"
              metalness={0.72}
              roughness={0.38}
            />
          </mesh>
          {PICKET_ZS.map((pz) => (
            <mesh key={`vpk-${pz}`} position={[0, 0.38, pz]}>
              <cylinderGeometry args={[0.018, 0.02, 0.36, 6]} />
              <meshStandardMaterial
                map={assets.wroughtIronTex}
                color="#262438"
                metalness={0.74}
                roughness={0.36}
              />
            </mesh>
          ))}
        </group>
      ))}
    </>
  )
}

function BridgeStairRamps({
  h,
  rampRun,
  cobbleTex,
  cobbleBump,
  palette,
}: {
  h: number
  rampRun: number
  cobbleTex: CanvasTexture
  cobbleBump: CanvasTexture
  palette: BiomePalette
}) {
  const assets = useMemo(() => getSharedModelAssets(), [])
  const rampLen = Math.hypot(rampRun, h)
  const rampPitch = Math.atan2(h, rampRun)
  const stepDepth = rampRun / STEP_INDICES.length

  return (
    <>
      {RAMP_DIRS.map((dir) => (
        <group key={dir > 0 ? 'ramp-s' : 'ramp-n'}>
          {STEP_INDICES.map((si) => {
            const topY = h * ((STEP_INDICES.length - si) / (STEP_INDICES.length + 0.4))
            const stepZ = dir * (1.35 + (si + 0.5) * stepDepth)
            const baseY = 0.092
            const riserH = Math.max(0.08, topY - baseY)
            const cheekH = riserH + 0.2
            return (
              <group key={`st-${si}`} position={[0, 0, stepZ]}>
                <mesh position={[0, baseY + riserH * 0.5, 0]} castShadow receiveShadow>
                  <boxGeometry args={[1.72, riserH, stepDepth - 0.004]} />
                  <meshStandardMaterial
                    map={assets.stoneTex}
                    bumpMap={assets.stoneBump}
                    bumpScale={0.05}
                    color={palette.curbColor}
                    roughness={0.86}
                  />
                </mesh>
                <mesh position={[0, topY + 0.028, dir * 0.015]} castShadow receiveShadow>
                  <boxGeometry args={[1.76, 0.056, stepDepth + 0.03]} />
                  <meshStandardMaterial
                    map={cobbleTex}
                    bumpMap={cobbleBump}
                    bumpScale={0.06}
                    roughness={0.82}
                  />
                </mesh>
                {RAMP_SIDE_RAILS.map((rx) => (
                  <group key={rx < 0 ? 'sb-l' : 'sb-r'} position={[rx, 0, 0]}>
                    <mesh position={[0, baseY + cheekH * 0.5, 0]} castShadow>
                      <boxGeometry args={[0.16, cheekH, stepDepth - 0.004]} />
                      <meshStandardMaterial
                        map={assets.stoneTex}
                        color="#7c8799"
                        roughness={0.84}
                      />
                    </mesh>
                    {si % 2 === 0 ? (
                      <mesh position={[0, topY + 0.34, 0]}>
                        <cylinderGeometry args={[0.018, 0.02, 0.36, 6]} />
                        <meshStandardMaterial
                          map={assets.wroughtIronTex}
                          color="#262438"
                          metalness={0.74}
                          roughness={0.36}
                        />
                      </mesh>
                    ) : null}
                  </group>
                ))}
              </group>
            )
          })}
          {RAMP_SIDE_RAILS.map((rx) => (
            <group key={rx < 0 ? 'hr-l' : 'hr-r'}>
              <mesh
                position={[rx, h * 0.5 + 0.52, dir * 2.55]}
                rotation={[dir * rampPitch, 0, 0]}
                castShadow
              >
                <boxGeometry args={[0.08, 0.055, rampLen + 0.06]} />
                <meshStandardMaterial
                  map={assets.wroughtIronTex}
                  color="#262438"
                  metalness={0.74}
                  roughness={0.36}
                />
              </mesh>
              <mesh position={[rx, 0.3, dir * 3.74]} castShadow>
                <boxGeometry args={[0.3, 0.6, 0.3]} />
                <meshStandardMaterial map={assets.stoneTex} color="#8a96a8" roughness={0.82} />
              </mesh>
              <mesh position={[rx, 0.63, dir * 3.74]}>
                <boxGeometry args={[0.34, 0.07, 0.34]} />
                <meshStandardMaterial
                  map={assets.plasterTrimTex}
                  color="#cbd5e1"
                  roughness={0.74}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </>
  )
}

/**
 * True 3D Stone Arch Overpass Viaduct Bridge!
 * Renders an elevated bridge deck with arched masonry tunnel underneath,
 * sloped stone-walled approach ramps, iron balustrades, and bridge lanterns.
 */
function OverpassViaductBridgeImpl({
  ov,
  cobbleTex,
  cobbleBump,
  palette,
}: {
  ov: OverpassDef
  cobbleTex: CanvasTexture
  cobbleBump: CanvasTexture
  palette: BiomePalette
}) {
  const rotY = ov.axis === 'ns' ? 0 : Math.PI / 2
  const h = ov.height

  return (
    <group position={[ov.x, 0, ov.z]} rotation={[0, rotY, 0]}>
      <BridgePiers h={h} palette={palette} />
      <BridgeDeckAndArches h={h} cobbleTex={cobbleTex} cobbleBump={cobbleBump} palette={palette} />
      <BridgeStairRamps
        h={h}
        rampRun={2.4}
        cobbleTex={cobbleTex}
        cobbleBump={cobbleBump}
        palette={palette}
      />
      <pointLight
        position={[0, h + 1.4, 0]}
        color="#ffd28a"
        intensity={12}
        distance={9}
        decay={1.5}
        castShadow={false}
      />
    </group>
  )
}

export const OverpassViaductBridge = memo(OverpassViaductBridgeImpl)
