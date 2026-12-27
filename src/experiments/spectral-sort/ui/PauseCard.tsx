import { director, type Snapshot } from '../platform/director.ts'
import { useFirstFocus } from '../platform/input.ts'
import { Button, Card } from './kit.tsx'

export function PauseCard({ s }: { readonly s: Snapshot }) {
  useFirstFocus('pause')
  return (
    <Card title="Paused" note={s.title}>
      <Button look="main" first={true} onPress={director.resume}>
        Resume
      </Button>
      <Button onPress={director.again}>Start over</Button>
      <Button onPress={director.openAchievements}>Trophies</Button>
      <Button onPress={director.openSettings}>Settings</Button>
      <Button onPress={director.leave}>Leave</Button>
    </Card>
  )
}
