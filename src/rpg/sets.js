import { generateItem, mainRange } from '../loot/items.js';
import { pay, shortage } from './materials.js';

// `stats` cộng thẳng khi đủ 2 món; hiệu ứng mốc sau nằm ở combat.js, main.js (legion) và player.js (marrow), con số trong mô tả là hợp đồng.
export const SETS = {
  grave: {
    name: 'Canh Mộ', color: '#7fd66b', stats: { maxHp: 60, armor: 25 },
    bonus: { 2: '+60 máu tối đa, +25 giáp', 3: 'Quái bạn hạ nổ tung thành gai xương, gây 120% sát thương trong 3 mét.' },
  },
  blood: {
    name: 'Huyết Nguyệt', color: '#ff5470', stats: { crit: 0.08, critDamage: 0.25 },
    bonus: { 2: '+8% tỷ lệ chí mạng, +25% sát thương chí mạng', 3: 'Dưới nửa máu thì gây thêm 25% sát thương. Đòn chí mạng hồi 3% máu tối đa, nhiều nhất 4 lần mỗi giây.' },
  },
  legion: {
    name: 'Quân Đoàn Câm', color: '#3fd6d0', stats: { minion: 0.2, maxHp: 40 },
    bonus: { 2: '+20% sát thương lính, +40 máu tối đa', 4: 'Quái bạn hoặc lính hạ gục đứng dậy thành Lính Xương trong 8 giây, nhiều nhất 1,5 giây một con.' },
  },
  marrow: {
    name: 'Tủy Lạnh', color: '#b9d4ff', stats: { critDamage: 0.2, energy: 20 },
    bonus: { 2: '+20% sát thương chí mạng, +20 năng lượng tối đa', 4: 'Đòn của bạn và lính làm chậm quái 1,5 giây. Đứng yên từ 1 giây thì bạn gây thêm 30% sát thương, nhấc chân là mất.' },
  },
};

const NAMES = {
  grave: { weapon: 'Đại Hái Canh Mộ', armor: 'Áo Choàng Canh Mộ', ring: 'Nhẫn Canh Mộ' },
  blood: { weapon: 'Lưỡi Hái Huyết Nguyệt', armor: 'Huyết Bào', ring: 'Mắt Huyết Nguyệt' },
  legion: { offhand: 'Tù Và Không Tiếng', helm: 'Mũ Trụ Quân Đoàn', gloves: 'Găng Người Cầm Cờ', boots: 'Ủng Hành Quân Đêm', amulet: 'Thẻ Bài Vô Danh' },
  marrow: { offhand: 'Ống Tủy Đông', helm: 'Mặt Nạ Sương Cốt', gloves: 'Vuốt Tủy Lạnh', boots: 'Giày Băng Mộ', amulet: 'Đốt Sống Buốt' },
};
const COST = {
  grave: { weapon: { bone: 14, steel: 6, soul: 1 }, armor: { bone: 18, cloth: 6, soul: 1 }, ring: { bone: 10, steel: 4, soul: 1 } },
  blood: { weapon: { cloth: 10, steel: 8, soul: 2 }, armor: { cloth: 16, steel: 5, soul: 2 }, ring: { cloth: 8, bone: 10, soul: 2 } },
  legion: { offhand: { bone: 12, steel: 6, soul: 1 }, helm: { steel: 8, cloth: 6, soul: 1 }, gloves: { cloth: 10, steel: 4, soul: 1 }, boots: { cloth: 10, bone: 6, soul: 1 }, amulet: { bone: 14, soul: 2 } },
  marrow: { offhand: { bone: 16, soul: 1 }, helm: { bone: 10, steel: 6, soul: 1 }, gloves: { bone: 12, cloth: 4, soul: 1 }, boots: { bone: 10, cloth: 6, soul: 1 }, amulet: { bone: 8, steel: 6, soul: 2 } },
};
const GOLD = { grave: 250, blood: 400, legion: 320, marrow: 320 };
export const RECIPES = Object.keys(SETS).flatMap((set) => Object.keys(NAMES[set]).map((slot) => ({
  id: `${set}_${slot}`, set, slot, name: NAMES[set][slot], gold: GOLD[set], mats: COST[set][slot],
})));

export function setCounts(equipment) {
  const n = {};
  for (const item of Object.values(equipment)) if (item?.set) n[item.set] = (n[item.set] ?? 0) + 1;
  return n;
}

const CRAFT_EDGE = 1.25;
/** Chỉ số chính món chế ra sẽ có: [thấp nhất, cao nhất]. */
export const craftRange = (recipe, power) => mainRange(recipe.slot, 2, power * CRAFT_EDGE);

export function makeSetItem(rng, recipe, power) {
  const item = generateItem(rng, power * CRAFT_EDGE, 0, { slot: recipe.slot, rarity: 2 });
  return Object.assign(item, { name: recipe.name, set: recipe.set });
}

export function craft(rng, player, id, power) {
  const recipe = RECIPES.find((r) => r.id === id), fail = (reason) => ({ ok: false, reason });
  if (!recipe) return fail('Thợ Rèn không biết công thức này');
  const why = shortage(player, recipe);
  if (why) return fail(why);
  if (!player.inventory.bag.includes(null)) return fail('Túi đồ đã đầy, hãy bán bớt');
  pay(player, recipe);
  const item = makeSetItem(rng, recipe, power);
  item.value = Math.min(item.value, Math.round(recipe.gold / 2)); // giá chế cố định, không để thành cách kiếm vàng
  player.inventory.add(item);
  return { ok: true, item };
}
