import { readJson, writeJson } from '../../platform/bridge.ts'
export type ViewMode = 'third' | 'first' | 'top'
export interface FrontierSettings {
  view: ViewMode
  fovThird: number
  fovFirst: number
  mouseSens: number
  touchSens: number
  touchAdsSens: number
  invertY: boolean
  shoulder: 1 | -1
  adsToggle: boolean
  adsMode: 'hold' | 'toggle'
  autoSprint: boolean
  autoFire: boolean
  autoReload: boolean
  leftHanded: boolean
  controlScale: number
  joyScale: number
}
export const FOV_RANGE = { min: 60, max: 95 } as const
export const SENS_RANGE = { min: 0.3, max: 3 } as const
export const ADS_SENS_RANGE = { min: 0.35, max: 1.25 } as const
export const CONTROL_RANGE = { min: 0.8, max: 1.35 } as const
export const JOY_RANGE = { min: 0.8, max: 1.4 } as const
export const DEFAULTS: FrontierSettings = {
  view: 'third',
  fovThird: 72,
  fovFirst: 80,
  mouseSens: 1,
  touchSens: 1,
  touchAdsSens: 0.8,
  invertY: false,
  shoulder: 1,
  adsToggle: false,
  adsMode: 'hold',
  autoSprint: true,
  autoFire: false,
  autoReload: true,
  leftHanded: false,
  controlScale: 1,
  joyScale: 1,
}
const KEY = 'ow.frontier.settings.v1'
const VIEWS: readonly ViewMode[] = ['third', 'first', 'top']
const isView = (v: unknown): v is ViewMode => VIEWS.includes(v as ViewMode)
const clamp = (v: unknown, range: { min: number; max: number }, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(range.max, Math.max(range.min, v)) : d
export function readStorage(key: string): Record<string, unknown> {
  const parsed = readJson<unknown>(key, null)
  return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
}
export const writeStorage = (key: string, value: unknown): void => writeJson(key, value)
export function loadSettings(search = globalThis.location?.search ?? ''): FrontierSettings {
  const r = readStorage(KEY)
  const s: FrontierSettings = {
    view: isView(r.view) ? r.view : DEFAULTS.view,
    fovThird: clamp(r.fovThird, FOV_RANGE, DEFAULTS.fovThird),
    fovFirst: clamp(r.fovFirst, FOV_RANGE, DEFAULTS.fovFirst),
    mouseSens: clamp(r.mouseSens, SENS_RANGE, DEFAULTS.mouseSens),
    touchSens: clamp(r.touchSens, SENS_RANGE, DEFAULTS.touchSens),
    touchAdsSens: clamp(r.touchAdsSens, ADS_SENS_RANGE, DEFAULTS.touchAdsSens),
    invertY: r.invertY === true,
    shoulder: r.shoulder === -1 ? -1 : 1,
    adsToggle: r.adsToggle === true,
    adsMode: r.adsMode === 'toggle' ? 'toggle' : 'hold',
    autoSprint: r.autoSprint !== false,
    autoFire: r.autoFire === true,
    autoReload: r.autoReload !== false,
    leftHanded: r.leftHanded === true,
    controlScale: clamp(r.controlScale, CONTROL_RANGE, DEFAULTS.controlScale),
    joyScale: clamp(r.joyScale, JOY_RANGE, DEFAULTS.joyScale),
  }
  const q = new URLSearchParams(search).get('view')
  if (isView(q)) {
    s.view = q
  }
  return s
}
export const saveSettings = (s: FrontierSettings): void => writeStorage(KEY, s)
