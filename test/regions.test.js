import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GRID } from '../src/core/config.js';
import { makeRng } from '../src/core/rng.js';
import { roomLevel } from '../src/entities/monsters.js';
import { cellAt, generateDungeon, toWorld } from '../src/world/dungeon.js';
import { buildLevel } from '../src/world/level.js';
import { MOODS } from '../src/world/lighting.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { CRYPTS, REGIONS, nextRegion } from '../src/world/regions.js';
import { generateTown } from '../src/world/town.js';
import { generateWild } from '../src/world/wild.js';
import { landing } from '../src/world/zones.js';

// Hợp đồng chung: mọi bản sinh map và chủ đề thay cho khung tạm đều phải qua được file này.
const SEEDS = [1, 7, 12, 26, 33, 512, 99991, 2147480000];
const make = (id, seed) => {
  const def = REGIONS[id], opts = { ...def, region: id };
  return def.gen === 'town' ? generateTown() : def.gen === 'wild' ? generateWild(seed, opts) : generateDungeon(seed, opts);
};
const maps = Object.keys(REGIONS).flatMap((id) => (id === 'town' ? [1] : SEEDS).map((s) => [`${id}/${s}`, id, make(id, s)]));

test('bảng vùng: nối hai chiều, đi được từ thành tới mọi nơi, ô cảnh và cỡ hợp lệ', () => {
  for (const [id, r] of Object.entries(REGIONS)) {
    assert.ok(r.size <= GRID && r.name && r.sub && ['town', 'dungeon', 'wild'].includes(r.slot), id);
    for (const n of r.links) assert.ok(REGIONS[n].links.includes(id), `${id} -> ${n} một chiều`);
    if (id === 'town') continue;
    let at = 'town', steps = 0;
    while (at !== id && steps++ < 9) at = nextRegion(at, id);
    assert.equal(at, id);
  }
  assert.equal(nextRegion('wild', 'wild'), null);
  assert.equal(nextRegion('town', 'abbey'), 'wild');
  assert.deepEqual(CRYPTS, ['crypt1', 'crypt2', 'crypt3']);
});

test('đường tắt dưới đất: hai hầm hai cổng, nextRegion không dẫn xuyên, không lối nào vòng qua khóa đèo sang Hồi Hai', () => {
  for (const [a, b] of [['mine', 'bridal'], ['foundry', 'icehall'], ['sunken', 'ossuary']]) assert.ok(REGIONS[a].links[1] === b && REGIONS[b].links[1] === a, a);
  assert.deepEqual([nextRegion('salt', 'coral'), nextRegion('ash', 'frost')], ['harbor', 'abbey']);
  const seen = new Set(['town']); // đi bộ khi cổng Đèo Băng sang Đồng Muối còn khóa (deeds.bars)
  for (const id of seen) for (const to of REGIONS[id].links) if (id !== 'frost' || to !== 'salt') seen.add(to);
  assert.deepEqual([...seen].filter((id) => REGIONS[id].act === 2), []);
});

test('hầm vòng: hai nhánh rời nhau tới phòng cuối, kho khuất ngoài mọi phòng, đường tim liền mạch và trống', () => {
  for (const id of ['mine', 'bridal']) for (let seed = 1; seed <= 60; seed++) {
    const d = make(id, seed), at = `${id}/${seed}`, { start, end, chest } = d;
    const reach = (shut) => { const seen = new Set([start.cz * d.size + start.cx]); for (const c of seen) for (const n of [c - 1, c + 1, c - d.size, c + d.size]) if (!seen.has(n) && cellAt(d, n % d.size, (n / d.size) | 0) === 1 && !shut(n % d.size, (n / d.size) | 0)) seen.add(n); return seen; };
    const mids = d.rooms.filter((r) => r !== start && r !== end), inside = (r) => (x, z) => x >= r.x && z >= r.z && x < r.x + r.w && z < r.z + r.h;
    for (const r of mids) assert.ok(reach(inside(r)).has(end.cz * d.size + end.cx), `${at}: bịt một phòng là hết đường`);
    assert.ok(reach(() => false).has(chest.z * d.size + chest.x) && !d.rooms.some((r) => inside(r)(chest.x, chest.z)), `${at}: kho`);
    assert.ok(d.track.length > 30 && d.track.every((c) => c.dirs && cellAt(d, c.x, c.z) === 1), `${at}: đường tim`);
  }
});

test('mọi vùng: lối đi khớp bảng nối, lối đi, trụ, bàn thờ, rương đều trống và tới được', () => {
  for (const [name, id, d] of maps) {
    const def = REGIONS[id];
    assert.ok(d.size <= GRID && d.region === id && d.tier === def.tier, name);
    assert.deepEqual(d.exits.map((e) => e.to), def.links, name);
    assert.equal(Boolean(d.waypoint), def.waypoint, name);
    assert.equal(Boolean(d.boss), Boolean(def.boss), name);
    assert.equal(Boolean(d.chest), def.gen === 'wild' || Boolean(def.ring), name);
    if (def.gen === 'wild') assert.ok(d.shrines.length >= 2 && d.shrines.length <= 3, `${name}: ${d.shrines.length} bàn thờ`);
    for (const e of d.exits) assert.ok(['gate', 'stairs', 'cave'].includes(e.kind), name);
    const spots = [...d.exits, ...d.shrines, d.waypoint, d.chest].filter(Boolean);
    for (const p of spots) {
      const at = `${name} (${p.x}, ${p.z})`;
      assert.equal(cellAt(d, p.x, p.z), 1, at);
      assert.ok(canStand(d, toWorld(p.x), toWorld(p.z), 0.5), at);
      assert.ok(findPath(d, toWorld(d.start.cx), toWorld(d.start.cz), toWorld(p.x), toWorld(p.z), 0.5).length || (p.x === d.start.cx && p.z === d.start.cz), at);
      for (const o of spots) if (o !== p) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) >= 3, `${at} dính (${o.x}, ${o.z})`);
    }
    for (const p of [...d.exits, d.waypoint].filter(Boolean)) {
      const q = landing(d, p), away = Math.hypot(q.x - toWorld(p.x), q.z - toWorld(p.z));
      assert.ok(canStand(d, q.x, q.z, 0.5) && away > 1.5 && away < 4, `${name}: đặt chân cách ${away.toFixed(1)}`);
    }
  }
});

test('ngoài trời: lối ra chính ở xa cổng vào, khác cạnh, có đường mòn dẫn tới', () => {
  for (const [name, id, d] of maps.filter(([, , m]) => m.wild)) for (const e of d.exits.slice(1)) {
    assert.ok(d.trailAt(toWorld(e.x), toWorld(e.z)) < 1.5, name);
    if (e === d.exits[1]) assert.ok(Math.hypot(e.x - d.gate.x, e.z - d.gate.z) > 35 && e.z > d.gate.z + 10, `${name} ${id}`);
  }
});

test('cấp quái: tier 1 cho đúng số cũ, vùng sau khởi đầu cao hơn vùng trước', () => {
  assert.equal(roomLevel(30, 2), 1.5 * 1.3);
  assert.equal(roomLevel(30, 2, 1), roomLevel(30, 2));
  const tiers = ['wild', 'swamp', 'ash', 'abbey', 'frost'].map((id) => REGIONS[id].tier);
  assert.deepEqual(tiers, [...tiers].sort((a, b) => a - b));
});

test('chủ đề: đủ ba miền, đủ tên cho 11 bãi, vật nào cũng khai báo, dưới 850 nghìn tam giác', () => {
  for (const id of ['wild', 'swamp', 'ash', 'abbey', 'frost']) {
    const { theme } = REGIONS[id], kinds = Object.values(theme.biomes);
    assert.equal(kinds.length, 3, id);
    if (theme.mood) assert.deepEqual(Object.keys(theme.mood).sort(), Object.keys(MOODS.wild).sort(), id);
    assert.equal(new Set(kinds.flatMap((b) => b.names)).size, kinds.reduce((n, b) => n + b.names.length, 0), id);
    for (const b of kinds) {
      assert.ok(b.names.length >= 4 && b.label, id);
      for (const k of [...b.big, b.fire, ...b.edge, ...b.stray]) assert.ok(theme.props[k], `${id}: ${k}`);
    }
    for (const seed of [3, 33]) {
      const group = new THREE.Group();
      let tris = 0;
      buildLevel(group, make(id, seed), makeRng(seed));
      group.traverse((o) => { if (o.geometry && !o.geometry.isInstancedBufferGeometry) tris += o.geometry.index.count / 3; });
      assert.ok(tris < 850000, `${id}/${seed}: ${tris} tam giác`);
    }
  }
});
