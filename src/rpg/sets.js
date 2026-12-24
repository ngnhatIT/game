import { generateItem } from '../loot/items.js';
import { MATERIALS } from './materials.js';

// `stats` cộng thẳng khi đủ 2 món; hiệu ứng 3 món nằm ở combat.js, con số trong mô tả là hợp đồng.
export const SETS = {
  grave: {
    name: 'Canh Mộ', color: '#7fd66b', stats: { maxHp: 60, armor: 25 },
    bonus: { 2: '+60 máu tối đa, +25 giáp', 3: 'Quái bạn hạ nổ tung thành gai xương, gây 120% sát thương trong 3 mét.' },
  },
  blood: {
    name: 'Huyết Nguyệt', color: '#ff5470', stats: { crit: 0.08, critDamage: 0.25 },
    bonus: { 2: '+8% tỷ lệ chí mạng, +25% sát thương chí mạng', 3: 'Đòn chí mạng hồi 3% máu tối đa, nhiều nhất 4 lần mỗi giây.' },
  },
};

const NAMES = {
  grave: { weapon: 'Đại Hái Canh Mộ', armor: 'Áo Choàng Canh Mộ', ring: 'Nhẫn Canh Mộ' },
  blood: { weapon: 'Lưỡi Hái Huyết Nguyệt', armor: 'Huyết Bào', ring: 'Mắt Huyết Nguyệt' },
};
const COST = {
  grave: { weapon: { bone: 14, steel: 6, soul: 1 }, armor: { bone: 18, cloth: 6, soul: 1 }, ring: { bone: 10, steel: 4, soul: 1 } },
  blood: { weapon: { cloth: 10, steel: 8, soul: 2 }, armor: { cloth: 16, steel: 5, soul: 2 }, ring: { cloth: 8, bone: 10, soul: 2 } },
};
export const RECIPES = Object.keys(SETS).flatMap((set) => Object.keys(NAMES[set]).map((slot) => ({
  id: `${set}_${slot}`, set, slot, name: NAMES[set][slot], gold: set === 'grave' ? 250 : 400, mats: COST[set][slot],
})));

export function setCounts(equipment) {
  const n = {};
  for (const item of Object.values(equipment)) if (item?.set) n[item.set] = (n[item.set] ?? 0) + 1;
  return n;
}

export function makeSetItem(rng, recipe, power) {
  const item = generateItem(rng, power * 1.25, 0, { slot: recipe.slot, rarity: 2 });
  return Object.assign(item, { name: recipe.name, set: recipe.set });
}

export function craft(rng, player, id, power) {
  const recipe = RECIPES.find((r) => r.id === id), fail = (reason) => ({ ok: false, reason });
  if (!recipe) return fail('Thợ Rèn không biết công thức này');
  for (const k in recipe.mats) {
    const lack = recipe.mats[k] - player.mats[k];
    if (lack > 0) return fail(`Còn thiếu ${lack} ${MATERIALS[k].name}`);
  }
  if (player.gold < recipe.gold) return fail(`Còn thiếu ${recipe.gold - player.gold} vàng`);
  if (!player.inventory.bag.includes(null)) return fail('Túi đồ đã đầy, hãy bán bớt');
  for (const k in recipe.mats) player.mats[k] -= recipe.mats[k];
  player.gold -= recipe.gold;
  const item = makeSetItem(rng, recipe, power);
  item.value = Math.min(item.value, Math.round(recipe.gold / 2)); // giá chế cố định, không để thành cách kiếm vàng
  player.inventory.add(item);
  return { ok: true, item };
}
