import { generateItem, itemPower } from '../loot/items.js';
import { UNIQUES } from '../loot/uniques.js';

// Phúc phần vĩnh viễn: quà của việc viết tay, cộng dồn ở `player.gifts`, tính vào chỉ số trong `refreshStats`.
const PERCENT = ['armor', 'crit', 'find'];
export const GIFTS = {
  points: 'điểm kỹ năng', life: 'máu tối đa', energy: 'năng lượng tối đa', armor: 'giáp', crit: 'chí mạng', find: 'vàng rơi', potions: 'sức chứa bình',
};
/** Quà ghi 3 hay 0.03 đều hiểu là 3%. */
const share = (k, v) => (PERCENT.includes(k) && v >= 1 ? v / 100 : v);
const amount = (k, v) => (PERCENT.includes(k) ? `${Math.round(share(k, v) * 1000) / 10}%`.replace('.', ',') : `${v}`);
export const giftLines = (gifts) => Object.keys(GIFTS).filter((k) => gifts?.[k]).map((k) => `+${amount(k, gifts[k])} ${GIFTS[k]}`);

/** Trao một món thưởng: túi đầy thì món ấy chờ ở `player.owed`, vào bản lưu cùng nhân vật. */
export const hand = (p, item) => { if (!p.inventory.add(item)) (p.owed ??= []).push(item); };
/** Túi vừa có ô trống thì món đang chờ tự vào. Gọi mỗi giây. */
export function handOver({ player: p, ui }) {
  const owed = p.owed ?? [], had = owed.length;
  while (owed.length && p.inventory.add(owed[0])) ui.toast(`Đã nhận phần thưởng còn chờ: ${owed.shift().name}`, '#ffd98a');
  if (owed.length > (p.owedTold ?? 0)) ui.toast(`Túi đầy: ${owed.length} món thưởng đang chờ, có ô trống là tự vào túi`, '#ff8a6a', undefined, 'bag');
  p.owedTold = owed.length;
  if (had > owed.length) ui.inventory.refresh();
}

/** Trả một phần thưởng `{gold, xp, mats, item, gift, unique}`. Kinh nghiệm cộng sau cùng vì lên cấp kéo theo hình và tiếng. */
export function grant({ player: p, rng, zones }, reward, bonus = 0) {
  if (!reward) return;
  const power = itemPower(zones.depth) + bonus, { gold = 0, xp = 0, mats, item, gift, unique } = reward;
  p.gold += gold;
  for (const id in mats) p.mats[id] = (p.mats[id] ?? 0) + mats[id];
  if (item) hand(p, generateItem(rng, power, item, { rarity: item }));
  if (unique) {
    const own = Object.values(UNIQUES).flat().find((u) => u.id === unique || u.name === unique);
    hand(p, own ? Object.assign(generateItem(rng, power, 0, { slot: own.slot, rarity: 3 }), own) : generateItem(rng, power, 3, { rarity: 3 }));
  }
  if (gift) {
    p.gifts ??= {};
    for (const k in gift) if (GIFTS[k]) p.gifts[k] = (p.gifts[k] ?? 0) + share(k, gift[k]);
    if (gift.points) p.tree.points += gift.points;
    p.refreshStats?.();
  }
  if (xp) p.earn(xp);
}
