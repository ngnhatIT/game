import assert from 'node:assert/strict';
import test from 'node:test';
import { gap, makeGame, run } from './cr-001-world.js';
import { Wayside, roadOf } from '../src/rpg/wayside.js';
import { DEEDS } from '../src/rpg/deedsData.js';
import { placesOf } from '../src/rpg/places.js';
import { SETTLERS } from '../src/town/settlers.js';
import { toWorld } from '../src/world/dungeon.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { REGIONS } from '../src/world/regions.js';

const make = async (opts) => { const g = await makeGame({ deeds: { deeds: DEEDS, chapters: {} }, ...opts }); g.wayside = new Wayside(g); g.been ??= new Set(); return g; };

test('cạnh đường: tờ giấy đầu tiên sát đường ra hang, biển gỗ cạnh đường và không đè lên thứ gì', async () => {
  for (const seed of [7, 21, 99, 1234]) {
    const g = await make({ seed });
    for (const id of ['wild', 'swamp', 'ash', 'abbey', 'frost', 'harbor']) {
      const { map } = g.zones.record(id), { page, signs } = roadOf(map, id, g.deeds.plan), { steps, folk } = placesOf(map, id, g.deeds.plan, SETTLERS), others = [...Object.values(steps).flat(), ...Object.values(folk).flatMap(Object.values)];
      for (const o of [page, ...signs].filter(Boolean)) {
        assert.ok(canStand(map, o.x, o.z, 0.5));
        for (const k of others) assert.ok(gap(k, o) >= 5, `${id} ${seed}`);
      }
      assert.ok(signs.length <= map.exits.filter((e) => REGIONS[e.to]?.side).length);
      if (id !== 'wild') continue;
      const den = map.exits.find((e) => e.to === 'den'), from = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) }, way = [from, ...findPath(map, from.x, from.z, toWorld(den.x), toWorld(den.z), 0.5)];
      assert.ok(page, `seed ${seed} không có tờ giấy`);
      const off = Math.min(...way.slice(1).flatMap((b, i) => Array.from({ length: 21 }, (_, k) => gap(page, { x: way[i].x + ((b.x - way[i].x) * k) / 20, z: way[i].z + ((b.z - way[i].z) * k) / 20 }))));
      assert.ok(off < 5, `seed ${seed}: cách đường ${off}`);
    }
  }
});

test('người đang có chuyện gọi khi đi ngang, chương đầu thì im; không gọi dồn', async () => {
  for (const [chapter, calls] of [['knock', 0], ['gate', 1]]) {
    const g = await make({ chapter, zone: 'wild', level: 5 }), at = g.deeds.stand('wend');
    g.player.place(at.x + 3, at.z);
    run(g, 12, () => { g.wayside.update(1 / 30); });
    assert.equal(g.says.filter((s) => s.text).length, calls, chapter);
  }
});

test('tự đi: ghé một thứ cạnh đường, bấm V lần nữa thì đi tiếp và không ghé nữa ở lượt này', async () => {
  const g = await make({ chapter: 'gate', zone: 'wild', level: 5 });
  run(g, 0.2);
  const stop = g.wayside.aside(true);
  assert.equal(stop.kind, 'aside');
  g.player.place(stop.at.x + 1, stop.at.z);
  assert.ok(g.wayside.aside(false), 'đứng cạnh thì vẫn còn chỉ vào nó');
  g.wayside.pass();
  assert.equal(g.wayside.aside(true), null);
  const early = await make({ chapter: 'knock', zone: 'wild' });
  assert.equal(early.wayside.aside(true), null, 'chương đầu thì không rủ rẽ');
});
