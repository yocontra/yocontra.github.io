/**
 * The Outfitter: browse the catalog by slot or by matched set, see each piece rendered (a
 * thumbnail from the game's own models), rarity, level gates and "New" / "Can afford" badges, try
 * anything on your own character (the street stays live behind the panel), try dyes on any piece
 * that takes them, buy with a confirmation sheet, and equip. Cosmetic only; the server is the
 * authority on price, gates and ownership.
 */
import type { MeResponse } from '../contract/economy.ts'
import {
  CATALOG,
  type CatalogItem,
  DEFAULT_LOADOUT,
  type ItemId,
  type Loadout,
  normalizeLoadout,
  STARTER_ITEMS,
} from '../data/catalog.ts'
import { DYES, type DyeId, type Dyes } from '../data/dye.ts'
import { money } from '../data/economy.ts'
import { buyItem, fetchStore, saveLoadout } from '../net/api.ts'
import { dyeItem } from '../net/social.ts'
import { uiSound } from './sfx.ts'
import { closeButton, confirmSheet, el, swallow } from './sheet.ts'
import { Shelf } from './store-kit.ts'
import { keptLoadout, recallOne, remember, TAB_KEY } from './store-memory.ts'
import { StorePreview } from './store-preview.ts'
import {
  buildTabs,
  createThumbQueue,
  dyeExtraFor,
  renderDetailPanel,
  renderItemCard,
  renderNoneCard,
  renderPurse,
  renderSetsList,
  SLOT_TABS,
  type Tab,
} from './store-shelf.ts'

export interface StoreDeps {
  me: () => MeResponse | null
  /** Dress your character in this loadout (preview or equipped), with these dyes (yours if omitted). */
  preview: (l: Loadout, dyes?: Dyes) => void
  /** The server accepted a purchase, a dye job or a new loadout. */
  changed: (patch: Partial<MeResponse>) => void
  close: () => void
  /** Render one item's thumbnail (null: nothing to see, or the game isn't loaded). */
  thumb?: (id: ItemId) => HTMLCanvasElement | null
  /** Play a draw sound's preview when its card is picked. */
  previewSound?: (id: ItemId) => (() => void) | undefined
  previewItem?: (id: ItemId | null) => void
  rotatePreview?: (degrees: number) => void
}

export class Outfitter {
  private readonly root: HTMLElement
  private readonly dialog: HTMLElement
  private readonly list: HTMLElement
  private readonly purseEl: HTMLElement
  private readonly detail: HTMLElement
  private readonly tabs: Map<Tab, HTMLButtonElement>
  private readonly deps: StoreDeps
  private items: readonly CatalogItem[] = CATALOG
  private owned = new Set<ItemId>(STARTER_ITEMS)
  private tab = recallOne(TAB_KEY, ['sets', ...SLOT_TABS.map((t) => t.slot)], 'hat' as Tab)
  /** What's being tried on (a piece or a set), or null when you're in what you have equipped. */
  private wearing = null as Loadout | null
  private picked: CatalogItem | null = null
  /** A dye being tried on the picked item (not bought yet). */
  private tryDye: DyeId | null = null
  private busy = false as boolean
  private shelf: Shelf | null = null
  private closed = false as boolean
  private readonly lifecycle = new AbortController()
  private readonly preview: StorePreview
  private readonly thumbs = createThumbQueue()

  constructor(parent: HTMLElement, deps: StoreDeps) {
    this.deps = deps
    this.dialog = el('div', 'ow-store-dialog', parent)
    this.dialog.setAttribute('role', 'dialog')
    this.dialog.setAttribute('aria-label', 'The Outfitter')
    swallow(this.dialog)
    this.preview = new StorePreview(this.dialog, {
      me: deps.me,
      item: (id) => deps.previewItem?.(id),
      rotate: (degrees) => deps.rotatePreview?.(degrees),
      sound: (id) => deps.previewSound?.(id),
    })
    this.root = el('div', 'ow-store', this.dialog)
    swallow(this.root)
    const head = el('div', 'ow-store-head', this.root)
    el('h2', 'ow-hub-h', head, 'Outfitter')
    this.purseEl = el('div', 'ow-store-purse', head)
    closeButton(head, () => this.close())
    const tabs = el('div', 'ow-store-tabs', this.root)
    tabs.setAttribute('role', 'tablist')
    this.tabs = buildTabs(tabs, (t) => this.show(t))
    this.list = el('div', 'ow-store-list', this.root)
    this.detail = el('div', 'ow-store-detail', this.root)
    const me = deps.me()
    if (me) {
      this.owned = new Set(me.owned)
      this.shelf = new Shelf(me.accountId, this.items, me.level, this.owned)
    }
    this.show('hat')
    this.tabs.get(this.tab)?.focus({ preventScroll: true })
    requestAnimationFrame(() => {
      if (!this.closed) {
        this.root.classList.add('on')
      }
    })
    this.load().catch(() => undefined)
  }

  private async load(): Promise<void> {
    const r = await fetchStore()
    if (!r.ok || this.closed) {
      return
    }
    if (r.value.items.length > 0) {
      this.items = r.value.items
    }
    const me = this.deps.me()
    if (me) {
      this.owned = new Set(r.value.owned)
      // built once per visit: a second read would see this visit's first tab as already looked at
      this.shelf ??= new Shelf(me.accountId, this.items, me.level, this.owned)
    }
    this.show(this.tab)
  }

  private get equipped(): Loadout {
    return normalizeLoadout(this.deps.me()?.loadout ?? DEFAULT_LOADOUT)
  }

  private get dyes(): Dyes {
    return this.deps.me()?.dyes ?? {}
  }

  private tryOn(l: Loadout, dyes?: Dyes): void {
    if (this.closed) {
      return
    }
    this.wearing = l
    this.preview.show(null, l)
    this.deps.preview(l, dyes)
  }

  private show(tab: Tab): void {
    if (this.closed) {
      return
    }
    const selected = this.picked?.slot === tab ? this.picked : null
    const preview =
      selected && ['frame', 'drawSound', 'saddlebag'].includes(selected.slot) ? selected : null
    const loadout = preview
      ? { ...this.equipped, [preview.slot]: preview.id }
      : (this.wearing ?? this.equipped)
    this.preview.show(preview, loadout)
    this.tab = tab
    remember(TAB_KEY, tab)
    const me = this.deps.me()
    for (const [t, b] of this.tabs) {
      b.classList.toggle('on', t === tab)
      b.setAttribute('aria-selected', String(t === tab))
      const fresh =
        t === 'sets' ? 0 : (this.shelf?.newIn(this.items.filter((i) => i.slot === t)) ?? 0)
      b.classList.toggle('fresh', fresh > 0)
      b.title = fresh > 0 ? `${fresh} new` : ''
    }
    renderPurse(this.purseEl, me)
    this.list.replaceChildren()
    this.thumbs.clear()
    const canRender = Boolean(this.deps.thumb)
    if (tab === 'sets') {
      renderSetsList({
        list: this.list,
        items: this.items,
        owned: this.owned,
        equipped: this.equipped,
        art: (card, item) => this.thumbs.art(card, item, canRender),
        onPickPiece: (p) => {
          this.tab = p.slot
          this.pick(p)
        },
        onTrySet: (l) => {
          this.picked = null
          this.tryOn(l)
        },
      })
      this.renderDetail()
      this.drawThumbs()
      return
    }
    const eq = this.equipped
    const here = this.items.filter((i) => i.slot === tab)
    for (const item of here) {
      renderItemCard({
        list: this.list,
        item,
        eq,
        me,
        owned: this.owned,
        pickedId: this.picked?.id ?? null,
        shelf: this.shelf,
        art: (card, i) => this.thumbs.art(card, i, canRender),
        onPick: (i) => this.pick(i),
      })
    }
    if (tab === 'extra') {
      renderNoneCard(this.list, eq, () => {
        this.picked = null
        this.deps.preview({ ...this.equipped, extra: null })
        this.equip({ ...this.equipped, extra: null }).catch(() => undefined)
      })
    }
    // the badges have been seen: they go quiet next visit
    this.shelf?.look(here)
    this.renderDetail()
    this.drawThumbs()
  }

  private drawThumbs(): void {
    this.thumbs.draw(() => !this.closed && this.root.isConnected, this.deps.thumb)
  }

  private pick(item: CatalogItem): void {
    if (this.closed) {
      return
    }
    this.picked = item
    this.tryDye = null
    const loadout = { ...this.equipped, [item.slot]: item.id }
    if (['frame', 'drawSound', 'saddlebag'].includes(item.slot)) {
      this.wearing = loadout
      this.preview.show(item, loadout, true)
    } else {
      this.tryOn(loadout)
    }
    this.show(item.slot)
  }

  private renderDetail(): void {
    renderDetailPanel({
      detail: this.detail,
      tab: this.tab,
      picked: this.picked,
      me: this.deps.me(),
      owned: this.owned,
      equipped: this.equipped,
      dyes: this.dyes,
      tryDye: this.tryDye,
      busy: this.busy,
      onSeeSet: () => {
        this.picked = null
        this.show('sets')
      },
      onEquip: (item) => {
        this.equip({ ...this.equipped, [item.slot]: item.id }).catch(() => undefined)
      },
      onBuy: (item) => {
        this.buy(item).catch(() => undefined)
      },
      onTryDye: (item, id) => {
        this.tryDye = id
        this.tryOn({ ...this.equipped, [item.slot]: item.id }, { ...this.dyes, [item.id]: id })
        this.renderDetail()
      },
      onApplyDye: (item, want, price) => {
        this.dye(item, want, price).catch(() => undefined)
      },
    })
  }

  private async dye(item: CatalogItem, dye: DyeId, price: number): Promise<void> {
    const me = this.deps.me()
    if (this.closed || !me || this.busy) {
      return
    }
    const colour = DYES.find((d) => d.id === dye)?.name ?? dye
    const yes = await confirmSheet(this.root.parentElement ?? this.root, {
      signal: this.lifecycle.signal,
      title: dye === 'natural' ? `Remove dye from ${item.name}?` : `Dye ${item.name} ${colour}?`,
      body:
        dye === 'natural'
          ? 'Back to its natural colour. Free.'
          : `Costs ${money(price)}. You have ${money(me.purse)}.`,
      yes: dye === 'natural' ? 'Remove dye' : `Dye · ${money(price)}`,
    })
    if (!yes || this.closed) {
      return
    }
    this.busy = true
    const r = await dyeItem(item.id, dye)
    this.busy = false
    if (!r.ok) {
      this.flash(r.error)
      return
    }
    this.deps.changed({ purse: r.value.purse, dyes: r.value.dyes })
    if (this.closed) {
      return
    }
    uiSound('uiBuy')
    this.tryDye = null
    this.tryOn({ ...this.equipped, [item.slot]: item.id }, r.value.dyes)
    this.show(this.tab)
  }

  private async buy(item: CatalogItem): Promise<void> {
    const me = this.deps.me()
    if (this.closed || !me || this.busy) {
      return
    }
    const extra = dyeExtraFor(item, this.tryDye)
    const total = item.price + (extra?.price ?? 0)
    const yes = await confirmSheet(this.root.parentElement ?? this.root, {
      signal: this.lifecycle.signal,
      title: `Buy ${item.name}?`,
      body: extra
        ? `${item.name} ${money(item.price)} + dye ${money(extra.price)} = ${money(total)}. You have ${money(me.purse)}. No refunds.`
        : `Costs ${money(item.price)}. You have ${money(me.purse)}. No refunds.`,
      yes: extra ? `Buy + dye · ${money(total)}` : `Buy · ${money(item.price)}`,
    })
    if (!yes || this.closed) {
      return
    }
    this.busy = true
    const r = await buyItem(item.id)
    if (!r.ok) {
      this.busy = false
      this.flash(r.error)
      return
    }
    this.owned = new Set(r.value.owned)
    this.deps.changed({ purse: r.value.purse, owned: r.value.owned })
    if (extra && !this.closed) {
      // the dye is the extra on the same purchase; the server owns the final price
      const d = await dyeItem(item.id, extra.dye)
      if (d.ok) {
        this.tryDye = null
        this.deps.changed({ purse: d.value.purse, dyes: d.value.dyes })
      } else {
        this.flash(d.error)
      }
    }
    this.busy = false
    if (this.closed) {
      return
    }
    uiSound('uiBuy')
    await this.equip({ ...this.equipped, [item.slot]: item.id })
  }

  private async equip(l: Loadout, finalizing = false): Promise<void> {
    if ((!finalizing && this.closed) || !this.deps.me()) {
      return
    }
    const r = await saveLoadout(l)
    if (!r.ok) {
      this.flash(r.error)
      return
    }
    this.deps.changed({ loadout: r.value.loadout })
    if (this.closed) {
      return
    }
    this.deps.preview(r.value.loadout)
    this.show(this.tab)
  }

  private flash(msg: string): void {
    if (this.closed) {
      return
    }
    this.detail.replaceChildren()
    el('p', 'ow-hub-note ow-store-error', this.detail, msg)
  }

  /** Done: owned pieces you're trying on stay on (`keptLoadout`); the rest come off. */
  close(): void {
    if (this.closed) {
      return
    }
    this.closed = true
    this.lifecycle.abort()
    this.preview.destroy()
    const kept = keptLoadout(this.wearing, this.equipped, this.owned)
    if (kept) {
      this.equip(kept, true).catch(() => undefined)
    }
    this.deps.preview(kept ?? this.equipped, this.dyes)
    this.root.classList.remove('on')
    setTimeout(() => this.dialog.remove(), 250)
    this.deps.close()
  }
}
