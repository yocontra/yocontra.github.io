import type { GhostType } from '../types.ts'

export interface GhostSpec {
  type: GhostType
  name: string
  hp: number
  speed: number
  reward: number
  score: number
  damage: number
  color: string
  glow: string
  scale: number
  tip: string
}

const GHOST_RAW = `fast|Fast Ghost|54|3.75|8|30|1|#38bdf8|#7dd3fc|0.85|Sprints past weak defenses! Slow it with a Chilling Belfry.
lantern|Lantern Ghost|94|2.48|10|45|1|#34d399|#6ee7b7|1.0|Marches in tight lines—line up a Soul Culverin or Aether Coil!
ember|Ember Wraith|126|2.62|13|65|2|#f97316|#fde047|1.02|IMMUNE to Soul Culverin! Stop it with Belfry, Aether Coil, Marksman, or Alchemist.
frost|Frost Banshee|132|2.58|13|65|2|#bae6fd|#0ea5e9|1.02|IMMUNE to Chilling Belfry slows! Melt it with Soul Culverin, Spirit Lantern, Aether, or Marksman.
iron|Iron Ghost|155|1.98|15|75|2|#94a3b8|#f97316|1.08|IMMUNE to Belfry & Aether! Crack its iron shell with Soul Culverin, Spirit Lantern, Alchemist, or Shock Bell.
regen|Heart Ghost|148|2.38|15|75|2|#f472b6|#4ade80|1.04|Regrows lost HP rapidly when left alone! Scorch it with a Soul Culverin or focus fire.
sneaky|Sneaky Ghost|114|2.95|14|80|2|#a78bfa|#c4b5fd|0.98|Turns invisible & surges faster! Reveal with Chilling Belfry, Seance Shrine, Relic Rifle, or Shock Bell.
split|Split Ghost|165|2.28|16|90|2|#a3e635|#bef264|1.12|Splits into 2 Fast Ghosts unless shattered with a Belfry + Spirit Lantern Ice Break!
heavy|Heavy Ghost|295|1.74|20|105|3|#f87171|#fb7185|1.32|Tough armored Dread Knight. Dissolve its shell with Alchemist, Banshee Chime, Spirit Lantern, or Spectrometer.
porcelain|Porcelain Golem|420|2.16|25|145|3|#e7d7c1|#c084fc|1.24|Hard glazed armor shell that bursts into 2 Split Ghosts! Melt with Alchemist, Spirit Lantern, or Marksman.
wraith_knight|Phantom Steed|520|3.45|40|260|5|#312e81|#38bdf8|1.28|CLOAKED & ARMORED nightmare charger! Reveal with Seance Shrine or Relic Rifle, then melt with Alch/Aether!
ship|Ghost Ship|1080|1.26|60|420|6|#2dd4bf|#0ea5e9|1.25|Floating spectral galleon! Resists slows & bursts into 1 Heavy + 2 Fast Ghosts when sunk.
dreadnought|Crimson Dreadnought|2700|1.0|130|880|10|#b91c1c|#fbbf24|1.48|Colossal ironclad war-dirigible! Resists stuns & releases 2 Ghost Ships when destroyed.
boss|Ghost King|2100|1.22|105|680|8|#fbbf24|#f43f5e|1.75|Phantom Sovereign! Rallies allies, summons escorts, & unleashes elites in late rounds.`

export const GHOST_SPECS = Object.fromEntries(
  GHOST_RAW.split('\n').map((row) => {
    const [type, name, sHp, sSpd, sRew, sScr, sDmg, color, glow, sScl, tip] = row.split('|')
    const [hp, speed, reward, score, damage, scale] = [sHp, sSpd, sRew, sScr, sDmg, sScl].map(
      Number,
    )
    return [type, { type, name, hp, speed, reward, score, damage, color, glow, scale, tip }]
  }),
) as Record<GhostType, GhostSpec>
