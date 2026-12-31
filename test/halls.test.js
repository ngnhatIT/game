import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { makeRng } from '../src/core/rng.js';
import { LOOKS } from '../src/fx/looks.js';
import { LAYERS } from '../src/fx/weather.js';
import { cellAt, generateDungeon, toCell } from '../src/world/dungeon.js';
import { buildLevel } from '../src/world/level.js';
import { MOODS } from '../src/world/lighting.js';
import { DECOR } from '../src/world/props.js';
import { REGIONS } from '../src/world/regions.js';
import { GROUND_SPAN } from '../src/world/textures.js';
import { HALLS, channels, chestSite, crossings, drifters, ferryFloor, markSite } from '../src/world/themes/halls.js';

const make = (id, seed) => generateDungeon(seed, { ...REGIONS[id], region: id });
const build = (id, seed) => { const scene = new THREE.Group(), d = make(id, seed); return { scene, d, level: buildLevel(scene, d, makeRng(seed + 2)) }; };
/** Băm mọi thuộc tính hình học của cảnh. */
const hash = (scene) => {
  const h = createHash('sha1');
  scene.traverse((o) => { for (const [k, a] of Object.entries(o.geometry?.attributes ?? {})) h.update(k).update(Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength)); });
  return h.digest('hex').slice(0, 12);
};

const meshes = (pack) => { const f = readFileSync(new URL(`../public/models/props/${pack}.glb`, import.meta.url)); return JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12))).meshes.map((m) => m.name); };

// Trước đây ba tầng bị khóa từng đỉnh hình vì dùng chung một bộ gạch. Nay mỗi tầng một bộ riêng; lưới đi lại vẫn do visuals.test.js canh.
test('ba tầng Hầm Mộ: mỗi tầng một nền và đủ bộ hình riêng, lưới bản đồ không bị đụng', () => {
  const packs = [...meshes('halls_crypt'), ...meshes('halls_malgrath')], tiers = ['crypt1', 'crypt2', 'crypt3'];
  assert.equal(new Set(tiers.map((id) => HALLS[id].floor[0])).size, 3);
  for (const id of tiers) {
    for (const role of ['wall', 'art', 'cap', 'pillar', 'sarcophagus']) assert.ok(packs.includes(`hall_${id}_${role}0`) && packs.includes(`hall_${id}_${role}1`), `${id}: ${role}`);
    for (const role of ['low', 'brazier', 'torch', 'mark', ...HALLS[id].litter.filter((k) => !DECOR[k])]) assert.ok(packs.includes(`hall_${id}_${role}`), `${id}: ${role}`);
    for (const seed of [7, 33, 512]) assert.ok(markSite(make(id, seed)), `${id}/${seed}: không có chỗ cho vật mốc`);
    const a = build(id, 7);
    assert.deepEqual(a.d, make(id, 7), id);
    assert.equal(hash(a.scene), hash(build(id, 7).scene), id);
  }
});

const SIDE = Object.keys(REGIONS).filter((id) => REGIONS[id].side), SEEDS = [1, 7, 33, 512, 99991];

test('hầm phụ nào cũng có chủ đề đủ màu, đèn và nền', () => {
  for (const id of SIDE) assert.ok(HALLS[id], id);
  for (const [id, h] of Object.entries(HALLS)) if (id !== 'den') {
    assert.ok(LOOKS[id] === h.look && h.look.weather.every((w) => LAYERS[w]) && Boolean(h.look.ground.rain) === h.look.weather.includes('rain'), id);
    assert.deepEqual(Object.keys(h.mood).sort(), Object.keys(MOODS.dungeon).sort(), id);
    for (const g of [...h.floor, h.deck ?? 'mud', h.raft ?? 'mud']) assert.ok(GROUND_SPAN[g], `${id}: ${g}`);
  }
});

test('chủ đề không đụng lưới bản đồ, dựng hai lần ra cùng một cảnh', () => {
  for (const id of SIDE) {
    const a = build(id, 7), b = build(id, 7);
    assert.deepEqual(a.d, make(id, 7), id);
    assert.equal(hash(a.scene), hash(b.scene), id);
    a.level.update(0.1, 1, { x: 9, z: 9 });
  }
});

test('vật mốc tựa vách đặc, rương lớn tránh cổng, tâm phòng và vật cản', () => {
  for (const id of SIDE) for (const seed of SEEDS) {
    const d = make(id, seed), at = `${id}/${seed}`, mark = markSite(d), chest = chestSite(d);
    assert.ok(mark && chest, at);
    for (const c of mark.cells) assert.ok(!cellAt(d, c.x, c.z) && cellAt(d, c.x + mark.nx, c.z + mark.nz) === 1, at);
    assert.ok(Math.hypot(chest.x - mark.cells[1].x, chest.z - mark.cells[1].z) >= 3, at);
    assert.equal(cellAt(d, chest.x, chest.z), 1, at);
    assert.ok(d.obstacles.every((o) => Math.max(Math.abs(o.x - chest.x), Math.abs(o.z - chest.z)) >= 2), at);
    assert.ok(channels(d).every((c) => c.x !== chest.x || chest.z < c.z || chest.z >= c.z + c.len), at);
    for (const e of [...d.exits, { x: d.end.cx, z: d.end.cz }]) assert.ok(Math.hypot(e.x - chest.x, e.z - chest.z) >= 3, at);
  }
});

test('máng kim loại chạy trên sàn trống từ vách xa tới mép gần, không cắt cổng hay tâm phòng', () => {
  let n = 0;
  for (const seed of SEEDS) {
    const d = make('foundry', seed);
    for (const c of channels(d)) {
      n++;
      assert.equal(cellAt(d, c.x, c.z - 1), 0);
      for (let k = 0; k < c.len; k++) assert.equal(cellAt(d, c.x, c.z + k), 1);
      assert.ok([...d.exits, ...d.rooms.map((r) => ({ x: r.cx, z: r.cz }))].every((e) => e.x !== c.x || e.z < c.z || e.z >= c.z + c.len));
    }
    assert.ok(channels(d).length >= 3, `foundry/${seed}`);
  }
  assert.ok(n);
});

test('đèn giấy trôi nằm hẳn dưới sông', () => {
  for (const seed of SEEDS) { const d = make('ferry', seed); assert.ok(drifters(d).length > 8); for (const f of drifters(d)) assert.equal(cellAt(d, f.cx, f.cz), 0); }
});

test('Bến Đò: phòng đầu là bè ván trên sông, bóng đò đậu hẳn dưới nước và lớn dần về phía bãi boss', () => {
  for (const seed of SEEDS) {
    const d = make('ferry', seed), boats = crossings(d), far = (b) => Math.hypot(b.cx - d.end.cx, b.cz - d.end.cz);
    assert.equal(ferryFloor(d, d.start.cx, d.start.cz), 'raft');
    assert.equal(ferryFloor(d, d.end.cx, d.end.cz), 'deck');
    assert.ok(boats.length >= 4, `${seed}: ${boats.length} bóng đò`);
    assert.ok(boats.some((b) => Math.hypot(b.cx - d.start.cx, b.cz - d.start.cz) < 11), `${seed}: phòng đầu không thấy đò`);
    const [near, last] = [...boats].sort((a, b) => far(a) - far(b)).filter((_, i, all) => !i || i === all.length - 1);
    assert.ok(near.scale > last.scale, `${seed}`);
    for (const b of boats) for (let k = -1.6; k <= 1.6; k += 0.4) assert.equal(cellAt(d, toCell(b.x + Math.cos(b.yaw) * k * 2 * b.scale), toCell(b.z - Math.sin(b.yaw) * k * 2 * b.scale)), 0, `${seed}: đò mắc cạn`);
  }
});
