import type { ReactNode } from 'react'
import { sound } from '../platform/audio.ts'
import { haptics } from '../platform/haptics.ts'

interface ButtonProps {
  readonly children: ReactNode
  readonly onPress: () => void
  readonly look?: 'main' | 'plain' | 'round'
  readonly label?: string
  readonly first?: boolean
  readonly disabled?: boolean
  readonly className?: string
  readonly quiet?: boolean
}

export function Button({
  children,
  onPress,
  look = 'plain',
  label,
  first,
  disabled,
  className = '',
  quiet,
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`sp-button sp-${look} ${className}`}
      aria-label={label}
      data-first={first ? '' : undefined}
      disabled={disabled}
      onClick={() => {
        if (!quiet) {
          sound.play('click', 0.8)
          haptics.buzz('tick')
        }
        onPress()
      }}
    >
      {children}
    </button>
  )
}

/** A card of dark wood with a brass frame. */
export function Card({
  title,
  note,
  tone = 'plain',
  wide,
  children,
}: {
  readonly title: string
  readonly note?: string
  readonly tone?: 'plain' | 'sad'
  /** Uses two columns on a low screen. */
  readonly wide?: boolean
  readonly children: ReactNode
}) {
  return (
    <div className="sp-veil">
      <section
        className="sp-card"
        data-wide={wide}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <span className="sp-corner sp-tl" />
        <span className="sp-corner sp-tr" />
        <span className="sp-corner sp-bl" />
        <span className="sp-corner sp-br" />
        <h2 data-tone={tone}>{title}</h2>
        {note ? <p className="sp-note">{note}</p> : null}
        {children}
      </section>
    </div>
  )
}

export const grouped = (v: number): string => v.toLocaleString('en-US')
