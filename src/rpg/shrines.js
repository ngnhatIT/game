import { makeRng } from '../core/rng.js';
import { itemPower, generateItem } from '../loot/items.js';
import { canStand } from '../world/pathfinding.js';
import { toCell, toWorld } from '../world/dungeon.js';

// Phúc lành kéo dài: hệ số cộng thêm, player.js đọc qua `player.blessing`.
export const BOONS = {
  fury: { name: 'Cuồng Nộ', color: '#ff9a2e', seconds: 90, might: 0.4 },
  stone: { name: 'Đá', color: '#c9ccd6', seconds: 90, armor: 60 },
  wisdom: { name: 'Trí Tuệ', color: '#4f9dff', seconds: 140, xp: 0.5 },
};

export const SHRINES = {
  blood: { name: 'Máu', color: '#ff2238', again: 120, text: 'hồi đầy máu và năng lượng' },
  fury: { ...BOONS.fury, text: '+40% sát thương trong 90 giây' },
  stone: { ...BOONS.stone, text: '+60 giáp trong 90 giây' },
  wisdom: { ...BOONS.wisdom, text: '+50% kinh nghiệm trong 140 giây' },
  demon: { name: 'Quỷ', color: '#b944ff' },
};
const DEMON_RANGE = 24; // bằng tầm thức giấc của quái: xa hơn thì con vừa hóa đứng im ngoài màn hình

/** Loại của từng bàn thờ, cùng thứ tự `map.shrines`: chỉ phụ thuộc map nên dựng lại cảnh vẫn y nguyên, trong một vùng không trùng nhau. */
export function shrineKinds({ region, shrines }) {
  if (!shrines.length) return [];
  const [{ x, z }] = shrines, left = Object.keys(SHRINES);
  const rng = makeRng([...region].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, x * 73 + z));
  return shrines.map(() => left.splice(rng.int(0, left.length - 1), 1)[0]);
}

export const shrineReady = (game, { memo }, i) => !(memo.shrines?.[i] > game.time);
export const cofferReady = ({ memo }) => !memo.coffer;

/** Quái thường gần nhất hóa tinh anh tại chỗ; null nếu quanh đây không có con nào. */
export function corrupt(game, x, z) {
  let m = null, best = DEMON_RANGE;
  for (const o of game.monsters.active) {
    const d = Math.hypot(o.x - x, o.z - z);
    // Quái boss gọi ra (không có bãi) không cho thưởng nên cũng bỏ qua.
    if (o.alive && o.room && !o.elite && !o.quest && d < best) { m = o; best = d; }
  }
  if (!m) return null;
  m.interrupt(); // spawn() chỉ quên đòn đang ra chứ không hủy vòng cảnh báo
  const { yaw } = m, wide = canStand(game.dungeon, m.x, m.z, m.def.r * 1.3);
  // Thân to hơn: đang sát tường thì về tâm ô, nếu không sẽ kẹt.
  const at = wide ? m : { x: toWorld(toCell(m.x)), z: toWorld(toCell(m.z)) };
  m.spawn(at.x, at.z, m.room, m.level, { elite: true, yaw });
  m.rise();
  m.target = game.player;
  return m;
}

/** Cầu nguyện ở bàn thờ thứ `i`. Trả {ok, id, foe?}; hỏng thì bàn thờ vẫn còn dùng được. */
export function pray(game, record, i) {
  if (!shrineReady(game, record, i)) return { ok: false, reason: 'Bàn thờ đã nguội lạnh' };
  const p = game.player, { map, memo } = record, id = shrineKinds(map)[i];
  let foe;
  if (id === 'demon') {
    foe = corrupt(game, toWorld(map.shrines[i].x), toWorld(map.shrines[i].z));
    if (!foe) return { ok: false, reason: 'Không có con quái nào gần đây để hóa quỷ' };
  } else if (id === 'blood') {
    game.combat.heal(p, p.maxHp);
    p.energy = p.maxEnergy;
  } else p.bless(id);
  (memo.shrines ??= {})[i] = game.time + (SHRINES[id].again ?? Infinity);
  return { ok: true, id, foe };
}

/** Mở rương lớn: một món từ Hiếm trở lên và vài đống vàng. */
export function openCoffer(game, record) {
  if (!cofferReady(record)) return false;
  record.memo.coffer = true;
  const { rng, drops, zones: { depth } } = game, { tier, chest } = record.map, x = toWorld(chest.x), z = toWorld(chest.z);
  drops.spawn(x, z, 0, generateItem(rng, itemPower(depth) + tier - 1, 2)); // không kèm vàng: nhặt vàng sẽ xóa luôn món đồ
  for (let i = 0; i < 6; i++) drops.spawn(x, z, Math.round(rng.range(14, 26) * tier * (1 + (depth - 1) * 0.3)), null);
  return true;
}
