import { useFrame } from '@react-three/fiber'
import { N8AO } from '@react-three/postprocessing'
import { useCallback, useRef, useState } from 'react'
import { createPaceWatch } from '../platform/paceWatch.ts'

/** The soft shade where walls, props and towers meet the ground. A device that cannot
 * hold its frame rate with it plays the rest of the session without it. */
export function ContactShade() {
  const [on, setOn] = useState(true)
  const slow = useRef(createPaceWatch())
  const setUp = useCallback((pass: { configuration: { transparencyAware: boolean } } | null) => {
    // The glows and smoke do not hide the shade enough to draw the scene again for them.
    if (pass) {
      pass.configuration.transparencyAware = false
    }
  }, [])
  useFrame((_, dt) => {
    if (on && slow.current(dt)) {
      setOn(false)
    }
  })
  return on ? (
    <N8AO
      ref={setUp}
      aoRadius={1.2}
      distanceFalloff={0.5}
      intensity={4}
      quality="performance"
      halfRes
    />
  ) : null
}
