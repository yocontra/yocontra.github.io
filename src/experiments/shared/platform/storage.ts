import { useCallback, useEffect, useState } from 'react'
import { getHostBridge, subscribeStorageHydrate } from '../host/bridge.ts'

export interface LegacyRunData {
  readonly level: number
  readonly score: number
}

export interface GameSaveStoreConfig<TSave> {
  readonly key: string
  readonly legacyKey?: string
  readonly version: number
  createDefault: () => TSave
  validate: (raw: unknown) => TSave
  migrateLegacy?: (legacy: LegacyRunData) => TSave
}

export interface GameSaveStore<TSave> {
  load: () => TSave
  save: (next: TSave) => TSave
  update: (updater: (prev: TSave) => TSave) => TSave
  reset: () => TSave
  subscribe: (listener: (next: TSave) => void) => () => void
}

function parseLegacyRun(raw: string): LegacyRunData | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') {
      return null
    }
    const record = parsed as { level?: unknown; score?: unknown }
    const level =
      typeof record.level === 'number' && Number.isFinite(record.level)
        ? Math.max(1, Math.floor(record.level))
        : 1
    const score =
      typeof record.score === 'number' && Number.isFinite(record.score)
        ? Math.max(0, Math.floor(record.score))
        : 0
    return { level, score }
  } catch {
    return null
  }
}

/**
 * Creates a validated, host-bridge-backed persistent save store with optional
 * one-way migration from a legacy v1 run key.
 */
export function createGameSaveStore<TSave>(
  config: GameSaveStoreConfig<TSave>,
): GameSaveStore<TSave> {
  const listeners = new Set<(next: TSave) => void>()

  const notify = (value: TSave): void => {
    for (const listener of listeners) {
      listener(value)
    }
  }

  const writeRaw = (value: TSave): TSave => {
    const validated = config.validate(value)
    try {
      getHostBridge().storage.setItem(config.key, JSON.stringify(validated))
    } catch {
      // Ignore serialization errors.
    }
    notify(validated)
    return validated
  }

  const load = (): TSave => {
    const storage = getHostBridge().storage
    const raw = storage.getItem(config.key)
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as unknown
        return config.validate(parsed)
      } catch {
        return config.createDefault()
      }
    }
    if (config.legacyKey && config.migrateLegacy) {
      const legacyRaw = storage.getItem(config.legacyKey)
      if (legacyRaw) {
        const legacy = parseLegacyRun(legacyRaw)
        if (legacy) {
          const migrated = config.validate(config.migrateLegacy(legacy))
          try {
            storage.setItem(config.key, JSON.stringify(migrated))
          } catch {
            // Ignore write failure during migration; validated state still returns.
          }
          return migrated
        }
      }
    }
    return config.createDefault()
  }

  const save = (next: TSave): TSave => writeRaw(next)

  const update = (updater: (prev: TSave) => TSave): TSave => {
    const current = load()
    return writeRaw(updater(current))
  }

  const reset = (): TSave => {
    getHostBridge().storage.removeItem(config.key)
    const fresh = config.createDefault()
    notify(fresh)
    return fresh
  }

  const subscribe = (listener: (next: TSave) => void): (() => void) => {
    listeners.add(listener)
    const offHydrate = subscribeStorageHydrate((keys) => {
      if (keys.includes(config.key) || (config.legacyKey && keys.includes(config.legacyKey))) {
        listener(load())
      }
    })
    return () => {
      listeners.delete(listener)
      offHydrate()
    }
  }

  return { load, save, update, reset, subscribe }
}

/** React hook binding a component tree to a `GameSaveStore`. */
export function useGameSave<TSave>(
  store: GameSaveStore<TSave>,
): [TSave, (updater: TSave | ((prev: TSave) => TSave)) => void, () => void] {
  const [state, setState] = useState<TSave>(() => store.load())

  useEffect(() => store.subscribe(setState), [store])

  const updateState = useCallback(
    (updater: TSave | ((prev: TSave) => TSave)) => {
      if (typeof updater === 'function') {
        store.update(updater as (prev: TSave) => TSave)
      } else {
        store.save(updater)
      }
    },
    [store],
  )

  const resetState = useCallback(() => {
    store.reset()
  }, [store])

  return [state, updateState, resetState]
}
