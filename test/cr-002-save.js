// Ván tối thiểu để đọc và ghi bản lưu (cùng cách với save.test.js). Chính hàm này, ở bản trước CR-002, đã tạo ra cr-002-save.json.
import { makeRng } from '../src/core/rng.js';
import { Quests } from '../src/rpg/quests.js';
import { SkillTree } from '../src/rpg/tree.js';
import { Waypoints } from '../src/rpg/waypoints.js';
import { Shop } from '../src/town/shop.js';
import { generateWild } from '../src/world/wild.js';

export function savedGame(s, player) {
  const rng = makeRng(4), records = {};
  const zones = { seed: 5, wildSeed: 5, depth: 1, records, ...s, record: (id) => (records[id] ??= { id, memo: {}, map: id === 'den' ? {} : generateWild(9, { region: id }) }) };
  const shop = new Shop(rng), g = { time: s?.time ?? 0, player: Object.assign(player, { boon: null, tree: new SkillTree() }), zones, shop, boss: { alive: true }, den: { rewarded: false } };
  shop.restock(zones.depth);
  g.waypoints = new Waypoints(g);
  g.quests = new Quests(rng, zones.record('wild').map.rooms.filter((r) => r.kind === 'normal'), zones.depth);
  return g;
}
