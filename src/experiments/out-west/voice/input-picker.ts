import { addBtn, el } from '../ui/sheet.ts'
import {
  availableMicrophones,
  getMicrophoneInput,
  onMicrophoneAccess,
  onMicrophoneInput,
  setMicrophoneInput,
} from './input-device.ts'
import { captureMicrophone } from './meeting.ts'
import './voice.css'

let uid = 0
/** Shared by both settings surfaces; only the explicit button can request microphone access. */
export function microphonePicker(parent: HTMLElement, signal: AbortSignal): void {
  if (signal.aborted) {
    return
  }
  const root = el('div', 'ow-voice-input fr-hit', parent)
  const label = el('label', '', root, 'Microphone')
  const select = Object.assign(el('select', '', root), { id: `ow-microphone-${++uid}` })
  label.htmlFor = select.id
  const choose = addBtn(root, 'Choose microphone', { className: 'ow-btn' })
  const status = el('span', '', root)
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  let revision = 0
  const refresh = async (): Promise<void> => {
    const version = ++revision
    const devices = await availableMicrophones().catch(() => null)
    if (signal.aborted || version !== revision) {
      return
    }
    select.replaceChildren(new Option('System default', ''))
    for (const [i, d] of (devices ?? []).entries()) {
      select.add(new Option(d.label || `Microphone ${i + 1}`, d.deviceId))
    }
    select.value = getMicrophoneInput()
    select.disabled = devices === null
    select.title = select.disabled
      ? 'Allow microphone access to select an input device'
      : 'Choose microphone input device'
    choose.hidden = devices !== null
    choose.disabled = !navigator.mediaDevices?.getUserMedia
    choose.title = choose.disabled
      ? 'Microphone capture is not supported in this browser'
      : 'Request microphone access to pick an input device'
    status.textContent =
      devices === null
        ? 'Allow microphone access to choose an input.'
        : 'Used for proximity voice on this device.'
  }
  select.addEventListener('change', () => setMicrophoneInput(select.value), { signal })
  select.addEventListener('focus', () => void refresh(), { signal })
  choose.addEventListener(
    'click',
    async () => {
      choose.disabled = true
      choose.title = 'Waiting for microphone permission…'
      let track: MediaStreamTrack | undefined
      try {
        track = await captureMicrophone('')
        await refresh()
      } catch (e) {
        if (!signal.aborted) {
          status.textContent = e instanceof Error ? e.message : 'Microphone could not start.'
        }
      } finally {
        track?.stop()
        if (!signal.aborted) {
          choose.disabled = false
          choose.title = 'Request microphone access to pick an input device'
        }
      }
    },
    { signal },
  )
  for (const ev of ['pointerdown', 'click']) {
    root.addEventListener(ev, (e) => e.stopPropagation(), { signal })
  }
  const changed = () => void refresh()
  const offInput = onMicrophoneInput(changed)
  const offAccess = onMicrophoneAccess(changed)
  navigator.mediaDevices?.addEventListener('devicechange', changed, { signal })
  signal.addEventListener('abort', () => {
    offInput()
    offAccess()
  })
  void refresh()
}
