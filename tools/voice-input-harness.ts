/**
 * Fixture bundler, local server and Chromium microphone instrumentation for `test-voice-input.ts`.
 */
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import type { BrowserContext, Page } from 'playwright'
import type * as Probe from './content/voice-lifecycle.ts'

const TRANSPORT = /out-west\/voice\/transport\.ts$/u

/** Assert `condition`, throwing `Error(message)` when falsy. */
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message)
  }
}

/** Bundle the voice probe fixture with the nonbillable meeting stub and serve it locally. */
export async function startVoiceFixtureServer(root: URL) {
  const temporary = await mkdtemp(join(tmpdir(), 'out-west-voice-input-'))
  const entry = join(temporary, 'fixture.ts')
  await writeFile(
    entry,
    `import * as probe from ${JSON.stringify(new URL('tools/content/voice-lifecycle.ts', root).pathname)};
import { outboundVoiceProof } from ${JSON.stringify(new URL('tools/content/voice-rtp-proof.ts', root).pathname)};
${['tokens', 'controls', 'sheets', 'features'].map((name) => `import ${JSON.stringify(new URL(`src/experiments/out-west/ui/${name}.css`, root).pathname)};`).join('\n')}
import ${JSON.stringify(new URL('src/experiments/out-west/ffa/client/shooter.css', root).pathname)};
globalThis.__voiceProbe={...probe,outboundVoiceProof};`,
  )
  const build = await Bun.build({
    entrypoints: [entry],
    target: 'browser',
    outdir: temporary,
    external: ['/experiments/out-west/*'],
    plugins: [
      {
        name: 'nonbillable-voice-producer',
        setup(builder) {
          builder.onLoad({ filter: TRANSPORT }, async ({ path }) => ({
            contents: (await readFile(path, 'utf8')).replaceAll(
              "from './meeting.ts'",
              `from ${JSON.stringify(new URL('tools/content/voice-meeting-fixture.ts', root).pathname)}`,
            ),
            loader: 'ts',
            resolveDir: dirname(path),
          }))
        },
      },
    ],
  })
  if (!build.success) {
    throw new Error(build.logs.join('\n'))
  }
  const resources = new Map(build.outputs.map((artifact) => [basename(artifact.path), artifact]))
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname
      if (path === '/') {
        return new Response(
          [
            '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">',
            '<title>Voice input proof</title><link rel="stylesheet" href="/fixture.css">',
            '<style>body { margin: 0; background: #18110b; color: #efe4cc; padding: 20px; box-sizing: border-box }',
            '.fr-settings{max-width:480px;margin:auto;padding:16px}</style>',
            '<script type="module" src="/fixture.js"></script>',
          ].join('\n'),
          { headers: { 'content-type': 'text/html' } },
        )
      }
      const artifact = resources.get(path.slice(1))
      if (artifact) {
        return new Response(artifact)
      }
      return path.startsWith('/experiments/out-west/')
        ? new Response(Bun.file(new URL(`public${path}`, root)))
        : new Response('Not found', { status: 404 })
    },
  })
  return { temporary, server }
}

/** Create a Playwright context setup helper wired to `serverOrigin` and error/external logs. */
export function createVoicePageSetup(serverUrl: URL, errors: string[], external: string[]) {
  return async function setup(context: BrowserContext) {
    const page = await context.newPage()
    const navigations: string[] = []
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) {
        navigations.push(frame.url())
      }
    })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin !== serverUrl.origin) {
        external.push(route.request().url())
        return route.abort()
      }
      return route.continue()
    })
    await page.addInitScript(() => {
      const media = navigator.mediaDevices
      const nativeCapture = media.getUserMedia.bind(media)
      const nativeEnumerate = media.enumerateDevices.bind(media)
      const state = {
        requests: [] as MediaStreamConstraints[],
        tracks: [] as MediaStreamTrack[],
        held: false as boolean,
        release: [] as (() => void)[],
        missing: '',
        failure: '' as string,
        enumerations: 0,
        identity: crypto.randomUUID(),
      }
      Reflect.set(globalThis, '__captureProof', state)
      media.getUserMedia = async (constraints) => {
        state.requests.push(constraints ?? {})
        if (state.failure) {
          throw new DOMException('No microphone available', state.failure)
        }
        const stream = await nativeCapture(constraints)
        state.tracks.push(...stream.getTracks())
        if (state.held) {
          await new Promise<void>((resolve) => state.release.push(resolve))
        }
        return stream
      }
      media.enumerateDevices = async () => {
        state.enumerations++
        return (await nativeEnumerate()).filter((device) => device.deviceId !== state.missing)
      }
    })
    await page.goto(serverUrl.href)
    await page.waitForFunction(() => Boolean(Reflect.get(globalThis, '__voiceProbe')))
    const cdp = await context.newCDPSession(page)
    const { targetInfo } = await cdp.send('Target.getTargetInfo')
    const browserContextId = targetInfo.browserContextId
    check(browserContextId, 'Missing isolated browser context')
    const permission = (setting: 'denied' | 'granted' | 'prompt') =>
      cdp.send('Browser.setPermission', {
        browserContextId,
        permission: { name: 'microphone' },
        setting,
        origin: serverUrl.origin,
      })
    const command = (method: keyof typeof Probe | 'outboundVoiceProof', ...values: unknown[]) =>
      page.evaluate(
        ({ name, args }) => {
          const probe = Reflect.get(globalThis, '__voiceProbe')
          return Reflect.apply(Reflect.get(probe, name), probe, args)
        },
        { name: method, args: values },
      )
    const snapshot = async () =>
      (await command('voiceSnapshot')) as ReturnType<typeof Probe.voiceSnapshot>
    return { page, navigations, permission, command, snapshot }
  }
}

/** Wait until the voice probe reports `wantedState`, `inputId`, and a live original track. */
export async function selected(
  page: Page,
  inputId: string,
  wantedState: 'live' | 'standby' = 'standby',
): Promise<void> {
  await page.waitForFunction(
    ({ device, state }) => {
      const value = Reflect.get(globalThis, '__voiceProbe').voiceSnapshot()
      return value.state === state && value.inputDevice === device && value.original === 'live'
    },
    { device: inputId, state: wantedState },
    { timeout: 5000 },
  )
}
