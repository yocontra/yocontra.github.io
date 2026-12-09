import { Environment, Lightformer } from '@react-three/drei'
import { Bloom, EffectComposer, SMAA, Vignette } from '@react-three/postprocessing'
import type { BiomePalette } from '../config/biomes.ts'
import { getConfig } from '../config/rules.ts'
import { MoonDirectionalLight } from './TacticalHelpers.tsx'

const COMPOSER_MULTISAMPLING = 0

export function SceneLighting({
  activeBiome,
  shadowMapSize,
}: {
  activeBiome: BiomePalette
  shadowMapSize: [number, number]
}) {
  return (
    <>
      {/* Studio Procedural IBL Environment Map for crisp PBR metallic, water, brass & glass reflections */}
      <Environment resolution={256} frames={1} environmentIntensity={0.72}>
        <Lightformer
          form="rect"
          intensity={2.2}
          color={activeBiome.sunTint}
          scale={[28, 28, 1]}
          position={[6, 18, 6]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.6}
          color={activeBiome.rimTint}
          scale={14}
          position={[-14, 6, -12]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color={activeBiome.moonHalo}
          scale={[40, 8, 1]}
          position={[0, 7, 20]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.35}
          color={activeBiome.fogColor}
          scale={[40, 40, 1]}
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Multi-layered Cinematic Lighting Rig */}
      <ambientLight color={activeBiome.ambientTint} intensity={getConfig('ambientIntensity')} />
      <MoonDirectionalLight
        sunColor={activeBiome.sunTint}
        rimColor={activeBiome.rimTint}
        shadowMapSize={shadowMapSize}
      />
      <hemisphereLight
        color={getConfig('hemiSkyColor')}
        groundColor={getConfig('hemiGroundColor')}
        intensity={getConfig('hemiIntensity')}
      />
    </>
  )
}

export function ScenePostProcessing() {
  return (
    <EffectComposer multisampling={COMPOSER_MULTISAMPLING} enableNormalPass={false}>
      <SMAA />
      <Bloom
        luminanceThreshold={1.15}
        luminanceSmoothing={0.85}
        intensity={0.32}
        levels={5}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.3} darkness={0.4} />
    </EffectComposer>
  )
}
