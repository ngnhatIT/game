import { SETS, setCounts } from '../rpg/sets.js';

export const CRIT_CAP = 0.75;

// `bonus`: phần cộng từ cây kỹ năng; lifeShare là tỉ lệ máu tối đa, tính sau cùng.
export function computeStats(base, equipment, { lifeShare = 0, ...bonus } = {}) {
  const s = { ...base };
  for (const item of Object.values(equipment)) {
    if (item) for (const [k, v] of Object.entries(item.stats)) s[k] = (s[k] ?? 0) + v;
  }
  const sets = setCounts(equipment);
  for (const id in sets) if (sets[id] >= 2) for (const [k, v] of Object.entries(SETS[id].stats)) s[k] += v;
  for (const k in bonus) s[k] = (s[k] ?? 0) + bonus[k];
  s.maxHp = Math.round(s.maxHp * (1 + lifeShare));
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
