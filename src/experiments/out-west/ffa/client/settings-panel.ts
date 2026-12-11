import { getSettings, setSetting } from '../../settings.ts'
import { btn, el, h, radioGroup } from '../../ui/sheet.ts'
import { microphonePicker } from '../../voice/input-picker.ts'
import {
  ADS_SENS_RANGE,
  CONTROL_RANGE,
  FOV_RANGE,
  type FrontierSettings,
  JOY_RANGE,
  SENS_RANGE,
  type ViewMode,
} from './settings.ts'
export interface PanelHooks {
  settings: () => FrontierSettings
  onChange: (s: FrontierSettings) => void
}
const VIEW_ITEMS: readonly { id: ViewMode; label: string; title: string }[] = [
  { id: 'third', label: 'Shoulder', title: 'Switch camera view to Shoulder' },
  { id: 'first', label: 'First person', title: 'Switch camera view to First person' },
  { id: 'top', label: 'Top-down', title: 'Switch camera view to Top-down' },
]
let uid = 0

export class SettingsPanel {
  readonly el: HTMLElement
  private readonly hooks: PanelHooks
  private readonly syncViews: (v: ViewMode) => void
  private readonly lookRows: HTMLElement[] = []
  private readonly syncFns: ((s: FrontierSettings) => void)[] = []
  constructor(hooks: PanelHooks, touch: boolean, signal: AbortSignal) {
    this.hooks = hooks
    this.el = el('div', 'fr-settings')
    this.syncViews = radioGroup<ViewMode>(this.el, {
      cls: 'fr-seg',
      itemCls: 'fr-seg-btn fr-hit',
      ariaLabel: 'View',
      current: hooks.settings().view,
      items: VIEW_ITEMS,
      onPick: (v) =>
        this.change((s) => {
          s.view = v
        }),
    }).sync
    const fovRow = this.slider(
      'Field of view',
      { range: FOV_RANGE, step: 1, fmt: (v) => `${Math.round(v)}°` },
      (n, s) => {
        if (s.view === 'first') {
          s.fovFirst = n
        } else {
          s.fovThird = n
        }
      },
      (s) => (s.view === 'first' ? s.fovFirst : s.fovThird),
    )
    this.lookRows.push(
      this.slider(
        touch ? 'Look speed' : 'Mouse speed',
        { range: SENS_RANGE, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
        (n, s) => {
          if (touch) {
            s.touchSens = n
          } else {
            s.mouseSens = n
          }
        },
        (s) => (touch ? s.touchSens : s.mouseSens),
      ),
    )
    this.check('Invert look up / down', 'invertY', true)
    if (!touch) {
      this.check('Right click toggles the sights', 'adsToggle', true)
    }
    const [shoulderRow, shoulderBtn] = this.toggleRow('Shoulder', () =>
      this.change((s) => {
        s.shoulder = s.shoulder === 1 ? -1 : 1
      }),
    )
    this.syncFns.push((s) => {
      fovRow.hidden = s.view === 'top'
      for (const r of this.lookRows) {
        r.hidden = s.view === 'top'
      }
      shoulderRow.hidden = s.view !== 'third'
      shoulderBtn.textContent = s.shoulder === 1 ? 'Right' : 'Left'
      shoulderBtn.title = `Switch camera to ${s.shoulder === 1 ? 'left' : 'right'} shoulder`
    })
    if (touch) {
      el('div', 'fr-set-head', this.el, 'Touch controls')
      const [, adsModeBtn] = this.toggleRow('AIM button', () =>
        this.change((s) => {
          s.adsMode = s.adsMode === 'hold' ? 'toggle' : 'hold'
        }),
      )
      this.syncFns.push((s) => {
        adsModeBtn.textContent = s.adsMode === 'hold' ? 'Hold' : 'Toggle'
        adsModeBtn.title = `Switch AIM button to ${s.adsMode === 'hold' ? 'toggle' : 'hold'} mode`
      })
      for (const [label, key] of [
        ['Auto sprint (push the stick)', 'autoSprint'],
        ['Auto fire (crosshair on a rider)', 'autoFire'],
        ['Auto reload an empty gun', 'autoReload'],
        ['Left-handed layout', 'leftHanded'],
      ] as const) {
        this.check(label, key)
      }
      const pct = (v: number) => `${Math.round(v * 100)}%`
      for (const [label, range, key] of [
        ['Button size', CONTROL_RANGE, 'controlScale'],
        ['Stick size', JOY_RANGE, 'joyScale'],
        ['Aim look speed', ADS_SENS_RANGE, 'touchAdsSens'],
      ] as const) {
        this.slider(
          label,
          { range, step: 0.05, fmt: pct },
          (n, s) => {
            s[key] = n
          },
          (s) => s[key],
        )
      }
    }
    el('div', 'fr-set-head', this.el, 'Voice chat')
    const vc = this.rawCheck('Proximity voice (off by default)', (v) => setSetting('voiceChat', v))
    const ptt = this.rawCheck(touch ? 'Hold TALK to speak' : 'Push to talk (hold T)', (v) =>
      setSetting('voicePushToTalk', v),
    )
    const [volInp, volOut] = this.rawSlider('Voice chat volume', { min: 0, max: 1 }, 0.05, (n) =>
      setSetting('voiceChatVolume', n),
    )
    this.syncFns.push(() => {
      const voice = getSettings()
      vc.checked = voice.voiceChat
      ptt.checked = voice.voicePushToTalk
      volInp.value = String(voice.voiceChatVolume)
      volOut.textContent = `${Math.round(voice.voiceChatVolume * 100)}%`
    })
    microphonePicker(this.el, signal)
    this.sync()
  }
  private toggleRow(label: string, onClick: () => void): [HTMLElement, HTMLButtonElement] {
    const row = el('div', 'fr-set-row', this.el)
    el('span', 'fr-set-label', row, label)
    const b = btn('', { className: 'fr-seg-btn fr-hit fr-set-toggle' }, onClick)
    row.append(b)
    return [row, b]
  }
  private rawCheck(labelText: string, on: (v: boolean) => void, look = false): HTMLInputElement {
    const input = h('input', { type: 'checkbox' })
    input.addEventListener('change', () => on(input.checked))
    const row = h(
      'label',
      { className: 'fr-set-row fr-set-check fr-hit' },
      input,
      h('span', { text: labelText }),
    )
    this.el.append(row)
    if (look) {
      this.lookRows.push(row)
    }
    return input
  }
  private check(
    label: string,
    key: 'invertY' | 'adsToggle' | 'autoSprint' | 'autoFire' | 'autoReload' | 'leftHanded',
    look = false,
  ): void {
    const input = this.rawCheck(
      label,
      (v) =>
        this.change((s) => {
          s[key] = v
        }),
      look,
    )
    this.syncFns.push((s) => {
      input.checked = s[key]
    })
  }
  private rawSlider(
    label: string,
    range: { min: number; max: number },
    step: number,
    on: (n: number) => void,
  ): [HTMLInputElement, HTMLOutputElement, HTMLElement] {
    const id = `fr-set-${++uid}`
    const input = h('input', {
      type: 'range',
      id,
      className: 'fr-hit',
      props: { min: String(range.min), max: String(range.max), step: String(step) },
    })
    const out = h('output', { className: 'fr-set-value' })
    out.htmlFor.add(id)
    input.addEventListener('input', () => on(Number(input.value)))
    const row = h(
      'div',
      { className: 'fr-set-row fr-set-slider' },
      h('label', { className: 'fr-set-label', text: label, props: { htmlFor: id } }),
      input,
      out,
    )
    this.el.append(row)
    return [input, out, row]
  }
  private slider(
    label: string,
    opts: { range: { min: number; max: number }; step: number; fmt: (v: number) => string },
    set: (n: number, s: FrontierSettings) => void,
    get: (s: FrontierSettings) => number,
  ): HTMLElement {
    const [inp, out, row] = this.rawSlider(label, opts.range, opts.step, (n) =>
      this.change((s) => set(n, s)),
    )
    this.syncFns.push((s) => {
      const v = get(s)
      inp.value = String(v)
      out.textContent = opts.fmt(v)
    })
    return row
  }
  private change(fn: (s: FrontierSettings) => void): void {
    const s = this.hooks.settings()
    fn(s)
    this.hooks.onChange(s)
    this.sync()
  }
  sync(): void {
    const s = this.hooks.settings()
    this.syncViews(s.view)
    for (const fn of this.syncFns) {
      fn(s)
    }
  }
}
