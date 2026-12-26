import { GEMS } from '../loot/gems.js';

export const MATERIALS = {
  bone: { name: 'Xương Vụn', color: '#e6d9b8' },
  cloth: { name: 'Vải Nguyền', color: '#c78bff' },
  steel: { name: 'Thép Sa Ngã', color: '#9fb4d0' },
  soul: { name: 'Hồn Thạch', color: '#4dffc0' },
};
const FROM = { ghoul: ['bone', 0.3], cultist: ['cloth', 0.35], knight: ['steel', 1] };

// Ngọc nằm chung kho để lưu, nhặt và đếm bằng cùng một đường.
export const noMaterials = () => Object.fromEntries([...Object.keys(MATERIALS), ...Object.keys(GEMS)].map((id) => [id, 0]));

/** Lý do chưa trả nổi `{gold, mats}`, chuỗi rỗng là đủ. */
export function shortage(player, { gold, mats }) {
  for (const k in mats) {
    const lack = mats[k] - player.mats[k];
    if (lack > 0) return `Còn thiếu ${lack} ${MATERIALS[k].name}`;
  }
  return player.gold < gold ? `Còn thiếu ${gold - player.gold} vàng` : '';
}
export function pay(player, { gold, mats }) {
  for (const k in mats) player.mats[k] -= mats[k];
  player.gold -= gold;
}

// Tinh anh luôn rơi, nhiều hơn và thỉnh thoảng có Hồn Thạch.
export function rollMaterials(rng, m) {
  const [id, chance] = FROM[m.type], out = {};
  if (m.elite) out[id] = rng.int(2, 4);
  else if (rng.chance(chance)) out[id] = 1;
  if (m.elite && rng.chance(0.35)) out.soul = 1;
  return out;
}
