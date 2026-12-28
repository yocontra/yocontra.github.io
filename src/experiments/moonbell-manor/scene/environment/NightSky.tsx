import { useFrame, useThree } from '@react-three/fiber'
import React, { useEffect, useRef, useState } from 'react'
import {
  Color,
  EquirectangularReflectionMapping,
  type Group,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three'
import { MOONBELL_MODEL_BASE, useMoonbellModel } from '../modelLoader.ts'

/** The mist at the far edge of the picture: the lawn ends in it without a line. */
const SKY_HAZE = '#8d5f8d'

/** The moon and the bright stars: a shell around the camera, so they stay sharp and never come nearer. */
function MoonAndStars() {
  const shell = useRef<Group>(null)
  const model = useMoonbellModel('moon-stars.glb', { castShadow: false, receiveShadow: false })
  useFrame(({ camera }) => {
    shell.current?.position.copy(camera.position)
  })
  return (
    <group ref={shell}>
      <primitive object={model} />
    </group>
  )
}

/**
 * What is behind the walls. The title camera sees past them, so it gets the night sky: stars and
 * clouds from Poly Haven (CC0), with the manor's own moon and hills. A closed room keeps its flat tint.
 */
export function NightSky({ open, tint }: { open: boolean; tint: string }) {
  const scene = useThree((three) => three.scene)
  const [sky, setSky] = useState<Texture | null>(null)

  useEffect(() => {
    let live = true
    const loader = new TextureLoader()
    const loaded = loader.load(
      `${MOONBELL_MODEL_BASE}textures/moon-sky-762f168c1f.webp`,
      (texture) => {
        texture.mapping = EquirectangularReflectionMapping
        texture.colorSpace = SRGBColorSpace
        if (live) {
          setSky(texture)
        }
      },
    )
    return () => {
      live = false
      loaded.dispose()
    }
  }, [])

  useEffect(() => {
    scene.background = open && sky ? sky : new Color(tint)
    // The middle of the picture is behind the back wall (-Z). Three.js puts it at +X.
    scene.backgroundRotation.y = Math.PI / 2
  }, [open, scene, sky, tint])

  return (
    <>
      <fog attach="fog" args={[open && sky ? SKY_HAZE : tint, 24, 58]} />
      {open && sky ? (
        <React.Suspense fallback={null}>
          <MoonAndStars />
        </React.Suspense>
      ) : null}
    </>
  )
}
