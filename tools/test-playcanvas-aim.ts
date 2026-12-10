/** Real native actor/equipment visibility at the player's actual look limits and across view switches. */
import { chromium } from 'playwright'
import type { FrontierSession } from '../src/experiments/out-west/client/frontier-session.ts'
import type { GameViewport } from '../src/experiments/out-west/client/viewport.ts'
import { DEFAULTS } from '../src/experiments/out-west/ffa/client/settings.ts'

const dynamicPath = /\/3d\/(?:native-v2\/)?dynamic\/(?<name>[^/]+)\.glb$/u
const engineImportPattern = 'from ["\'](?<url>[^"\']*playcanvas[^"\']*)'
const origin = process.env.OW_ORIGIN ?? 'http://127.0.0.1:4390'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors: string[] = []
  const props = new Set<string>()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    const match = new URL(request.url()).pathname.match(dynamicPath)
    if (match?.groups?.name) {
      props.add(match.groups.name)
    }
  })
  await page.routeWebSocket(`ws://${new URL(origin).host}/**`, (socket) => socket.close())
  await page.goto(
    `${origin}/experiments/out-west/frontier/?server=loopback&bots=0&view=first&seed=7&spawn=72,66`,
  )
  await page.waitForFunction(
    () => Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined,
    undefined,
    {
      timeout: 90_000,
    },
  )
  await page.addStyleTag({ content: 'astro-dev-toolbar { display:none !important }' })
  await page.evaluate(() =>
    (Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined)?.firstPerson(
      true,
    ),
  )
  await page.waitForFunction(() => {
    const view = (
      Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined
    )?.debug().actors
    return view && 'viewmodel' in view && view.viewmodel.arms === 1 && view.viewmodel.pending === 0
  })
  const sample = (first = true) =>
    page.evaluate(
      async ({ view, pattern }) => {
        const source = await (await fetch('/src/experiments/out-west/client/application.ts')).text()
        const path = source.match(new RegExp(pattern, 'u'))?.groups?.url
        if (!path) {
          throw new Error('Missing native engine URL')
        }
        const pc: typeof import('playcanvas') = await import(/* @vite-ignore */ path)
        const applications = Reflect.get(pc.AppBase, '_applications')
        const app = Reflect.get(applications, '') as InstanceType<typeof pc.AppBase>
        const camera = app.root.findByName('camera')
        const session = Reflect.get(globalThis, '__nativeFrontierSession') as
          | FrontierSession
          | undefined
        const id = session?.selfId
        const models = app.root
          .findByTag(`${view ? 'viewmodel' : 'rider'}:${id}`)
          .filter((node) => node.enabled)
        const model = models[0]
        const mount = model?.findByName('mount.WristR.drawn')
        const muzzle = mount?.findByName('socket.muzzle')
        const upper = model?.findByName('upper-body-pose')
        if (
          !(
            camera instanceof pc.Entity &&
            camera.camera &&
            mount &&
            muzzle &&
            upper instanceof pc.Entity
          )
        ) {
          throw new Error('Missing actual equipped native body, gun or camera')
        }
        const screen = camera.camera.worldToScreen(muzzle.getPosition(), new pc.Vec3())
        return {
          screen: { x: screen.x, y: screen.y, z: screen.z },
          pitch: session?.world.players[session.selfSlot]?.pitch,
          bodies: models.length,
          drawn: mount.enabled,
          rotation: model?.getEulerAngles().x,
          aim: upper.anim?.findAnimationLayer('Aim pitch')?.weight,
          pose: upper.anim?.findAnimationLayer('Aim pitch')?.activeState,
        }
      },
      { view: first, pattern: engineImportPattern },
    )
  const assertVisible = (state: Awaited<ReturnType<typeof sample>>) => {
    const { x, y, z } = state.screen
    if (!(z > 0 && x > 0 && x < 1280 && y > 0 && y < 720 && state.bodies === 1 && state.drawn)) {
      throw new Error(
        `Equipped first-person gun disappeared or duplicated: ${JSON.stringify(state)}`,
      )
    }
  }
  await page.mouse.click(640, 360)
  const samples: (Awaited<ReturnType<typeof sample>> & { name: string })[] = []
  for (const [name, y, sign] of [
    ['neutral', 360, 0],
    ['up', -1640, 1],
    ['down', 2360, -1],
  ] as const) {
    await page.mouse.move(640, y)
    await page.waitForFunction((direction) => {
      const session = Reflect.get(globalThis, '__nativeFrontierSession') as
        | FrontierSession
        | undefined
      const pitch = session?.world.players[session.selfSlot]?.pitch ?? 0
      return direction === 0 || pitch * direction >= 115
    }, sign)
    const state = await sample()
    assertVisible(state)
    samples.push({ name, ...state })
  }
  const switchTick = await page.evaluate(
    (settings) => {
      const frontier = Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined
      const session = Reflect.get(globalThis, '__nativeFrontierSession') as
        | FrontierSession
        | undefined
      frontier?.configure(settings)
      return session?.world.tick ?? 0
    },
    { ...DEFAULTS, view: 'third' as const },
  )
  await page.waitForFunction((tick) => {
    const session = Reflect.get(globalThis, '__nativeFrontierSession') as
      | FrontierSession
      | undefined
    return (session?.world.tick ?? 0) > tick + 1
  }, switchTick)
  const third = await sample(false)
  if (
    Math.abs(third.rotation ?? 1) > 0.01 ||
    (third.aim ?? 0) < 0.98 ||
    third.pose !== 'Aim_Down'
  ) {
    throw new Error(`Third-person native pitch did not restore: ${JSON.stringify(third)}`)
  }
  await page.evaluate(
    (settings) =>
      (Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined)?.configure(
        settings,
      ),
    { ...DEFAULTS, view: 'first' as const },
  )
  await page.waitForFunction((tick) => {
    const session = Reflect.get(globalThis, '__nativeFrontierSession') as
      | FrontierSession
      | undefined
    return (session?.world.tick ?? 0) > tick + 3
  }, switchTick)
  const returned = await sample()
  assertVisible(returned)
  for (const asset of ['held-rifle', 'held-shotgun', 'viewmodel-arm-curves']) {
    if (!props.has(asset)) {
      throw new Error(`Frontier did not load the native ${asset} asset`)
    }
  }
  await page.evaluate(() =>
    (Reflect.get(globalThis, '__playcanvasFrontier') as GameViewport | undefined)?.destroy(),
  )
  if (errors.length > 0) {
    throw new Error(errors.join('\n'))
  }
  console.log(
    JSON.stringify({
      samples,
      third,
      returned,
      props: [...props].sort((a, b) => a.localeCompare(b)),
      errors,
    }),
  )
} finally {
  await browser.close()
}
