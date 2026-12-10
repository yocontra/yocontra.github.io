/**
 * Frontier world audio in real Chrome: every sound loads; footsteps follow the gait and the
 * surface underfoot and stay inside their readable range; authoritative strikes pick the struck
 * material; hit markers, near misses, foley and the ambience fire; walls muffle what they hide.
 * The page's actual output is recorded for listening (`OW_EVIDENCE/<scene>.wav`).
 */
import { mkdir } from 'node:fs/promises'
import { stepSurface } from '../src/experiments/out-west/client/audio-surfaces.ts'
import type {
  FrontierAudio,
  PlayedSound,
} from '../src/experiments/out-west/client/frontier-audio.ts'
import type { FrontierSession } from '../src/experiments/out-west/client/frontier-session.ts'
import { RANGES, SOUNDS, STEP_SOUND } from '../src/experiments/out-west/client/frontier-sounds.ts'
import type { GameViewport } from '../src/experiments/out-west/client/viewport.ts'
import { SHOT_HIT, SHOT_WALL } from '../src/experiments/out-west/contract/town.ts'
import {
  audioClock,
  audioLog,
  clearWay,
  finishScene,
  launchAudioBrowser,
  openAudioScene,
  type Point,
  STEP_NAMES,
  scanMaterials,
  selfPlayer,
  stepsOf,
  strike,
} from './frontier-audio-harness.ts'

const origin = process.env.OW_ORIGIN ?? 'http://127.0.0.1:4390'
const output = process.env.OW_EVIDENCE ?? '/tmp/out-west-frontier-audio'
await mkdir(output, { recursive: true })

const failures: string[] = []
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) {
    failures.push(what)
  }
}

const browser = await launchAudioBrowser()

// ---------------------------------------------------------------- the main street, with bots
{
  const { page, errors } = await openAudioScene(browser, origin, '72,66', 7)
  const missing = await page.evaluate(
    (all: string[]) =>
      all.filter(
        (n) =>
          !(Reflect.get(globalThis, '__frontierAudio') as FrontierAudio | undefined)?.assetOf(
            n as never,
          ),
      ),
    Object.keys(SOUNDS),
  )
  check(missing.length === 0, `every Frontier sound loads (missing: ${missing.join(', ')})`)
  await page.waitForTimeout(2500)
  const beds = await page.evaluate(() => {
    const game = Reflect.get(
      (Reflect.get(globalThis, '__frontierAudio') as FrontierAudio | undefined) ?? {},
      'game',
    ) as {
      stage: {
        findByName: (
          n: string,
        ) => { sound?: { slots: Record<string, { isPlaying: boolean }> } } | null
      }
    }
    return ['wind', 'murmur', 'loco'].filter((n) =>
      Object.values(game.stage.findByName(`bed-${n}`)?.sound?.slots ?? {}).some((s) => s.isPlaying),
    )
  })
  check(beds.length === 3, `the wind, saloon murmur and depot loco beds loop (${beds.join(' ')})`)

  const me = await selfPlayer(page)
  const feet = `feet-${me.slot}`
  const t0 = await audioClock(page)
  await page.keyboard.press('Space')
  await page.waitForTimeout(1200)
  const jump = (await audioLog(page, t0)).filter((e) => e.source === feet).map((e) => e.name)
  check(jump.filter((n) => n === 'cloth').length >= 2, `jump and landing foley (${jump.join(' ')})`)

  const t1 = await audioClock(page)
  await page.evaluate(() =>
    (Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined)?.tap(1),
  )
  await page.waitForTimeout(900)
  await page.keyboard.press('KeyR')
  await page.waitForTimeout(900)
  const own = (await audioLog(page, t1)).map((e) => e.name)
  check(
    own.includes('shot') && own.includes('tail'),
    `own revolver: close report and tail (${own.join(' ')})`,
  )
  check(own.includes('reload'), 'reload foley')

  const here = await selfPlayer(page)
  const ear = await page.evaluate(() => {
    const at = (Reflect.get(globalThis, '__frontierAudio') as FrontierAudio | undefined)?.listener
    return { x: at?.x ?? 0, y: at?.y ?? 0, z: at?.z ?? 0 }
  })
  const targets = scanMaterials(here, 40)
  let shotId = 1_000_000
  for (const [material, end] of targets) {
    const t = await audioClock(page)
    const from = { x: end.x + (ear.x - end.x) * 0.3, y: 1.4, z: end.z + (ear.z - end.z) * 0.3 }
    await strike(page, { from, end, flags: SHOT_WALL, shotId: shotId++ })
    const heard = (await audioLog(page, t)).find((e) => e.name === material)
    check(
      Boolean(heard),
      `bullet on ${material} at ${end.x},${end.y},${end.z} plays the ${material} strike`,
    )
    const hidden = await page.evaluate(
      (ray) => {
        const session = Reflect.get(globalThis, '__nativeFrontierSession') as FrontierSession
        return session.cameraTrace?.(ray.ear as never, ray.end as never)
      },
      { ear, end },
    )
    if (heard) {
      console.log(
        `     ${material}: ${heard.distance.toFixed(1)} m, lowpass ${heard.lowpass}, occluded ${heard.occluded}, wall between ${Boolean(hidden)}`,
      )
    }
  }
  const behind = await page.evaluate((from) => {
    const session = Reflect.get(globalThis, '__nativeFrontierSession') as FrontierSession
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2
      const far = { x: from.x + Math.cos(a) * 40, y: from.y, z: from.z + Math.sin(a) * 40 }
      const hit = session.cameraTrace?.(from as never, far as never)
      const d = hit ? Math.hypot(hit.x - from.x, hit.z - from.z) : 99
      if (hit && d > 4 && d < 20) {
        return { x: hit.x + Math.cos(a) * 6, y: from.y, z: hit.z + Math.sin(a) * 6, wall: d }
      }
    }
    return null
  }, ear)
  if (behind) {
    const t = await audioClock(page)
    await strike(page, {
      from: { x: behind.x, y: behind.y + 3, z: behind.z },
      end: behind,
      flags: SHOT_WALL,
      shotId: shotId++,
    })
    const strikes = new Set(['stone', 'metal', 'water', 'soft', 'wood', 'dirt'])
    const muffled = (await audioLog(page, t)).find((e) => strikes.has(e.name))
    check(
      Boolean(muffled?.occluded && muffled.lowpass < 2000),
      `a strike 6 m behind a wall ${behind.wall.toFixed(1)} m away is muffled (${muffled?.name} lowpass ${muffled?.lowpass})`,
    )
  }
  const rider = await page.evaluate(() => {
    const s = Reflect.get(globalThis, '__nativeFrontierSession') as FrontierSession
    const p = s.world.players.find((q) => q && q.id !== s.selfSlot && q.alive)
    return p ? { x: p.x, y: p.y + 1.2, z: p.z } : null
  })
  if (rider) {
    const t = await audioClock(page)
    await strike(page, {
      from: { x: rider.x + 3, y: 1.4, z: rider.z },
      end: rider,
      flags: SHOT_HIT,
      shotId: shotId++,
    })
    check(
      (await audioLog(page, t)).some((e) => e.name === 'body'),
      'bullet on a rider plays the body hit',
    )
  }
  // a bot's own crack may have just taken the throttle window: try a few rounds
  let whiz: string[] = []
  for (let round = 0; round < 4 && !whiz.includes('crack'); round++) {
    const t = await audioClock(page)
    const past = { x: ear.x + 0.6, y: ear.y, z: ear.z + 0.6 }
    await strike(page, {
      from: { x: ear.x - 30, y: ear.y, z: ear.z - 30 },
      end: { x: past.x + 20, y: ear.y, z: past.z + 20 },
      flags: 0,
      shotId: shotId++,
    })
    whiz = (await audioLog(page, t)).map((e) => e.name)
  }
  check(
    whiz.includes('crack') && whiz.includes('flyby'),
    `near miss cracks past the ear (${whiz.join(' ')})`,
  )
  const t3 = await audioClock(page)
  await page.evaluate((slot) => {
    const game = Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined
    game?.event({ type: 'damage', victim: 2, attacker: slot, amount: 40, hp: 60 })
    game?.event({ type: 'kill', victim: 2, killer: slot, flags: 0, bounty: 0 })
  }, here.slot)
  await page.waitForTimeout(200)
  const confirm = (await audioLog(page, t3)).map((e) => e.name)
  check(
    confirm.includes('hitMarker') && confirm.includes('kill'),
    `hit marker and kill confirm (${confirm.join(' ')})`,
  )

  // the bots fight on; the town's life plays on its timers
  await page.waitForTimeout(20_000)
  const late = await audioLog(page)
  const names = new Set(late.map((e) => e.name))
  const others = late.filter(
    (e) => e.source.startsWith('feet-') && e.source !== feet && STEP_NAMES.has(e.name),
  )
  check(others.length > 0, `other riders' footsteps are heard (${others.length})`)
  check(
    others.every((e) => e.distance <= RANGES.step.cull + 0.5),
    `no footsteps beyond ${RANGES.step.cull} m (max ${Math.max(0, ...others.map((e) => e.distance)).toFixed(1)})`,
  )
  const muffled = late.filter((e) => e.occluded)
  console.log(
    `     occluded plays: ${muffled.length} (${[...new Set(muffled.map((e) => e.name))].join(' ')})`,
  )
  const life = ['crow', 'dog', 'horse', 'hawk', 'creak', 'whistle'].filter((n) =>
    names.has(n as PlayedSound['name']),
  )
  check(life.length > 0, `town life plays (${life.join(' ')})`)
  await finishScene({ page, scene: 'street', errors, output, check })
}

// ---------------------------------------------------------------- the creek
{
  const { page, errors } = await openAudioScene(browser, origin, '47,5', 0)
  await page.waitForTimeout(1500)
  const me = await selfPlayer(page)
  const feet = `feet-${me.slot}`
  for (const [gait, held, lo, hi, pace, hold] of [
    ['walk', [], 0.26, 0.6, 4.5, 1.8],
    ['sprint', ['ShiftLeft'], 0.2, 0.45, 6.5, 1.8],
    ['crouch', ['KeyC'], 0.35, 0.8, 2, 2.6],
  ] as const) {
    // sprinting is forward only
    const keys = [await clearWay(page, gait === 'sprint' ? ['KeyW'] : undefined), ...held]
    const t = await audioClock(page)
    const before = await selfPlayer(page)
    for (const k of keys) {
      await page.keyboard.down(k)
    }
    await page.waitForTimeout(hold * 1000)
    for (const k of [...keys].reverse()) {
      await page.keyboard.up(k)
    }
    const after = await selfPlayer(page)
    const moved = Math.hypot(after.x - before.x, after.z - before.z)
    check(moved / hold > pace, `${gait}: at pace (${(moved / hold).toFixed(1)} m/s)`)
    const mine = stepsOf(await audioLog(page, t + 0.5), feet)
    const gaps = mine.slice(1).map((e, i) => e.t - (mine[i] as PlayedSound).t)
    const mean = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length)
    check(mine.length >= 3, `${gait}: own footsteps play (${mine.length})`)
    check(mean >= lo && mean <= hi, `${gait}: cadence ${mean.toFixed(2)} s within ${lo}-${hi}`)
    const wrong = mine.filter((e) => {
      const at = e.at as Point
      return e.name !== STEP_SOUND[stepSurface(at.x, at.y - 0.05, at.z)]
    })
    check(
      wrong.length === 0,
      `${gait}: every step matches the surface underfoot (${mine.map((e) => e.name).join(' ')})`,
    )
    const level = mine.reduce((a, e) => a + e.volume, 0) / Math.max(1, mine.length)
    console.log(`     ${gait} mean step level ${level.toFixed(3)}`)
  }

  let wet = stepsOf(await audioLog(page), feet).some((e) => e.name === 'stepWater')
  for (const key of wet ? [] : ['KeyS', 'KeyW', 'KeyA', 'KeyD']) {
    const t = await audioClock(page)
    await page.keyboard.down(key)
    await page.waitForTimeout(1600)
    await page.keyboard.up(key)
    wet ||= stepsOf(await audioLog(page, t), feet).some((e) => e.name === 'stepWater')
  }
  check(wet, 'wading the creek plays water footsteps')
  const here = await selfPlayer(page)
  const water = scanMaterials(here, 30).get('water')
  if (water) {
    const t = await audioClock(page)
    await strike(page, {
      from: { x: here.x, y: 1.5, z: here.z },
      end: water,
      flags: SHOT_WALL,
      shotId: 2_000_000,
    })
    check(
      (await audioLog(page, t)).some((e) => e.name === 'water'),
      'bullet in the creek plays the water strike',
    )
  } else {
    check(false, 'a creek point within 30 m of the creek spawn')
  }
  await finishScene({ page, scene: 'creek', errors, output, check })
}

await browser.close()
if (failures.length > 0) {
  console.error(`${failures.length} failed`)
  process.exit(1)
}
console.log('Frontier world audio passed')
