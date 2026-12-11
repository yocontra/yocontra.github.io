/**
 * The hub's mode tiles: Quick Draw (the single-player gauntlet), Bounty Hunt (PvP), Frontier
 * (free-for-all) and the Outfitter. Signed out, single player works fully and the online tiles
 * ask for a sign-in instead. Quick Draw and Frontier lead the grid.
 */
import { type IconName, icon } from './icons.ts'
import { addBtn, el, panelSheet } from './sheet.ts'
import { recallOne, remember } from './store-kit.ts'
export type Mode = 'gauntlet' | 'bounty' | 'frontier' | 'store'
export interface TileState {
  signedIn: boolean
  /** The game behind the hub has finished loading (single player can start). */
  ready: boolean
  /** Outlaw index a saved practice run would continue from (0 = fresh). */
  continueAt: number
}
interface TileDef {
  mode: Mode
  title: string
  kicker: string
  sub: (s: TileState) => string
  tip: (s: TileState) => string
  online: boolean
  icon: IconName
}
const TILES: readonly TileDef[] = [
  {
    mode: 'gauntlet',
    icon: 'revolver',
    title: 'Quick Draw',
    kicker: 'Single player',
    sub: (s) => {
      if (!s.ready) {
        return 'Loading…'
      }
      return s.continueAt > 0 ? `Outlaw ${s.continueAt + 1} of 17` : ''
    },
    tip: (s) => (s.ready ? 'Play Quick Draw single-player gauntlet' : 'Loading Quick Draw…'),
    online: false,
  },
  {
    mode: 'frontier',
    icon: 'dynamite',
    title: 'Frontier',
    kicker: 'Free-for-all',
    sub: (s) => (s.signedIn ? '' : 'Practice town open'),
    tip: () => 'Enter Frontier free-for-all',
    online: false,
  },
  {
    mode: 'bounty',
    icon: 'bounty',
    title: 'Bounty Hunt',
    kicker: 'Live duels',
    sub: (s) => (s.signedIn ? '' : 'Sign in to play'),
    tip: (s) => (s.signedIn ? 'Queue for live Bounty Hunt duels' : 'Sign in to play Bounty Hunt'),
    online: true,
  },
  {
    mode: 'store',
    icon: 'hat',
    title: 'Outfitter',
    kicker: 'Cosmetics',
    sub: () => '',
    tip: () => 'Browse hats, guns, outfits, and dyes in the Outfitter',
    online: false,
  },
]

export class ModeTiles {
  readonly root: HTMLElement
  private readonly subs = new Map<Mode, HTMLElement>()
  private readonly btns = new Map<Mode, HTMLButtonElement>()
  constructor(parent: HTMLElement, pick: (m: Mode) => void) {
    this.root = el('nav', 'ow-tiles', parent, { ariaLabel: 'Choose a game' })
    for (const t of TILES) {
      const b = addBtn(this.root, '', { className: `ow-tile ow-tile-${t.mode}` }, () =>
        pick(t.mode),
      )
      b.append(icon(t.icon))
      el('span', 'ow-tile-kicker', b, t.kicker)
      el('span', 'ow-tile-title', b, t.title)
      this.subs.set(t.mode, el('span', 'ow-tile-sub', b))
      this.btns.set(t.mode, b)
    }
  }
  update(s: TileState): void {
    for (const t of TILES) {
      const sub = this.subs.get(t.mode)
      if (sub) {
        sub.textContent = t.sub(s)
      }
      const b = this.btns.get(t.mode)
      if (b) {
        b.classList.toggle('locked', t.online && !s.signedIn)
        b.classList.toggle('waiting', t.mode === 'gauntlet' && !s.ready)
        b.title = t.tip(s)
      }
    }
  }
}
export interface GauntletChoice {
  ranked: boolean
  /** Continue a practice run from its saved outlaw instead of starting over. */
  resume: boolean
}
type QuickDrawPick = 'ranked' | 'continue' | 'practice'
const LAST_KEY = 'out-west-last-quickdraw'
/**
 * Ranked from outlaw 1, or practice (continuing a saved run when there is one), and the way to
 * the Gauntlet map when the meta-game is there. The choice you made last time leads (and has the
 * focus), so Enter or one tap repeats it.
 */
export function gauntletSheet(
  root: HTMLElement,
  s: TileState,
  o: { rankedOk: boolean; map?: () => void },
  done: (c: GauntletChoice | null) => void,
): void {
  let picked: GauntletChoice | null = null
  const sheet = panelSheet(root, { title: 'Quick Draw', onClose: () => done(picked) })
  const close = (selection: GauntletChoice | null): void => {
    picked = selection
    sheet.close()
  }
  el(
    'p',
    'ow-hub-note',
    sheet.body,
    s.signedIn
      ? 'Ranked runs pay XP and money. Beat 3 outlaws to earn your licence.'
      : 'Ranked runs go on the leaderboard. Sign in to earn XP and money.',
  )
  const list = el('div', 'ow-hub-choices', sheet.body)
  const opts: { title: string; sub: string; c: GauntletChoice; pick: QuickDrawPick }[] = [
    ...(o.rankedOk
      ? [
          {
            title: 'Ranked gauntlet',
            sub: 'From outlaw 1 · pays XP and money',
            c: { ranked: true, resume: false },
            pick: 'ranked' as const,
          },
        ]
      : []),
    ...(s.continueAt > 0
      ? [
          {
            title: `Continue · outlaw ${s.continueAt + 1}`,
            sub: 'Practice · not ranked',
            c: { ranked: false, resume: true },
            pick: 'continue' as const,
          },
        ]
      : []),
    {
      title: 'Practice',
      sub: 'From outlaw 1 · not ranked',
      c: { ranked: false, resume: false },
      pick: 'practice',
    },
  ]
  const lead = recallOne<QuickDrawPick>(
    LAST_KEY,
    opts.map((x) => x.pick),
    opts[0]?.pick ?? 'practice',
  )
  for (const x of opts) {
    const b = addBtn(
      list,
      '',
      {
        className: `ow-choice${x.pick === lead ? ' primary' : ''}`,
        title: `${x.title} — ${x.sub}`,
      },
      () => {
        remember(LAST_KEY, x.pick)
        close(x.c)
      },
    )
    el('b', '', b, x.title)
    el('span', '', b, x.sub)
  }
  list.querySelector<HTMLButtonElement>('.primary')?.focus()
  if (o.map) {
    const map = o.map
    addBtn(
      el('div', 'ow-hub-row', sheet.body),
      'Gauntlet map',
      { className: 'ow-btn', title: 'View all 17 outlaws, medals, and challenges' },
      () => {
        close(null)
        map()
      },
    )
  }
}
