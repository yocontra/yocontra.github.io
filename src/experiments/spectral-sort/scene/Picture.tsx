import { Bloom, EffectComposer, FXAA, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
export function Picture(_: { light: boolean }) {
  const q = new URLSearchParams(location.search).get('pic') ?? ''
  if (q === 'none') return null
  return (
    <EffectComposer multisampling={q.includes('m') ? 4 : 0} enableNormalPass={false}>
      {q.includes('b') ? <></> : <Bloom luminanceThreshold={1.05} luminanceSmoothing={0.7} intensity={0.55} levels={q.includes('4') ? 4 : 6} mipmapBlur={true} resolutionScale={q.includes('h') ? 0.25 : 0.5} />}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {q.includes('s') ? <></> : q.includes('f') ? <FXAA /> : <SMAA />}
      <Vignette eskil={false} offset={0.28} darkness={0.55} />
    </EffectComposer>
  )
}
