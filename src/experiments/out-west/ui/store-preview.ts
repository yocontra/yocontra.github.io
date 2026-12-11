/** Preview controls use the live native scene; posters reuse the real wanted-poster component. */
import type { MeResponse } from '../contract/economy.ts'
import type { CatalogItem, ItemId, Loadout } from '../data/catalog.ts'
import { addBtn, button, el, swallow } from './sheet.ts'
import { posterEl } from './wanted.ts'
export interface PreviewDeps {
  me: () => MeResponse | null
  item?: (id: ItemId | null) => void
  rotate?: (degrees: number) => void
  sound?: (id: ItemId) => (() => void) | undefined
}
export class StorePreview {
  private readonly root: HTMLElement
  private readonly turn: HTMLButtonElement
  private readonly content: HTMLElement
  private readonly life = new AbortController()
  private stopSound: (() => void) | undefined
  private pointer: number | null = null
  private x = 0
  private selection = ''
  private readonly deps: PreviewDeps
  constructor(parent: HTMLElement, deps: PreviewDeps) {
    this.deps = deps
    this.root = el('section', 'ow-store-preview', parent)
    this.root.setAttribute('aria-label', 'Item preview')
    swallow(this.root)
    this.turn = addBtn(this.root, '', {
      className: 'ow-store-turntable',
      ariaLabel: 'Rotate preview: drag, or use left and right arrow keys',
      title: 'Drag left or right to rotate preview',
    })
    this.content = el('div', 'ow-store-preview-content', this.root)
    el('span', 'ow-store-preview-hint', this.turn, 'Drag to turn').setAttribute(
      'aria-hidden',
      'true',
    )
    const opt = { signal: this.life.signal }
    this.turn.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary || e.button !== 0 || this.pointer !== null) {
          return
        }
        e.preventDefault()
        this.pointer = e.pointerId
        this.x = e.clientX
        this.turn.setPointerCapture(e.pointerId)
      },
      opt,
    )
    this.turn.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== this.pointer) {
          return
        }
        e.preventDefault()
        this.deps.rotate?.((e.clientX - this.x) * 0.5)
        this.x = e.clientX
      },
      opt,
    )
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.turn.addEventListener(
        ev,
        (e) => {
          if (e.pointerId === this.pointer) {
            this.cancelDrag()
          }
        },
        opt,
      )
    }
    this.turn.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          e.stopPropagation()
          this.deps.rotate?.(e.key === 'ArrowLeft' ? -15 : 15)
        }
      },
      opt,
    )
    window.addEventListener('blur', () => this.cancelDrag(), opt)
  }
  private cancelDrag(): void {
    const pointer = this.pointer
    this.pointer = null
    if (pointer !== null && this.turn.hasPointerCapture(pointer)) {
      this.turn.releasePointerCapture(pointer)
    }
  }
  show(item: CatalogItem | null, loadout: Loadout, playSound = false): void {
    if (this.life.signal.aborted) {
      return
    }
    const me = this.deps.me()
    const key = JSON.stringify([
      item?.id ?? null,
      item?.slot === 'frame' ? [loadout, me?.name, me?.level, me?.prestige, me?.bounty] : null,
    ])
    if (key === this.selection) {
      if (playSound && item?.slot === 'drawSound') {
        this.replay(item.id)
      } else if (playSound && item?.slot === 'saddlebag') {
        // The native owner keeps a loaded bag, but can retry a failed selection.
        this.deps.item?.(item.id)
      }
      return
    }
    this.selection = key
    this.cancelDrag()
    this.stopSound?.()
    this.stopSound = undefined
    this.content.replaceChildren()
    this.turn.hidden = item?.slot === 'frame' || item?.slot === 'drawSound'
    this.deps.item?.(item?.id ?? null)
    if (item?.slot === 'frame') {
      const poster = {
        kind: 'human' as const,
        name: me?.name ?? 'Your gunslinger',
        level: me?.level ?? 1,
        prestige: me?.prestige ?? 0,
        bounty: me?.bounty ?? 0,
        streak: 0,
        cowardice: 0,
        loadout,
      }
      this.content.append(posterEl(poster, 'you'))
    } else if (item?.slot === 'drawSound') {
      const sample = el('div', 'ow-store-sound', this.content)
      el('h2', 'ow-hub-h', sample, item.name)
      el('p', 'ow-hub-note', sample, 'Your Bounty Hunt gunshot')
      button(sample, 'Replay', () => this.replay(item.id)).title = `Replay ${item.name} draw sound`
      if (playSound) {
        this.replay(item.id)
      }
    }
  }
  private replay(id: ItemId): void {
    if (this.life.signal.aborted) {
      return
    }
    this.stopSound?.()
    const stop = this.deps.sound?.(id)
    this.stopSound = typeof stop === 'function' ? stop : undefined
  }
  destroy(): void {
    this.cancelDrag()
    this.life.abort()
    this.stopSound?.()
    this.root.remove()
    this.deps.item?.(null)
  }
}
