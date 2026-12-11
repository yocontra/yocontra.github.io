import { formatNumber } from '../../shared/utils/format.ts'
import { getTodayDateKey, hashString, mulberry32 } from '../../shared/utils/random.ts'
import type { ContractKind, DailyContract, DailyHauntProfile, TeaType } from '../types.ts'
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
  ['Blood Moon Fog', '+20% Moon-Shard Tips', '#120c21', 1.2, 1.0],
  ['Phantom Mist', 'Longer Keepsake Shimmer', '#0b1121', 1.1, 0.92],
  ['Poltergeist Gale', '2× Poltergeist Calm Bonus', '#170b24', 1.15, 1.12],
  ['Eerie Stillness', '+15% Guest Patience', '#0d0f21', 1.1, 0.88],
  ['Sacred Hearthlight', '+30% Blessed Offering Bonus', '#181024', 1.15, 0.96],
] as const

const DAILY_VIPS: readonly (readonly [string, string, string, TeaType])[] = [
  ['Eclipse Sovereign', '#1b1230', '#d97706', 'amber'],
  ['Mistress Umbra', '#102c36', '#0d9488', 'moonmint'],
  ['Countess Nocturne', '#34112c', '#e11d48', 'starberry'],
  ['Oracle Solstice', '#1d1842', '#7c3aed', 'moonmint'],
]

const makeContract = ([id, label, target, rewardShards, rewardScore]: readonly [
  ContractKind,
  string,
  number,
  number,
  number,
]): DailyContract => ({ id, label, target, progress: 0, rewardShards, rewardScore, claimed: false })

function buildRotatingContract(rng: () => number): DailyContract {
  const blessTarget = 1 + Math.floor(rng() * 2)
  const keepsakeTarget = 1 + Math.floor(rng() * 2)
  return rng() < 0.5
    ? makeContract([
        'bless_offerings',
        `Bless ${formatNumber(blessTarget)} Offering${blessTarget > 1 ? 's' : ''} at Hearth`,
        blessTarget,
        55,
        450,
      ])
    : makeContract([
        'reunite_keepsakes',
        `Reunite ${formatNumber(keepsakeTarget)} Lost Keepsake${keepsakeTarget > 1 ? 's' : ''}`,
        keepsakeTarget,
        55,
        450,
      ])
}

/** Deterministic calendar-seeded Daily Moon Phase, Forecast, Featured Relic, Daily VIP & Rotating Contracts. */
export function getDailyHauntProfile(date = new Date()): DailyHauntProfile {
  const dateKey = getTodayDateKey(date)
  const rng = mulberry32(hashString(`moonbell-manor:${dateKey}`))
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)] ?? (arr[0] as T)

  const [forecastName, forecastBonus, skyTint, shardMultiplier, hauntSpeedScale] = pick(FORECASTS)
  const [vipName, vipColor, vipAccent, vipFavoriteTea] = pick(DAILY_VIPS)
  const moonPhaseName = pick(MOON_PHASES)
  const featuredRelic = pick(MANOR_RELICS).id
  const teaTarget = 5 + Math.floor(rng() * 3)
  const calmTarget = 2 + Math.floor(rng() * 3)

  return {
    dateKey,
    moonPhaseName,
    forecastName,
    forecastBonus,
    skyTint,
    shardMultiplier,
    hauntSpeedScale,
    vipName,
    vipColor,
    vipAccent,
    vipFavoriteTea,
    featuredRelic,
    contracts: [
      makeContract([
        'serve_teas',
        `Deliver ${formatNumber(teaTarget)} Spirit Offerings`,
        teaTarget,
        45,
        350,
      ]),
      makeContract([
        'calm_props',
        `Calm ${formatNumber(calmTarget)} Floating Chair${calmTarget > 1 ? 's' : ''}`,
        calmTarget,
        50,
        400,
      ]),
      buildRotatingContract(rng),
    ],
  }
}
