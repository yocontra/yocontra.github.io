// Full-screen menu shell shared by the HUD modals.
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'

export type OverlayTone = 'neutral' | 'danger' | 'victory'

const TONE_CLASS: Record<OverlayTone, string> = {
  neutral: 'bg-[#07050b]/80 backdrop-blur-[2px]',
  danger: 'bg-[#1a050b]/84 backdrop-blur-[2px]',
  victory: 'bg-[#071715]/84 backdrop-blur-[2px]',
}

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return false
  const style = window.getComputedStyle(el)
  return style.visibility !== 'hidden' && style.display !== 'none' && !el.closest('[inert]')
}

function getActiveTvScope(): HTMLElement | null {
  const scopes = Array.from(document.querySelectorAll<HTMLElement>('[data-tv-scope]')).filter(
    isVisible,
  )
  return scopes.length ? scopes[scopes.length - 1] : null
}

/**
 * Auto-focuses the primary action button inside an overlay on mount and enables
 * D-pad arrow key focus navigation across focusable controls while cooperating
 * with `tv.tsx` (`useTvFocusRover`, `useTvModalStack`, and `TvScrollArea`).
 */
function useOverlayFocusNavigation(
  containerRef: RefObject<HTMLElement | null>,
  autoFocus = true,
): void {
  useEffect(() => {
    const container = containerRef.current
    if (autoFocus && container) {
      const activeScope = getActiveTvScope()
      const isBlockedByExternalScope =
        activeScope != null && !container.contains(activeScope) && !activeScope.contains(container)
      const active = document.activeElement
      const alreadyFocusedInside =
        active instanceof HTMLElement && active !== document.body && container.contains(active)
      if (!isBlockedByExternalScope && !alreadyFocusedInside) {
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>('button:not([disabled]), [data-tv-focusable]'),
        )
        const target =
          container.querySelector<HTMLElement>('[data-testid="start-button"]') ??
          focusables.find(isVisible) ??
          focusables[0]
        target?.focus()
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const currentContainer = containerRef.current
      if (!currentContainer) return
      const isDown = e.key === 'ArrowDown' || e.code === 'ArrowDown'
      const isUp = e.key === 'ArrowUp' || e.code === 'ArrowUp'
      const isRight = e.key === 'ArrowRight' || e.code === 'ArrowRight'
      const isLeft = e.key === 'ArrowLeft' || e.code === 'ArrowLeft'
      if (!isDown && !isUp && !isRight && !isLeft) return

      const activeScope = getActiveTvScope()
      if (
        activeScope != null &&
        !currentContainer.contains(activeScope) &&
        !activeScope.contains(currentContainer)
      ) {
        return
      }
      const active = document.activeElement
      if (
        active &&
        active !== document.body &&
        !(active instanceof HTMLCanvasElement) &&
        !currentContainer.contains(active)
      ) {
        return
      }

      const scopeRoot =
        activeScope != null && currentContainer.contains(activeScope)
          ? activeScope
          : currentContainer
      const items = Array.from(
        scopeRoot.querySelectorAll<HTMLElement>('button:not([disabled]), [data-tv-focusable]'),
      ).filter(isVisible)
      if (!items.length) return

      const isRtl =
        typeof window.getComputedStyle === 'function'
          ? window.getComputedStyle(scopeRoot).direction === 'rtl'
          : (document.documentElement?.dir || '').toLowerCase() === 'rtl'
      const isNext = isDown || (isRtl ? isLeft : isRight)
      const index = active instanceof HTMLElement ? items.indexOf(active) : -1
      const step = isNext ? 1 : -1
      const next = index < 0 ? items[0] : items[(index + step + items.length) % items.length]
      e.preventDefault()
      next.focus()
      next.scrollIntoView({ block: 'nearest' })
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [containerRef, autoFocus])
}

export interface MenuOverlayProps {
  children: ReactNode
  tone?: OverlayTone
  zIndex?: number
  autoFocus?: boolean
  maxWidthClass?: string
}

/**
 * A highly resilient menu wrapper that statically decouples scrolling from flexbox alignment.
 * It strictly avoids the clipping bug on mobile by preventing flex justify-center from being assigned
 * to the overflow-y-auto boundary. Plugs seamlessly into the AI's generation workflows.
 * The inner children should provide their own box styling (e.g., w-full max-w-md bg-slate-900 rounded).
 *
 * Kept as a `zIndex`-positioned `<div role="dialog" aria-modal="true" data-game-modal="true">`
 * rather than a top-layer `showModal()` `<dialog>`, so custom settings panels,
 * confirmation `div`s, or toasts with a higher `zIndex` can still stack above
 * `MenuOverlay` without being trapped underneath the browser top layer.
 */
export function MenuOverlay({
  children,
  tone = 'neutral',
  zIndex = 40,
  autoFocus = true,
  maxWidthClass = 'max-w-md',
}: MenuOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const fallbackTitleId = useId()
  const [titleId, setTitleId] = useState<string | undefined>(undefined)
  useOverlayFocusNavigation(containerRef, autoFocus)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const heading = container.querySelector<HTMLElement>('h1, h2, h3, [role="heading"]')
    if (heading && heading.textContent?.trim()) {
      if (!heading.id) {
        heading.id = fallbackTitleId
      }
      setTitleId(heading.id)
    } else {
      setTitleId(undefined)
    }
  }, [children, fallbackTitleId])

  useLayoutEffect(() => {
    const previousActive =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null
    return () => {
      if (previousActive && previousActive.isConnected) {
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
        className="min-h-full flex flex-col items-center"
        style={{
          paddingTop: 'max(12px, env(safe-area-inset-top, 0px))',
          paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
          paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
        }}
      >
        <div className={`m-auto w-full ${maxWidthClass} flex flex-col items-center`}>
          {children}
        </div>
      </div>
    </div>
  )
}
