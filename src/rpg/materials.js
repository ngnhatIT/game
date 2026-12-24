export const MATERIALS = {
  bone: { name: 'Xương Vụn', color: '#e6d9b8' },
  cloth: { name: 'Vải Nguyền', color: '#c78bff' },
  steel: { name: 'Thép Sa Ngã', color: '#9fb4d0' },
  soul: { name: 'Hồn Thạch', color: '#4dffc0' },
};
const FROM = { ghoul: ['bone', 0.3], cultist: ['cloth', 0.35], knight: ['steel', 1] };

export const noMaterials = () => Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 0]));

// Tinh anh luôn rơi, nhiều hơn và thỉnh thoảng có Hồn Thạch.
export function rollMaterials(rng, m) {
  const [id, chance] = FROM[m.type], out = {};
  if (m.elite) out[id] = rng.int(2, 4);
  else if (rng.chance(chance)) out[id] = 1;
  if (m.elite && rng.chance(0.35)) out.soul = 1;
  return out;
}
