/**
 * The Outfitter's shelf labels: matched sets (pieces that belong together, tried on in one tap),
 * the "New" badge (kit that came within your reach since you last looked, remembered per account
 * on this device) and the "Can afford" badge. Presentation only: prices, gates and ownership are
 * the server's.
 */
import { type CatalogItem, type ItemId, isItemId, type Loadout } from '../data/catalog.ts'
import { DYES, type DyeId, dyePrice } from '../data/dye.ts'
import { money } from '../data/economy.ts'
import { readJson, readStore, writeJson, writeStore } from '../platform/bridge.ts'
import { button, el, radioGroup } from './sheet.ts'
export interface KitSet {
  id: string
  name: string
  blurb: string
  items: readonly ItemId[]
}
/** Matched sets. Every piece is sold on its own; a set is how they were meant to be worn. */
export const SETS: readonly KitSet[] = [
  {
    id: 'trail-hand',
    name: 'Trail Hand',
    blurb: 'Honest work clothes for an honest draw.',
    items: ['hat.plainsman', 'outfit.shirt-vest', 'gun.blued-six'],
  },
  {
    id: 'vaquero',
    name: 'Vaquero',
    blurb: 'Wide brim, bright wool, a jingle at every step.',
    items: ['hat.sombrero', 'outfit.striped-poncho', 'spurs.silver-jinglebobs'],
  },
  {
    id: 'riverboat',
    name: 'Riverboat Gambler',
    blurb: 'Dressed for the card table, armed for what comes after.',
    items: [
      'hat.stovepipe',
      'outfit.gamblers-frock',
      'gun.engraved-ivory',
      'holster.tooled-floral',
    ],
  },
  {
    id: 'buscadero',
    name: 'Buscadero',
    blurb: 'Rattlesnake band, a belt of brass and a long barrel.',
    items: ['hat.rattler-band', 'outfit.bandolier-rig', 'holster.buscadero', 'gun.buntline'],
  },
  {
    id: 'pale-rider',
    name: 'Pale Rider',
    blurb: 'White hat, black coat, gold gun. They’ll remember you.',
    items: [
      'hat.ghost-white',
      'outfit.undertakers-black',
      'gun.gilded-sovereign',
      'spurs.star-rowels',
    ],
  },
]
export const setOf = (id: ItemId): KitSet | undefined => SETS.find((s) => s.items.includes(id))
/** Your loadout with every piece of the set swapped in. */
export function wearSet(base: Loadout, set: KitSet, items: readonly CatalogItem[]): Loadout {
  const next: Loadout = { ...base }
  for (const id of set.items) {
    const item = items.find((i) => i.id === id)
    if (item) {
      Object.assign(next, { [item.slot]: item.id })
    }
  }
  return next
}
// ------------------------------------------------------------------------------------- badges
const KEY = 'ow.store.seen.v1:'
function readSeen(account: string): Set<ItemId> | null {
  const v = readJson<unknown>(KEY + account, null)
  return Array.isArray(v) ? new Set(v.filter(isItemId)) : null
}
const writeSeen = (account: string, seen: Set<ItemId>): void => writeJson(KEY + account, [...seen])
/** Kit you could buy at your level (not owned, not a reward, priced). */
export const inReach = (item: CatalogItem, level: number, owned: ReadonlySet<ItemId>): boolean =>
  item.source === 'store' && item.price > 0 && level >= item.level && !owned.has(item.id)
/**
 * What's new on the shelf for this account: in reach now, not in reach when you last looked.
 * The first visit on a device is the baseline (nothing is new). `look` marks a slot's items seen
 * after the badges have been shown once.
 */
export class Shelf {
  private readonly account: string
  private readonly seen: Set<ItemId>
  private readonly fresh: Set<ItemId>
  constructor(
    account: string,
    items: readonly CatalogItem[],
    level: number,
    owned: ReadonlySet<ItemId>,
  ) {
    this.account = account
    const seen = readSeen(account)
    const reach = items.filter((i) => inReach(i, level, owned)).map((i) => i.id)
    this.seen = seen ?? new Set(reach)
    this.fresh = new Set(reach.filter((id) => !this.seen.has(id)))
    if (!seen) {
      writeSeen(account, this.seen)
    }
  }
  isNew(id: ItemId): boolean {
    return this.fresh.has(id)
  }
  /** New pieces in a slot (for the tab's dot). */
  newIn(items: readonly CatalogItem[]): number {
    return items.filter((i) => this.fresh.has(i.id)).length
  }
  /** Remember these as seen (the badge stays up for the rest of this visit). */
  look(items: readonly CatalogItem[]): void {
    let changed = false
    for (const i of items) {
      if (this.fresh.has(i.id) && !this.seen.has(i.id)) {
        this.seen.add(i.id)
        changed = true
      }
    }
    if (changed) {
      writeSeen(this.account, this.seen)
    }
  }
}
export const TAB_KEY = 'out-west-store-tab'
export function recallOne<T extends string>(key: string, valid: readonly T[], fallback: T): T {
  const v = readStore(key)
  return valid.find((x) => x === v) ?? fallback
}
export const remember = (key: string, value: string): void => writeStore(key, value)
export function keptLoadout(
  wearing: Loadout | null,
  equipped: Loadout,
  owned: ReadonlySet<ItemId>,
): Loadout | null {
  if (!wearing) {
    return null
  }
  const kept: Loadout = { ...equipped }
  let changed = false
  for (const k of Object.keys(equipped) as (keyof Loadout)[]) {
    const id = wearing[k]
    if (id !== equipped[k] && (id === null || owned.has(id))) {
      Object.assign(kept, { [k]: id })
      changed = true
    }
  }
  return changed ? kept : null
}
export function buyLabel(verdict: string, item: CatalogItem, purse: number): string {
  const label: Record<string, string> = {
    ok: `Buy · ${money(item.price)}`,
    funds: `Need ${money(item.price - purse)} more`,
    level: `Unlocks at level ${item.level}`,
    not_for_sale: item.unlock ?? 'Not for sale',
    owned: 'Owned',
  }
  return label[verdict] ?? 'Buy'
}
export interface DyePanel {
  item: CatalogItem
  current: DyeId
  want: DyeId
  owned: boolean
  purse: number | null
  busy: boolean
  onTry: (dye: DyeId) => void
  onDye: (dye: DyeId, price: number) => void
}
function dyeButtonLabel(o: DyePanel, name: string, price: number): string {
  if (o.purse === null) {
    return 'Sign in to dye it'
  }
  if (!o.owned) {
    return o.want === 'natural'
      ? 'Buy it first to dye it'
      : `Buy it first · Dye costs ${money(price)}`
  }
  if (o.want === o.current) {
    return o.current === 'natural' ? 'Pick a colour' : `Dyed ${name}`
  }
  if (o.want === 'natural') {
    return 'Remove dye · Free'
  }
  return o.purse < price ? `Need ${money(price - o.purse)} more` : `Dye ${name} · ${money(price)}`
}
function dyeTitle(o: DyePanel, name: string, price: number): string {
  if (o.purse === null) {
    return 'Sign in to dye items'
  }
  if (o.busy) {
    return 'Applying dye…'
  }
  if (o.want === o.current) {
    return o.current === 'natural' ? 'Choose a different colour first' : `Already dyed ${name}`
  }
  if (o.purse < price) {
    return `Need ${money(price - o.purse)} more to dye`
  }
  return o.want === 'natural' ? 'Remove dye for free' : `Dye ${o.item.name} ${name}`
}
export function dyePanel(parent: HTMLElement, o: DyePanel): void {
  const box = el('div', 'ow-feat-dye', parent)
  el('b', 'ow-feat-dye-h', box, o.owned ? 'Dye' : 'Dye · Try a colour')
  radioGroup(box, {
    cls: 'ow-feat-swatches',
    itemCls: 'ow-feat-swatch',
    ariaLabel: `Dye for ${o.item.name}`,
    current: o.want,
    items: DYES.map((d) => ({
      id: d.id,
      label: '',
      title: d.name,
      ...(o.owned && d.id === o.current ? { extraCls: 'current' } : {}),
      ...(d.hex ? { swatch: d.hex } : {}),
    })),
    onPick: (dye) => o.onTry(dye),
  })
  const name = DYES.find((d) => d.id === o.want)?.name ?? 'Natural'
  const price = dyePrice(o.item.id, o.want) ?? 0
  if (!o.owned) {
    const msg =
      o.want === 'natural'
        ? 'Pick a colour. It is added at checkout.'
        : `Added at checkout: +${money(price)}`
    el('p', 'ow-hub-note ow-feat-dye-note', box, msg)
    return
  }
  const go = button(box, dyeButtonLabel(o, name, price), () => o.onDye(o.want, price))
  go.disabled = o.purse === null || o.want === o.current || o.busy || o.purse < price
  go.title = dyeTitle(o, name, price)
}
