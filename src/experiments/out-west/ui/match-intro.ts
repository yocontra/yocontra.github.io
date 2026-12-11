/**
 * The Bounty Hunt match intro: both wanted posters slam in, then READY once the cock beat opens
 * (10 s, or you dodge). A ghost's poster is sepia and labelled, and against a ghost or the Town
 * Outlaw there is no READY at all: nobody is stood up, so you're cocked when the posters are up.
 */
import type { Poster } from '../contract/duel.ts'
import { addBtn, button, el, swallow } from './sheet.ts'
import { posterEl } from './wanted.ts'
export interface IntroHandlers {
  ready: () => void
  flee: () => void
}
/** The match intro: your poster, his poster, and READY once the cock beat opens. */
export class MatchIntro {
  readonly root: HTMLElement
  private readonly status: HTMLElement
  private readonly readyBtn: HTMLButtonElement
  private sent = false as boolean
  /** A ghost or the Town Outlaw: no READY deadline, no dodge. */
  private readonly ai: boolean
  private readonly onReady: () => void
  private timer: ReturnType<typeof setInterval> | undefined = undefined
  constructor(parent: HTMLElement, you: Poster, them: Poster, h: IntroHandlers) {
    this.ai = them.kind !== 'human'
    this.onReady = h.ready
    this.root = el('div', 'ow-match', parent)
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-label', `Bounty Hunt against ${them.name}`)
    swallow(this.root)
    const label = this.ai ? 'Ghost duel' : 'Bounty Hunt'
    el('div', `ow-match-mode${this.ai ? ' ghost' : ''}`, this.root, label)
    const row = el('div', 'ow-match-posters', this.root)
    row.append(posterEl(you, 'you'), el('div', 'ow-match-vs', null, 'vs'), posterEl(them, 'them'))
    // against a ghost nobody needs telling there's no READY: the button just isn't there
    this.status = el('div', 'ow-match-status', this.root, this.ai ? '' : 'Get ready…')
    this.status.setAttribute('aria-live', 'polite')
    const btns = el('div', 'ow-hub-row', this.root)
    button(btns, 'Leave', h.flee)
    this.readyBtn = addBtn(btns, 'Ready', { primary: true, disabled: true }, () => {
      if (!this.sent) {
        this.acknowledgeReady()
        h.ready()
      }
    })
    this.readyBtn.hidden = this.ai
    requestAnimationFrame(() => this.root.classList.add('on'))
  }
  /** Restore accepted readiness after keyboard input or a room reconnect. */
  acknowledgeReady(): void {
    this.sent = true
    this.readyBtn.disabled = true
    this.readyBtn.textContent = 'Ready ✓'
  }
  /** The cock beat: READY is live for 10 s. */
  cock(deadline: number | null, serverOffset: number): void {
    if (this.ai) {
      // the room cocks you itself; sending it too covers an older room that still asks
      if (!this.sent) {
        this.sent = true
        this.onReady()
      }
      this.status.textContent = 'Starting…'
      return
    }
    if (!this.sent) {
      this.readyBtn.disabled = false
      this.readyBtn.focus()
    }
    clearInterval(this.timer)
    if (deadline === null) {
      return
    }
    const tick = (): void => {
      const left = Math.max(0, Math.ceil((deadline - (Date.now() + serverOffset)) / 1000))
      if (!this.sent) {
        this.status.textContent = `Press Ready: ${left}s left`
      }
    }
    tick()
    this.timer = globalThis.setInterval(tick, 250)
  }
  say(text: string): void {
    this.status.textContent = text
  }
  get readySent(): boolean {
    return this.sent
  }
  close(): void {
    clearInterval(this.timer)
    this.root.classList.remove('on')
    setTimeout(() => this.root.remove(), 300)
  }
}
