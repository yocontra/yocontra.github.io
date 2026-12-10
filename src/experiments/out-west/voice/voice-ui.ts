/**
 * Voice controls shared by Frontier and Bounty Hunt: touch TALK, desktop T, open-mic mute and
 * connection/retry controls, plus a small state line. They sit outside the game HUD and only
 * appear after the player turns proximity voice on.
 */
import './voice.css'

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

interface VoiceUiFlags {
  state: VoiceUiState
  message: string
  silenced: boolean
  muted: boolean
  talking: boolean
  blocked: boolean
  activePointer: number
}

export class VoiceControls {
  readonly root: HTMLElement
  private readonly button: HTMLButtonElement
  private readonly status: HTMLElement
  private readonly o: VoiceUiOpts
  private readonly flags: VoiceUiFlags = {
    state: 'off',
    message: '',
    silenced: false,
    muted: false,
    talking: false,
    blocked: false,
    activePointer: -1,
  }
  private readonly offKey: () => void

  constructor(o: VoiceUiOpts) {
    this.o = o
    this.root = document.createElement('div')
    this.root.className = 'ow-voice'
    this.button = document.createElement('button')
    this.button.type = 'button'
    this.button.className = 'ow-voice-btn'
    this.button.setAttribute('aria-label', 'Talk')
    this.status = document.createElement('span')
    this.status.className = 'ow-voice-status'
    this.status.setAttribute('role', 'status')
    this.status.setAttribute('aria-live', 'polite')
    this.root.append(this.button, this.status)
    document.body.append(this.root)

    this.button.addEventListener('pointerdown', (e) => {
      if (this.flags.silenced || this.flags.blocked) {
        return
      }
      e.stopPropagation()
      if (
        this.flags.state === 'off' ||
        this.flags.state === 'error' ||
        this.flags.state === 'listening'
      ) {
        return
      }
      e.preventDefault()
      if (this.o.settings().voicePushToTalk) {
        this.flags.activePointer = e.pointerId
        this.flags.talking = true
        this.o.talk(true)
        this.render()
      } else {
        this.flags.muted = !this.flags.muted
        this.o.mute(this.flags.muted)
        this.render()
      }
    })
    this.button.addEventListener('click', (event) => {
      event.stopPropagation()
      if (this.flags.blocked || this.flags.silenced) {
        return
      }
      if (
        this.flags.state === 'off' ||
        this.flags.state === 'error' ||
        this.flags.state === 'listening'
      ) {
        this.o.connect()
      } else if (!this.o.settings().voicePushToTalk && event.detail === 0) {
        this.flags.muted = !this.flags.muted
        this.o.mute(this.flags.muted)
        this.render()
      }
    })
    const release = (e: PointerEvent) => {
      if (this.flags.activePointer !== e.pointerId) {
        return
      }
      this.flags.activePointer = -1
      this.flags.talking = false
      this.o.talk(false)
      this.render()
    }
    this.button.addEventListener('pointerup', release)
    this.button.addEventListener('pointercancel', release)
    this.button.addEventListener('pointerleave', release)

    const key = (e: KeyboardEvent): void => {
      if (
        e.code !== 'KeyT' ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        this.flags.blocked ||
        this.flags.silenced
      ) {
        return
      }
      const target = e.target as HTMLElement | null
      if (target?.isContentEditable || target?.closest('input, textarea, select')) {
        return
      }
      if (
        this.flags.state === 'off' ||
        this.flags.state === 'error' ||
        this.flags.state === 'listening'
      ) {
        e.preventDefault()
        this.o.connect()
        return
      }
      if (this.o.settings().voicePushToTalk) {
        e.preventDefault()
        this.flags.talking = true
        this.o.talk(true)
        this.render()
      }
    }
    const keyUp = (e: KeyboardEvent): void => {
      if (e.code === 'KeyT' && this.flags.talking) {
        this.flags.talking = false
        this.o.talk(false)
        this.render()
      }
    }
    globalThis.addEventListener('keydown', key)
    globalThis.addEventListener('keyup', keyUp)
    const blur = () => {
      this.quiet()
      this.render()
    }
    const visibility = () => {
      if (document.hidden) {
        blur()
      }
    }
    globalThis.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', visibility)
    this.offKey = () => {
      globalThis.removeEventListener('keydown', key)
      globalThis.removeEventListener('keyup', keyUp)
      globalThis.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
    }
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
    if (this.flags.blocked === on) {
      return
    }
    this.flags.blocked = on
    this.root.classList.toggle('blocked', on)
    if (on) {
      this.flags.activePointer = -1
      this.quiet()
    }
    this.render()
  }

  setSilenced(on: boolean): void {
    if (this.flags.silenced === on) {
      return
    }
    this.flags.silenced = on
    if (on) {
      this.quiet()
    }
    this.render()
  }

  /** Stop transmitting (a setting change, a modal, or the match ending). */
  private quiet(): void {
    this.flags.activePointer = -1
    if (!this.flags.talking) {
      return
    }
    this.flags.talking = false
    this.o.talk(false)
  }

  get isMuted(): boolean {
    return this.flags.muted
  }

  dispose(): void {
    this.quiet()
    this.offKey()
    this.root.remove()
  }

  private renderUnavailable(): void {
    const retry = this.flags.state === 'error'
    this.button.textContent = retry ? 'RETRY VOICE' : 'CONNECT VOICE'
    let label = retry ? 'Retry voice chat' : 'Connect voice chat'
    if (this.flags.state === 'listening') {
      this.button.textContent = 'RETRY MICROPHONE'
      label = 'Retry microphone'
    }
    this.button.setAttribute('aria-label', label)
    this.button.disabled = this.flags.blocked || this.flags.silenced
    this.button.title = this.titleFor(label)
    this.status.textContent = this.flags.message || 'Connect your microphone to nearby players.'
    this.status.className =
      this.flags.state === 'listening' ? 'ow-voice-status' : 'ow-voice-status bad'
  }

  private render(): void {
    const s = this.o.settings()
    const ptt = s.voicePushToTalk
    this.root.classList.toggle(
      'ptt',
      ptt &&
        this.flags.state !== 'off' &&
        this.flags.state !== 'error' &&
        this.flags.state !== 'listening',
    )
    this.button.classList.toggle('talking', this.flags.talking && !this.flags.silenced)
    this.button.setAttribute(
      'aria-pressed',
      String(
        (this.flags.state === 'live' ||
          this.flags.state === 'standby' ||
          this.flags.state === 'connecting') &&
          (ptt ? this.flags.talking : !this.flags.muted),
      ),
    )
    if (
      this.flags.state === 'error' ||
      this.flags.state === 'off' ||
      this.flags.state === 'listening'
    ) {
      this.renderUnavailable()
      return
    }
    this.button.disabled = this.flags.blocked || this.flags.silenced
    let label = this.flags.silenced || this.flags.muted ? 'MUTED' : 'MIC ON'
    if (!this.flags.silenced && ptt) {
      label = this.flags.talking ? 'TALKING' : 'TALK'
    }
    this.button.textContent = label
    const micLabel = this.flags.muted ? 'Unmute microphone' : 'Mute microphone'
    const activeLabel = ptt ? 'Hold to talk (or press T)' : micLabel
    this.button.setAttribute('aria-label', ptt ? 'Hold to talk' : micLabel)
    this.button.title = this.titleFor(activeLabel)
    this.status.textContent = this.statusText(ptt)
    this.status.className = 'ow-voice-status'
  }

  private titleFor(active: string): string {
    if (this.flags.blocked) {
      return 'Voice controls unavailable while a menu is open'
    }
    if (this.flags.silenced) {
      return 'Microphone muted during the draw'
    }
    return active
  }

  private statusText(ptt: boolean): string {
    if (this.flags.silenced) {
      return 'muted for the draw'
    }
    if (this.flags.state === 'connecting') {
      return this.flags.message || 'connecting…'
    }
    if (this.flags.muted) {
      return 'microphone muted'
    }
    if (ptt && this.flags.talking) {
      return 'Talking'
    }
    if (!ptt) {
      return 'open mic'
    }
    const hint = matchMedia('(pointer: coarse)').matches ? 'hold TALK to talk' : 'hold T to talk'
    if (this.flags.state === 'standby') {
      return this.flags.message || `Ready · ${hint}`
    }
    return hint
  }
}
