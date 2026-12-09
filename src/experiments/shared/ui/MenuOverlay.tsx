import {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

export type OverlayTone = 'neutral' | 'danger' | 'victory'

const TONE_CLASS: Record<OverlayTone, string> = {
  neutral: 'bg-[#080510]/78 backdrop-blur-[4px]',
  danger: 'bg-[#1a060e]/82 backdrop-blur-[4px]',
  victory: 'bg-[#0b0d1b]/80 backdrop-blur-[4px]',
}

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) {
    return false
  }
  const style = globalThis.getComputedStyle(el)
  return style.visibility !== 'hidden' && style.display !== 'none' && !el.closest('[inert]')
}

function resolveArrowDirection(event: KeyboardEvent): 'next' | 'prev' | null {
  const isDown = event.key === 'ArrowDown' || event.code === 'ArrowDown'
  const isUp = event.key === 'ArrowUp' || event.code === 'ArrowUp'
  const isRight = event.key === 'ArrowRight' || event.code === 'ArrowRight'
  const isLeft = event.key === 'ArrowLeft' || event.code === 'ArrowLeft'
  if (isDown || isRight) {
    return 'next'
  }
  if (isUp || isLeft) {
    return 'prev'
  }
  return null
}

function enabledButtons(container: HTMLElement): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll<HTMLButtonElement>('button')).filter(
    (btn) => !btn.disabled,
  )
}

function focusInitialOverlayButton(container: HTMLElement): void {
  const active = document.activeElement
  const alreadyFocusedInside =
    active instanceof HTMLElement && active !== document.body && container.contains(active)
  if (alreadyFocusedInside) {
    return
  }
  const focusables = enabledButtons(container)
  const target =
    container.querySelector<HTMLElement>('[data-testid="start-button"]') ??
    focusables.find(isVisible) ??
    focusables[0]
  target?.focus()
}

function isFocusInsideOrIgnored(container: HTMLElement, active: Element | null): boolean {
  if (!active || active === document.body || active instanceof HTMLCanvasElement) {
    return true
  }
  return container.contains(active)
}

function stepOverlayFocus(container: HTMLElement, event: KeyboardEvent): void {
  if (event.defaultPrevented) {
    return
  }
  const dir = resolveArrowDirection(event)
  if (!dir) {
    return
  }
  const active = document.activeElement
  if (!isFocusInsideOrIgnored(container, active)) {
    return
  }
  const items = enabledButtons(container).filter(isVisible)
  if (items.length === 0) {
    return
  }
  const index = active instanceof HTMLButtonElement ? items.indexOf(active) : -1
  const step = dir === 'next' ? 1 : -1
  const next = index < 0 ? items[0] : items[(index + step + items.length) % items.length]
  if (!next) {
    return
  }
  event.preventDefault()
  next.focus()
  next.scrollIntoView({ block: 'nearest' })
}

/**
 * Auto-focuses the primary action button inside an overlay on mount and enables
 * arrow-key focus navigation across its enabled buttons.
 */
function useOverlayFocusNavigation(
  containerRef: RefObject<HTMLElement | null>,
  autoFocus = true,
): void {
  useEffect(() => {
    const container = containerRef.current
    if (autoFocus && container) {
      focusInitialOverlayButton(container)
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      const currentContainer = containerRef.current
      if (currentContainer) {
        stepOverlayFocus(currentContainer, event)
      }
    }

    globalThis.addEventListener('keydown', handleKeyDown)
    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
    }
  }, [containerRef, autoFocus])
}

export interface MenuOverlayProps {
  children: ReactNode
  tone?: OverlayTone
  zIndex?: number
  autoFocus?: boolean
  maxWidthClass?: string
  innerPaddingClass?: string
}

/**
 * Resilient full-screen menu dialog shell that decouples scrolling from vertical
 * centering, supports safe-area insets from both CSS env() and Expo native hosts,
 * and restores focus when dismissed.
 */
export function MenuOverlay({
  children,
  tone = 'neutral',
  zIndex = 40,
  autoFocus = true,
  maxWidthClass = 'max-w-[448px] sm:max-w-[508px]',
  innerPaddingClass = 'p-3 sm:p-5 md:p-6',
}: MenuOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const fallbackTitleId = useId()
  const [titleId, setTitleId] = useState<string | undefined>(undefined)
  useOverlayFocusNavigation(containerRef, autoFocus)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }
    const heading = container.querySelector<HTMLElement>('h1, h2, h3, [role="heading"]')
    if (heading?.textContent?.trim()) {
      if (!heading.id) {
        heading.id = fallbackTitleId
      }
      if (titleId !== heading.id) {
        setTitleId(heading.id)
      }
    } else if (titleId !== undefined) {
      setTitleId(undefined)
    }
  })

  useLayoutEffect(() => {
    const previousActive =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null
    return () => {
      if (previousActive?.isConnected) {
        previousActive.focus()
      }
    }
  }, [])

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : 'Game menu'}
      data-overlay-container=""
      data-game-modal="true"
      className={`absolute inset-0 ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}
      style={{ zIndex }}
    >
      <div
        className={`min-h-full flex flex-col items-center ${innerPaddingClass}`}
        style={{
          paddingTop: 'max(12px, var(--game-safe-top, env(safe-area-inset-top, 0px)))',
          paddingRight: 'max(12px, var(--game-safe-right, env(safe-area-inset-right, 0px)))',
          paddingBottom: 'max(12px, var(--game-safe-bottom, env(safe-area-inset-bottom, 0px)))',
          paddingLeft: 'max(12px, var(--game-safe-left, env(safe-area-inset-left, 0px)))',
        }}
      >
        <div className={`m-auto w-full ${maxWidthClass} flex flex-col items-center`}>
          {children}
        </div>
      </div>
    </div>
  )
}
