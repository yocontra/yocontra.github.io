import { formatNumber } from '../../shared/utils/format.ts'
import { getTodayDateKey, hashString, mulberry32 } from '../../shared/utils/random.ts'
import type { DailyContract, DailyHauntProfile, TeaType } from '../types.ts'
import { MANOR_RELICS } from './catalog.ts'

const MOON_PHASES = [
  'Waxing Crescent',
  'Silver Quarter',
  'Gibbous Glow',
  'Harvest Full Moon',
  'Amethyst Eclipse',
  'Waning Veil',
  'New Moon Shadow',
] as const

const FORECASTS = [
  {
    name: 'Blood Moon Fog',
    bonusLabel: '+20% Moon-Shard Tips',
    skyTint: '#120c21',
    shardMultiplier: 1.2,
    hauntSpeedScale: 1.0,
  },
  {
    name: 'Phantom Mist',
    bonusLabel: 'Longer Keepsake Shimmer',
    skyTint: '#0b1121',
    shardMultiplier: 1.1,
    hauntSpeedScale: 0.92,
  },
  {
    name: 'Poltergeist Gale',
    bonusLabel: '2× Poltergeist Calm Bonus',
    skyTint: '#170b24',
    shardMultiplier: 1.15,
    hauntSpeedScale: 1.12,
  },
  {
    name: 'Eerie Stillness',
    bonusLabel: '+15% Guest Patience',
    skyTint: '#0d0f21',
    shardMultiplier: 1.1,
    hauntSpeedScale: 0.88,
  },
  {
    name: 'Sacred Hearthlight',
    bonusLabel: '+30% Blessed Offering Bonus',
    skyTint: '#181024',
    shardMultiplier: 1.15,
    hauntSpeedScale: 0.96,
  },
] as const

interface DailyVipSpec {
  readonly name: string
  readonly color: string
  readonly accent: string
  readonly tea: TeaType
}

const DAILY_VIPS: readonly [DailyVipSpec, ...DailyVipSpec[]] = [
  {
    name: 'Eclipse Sovereign',
    color: '#1b1230',
    accent: '#d97706',
    tea: 'amber',
  },
  {
    name: 'Mistress Umbra',
    color: '#102c36',
    accent: '#0d9488',
    tea: 'moonmint',
  },
  {
    name: 'Countess Nocturne',
    color: '#34112c',
    accent: '#e11d48',
    tea: 'starberry',
  },
  {
    name: 'Oracle Solstice',
    color: '#1d1842',
    accent: '#7c3aed',
    tea: 'moonmint',
  },
]

function buildRotatingContract(rng: () => number): DailyContract {
  const blessTarget = 1 + Math.floor(rng() * 2)
  const keepsakeTarget = 1 + Math.floor(rng() * 2)
  if (rng() < 0.5) {
    return {
      id: 'bless_offerings',
      label: `Bless ${formatNumber(blessTarget)} Offering${blessTarget > 1 ? 's' : ''} at Hearth`,
      target: blessTarget,
      progress: 0,
      rewardShards: 55,
      rewardScore: 450,
      claimed: false,
    }
  }
  return {
    id: 'reunite_keepsakes',
    label: `Reunite ${formatNumber(keepsakeTarget)} Lost Keepsake${keepsakeTarget > 1 ? 's' : ''}`,
    target: keepsakeTarget,
    progress: 0,
    rewardShards: 55,
    rewardScore: 450,
    claimed: false,
  }
}

/** Deterministic calendar-seeded Daily Moon Phase, Forecast, Featured Relic, Daily VIP & Rotating Contracts. */
export function getDailyHauntProfile(date = new Date()): DailyHauntProfile {
  const dateKey = getTodayDateKey(date)
  const rng = mulberry32(hashString(`moonbell-manor:${dateKey}`))

  const forecast = FORECASTS[Math.floor(rng() * FORECASTS.length)] ?? FORECASTS[0]
  const vip = DAILY_VIPS[Math.floor(rng() * DAILY_VIPS.length)] ?? DAILY_VIPS[0]
  const moonPhaseName = MOON_PHASES[Math.floor(rng() * MOON_PHASES.length)] ?? MOON_PHASES[0]
  const featuredRelic = (MANOR_RELICS[Math.floor(rng() * MANOR_RELICS.length)] ?? MANOR_RELICS[0])
    .id

  const teaTarget = 5 + Math.floor(rng() * 3)
  const calmTarget = 2 + Math.floor(rng() * 3)
  const rotatingThird = buildRotatingContract(rng)

  return {
    dateKey,
    moonPhaseName,
    forecastName: forecast.name,
    forecastBonus: forecast.bonusLabel,
    skyTint: forecast.skyTint,
    shardMultiplier: forecast.shardMultiplier,
    hauntSpeedScale: forecast.hauntSpeedScale,
    vipName: vip.name,
    vipColor: vip.color,
    vipAccent: vip.accent,
    vipFavoriteTea: vip.tea,
    featuredRelic,
    contracts: [
      {
        id: 'serve_teas',
        label: `Deliver ${formatNumber(teaTarget)} Spirit Offerings`,
        target: teaTarget,
        progress: 0,
        rewardShards: 40,
        rewardScore: 300,
        claimed: false,
      },
      {
        id: 'calm_props',
        label: `Calm ${formatNumber(calmTarget)} Floating Props`,
        target: calmTarget,
        progress: 0,
        rewardShards: 45,
        rewardScore: 350,
        claimed: false,
      },
      rotatingThird,
    ],
  }
}
