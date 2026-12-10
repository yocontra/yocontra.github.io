/**
 * THE LAST CHANCE SALOON: the hub after the title. Your gunslinger stands on the boardwalk at dusk;
 * over the street sit your poster strip (name, level, XP, purse, bounty), the mode tiles, the
 * account panel, the Outfitter, the ledger and the leaderboard. Signed out, single player works
 * fully and the online modes ask for a passkey.
 */
import type { MeResponse } from '../contract/economy.ts'
import { townClosedCopy } from '../contract/town.ts'
import { DEFAULT_LOADOUT, type ItemId, type Loadout, normalizeLoadout } from '../data/catalog.ts'
import type { Dyes } from '../data/dye.ts'
import { licenceStatus } from '../data/licence.ts'
import { type LicensedMode, licenceWish, setLicenceWish } from '../meta/licence-wish.ts'
import { fetchMe, fetchTownOpen } from '../net/api.ts'
import { currentPlayer, onAuthChange } from '../net/auth.ts'
import type { QueueMatch } from '../net/queue.ts'
import { frontierSheet } from './frontier-sheet.ts'
import { hubTools } from './hub-more.ts'
import {
  openHubMore,
  openLicenceGate,
  renderAccountSheet,
  renderHubStrip,
  renderLedgerSheet,
} from './hub-panels.ts'
import type { HubMeta, HubMetaUi } from './meta-hub.ts'
import { type GauntletChoice, gauntletSheet, type Mode, ModeTiles } from './mode-select.ts'
import { showNotices } from './notices.ts'
import { QueueSheet } from './queue.ts'
import { openSettings } from './settings-sheet.ts'
import { announceLevel } from './sfx.ts'
import { button, el, panelSheet, swallow } from './sheet.ts'
import { Outfitter, type StoreDeps } from './store.ts'

export interface HubDeps extends Pick<StoreDeps, 'previewItem' | 'rotatePreview'> {
  /** True once the 3D game behind the hub has loaded. */
  ready: () => boolean
  /** Outlaw index a saved practice run would continue from. */
  continueAt: () => number
  /** Ranked runs are possible on this page load (no debug hash). */
  rankedOk: boolean
  /** Frame your gunslinger for the hub or the Outfitter. */
  stage: (shot: 'hub' | 'store') => void
  /** Dress your gunslinger (equipped loadout, or a preview), with your dye jobs. */
  dress: (l: Loadout, dyes: Dyes) => void
  /** The Outfitter's picture of one piece of kit (null until the game has loaded). */
  thumb: (id: ItemId) => HTMLCanvasElement | null
  /** Preview a piece's sound (the draw sounds) from the Outfitter. */
  previewSound: (id: ItemId) => (() => void) | undefined
  playGauntlet: (c: GauntletChoice) => void
  bountyHunt: (m: QueueMatch, xpBefore: number | null) => void
  /** A fresh Turnstile token for the queue. */
  token: () => Promise<string | null>
  openBoard: () => void
  /** The meta-game: the Daily Outlaw tile, the Gauntlet map and Achievements, the guest purse. */
  meta?: HubMeta
}

/** Your profile as the hub holds it: `GET /me` plus the fields the server branch adds. */
type Me = MeResponse

export class Hub {
  readonly root: HTMLElement
  private readonly deps: HubDeps
  private readonly strip: HTMLElement
  private readonly tiles: ModeTiles
  private readonly parent: HTMLElement
  private me = null as Me | null
  private sheet = null as { dispose: () => void } | null
  private visible = false as boolean
  private readonly metaUi: HubMetaUi | null
  /** A locked tile tapped while signed out: where signing in carries on to. */
  private afterSignIn = null as Mode | null

  constructor(parent: HTMLElement, deps: HubDeps) {
    this.parent = parent
    this.deps = deps
    this.root = el('div', 'ow-hub', parent)
    this.root.setAttribute('aria-label', 'The Last Chance Saloon')
    swallow(this.root)
    const top = el('header', 'ow-hub-top', this.root)
    this.strip = el('div', 'ow-hub-strip', top)
    hubTools(top, {
      account: () => this.openAccount(),
      settings: () => openSettings(this.parent),
    })
    const side = el('div', 'ow-hub-side', this.root)
    this.tiles = new ModeTiles(side, (m) => this.pick(m))
    this.metaUi = deps.meta?.mount(side) ?? null
    const meta = this.metaUi
    // the modes are the tiles; one row under them: the board, and More for everything else
    const links = el('div', 'ow-hub-links', side)
    button(links, 'Leaderboard', () => deps.openBoard()).title = 'Open leaderboards'
    button(links, 'More', () =>
      openHubMore({
        parent: this.parent,
        meta,
        me: () => this.me,
        onPatch: (patch) => this.patch(patch),
        onLedger: () => this.openLedger(),
      }),
    ).title = 'Gauntlet map, achievements, chalkboard, and ledger'
    onAuthChange(() => {
      this.refresh()
        .then(() => this.carryOn())
        .catch(() => undefined)
    })
  }

  show(): void {
    this.visible = true
    this.root.classList.add('on')
    this.deps.stage('hub')
    this.render()
    this.refresh()
      .then(() => this.licensedCarryOn(0))
      .catch(() => undefined)
    this.metaUi?.refresh()
  }

  /**
   * The licence road's end: back in the saloon with the licence a gate sent you to earn, carry on
   * into that mode. The server books clears a moment after the duel, so look again a few times.
   */
  private licensedCarryOn(tries: number): void {
    const wish = licenceWish()
    if (!(wish && this.visible && this.me)) {
      return
    }
    if (!licenceStatus(this.me.gauntletClears).licensed) {
      if (tries < 3) {
        setTimeout(() => {
          this.refresh()
            .then(() => this.licensedCarryOn(tries + 1))
            .catch(() => undefined)
        }, 1500)
      }
      return
    }
    setLicenceWish(null)
    this.pick(wish)
  }

  hide(): void {
    this.visible = false
    this.root.classList.remove('on')
  }

  /** The 3D game finished loading behind us. */
  gameReady(): void {
    this.render()
    if (this.visible) {
      this.deps.stage('hub')
      this.dressEquipped()
    }
  }

  get profile(): MeResponse | null {
    return this.me
  }

  /** Your dye jobs (none when signed out). */
  get dyes(): Dyes {
    return this.me?.dyes ?? {}
  }

  /** The server accepted a purchase, a dye, a name or a round. */
  private patch(p: Partial<Me>): void {
    if (this.me) {
      this.me = { ...this.me, ...p }
      this.render()
    }
  }

  get loadout(): Loadout {
    return normalizeLoadout(this.me?.loadout ?? DEFAULT_LOADOUT)
  }

  private dressEquipped(): void {
    if (this.deps.ready()) {
      this.deps.dress(this.loadout, this.dyes)
    }
  }

  /** Reload your profile from the server (after sign-in, a duel, a purchase). */
  async refresh(): Promise<void> {
    if (!currentPlayer()) {
      this.me = null
      this.render()
      this.dressEquipped()
      return
    }
    const r = await fetchMe()
    this.me = r.ok ? (r.value as Me) : null
    if (this.me && this.visible) {
      // a level gained elsewhere (a ranked gauntlet), once the saloon shows it; Bounty Hunt's
      // results sheet has already played its own
      announceLevel(this.me.level)
      // royalties while you were away, levels and rewards gained since you last looked
      showNotices(this.parent, this.me)
    }
    this.render()
    this.dressEquipped()
  }

  private render(): void {
    const signedIn = currentPlayer() !== null
    this.tiles.update({ signedIn, ready: this.deps.ready(), continueAt: this.deps.continueAt() })
    renderHubStrip({
      strip: this.strip,
      parent: this.parent,
      me: this.me,
      signedIn,
      guestLine: this.deps.meta?.guestLine() ?? null,
      openAccount: () => this.openAccount(),
      onPrestige: (next) => {
        if (this.me) {
          this.me = { ...this.me, ...next }
          this.render()
          this.refresh().catch(() => undefined)
        }
      },
    })
  }

  /** Signed in from a locked tile: close the account sheet and go on into that mode. */
  private carryOn(): void {
    const m = this.afterSignIn
    if (m === null || !currentPlayer() || !this.visible) {
      return
    }
    this.afterSignIn = null
    this.closeSheet()
    if (m === 'frontier') {
      this.openFrontier().catch(() => undefined)
      return
    }
    this.pick(m)
  }

  /** Straight into a ranked run from outlaw 1 (the licence road), or the Quick Draw sheet. */
  private rideRanked(): void {
    if (this.deps.rankedOk && this.deps.ready()) {
      this.hide()
      this.deps.playGauntlet({ ranked: true, resume: false })
    } else {
      this.pick('gauntlet')
    }
  }

  private licenceGate(mode: LicensedMode, title: string, line: string): boolean {
    return openLicenceGate({
      parent: this.parent,
      me: this.me,
      title,
      line,
      onPlayRanked: () => {
        // once licensed, the duel and the saloon carry on into the mode you wanted
        setLicenceWish(mode)
        this.rideRanked()
      },
    })
  }

  private pick(m: Mode): void {
    const signedIn = currentPlayer() !== null
    if (m === 'gauntlet') {
      if (!this.deps.ready()) {
        return
      }
      gauntletSheet(
        this.parent,
        { signedIn, ready: true, continueAt: this.deps.continueAt() },
        { rankedOk: this.deps.rankedOk, ...(this.metaUi ? { map: this.metaUi.map } : {}) },
        (c) => {
          if (c) {
            this.hide()
            this.deps.playGauntlet(c)
          }
        },
      )
      return
    }
    if (m === 'store') {
      this.openStore()
      return
    }
    if (m === 'frontier') {
      frontierSheet(this.parent, signedIn, () => {
        if (signedIn) {
          this.openFrontier().catch(() => undefined)
        } else {
          this.openAccount()
          // set after opening: opening closes any older sheet, whose cleanup clears it
          this.afterSignIn = 'frontier'
        }
      })
      return
    }
    if (!signedIn) {
      this.openAccount()
      // set after opening: opening closes any older sheet, whose cleanup clears it
      this.afterSignIn = m
      return
    }
    if (m === 'bounty') {
      this.openQueue()
    } else {
      this.openFrontier().catch(() => undefined)
    }
  }

  /**
   * Frontier runs on its own page: one WebGL context and render loop at a time, which matters on
   * phones. Leaving town returns straight to the saloon (`?saloon`). Before the trip: the licence
   * (the first three outlaws on a ranked run) and whether the town is open this month.
   */
  private async openFrontier(): Promise<void> {
    if (this.licenceGate('frontier', 'Frontier', 'Frontier needs a licence.')) {
      return
    }
    const open = await fetchTownOpen()
    if (open.ok && !open.value) {
      const s = panelSheet(this.parent, { title: 'Frontier', cls: 'ow-feat-gate' })
      el('p', 'ow-hub-note', s.body, townClosedCopy())
      return
    }
    location.assign('/experiments/out-west/frontier/?server=remote')
  }

  private openQueue(): void {
    if (!this.deps.ready() || this.root.classList.contains('dim')) {
      return
    }
    if (this.licenceGate('bounty', 'Bounty Hunt', 'Bounty Hunt needs a licence.')) {
      return
    }
    this.root.classList.add('dim')
    this.root.inert = true
    const q = new QueueSheet(this.parent, {
      token: () => this.deps.token(),
      matched: (match) => {
        this.root.classList.remove('dim')
        this.root.inert = false
        this.hide()
        // read at the match, not the search: "Next duel" requeues while the last duel's XP is
        // still being fetched, and the receipt's bar should start from after that duel
        this.deps.bountyHunt(match, this.me?.xp ?? null)
      },
      closed: () => {
        this.root.classList.remove('dim')
        this.root.inert = false
        if (this.visible) {
          this.root.querySelector<HTMLButtonElement>('.ow-tile-bounty')?.focus()
        }
      },
      rideRanked: () => {
        setLicenceWish('bounty')
        this.rideRanked()
      },
    })
    void q
  }

  /** Back from a duel: straight into the queue again for "Next bounty". */
  requeue(): void {
    this.show()
    this.openQueue()
  }

  private openStore(): void {
    if (!this.deps.ready() || this.root.classList.contains('shop')) {
      return
    }
    this.root.classList.add('shop')
    this.root.inert = true
    this.deps.stage('store')
    const store = new Outfitter(this.parent, {
      me: () => this.me,
      preview: (l, dyes) => this.deps.dress(l, dyes ?? this.dyes),
      thumb: (id) => this.deps.thumb(id),
      previewSound: (id) => this.deps.previewSound(id),
      previewItem: (id) => this.deps.previewItem?.(id),
      rotatePreview: (degrees) => this.deps.rotatePreview?.(degrees),
      changed: (patch) => this.patch(patch),
      close: () => {
        this.root.classList.remove('shop')
        this.root.inert = false
        this.deps.stage('hub')
        if (this.visible) {
          this.root.querySelector<HTMLButtonElement>('.ow-tile-store')?.focus()
        }
      },
    })
    void store
  }

  private closeSheet(): void {
    this.sheet?.dispose()
    this.sheet = null
  }

  /**
   * A panel over the hub with a close button (Escape and a tap outside close it too). `cleanup`
   * runs however it closes.
   */
  private panel(
    title: string,
    paper = false,
    cleanup: { run: () => void } | null = null,
  ): HTMLElement {
    this.closeSheet()
    const s = panelSheet(this.parent, {
      title,
      paper,
      onClose: () => {
        cleanup?.run()
        if (this.sheet === handle) {
          this.sheet = null
        }
      },
    })
    const handle = { dispose: () => s.close() }
    this.sheet = handle
    return s.body
  }

  private openAccount(): void {
    // the account panel holds a pending conditional sign-in: cancelled however the sheet closes
    const cleanup = { run: (): void => undefined }
    const body = this.panel('Account', false, cleanup)
    const acct = renderAccountSheet(body, this.me, {
      onClose: () => this.closeSheet(),
      onPatch: (patch) => this.patch(patch),
    })
    cleanup.run = () => {
      acct.dispose()
      // closed without signing in: the tapped tile stays locked
      if (!currentPlayer()) {
        this.afterSignIn = null
      }
    }
  }

  private openLedger(): void {
    renderLedgerSheet(this.panel('Ledger', true))
  }
}
