// Đếm thưởng của một người chơi hết từng vòng: bản đồ, bầy, bảng rơi và kinh nghiệm là code thật; chỉ bỏ phần đánh nhau.
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { Monsters, roomLevel } from '../src/entities/monsters.js';
import { ABBESS } from '../src/entities/abbess.js';
import { CAPTAIN } from '../src/entities/captain.js';
import { FERRYMAN } from '../src/entities/ferryman.js';
import { COLOSSUS } from '../src/entities/colossus.js';
import { MATRON } from '../src/entities/matron.js';
import { rewardWorldBoss } from '../src/entities/worldBoss.js';
import { Drops } from '../src/loot/drops.js';
import { WildEvents } from '../src/rpg/events.js';
import { gainXp, xpNeed, xpOf } from '../src/rpg/level.js';
import { generateDungeon } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { generateWild } from '../src/world/wild.js';

const quiet = () => new Proxy({}, { get: () => () => {} });
const makeRig = () => ({ group: new Object3D(), height: 2, update() {}, flash() {}, setGlow() {}, setTint() {}, reset() {} });
// Người thật dọn một bãi mất chừng này giây kể cả đi đường, nhặt và mặc đồ: gấp đôi `crawl` đo được. Ngoài trời cứ `EVENT` giây một sự kiện.
const ROOM = 22, BOSS = 90, TOWN = 240, EVENT = 130;
const ORDER = ['wild', 'crypt1', 'swamp', 'crypt2', 'ash', 'abbey', 'crypt3'];

/** Chơi `loops` vòng, trả về một dòng mỗi vòng: {depth, level, minutes, gold, mats, items theo bậc, first: phút có Huyền Thoại đầu tiên tính từ đầu ván}. */
export function career(seed, loops, { regions = ORDER } = {}) {
  const rng = makeRng(seed), p = { level: 1, xp: 0, xpNext: xpNeed(1), x: 0, z: 0, stats: { luck: 0 }, tree: { points: 0 } }, rows = [];
  let clock = 0, first = null, row;
  const g = {
    time: 0, scene: new Scene(), rng, player: p, heroes: [p], audio: quiet(), effects: { createAura: () => new Object3D() }, camera: { shake() {} }, particles: quiet(),
    ui: { banner() {}, toast() {} }, zones: { depth: 1 },
  };
  p.earn = (xp) => gainXp(p, xp);
  g.drops = Object.assign(Object.create(Drops.prototype), { game: g, spawn(x, z, gold, item, mat) {
    row.gold += gold;
    if (mat) row.mats[mat.id] = (row.mats[mat.id] ?? 0) + mat.n;
    if (!item) return;
    row.items[item.rarity]++;
    row.found.push(item);
    if (item.rarity >= 3) first ??= clock / 60;
  } });
  const slay = (type, level) => p.earn(xpOf({ type, level }));
  for (let depth = 1; depth <= loops; depth++) {
    g.zones.depth = depth;
    row = { depth, from: p.level, gold: 0, mats: {}, items: [0, 0, 0, 0, 0], found: [] };
    const start = clock;
    for (const id of regions) {
      const def = REGIONS[id], opts = { ...def, region: id }, map = def.gen === 'wild' ? generateWild(seed + depth, opts) : generateDungeon(seed + depth * 31, opts), from = clock;
      g.dungeon = map;
      const { active, rooms } = new Monsters(g, makeRig, { map, depth });
      for (const room of rooms) {
        clock += ROOM;
        for (const m of active) if (m.room === room) { g.drops.fromMonster(m); p.earn(xpOf(m)); }
      }
      if (map.arena) {
        clock += BOSS;
        const { type, rank } = { matron: MATRON, colossus: COLOSSUS, abbess: ABBESS, captain: CAPTAIN, ferryman: FERRYMAN }[map.arena.boss], b = { type, x: 0, z: 0, level: roomLevel(0, depth) * rank };
        slay(type, b.level);
        rewardWorldBoss(g, b, { depth, tier: map.tier });
      }
      if (map.boss) {
        clock += BOSS;
        slay('boss', roomLevel(0, depth));
        g.drops.fromBoss({ type: 'boss', x: 0, z: 0 });
      }
      if (map.wild) {
        const events = new WildEvents(g);
        for (let t = from + EVENT; t < clock; t += EVENT) {
          const kind = rng.pick(['horde', 'chest', 'boss']);
          events.current = { kind, title: '', x: 0, z: 0, band: { level: roomLevel(30, depth, map.tier) } };
          events.win();
        }
      }
    }
    clock += TOWN;
    rows.push(Object.assign(row, { level: p.level, minutes: (clock - start) / 60, hours: clock / 3600, first }));
  }
  return rows;
}
