// Mối nguy từng vùng, thứ đáng công ở ngõ cụt, cửa giấu: đặt đúng chỗ ở nhiều seed và chạy đúng luật.
import assert from 'node:assert/strict';
import test from 'node:test';
import { gap, makeGame, run, wire } from './cr-001-world.js';
import { DEEDS } from '../src/rpg/deedsData.js';
import { inShape } from '../src/combat/shapes.js';
import { HAZARDS, spotsOfHazard } from '../src/world/hazards.js';
import { landmarkAt } from '../src/town/landmarks.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { furnish } from '../src/world/themes/halls.js';
import { SECRETS, doorOf, groundOf } from '../src/world/nooks.js';
import { canStand, findPath } from '../src/world/pathfinding.js';

const make = async (opts) => { const g = await makeGame({ deeds: { deeds: DEEDS, chapters: {} }, chapter: 'gate', level: 12, ...opts }); return g; };
const SEEDS = [7, 21, 99, 1234, 5150], IDS = Object.keys(HAZARDS);

test('ngõ cụt cách đường trên 20 m nào cũng có thứ đáng công, trong một vùng không dưới ba kiểu khi có từ ba ngõ', async () => {
  for (const seed of SEEDS) {
    const g = await make({ seed });
    for (const id of IDS) {
      const { map } = g.zones.record(id), { nooks, taken } = groundOf(map, id, g.deeds.plan), start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };
      const roads = map.exits.slice(1).flatMap((e) => { const list = [start, ...findPath(map, start.x, start.z, toWorld(e.x), toWorld(e.z), 0.5)]; return list.slice(1).flatMap((b, i) => Array.from({ length: 30 }, (_, k) => ({ x: list[i].x + ((b.x - list[i].x) * k) / 29, z: list[i].z + ((b.z - list[i].z) * k) / 29 }))); });
      for (const r of map.rooms.filter((o) => o.kind === 'normal')) {
        const c = { x: toWorld(r.cx), z: toWorld(r.cz) }, inside = (o) => o && o.x >= r.x && o.z >= r.z && o.x < r.x + r.w && o.z < r.z + r.h;
        if (Math.min(...roads.map((p) => gap(p, c))) <= 21) continue;
        assert.ok([map.chest, ...map.shrines].some(inside) || nooks.some((n) => n.room === r), `${id} ${seed}: ${r.name} trống`);
      }
      for (const n of nooks) {
        assert.ok(canStand(map, n.x, n.z, 0.9), `${id} ${seed}: ${n.kind} kẹt`);
        assert.ok(findPath(map, start.x, start.z, n.x, n.z, 0.5).length, `${id} ${seed}: không tới được ${n.kind}`);
        for (const k of taken) if (k.x !== n.x || k.z !== n.z) assert.ok(gap(k, n) >= 2, `${id} ${seed}: ${n.kind} đè lên vật khác`);
      }
      assert.ok(new Set(nooks.map((n) => n.kind)).size >= Math.min(nooks.length, 6));
    }
  }
});

test('mối nguy: vùng nào cũng có, nằm trên đất trống, không chạm lối chính và không đè lên vật nào', async () => {
  for (const seed of SEEDS) {
    const g = await make({ seed });
    for (const id of IDS.filter((o) => HAZARDS[o].n)) {
      const { map } = g.zones.record(id), spots = spotsOfHazard(map, id, g.deeds.plan), { way, taken } = groundOf(map, id, g.deeds.plan);
      assert.ok(new Set(spots.map((s) => s.group)).size >= 5, `${id} ${seed}: chỉ ${spots.length} chỗ`);
      for (const s of spots) {
        assert.ok(way.every((p) => !inShape(s.shape, p.x, p.z, 1.5)), `${id} ${seed}: lấn lối chính`);
        assert.ok(taken.every((p) => !inShape(s.shape, p.x, p.z, 0.8)), `${id} ${seed}: đè lên vật`);
      }
    }
  }
});

const rulesOf = (g) => { g.running = true; run(g, 0.1); return g.zones.current.site.parts.find((o) => o.rules).rules; };

test('bùn: đứng lâu thì lún và đau, bước ra thì hết, không giết ai, đang tự đi thì miễn', async () => {
  const g = await make({ seed: 7, zone: 'swamp' }), h = rulesOf(g), p = g.player, [s] = h.spots;
  g.monsters.dismiss(() => true);
  const walk = p.pace, stay = (t, hp) => { for (let i = 0; i < t * 10; i++) { p.place(s.x, s.z); if (hp) p.hp = hp; run(g, 0.1); } };
  stay(1);
  assert.ok(p.pace < walk * 0.7, 'bùn phải làm chậm');
  assert.equal(g.hurts.length, 0, 'lội qua thì chưa đau');
  stay(6);
  const n = g.hurts.length;
  assert.ok(n >= 3 && h.sink > 0.5);
  stay(4, 1);
  assert.equal(g.hurts.length, n, 'còn một máu thì đất thôi cắn');
  p.hp = p.maxHp;
  const { guide } = g;
  g.guide = { on: true, update() {} };
  stay(0.1);
  assert.ok(h.careful);
  stay(4);
  assert.equal(g.hurts.length, n, 'đang tự đi thì miễn');
  g.guide = guide;
  p.place(s.x + 9, s.z);
  run(g, 0.4);
  assert.equal(h.sink, 0);
  assert.ok(p.pace >= walk * 0.99);
});

test('đất cắn quái thường nặng hơn tinh anh, và công tính cho người chơi', async () => {
  const g = await make({ seed: 7, zone: 'ash' }), h = rulesOf(g), [s] = h.spots;
  g.monsters.dismiss(() => true);
  g.player.place(s.x + 8, s.z);
  const a = g.monsters.spawn('ghoul', s.x, s.z, null, 5, {}), b = g.monsters.spawn('ghoul', s.x + 0.5, s.z, null, 5, { elite: true });
  for (const m of [a, b]) m.stunUntil = 1e9;
  g.enemyList = [a, b];
  h.burst(s, 0.2, 0.1, 0.3, () => {});
  run(g, 0.5);
  assert.ok(a.hp <= a.maxHp * 0.72 && a.byPlayer, `quái thường còn ${a.hp}/${a.maxHp}`);
  assert.ok(b.hp < b.maxHp && b.hp > b.maxHp * 0.9);
});

test('san hô: bỏ máy đứng yên chỉ đau một lần, bước đi là vỡ', async () => {
  const g = await make({ seed: 7, zone: 'coral' }), h = rulesOf(g), p = g.player;
  for (let i = 0; i < 400; i++) { g.monsters.dismiss(() => true); run(g, 0.1); }
  assert.equal(g.hurts.length, 1);
  assert.ok(h.stone);
  p.place(p.x + 1, p.z);
  run(g, 0.1);
  assert.equal(h.grown, 0);
});

test('ngõ cụt: thứ đã lấy thì nằm lại trong bản lưu', async () => {
  const g = await make({ seed: 7, zone: 'mill' });
  rulesOf(g);
  const { targets, list } = g.zones.current.site.parts.find((o) => o.list?.[0]?.kind), chest = list.find((o) => o.kind === 'chest');
  assert.ok(targets.length);
  chest.use();
  assert.equal(chest.ready, false);
  assert.deepEqual(wire(g).memos.mill.nooks, { [chest.i]: true });
});

test('bản lưu cũ: đang dở chương và dở việc săn, chưa có dấu nào của luật mới, mở ra vẫn đi tiếp và lưu lại được', async () => {
  const g = await make({ seed: 7, zone: 'mill' }), job = g.quests.board.smith[0];
  g.quests.accept('smith', 0);
  job.have = 1;
  const old = wire(g);
  for (const id in old.memos) for (const key of ['nooks', 'hazard', 'secret']) delete old.memos[id][key];
  const next = await make({ seed: 7, zone: 'mill', saved: old });
  run(next, 1);
  assert.equal(next.story.chapter.id, g.story.chapter.id);
  assert.deepEqual(next.quests.active.map((q) => [q.id, q.have]), [[job.id, 1]]);
  const { targets } = next.zones.current.site.parts.find((o) => o.list?.[0]?.kind);
  assert.ok(targets.length, 'thế giới cũ cũng có đồ ở ngõ cụt');
  assert.equal(wire(next).v, old.v);
});

test('cửa giấu: cặp nào cũng tới được ở mọi seed, không dính chốt Đồng Muối, mở một đầu thì đầu kia mở và đi về đúng chỗ', async () => {
  for (const seed of SEEDS) {
    const g = await make({ seed });
    for (const id of SECRETS.flatMap((s) => s.ends)) {
      const { map } = g.zones.record(id), door = doorOf(map, id, g.deeds.plan), start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };
      assert.ok(door, `${id} ${seed}: không có chỗ`);
      const front = { x: door.x + Math.sin(door.yaw) * 1.5, z: door.z + Math.cos(door.yaw) * 1.5 }, end = findPath(map, start.x, start.z, front.x, front.z, 0.5).at(-1);
      assert.ok(end && gap(end, front) < 1.2, `${id} ${seed}: không tới được`);
      assert.ok(door.trail.length >= 2, `${id} ${seed}: thiếu dấu dẫn`);
    }
  }
  for (const { ends } of SECRETS) assert.ok(new Set(ends.map((id) => ['salt', 'harbor', 'coral', 'wreck'].includes(id))).size === 1);
  const g = await make({ seed: 7, zone: 'mill' });
  rulesOf(g);
  const { door } = g.zones.current.site.parts.find((o) => o.door);
  assert.equal(door.target.to, undefined);
  door.open();
  g.closeTale();
  assert.ok(g.zones.record('abbey').memo.secret);
  g.time += 5;
  g.actions.interact(door.target);
  assert.equal(g.zones.id, 'abbey');
});

test('vật mốc: hang và hai tầng hầm đều có chỗ dựng sát vách ở gần hết các seed, không đè lên bàn thờ hay trang giấy', () => {
  for (const [id, more] of [['den', 0.99], ['crypt1', 0.95], ['crypt3', 0.95]]) {
    let n = 0;
    for (let s = 1; s <= 60; s++) if (landmarkAt(furnish(generateDungeon(s * 97, { ...REGIONS[id], region: id })))) n++;
    assert.ok(n / 60 >= more, `${id}: ${n}/60`);
  }
});

test('bầy săn ở Hoang Dã: đứng lâu ngoài vùng đèn thì đúng ba con tới, gần đường hay đang tự đi thì không', async () => {
  const stay = async (at, on) => {
    const g = await make({ seed: 7, zone: 'wild' }), h = rulesOf(g), p = g.player, spot = at(g, h);
    if (on) g.guide = { on: true, update() {} };
    g.monsters.dismiss(() => true);
    for (let i = 0; i < 400 && !h.hunters; i++) { p.place(spot.x, spot.z); g.enemyList = []; run(g, 0.1); }
    return h.hunters?.length ?? 0;
  };
  const dark = ({ dungeon: d }, h) => {
    for (let z = 3; z < d.size - 3; z++) for (let x = 3; x < d.size - 3; x++) { const o = { x: toWorld(x), z: toWorld(z) }; if (!h.lit(o) && canStand(d, o.x, o.z, 1.5)) return o; }
    return assert.fail('không có chỗ tối');
  };
  assert.equal(await stay(dark), 3);
  assert.equal(await stay((g) => ({ x: toWorld(g.dungeon.start.cx), z: toWorld(g.dungeon.start.cz) })), 0);
  assert.equal(await stay(dark, true), 0);
  for (const seed of SEEDS) {
    const g = await make({ seed, zone: 'wild' }), h = rulesOf(g), { start, exits } = g.dungeon;
    for (const e of exits.slice(1)) { // đi thẳng một mạch tới lối ra: chưa kịp thấy mắt sáng nào
      let a = { x: toWorld(start.cx), z: toWorld(start.cz) }, wait = 0;
      for (const b of findPath(g.dungeon, a.x, a.z, toWorld(e.x), toWorld(e.z), 0.5)) {
        const n = Math.ceil(gap(a, b)), dt = gap(a, b) / n / g.player.pace;
        for (let i = 1; i <= n; i++) { wait = h.lit({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }) ? Math.max(0, wait - dt * 4) : wait + dt; assert.ok(wait < HAZARDS.wild.warn, `seed ${seed}: đường tới ${e.to} tối quá lâu`); }
        a = b;
      }
    }
  }
});
