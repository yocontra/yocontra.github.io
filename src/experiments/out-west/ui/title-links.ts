import { getHostBridge, subscribeBackPress } from '../../shared/host/bridge.ts'
import { Board } from './board.ts'
import { swallow } from './sheet.ts'
/** Credits, leaderboard, Expo links, and back-press handling on the title screen. */
export function wireTitleLinks(root: HTMLElement, title: HTMLElement): void {
  const credits = root.querySelector<HTMLElement>('.ow-credits')
  const creditsBtn = root.querySelector('.ow-credits-btn')
  const showCredits = (open: boolean): void => {
    credits?.classList.toggle('on', open)
    creditsBtn?.setAttribute('aria-expanded', String(open))
    if (open) {
      credits?.querySelector<HTMLButtonElement>('.ow-credits-close')?.focus()
    }
  }
  const closeCredits = (): void => {
    showCredits(false)
    if (creditsBtn instanceof HTMLElement) {
      creditsBtn.focus()
    }
  }
  creditsBtn?.addEventListener('click', (e) => {
    e.stopPropagation()
    showCredits(!credits?.classList.contains('on'))
  })
  credits?.querySelector('.ow-credits-close')?.addEventListener('click', closeCredits)
  title.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && credits?.classList.contains('on')) {
      e.stopPropagation()
      closeCredits()
    }
  })
  let board: Board | null = null
  root.querySelector('.ow-board-btn')?.addEventListener('click', (e) => {
    e.stopPropagation()
    board ??= new Board(root)
    board.open()
  })
  if (getHostBridge().kind !== 'web') {
    const classic = root.querySelector<HTMLAnchorElement>(
      'a[href="/experiments/out-west/classic/"]',
    )
    if (classic) {
      const sep = classic.nextElementSibling
      for (const node of [
        classic,
        sep instanceof HTMLElement && sep.tagName === 'SPAN' ? sep : null,
      ]) {
        if (node) {
          node.setAttribute('hidden', '')
          node.style.display = 'none'
        }
      }
    }
    root
      .querySelector<HTMLAnchorElement>('a[href="/experiments/out-west/3d/CREDITS.md"]')
      ?.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
        getHostBridge().openExternal(
          new URL('/experiments/out-west/3d/CREDITS.md', location.href).toString(),
        )
      })
  }
  subscribeBackPress(() => {
    if (credits?.classList.contains('on')) {
      closeCredits()
      return true
    }
    const top = [...root.querySelectorAll('.ow-menu.on, .ow-sheet.on, .ow-board.on')].at(-1)
    if (!top) {
      return false
    }
    const closeBtn = top.querySelector<HTMLButtonElement>('.ow-sheet-close')
    if (closeBtn) {
      closeBtn.click()
      return true
    }
    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    )
    return true
  })
  swallow(title)
}
