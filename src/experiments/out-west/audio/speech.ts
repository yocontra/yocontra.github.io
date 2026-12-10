import { decodeAudio, fetchRawAudio } from './cache.ts'
import { glide, lineKey } from './math.ts'
import {
  type AudioRuntime,
  clampParam,
  FADE,
  type SpeakingVoice,
  VOICE_DUCK,
  VOICE_FADE,
  VOICE_PAN,
  VOICE_ROOM,
} from './types.ts'
import {
  type EffortKind,
  PLAYER_VOICE,
  VOICE_CAST,
  type VoiceKind,
  type VoiceLine,
} from './voices.ts'

interface SpeakOpts {
  who: string
  url: string
  line: VoiceLine
  delay: number
  pan?: number
}

function speakSegment(rt: AudioRuntime, opts: SpeakOpts): boolean {
  const { who, url, line, delay, pan = VOICE_PAN } = opts
  const { ctx, graph, dbg } = rt
  const buf = rt.buffers.get(url)
  if (!(ctx && graph && buf) || rt.paused) {
    if (ctx && !buf) {
      void decodeAudio(rt, url)
    }
    return false
  }
  const when =
    ctx.currentTime + clampParam(dbg, 'voice delay', delay, { fallback: 0, lo: 0, hi: 10 })
  const prev = rt.speaking.get(who)
  if (prev) {
    glide(prev.gain.gain, 0, when, 0.04)
    prev.src.stop(when + 0.08)
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  const g = ctx.createGain()
  const end = when + line.len
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(1, when + FADE)
  g.gain.setValueAtTime(1, Math.max(when + FADE, end - VOICE_FADE))
  g.gain.linearRampToValueAtTime(0, end)
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  src.connect(g).connect(p).connect(graph.buses.voice)
  const send = ctx.createGain()
  send.gain.value = who ? VOICE_ROOM.outlaw : VOICE_ROOM.player
  p.connect(send).connect(graph.voiceRoom)
  src.start(when, line.at, line.len + 0.01)
  const mine: SpeakingVoice = { src, gain: g }
  rt.speaking.set(who, mine)
  if (who) {
    // the score steps back under his words and comes up after
    const d = graph.voiceDuck.gain
    d.cancelScheduledValues(when)
    d.setTargetAtTime(VOICE_DUCK, when, 0.05)
    d.setTargetAtTime(1, end, 0.25)
  }
  src.onended = () => {
    src.disconnect()
    // the room's tail is already in the convolver: cut the send only after it has rung out
    setTimeout(() => send.disconnect(), 1000)
    if (rt.speaking.get(who) === mine) {
      rt.speaking.delete(who)
    }
  }
  dbg?.log('voice', who || 'player', line.text || line.kind)
  return true
}

export function loadCharacterVoice(rt: AudioRuntime, who: string): void {
  const cast = VOICE_CAST[who]
  const hasCtx = rt.ctx !== null
  for (const url of cast ? [cast.url, PLAYER_VOICE.url] : [PLAYER_VOICE.url]) {
    if (hasCtx) {
      void decodeAudio(rt, url)
    } else {
      void fetchRawAudio(rt, url)
    }
  }
}

export function speakLine(rt: AudioRuntime, who: string, text: string): boolean {
  const cast = VOICE_CAST[who]
  const key = lineKey(text)
  const line = cast?.lines.find((l) => lineKey(l.text) === key)
  return cast && line ? speakSegment(rt, { who, url: cast.url, line, delay: 0 }) : false
}

export function speakKind(rt: AudioRuntime, who: string, kind: VoiceKind, delay: number): boolean {
  const cast = VOICE_CAST[who]
  const pool = cast?.lines.filter((l) => l.kind === kind) ?? []
  const line = pool[Math.floor(Math.random() * pool.length)]
  return cast && line ? speakSegment(rt, { who, url: cast.url, line, delay }) : false
}

export function speakEffort(rt: AudioRuntime, kind: EffortKind, delay: number): boolean {
  const pool = PLAYER_VOICE.efforts[kind]
  const line = pool[Math.floor(Math.random() * pool.length)]
  return line ? speakSegment(rt, { who: '', url: PLAYER_VOICE.url, line, delay, pan: 0 }) : false
}
