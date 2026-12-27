import { SETS } from '../rpg/sets.js';

// Trang phục: hình của giáp và vũ khí, tách khỏi chỉ số. `file`: có GLB riêng ở public/models/outfits; hai bộ đầu nằm sẵn trong model gốc (`tier`).
// `glow`: màu phần phát sáng. `blades`: chân và mũi lưỡi để vẽ vệt chém, cùng hệ với defs/necromancer.js. `tone`: màu vải khi lớp không có lưới riêng cho bộ này. `from`: cách mở, hiện cho người chơi.
export const OUTFITS = {
  tang: { name: 'Áo Choàng Tang', tier: 0, from: 'Có sẵn từ đầu' },
  king: { name: 'Tấm Liệm Vua Chết', tier: 3, from: 'Mặc một vũ khí hoặc giáp Huyền Thoại, hoặc xong Chương VI' },
  grave: { name: 'Canh Mộ', file: true, glow: 0x9dff6a, tone: '#4f7a3a', blades: [[0, 1.02, 0.1], [0, 0.61, 1.15]], from: 'Mặc món đầu tiên của bộ Canh Mộ' },
  blood: { name: 'Huyết Nguyệt', file: true, glow: 0xff1c2c, tone: '#a01626', blades: [[0, 1.08, 0.05], [0, 0.8, 0.97]], from: 'Mặc món đầu tiên của bộ Huyết Nguyệt, hoặc hạ Sứ Giả trong Đêm Huyết Nguyệt' },
  legion: { name: 'Quân Đoàn Câm', file: true, glow: 0x3fe6e0, tone: '#1f7a80', blades: [[0, 0.97, 0.1], [0, 1.52, 0.07]], from: 'Mặc món đầu tiên của bộ Quân Đoàn Câm' },
  marrow: { name: 'Tủy Lạnh', file: true, glow: 0x58b4ff, tone: '#3a62b0', blades: [[0, 1.03, 0.1], [0, 0.65, 1.3]], from: 'Mặc món đầu tiên của bộ Tủy Lạnh' },
  myth: { name: 'Da Của Thần Đã Chết', file: true, glow: 0x9433ff, tone: '#5a1f9a', blades: [[0, 1.05, 0.12], [0, 0.61, 1.5]], from: 'Mặc một món Thần Thoại' },
  plague: { name: 'Thầy Thuốc Dịch Hạch', file: true, glow: 0xffb02a, tone: '#8a6a1e', blades: [[0, 1.18, 0.1], [0, 0.755, 1.16]], from: 'Hạ Mẹ Đầm Lầy' },
  ember: { name: 'Vua Lò Nung', file: true, glow: 0xff6a1a, tone: '#8a3a12', blades: [[0, 0.72, 0.3], [0, 1.5, 0.32]], from: 'Hạ Khổng Lồ Tro' },
  frost: { name: 'Nữ Tu Băng Giá', file: true, glow: 0x7fe8ff, tone: '#6fa8c8', blades: [[0, 1.03, 0.08], [0, 0.85, 1.25]], from: 'Hạ chúa tể Đèo Băng Khóc' },
};
for (const id in OUTFITS) OUTFITS[id].id = id;

// Thuốc nhuộm: chỉ ăn vào vải và da sẫm màu, xương và kim loại giữ nguyên.
export const DYES = {
  crimson: { name: 'Đỏ Huyết Dụ', color: '#c2182e' }, moss: { name: 'Lục Rêu Mộ', color: '#4f8a3a' }, abyss: { name: 'Lam Vực Thẳm', color: '#2452c8' },
  violet: { name: 'Tím Tà Thuật', color: '#8a2fd0' }, bone: { name: 'Trắng Tang', color: '#d8cfbd' }, gold: { name: 'Vàng Lăng Tẩm', color: '#c98a1e' },
  ash: { name: 'Đen Than', color: '#3a3a40' }, teal: { name: 'Ngọc Hồn', color: '#14a08a' },
};

const FULL = Object.fromEntries(Object.entries(SETS).map(([id, s]) => [id, Math.max(...Object.keys(s.bonus))]));

/** Hình mà món `item` tự mang; mặc trọn bộ thì cả người theo bộ đó dù bộ không có ô này. */
export function lookOf(item, counts = {}) {
  const full = Object.keys(counts).find((id) => counts[id] >= FULL[id]);
  if (item?.set) return item.set;
  if (full) return full;
  return ['tang', 'tang', 'tang', 'king', 'myth'][item?.rarity ?? 0];
}
