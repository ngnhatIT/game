import { GEMS } from '../loot/gems.js';
import { GROUPS, potentialOf, rerollable, rerollLine } from '../loot/items.js';
import { POWERS } from '../loot/powers.js';
import { pay, shortage } from './materials.js';

const YIELD = { weapon: 'steel', armor: 'cloth', jewel: 'bone' };
export const WORK = { reroll: 1, imprint: 2 }; // Tiềm Lực mỗi lần
export const IMPRINT_RARITY = 2;
const fail = (reason) => ({ ok: false, reason });

/** Nguyên liệu thu được khi phân giải; giá chế luôn đắt hơn nhiều nên không quay vòng được. */
export function salvageYield(item) {
  const mats = { [YIELD[GROUPS[item.slot]]]: item.rarity + 1 };
  if (item.rarity >= 3) mats.soul = item.rarity === 3 ? 1 : 3;
  return mats;
}
export const rerollCost = (item) => ({ gold: 60 + Math.round(item.value * 0.25), mats: { [YIELD[GROUPS[item.slot]]]: 3 } });
export const imprintCost = (item) => ({ gold: 150 + Math.round(item.value * 0.5), mats: { soul: 2 } });

/** Ngọc trong món trở về túi ngọc: bán hay phân giải không làm mất ngọc. */
export function freeGems(player, item) {
  for (const id of item.sockets ?? []) if (GEMS[id]) player.mats[id]++;
  item.sockets?.fill(null);
}

export function sell(player, i) {
  const item = player.inventory.bag[i];
  if (!item) return fail('Ô này trống');
  if (item.locked) return fail(`${item.name} đang khóa`);
  freeGems(player, item);
  player.gold += player.inventory.sell(i);
  return { ok: true, item, gold: item.value };
}

export function salvage(player, i) {
  const { bag } = player.inventory, item = bag[i];
  if (!item) return fail('Ô này trống');
  if (item.locked) return fail(`${item.name} đang khóa`);
  const mats = salvageYield(item), aspect = item.power && !player.aspects.includes(item.power) ? item.power : null;
  if (aspect) player.aspects.push(aspect);
  freeGems(player, item);
  for (const id in mats) player.mats[id] += mats[id];
  bag[i] = null;
  return { ok: true, item, mats, aspect };
}

// Kiểm chung cho mọi việc ăn vào Tiềm Lực. Trả về lý do không làm được, hoặc chuỗi rỗng.
const blocked = (player, item, work, cost) => (potentialOf(item) < WORK[work] ? `${item.name} không còn đủ Tiềm Lực` : shortage(player, cost));
const spend = (player, item, work, cost) => { pay(player, cost); item.potential = potentialOf(item) - WORK[work]; };

export function reroll(rng, player, slot, key) {
  const item = player.inventory.equipment[slot];
  if (!item) return fail('Chưa mặc món nào ở ô này');
  if (!rerollable(item).includes(key)) return fail('Dòng này không tôi lại được');
  const cost = rerollCost(item), why = blocked(player, item, 'reroll', cost);
  if (why) return fail(why);
  spend(player, item, 'reroll', cost);
  return { ok: true, item, key: rerollLine(rng, item, key) };
}

export function imprint(player, slot, aspect) {
  const item = player.inventory.equipment[slot];
  if (!item) return fail('Chưa mặc món nào ở ô này');
  if (item.rarity < IMPRINT_RARITY) return fail('Chỉ khắc được lên đồ Hiếm trở lên');
  if (!player.aspects.includes(aspect) || !POWERS.some((p) => p.id === aspect)) return fail('Quyền năng này chưa có trong Kho');
  if (item.power === aspect) return fail('Món này đang mang đúng quyền năng đó');
  const cost = imprintCost(item), why = blocked(player, item, 'imprint', cost);
  if (why) return fail(why);
  spend(player, item, 'imprint', cost);
  item.power = aspect;
  return { ok: true, item };
}

/** Khảm ngọc vào lỗ, viên cũ (nếu có) trở về túi. `id` null là tháo. */
export function socket(player, slot, at, id) {
  const item = player.inventory.equipment[slot], old = item?.sockets?.[at];
  if (old === undefined) return fail('Món này không có lỗ khảm đó');
  if (id && !(GEMS[id] && player.mats[id] > 0)) return fail('Không còn viên ngọc này');
  if (id) player.mats[id]--;
  if (GEMS[old]) player.mats[old]++;
  item.sockets[at] = id;
  return { ok: true, item };
}

export function mergeGems(player, id) {
  const next = GEMS[id]?.next;
  if (!next) return fail('Ngọc này đã hoàn mỹ');
  if (!(player.mats[id] >= 3)) return fail(`Cần 3 viên ${GEMS[id].name}`);
  player.mats[id] -= 3;
  player.mats[next]++;
  return { ok: true, gem: next };
}
