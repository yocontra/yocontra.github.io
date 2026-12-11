/**
 * The meta-game's pieces of the saloon (meta-game stream): the Daily Outlaw tile over the mode
 * tiles, the Gauntlet map and Achievements links, and the guest purse line on the poster strip.
 * `ui/hub.ts` calls `mount` once and `refresh` whenever it reloads your profile.
 */
import { ACHIEVEMENTS } from '../data/achievements.ts'
import { money } from '../data/economy.ts'
import type { Meta } from '../meta/progress.ts'
import { currentPlayer } from '../net/auth.ts'
import { type DailyDeps, DailyTile } from './daily.ts'
import { openGauntletMap } from './gauntlet-map.ts'
import { openBackIssues } from './gazette.ts'
import { el, panelSheet } from './sheet.ts'

function openAchievements(root: HTMLElement, meta: Meta): void {
  const s = panelSheet(root, { title: 'Achievements', paper: true, cls: 'ow-ach' })
  const have = meta.data.achievements
  const n = ACHIEVEMENTS.filter((a) => have[a.id] !== undefined).length
  el('div', 'ow-results-kicker', s.body, `${n} of ${ACHIEVEMENTS.length} earned`)
  const list = el('ul', 'ow-ach-list', s.body)
  for (const a of ACHIEVEMENTS) {
    const at = have[a.id]
    const li = el('li', at === undefined ? 'locked' : 'earned', list)
    li.dataset.id = a.id
    el('span', 'ow-ach-seal', li).setAttribute('aria-hidden', 'true')
    const text = el('span', 'ow-ach-text', li)
    el('b', 'ow-ach-title', text, a.title)
    el('span', 'ow-ach-line', text, a.line)
    el('time', 'ow-t-num', li, at === undefined ? '' : new Date(at).toLocaleDateString())
  }
}
/** What the hub gets back from `mount`: the tile's refresher and the ways into the meta sheets. */
export interface HubMetaUi {
  refresh: () => void
  /** The Gauntlet map (from the Quick Draw sheet and the saloon's More sheet). */
  map: () => void
  achievements: () => void
}
export interface HubMeta {
  /** Adds the Daily Outlaw banner below the hub's mode tiles; the hub places the links itself. */
  mount: (side: HTMLElement) => HubMetaUi
  /** The strip's line for a guest ("Guest · purse $120 · 340 XP"), or null to keep the default. */
  guestLine: () => string | null
}
export function hubMeta(root: HTMLElement, meta: Meta, daily: DailyDeps): HubMeta {
  return {
    mount: (side) => {
      const tile = new DailyTile(root, side, daily)
      const achievements = () => openAchievements(root, meta)
      const gazette = () => openBackIssues(root, meta)
      const refresh = () => {
        tile.refresh().catch(() => undefined)
      }
      refresh()
      return {
        refresh,
        map: () => openGauntletMap(root, meta, { gazette, achievements }),
        achievements,
      }
    },
    guestLine: () => {
      if (currentPlayer()) {
        return null
      }
      const p = meta.guestPurse()
      return p.xp > 0 || p.cash > 0
        ? `Guest · purse ${money(p.cash)} · ${p.xp.toLocaleString('en-US')} XP`
        : null
    },
  }
}
