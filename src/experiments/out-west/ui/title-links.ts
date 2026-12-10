import { getHostBridge, subscribeBackPress } from '../../shared/host/bridge.ts'
import { Board } from './board.ts'
import { swallow } from './sheet.ts'

/** Credits, leaderboard, Expo links, and back-press handling on the title screen. */
export function wireTitleLinks(root: HTMLElement, title: HTMLElement): void {
  const credits = root.querySelector<HTMLElement>('.ow-credits')
  const creditsButton = root.querySelector('.ow-credits-btn')
  const showCredits = (open: boolean): void => {
    credits?.classList.toggle('on', open)
    creditsButton?.setAttribute('aria-expanded', String(open))
    if (open) {
      credits?.querySelector<HTMLButtonElement>('.ow-credits-close')?.focus()
    }
  }
  creditsButton?.addEventListener('click', (e) => {
    e.stopPropagation()
    showCredits(!credits?.classList.contains('on'))
  })
  const closeCredits = (): void => {
    showCredits(false)
    if (creditsButton instanceof HTMLElement) {
      creditsButton.focus()
    }
  }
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
    const classicLink = root.querySelector<HTMLAnchorElement>(
      'a[href="/experiments/out-west/classic/"]',
    )
    if (classicLink) {
      classicLink.setAttribute('hidden', '')
      classicLink.style.display = 'none'
      const sep = classicLink.nextElementSibling
      if (sep instanceof HTMLElement && sep.tagName === 'SPAN') {
        sep.setAttribute('hidden', '')
        sep.style.display = 'none'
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
    const openModals = [...root.querySelectorAll('.ow-menu.on, .ow-sheet.on, .ow-board.on')]
    const topModal = openModals.at(-1)
    if (!topModal) {
      return false
    }
    const closeBtn = topModal.querySelector<HTMLButtonElement>('.ow-sheet-close')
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
  // The title's background also starts the game, including after native input is ready.
  swallow(title)
}
