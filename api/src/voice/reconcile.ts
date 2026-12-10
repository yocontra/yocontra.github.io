/**
 * Provider allocation, budget reservation, and generation reconciliation helpers for `VoiceCoordinator`.
 */
import type { VoiceServerControl } from '../../../src/experiments/out-west/contract/voice.ts'
import type { Env } from '../env.ts'
import { reserveVoiceBudget, VOICE_LEASE_MS, VOICE_RENEW_MS, VoiceBudgetError } from './budget.ts'
import type { VoiceGeneration as Generation, VoiceCleanup } from './cleanup.ts'
import type { VoiceInterest, VoicePeer } from './proximity.ts'
import { addVoiceParticipant, createVoiceMeeting } from './realtime.ts'

export interface VoiceOptions {
  env: Env
  title: () => string
  peers: () => readonly VoicePeer[]
  send: (id: number, control: VoiceServerControl) => void
  save: (state: import('./cleanup.ts').VoiceStorage) => Promise<void>
  reschedule: () => Promise<void>
  waitUntil: (work: Promise<unknown>) => void
  now?: () => number
  reserve?: (participants: number) => Promise<boolean>
}

export interface VoiceLiveState {
  next: number
  pumping: boolean
  dirty: boolean
  cleaning: boolean
  lastUpdate: number
  failureUntil: number
  quietAt: number
  timerAt: number
}

export function createLiveState(): VoiceLiveState {
  return {
    next: 0,
    pumping: false,
    dirty: false,
    cleaning: false,
    lastUpdate: 0,
    failureUntil: 0,
    quietAt: 0,
    timerAt: 0,
  }
}

export function parseVoiceInterest(message: object): VoiceInterest {
  const muted = Reflect.get(message, 'muted')
  return {
    listening: Reflect.get(message, 'listening') !== false,
    muted: new Set(
      Array.isArray(muted)
        ? muted
            .slice(0, 32)
            .filter(
              (value): value is number => Number.isSafeInteger(value) && value >= 0 && value < 32,
            )
        : [],
    ),
  }
}

export interface ReconcileContext {
  o: VoiceOptions
  live: VoiceLiveState
  getDesired: () => Set<number>
  hasCleanup: () => boolean
  getActive: () => Generation | undefined
  setActive: (generation: Generation | undefined) => void
  getBudgetJob: () => Generation | undefined
  setBudgetJob: (generation: Generation | undefined) => void
  now: () => number
  arm: () => void
  persist: () => Promise<void>
  retire: (generation: Generation, end: boolean, participants?: string[]) => void
}

export function enqueueCleanup(opts: {
  cleanup: VoiceCleanup[]
  generation: Generation
  end: boolean
  now: number
  participants?: string[]
}): void {
  const { generation } = opts
  if (!generation.meetingId) {
    return
  }
  opts.cleanup.push({
    generation: generation.id,
    meetingId: generation.meetingId,
    participants: opts.participants ?? Object.values(generation.participants),
    end: opts.end,
    ended: false,
    retryAt: opts.now,
    attempts: 0,
  })
}

export async function reconcileVoice(ctx: ReconcileContext): Promise<void> {
  if (ctx.getDesired().size < 2) {
    const active = ctx.getActive()
    if (active) {
      for (const id of Object.keys(active.participants)) {
        ctx.o.send(Number(id), { type: 'voice_standby' })
      }
      ctx.retire(active, true)
      ctx.setActive(undefined)
      ctx.arm()
      await ctx.persist()
    }
    return
  }
  if (ctx.now() < ctx.live.failureUntil || ctx.hasCleanup()) {
    return
  }
  let generation = ctx.getActive()
  if (!generation) {
    generation = { id: ++ctx.live.next, meetingId: '', participants: {} }
    ctx.setActive(generation)
  }
  if (!(await ensureVoiceBudget(ctx, generation))) {
    return
  }
  if (!generation.meetingId) {
    await ctx.persist()
    if (ctx.getActive() !== generation || ctx.getDesired().size < 2) {
      return
    }
    generation.meetingId = await createVoiceMeeting(ctx.o.env, ctx.o.title())
    if (ctx.getActive() !== generation || ctx.getDesired().size < 2) {
      ctx.retire(generation, true)
      await ctx.persist()
      return
    }
    await ctx.persist()
  }
  await removeUnwantedParticipants(ctx, generation)
  if (ctx.hasCleanup()) {
    return
  }
  for (const id of [...ctx.getDesired()]) {
    // allocation is serialized and generation-fenced per participant
    await addVoiceMember(ctx, generation, id)
  }
}

async function ensureVoiceBudget(ctx: ReconcileContext, generation: Generation): Promise<boolean> {
  const renewing = ctx.now() >= (generation.renewAt ?? 0)
  const reserved = new Set(renewing ? [] : (generation.reserved ?? []))
  const added = [...ctx.getDesired()].filter((id) => !reserved.has(id))
  if (added.length === 0) {
    return true
  }
  ctx.setBudgetJob(generation)
  ctx.arm()
  try {
    const granted = await (ctx.o.reserve?.(added.length) ??
      reserveVoiceBudget(ctx.o.env, added.length, ctx.now()))
    if (!granted) {
      throw new VoiceBudgetError(
        'Voice has reached the app’s free safety budget. It will reopen as older reservations expire.',
      )
    }
    if (ctx.getActive() !== generation || ctx.getDesired().size < 2) {
      return false
    }
    generation.reserved = [...reserved, ...added]
    if (renewing) {
      generation.leaseUntil = ctx.now() + VOICE_LEASE_MS
      generation.renewAt = ctx.now() + VOICE_RENEW_MS
    }
    await ctx.persist()
    if ([...ctx.getDesired()].some((id) => !generation.reserved?.includes(id))) {
      ctx.live.dirty = true
      return false
    }
    return ctx.getActive() === generation
  } finally {
    if (ctx.getBudgetJob() === generation) {
      ctx.setBudgetJob(undefined)
    }
    ctx.arm()
  }
}

async function removeUnwantedParticipants(
  ctx: ReconcileContext,
  generation: Generation,
): Promise<void> {
  let changed = false
  for (const [id, participant] of Object.entries(generation.participants)) {
    if (!ctx.getDesired().has(Number(id))) {
      delete generation.participants[id]
      ctx.retire(generation, false, [participant])
      ctx.o.send(Number(id), { type: 'voice_standby' })
      changed = true
    }
  }
  if (changed) {
    await ctx.persist()
  }
}

async function addVoiceMember(
  ctx: ReconcileContext,
  generation: Generation,
  id: number,
): Promise<void> {
  if (ctx.getActive() !== generation || !ctx.getDesired().has(id) || generation.participants[id]) {
    return
  }
  if (!generation.reserved?.includes(id)) {
    ctx.live.dirty = true
    return
  }
  const peer = ctx.o.peers().find((value) => value.id === id)
  if (!peer) {
    return
  }
  const participant = await addVoiceParticipant(
    ctx.o.env,
    generation.meetingId,
    peer.name,
    String(id),
  )
  if (ctx.getActive() !== generation || !ctx.getDesired().has(id)) {
    ctx.retire(generation, ctx.getActive() !== generation, [participant.id])
    await ctx.persist()
    return
  }
  generation.participants[id] = participant.id
  await ctx.persist()
  if (ctx.getActive() === generation && ctx.getDesired().has(id)) {
    ctx.o.send(id, {
      type: 'voice_ready',
      generation: generation.id,
      meetingId: generation.meetingId,
      token: participant.token,
    })
  }
}
