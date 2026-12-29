import { isCoarsePointer } from '../../shared/platform/device.ts'
import {
  campaign,
  DAILY,
  ENDLESS,
  LEVELS,
  lesson,
  lessonMoment,
  levelName,
  type Moment,
  PER_ROOM,
  seeded,
  seededRoom,
  TWISTS,
  WEEKLY,
} from '../config/levels.ts'
import { parade, walk } from '../config/parade.ts'
import { makeRoom, type Room } from '../config/rooms.ts'
import type { LowView } from '../scene/camera.ts'
import { Stage } from '../scene/stage.ts'
import type { World } from '../scene/world.ts'
import { Bot } from '../simulation/bot.ts'
import {
  EV_ARM,
  EV_GAP,
  EV_MATCH,
  EV_POWER,
  EV_READY,
  EV_SWAP,
  EV_WISP,
} from '../simulation/events.ts'
import { KIND_CHAINED, KIND_VEILED, KIND_WILD } from '../simulation/line.ts'
import { type Level, PLAYING, Sim, STEP, WON } from '../simulation/sim.ts'
import { sound } from './audio.ts'
import {
  continuesLeft,
  NO_HELP,
  noteBegin,
  noteEnd,
  noteLeave,
  noteLoss,
  noteOpen,
  noteWin,
  useContinue,
} from './care.ts'
import { Feedback } from './feedback.ts'
import { haptics } from './haptics.ts'
import {
  achievementMask,
  openLevel,
  type Result,
  recordBossWin,
  recordDaily,
  recordEndless,
  recordGapShot,
  recordWeekly,
  recordWin,
  recordWispCatch,
  type SpectralSettings,
  saveStore,
  withAchievements,
} from './save.ts'

type ScreenName =
  | 'title'
  | 'rooms'
  | 'play'
  | 'pause'
  | 'won'
  | 'lost'
  | 'settings'
  | 'achievements'

/** What React shows. A new object comes only when a value changed. */
export interface Snapshot {
  readonly ready: boolean
  readonly screen: ScreenName
  readonly under: ScreenName
  readonly mode: number
  readonly level: number
  readonly page: number
  readonly roomName: string
  readonly title: string
  readonly hint: string
  readonly last: boolean
  readonly candles: number
  readonly candlesFull: number
  readonly score: number
  readonly progress: number
  readonly endless: boolean
  readonly freed: number
  /** Part of the ghosts of this level that the player freed. */
  readonly share: number
  /** Health of the leader that is still on the board. */
  readonly host: number
  readonly hostFull: number
  readonly charge: number
  readonly bell: 'idle' | 'ready' | 'armed'
  readonly slow: number
  readonly reverse: number
  readonly beam: number
  readonly danger: boolean
  readonly stars: number
  readonly record: boolean
  /** The bits of the trophies that this run unlocked. */
  readonly unlocked: number
  readonly bestCombo: number
  readonly aim: number
  readonly finalScore: number
  readonly day: number
  readonly week: number
  /** Continues that this loss can still use today, 0 for no offer. */
  readonly continues: number
  /** Why the next campaign level starts with help, 0 for none. */
  readonly help: number
}

const FADE_OUT = 0.22
const FADE_IN = 0.38
const TURN = 1.5 // radians each second when a key is held
const SHOOT_HINT = lesson(0)
const SWAP_HINT = lesson(1)
const END_WAIT = 2.1 // time from the last ghost to the result
const HINT = 8
const DOOR_HINT = 'Do not let them reach the door. Each doll costs a candle.'
const READY_HINT = 'Blast is ready. Ring the bell, then shoot into a crowd.'
const ARMED_HINT = 'This shot clears every doll in the ring.'
const POWER_HINTS: readonly string[] = [
  '',
  'Slow: the dolls walk slowly for a while.',
  'Turn back: the dolls walk away from the door.',
  'True sight: hidden dolls show their color, and you see farther.',
  'Burst: every doll near it walks free.',
]
const FOLD = 0.12 // a screen that changes its width by more than this part was turned or folded
const DAY = 86_400_000
const SONGS = ['music_a', 'music_b', 'music_c', 'music_d'] as const
// Where the title camera looks.
const WIDE_VIEW: LowView = [-3.1, -0.8, 0.3, 10.5]
const TALL_VIEW: LowView = [-0.3, -0.6, 0.42, 14]
const TAP = 30 // pixels around the lantern that swap

/** The UTC day, as in the native game: the Daily is the same for everyone. */
const today = () => Math.floor(Date.now() / DAY)
const thisWeek = () => Math.floor((today() + 3) / 7)
const seedOf = (mode: number, freed: number) => {
  if (mode === DAILY) {
    return today()
  }
  return mode === WEEKLY ? thisWeek() : freed + today()
}
const bellState = (s: Sim) => {
  if (s.armed) {
    return 'armed'
  }
  return s.ready ? 'ready' : 'idle'
}
const steps = (v: number, n: number) => Math.round(Math.max(0, Math.min(1, v)) * n) / n
const roomOf = (level: number) => Math.floor(level / PER_ROOM)
/** The room of the last level that can be played. */
const openRoom = () => roomOf(openLevel(saveStore.load()))

/** The flow of the game: which screen shows, which level runs and what the player presses. */
class Director {
  sim: Sim
  stage: Stage | null = null
  feedback: Feedback | null = null
  /** 1 is dark. The page shows it as a black cover. */
  fade = 1
  private world: World | null = null
  private screen: ScreenName = 'title'
  private under: ScreenName = 'title'
  private mode = 0
  private level = 0
  private page = 0
  private seed = 1
  private room: Room
  private hint = ''
  private hintLeft = 0
  private wait: Moment | null = null // the hint of the level comes at this moment
  private lesson = '' // the hint of the level
  private fitted = '' // what the camera fits now
  private fittedSim: Sim | null = null
  private hintShots = 0 // shots when the hint came
  private readonly told = new Set<string>() // each of these hints shows once in a visit
  private top = 0 // the bar never goes back
  private stars = 0
  private record = false
  private unlocked = 0
  private trophies = 0 // the trophies at the start of the run
  private since = 0
  private shownScore = 0
  private starShown = 0
  private kept = false
  private counted = 0 // freed dolls of this run that the save has
  private continued = false // each try of a level continues once
  private ended = 0
  private bot: Bot | null = null // plays behind the title and the room map
  private pilot: Bot | null = null // plays the real game in checks
  private fading = -1 // 1 darkens, -1 brightens
  private idle = false // the fade that runs only starts the demo again
  private todo: (() => void) | null = null
  private turning = 0
  private turnTime = 0
  private stickX = 0
  private stickY = 0
  private readonly listeners = new Set<() => void>()
  private shot: Snapshot
  private width = 1
  private height = 1
  private margins = { top: 0, right: 0, bottom: 0, left: 0 }
  private paradeTall = false
  private early: readonly [number, number] | null = null // the aim of a shot that waits

  constructor() {
    this.sim = new Sim(campaign(2, 1))
    this.room = makeRoom(0)
    this.shot = this.look()
  }

  // ---- React

  subscribe = (f: () => void): (() => void) => {
    this.listeners.add(f)
    return () => this.listeners.delete(f)
  }
  snapshot = (): Snapshot => this.shot

  private look(): Snapshot {
    const s = this.sim
    let left = 0
    for (const line of s.lines) {
      left += line.count
    }
    this.top = Math.max(this.top, steps(s.progress - left / Math.max(1, s.total), 100))
    const others = s.escaped + left + Math.round(s.total * (1 - s.progress))
    return {
      ready: this.world !== null,
      screen: this.screen,
      under: this.under,
      mode: this.mode,
      level: this.level,
      page: this.page,
      roomName: this.room.name,
      title: this.title,
      hint: this.hintLeft > 0 && s.state === PLAYING ? this.hint : '',
      last: this.mode !== 0 || this.level === LEVELS - 1,
      candles: s.candles,
      candlesFull: s.level.candles,
      score: Math.round(this.shownScore),
      progress: this.top,
      endless: s.level.endless,
      freed: s.freed,
      share: Math.round((100 * s.freed) / Math.max(1, s.freed + others)),
      host: s.hostHealth,
      hostFull: s.level.boss * s.lines.length,
      charge: s.ready ? 1 : Math.min(0.94, steps(s.charge, 60)),
      bell: bellState(s),
      slow: steps(s.slow / 7, 40),
      reverse: steps(s.reverse / 1.7, 20),
      beam: steps(s.beam / 12, 40),
      danger: (this.world?.danger ?? 0) > 0.05,
      stars: this.stars,
      record: this.record,
      unlocked: this.unlocked,
      bestCombo: s.bestCombo,
      aim: s.shots > 0 ? Math.round((s.hits * 100) / s.shots) : 0,
      finalScore: s.score,
      day: today(),
      week: thisWeek(),
      continues: this.canContinue ? continuesLeft(saveStore.load(), today()) : 0,
      help: saveStore.load().help,
    }
  }

  private tell(): void {
    const next = this.look()
    const old = this.shot
    if ((Object.keys(next) as (keyof Snapshot)[]).some((k) => next[k] !== old[k])) {
      this.shot = next
      for (const f of this.listeners) {
        f()
      }
    }
  }

  // ---- set-up

  attach(world: World): void {
    this.world = world
    this.fittedSim = null
    this.stage = new Stage(world)
    this.feedback = new Feedback(this.stage, sound)
    this.applySettings(saveStore.load().settings)
    saveStore.save(noteOpen(saveStore.load(), today()))
    this.fade = 1
    this.fading = -1
    this.showTitle()
    this.fit()
    this.tell()
  }

  detach(): void {
    this.world = null
    this.stage = null
    this.feedback = null
  }

  resize(
    width: number,
    height: number,
    margins: { top: number; right: number; bottom: number; left: number },
  ): void {
    const change = Math.abs(width - this.width) / Math.max(1, this.width)
    // A turned or folded phone stops the game, because the board is in another place now.
    if (this.width > 1 && change > FOLD && isCoarsePointer()) {
      this.stickX = this.stickY = 0
      this.pause()
    }
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.margins = margins
    this.fit()
  }

  private fit(): void {
    const m = this.margins
    const tall = this.height > this.width
    const u = Math.max(0.85, Math.min(1.5, Math.min(this.width, this.height) / 480))
    const touch = isCoarsePointer()
    const wide = this.height < 480 ? 88 : 150 * u
    // The same sizes as the bell in styles.css, and some room for a thumb.
    const unit = Math.max(14, Math.min(24, Math.min(this.width, this.height) * 0.031))
    const bell = Math.max(64, 3.9 * unit)
    const gap = 6
    const shelf = Math.min(this.height * 0.36, tall ? 215 * u : wide)
    const card = this.screen === 'rooms' ? shelf : 0
    const free = {
      // With a mouse, small ghosts are easy to hit, so more of the room can show.
      top: m.top + (tall ? 75 : 58) * u + (touch ? 0 : this.height * 0.1),
      bottom: Math.max(m.bottom + (tall ? 62 : 14) * u, m.bottom + card),
      side: tall ? 4 : Math.max(m.left, m.right) + (touch ? 6 : 40 * u),
      bellX: Math.max(14, m.right) + bell / 2,
      bellY: Math.max(14, m.bottom) + 1.4 * unit + bell / 2,
      bellR: bell / 2 + gap,
    }
    // The search for the best view takes time, so a card that opens does not repeat it.
    const now = JSON.stringify([this.width, this.height, free, touch])
    if (!this.world || (this.fitted === now && this.fittedSim === this.sim)) {
      return
    }
    this.fitted = now
    this.fittedSim = this.sim
    const paths = this.sim.lines.flatMap((line) => line.track.outline())
    this.world.camera.fit(this.width, this.height, free, paths, touch)
  }

  applySettings(s: SpectralSettings): void {
    haptics.setEnabled(s.haptics)
    sound.music = s.music / 10
    sound.effects = s.sound / 10
    const systemCalm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (this.feedback) {
      this.feedback.calm = s.calm || systemCalm
    }
  }

  // ---- flow

  /** Darkens the screen, runs the action and shows the result. */
  go(action: () => void): void {
    // An action of the player replaces a restart of the demo.
    if (this.fading === 1 && !this.idle) {
      return
    }
    this.idle = false
    this.todo = action
    this.fading = 1
  }

  private show(s: ScreenName): void {
    this.screen = s
    this.turning = 0
    this.since = 0
    this.fit()
    this.tell()
  }

  private load(level: Level, room: number, demo: boolean, hero: LowView | null = null): void {
    this.sim = new Sim(level)
    this.sim.sees = (x, z) => this.world?.camera.seesAll(x, 0.6, z) ?? true
    this.early = null
    this.top = 0
    this.wait = null
    if (this.world) {
      this.world.camera.hero = hero
    }
    this.room = makeRoom(room)
    this.feedback?.clear()
    this.stage?.build(this.room, level)
    const t = level.tracks[0]
    if (t) {
      t.at(t.length * 0.25)
      this.sim.aim(t.x, t.z)
    }
    this.pilot = null
    this.bot = demo ? new Bot(this.sim, 1, 0.015, 9) : null
    if (this.bot) {
      this.bot.rays = 3
    }
    this.ended = 0
    this.kept = false
    this.counted = 0
    this.continued = false
    this.shownScore = 0
    this.fit()
  }

  /** Starts a run. 0 is the campaign level, the others are seeded. */
  private begin(mode: number): void {
    this.mode = mode
    const save = saveStore.load()
    this.trophies = achievementMask(save)
    this.unlocked = 0
    const d = save.settings.difficulty
    if (mode === 0) {
      const level = campaign(this.level, d)
      // The candle also counts as one of the level, so the stars stay fair.
      level.candles += save.help === NO_HELP ? 0 : 1
      this.load(level, roomOf(this.level), false)
      if (save.help !== NO_HELP) {
        this.sim.charge = 1
      }
      saveStore.save(noteBegin({ ...save, help: NO_HELP }))
      this.lesson = lesson(this.level)
      this.wait = this.lesson ? lessonMoment(this.level) : null
    } else {
      this.seed = seedOf(mode, save.freed)
      // Everyone gets the same speed in the daily and the weekly run.
      this.load(
        seeded(mode, this.seed, mode === ENDLESS ? d : 1),
        seededRoom(mode, this.seed),
        false,
      )
      this.lesson = mode === WEEKLY ? (TWISTS[this.seed % 4] ?? '') : ''
      this.wait = this.lesson ? 'start' : null
    }
    this.hint = ''
    this.hintLeft = 0
    this.hintShots = 0
    const song = SONGS[(mode === 0 ? roomOf(this.level) : this.seed) % SONGS.length] ?? SONGS[0]
    sound.track(this.sim.level.boss > 0 ? 'music_boss' : song)
    sound.play('start', 0.8)
    if (this.world) {
      this.world.camera.intro = this.feedback?.calm ? 0 : 1
    }
    this.show('play')
  }

  /** The title scene. It depends on the shape of the screen. */
  private parade(): void {
    const tall = this.height > this.width
    this.paradeTall = tall
    this.load(parade(tall), openRoom(), false, tall ? TALL_VIEW : WIDE_VIEW)
    this.hintLeft = 0
    sound.track('music_menu')
  }

  private demo(room: number): void {
    this.load(campaign(room * PER_ROOM + 2, 1), room, true)
    this.hintLeft = 0
    sound.track('music_menu')
  }

  private showTitle(): void {
    this.parade()
    this.show('title')
  }

  private showMap(page: number): void {
    this.page = page
    this.demo(page)
    this.show('rooms')
    // The rooms beside this one load early, so the dark moment between rooms stays short.
    for (const next of [page - 1, page + 1]) {
      if (next >= 0 && next < LEVELS / PER_ROOM) {
        this.world?.prepare(makeRoom(next))
      }
    }
  }

  private get title(): string {
    if (this.mode === DAILY) {
      return 'Daily Procession'
    }
    if (this.mode === WEEKLY) {
      return 'Weekly Procession'
    }
    return this.mode === ENDLESS ? 'Endless Night' : levelName(this.level)
  }

  // What the buttons do.
  openTitle = (): void => this.go(() => this.showTitle())
  openMap = (page?: number): void => this.go(() => this.showMap(page ?? openRoom()))
  turnPage = (by: number): void => {
    const to = this.page + by
    if (to < 0 || to >= LEVELS / PER_ROOM) {
      return
    }
    sound.play('swap', 0.7)
    this.go(() => this.showMap(to))
  }
  start = (level: number): void =>
    this.go(() => {
      this.level = level
      this.begin(0)
    })
  startRun = (mode: number): void => this.go(() => this.begin(mode))
  again = (): void => this.go(() => this.begin(this.mode))
  /** The web game has no ads, so it continues at once, as with Pro in the app. */
  continueRun = (): void => {
    if (!this.canContinue || continuesLeft(saveStore.load(), today()) === 0 || !this.sim.revive()) {
      return
    }
    saveStore.save(noteBegin(useContinue(saveStore.load(), today())))
    this.continued = true
    this.kept = false
    this.ended = 0
    this.top = 0
    sound.play('reverse')
    this.show('play')
  }
  private get canContinue(): boolean {
    return this.screen === 'lost' && this.mode === 0 && !this.continued
  }
  leave = (): void => {
    if (this.screen === 'pause' && this.sim.state === PLAYING) {
      saveStore.save(noteLeave(saveStore.load(), today()))
    }
    this.go(() => (this.mode === 0 ? this.showMap(roomOf(this.level)) : this.showTitle()))
  }
  resume = (): void => this.show('play')
  pause = (): void => {
    if (this.screen === 'play' && this.sim.state === PLAYING) {
      this.show('pause')
    }
  }
  openSettings = (): void => {
    this.under = this.screen
    this.show('settings')
  }
  closeSettings = (): void => this.show(this.under)
  openAchievements = (): void => {
    this.under = this.screen
    this.show('achievements')
  }
  closeAchievements = (): void => this.show(this.under)

  back = (): void => {
    sound.play('back', 0.8)
    if (this.screen === 'play') {
      this.pause()
    } else if (this.screen === 'pause') {
      this.resume()
    } else if (this.screen === 'settings') {
      this.closeSettings()
    } else if (this.screen === 'achievements') {
      this.closeAchievements()
    } else if (this.screen !== 'title') {
      this.openTitle()
    }
  }

  /** Stores the result at once. The card for it comes a moment later. */
  private keep(): void {
    this.kept = true
    const s = this.sim
    const won = s.state === WON
    this.stars = won ? Math.max(1, 3 - (s.level.candles - s.candles)) : 0
    this.starShown = 0
    let result: Result = { save: saveStore.load(), record: false }
    if (this.mode === 0) {
      result = won ? recordWin(result.save, this.level, this.stars, s.score) : result
    } else if (this.mode === DAILY) {
      result = recordDaily(result.save, this.seed, s.score, won)
    } else if (this.mode === WEEKLY) {
      result = recordWeekly(result.save, this.seed, s.score)
    } else {
      result = recordEndless(result.save, s.score)
    }
    this.record = result.record
    const next = {
      ...result.save,
      freed: result.save.freed + s.freed - this.counted,
      combo: Math.max(result.save.combo, s.bestCombo),
    }
    this.counted = s.freed
    let kept = noteEnd(withAchievements(won && s.level.boss > 0 ? recordBossWin(next) : next))
    if (this.mode === 0 && won) {
      kept = noteWin(kept)
    } else if (this.mode === 0 && !this.continued) {
      kept = noteLoss(kept, this.level, today())
    }
    this.unlocked = kept.unlockedAchievements & ~this.trophies
    saveStore.save(kept)
  }

  // ---- each frame

  frame(real: number): void {
    const { stage, feedback, world } = this
    if (!(stage && feedback && world)) {
      return
    }
    const dt = Math.min(0.1, Math.max(0, real))
    this.since += dt
    this.steer(dt)
    sound.tick(dt)
    feedback.tick(dt)
    // The screen is dark until the room is there, so nothing walks before that.
    const stopped =
      !world.ready ||
      this.screen === 'pause' ||
      ((this.screen === 'settings' || this.screen === 'achievements') && this.under === 'pause')
    const pace = stopped ? 0 : dt * feedback.speed
    if (!stopped) {
      this.play(pace, dt)
    }
    stage.show(this.sim, pace, this.screen === 'play' && !this.bot)
    world.sync()
    this.moveFade(dt)
    this.tell()
  }

  private steer(dt: number): void {
    const c = this.world?.camera
    if (this.screen !== 'play' || !c) {
      return
    }
    if (this.stickX ** 2 + this.stickY ** 2 > 0.2) {
      // The stick points where to aim, as the player sees it.
      const l = this.sim.level
      this.sim.aim(
        l.lanternX + this.stickX * c.rx + this.stickY * Math.sin(c.yaw),
        l.lanternZ + this.stickX * c.rz + this.stickY * Math.cos(c.yaw),
      )
    }
    if (this.turning !== 0) {
      this.turnTime += dt
      this.sim.turn(this.turning * dt * TURN * Math.min(1.5, 0.25 + this.turnTime * 1.8))
    }
  }

  private play(dt: number, real: number): void {
    const s = this.sim
    if (this.world?.camera.hero) {
      if (this.paradeTall !== this.height > this.width) {
        this.parade()
      }
      walk(this.sim, dt)
      return
    }
    if (this.bot) {
      this.playDemo(this.bot, dt)
      return
    }
    this.pilot?.act(dt)
    s.advance(dt)
    this.shootEarly()
    this.teach()
    this.feedback?.read(s)
    this.feedback?.danger(s, real)
    this.hintLeft = Math.max(0, this.hintLeft - real)
    this.shownScore += (s.score - this.shownScore) * Math.min(1, real * 9)
    if (Math.abs(s.score - this.shownScore) < 0.5) {
      this.shownScore = s.score
    }
    if (s.state !== PLAYING && this.screen === 'play') {
      if (!this.kept) {
        this.keep()
      }
      this.ended += real
      if (this.ended > END_WAIT) {
        this.show(s.state === WON ? 'won' : 'lost')
      }
    }
    if (
      this.screen === 'won' &&
      this.starShown < this.stars &&
      this.since > 0.45 + this.starShown * 0.38
    ) {
      this.starShown++
      sound.play(`star_${this.starShown}`)
      haptics.buzz('star')
    }
  }

  private tellOnce(text: string): void {
    if (!this.told.has(text)) {
      this.told.add(text)
      this.point(text)
    }
  }

  private point(text: string): void {
    this.hint = text
    this.hintLeft = HINT
    this.hintShots = this.sim.shots
  }

  /** True when the board shows what the hint of the level is about. */
  private due(moment: Moment): boolean {
    if (moment === 'start') {
      return true
    }
    const kind = {
      power: -1,
      wild: KIND_WILD,
      veiled: KIND_VEILED,
      chained: KIND_CHAINED,
    }[moment]
    return this.sim.lines.some(({ ghosts, track }) =>
      ghosts.some((g) => {
        if (g.d < 1 || (moment === 'power' ? g.power === 0 : g.kind !== kind)) {
          return false
        }
        track.at(g.d)
        return !track.hidden
      }),
    )
  }

  /** Shows each hint at the moment when the player can use it. */
  private teach(): void {
    const { events } = this.sim
    if (this.wait && this.due(this.wait)) {
      this.wait = null
      this.point(this.lesson)
    }
    let gaps = 0
    let wisps = 0
    for (let i = 0; i < events.count; i++) {
      const e = events.get(i)
      if (e.kind === EV_MATCH && this.mode === 0 && this.level === 0) {
        this.tellOnce(DOOR_HINT)
      } else if (e.kind === EV_READY) {
        this.tellOnce(READY_HINT)
      } else if (e.kind === EV_ARM && e.a === 1) {
        this.tellOnce(ARMED_HINT)
      } else if (e.kind === EV_POWER) {
        this.tellOnce(POWER_HINTS[e.a] ?? '')
      } else if (e.kind === EV_SWAP && this.hint === SWAP_HINT) {
        this.hintLeft = Math.min(this.hintLeft, 0.6)
      } else if (e.kind === EV_GAP) {
        gaps++
      } else if (e.kind === EV_WISP && e.a === 2) {
        wisps++
      }
    }
    if (gaps > 0 || wisps > 0) {
      saveStore.update((prev) => {
        let next = prev
        if (gaps > 0) {
          next = recordGapShot(next, gaps)
        }
        if (wisps > 0) {
          next = recordWispCatch(next, wisps)
        }
        return next
      })
    }
  }

  private playDemo(bot: Bot, dt: number): void {
    const n = Math.min(12, Math.round(dt / STEP))
    for (let i = 0; i < n; i++) {
      bot.step(STEP)
    }
    this.sim.events.clear()
    // The demo starts over before it ends.
    if (this.sim.state !== PLAYING && this.fading !== 1) {
      this.go(() => this.demo(this.screen === 'rooms' ? this.page : openRoom()))
      this.idle = true
    }
  }

  private moveFade(dt: number): void {
    if (this.fading === 1) {
      this.fade = Math.min(1, this.fade + dt / FADE_OUT)
      if (this.fade >= 1) {
        const { todo } = this
        this.todo = null
        this.fading = -1
        todo?.()
      }
    } else if (this.world?.ready) {
      this.fade = Math.max(0, this.fade - dt / FADE_IN)
    }
  }

  // ---- input

  get aiming(): boolean {
    return this.screen === 'play' && !this.bot && this.sim.state === PLAYING && this.fading !== 1
  }

  get playing(): boolean {
    return this.screen === 'play'
  }

  aimAt(x: number, y: number): void {
    const c = this.world?.camera
    if (c && this.aiming) {
      c.pick(x, y, 0.4)
      this.sim.aim(c.px, c.pz)
    }
  }

  /** Two fingers or the wheel zoom and move the view during play. */
  pinch(x: number, y: number, factor: number, dx = 0, dy = 0): void {
    if (this.playing && this.aiming) {
      this.world?.camera.pinch(x, y, factor, dx, dy)
    }
  }

  /** True on the lantern or on the ghost that waits beside it. */
  onLantern(x: number, y: number): boolean {
    const c = this.world?.camera
    if (!(c && this.stage && this.aiming)) {
      return false
    }
    const l = this.sim.level
    c.project(l.lanternX, 0.4, l.lanternZ)
    const [ax, ay] = [c.sx, c.sy]
    c.project(this.stage.nextX, 0.4, this.stage.nextZ)
    const dx = c.sx - ax
    const dy = c.sy - ay
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(x - ax - dx * k, y - ay - dy * k) < TAP
  }

  shoot(): void {
    if (!this.aiming) {
      return
    }
    // A shot that comes too early waits for its turn.
    const { sim } = this
    this.early = sim.cooling ? [sim.aimX, sim.aimZ] : null
    if (!this.early) {
      this.fire()
    }
  }

  private shootEarly(): void {
    const { early, sim } = this
    if (early && !sim.cooling) {
      this.early = null
      const { aimX, aimZ } = sim
      ;[sim.aimX, sim.aimZ] = early
      this.fire()
      sim.aimX = aimX
      sim.aimZ = aimZ
    }
  }

  private fire(): void {
    // The hint of the bell goes with its shot, and the first hint goes after a few shots.
    const most = this.hint === ARMED_HINT ? 0 : 2
    const short = this.hint === ARMED_HINT || this.hint === SHOOT_HINT
    if (this.sim.fire() && short && this.sim.shots > this.hintShots + most) {
      this.hintLeft = Math.min(this.hintLeft, 1.5)
    }
  }

  swap(): void {
    if (this.aiming) {
      this.sim.swap()
    }
  }
  arm = (): void => {
    if (this.aiming && !this.sim.arm()) {
      sound.play('back', 0.6)
    }
  }
  /** -1 and 1 turn the lantern while a key is down, 0 stops. */
  turn(way: number): void {
    if (way !== this.turning) {
      this.turning = way
      this.turnTime = 0
    }
  }
  stick(x: number, y: number): void {
    this.stickX = x
    this.stickY = y
  }

  // ---- checks

  /** Opens a level at once. With a pace, a bot shoots every `pace` seconds. */
  check(level: number, pace = 0): void {
    this.level = Math.max(0, Math.min(LEVELS - 1, level))
    this.begin(0)
    this.fade = 0
    if (pace > 0) {
      this.pilot = new Bot(this.sim, pace, 0.02, 4)
    }
  }
}

export const director = new Director()
