import { rollPower } from './powers.js';

export const RARITIES = [
  { name: 'Thường', color: '#d8d8d8' },
  { name: 'Ma Thuật', color: '#5b8cff' },
  { name: 'Hiếm', color: '#ffd84a' },
  { name: 'Huyền Thoại', color: '#ff8000' },
];
export const SLOTS = { weapon: 'Vũ Khí', armor: 'Giáp', ring: 'Nhẫn' };
export const STAT_LABELS = {
  damage: 'Sát thương', armor: 'Giáp', crit: 'Tỷ lệ chí mạng', critDamage: 'Sát thương chí mạng', maxHp: 'Máu tối đa',
};
const PERCENT = new Set(['crit', 'critDamage']);
export const formatStat = (key, v) => (PERCENT.has(key) ? `${Math.round(v * 1000) / 10}%` : `${Math.round(v)}`);

const WEIGHTS = [0.56, 0.29, 0.12, 0.03];
const POWER = [1, 1.35, 1.8, 2.5];
const BASES = {
  weapon: ['Lưỡi Hái', 'Liềm Xương', 'Quyền Trượng Sọ', 'Đại Hái'],
  armor: ['Áo Choàng Tang', 'Giáp Xương Sườn', 'Pháp Bào Mộ Địa', 'Giáp Da Người Chết'],
  ring: ['Nhẫn Ấn', 'Nhẫn Đốt Ngón', 'Vòng Huyết Thạch', 'Nhẫn Tang Lễ'],
};
const SUFFIX = ['Gỉ Sét', 'của Bóng Đêm', 'của Kẻ Bất Tử', ''];
const LEGENDS = {
  weapon: [['Lời Nguyền Của Malgrath', 'Lưỡi thép vẫn thì thầm tên kẻ đầu tiên nó gặt.'], ['Vầng Trăng Tàn', 'Ánh trăng cuối cùng đã đông cứng thành thép.']],
  armor: [['Tấm Liệm Vua Chết', 'Vị vua không cần nó nữa. Bạn thì cần.'], ['Lồng Ngực Kẻ Khổng Lồ', 'Bên trong đôi khi vẫn nghe tiếng tim đập.']],
  ring: [['Con Mắt Vực Thẳm', 'Nó chớp mắt khi bạn không nhìn.'], ['Lời Thề Máu', 'Ký bằng máu, trả bằng linh hồn.']],
};
const AFFIX = {
  damage: (r, p) => r.range(3, 6) * p,
  armor: (r, p) => r.range(5, 10) * p,
  crit: (r, p) => r.range(0.02, 0.04) * p,
  critDamage: (r, p) => r.range(0.08, 0.16) * p,
  maxHp: (r, p) => r.range(12, 24) * p,
};
const MAIN = {
  weapon: (r, p) => ({ damage: r.range(9, 13) * p }),
  armor: (r, p) => ({ armor: r.range(18, 26) * p }),
  ring: (r, p) => ({ crit: r.range(0.03, 0.05) * p }),
};

let nextId = 1;

// Phòng giữa hầm có quái cấp khoảng 1,5: đồ mua, đồ thưởng phải ngang đồ nhặt ở đúng độ sâu đó.
export const itemPower = (depth) => 1.5 * (1 + (depth - 1) * 0.35);

function rollRarity(rng, min) {
  const total = WEIGHTS.slice(min).reduce((a, b) => a + b);
  let roll = rng.next() * total, rarity = min;
  while (rarity < 3 && (roll -= WEIGHTS[rarity]) > 0) rarity++;
  return rarity;
}

// `rarity` và `slot`: cửa hàng ép sẵn, đồ rơi thì để ngẫu nhiên.
export function generateItem(rng, power, minRarity = 0, { rarity = rollRarity(rng, minRarity), slot = rng.pick(Object.keys(SLOTS)) } = {}) {
  const p = POWER[rarity] * (0.8 + 0.2 * power);
  const stats = MAIN[slot](rng, p);
  const keys = Object.keys(AFFIX);
  for (let i = 0; i < rarity; i++) {
    const k = keys.splice(rng.int(0, keys.length - 1), 1)[0];
    stats[k] = (stats[k] ?? 0) + AFFIX[k](rng, p * 0.7);
  }
  for (const k in stats) stats[k] = PERCENT.has(k) ? Math.round(stats[k] * 1000) / 1000 : Math.round(stats[k]);

  const legend = rarity === 3 ? rng.pick(LEGENDS[slot]) : null;
  return {
    id: nextId++, slot, rarity, stats, plus: 0,
    name: legend ? legend[0] : `${rng.pick(BASES[slot])} ${SUFFIX[rarity]}`,
    flavor: legend?.[1],
    value: Math.round(8 * p * (rarity + 1) ** 2),
    power: legend ? rollPower(rng) : undefined,
  };
}

export class Inventory {
  constructor() {
    this.bag = Array(24).fill(null);
    this.equipment = { weapon: null, armor: null, ring: null };
  }

  add(item) {
    const i = this.bag.indexOf(null);
    if (i < 0) return false;
    this.bag[i] = item;
    return true;
  }

  equip(i) {
    const item = this.bag[i];
    if (!item) return false;
    this.bag[i] = this.equipment[item.slot];
    this.equipment[item.slot] = item;
    return true;
  }

  unequip(slot) {
    const item = this.equipment[slot];
    if (!item || !this.add(item)) return false;
    this.equipment[slot] = null;
    return true;
  }

  sell(i) {
    const item = this.bag[i];
    if (!item) return 0;
    this.bag[i] = null;
    return item.value;
  }
}
