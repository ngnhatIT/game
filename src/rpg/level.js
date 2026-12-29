import { TYPES } from '../entities/types.js';

export const MAX_LEVEL = 30;
const GROWTH = 0.04;
const BOSS_XP = { boss: 260, matron: 200, colossus: 200, abbess: 200, captain: 220, ferryman: 240 }; // boss không nằm trong TYPES

export const xpNeed = (level) => (level >= MAX_LEVEL ? Infinity : Math.round(50 * level ** 1.65));
// Tinh anh hóa từ quái thường đáng giá bằng cả nhóm nhỏ.
export const xpOf = (m) => Math.round((TYPES[m.type]?.xp ?? BOSS_XP[m.type]) * (m.elite && TYPES[m.type] && !TYPES[m.type].elite ? 6 : 1) * (m.level ?? 1));

export function baseAt(base, level) {
  const k = 1 + GROWTH * (level - 1);
  return { ...base, damage: base.damage * k, maxHp: Math.round(base.maxHp * k) };
}

// Trả về số cấp vừa lên; dư kinh nghiệm thì chuyển sang cấp sau.
export function gainXp(p, amount) {
  if (p.level >= MAX_LEVEL || !Number.isFinite(amount)) return 0; // NaN mà cộng vào là hỏng bản lưu mãi mãi
  let ups = 0;
  p.xp += amount;
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level++;
    ups++;
    p.xpNext = xpNeed(p.level);
  }
  if (p.level >= MAX_LEVEL) p.xp = 0;
  return ups;
}
