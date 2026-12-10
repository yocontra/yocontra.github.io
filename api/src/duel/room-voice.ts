/**
 * Voice lifecycle and WebSocket attachment/message helpers for `DuelRoom`.
 */
import type { RoomServerMessage } from '../../../src/experiments/out-west/contract/duel.ts'
import type { VoiceClientControl } from '../../../src/experiments/out-west/contract/voice.ts'
import type { Env } from '../env.ts'
import { VoiceCoordinator, type VoiceStorage } from '../voice/coordinator.ts'
import type { Seat } from './judge-pvp.ts'
import type { StoredRoom } from './room-settle.ts'

export interface RoomAttachment {
  seat: Seat
  accountId: string
  voice?: Extract<VoiceClientControl, { type: 'voice_on' }>
}

export function sendRoomMessage(ws: WebSocket, message: RoomServerMessage): void {
  try {
    ws.send(JSON.stringify(message))
  } catch {
    // The close handler deals with dead sockets.
  }
}

export function createRoomVoice(options: {
  ctx: DurableObjectState
  env: Env
  getStored: () => StoredRoom | null
  isAvailable: () => boolean
  reschedule: () => Promise<void>
}): VoiceCoordinator {
  const { ctx, env, getStored, isAvailable, reschedule } = options
  return new VoiceCoordinator({
    env,
    title: () => `bounty-${getStored()?.init.roomId ?? ctx.id.toString()}`,
    peers: () => {
      const stored = getStored()
      const available = isAvailable()
      return ([0, 1] as const).map((seat) => ({
        id: seat,
        name: stored?.init.posters[seat].name ?? '',
        x: seat,
        z: 0,
        human: stored?.init.mode === 'pvp' && Boolean(stored.init.accounts[seat]),
        connected: ctx.getWebSockets(`seat:${seat}`).length > 0,
        available,
      }))
    },
    send: (id, message) => {
      for (const ws of ctx.getWebSockets(`seat:${id}`)) {
        sendRoomMessage(ws, message)
      }
    },
    save: (state) => ctx.storage.put('voice', state),
    reschedule,
    waitUntil: (work) => ctx.waitUntil(work),
  })
}

export async function migrateLegacyRoomVoice(
  ctx: DurableObjectState,
  existing: VoiceStorage | undefined,
): Promise<VoiceStorage | undefined> {
  const stored = await ctx.storage.get<StoredRoom>('stored')
  if (!stored?.voice) {
    return existing
  }
  const voice = existing ?? {
    meetingId: stored.voice.meetingId,
    participants: Object.fromEntries(
      stored.voice.participants.flatMap((id, seat) => (id ? [[String(seat), id]] : [])),
    ),
  }
  await ctx.storage.put('voice', voice)
  await ctx.storage.put('stored', { init: stored.init, traits: stored.traits })
  return voice
}

export function restoreRoomVoiceAttachments(
  ctx: DurableObjectState,
  voice: VoiceCoordinator,
): void {
  for (const ws of ctx.getWebSockets()) {
    const attachment = ws.deserializeAttachment() as RoomAttachment | null
    if (attachment?.voice) {
      voice.handle(attachment.seat, attachment.voice)
    }
  }
}

export function syncRoomVoiceAttachment(
  ws: WebSocket,
  voice: VoiceCoordinator,
  attachment: RoomAttachment,
): void {
  const preference = voice.preference(attachment.seat)
  ws.serializeAttachment({
    seat: attachment.seat,
    accountId: attachment.accountId,
    ...(preference ? { voice: preference } : {}),
  } satisfies RoomAttachment)
}
