/**
 * The Settings sheet, from the saloon and the pause menu: volumes and mono audio, captions and
 * toggle walk, vibration, reduced motion and graphics quality. Everything saves as you change it
 * (`settings.ts`).
 */
import { hapticsSupported } from '../platform/haptics.ts'
import { IOS_UA } from '../platform/native.ts'
import {
  type Graphics,
  getSettings,
  type RunFlag,
  runFlag,
  type Settings,
  setRunFlag,
  setSetting,
} from '../settings.ts'
import { microphonePicker } from '../voice/input-picker.ts'
import { addBtn, el, panelSheet, radioGroup, toggleRow } from './sheet.ts'

let uid = 0
function slider(
  parent: HTMLElement,
  label: string,
  key: 'music' | 'sfx' | 'voice' | 'voiceChatVolume',
): void {
  const id = `ow-set-${++uid}`
  const row = el('div', 'ow-set-row', parent)
  el('label', 'ow-set-label', row, label).htmlFor = id
  const input = Object.assign(el('input', 'ow-set-range', row), {
    type: 'range',
    id,
    min: '0',
    max: '100',
    step: '5',
    value: String(Math.round(getSettings()[key] * 100)),
  })
  const out = el('output', 'ow-set-value', row)
  out.htmlFor.add(id)
  const show = (): void => {
    out.textContent = `${input.value}%`
    input.style.setProperty('--ow-fill', `${input.value}%`)
  }
  show()
  input.addEventListener('input', () => {
    show()
    setSetting(key, Number(input.value) / 100)
  })
}
/** A switch kept in the run's save (reduced motion, captions, mono, toggle walk). */
function flag(parent: HTMLElement, key: RunFlag, label: string, hint: string): void {
  toggleRow(parent, { label, hint, checked: runFlag(key), onChange: (on) => setRunFlag(key, on) })
}
function settingToggle(
  parent: HTMLElement,
  key: 'silentAudio' | 'voiceChat' | 'voicePushToTalk' | 'vibration',
  o: { label: string; hint: string; disabled?: boolean },
): void {
  toggleRow(parent, {
    ...o,
    checked: getSettings()[key],
    onChange: (on) => setSetting(key, on),
  })
}
const GRAPHICS: readonly { id: Graphics; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'high', label: 'High' },
]
function graphics(parent: HTMLElement): void {
  const loaded: Settings['graphics'] = getSettings().graphics
  const box = el('div', 'ow-set-graphics', parent)
  el('b', 'ow-set-label', box, 'Graphics')
  const { sync: syncBtns } = radioGroup(box, {
    cls: 'ow-set-seg',
    itemCls: 'ow-set-seg-btn',
    ariaLabel: 'Graphics quality',
    current: loaded,
    items: GRAPHICS.map((g) => ({ ...g, title: `Set graphics quality to ${g.label}` })),
    onPick: (id) => {
      setSetting('graphics', id)
      sync()
    },
  })
  const note = el('p', 'ow-hub-note', box)
  const reload = addBtn(
    box,
    'Reload now',
    { className: 'ow-btn', title: 'Reload page to apply graphics quality' },
    () => location.reload(),
  )
  const sync = (): void => {
    const g = getSettings().graphics
    syncBtns(g)
    const changed = g !== loaded
    note.textContent = changed
      ? 'Reload to apply.'
      : 'Low runs smoother on older phones. High adds shadows.'
    reload.hidden = !changed
  }
  sync()
}
function group(parent: HTMLElement, title: string): HTMLElement {
  const sec = el('section', 'ow-set-group', parent)
  el('h3', 'ow-set-h', sec, title)
  return sec
}
/** Open the Settings sheet over `root`. */
export function openSettings(root: HTMLElement, onClose?: () => void): void {
  const lifetime = new AbortController()
  const s = panelSheet(root, {
    title: 'Settings',
    cls: 'ow-set',
    onClose: () => {
      lifetime.abort()
      onClose?.()
    },
  })
  const sound = group(s.body, 'Sound')
  slider(sound, 'Music', 'music')
  slider(sound, 'Effects', 'sfx')
  slider(sound, 'Voices', 'voice')
  flag(sound, 'mono', 'Mono audio', 'All sound in both ears.')
  if (IOS_UA.test(navigator.userAgent)) {
    const hasSession = typeof Reflect.get(navigator, 'audioSession') === 'object'
    settingToggle(sound, 'silentAudio', {
      label: 'Play on silent',
      hint: hasSession
        ? 'Keep sound when the Ring/Silent switch is on.'
        : 'This iOS version mutes web audio in silent mode. Update iOS to enable sound.',
    })
    if (!hasSession) {
      el(
        'p',
        'ow-hub-note',
        sound,
        'The Ring/Silent switch mutes web audio on this iOS version. Turn it off or update iOS.',
      )
    }
  }
  const chat = group(s.body, 'Voice chat')
  settingToggle(chat, 'voiceChat', {
    label: 'Proximity voice',
    hint: 'Hear and talk to nearby players. Off by default.',
  })
  settingToggle(chat, 'voicePushToTalk', {
    label: 'Push to talk',
    hint: 'Hold T or the TALK button. Off means an open microphone.',
  })
  slider(chat, 'Chat volume', 'voiceChatVolume')
  microphonePicker(chat, lifetime.signal)
  el('p', 'ow-hub-note', chat, 'Headphones recommended: open speakers can echo into your mic.')
  const feel = group(s.body, 'Controls')
  flag(feel, 'captions', 'Captions', 'Show sounds and speech as text.')
  flag(feel, 'toggleWalk', 'Toggle walk', 'Press once to walk, again to stop.')
  settingToggle(feel, 'vibration', {
    label: 'Vibration',
    hint: hapticsSupported()
      ? 'When you shoot or get hit. Never on the bell.'
      : 'Not available on this device.',
    disabled: !hapticsSupported(),
  })
  flag(feel, 'reducedMotion', 'Reduced motion', 'No shake, zoom or flash. Shorter kill cam.')
  graphics(group(s.body, 'Display'))
}
