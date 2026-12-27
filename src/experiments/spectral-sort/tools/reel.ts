/**
 * Makes a vertical ad (1080x1920, 13.5 s) from real play, with the game's own sound.
 * Start the site with `bun dev`, then run: bun tools/reel.ts <work folder> <target.mp4> [site]
 * Needs Chrome, ffmpeg and ImageMagick. The text stays out of the top 14% and the bottom 35%.
 */
import { mkdirSync, readdirSync } from 'node:fs'
import { $ } from 'bun'
import { chromium, type Page } from 'playwright'

type Moment = 'chain' | 'burst' | 'boss' | 'win'
interface Shot {
  readonly name: string
  readonly level: number
  readonly moment: Moment
  readonly lead: number // frames before the moment
  readonly frames: number
  readonly text: string
}
type Heard = [at: number, name: string, volume: number]

const SHOTS: readonly Shot[] = [
  {
    name: 'a',
    level: 6,
    moment: 'chain',
    lead: 55,
    frames: 100,
    text: 'One shot.<br>Watch the line.',
  },
  {
    name: 'b',
    level: 12,
    moment: 'burst',
    lead: 40,
    frames: 85,
    text: 'Free the power<br>that a ghost carries.',
  },
  {
    name: 'c',
    level: 14,
    moment: 'boss',
    lead: 45,
    frames: 85,
    text: 'The Host leads<br>each room’s last line.',
  },
  { name: 'd', level: 0, moment: 'win', lead: 40, frames: 105, text: 'They rest.' },
]
const [FPS, FADE, CARD] = [30, 0.3, 2.2]
const TITLE =
  '<p style="top:600px;font:900 168px/0.95 Cinzel;color:#f7d68a">SPECTRAL<br>SORT</p>' +
  '<p style="top:960px;font:italic 600 66px/1.2 Crimson;color:#cfe6ff">60 levels. 12 haunted rooms.</p>'
const HIDE = 'astro-dev-toolbar,.sp-hint,.sp-bell,.sp-hud button{display:none!important}'
const AUDIO = `${import.meta.dir}/../assets/audio`

const [work, target, site = 'http://127.0.0.1:4321'] = Bun.argv.slice(2)
if (!(work && target)) {
  throw new Error('usage: bun tools/reel.ts <work folder> <target.mp4> [site]')
}
mkdirSync(work, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'],
})

/** `run` is code for the page. `d` is the director of the game. */
const inGame = <T>(page: Page, run: string): Promise<T> =>
  page.evaluate(`(() => { const d = globalThis.__spectral.director; ${run} })()`)
const step = (page: Page, frames: number) =>
  inGame(page, `for (let i = 0; i < ${frames}; i++) d.frame(1 / 60)`)
const ready = (page: Page) =>
  page.waitForFunction('globalThis.__spectral?.world?.ready', null, { timeout: 60_000 })

const TESTS: Record<Moment, string> = {
  chain: 'd.feedback.words.some((w) => /Chain x[3-9]/.test(w.text))',
  burst: '/Burst/.test(d.feedback.cheer?.text)',
  boss: "d.feedback.cheer?.text === 'Enough!' || d.feedback.cheer?.text === 'The host gives up'",
  win: 'd.sim.state === 1',
}

async function open(page: Page, level: number): Promise<void> {
  await inGame(page, `globalThis.__spectralFrozen = true; d.check(${level}, 0.5)`)
  await step(page, 80)
  await ready(page)
}

async function record({ name, level, moment, lead, frames }: Shot): Promise<Heard[]> {
  const context = await browser.newContext({
    viewport: { width: 432, height: 768 },
    deviceScaleFactor: 2.5,
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await page.goto(`${site}/experiments/spectral-sort/`)
  await page.addStyleTag({ content: HIDE })
  await ready(page)
  await page.locator('.sp-title').waitFor()
  await open(page, level)
  const found = await inGame<number>(
    page,
    `for (let i = 0; i < 20000; i++) {
      d.frame(1 / 60)
      if (${TESTS[moment]}) return i
      if (d.sim.state !== 0) return -1
    }
    return -1`,
  )
  if (found < 0) {
    throw new Error(`level ${level + 1} has no moment "${moment}"`)
  }
  await open(page, level) // the same seed plays the same game
  await step(page, Math.max(0, found - lead * 2))
  await inGame(
    page,
    `const sound = d.feedback.sound, play = sound.play.bind(sound)
    globalThis.__heard = []
    globalThis.__at = 0
    sound.play = (name, volume = 1) => {
      globalThis.__heard.push([globalThis.__at, name, volume])
      play(name, volume)
    }`,
  )
  for (let k = 0; k < frames; k++) {
    await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
    const path = `${work}/${name}-${String(k).padStart(3, '0')}.jpg`
    await page.screenshot({ path, type: 'jpeg', quality: 95, scale: 'device' })
    await inGame(page, 'for (let i = 0; i < 2; i++) { d.frame(1 / 60); globalThis.__at += 1 / 60 }')
  }
  const heard = await page.evaluate<Heard[]>('globalThis.__heard')
  await context.close()
  return heard
}

/** Text with the fonts of the game on a clear picture. */
async function letters(): Promise<(path: string, html: string) => Promise<void>> {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
  const fonts =
    'https://fonts.googleapis.com/css2?family=Cinzel:wght@400..900&family=Crimson+Pro:ital,wght@1,200..900'
  const css =
    'body{margin:0}p{position:absolute;inset-inline:65px;margin:0;text-align:center;color:#ffe2a0;text-shadow:0 4px 18px #000d,0 0 6px #000c}'
  return async (path, html) => {
    const text = html.replaceAll('Crimson', "'Crimson Pro'")
    await page.setContent(`<link rel="stylesheet" href="${fonts}"><style>${css}</style>${text}`)
    await page.evaluate('document.fonts.ready')
    await page.screenshot({ path, omitBackground: true })
  }
}

const heard: Heard[][] = []
for (const shot of SHOTS) {
  heard.push(await record(shot))
}
const draw = await letters()
const inputs: string[] = []
const filters: string[] = []
const sounds: Heard[] = []
let [at, n] = [0, 0]
for (const [i, { name, text }] of SHOTS.entries()) {
  const count = readdirSync(work).filter((f) =>
    new RegExp(`^${name}-\\d+\\.jpg$`, 'u').test(f),
  ).length
  const words = `${work}/${name}.png`
  await draw(words, `<p style="top:1040px;font:800 76px/1.12 Cinzel">${text}</p>`)
  const long = String(count / FPS)
  inputs.push('-framerate', `${FPS}`, '-i', `${work}/${name}-%03d.jpg`)
  inputs.push('-loop', '1', '-framerate', `${FPS}`, '-t', long, '-i', words)
  filters.push(
    `[${n + 1}:v]format=rgba,fade=in:st=0.15:d=0.3:alpha=1[t${i}]`,
    `[${n}:v][t${i}]overlay=0:0:shortest=1,format=yuv420p,fps=${FPS},settb=AVTB[s${i}]`,
    i === 0
      ? '[s0]null[v0]'
      : `[v${i - 1}][s${i}]xfade=transition=fade:duration=${FADE}:offset=${at.toFixed(3)}[v${i}]`,
  )
  for (const [t, sound, volume] of heard[i] ?? []) {
    sounds.push([at + t, sound, volume])
  }
  n += 2
  at += count / FPS - FADE
}
await draw(`${work}/title.png`, TITLE)
await browser.close()
const card = `${work}/card.png`
await $`magick ${work}/d-078.jpg -resize ${'1080x1920!'} -blur 0x16 -modulate 45,90 ${work}/title.png -composite ${card}`.quiet()
const length = at + CARD
inputs.push('-loop', '1', '-framerate', `${FPS}`, '-t', `${CARD}`, '-i', card)
inputs.push('-i', `${AUDIO}/music_a.mp3`)
filters.push(
  `[${n}:v]format=yuv420p,fps=${FPS},settb=AVTB[c]`,
  `[v${SHOTS.length - 1}][c]xfade=transition=fade:duration=${FADE}:offset=${at.toFixed(3)}[v]`,
  `[${n + 1}:a]atrim=0:${length},volume=0.42,afade=out:st=${length - 1.2}:d=1.2[m]`,
)
n += 2
const inside = sounds.filter(([t]) => t < length)
for (const [i, [t, name, volume]] of inside.entries()) {
  inputs.push('-i', `${AUDIO}/${name}.mp3`)
  filters.push(`[${n + i}:a]volume=${volume},adelay=${Math.round(t * 1000)}:all=1[a${i}]`)
}
const all = inside.map((_, i) => `[a${i}]`).join('')
filters.push(
  `[m]${all}amix=inputs=${inside.length + 1}:normalize=0,atrim=0:${length},loudnorm=I=-14:TP=-1.5:LRA=11[a]`,
)
await $`ffmpeg -y -loglevel error ${inputs} -filter_complex ${filters.join(';')} -map [v] -map [a] -t ${length} -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart ${target}`
console.log(`${target}: ${length.toFixed(1)} s, ${inside.length} sounds`)
