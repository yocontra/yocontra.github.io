import type { AudioEngine } from '../../audio/audio.ts'
import {
  CHANNEL_LEAVE,
  KILL_DEAD_EYE,
  KILL_FARMED,
  KILL_PARDON,
  type ServerControl,
} from '../../contract/town.ts'
import { money } from '../../data/economy.ts'
import { FFA_XP, ffaBankXp } from '../../data/progression.ts'
import { btn, countUp, el, h } from '../../ui/sheet.ts'
import { PRACTICE_BOT_KILL_XP, PRACTICE_FIRST_BANK_BONUS } from '../sim/constants.ts'
import { BOT_KILL_XP } from '../sim/death.ts'
import type { SimEvent } from '../sim/types.ts'
import {
  type FrontierRecord,
  loadRecord,
  PRACTICE_PURSE_CAP,
  patchRecord,
  practiceOptions,
} from './practice.ts'
import { setGuideUrgent } from './wayfinding.ts'
import './round.css'
export const ROUND_SECONDS = 360
const LAST_CALL_S = 60
const LIVE_OVERTIME_S = 20
type Step = 'shoot' | 'grab' | 'bank'
const STEPS: readonly Step[] = ['shoot', 'grab', 'bank']
export interface RoundHost {
  practice: boolean
  audio: AudioEngine | null
  you: () => number
  alive: () => boolean
  carried: () => number
  banked: () => number
  isBot: (id: number) => boolean
  send: (text: string) => void
  feed: (text: string) => void
  onOpen: (open: boolean) => void
  leave: () => void
  canLeave: () => boolean
  blocked: () => boolean
}
interface RoundStats {
  kills: number
  deaths: number
  banked: number
  streak: number
  best: number
  xp: number
}
const fresh = (): RoundStats => ({ kills: 0, deaths: 0, banked: 0, streak: 0, best: 0, xp: 0 })
const clock = (s: number): string => {
  const t = Math.max(0, Math.ceil(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}
const retrigger = (node: HTMLElement, cls = 'on'): void => {
  node.classList.remove(cls)
  void node.offsetWidth
  node.classList.add(cls)
}
function createObjectives(
  hud: HTMLElement,
  opts: { practice: boolean; audio: AudioEngine | null; done: boolean },
) {
  const kicker = el('div', 'fr-obj-kicker')
  const text = el('div', 'fr-obj-text')
  const objEl = h('div', { className: 'fr-obj', role: 'status' }, kicker, text)
  const stamp = h('div', { className: 'fr-bankstamp', attrs: { 'aria-live': 'polite' } })
  hud.append(objEl, stamp)
  let step: Step | null = opts.done ? null : 'shoot'
  let stampTimer: ReturnType<typeof setTimeout> | undefined
  const render = () => {
    setGuideUrgent(step === 'bank')
    objEl.classList.toggle('on', step !== null)
    if (step === null) {
      return
    }
    kicker.textContent = `First bank · ${STEPS.indexOf(step) + 1} of ${STEPS.length}`
    if (step === 'shoot') {
      text.textContent = 'Shoot a rider. Everyone drops their money when they fall.'
    } else if (step === 'grab') {
      text.textContent = 'Grab the bag. Run over it.'
    } else {
      const bonus = opts.practice ? ` First bank pays +${money(PRACTICE_FIRST_BANK_BONUS)}.` : ''
      text.textContent = `Bank it. Follow the $ marker to a window and stand still at the window.${bonus}`
    }
    retrigger(objEl, 'tick')
  }
  const go = (next: Step | null) => {
    if (next !== step) {
      step = next
      render()
    }
  }
  render()
  return {
    get active() {
      return step !== null
    },
    get current() {
      return step
    },
    poll(alive: boolean, carried: number) {
      if (step !== null && alive) {
        if (carried > 0) {
          go('bank')
        } else if (step === 'bank') {
          go('shoot')
        }
      }
    },
    killed: () => {
      if (step === 'shoot') {
        go('grab')
      }
    },
    banked(amount: number, commission: number, purse: number) {
      if (step !== null) {
        go(null)
        patchRecord({ firstBank: true })
      }
      const fig = h('div', { className: 'fr-bankstamp-fig', text: money(0) })
      const bonus = opts.practice && commission >= PRACTICE_FIRST_BANK_BONUS
      stamp.replaceChildren(
        h('div', { className: 'fr-bankstamp-kicker', text: 'Banked' }),
        fig,
        ...(commission > 0
          ? [
              h('div', {
                className: 'fr-bankstamp-extra',
                text: `+${money(commission)} ${bonus ? 'first-bank bonus' : 'commission'}`,
              }),
            ]
          : []),
        h('div', {
          className: 'fr-bankstamp-purse',
          text: `${opts.practice ? 'Practice purse' : 'Purse'} ${money(purse)}`,
        }),
        ...Array.from({ length: 14 }, () =>
          h('i', {
            className: 'fr-coin',
            style: {
              '--dx': `${Math.round((Math.random() - 0.5) * 260)}px`,
              '--dy': `${Math.round(-60 - Math.random() * 120)}px`,
              '--d': `${Math.round(Math.random() * 180)}ms`,
            } as Partial<CSSStyleDeclaration>,
          }),
        ),
      )
      retrigger(stamp)
      opts.audio?.play('register', { gain: 0.9, priority: true })
      countUp(fig, { from: 0, to: amount + commission }, money, 600)
      clearTimeout(stampTimer)
      stampTimer = setTimeout(() => stamp.classList.remove('on'), 2200)
    },
    dispose() {
      clearTimeout(stampTimer)
      objEl.remove()
      stamp.remove()
    },
  }
}

export class Rounds {
  private readonly host: RoundHost
  private readonly timerEl: HTMLElement
  private readonly card: HTMLElement
  readonly objectives: ReturnType<typeof createObjectives>
  private stats = fresh()
  private round = 1
  private startAt: number | null = null
  private lastCall = false as boolean
  private pending = false as boolean
  private phase: 'playing' | 'summary' | 'waitingToLeave' | 'leaving' | 'disposed' = 'playing'
  private readonly poll: ReturnType<typeof setInterval>
  private lastText = ''
  constructor(root: HTMLElement, hud: HTMLElement, host: RoundHost) {
    this.host = host
    const record = loadRecord()
    this.timerEl = h('div', { className: 'fr-round', ariaLabel: 'Round clock' })
    this.card = h('div', {
      className: 'fr-summary fr-hit',
      role: 'dialog',
      ariaLabel: 'Round summary',
      hidden: true,
      attrs: { 'aria-modal': 'true' },
    })
    hud.append(this.timerEl)
    root.append(this.card)
    this.objectives = createObjectives(hud, {
      practice: host.practice,
      audio: host.audio,
      done: record.firstBank,
    })
    this.poll = setInterval(() => this.update(), 250)
  }
  get summaryOpen(): boolean {
    return this.phase === 'summary'
  }
  get state() {
    return {
      round: this.round,
      left: this.left(),
      open: this.summaryOpen,
      objective: this.objectives.current,
      ...this.stats,
    }
  }
  private left(): number {
    return this.startAt === null
      ? ROUND_SECONDS
      : ROUND_SECONDS - (performance.now() - this.startAt) / 1000
  }
  private update(): void {
    const { host } = this
    if (this.phase === 'waitingToLeave') {
      this.tryLeave()
      return
    }
    this.objectives.poll(host.alive(), host.carried())
    if (this.phase !== 'playing') {
      return
    }
    if (this.startAt === null) {
      if (host.blocked() || !host.alive()) {
        return
      }
      this.startAt = performance.now()
    }
    const left = this.left()
    const text = `Round ${this.round} · ${clock(left)}`
    if (text !== this.lastText) {
      this.lastText = text
      this.timerEl.textContent = text
    }
    this.timerEl.classList.add('on')
    this.timerEl.classList.toggle('late', left <= LAST_CALL_S)
    if (!this.lastCall && left <= LAST_CALL_S) {
      this.lastCall = true
      host.feed('One minute left in the round. Bank what you carry.')
    }
    if (left > 0) {
      return
    }
    if (host.practice || !host.alive() || left <= -LIVE_OVERTIME_S || host.carried() === 0) {
      this.end()
    } else if (!this.pending) {
      this.pending = true
      this.timerEl.textContent = `Round ${this.round} · overtime: bank it`
      this.lastText = ''
    }
  }
  event(ev: SimEvent): void {
    const you = this.host.you()
    if (this.phase !== 'playing') {
      if (
        this.phase === 'leaving' &&
        ev.type === 'channel_cancel' &&
        ev.player === you &&
        ev.kind === CHANNEL_LEAVE
      ) {
        this.openSummary()
      }
      return
    }
    if (ev.type === 'kill') {
      if (ev.victim === you) {
        this.stats.deaths++
        this.stats.streak = 0
        if (this.pending) {
          this.endAfter(1200)
        }
      } else if (ev.killer === you) {
        this.objectives.killed()
        if ((ev.flags & (KILL_PARDON | KILL_FARMED)) === 0) {
          this.stats.kills++
          this.stats.streak++
          this.stats.best = Math.max(this.stats.best, this.stats.streak)
          this.stats.xp += this.killXp(ev.victim, ev.flags)
        }
      }
    } else if (ev.type === 'deposit' && ev.player === you) {
      this.stats.banked += ev.amount + ev.commission
      this.stats.xp += ffaBankXp(ev.amount) * FFA_XP.bankPer10
      const purse = this.host.banked() + ev.amount + ev.commission
      this.objectives.banked(
        ev.amount,
        ev.commission,
        this.host.practice ? Math.min(PRACTICE_PURSE_CAP, purse) : purse,
      )
      if (this.pending) {
        this.endAfter(1600)
      }
    } else if (ev.type === 'strongbox_open' && ev.by === you) {
      this.stats.xp += FFA_XP.strongbox
    }
  }
  private killXp(victim: number, flags: number): number {
    if (this.host.isBot(victim)) {
      return this.host.practice ? PRACTICE_BOT_KILL_XP : BOT_KILL_XP
    }
    return FFA_XP.kill + (flags & KILL_DEAD_EYE ? FFA_XP.deadEyeKill : 0)
  }
  control(m: ServerControl): void {
    if (m.type === 'deposit' && m.ok && this.host.practice) {
      patchRecord({ purse: Math.min(PRACTICE_PURSE_CAP, m.banked) })
    }
  }
  private endAfter(delay: number): void {
    const round = this.round
    setTimeout(() => {
      if (this.pending && this.round === round) {
        this.end()
      }
    }, delay)
  }
  private end(): void {
    if (this.phase !== 'playing') {
      return
    }
    this.pending = false
    const s = this.stats
    const before = loadRecord()
    const patch: Partial<FrontierRecord> = {
      bestBanked: Math.max(before.bestBanked, s.banked),
      bestKills: Math.max(before.bestKills, s.kills),
    }
    if (this.host.practice) {
      patch.rounds = before.rounds + 1
      patch.kills = before.kills + s.kills
      patch.deaths = before.deaths + s.deaths
    }
    this.show(before, patchRecord(patch))
  }
  private show(before: FrontierRecord, after: FrontierRecord): void {
    const s = this.stats
    let note = `Best round: ${money(before.bestBanked)} banked.`
    if (s.banked > 0 && s.banked > before.bestBanked) {
      note = 'Your best round yet.'
    } else if (s.banked === 0) {
      note = 'Nothing banked this round. Bank sooner: carried money drops when you fall.'
    }
    this.card.replaceChildren(
      h(
        'div',
        { className: 'fr-summary-card' },
        h('div', {
          className: 'fr-summary-kicker',
          text: `${this.host.practice ? 'Practice town' : 'Perdition'} · Round ${this.round}`,
        }),
        h('h2', { className: 'fr-summary-title', text: 'Round over' }),
        h(
          'div',
          { className: 'fr-summary-hero' },
          h('div', { className: 'fr-summary-fig', text: money(s.banked) }),
          h('div', { className: 'fr-summary-label', text: 'banked' }),
        ),
        h(
          'dl',
          { className: 'fr-summary-grid' },
          ...[
            ['Kills', String(s.kills)],
            ['Deaths', String(s.deaths)],
            ['Best streak', String(s.best)],
            ['XP', `+${s.xp}`],
          ].map(([k, v]) =>
            h('div', { className: 'fr-summary-cell' }, h('dd', { text: v }), h('dt', { text: k })),
          ),
        ),
        h('p', { className: 'fr-summary-note', text: note }),
        this.host.practice &&
          h('p', {
            className: 'fr-summary-note quiet',
            text: `Practice purse ${money(after.purse)}. Practice money stays on this device.`,
          }),
        h(
          'div',
          { className: 'fr-summary-row' },
          btn(
            'Ride again',
            { className: 'fr-menu-item fr-hit', title: 'Start the next round in this town' },
            () => this.next(),
          ),
          btn(
            'Leave town',
            {
              className: 'fr-menu-item fr-hit fr-menu-quiet',
              title: 'Leave Frontier and return to the saloon',
            },
            () => {
              if (this.summaryOpen) {
                this.close('waitingToLeave')
                this.tryLeave()
              }
            },
          ),
        ),
      ),
    )
    this.openSummary()
  }
  private sendPractice(msg: Record<string, unknown>): void {
    if (this.host.practice) {
      this.host.send(JSON.stringify(msg))
    }
  }
  private openSummary(): void {
    this.phase = 'summary'
    this.card.hidden = false
    this.sendPractice({ type: 'practice_pause', on: true })
    this.timerEl.classList.remove('on')
    this.host.onOpen(true)
    this.host.audio?.play('uiStamp', { gain: 0.6, priority: true })
    this.card.querySelector('button')?.focus({ preventScroll: true })
  }
  private tryLeave(): void {
    if (this.host.canLeave()) {
      this.phase = 'leaving'
      this.host.leave()
    }
  }
  private close(phase: 'playing' | 'waitingToLeave'): void {
    this.phase = phase
    this.card.hidden = true
    this.sendPractice({ type: 'practice_pause', on: false })
    this.host.onOpen(false)
  }
  next(): void {
    if (!this.summaryOpen) {
      return
    }
    this.sendPractice({ type: 'practice_record', ...practiceOptions() })
    this.close('playing')
    this.stats = fresh()
    this.round++
    this.startAt = performance.now()
    this.lastCall = false
    this.lastText = ''
  }
  key(code: string): boolean {
    if (!(this.summaryOpen && ['Enter', 'Space', 'Escape'].includes(code))) {
      return false
    }
    this.next()
    return true
  }
  devEnd(): void {
    this.startAt = performance.now() - ROUND_SECONDS * 1000
    this.update()
  }
  dispose(): void {
    this.phase = 'disposed'
    clearInterval(this.poll)
    this.objectives.dispose()
    this.timerEl.remove()
    this.card.remove()
  }
}
