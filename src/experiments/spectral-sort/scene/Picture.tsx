import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

/** What happens to the finished picture: glow around flames, film colors and dark corners. */
export function Picture() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom
        luminanceThreshold={1.05}
        luminanceSmoothing={0.7}
        intensity={0.55}
        levels={6}
        mipmapBlur={true}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
      <Vignette eskil={false} offset={0.28} darkness={0.55} />
    </EffectComposer>
  )
}
