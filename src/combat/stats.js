import { SETS, setCounts } from '../rpg/sets.js';

export const CRIT_CAP = 0.75;

export function computeStats(base, equipment) {
  const s = { ...base };
  for (const item of Object.values(equipment)) {
    if (item) for (const [k, v] of Object.entries(item.stats)) s[k] = (s[k] ?? 0) + v;
  }
  const sets = setCounts(equipment);
  for (const id in sets) if (sets[id] >= 2) for (const [k, v] of Object.entries(SETS[id].stats)) s[k] += v;
  s.crit = Math.min(CRIT_CAP, s.crit);
  return s;
}

export const equippedPowers = (equipment) => new Set(Object.values(equipment).flatMap((item) => item?.power ?? []));

export function rollDamage(rng, stats, mult) {
  const crit = rng.chance(stats.crit);
  return { amount: stats.damage * mult * rng.range(0.85, 1.15) * (crit ? stats.critDamage : 1), crit };
}

// 100 giáp giảm 50%, lợi ích giảm dần, không bao giờ miễn nhiễm.
export const mitigate = (dmg, armor) => Math.max(1, (dmg * 100) / (100 + armor));
