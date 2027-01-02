import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type { Group } from 'three'
import { useMoonbellModel } from '../modelLoader.ts'
import { CROWNS, wind } from './wind.ts'

function Crown({ tree }: { tree: number }) {
  const { file, root } = CROWNS[tree]
  const model = useMoonbellModel(file)
  const pivot = useRef<Group>(null)
  const [motion] = useState(() => globalThis.matchMedia('(prefers-reduced-motion: reduce)'))
  useFrame(({ clock }) => {
    if (!motion.matches) {
      pivot.current?.rotation.set(...wind(tree, clock.elapsedTime))
    }
  })
  return (
    <group ref={pivot} position={root}>
      <primitive object={model} position={[-root[0], -root[1], -root[2]]} />
    </group>
  )
}

export function GardenTrees() {
  const trunks = useMoonbellModel('garden-trees.glb')
  return (
    <>
      <primitive object={trunks} />
      {CROWNS.map(({ file }, tree) => (
        <Crown key={file} tree={tree} />
      ))}
    </>
  )
}
