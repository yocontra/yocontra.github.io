import { beforeEach, describe, expect, test as it, mock } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import type { Action } from '../src/experiments/spectral-sort/platform/input.ts'

/** A page of its own for the saved game. */
const kept = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  },
})
// Only Vite can fill the tables of files.
mock.module('../src/experiments/spectral-sort/assets/files.ts', () => ({
  SOUNDS: {},
  TEXTURES: {},
}))
/** Stands for the picture: each part of it exists and does nothing. */
const picture: unknown = new Proxy(() => 0, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : picture),
  apply: () => picture,
})
mock.module('../src/experiments/spectral-sort/scene/stage.ts', () => ({
  Stage: class {
    constructor() {
      // biome-ignore lint/correctness/noConstructorReturn: the stand-in takes the place of the class
      return picture as object
    }
  },
}))
const { director } = await import('../src/experiments/spectral-sort/platform/director.ts')
const { act, KEYS, PAD } = await import('../src/experiments/spectral-sort/platform/input.ts')
const { saveStore, openLevel } = await import('../src/experiments/spectral-sort/platform/save.ts')
const { WON, LOST } = await import('../src/experiments/spectral-sort/simulation/sim.ts')
const { KIND_WILD } = await import('../src/experiments/spectral-sort/simulation/line.ts')
const { Camera } = await import('../src/experiments/spectral-sort/scene/camera.ts')
type World = Parameters<typeof director.attach>[0]
const world = { camera: new Camera(), sync: () => undefined, ready: true }
director.attach(world as unknown as World)

const page = { querySelectorAll: () => [] } as unknown as ParentNode
const press = (code: string) => act(page, KEYS[code] as Action)
const screen = () => director.snapshot().screen
/** The number of ghosts that left the lantern. */
const shots = () => director.sim.shots
const run = (seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    director.frame(1 / 60)
  }
}

describe('spectral-sort controls', () => {
  beforeEach(() => {
    director.check(0)
    run(3)
  })

  it('opens a level that the player can control', () => {
    expect(screen()).toBe('play')
    expect(director.aiming).toBe(true)
  })

  it('shoots once for each press', () => {
    press('Space')
    expect(shots()).toBe(1)
    run(1)
    press('Enter')
    expect(shots()).toBe(2)
  })

  it('swaps the two ghosts of the lantern', () => {
    const { sim } = director
    sim.held = 0
    sim.next = 1
    press('KeyX')
    expect([sim.held, sim.next]).toEqual([1, 0])
  })

  it('turns the lantern while a key is down', () => {
    const { sim } = director
    const before = Math.atan2(sim.aimZ, sim.aimX)
    press('ArrowRight')
    run(0.3)
    const after = Math.atan2(sim.aimZ, sim.aimX)
    expect(after).not.toBeCloseTo(before)
    director.turn(0)
    run(0.3)
    expect(Math.atan2(sim.aimZ, sim.aimX)).toBeCloseTo(after)
  })

  it('stops the game on the pause card and goes on after it', () => {
    press('Escape')
    expect(screen()).toBe('pause')
    const { time } = director.sim
    director.shoot()
    run(1)
    expect(director.sim.time).toBe(time)
    expect(shots()).toBe(0)
    press('Escape')
    expect(screen()).toBe('play')
    run(0.5)
    expect(director.sim.time).toBeGreaterThan(time)
  })

  it('shows a hint at the moment when it helps', () => {
    director.check(3) // the rainbow ghost
    run(0.1)
    expect(director.snapshot().hint).toBe('')
    // Another hint that comes first does not take the place of the hint of the level.
    director.sim.charge = 1
    director.sim.arm()
    run(0.1)
    expect(director.snapshot().hint).toContain('ring')
    const [line] = director.sim.lines
    const g = line.make(0, KIND_WILD, 0)
    g.d = 8
    line.insert(0, g)
    run(0.1)
    expect(director.snapshot().hint).toContain('rainbow')
    director.check(0)
    run(0.1)
    expect(director.snapshot().hint).toContain('Three walk free')
  })

  it('stops the game when a phone is turned or folded, but not for a small change', () => {
    const none = { top: 0, right: 0, bottom: 0, left: 0 }
    const old = globalThis.matchMedia
    globalThis.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia
    try {
      director.resize(400, 800, none)
      press('Escape')
      if (screen() === 'pause') {
        press('Escape')
      }
      director.resize(400, 740, none) // a bar of the browser came back
      expect(screen()).toBe('play')
      director.resize(800, 400, none)
      expect(screen()).toBe('pause')
    } finally {
      globalThis.matchMedia = old
      director.resize(1, 1, none)
    }
  })

  it('saves a win with its stars and opens the next level', () => {
    const { sim } = director
    sim.candles = sim.level.candles - 1
    sim.score = 1234
    sim.state = WON
    run(6)
    expect(screen()).toBe('won')
    const save = saveStore.load()
    expect(save.stars[0]).toBe(2)
    expect(save.best[0]).toBe(1234)
    expect(openLevel(save)).toBe(1)
  })

  it('shows a loss and does not give stars for it', () => {
    director.check(3)
    run(1)
    director.sim.state = LOST
    run(6)
    expect(screen()).toBe('lost')
    expect(saveStore.load().stars[3]).toBe(0)
  })

  it('waits in the dark until the room is there', () => {
    const { sim } = director
    const before = sim.time
    world.ready = false
    run(1)
    expect(sim.time).toBe(before)
    world.ready = true
    run(1)
    expect(sim.time).toBeGreaterThan(before)
  })

  it('gives a gamepad every action that a key has in a level', () => {
    const pad = new Set(PAD.map(([, action]) => action))
    for (const action of ['press', 'back', 'swap', 'bell', 'left', 'right'] as const) {
      expect(pad.has(action)).toBe(true)
      expect(Object.values(KEYS)).toContain(action)
    }
  })
})

describe('spectral-sort page', () => {
  const astro = readFileSync('src/pages/experiments/spectral-sort/index.astro', 'utf8')
  const files = 'public/experiments/spectral-sort'

  it('loads the game in the browser and has an installable manifest', () => {
    expect(astro).toContain('client:only="react"')
    const manifest = JSON.parse(readFileSync(`${files}/manifest.webmanifest`, 'utf8'))
    expect(manifest).toMatchObject({ name: 'Spectral Sort', id: '/experiments/spectral-sort/' })
    for (const icon of manifest.icons) {
      expect(existsSync(`${files}/${icon.src.split('/').at(-1)}`)).toBe(true)
    }
  })

  it('has no part of the Rive version', () => {
    expect(astro.toLowerCase()).not.toContain('rive')
    expect(readFileSync('package.json', 'utf8')).not.toContain('@rive-app')
    expect(existsSync(`${files}/spectral-sort.riv`)).toBe(false)
  })
})
