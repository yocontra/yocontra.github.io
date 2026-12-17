import { describe, expect, it } from 'bun:test'
import {
  installStandaloneViewportSync,
  type ViewportSyncDocument,
  type ViewportSyncWindow,
} from '../src/experiments/shared/platform/viewportSync.ts'

function createMockViewportEnv() {
  const winListeners = new Map<string, Set<EventListener>>()
  const vvListeners = new Map<string, Set<EventListener>>()
  const docListeners = new Map<string, Set<EventListener>>()
  let scrollCalls = 0
  let dispatchedResizes = 0

  const doc: ViewportSyncDocument = {
    documentElement: { scrollTop: 42, scrollLeft: 0 },
    body: { scrollTop: 18, scrollLeft: 5 },
    visibilityState: 'visible',
    addEventListener(type, listener, options) {
      const fn = typeof listener === 'function' ? listener : listener.handleEvent.bind(listener)
      const set = docListeners.get(type) ?? new Set<EventListener>()
      set.add(fn)
      docListeners.set(type, set)
      options?.signal?.addEventListener('abort', () => set.delete(fn))
    },
  }

  const win: ViewportSyncWindow & {
    innerWidth: number
    innerHeight: number
    scrollX: number
    scrollY: number
  } = {
    innerWidth: 466,
    innerHeight: 678,
    scrollX: 0,
    scrollY: 59,
    visualViewport: {
      addEventListener(type, listener, options) {
        const fn = typeof listener === 'function' ? listener : listener.handleEvent.bind(listener)
        const set = vvListeners.get(type) ?? new Set<EventListener>()
        set.add(fn)
        vvListeners.set(type, set)
        options?.signal?.addEventListener('abort', () => set.delete(fn))
      },
    },
    scrollTo(x, y) {
      scrollCalls += 1
      win.scrollX = x
      win.scrollY = y
    },
    dispatchEvent(event) {
      if (event.type === 'resize') {
        dispatchedResizes += 1
      }
      for (const fn of winListeners.get(event.type) ?? []) {
        fn(event)
      }
      return true
    },
    addEventListener(type, listener, options) {
      const fn = typeof listener === 'function' ? listener : listener.handleEvent.bind(listener)
      const set = winListeners.get(type) ?? new Set<EventListener>()
      set.add(fn)
      winListeners.set(type, set)
      options?.signal?.addEventListener('abort', () => set.delete(fn))
    },
  }

  return {
    win,
    doc,
    getScrollCalls: () => scrollCalls,
    getDispatchedResizes: () => dispatchedResizes,
    emitWin: (type: string) => {
      for (const fn of winListeners.get(type) ?? []) {
        fn(new Event(type))
      }
    },
    emitVv: (type: string) => {
      for (const fn of vvListeners.get(type) ?? []) {
        fn(new Event(type))
      }
    },
    emitDoc: (type: string, event = new Event(type, { cancelable: true })) => {
      for (const fn of docListeners.get(type) ?? []) {
        fn(event)
      }
      return event
    },
    listenerCounts: () =>
      [...winListeners.values(), ...vvListeners.values(), ...docListeners.values()].reduce(
        (sum, s) => sum + s.size,
        0,
      ),
  }
}

describe('standalone PWA viewport sync', () => {
  it('clears root scroll offsets on init and visualViewport scroll', () => {
    const env = createMockViewportEnv()
    const dispose = installStandaloneViewportSync(env.win, env.doc)

    expect(env.getScrollCalls()).toBe(1)
    expect(env.win.scrollY).toBe(0)
    expect(env.doc.documentElement.scrollTop).toBe(0)
    expect(env.doc.body?.scrollTop).toBe(0)
    expect(env.doc.body?.scrollLeft).toBe(0)

    env.win.scrollY = 48
    env.doc.documentElement.scrollTop = 20
    env.emitVv('scroll')

    expect(env.getScrollCalls()).toBe(2)
    expect(env.win.scrollY).toBe(0)
    expect(env.doc.documentElement.scrollTop).toBe(0)
    dispose()
    expect(env.listenerCounts()).toBe(0)
  })

  it('prevents iOS pinch-zoom and double-tap zoom gestures', () => {
    const env = createMockViewportEnv()
    const dispose = installStandaloneViewportSync(env.win, env.doc)

    for (const evName of ['gesturestart', 'gesturechange', 'dblclick']) {
      const ev = env.emitDoc(evName)
      expect(ev.defaultPrevented).toBe(true)
    }
    dispose()
  })

  it('re-dispatches resize when dimensions change late after orientationchange/fold', async () => {
    const env = createMockViewportEnv()
    const dispose = installStandaloneViewportSync(env.win, env.doc)

    env.win.innerWidth = 951
    env.win.innerHeight = 669
    env.emitWin('orientationchange')

    await new Promise((r) => setTimeout(r, 200))
    expect(env.getDispatchedResizes()).toBeGreaterThanOrEqual(1)
    dispose()
  })
})
