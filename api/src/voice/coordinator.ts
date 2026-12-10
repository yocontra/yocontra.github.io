import {
  VOICE_IDLE_MS,
  VOICE_INTENT_TTL_MS,
  type VoiceClientControl,
} from '../../../src/experiments/out-west/contract/voice.ts'
import { VoiceBudgetError } from './budget.ts'
import {
  cleanVoiceEntry,
  type VoiceGeneration as Generation,
  type VoiceCleanup,
  type VoiceStorage,
} from './cleanup.ts'
import { selectVoiceMembers, type VoiceInterest } from './proximity.ts'
import { voiceConfigured, voiceUnavailableMessage } from './realtime.ts'
import {
  createLiveState,
  enqueueCleanup,
  parseVoiceInterest,
  type ReconcileContext,
  reconcileVoice,
  type VoiceLiveState,
  type VoiceOptions,
} from './reconcile.ts'

export type { VoiceStorage } from './cleanup.ts'

/** The game owns interest/leases; RealtimeKit owns all media. No provider work in standby. */
export class VoiceCoordinator {
  private readonly live: VoiceLiveState = createLiveState()
  private readonly o: VoiceOptions
  private readonly interests = new Map<number, VoiceInterest>()
  private readonly intents = new Map<number, number>()
  private readonly statuses = new Map<number, string>()
  private desired = new Set<number>()
  private active: Generation | undefined
  private cleanup: VoiceCleanup[] = []
  private timer: ReturnType<typeof setTimeout> | undefined
  private saving = Promise.resolve()
  private budgetJob: Generation | undefined

  constructor(options: VoiceOptions) {
    this.o = options
  }
  private now(): number {
    return this.o.now?.() ?? Date.now()
  }
  snapshot(): VoiceStorage {
    return structuredClone({
      ...(this.active ? { active: this.active } : {}),
      cleanup: this.cleanup,
      next: this.live.next,
    })
  }
  get nextRetry(): number | undefined {
    return this.cleanup.length > 0
      ? Math.min(...this.cleanup.map((entry) => entry.retryAt))
      : undefined
  }
  get resources() {
    return {
      interests: this.interests.size,
      intents: this.intents.size,
      members: Object.keys(this.active?.participants ?? {}).length,
      cleanup: this.cleanup.length,
      timers: Number(this.timer !== undefined),
    }
  }

  async restore(state: VoiceStorage | undefined): Promise<void> {
    if (!state) {
      return
    }
    this.live.next = state.next ?? 0
    this.cleanup = structuredClone(state.cleanup ?? [])
    const previous =
      state.active ??
      (state.meetingId
        ? {
            id: ++this.live.next,
            meetingId: state.meetingId,
            participants: state.participants ?? {},
          }
        : undefined)
    if (previous?.meetingId) {
      this.retire(previous, true)
    }
    await this.persist()
  }

  preference(id: number): Extract<VoiceClientControl, { type: 'voice_on' }> | undefined {
    const interest = this.interests.get(id)
    return interest
      ? { type: 'voice_on', listening: interest.listening, muted: [...interest.muted] }
      : undefined
  }

  handle(id: number, message: unknown): boolean {
    if (!message || typeof message !== 'object') {
      return false
    }
    const type = Reflect.get(message, 'type')
    if (type === 'voice_off') {
      this.drop(id)
      return true
    }
    if (type !== 'voice_on' && type !== 'voice_talk') {
      return false
    }
    const peer = this.o.peers().find((value) => value.id === id && value.human && value.connected)
    if (!peer) {
      return true
    }
    if (!voiceConfigured(this.o.env)) {
      this.o.send(id, { type: 'voice_error', message: voiceUnavailableMessage(this.o.env) })
      return true
    }
    if (type === 'voice_on') {
      this.interests.set(id, parseVoiceInterest(message))
    } else if (this.interests.has(id)) {
      if (Reflect.get(message, 'talking') === true) {
        this.intents.set(id, this.now() + VOICE_INTENT_TTL_MS)
      } else {
        this.intents.delete(id)
      }
    }
    this.update(true)
    return true
  }

  drop(id: number): void {
    this.interests.delete(id)
    this.intents.delete(id)
    this.statuses.delete(id)
    this.update(true, true)
  }
  update(force = false, immediate = false): void {
    const now = this.now()
    if (!force && now - this.live.lastUpdate < 500) {
      return
    }
    if (this.interests.size === 0 && !this.active && this.intents.size === 0) {
      this.desired.clear()
      this.live.quietAt = 0
      this.arm()
      return
    }
    this.live.lastUpdate = now
    this.expireLease(now)
    for (const [id, until] of this.intents) {
      if (until <= now) {
        this.intents.delete(id)
      }
    }
    const selection = selectVoiceMembers(
      this.o.peers(),
      this.interests,
      new Set(this.intents.keys()),
      this.desired,
    )
    const speakers = [...this.intents.keys()]
      .filter((id) => selection.members.has(id))
      .sort((a, b) => a - b)
    for (const [id, count] of selection.listeners) {
      const status = `${count}:${speakers.join(',')}`
      if (this.statuses.get(id) !== status) {
        this.statuses.set(id, status)
        this.o.send(id, { type: 'voice_status', listeners: count, speakers })
      }
    }
    const quiet =
      selection.members.size === 0 && this.intents.size === 0 && this.active !== undefined
    if (quiet && !immediate) {
      this.live.quietAt ||= now + VOICE_IDLE_MS
      if (now < this.live.quietAt) {
        this.arm()
        return
      }
      this.live.quietAt = 0
    } else {
      this.live.quietAt = 0
    }
    this.desired = selection.members
    this.arm()
    this.live.dirty = true
    this.o.waitUntil(this.pump())
  }

  /** Cancel active-only timers synchronously; network cleanup is durable and independent. */
  async close(): Promise<void> {
    for (const id of this.interests.keys()) {
      this.o.send(id, { type: 'voice_standby' })
    }
    this.interests.clear()
    this.intents.clear()
    this.statuses.clear()
    this.desired.clear()
    this.live.quietAt = 0
    clearTimeout(this.timer)
    this.timer = undefined
    this.live.timerAt = 0
    if (this.active) {
      this.retire(this.active, true)
      this.active = undefined
      this.arm()
    }
    await this.persist()
    await this.retry()
  }
  private expireLease(now: number): void {
    const active = this.active
    if (active?.leaseUntil !== undefined && now >= active.leaseUntil) {
      for (const id of Object.keys(active.participants)) {
        this.o.send(Number(id), { type: 'voice_standby' })
      }
      this.retire(active, true)
      this.active = undefined
      this.arm()
      this.o.waitUntil(this.persist().then(() => this.retry()))
    }
  }

  private arm(): void {
    const lease = this.active?.leaseUntil ?? Number.POSITIVE_INFINITY
    const renewal =
      this.budgetJob === this.active
        ? Number.POSITIVE_INFINITY
        : (this.active?.renewAt ?? Number.POSITIVE_INFINITY)
    const next = Math.min(
      this.live.quietAt || Number.POSITIVE_INFINITY,
      lease,
      renewal,
      ...this.intents.values(),
    )
    if (next === this.live.timerAt) {
      return
    }
    clearTimeout(this.timer)
    this.timer = undefined
    this.live.timerAt = Number.isFinite(next) ? next : 0
    if (this.live.timerAt) {
      this.timer = setTimeout(
        () => {
          this.timer = undefined
          this.live.timerAt = 0
          this.update(true)
        },
        Math.max(1, next - this.now()),
      )
    }
  }
  private persist(): Promise<void> {
    const state = this.snapshot()
    this.saving = this.saving.catch(() => undefined).then(() => this.o.save(state))
    return this.saving.then(() => this.o.reschedule())
  }
  private retire(
    generation: Generation,
    end: boolean,
    participants = Object.values(generation.participants),
  ): void {
    enqueueCleanup({ cleanup: this.cleanup, generation, end, now: this.now(), participants })
  }

  private reconcileContext(): ReconcileContext {
    return {
      o: this.o,
      live: this.live,
      getDesired: () => this.desired,
      hasCleanup: () => this.cleanup.length > 0,
      getActive: () => this.active,
      setActive: (generation) => {
        this.active = generation
      },
      getBudgetJob: () => this.budgetJob,
      setBudgetJob: (generation) => {
        this.budgetJob = generation
      },
      now: () => this.now(),
      arm: () => this.arm(),
      persist: () => this.persist(),
      retire: (generation, end, participants) => this.retire(generation, end, participants),
    }
  }

  private async pump(): Promise<void> {
    if (this.live.pumping) {
      return
    }
    this.live.pumping = true
    try {
      while (this.live.dirty) {
        this.live.dirty = false
        // reconcile generations serially across concurrent game controls
        await reconcileVoice(this.reconcileContext())
      }
    } catch (error) {
      this.live.failureUntil = this.now() + 5000
      for (const id of this.desired) {
        this.interests.delete(id)
        this.intents.delete(id)
        this.statuses.delete(id)
        this.o.send(id, {
          type: 'voice_error',
          message:
            error instanceof VoiceBudgetError ? error.message : voiceUnavailableMessage(this.o.env),
        })
      }
      if (this.active) {
        this.retire(this.active, true)
        this.active = undefined
        this.arm()
      }
      this.desired.clear()
      this.arm()
      await this.persist()
    } finally {
      this.live.pumping = false
      this.o.waitUntil(this.retry())
    }
  }

  /** Called by a cold DO alarm too: requires only voice metadata, never a game world. */
  async retry(): Promise<void> {
    if (this.live.cleaning) {
      return
    }
    this.live.cleaning = true
    try {
      for (const entry of [...this.cleanup]) {
        if (entry.retryAt > this.now()) {
          continue
        }
        // persist each independent cleanup generation before continuing
        await this.clean(entry)
      }
    } finally {
      this.live.cleaning = false
    }
  }
  private async clean(entry: VoiceCleanup): Promise<void> {
    const complete = await cleanVoiceEntry({
      env: this.o.env,
      entry,
      activeMeeting: () => this.active?.meetingId,
      now: () => this.now(),
      persist: () => this.persist(),
    })
    if (complete) {
      this.cleanup = this.cleanup.filter((value) => value !== entry)
    }
    await this.persist()
  }
}
