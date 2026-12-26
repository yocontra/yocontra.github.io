import { sound } from '../platform/audio.ts'
import { director } from '../platform/director.ts'
import { useFirstFocus } from '../platform/input.ts'
import { type SpectralSettings, saveStore } from '../platform/save.ts'
import { Button, Card } from './kit.tsx'
import { useSave } from './useSave.ts'

const DIFFICULTY = ['Calm', 'Normal', 'Fierce'] as const

const change = (part: Partial<SpectralSettings>) =>
  saveStore.update((s) => ({ ...s, settings: { ...s.settings, ...part } }))

function Amount({
  name,
  value,
  onChange,
}: {
  readonly name: string
  readonly value: number
  readonly onChange: (v: number) => void
}) {
  return (
    <label className="sp-row">
      <span>{name}</span>
      <input
        type="range"
        min={0}
        max={10}
        step={1}
        value={value}
        style={{ '--at': `${value * 10}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

function Pick({
  name,
  value,
  onPress,
}: {
  readonly name: string
  readonly value: string
  readonly onPress: () => void
}) {
  return (
    <div className="sp-row">
      <span>{name}</span>
      <Button onPress={onPress} label={`${name}: ${value}`}>
        {value}
      </Button>
    </div>
  )
}

export function SettingsCard() {
  const { settings: v } = useSave()
  useFirstFocus('settings')
  return (
    <Card title="Settings" wide={true}>
      <Amount name="Music" value={v.music} onChange={(music) => change({ music })} />
      <Amount
        name="Sound"
        value={v.sound}
        onChange={(n) => {
          change({ sound: n })
          sound.play('pop_4')
        }}
      />
      <Pick
        name="Vibration"
        value={v.haptics ? 'On' : 'Off'}
        onPress={() => change({ haptics: !v.haptics })}
      />
      <Pick
        name="Screen motion"
        value={v.calm ? 'Less' : 'Full'}
        onPress={() => change({ calm: !v.calm })}
      />
      <Pick
        name="Difficulty"
        value={DIFFICULTY[v.difficulty] ?? DIFFICULTY[1]}
        onPress={() => change({ difficulty: (v.difficulty + 1) % DIFFICULTY.length })}
      />
      <Button look="main" first={true} onPress={director.closeSettings}>
        Done
      </Button>
    </Card>
  )
}
