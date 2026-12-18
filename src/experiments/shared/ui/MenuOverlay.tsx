import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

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
  const s = globalThis.getComputedStyle(el)
  return s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[inert]')
}

const enabledButtons = (root: HTMLElement): HTMLButtonElement[] =>
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).filter((b) => !b.disabled)

const ARROW_DIR = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as const

function stepOverlayFocus(container: HTMLElement, event: KeyboardEvent): void {
  if (event.defaultPrevented) {
    return
  }
  const dir =
    ARROW_DIR[event.key as keyof typeof ARROW_DIR] ??
    ARROW_DIR[event.code as keyof typeof ARROW_DIR] ??
    0
  if (!dir) {
    return
  }
  const active = document.activeElement
  if (
    active &&
    active !== document.body &&
    !(active instanceof HTMLCanvasElement) &&
    !container.contains(active)
  ) {
    return
  }
  const items = enabledButtons(container).filter(isVisible)
  if (items.length === 0) {
    return
  }
  const index = active instanceof HTMLButtonElement ? items.indexOf(active) : -1
  const next = index < 0 ? items[0] : items[(index + dir + items.length) % items.length]
  if (next) {
    event.preventDefault()
    next.focus()
    next.scrollIntoView({ block: 'nearest' })
  }
}

export interface MenuOverlayProps {
  children: ReactNode
  tone?: OverlayTone
  zIndex?: number
  autoFocus?: boolean
  maxWidthClass?: string
  innerPaddingClass?: string
}

/** Safe-area-aware full-screen menu overlay with arrow-key navigation and focus restoration. */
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

  useEffect(() => {
    const c = containerRef.current
    if (autoFocus && c) {
      const active = document.activeElement
      if (!(active instanceof HTMLElement && active !== document.body && c.contains(active))) {
        const focusables = enabledButtons(c)
        const target =
          c.querySelector<HTMLElement>('[data-testid="start-button"]') ??
          focusables.find(isVisible) ??
          focusables[0]
        target?.focus()
      }
    }
    const onKey = (e: KeyboardEvent): void => {
      if (containerRef.current) {
        stepOverlayFocus(containerRef.current, e)
      }
    }
    globalThis.addEventListener('keydown', onKey)
    return () => globalThis.removeEventListener('keydown', onKey)
  }, [autoFocus])

  useLayoutEffect(() => {
    const heading = containerRef.current?.querySelector<HTMLElement>('h1, h2, h3, [role="heading"]')
    const text = heading?.textContent?.trim()
    if (heading && text) {
      heading.id ||= fallbackTitleId
      if (titleId !== heading.id) {
        setTitleId(heading.id)
      }
    } else if (titleId !== undefined) {
      setTitleId(undefined)
    }
  })

  useLayoutEffect(() => {
    const prev =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null
    return () => {
      if (prev?.isConnected) {
        prev.focus()
      }
    }
  }, [])

  const safeX =
    'max(12px, var(--game-safe-left, env(safe-area-inset-left, 0px)), var(--game-safe-right, env(safe-area-inset-right, 0px)))'
  const safeT = 'max(12px, var(--game-safe-top, env(safe-area-inset-top, 0px)))'
  const safeB = 'max(12px, var(--game-safe-bottom, env(safe-area-inset-bottom, 0px)))'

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
        className={`box-border min-h-full w-full flex flex-col items-center ${innerPaddingClass}`}
        style={{
          paddingTop: safeT,
          paddingRight: safeX,
          paddingBottom: safeB,
          paddingLeft: safeX,
        }}
      >
        <div className={`m-auto w-full ${maxWidthClass} flex flex-col items-center`}>
          {children}
        </div>
      </div>
    </div>
  )
}
