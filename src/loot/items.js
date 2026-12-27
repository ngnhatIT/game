import { GEMS } from './gems.js';
import { rollPower } from './powers.js';
import { CLASSES, hero } from '../classes/index.js';

export const RARITIES = [
  { name: 'Thường', color: '#d8d8d8' },
  { name: 'Ma Thuật', color: '#5b8cff' },
  { name: 'Hiếm', color: '#ffd84a' },
  { name: 'Huyền Thoại', color: '#ff8000' },
  { name: 'Thần Thoại', color: '#d14dff' },
];
export const SLOTS = { weapon: 'Vũ Khí', offhand: 'Tay Trái', helm: 'Mũ', armor: 'Giáp', gloves: 'Găng', boots: 'Giày', amulet: 'Dây Chuyền', ring: 'Nhẫn' };
// Nhóm ô: quyết định ngọc cho gì và phân giải ra gì.
export const GROUPS = { weapon: 'weapon', offhand: 'weapon', helm: 'armor', armor: 'armor', gloves: 'armor', boots: 'armor', amulet: 'jewel', ring: 'jewel' };
export const STAT_LABELS = {
  damage: 'Sát thương', armor: 'Giáp', crit: 'Tỷ lệ chí mạng', critDamage: 'Sát thương chí mạng', maxHp: 'Máu tối đa',
  cdr: 'Giảm hồi chiêu', speed: 'Tốc chạy', minion: 'Sát thương lính', elite: 'Sát thương tinh anh', luck: 'May mắn', energy: 'Năng lượng tối đa', regen: 'Hồi năng lượng',
};
const PERCENT = new Set(['crit', 'critDamage', 'cdr', 'speed', 'minion', 'elite', 'luck']);
// Bước nhỏ nhất hiện ra được của một chỉ số.
const STEPS = Object.fromEntries(Object.keys(STAT_LABELS).map((k) => [k, PERCENT.has(k) ? 1000 : k === 'regen' ? 10 : 1]));
export const toSteps = (key, v) => Math.round(v * STEPS[key]);
export const fromSteps = (key, n) => n / STEPS[key];
export const formatStat = (key, v) => (PERCENT.has(key) ? `${Math.round(v * 1000) / 10}%` : `${Math.round(v * STEPS[key]) / STEPS[key]}`).replace('.', ',');

const WEIGHTS = [0.57, 0.298, 0.12, 0.012]; // Huyền Thoại chủ yếu từ boss, mỗi vòng ba con: quái mà rơi 3% thì hết vòng đầu đã mặc năm món
const POWER = [1, 1.35, 1.8, 2.3, 2.8];
// Tên vũ khí theo lớp, ở classes/<lớp>/data.js.
const BASES = {
  offhand: ['Sách Da Người', 'Đèn Hồn', 'Sọ Tế', 'Lư Hương Tang'],
  helm: ['Mũ Trùm Tang', 'Mặt Nạ Sọ', 'Vương Miện Gai', 'Mũ Sắt Mộ Địa'],
  armor: ['Áo Choàng Tang', 'Giáp Xương Sườn', 'Pháp Bào Mộ Địa', 'Giáp Da Người Chết'],
  gloves: ['Găng Đốt Ngón', 'Găng Liệm', 'Vuốt Xương', 'Găng Kẻ Đào Mộ'],
  boots: ['Giày Tang', 'Ủng Bùn Mộ', 'Giày Ống Xương', 'Ủng Kẻ Gác Đêm'],
  amulet: ['Bùa Răng', 'Dây Chuyền Hồn', 'Mề Đay Tang', 'Chuỗi Đốt Sống'],
  ring: ['Nhẫn Ấn', 'Nhẫn Đốt Ngón', 'Vòng Huyết Thạch', 'Nhẫn Tang Lễ'],
};
const SUFFIX = ['Gỉ Sét', 'của Bóng Đêm', 'của Kẻ Bất Tử'];
const LEGENDS = {
  offhand: [['Kinh Không Lời', 'Trang nào cũng trắng, trừ trang ghi tên bạn.'], ['Đèn Của Người Lái Đò', 'Nó chỉ soi sáng lối đi một chiều.']],
  helm: [['Vương Miện Rỗng', 'Cái đầu cuối cùng đội nó vẫn còn đang nói.'], ['Mắt Thứ Ba Của Nữ Tu', 'Bà thấy trước cái chết của mình và vẫn mỉm cười.']],
  armor: [['Tấm Liệm Vua Chết', 'Vị vua không cần nó nữa. Bạn thì cần.'], ['Lồng Ngực Kẻ Khổng Lồ', 'Bên trong đôi khi vẫn nghe tiếng tim đập.']],
  gloves: [['Bàn Tay Kẻ Treo Cổ', 'Các ngón vẫn siết lại lúc nửa đêm.'], ['Móng Của Bầy Quạ', 'Chúng để lại móng, như một lời hẹn.']],
  boots: [['Bước Chân Không Bóng', 'Dấu chân dừng lại giữa cánh đồng tuyết.'], ['Ủng Người Đưa Tang', 'Đi mòn chín đôi, chưa đưa ai trở về.']],
  amulet: [['Trái Tim Hóa Đá', 'Đập mỗi năm một nhịp, vào đúng đêm nay.'], ['Tiếng Khóc Bị Nhốt', 'Áp vào tai, bạn nhận ra giọng mình.']],
  ring: [['Con Mắt Vực Thẳm', 'Nó chớp mắt khi bạn không nhìn.'], ['Lời Thề Máu', 'Ký bằng máu, trả bằng linh hồn.']],
};
const MYTHS = {
  offhand: ['Sổ Sinh Tử', 'Mực còn ướt ở dòng cuối.'],
  helm: ['Vương Miện Đêm Vô Tận', 'Mặt trời từng cúi đầu trước nó.'],
  armor: ['Da Của Thần Đã Chết', 'Vết thương trên ngực áo chưa bao giờ khép miệng.'],
  gloves: ['Đôi Tay Nặn Ra Xương', 'Người đầu tiên được nặn từ đôi tay này đã không biết ơn.'],
  boots: ['Bước Qua Cõi Âm', 'Mỗi bước là một người bị bỏ lại.'],
  amulet: ['Linh Hồn Của Malgrath', 'Hắn vẫn đang tìm nó.'],
  ring: ['Vòng Tròn Cuối Cùng', 'Không có điểm đầu, và đã có điểm cuối.'],
};
// `p` lớn dần theo bậc và độ sâu. Chỉ số có trần hoặc nhân thẳng vào lối chơi thì lớn chậm hơn.
const AFFIX = {
  damage: (r, p) => r.range(3, 6) * p,
  armor: (r, p) => r.range(5, 10) * p,
  crit: (r, p) => r.range(0.02, 0.04) * p,
  critDamage: (r, p) => r.range(0.08, 0.16) * p,
  maxHp: (r, p) => r.range(12, 24) * p,
  cdr: (r, p) => r.range(0.02, 0.035) * Math.sqrt(p),
  speed: (r, p) => r.range(0.02, 0.035) * Math.sqrt(p),
  minion: (r, p) => r.range(0.05, 0.1) * Math.sqrt(p),
  elite: (r, p) => r.range(0.04, 0.08) * Math.sqrt(p),
  luck: (r, p) => r.range(0.05, 0.1) * Math.sqrt(p),
  energy: (r, p) => r.range(5, 10) * Math.sqrt(p),
  regen: (r, p) => r.range(0.4, 0.8) * Math.sqrt(p),
};
// Chỉ số chính của ô: [tên, số dòng phụ mà nó đáng giá]. Tám ô chia nhau khoảng 1,3 lần sức mạnh của ba ô cũ.
const MAIN = { weapon: ['damage', 2.4], offhand: ['damage', 1.1], helm: ['maxHp', 1.5], armor: ['armor', 2.8], gloves: ['critDamage', 1], boots: ['speed', 1], amulet: ['cdr', 1], ring: ['crit', 1.3] };
const AFFIX_SHARE = 0.65;
const linesOf = () => Object.keys(AFFIX).filter((k) => k !== 'minion' || CLASSES[hero.id].minions); // lớp không có lính thì không ra dòng sát thương lính
export const mainStat = (slot) => MAIN[slot][0];

const POTENTIAL = [0, 2, 3, 4, 5]; // Tiềm Lực: số lần chế tác còn lại
export const potentialOf = (item) => item.potential ?? POTENTIAL[item.rarity]; // đồ từ bản lưu cũ chưa có trường này
export const MYTHIC = 4, MYTHIC_DEPTH = 3, MYTHIC_CHANCE = 0.06; // phần đồ Huyền Thoại hóa Thần Thoại, từ vòng 3

let nextId = 1;

// Phòng giữa hầm có quái cấp khoảng 1,5: đồ mua, đồ thưởng phải ngang đồ nhặt ở đúng độ sâu đó.
export const itemPower = (depth) => 1.5 * (1 + (depth - 1) * 0.35);

// `luck` làm dày phần Hiếm trở lên. Không bao giờ ra Thần Thoại: bậc đó chỉ drops.js được cho.
export function rollRarity(rng, min = 0, luck = 0) {
  const weights = WEIGHTS.map((w, i) => (i < min ? 0 : i >= 2 ? w * (1 + luck) : w));
  let roll = rng.next() * weights.reduce((a, b) => a + b), rarity = min;
  while (rarity < 3 && (roll -= weights[rarity]) > 0) rarity++;
  return rarity;
}

const rollLine = (rng, key, grade, share) => fromSteps(key, Math.max(1, toSteps(key, AFFIX[key](rng, grade) * share)));

/** Khoảng của chỉ số chính, để xem trước khi chế: [thấp nhất, cao nhất]. */
export function mainRange(slot, rarity, power) {
  const [key, share] = MAIN[slot], p = POWER[rarity] * (0.8 + 0.2 * power);
  return [(a) => a, (a, b) => b].map((range) => rollLine({ range }, key, p, share));
}

function rollSockets(rng, slot, rarity) {
  if (rarity < 2 || !rng.chance([0, 0, 0.35, 0.6, 1][rarity])) return undefined;
  return Array(slot === 'weapon' || slot === 'armor' ? (rarity > 2 ? 2 : 1) : 1).fill(null);
}

// `rarity` và `slot`: cửa hàng ép sẵn, đồ rơi thì để ngẫu nhiên.
export function generateItem(rng, power, minRarity = 0, { rarity = rollRarity(rng, minRarity), slot = rng.pick(Object.keys(SLOTS)) } = {}) {
  const p = POWER[rarity] * (0.8 + 0.2 * power), [main, share] = MAIN[slot];
  const stats = { [main]: rollLine(rng, main, p, share) };
  const { weapons } = CLASSES[hero.id], mine = (table, own) => (slot === 'weapon' ? own : table[slot]);
  const keys = linesOf().filter((k) => k !== main);
  for (let i = 0; i < rarity; i++) {
    const k = keys.splice(rng.int(0, keys.length - 1), 1)[0];
    stats[k] = rollLine(rng, k, p, AFFIX_SHARE);
  }
  const own = rarity === MYTHIC ? mine(MYTHS, weapons.myth) : rarity === 3 ? rng.pick(mine(LEGENDS, weapons.legends)) : null;
  return {
    id: nextId++, slot, rarity, stats, plus: 0,
    name: own ? own[0] : `${rng.pick(mine(BASES, weapons.bases))} ${SUFFIX[rarity]}`,
    flavor: own?.[1],
    value: Math.round(8 * p * (rarity + 1) ** 2),
    power: own ? rollPower(rng) : undefined,
    sockets: rollSockets(rng, slot, rarity), potential: POTENTIAL[rarity], grade: Math.round(p * 100) / 100,
  };
}

/** Các dòng tôi lại được: mọi chỉ số trừ chỉ số chính, vì cấp rèn nằm trên dòng đó. */
export const rerollable = (item) => Object.keys(item.stats).filter((k) => k !== mainStat(item.slot));

/** Tôi lại dòng `key`: ra một dòng khác, hoặc chính nó với số không thấp hơn cũ; không bao giờ trùng dòng đang có. */
export function rerollLine(rng, item, key) {
  // Đồ cũ chưa ghi `grade` thì suy ngược từ giá gốc.
  const grade = item.grade ?? (item.base?.value ?? item.value) / (8 * (item.rarity + 1) ** 2);
  const next = rng.pick(linesOf().filter((k) => k === key || !(k in item.stats)));
  item.stats = Object.fromEntries(Object.entries(item.stats).map(([k, v]) => (k === key ? [next, Math.max(next === key ? v : 0, rollLine(rng, next, grade, AFFIX_SHARE))] : [k, v])));
  return next;
}

/** Chỉ số thật của món: gồm cả ngọc đang khảm. */
export function itemStats(item) {
  const s = { ...item.stats };
  for (const id of item.sockets ?? []) {
    if (!GEMS[id]) continue;
    const [key, v] = GEMS[id].fit[GROUPS[item.slot]];
    s[key] = (s[key] ?? 0) + v;
  }
  return s;
}

// Một con số để xếp thứ tự và chỉ hơn kém nhanh: mỗi chỉ số tính theo dòng phụ trung bình ở bậc Thường.
const UNIT = Object.fromEntries(Object.keys(AFFIX).map((k) => [k, AFFIX[k]({ range: (a, b) => (a + b) / 2 }, 1)]));
const POWER_WORTH = 4;
export const itemScore = (item) => (item ? Object.entries(itemStats(item)).reduce((n, [k, v]) => n + v / UNIT[k], item.power ? POWER_WORTH : 0) : 0);

export const BAG_SIZE = 40;

export class Inventory {
  constructor() {
    this.bag = Array(BAG_SIZE).fill(null);
    this.equipment = Object.fromEntries(Object.keys(SLOTS).map((slot) => [slot, null]));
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
    if (!item || item.locked) return 0;
    this.bag[i] = null;
    return item.value;
  }

  /** Xếp theo bậc, rồi ô đồ, rồi độ mạnh; ô trống dồn về cuối. */
  sort() {
    const slots = Object.keys(SLOTS);
    this.bag.sort((a, b) => !a - !b || (a ? b.rarity - a.rarity || slots.indexOf(a.slot) - slots.indexOf(b.slot) || itemScore(b) - itemScore(a) : 0));
  }

  /** Đồ rác: Ma Thuật trở xuống, chưa khóa, chưa đầu tư gì và không hơn món đang mặc. Trả về các chỉ số ô túi. */
  get junk() {
    return this.bag.flatMap((item, i) => {
      if (!item || item.rarity > 1 || item.locked || item.plus || item.sockets?.some(Boolean)) return [];
      const worn = this.equipment[item.slot];
      return worn && itemScore(item) <= itemScore(worn) ? [i] : [];
    });
  }
}
