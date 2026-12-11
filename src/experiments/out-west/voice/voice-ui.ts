/**
 * Voice controls shared by Frontier and Bounty Hunt: touch TALK, desktop T, open-mic mute and
 * connection/retry controls, plus a small state line. They sit outside the game HUD and only
 * appear after the player turns proximity voice on.
 */
import './voice.css'
import { addBtn, el } from '../ui/sheet.ts'
export interface VoiceUiOpts {
  /** Connect, or retry after a permission or service failure. */
  connect: () => void
  /** Push-to-talk down/up, or open-mic mute toggle. */
  talk: (down: boolean) => void
  /** Open mic: the button toggles local mute. */
  mute: (muted: boolean) => void
  settings: () => { voiceChat: boolean; voicePushToTalk: boolean }
}
export type VoiceUiState = 'off' | 'connecting' | 'standby' | 'live' | 'listening' | 'error'
const UNAVAIL = new Set<VoiceUiState>(['off', 'error', 'listening'])

export class VoiceControls {
  readonly root: HTMLElement
  private readonly button: HTMLButtonElement
  private readonly status: HTMLElement
  private readonly o: VoiceUiOpts
  private readonly ac = new AbortController()
  private readonly flags = {
    state: 'off' as VoiceUiState,
    message: '' as string,
    silenced: false as boolean,
    muted: false as boolean,
    talking: false as boolean,
    blocked: false as boolean,
    activePointer: -1,
  }
  constructor(o: VoiceUiOpts) {
    this.o = o
    this.root = el('div', 'ow-voice', document.body)
    this.button = addBtn(this.root, '', { className: 'ow-voice-btn', ariaLabel: 'Talk' })
    this.status = el('span', 'ow-voice-status', this.root)
    this.status.setAttribute('role', 'status')
    this.status.setAttribute('aria-live', 'polite')
    const opt = { signal: this.ac.signal }
    const f = this.flags
    const toggleMute = () => {
      f.muted = !f.muted
      this.o.mute(f.muted)
      this.render()
    }
    const setTalking = (on: boolean) => {
      f.talking = on
      this.o.talk(on)
      this.render()
    }
    this.button.addEventListener(
      'pointerdown',
      (e) => {
        if (f.silenced || f.blocked) {
          return
        }
        e.stopPropagation()
        if (UNAVAIL.has(f.state)) {
          return
        }
        e.preventDefault()
        if (this.o.settings().voicePushToTalk) {
          f.activePointer = e.pointerId
          setTalking(true)
        } else {
          toggleMute()
        }
      },
      opt,
    )
    this.button.addEventListener(
      'click',
      (e) => {
        e.stopPropagation()
        if (f.blocked || f.silenced) {
          return
        }
        if (UNAVAIL.has(f.state)) {
          this.o.connect()
        } else if (!this.o.settings().voicePushToTalk && e.detail === 0) {
          toggleMute()
        }
      },
      opt,
    )
    const release = (e: PointerEvent) => {
      if (f.activePointer === e.pointerId) {
        f.activePointer = -1
        setTalking(false)
      }
    }
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
      this.button.addEventListener(ev, release, opt)
    }
    globalThis.addEventListener(
      'keydown',
      (ev) => {
        const e = ev as KeyboardEvent
        if (
          e.code !== 'KeyT' ||
          e.repeat ||
          e.metaKey ||
          e.ctrlKey ||
          e.altKey ||
          f.blocked ||
          f.silenced
        ) {
          return
        }
        const target = e.target as HTMLElement | null
        if (target?.isContentEditable || target?.closest('input, textarea, select')) {
          return
        }
        if (UNAVAIL.has(f.state)) {
          e.preventDefault()
          this.o.connect()
        } else if (this.o.settings().voicePushToTalk) {
          e.preventDefault()
          setTalking(true)
        }
      },
      opt,
    )
    globalThis.addEventListener(
      'keyup',
      (ev) => {
        if ((ev as KeyboardEvent).code === 'KeyT' && f.talking) {
          setTalking(false)
        }
      },
      opt,
    )
    const blur = () => {
      this.quiet()
      this.render()
    }
    globalThis.addEventListener('blur', blur, opt)
    document.addEventListener('visibilitychange', () => document.hidden && blur(), opt)
    this.refresh()
  }
  refresh(): void {
    const s = this.o.settings()
    this.root.classList.toggle('on', s.voiceChat)
    this.root.classList.toggle('open', !s.voicePushToTalk)
    if (!s.voiceChat) {
      this.quiet()
    }
    this.render()
  }
  setState(state: VoiceUiState, message?: string): void {
    this.flags.state = state
    if (state === 'off' || state === 'error') {
      this.quiet()
    }
    this.flags.message = message ?? ''
    this.render()
  }
  /** The pause menu, the coach card or a summary is up: stay out of its way. */
  setBlocked(on: boolean): void {
    if (this.flags.blocked !== on) {
      this.flags.blocked = on
      this.root.classList.toggle('blocked', on)
      if (on) {
        this.quiet()
      }
      this.render()
    }
  }
  setSilenced(on: boolean): void {
    if (this.flags.silenced !== on) {
      this.flags.silenced = on
      if (on) {
        this.quiet()
      }
      this.render()
    }
  }
  /** Stop transmitting (a setting change, a modal, or the match ending). */
  private quiet(): void {
    this.flags.activePointer = -1
    if (this.flags.talking) {
      this.flags.talking = false
      this.o.talk(false)
    }
  }
  dispose(): void {
    this.quiet()
    this.ac.abort()
    this.root.remove()
  }
  private render(): void {
    const f = this.flags
    const ptt = this.o.settings().voicePushToTalk
    const avail = !UNAVAIL.has(f.state)
    this.root.classList.toggle('ptt', ptt && avail)
    this.button.classList.toggle('talking', f.talking && !f.silenced)
    this.button.setAttribute('aria-pressed', String(avail && (ptt ? f.talking : !f.muted)))
    this.button.disabled = f.blocked || f.silenced
    let blockedTip = ''
    if (f.blocked) {
      blockedTip = 'Voice controls unavailable while a menu is open'
    } else if (f.silenced) {
      blockedTip = 'Microphone muted during the draw'
    }
    if (!avail) {
      const table: Readonly<Record<string, readonly [string, string, string]>> = {
        error: ['RETRY VOICE', 'Retry voice chat', 'ow-voice-status bad'],
        listening: ['RETRY MICROPHONE', 'Retry microphone', 'ow-voice-status'],
      }
      const [text, label, cls] = table[f.state] ?? [
        'CONNECT VOICE',
        'Connect voice chat',
        'ow-voice-status bad',
      ]
      this.button.textContent = text
      this.button.setAttribute('aria-label', label)
      this.button.title = blockedTip || label
      this.status.textContent = f.message || 'Connect your microphone to nearby players.'
      this.status.className = cls
      return
    }
    let text = f.silenced || f.muted ? 'MUTED' : 'MIC ON'
    if (!f.silenced && ptt) {
      text = f.talking ? 'TALKING' : 'TALK'
    }
    const micLabel = f.muted ? 'Unmute microphone' : 'Mute microphone'
    this.button.textContent = text
    this.button.setAttribute('aria-label', ptt ? 'Hold to talk' : micLabel)
    this.button.title = blockedTip || (ptt ? 'Hold to talk (or press T)' : micLabel)
    this.status.textContent = this.statusText(ptt)
    this.status.className = 'ow-voice-status'
  }
  private statusText(ptt: boolean): string {
    const f = this.flags
    if (f.silenced) {
      return 'muted for the draw'
    }
    if (f.state === 'connecting') {
      return f.message || 'connecting…'
    }
    if (f.muted) {
      return 'microphone muted'
    }
    if (!ptt) {
      return 'open mic'
    }
    if (f.talking) {
      return 'Talking'
    }
    const hint = matchMedia('(pointer: coarse)').matches ? 'hold TALK to talk' : 'hold T to talk'
    return f.state === 'standby' ? f.message || `Ready · ${hint}` : hint
  }
}
