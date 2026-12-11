/**
 * The hub's Frontier sheet: two towns. The practice town (up to four bots, in the browser, no account and
 * no money at stake) is open to everyone, guests included; the live town wants a passkey and the
 * licence (spec §2), which the hub checks when `live` is chosen.
 */
import { addBtn, el, panelSheet } from './sheet.ts'
export const PRACTICE_TOWN_URL = '/experiments/out-west/frontier/?server=loopback'
export function frontierSheet(parent: HTMLElement, signedIn: boolean, live: () => void): void {
  const s = panelSheet(parent, { title: 'Frontier', cls: 'ow-feat-gate' })
  el(
    'p',
    'ow-hub-note',
    s.body,
    'Free-for-all in Perdition. Shoot riders, collect their money, and bank it before you die.',
  )
  const row = el('div', 'ow-hub-row', s.body)
  const items = [
    {
      label: 'Practice town',
      title: 'Play free-for-all against bots (no account or purse needed)',
      primary: !signedIn,
      run: () => location.assign(PRACTICE_TOWN_URL),
    },
    {
      label: signedIn ? 'Live town' : 'Sign in for live town',
      title: signedIn
        ? 'Enter the live Frontier town with your online purse'
        : 'Sign in to play in the live Frontier town',
      primary: signedIn,
      run: live,
    },
  ]
  if (signedIn) {
    items.reverse()
  }
  for (const b of items) {
    addBtn(row, b.label, { primary: b.primary, title: b.title }, () => {
      s.close()
      b.run()
    })
  }
  el(
    'p',
    'ow-hub-note',
    s.body,
    'Practice against up to four bots. Live play requires a licence and uses your online purse.',
  )
}
