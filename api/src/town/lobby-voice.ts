/**
 * Voice coordinator wiring and control message helpers for `Lobby`.
 */
import type { Env } from '../env.ts'
import { VoiceCoordinator } from '../voice/coordinator.ts'
import type { LobbyCore } from './core.ts'

export function sendVoice(peer: { send: (data: Uint8Array | string) => void }, msg: object): void {
  try {
    peer.send(JSON.stringify(msg))
  } catch {
    // the socket closed while the token was minted; the disconnect path removes the participant
  }
}

export function createLobbyVoice(options: {
  ctx: DurableObjectState
  env: Env
  getCore: () => LobbyCore | null
  getLobbyId: () => string
  reschedule: () => Promise<void>
}): VoiceCoordinator {
  const { ctx, env, getCore, getLobbyId, reschedule } = options
  return new VoiceCoordinator({
    env,
    title: () => `frontier-${getLobbyId() || 'lobby'}`,
    peers: () => {
      const core = getCore()
      return (core?.world.players ?? []).flatMap((player) =>
        player
          ? [
              {
                id: player.id,
                name: player.name,
                x: player.x,
                z: player.z,
                human: !player.bot,
                connected: Boolean(core?.sessionOf(player.id)?.peer),
                available: player.alive && player.showdown < 0,
              },
            ]
          : [],
      )
    },
    send: (id, message) => {
      const peer = getCore()?.sessionOf(id)?.peer
      if (peer) {
        sendVoice(peer, message)
      }
    },
    save: (state) => ctx.storage.put('voice', state),
    reschedule,
    waitUntil: (work) => ctx.waitUntil(work),
  })
}

/** Authenticated game controls carry preferences and short speaking leases, never media. */
export function handleLobbyVoiceText(
  voice: VoiceCoordinator,
  isCurrentCore: boolean,
  playerId: number,
  text: string,
): boolean {
  if (!(isCurrentCore && text.includes('voice_'))) {
    return false
  }
  try {
    return voice.handle(playerId, JSON.parse(text))
  } catch {
    return false
  }
}
