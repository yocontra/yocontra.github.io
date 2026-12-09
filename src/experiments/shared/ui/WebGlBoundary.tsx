import { Component, type ErrorInfo, type ReactNode } from 'react'

/** Detects whether a WebGL / WebGL2 context can be created in the current browser or WebView. */
export function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') {
    return true
  }
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

export const WEBGL_CONTEXT_ERROR_RE = /webgl2? context/iu

export interface WebGlFallbackProps {
  title: string
  bgColor?: string
  accentColor?: string
}

/** Graceful fallback view rendered when WebGL is disabled or crashes at runtime. */
export function WebGlUnavailableFallback({
  title,
  bgColor = '#0f0c1d',
  accentColor = '#d4af37',
}: WebGlFallbackProps) {
  return (
    <section
      aria-label={`${title} 3D renderer fallback`}
      className="w-full h-full flex items-center justify-center p-6 text-center select-none"
      style={{
        background: `radial-gradient(circle at 50% 35%, #231838 0%, ${bgColor} 78%)`,
      }}
    >
      <div
        className="max-w-md rounded-2xl border px-6 py-5 shadow-2xl"
        style={{
          backgroundColor: 'rgba(18, 12, 31, 0.92)',
          borderColor: `${accentColor}66`,
          color: '#f5ead0',
        }}
      >
        <div className="text-lg font-bold tracking-wider uppercase" style={{ color: accentColor }}>
          {title}
        </div>
        <p className="mt-2 text-sm opacity-90 leading-relaxed">
          Hardware 3D acceleration is unavailable in this browser session. Enable WebGL to render
          the 3D manor scene.
        </p>
      </div>
    </section>
  )
}

interface BoundaryProps {
  title: string
  bgColor?: string
  accentColor?: string
  children: ReactNode
}

interface BoundaryState {
  failed: boolean
}

/** Error boundary catching WebGL context creation failures inside R3F `<Canvas>`. */
export class CanvasErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn(`[${this.props.title}] 3D canvas error:`, error.message, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.failed) {
      return (
        <WebGlUnavailableFallback
          title={this.props.title}
          bgColor={this.props.bgColor}
          accentColor={this.props.accentColor}
        />
      )
    }
    return this.props.children
  }
}
