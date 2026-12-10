/**
 * Playwright harness helpers for `test-playcanvas-frontier-audio.ts`: WebAudio speaker tap,
 * scene launch, movement/shot triggers, material scan and output/performance verification.
 */
import { writeFile } from 'node:fs/promises'
import { type Browser, chromium, type Page } from 'playwright'
import { impactMaterial } from '../src/experiments/out-west/client/audio-surfaces.ts'
import type {
  FrontierAudio,
  PlayedSound,
} from '../src/experiments/out-west/client/frontier-audio.ts'
import type { FrontierSession } from '../src/experiments/out-west/client/frontier-session.ts'
import { STEP_SOUND } from '../src/experiments/out-west/client/frontier-sounds.ts'
import type { GameViewport } from '../src/experiments/out-west/client/viewport.ts'
import { buildGrid } from '../src/experiments/out-west/ffa/sim/layout.ts'

export interface Point {
  x: number
  y: number
  z: number
}

export type AudioCheck = (ok: boolean, what: string) => void

/** Tee everything that reaches the speakers into a recorder, before the game makes its context. */
const TAP = `(() => {
  const connect = AudioNode.prototype.connect
  const disconnect = AudioNode.prototype.disconnect
  // mirror every link to the speakers, and every unlinking of it, onto the tap and the meter
  AudioNode.prototype.disconnect = function (...args) {
    const ctx = this.context
    const all = args.length === 0
    if ((all || args[0] instanceof AudioDestinationNode) && ctx.__tap && this.__tapped) {
      this.__tapped = false
      disconnect.call(this, ctx.__tap)
      disconnect.call(this, ctx.__meter)
    }
    return all ? disconnect.call(this) : disconnect.apply(this, args)
  }
  AudioNode.prototype.connect = function (destination, ...rest) {
    const result = connect.call(this, destination, ...rest)
    if (destination instanceof AudioDestinationNode) {
      const ctx = destination.context
      if (!ctx.__tap) {
        ctx.__tap = ctx.createMediaStreamDestination()
        ctx.__meter = ctx.createAnalyser()
        ctx.__meter.fftSize = 2048
        const frame = new Float32Array(2048)
        globalThis.__peak = 0
        setInterval(() => {
          ctx.__meter.getFloatTimeDomainData(frame)
          for (const v of frame) globalThis.__peak = Math.max(globalThis.__peak, Math.abs(v))
        }, 20)
        globalThis.__direct = {}
      }
      globalThis.__tap = ctx.__tap
      const kind = this.constructor.name
      globalThis.__direct[kind] = (globalThis.__direct[kind] ?? 0) + 1
      if (!this.__tapped) {
        this.__tapped = true
        connect.call(this, ctx.__tap)
        connect.call(this, ctx.__meter)
      }
    }
    return result
  }
  globalThis.__startRecording = () => {
    const chunks = []
    const rec = new MediaRecorder(globalThis.__tap.stream, { mimeType: 'audio/webm;codecs=opus' })
    rec.ondataavailable = (e) => chunks.push(e.data)
    rec.start(250)
    globalThis.__stopRecording = () => new Promise((done) => {
      rec.onstop = async () => {
        const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer())
        let s = ''
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
        done(btoa(s))
      }
      rec.stop()
    })
  }
})()`

/** The harness closes every socket (Vite's HMR one too); engine debug asserts are not failures. */
const BENIGN = /vite|ASSERT FAILED/iu

const GRID = buildGrid()

export const STEP_NAMES = new Set<string>(Object.values(STEP_SOUND))

/** Filter audio log entries to footsteps emitted by `source`. */
export const stepsOf = (entries: PlayedSound[], source: string): PlayedSound[] =>
  entries.filter((e) => e.source === source && STEP_NAMES.has(e.name))

/** Launch headless Chrome configured for WebAudio autoplay capture. */
export function launchAudioBrowser(): Promise<Browser> {
  return chromium.launch({
    headless: true,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--autoplay-policy=no-user-gesture-required'],
  })
}

/** Open a Frontier loopback page with speaker tap and per-frame audio cost instrumentation. */
export async function openAudioScene(
  browser: Browser,
  origin: string,
  spawn: string,
  bots: number,
): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors: string[] = []
  page.on('pageerror', (error) =>
    errors.push(`${error.message} ${error.stack?.split('\n')[1]?.trim()}`),
  )
  page.on('console', (m) => {
    if (m.type() === 'error' && !BENIGN.test(m.text())) {
      errors.push(m.text())
    }
  })
  await page.addInitScript({ content: TAP })
  await page.routeWebSocket(`ws://${new URL(origin).host}/**`, (socket) => socket.close())
  await page.goto(
    `${origin}/experiments/out-west/frontier/?server=loopback&bots=${bots}&cluster&seed=7&spawn=${spawn}`,
    { waitUntil: 'domcontentloaded' },
  )
  await page.waitForFunction(
    () => Boolean(Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined),
    undefined,
    {
      timeout: 90_000,
    },
  )
  await page.waitForFunction(() =>
    Boolean((Reflect.get(globalThis, '__frontierAudio') as FrontierAudio | undefined)?.context),
  )
  await page.evaluate(() => {
    const audio = Reflect.get(globalThis, '__frontierAudio') as FrontierAudio
    const update = audio.update.bind(audio)
    const cost = { ms: 0, frames: 0 }
    Reflect.set(globalThis, '__audioCost', cost)
    audio.update = (...args) => {
      const t = performance.now()
      update(...args)
      cost.ms += performance.now() - t
      cost.frames++
    }
    ;(Reflect.get(globalThis, '__startRecording') as () => void)()
  })
  return { page, errors }
}

/** Read played audio log entries at or after `since`. */
export const audioLog = (page: Page, since = 0): Promise<PlayedSound[]> =>
  page.evaluate(
    (t) =>
      ((Reflect.get(globalThis, '__frontierAudio') as FrontierAudio | undefined)?.log ?? []).filter(
        (e) => e.t >= t,
      ),
    since,
  )

/** Read the current Frontier audio clock in seconds. */
export const audioClock = (page: Page): Promise<number> =>
  page.evaluate(
    () => (Reflect.get(globalThis, '__frontierAudio') as FrontierAudio | undefined)?.clock ?? 0,
  )

/** Read the local player's slot, world position, and alive flag. */
export const selfPlayer = (
  page: Page,
): Promise<{ slot: number; x: number; y: number; z: number; alive: boolean }> =>
  page.evaluate(() => {
    const s = Reflect.get(globalThis, '__nativeFrontierSession') as FrontierSession
    const p = s.world.players[s.selfSlot]
    return { slot: s.selfSlot, x: p?.x ?? 0, y: p?.y ?? 0, z: p?.z ?? 0, alive: Boolean(p?.alive) }
  })

/** The movement key with the longest clear run from here (each tried there and back). */
export async function clearWay(
  page: Page,
  keys = ['KeyW', 'KeyS', 'KeyA', 'KeyD'],
): Promise<string> {
  const back: Record<string, string> = { KeyW: 'KeyS', KeyS: 'KeyW', KeyA: 'KeyD', KeyD: 'KeyA' }
  let best = { key: 'KeyW', run: -1 }
  for (const key of keys) {
    const a = await selfPlayer(page)
    await page.keyboard.down(key)
    await page.waitForTimeout(900)
    await page.keyboard.up(key)
    const b = await selfPlayer(page)
    const run = Math.hypot(b.x - a.x, b.z - a.z)
    await page.keyboard.down(back[key] as string)
    await page.waitForTimeout(900)
    await page.keyboard.up(back[key] as string)
    if (run > best.run) {
      best = { key, run }
    }
  }
  return best.key
}

/** An authoritative shot from another rider, arriving through the real event path. */
export async function strike(
  page: Page,
  shot: { from: Point; end: Point; flags: number; shotId: number },
): Promise<void> {
  await page.evaluate(({ from, end, flags, shotId }) => {
    const session = Reflect.get(globalThis, '__nativeFrontierSession') as FrontierSession
    const shooter = session.world.players.find((p) => p && p.id !== session.selfSlot)
    ;(Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined)?.event({
      type: 'shot',
      shotId,
      spawnTick: shooter?.spawnTick ?? 0,
      shooter: shooter?.id ?? 1,
      aim: 0,
      range: 10,
      target: -1,
      flags,
      x: from.x,
      z: from.z,
      y: Math.round(end.y * 10),
      origin: from,
      end,
      pellets: [],
    })
  }, shot)
  await page.waitForTimeout(160)
}

/** The nearest point of each material within `radius` of `at` (a 0.5 m scan of the authored town). */
export function scanMaterials(at: Point, radius: number): Map<string, Point> {
  const found = new Map<string, { d: number; p: Point }>()
  for (let x = at.x - radius; x <= at.x + radius; x += 0.5) {
    for (let z = at.z - radius; z <= at.z + radius; z += 0.5) {
      for (const y of [0.02, 1.2]) {
        const m = impactMaterial({ x, y, z }, GRID)
        const d = Math.hypot(x - at.x, z - at.z)
        if (m && m !== 'glass' && d > 2 && d < (found.get(m)?.d ?? radius)) {
          found.set(m, { d, p: { x, y, z } })
        }
      }
    }
  }
  return new Map([...found].map(([m, v]) => [m, v.p]))
}

export interface FinishSceneOptions {
  page: Page
  scene: string
  errors: string[]
  output: string
  check: AudioCheck
}

/** Save recorded audio and play log for `scene`, check peak/CPU/errors, and tear down the page. */
export async function finishScene({
  page,
  scene,
  errors,
  output,
  check,
}: FinishSceneOptions): Promise<{ plays: number; fps: number; ms: number }> {
  const all = await audioLog(page)
  const fps = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        let frames = 0
        const t0 = performance.now()
        const tick = () => {
          frames++
          if (performance.now() - t0 < 3000) {
            requestAnimationFrame(tick)
          } else {
            done((frames * 1000) / (performance.now() - t0))
          }
        }
        requestAnimationFrame(tick)
      }),
  )
  const cost = await page.evaluate(
    () => Reflect.get(globalThis, '__audioCost') as { ms: number; frames: number } | undefined,
  )
  const out = await page.evaluate(() => ({
    peak: Reflect.get(globalThis, '__peak') as number,
    direct: Reflect.get(globalThis, '__direct') as Record<string, number>,
  }))
  console.log(
    `${scene}: output peak ${(20 * Math.log10(out.peak)).toFixed(1)} dBFS; straight to the speakers: ${JSON.stringify(out.direct)}`,
  )
  check(out.peak <= 1, `${scene}: the output never clips (peak ${out.peak.toFixed(3)})`)
  const audio = await page.evaluate(
    () =>
      (Reflect.get(globalThis, '__stopRecording') as (() => Promise<string>) | undefined)?.() ?? '',
  )
  await writeFile(`${output}/${scene}.webm`, Buffer.from(audio, 'base64'))
  await writeFile(`${output}/${scene}.log.json`, JSON.stringify(all, null, 1))
  const ms = cost ? cost.ms / Math.max(1, cost.frames) : 0
  console.log(
    `${scene}: ${all.length} plays, ${fps.toFixed(0)} fps, audio update ${ms.toFixed(3)} ms/frame`,
  )
  check(ms < 0.5, `${scene}: world audio update stays under 0.5 ms a frame (${ms.toFixed(3)})`)
  check(errors.length === 0, `${scene}: no page errors (${errors.slice(0, 3).join(' | ')})`)
  await page.evaluate(() =>
    (Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined)?.destroy(),
  )
  await page.close()
  return { plays: all.length, fps, ms }
}
