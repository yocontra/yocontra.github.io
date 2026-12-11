/**
 * The Outfitter's shelf, cards, thumbnail queue and detail panel (`store.ts`).
 */
import type { MeResponse } from '../contract/economy.ts'
import { type CatalogItem, canBuy, type ItemId, type Loadout, type Slot } from '../data/catalog.ts'
import { type DyeId, type Dyes, dyePrice, isDyeable } from '../data/dye.ts'
import { money } from '../data/economy.ts'
import { assetUrl } from '../platform/asset-url.ts'
import { type IconName, icon } from './icons.ts'
import { addBtn, button, el } from './sheet.ts'
import { buyLabel, dyePanel, inReach, SETS, type Shelf, setOf, wearSet } from './store-kit.ts'
import { BAKED_THUMBS } from './thumbs.ts'
export const SLOT_TABS: readonly { slot: Slot; label: string }[] = [
  { slot: 'hat', label: 'Hats' },
  { slot: 'gun', label: 'Guns' },
  { slot: 'outfit', label: 'Outfits' },
  { slot: 'extra', label: 'Extras' },
  { slot: 'spurs', label: 'Spurs' },
  { slot: 'holster', label: 'Holsters' },
  { slot: 'frame', label: 'Frames' },
  { slot: 'drawSound', label: 'Draw sounds' },
  { slot: 'saddlebag', label: 'Saddlebags' },
]
export type Tab = Slot | 'sets'
export const SLOT_ICON: Record<Slot, IconName> = {
  hat: 'hat',
  gun: 'revolver',
  outfit: 'coat',
  extra: 'badge',
  spurs: 'spurs',
  holster: 'holster',
  frame: 'bounty',
  drawSound: 'dynamite',
  saddlebag: 'money',
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** Where a piece of kit shows (the ones you can't see on the street say so). */
const SLOT_NOTE: Partial<Record<Slot, string>> = {
  frame: 'Frames your poster in Bounty Hunt.',
  drawSound: 'Plays when you fire in Bounty Hunt.',
  saddlebag: 'The bag you drop in Frontier.',
  holster: 'Looks only. Every gun draws the same.',
}
/** Thumbnails as image URLs, kept for the page: a canvas can only hang in one place. */
const ART = new Map<ItemId, string>()
function paint(art: HTMLElement, url: string): void {
  const img = Object.assign(el('img', ''), { src: url, alt: '', decoding: 'async' })
  art.replaceChildren(img)
  art.classList.add('drawn')
}
export interface ThumbQueue {
  art: (card: HTMLElement, item: CatalogItem, canRender: boolean) => void
  clear: () => void
  draw: (
    isAlive: () => boolean,
    renderThumb: ((id: ItemId) => HTMLCanvasElement | null) | undefined,
  ) => void
}
export function createThumbQueue(): ThumbQueue {
  const waiting: { id: ItemId; art: HTMLElement }[] = []
  let drawing = false
  const art = (card: HTMLElement, item: CatalogItem, canRender: boolean): void => {
    const frame = el('span', 'ow-item-art', card)
    frame.setAttribute('aria-hidden', 'true')
    // baked at build time (tools/item-thumbs.ts): no dressing on the main thread at all
    const url = BAKED_THUMBS.has(item.id)
      ? `/experiments/out-west/thumbs/${item.id}.webp`
      : ART.get(item.id)
    if (url) {
      paint(frame, assetUrl(url))
      return
    }
    frame.append(icon(SLOT_ICON[item.slot]))
    if (canRender) {
      waiting.push({ id: item.id, art: frame })
    }
  }
  const draw = (
    isAlive: () => boolean,
    renderThumb: ((id: ItemId) => HTMLCanvasElement | null) | undefined,
  ): void => {
    if (!isAlive() || drawing || !renderThumb) {
      return
    }
    drawing = true
    const step = (): void => {
      const next = waiting.shift()
      if (!(isAlive() && next)) {
        drawing = false
        return
      }
      const have = ART.get(next.id)
      if (have !== undefined) {
        if (have && next.art.isConnected) {
          paint(next.art, have)
        }
        requestAnimationFrame(step)
        return
      }
      const c = renderThumb(next.id)
      if (!c) {
        ART.set(next.id, '')
        requestAnimationFrame(step)
        return
      }
      // the image encode runs off the frame (toDataURL blocked it for tens of ms on a phone),
      // and the next piece waits for it, so each frame dresses at most one
      c.toBlob(
        (blob) => {
          const url = blob ? URL.createObjectURL(blob) : ''
          ART.set(next.id, url)
          if (url && next.art.isConnected) {
            paint(next.art, url)
          }
          requestAnimationFrame(step)
        },
        'image/webp',
        0.9,
      )
    }
    requestAnimationFrame(step)
  }
  return {
    art,
    clear: () => {
      waiting.length = 0
    },
    draw,
  }
}
export function buildTabs(
  tabsEl: HTMLElement,
  onSelect: (t: Tab) => void,
): Map<Tab, HTMLButtonElement> {
  const tabs = new Map<Tab, HTMLButtonElement>()
  const add = (t: Tab, label: string, ic: IconName) => {
    const opts = {
      className: 'ow-store-tab',
      role: 'tab',
      title: `Browse ${label}`,
      dataset: { slot: t },
    }
    const b = addBtn(tabsEl, '', opts, () => onSelect(t))
    b.append(icon(ic), label)
    tabs.set(t, b)
  }
  for (const t of SLOT_TABS) {
    add(t.slot, t.label, SLOT_ICON[t.slot])
  }
  add('sets', 'Sets', 'badge')
  return tabs
}
export function renderPurse(purseEl: HTMLElement, me: MeResponse | null): void {
  purseEl.replaceChildren()
  purseEl.classList.toggle('guest', !me)
  if (me) {
    purseEl.append(icon('money'), `${money(me.purse)} · Lv ${me.level}`)
  } else {
    purseEl.textContent = 'Sign in to buy'
  }
}
function itemTag(
  item: CatalogItem,
  eq: Loadout,
  owned: ReadonlySet<ItemId>,
  me: MeResponse | null,
): { tag: string; locked: boolean } {
  if (eq[item.slot] === item.id) {
    return { tag: 'Equipped', locked: false }
  }
  if (owned.has(item.id)) {
    return { tag: 'Owned', locked: false }
  }
  if (item.source === 'reward') {
    return { tag: item.unlock ?? 'Earned', locked: false }
  }
  if (me && me.level < item.level) {
    return { tag: `Lv ${item.level}`, locked: true }
  }
  return { tag: item.price > 0 ? money(item.price) : 'Free', locked: false }
}
function cardTitle(
  item: CatalogItem,
  me: MeResponse | null,
  locked: boolean,
  unaffordable: boolean,
): string {
  if (unaffordable) {
    return me ? `Need ${money(item.price - me.purse)} more to buy` : 'Sign in to buy'
  }
  return locked ? `Unlocks at level ${item.level}` : `Preview ${item.name}`
}
export interface CardOpts {
  list: HTMLElement
  item: CatalogItem
  eq: Loadout
  me: MeResponse | null
  owned: ReadonlySet<ItemId>
  pickedId: ItemId | null
  shelf: Shelf | null
  art: (card: HTMLElement, item: CatalogItem) => void
  onPick: (item: CatalogItem) => void
}
export function renderItemCard(o: CardOpts): void {
  const { item, eq, me, owned } = o
  const { tag, locked } = itemTag(item, eq, owned, me)
  const unaff =
    item.source === 'store' &&
    item.price > 0 &&
    !owned.has(item.id) &&
    (!me || me.purse < item.price)
  const cls = [
    `ow-item r-${item.rarity}`,
    o.pickedId === item.id && 'picked',
    locked && 'locked',
    unaff && 'unaffordable',
  ]
    .filter(Boolean)
    .join(' ')
  const b = addBtn(o.list, '', { className: cls, title: cardTitle(item, me, locked, unaff) }, () =>
    o.onPick(item),
  )
  o.art(b, item)
  el('span', 'ow-item-rarity', b, cap(item.rarity))
  el('span', 'ow-item-name', b, item.name)
  el('span', 'ow-item-tag', b, tag)
  const badges = el('span', 'ow-item-badges', b)
  if (o.shelf?.isNew(item.id)) {
    el('span', 'ow-item-badge new', badges, 'New')
  }
  if (me && inReach(item, me.level, owned) && me.purse >= item.price) {
    el('span', 'ow-item-badge afford', badges, 'Can afford')
  }
}
export function renderNoneCard(list: HTMLElement, eq: Loadout, onPickNone: () => void): void {
  const b = addBtn(list, '', { className: 'ow-item r-starter', title: 'Equip no extra item' }, () =>
    onPickNone(),
  )
  el('span', 'ow-item-art', b).append(icon('badge'))
  el('span', 'ow-item-rarity', b, 'Bare')
  el('span', 'ow-item-name', b, 'Nothing extra')
  el('span', 'ow-item-tag', b, eq.extra === null ? 'Equipped' : '')
}
export interface SetsOpts {
  list: HTMLElement
  items: readonly CatalogItem[]
  owned: ReadonlySet<ItemId>
  equipped: Loadout
  art: (card: HTMLElement, item: CatalogItem) => void
  onPickPiece: (item: CatalogItem) => void
  onTrySet: (l: Loadout) => void
}
/** The Sets tab: each matched set, how much of it you own, and one tap to try it all on. */
export function renderSetsList(o: SetsOpts): void {
  for (const set of SETS) {
    const pieces = set.items
      .map((id) => o.items.find((i) => i.id === id))
      .filter((i): i is CatalogItem => i !== undefined)
    const card = el('div', 'ow-set-card', o.list)
    el('b', 'ow-store-name', card, set.name)
    const have = pieces.filter((i) => o.owned.has(i.id)).length
    el('p', 'ow-hub-note', card, `${set.blurb} Owned: ${have}/${pieces.length}`)
    const row = el('div', 'ow-set-pieces', card)
    for (const p of pieces) {
      const opts = {
        className: `ow-set-piece${o.owned.has(p.id) ? ' owned' : ''}`,
        title: `Inspect ${p.name}`,
      }
      const chip = addBtn(row, '', opts, () => o.onPickPiece(p))
      o.art(chip, p)
      el('span', '', chip, p.name)
    }
    addBtn(card, 'Try on', { title: `Try on the full ${set.name} set` }, () =>
      o.onTrySet(wearSet(o.equipped, set, o.items)),
    )
  }
}
export function dyeExtraFor(
  item: CatalogItem,
  tryDye: DyeId | null,
): { dye: DyeId; price: number } | null {
  if (!(isDyeable(item) && tryDye && tryDye !== 'natural')) {
    return null
  }
  const price = dyePrice(item.id, tryDye) ?? 0
  return price > 0 ? { dye: tryDye, price } : null
}
function renderEquipButton(o: DetailOpts, item: CatalogItem): void {
  const equipped = o.equipped[item.slot] === item.id
  const signedIn = Boolean(o.me)
  const b = button(o.detail, equipped ? 'Equipped' : 'Equip', () => o.onEquip(item), true)
  b.disabled = equipped || !signedIn
  if (equipped) {
    b.title = 'Currently equipped'
  } else {
    b.title = signedIn ? `Equip ${item.name}` : 'Sign in to equip'
  }
}
function renderBuyButton(o: DetailOpts, item: CatalogItem): void {
  const { detail, me, owned, busy } = o
  if (!me) {
    el('p', 'ow-hub-note', detail, 'Sign in to buy and equip.')
    return
  }
  const extra = dyeExtraFor(item, o.tryDye)
  const total = item.price + (extra?.price ?? 0)
  const priced = extra ? { ...item, price: total } : item
  const verdict = canBuy({ level: me.level, purse: me.purse }, priced, owned)
  const titles: Record<string, string> = {
    ok: `Buy ${item.name} for ${money(total)}`,
    level: `Requires level ${item.level}`,
    owned: 'Already owned',
    not_for_sale: item.unlock ?? 'Not available for purchase',
  }
  const b = button(detail, buyLabel(verdict, priced, me.purse), () => o.onBuy(item), true)
  b.disabled = verdict !== 'ok' || busy
  b.title = busy
    ? 'Purchase in progress…'
    : (titles[verdict] ?? `Need ${money(total - me.purse)} more`)
  if (extra) {
    const breakdown = `${item.name} ${money(item.price)} + dye ${money(extra.price)} = ${money(total)}`
    el('p', 'ow-hub-note', detail, breakdown)
  }
}
export interface DetailOpts {
  detail: HTMLElement
  tab: Tab
  picked: CatalogItem | null
  me: MeResponse | null
  owned: ReadonlySet<ItemId>
  equipped: Loadout
  dyes: Dyes
  tryDye: DyeId | null
  busy: boolean
  onSeeSet: () => void
  onEquip: (item: CatalogItem) => void
  onBuy: (item: CatalogItem) => void
  onTryDye: (item: CatalogItem, id: DyeId) => void
  onApplyDye: (item: CatalogItem, want: DyeId, price: number) => void
}
export function renderDetailPanel(o: DetailOpts): void {
  o.detail.replaceChildren()
  const item = o.picked
  if (!item || item.slot !== o.tab) {
    // nothing picked: only a note the shelf can't say for itself (what a frame is for)
    const idle = o.tab === 'sets' ? 'Each piece is sold on its own.' : (SLOT_NOTE[o.tab] ?? null)
    if (idle) {
      el('p', 'ow-hub-note', o.detail, idle)
    }
    return
  }
  el('b', 'ow-store-name', o.detail, item.name)
  const note = SLOT_NOTE[item.slot] ? ` · ${SLOT_NOTE[item.slot]}` : ''
  const lv = item.level > 1 ? `Level ${item.level}` : 'Any level'
  el('p', 'ow-hub-note', o.detail, `${cap(item.rarity)} · ${lv}${note}`)
  const set = setOf(item.id)
  if (set) {
    const have = set.items.filter((id) => o.owned.has(id)).length
    const text = `${set.name} set · Owned: ${have}/${set.items.length} · `
    const line = el('p', 'ow-hub-note ow-store-set', o.detail, text)
    const opts = { className: 'ow-store-link', title: `View the ${set.name} set` }
    addBtn(line, 'See the set', opts, () => o.onSeeSet())
  }
  const mine = o.owned.has(item.id)
  if (mine) {
    renderEquipButton(o, item)
  } else {
    renderBuyButton(o, item)
  }
  if (isDyeable(item)) {
    const current: DyeId = (mine && o.dyes[item.id]) || 'natural'
    dyePanel(o.detail, {
      item,
      current,
      want: o.tryDye ?? current,
      owned: mine,
      purse: o.me?.purse ?? null,
      busy: o.busy,
      onTry: (id) => o.onTryDye(item, id),
      onDye: (want, price) => o.onApplyDye(item, want, price),
    })
  }
}
