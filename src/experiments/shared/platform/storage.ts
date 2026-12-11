import { useCallback, useEffect, useState } from 'react'
import { getHostBridge, subscribeStorageHydrate } from '../host/bridge.ts'
import { asRecord, clampInt } from '../utils/validate.ts'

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
    const rec = asRecord(JSON.parse(raw))
    return rec
      ? {
          level: clampInt(rec.level, 1, 9999, 1),
          score: clampInt(rec.score, 0, 1e9, 0),
        }
      : null
  } catch {
    return null
  }
}

function trySetStorage(key: string, value: unknown): void {
  try {
    getHostBridge().storage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota or serialization failures.
  }
}

/** Validated, host-bridge-backed persistent save store with optional v1 migration. */
export function createGameSaveStore<TSave>(
  config: GameSaveStoreConfig<TSave>,
): GameSaveStore<TSave> {
  const listeners = new Set<(next: TSave) => void>()
  const notify = (v: TSave): void => {
    for (const fn of listeners) {
      fn(v)
    }
  }
  const writeRaw = (value: TSave): TSave => {
    const validated = config.validate(value)
    trySetStorage(config.key, validated)
    notify(validated)
    return validated
  }
  const load = (): TSave => {
    const storage = getHostBridge().storage
    const raw = storage.getItem(config.key)
    if (raw) {
      try {
        return config.validate(JSON.parse(raw))
      } catch {
        return config.createDefault()
      }
    }
    const legacyRaw =
      config.legacyKey && config.migrateLegacy ? storage.getItem(config.legacyKey) : null
    const legacy = legacyRaw ? parseLegacyRun(legacyRaw) : null
    if (legacy && config.migrateLegacy) {
      const migrated = config.validate(config.migrateLegacy(legacy))
      trySetStorage(config.key, migrated)
      return migrated
    }
    return config.createDefault()
  }

  return {
    load,
    save: writeRaw,
    update: (updater) => writeRaw(updater(load())),
    reset: () => {
      getHostBridge().storage.removeItem(config.key)
      const fresh = config.createDefault()
      notify(fresh)
      return fresh
    },
    subscribe(listener) {
      listeners.add(listener)
      const off = subscribeStorageHydrate((keys) => {
        if (keys.includes(config.key) || (config.legacyKey && keys.includes(config.legacyKey))) {
          listener(load())
        }
      })
      return () => {
        listeners.delete(listener)
        off()
      }
    },
  }
}

/** React hook binding a component tree to a `GameSaveStore`. */
export function useGameSave<TSave>(
  store: GameSaveStore<TSave>,
): [TSave, (updater: TSave | ((prev: TSave) => TSave)) => void, () => void] {
  const [state, setState] = useState<TSave>(() => store.load())
  useEffect(() => store.subscribe(setState), [store])
  const updateState = useCallback(
    (updater: TSave | ((prev: TSave) => TSave)) =>
      typeof updater === 'function'
        ? store.update(updater as (prev: TSave) => TSave)
        : store.save(updater),
    [store],
  )
  const resetState = useCallback(() => {
    store.reset()
  }, [store])
  return [state, updateState, resetState]
}
