/** Voice-only DuelRoom test subclass for `voice-worker.ts`. */

import { DuelRoom as ProductionDuel } from '../src/duel/room.ts'
import type { VoiceCoordinator, VoiceStorage } from '../src/voice/coordinator.ts'

export class DuelRoom extends ProductionDuel {
  async voiceAlarmDiscipline() {
    const deadline = Date.now() + 60_000
    Reflect.set(this, 'gameAlarmAt', deadline)
    await this.ctx.storage.put('gameAlarmAt', deadline)
    await this.alarm()
    const early = {
      flow: Boolean(Reflect.get(this, 'flow')),
      closed: Reflect.get(this, 'closed'),
      deadline: await this.ctx.storage.get('gameAlarmAt'),
    }
    await this.ctx.storage.put({ stored: 'old-game-marker', rest: 'old-rest-marker' })
    const voice: VoiceStorage = {
      cleanup: [
        {
          generation: 1,
          meetingId: 'duel-cleanup',
          participants: ['duel-token'],
          end: true,
          ended: false,
          retryAt: Date.now(),
          attempts: 0,
        },
      ],
    }
    const coordinator = Reflect.get(this, 'voice') as VoiceCoordinator
    await coordinator.restore(voice)
    Reflect.apply(Reflect.get(this, 'finishRoom'), this, [])
    return { early, deadline }
  }
  async voiceObservation() {
    const voice = Reflect.get(this, 'voice') as VoiceCoordinator
    return {
      resources: voice.resources,
      state: voice.snapshot(),
      keys: [...(await this.ctx.storage.list()).keys()],
      flow: Boolean(Reflect.get(this, 'flow')),
      pings: Reflect.get(this, 'pingTimer') !== undefined,
    }
  }
  restartVoice() {
    this.ctx.abort('Expected voice cold-alarm test restart')
  }
}
