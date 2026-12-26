// Ngọc: `fit` là [chỉ số, lượng ở cấp 1] theo nhóm ô đồ. Số viên đang có nằm chung chỗ với nguyên liệu, ở `player.mats`.
const KINDS = {
  ruby: { name: 'Hồng Ngọc', color: '#ff4a4a', fit: { weapon: ['damage', 3], armor: ['maxHp', 14], jewel: ['elite', 0.04] } },
  sapphire: { name: 'Lam Ngọc', color: '#5aa0ff', fit: { weapon: ['cdr', 0.015], armor: ['energy', 5], jewel: ['regen', 0.3] } },
  emerald: { name: 'Lục Ngọc', color: '#4fe08a', fit: { weapon: ['critDamage', 0.07], armor: ['speed', 0.01], jewel: ['luck', 0.05] } },
  topaz: { name: 'Hoàng Ngọc', color: '#ffc23d', fit: { weapon: ['crit', 0.014], armor: ['armor', 7], jewel: ['critDamage', 0.06] } },
  onyx: { name: 'Hắc Ngọc', color: '#a88cc8', fit: { weapon: ['minion', 0.05], armor: ['regen', 0.2], jewel: ['cdr', 0.012] } },
};
const GRADES = ['Nứt', 'Sáng', 'Hoàn Mỹ'], GROWTH = [1, 2, 3.5]; // ba viên cấp dưới mạnh hơn một viên cấp trên, đổi lại tốn ba lỗ

export const GEMS = Object.fromEntries(Object.entries(KINDS).flatMap(([kind, { name, color, fit }]) => GRADES.map((grade, i) => [`${kind}${i + 1}`, {
  kind, level: i + 1, name: `${name} ${grade}`, color, next: i < 2 ? `${kind}${i + 2}` : null,
  fit: Object.fromEntries(Object.entries(fit).map(([group, [stat, v]]) => [group, [stat, Math.round(v * GROWTH[i] * 1000) / 1000]])),
}])));

export const rollGem = (rng) => `${rng.pick(Object.keys(KINDS))}1`;
