export const MAX_LEVEL = 30;
const GROWTH = 0.04;
const XP = { ghoul: 4, cultist: 5, knight: 30, boss: 260, matron: 200, colossus: 200 };

export const xpNeed = (level) => (level >= MAX_LEVEL ? Infinity : Math.round(50 * level ** 1.45));
// Tinh anh hóa từ quái thường đáng giá bằng cả nhóm nhỏ.
export const xpOf = (m) => Math.round(XP[m.type] * (m.elite && m.type !== 'knight' ? 6 : 1) * (m.level ?? 1));

export function baseAt(base, level) {
  const k = 1 + GROWTH * (level - 1);
  return { ...base, damage: base.damage * k, maxHp: Math.round(base.maxHp * k) };
}

// Trả về số cấp vừa lên; dư kinh nghiệm thì chuyển sang cấp sau.
export function gainXp(p, amount) {
  if (p.level >= MAX_LEVEL) return 0;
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
