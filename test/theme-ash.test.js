import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeRng } from '../src/core/rng.js';
import { cellAt, toCell, toWorld } from '../src/world/dungeon.js';
import { buildLevel } from '../src/world/level.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { Builder, DECOR } from '../src/world/props.js';
import { REGIONS } from '../src/world/regions.js';
import ash from '../src/world/themes/ash.js';
import wild from '../src/world/themes/wild.js';
import { generateWild } from '../src/world/wild.js';
import { cliffs } from '../src/world/wildProps.js';

const make = (seed) => generateWild(seed, { ...REGIONS.ash, region: 'ash' });
const maps = [1, 7, 12, 26, 33, 512, 99991, 2147483640].map((s) => [`seed ${s}`, make(s)]);
const camps = (d) => d.rooms.filter((r) => r.kind === 'normal');
const kinds = Object.entries(ash.biomes);

test('tro tàn: không mượn miền, màu đất, sương hay ánh sáng của hoang dã', () => {
  for (const [id, b] of kinds) assert.ok(!wild.biomes[id] && !b.names.some((n) => Object.values(wild.biomes).some((w) => w.names.includes(n))), id);
  for (const key of ['path', 'mist', 'sea']) assert.notDeepEqual(ash[key], wild[key], key);
  assert.ok(ash.mood);
});

test('tro tàn: nền không lẫn với vùng cảnh báo đỏ', () => {
  // Đất trung tính hoặc ngả lạnh, không sáng gắt; lòng bãi không có vòng tế đỏ, lửa tím hay vật rải phát sáng.
  for (const c of [ash.path, ...kinds.map(([, b]) => b.soil)]) assert.ok(c[0] <= c[2] && Math.max(...c) < 1.3, c);
  for (const [id, b] of kinds) assert.ok(!b.sigil && !b.small.includes('fungus') && !b.small.includes('candles'), id);
  for (const p of Object.values(ash.props)) for (const l of p.lights ?? []) assert.ok(!l[4]?.witch);
  for (const kind in ash.scatter) for (let seed = 1; seed < 20; seed++) {
    const b = new Builder(), extra = { glow: new Builder(), cloth: new Builder(), flames: [], smokes: [] };
    ash.scatter[kind](b, makeRng(seed), extra);
    assert.equal(extra.glow.p.length + extra.flames.length, 0, `${kind} phát sáng`);
  }
});

test('tro tàn: mọi vật rải đều có hàm vẽ', () => {
  const known = new Set(['fungus', 'roots', 'stone', 'ash', 'tuft', ...Object.keys(DECOR), ...Object.keys(ash.scatter)]);
  for (const [id, b] of kinds) for (const k of b.small) assert.ok(known.has(k), `${id}: ${k}`);
});

test('tro tàn: vật vẽ không tràn khỏi ô đã khai báo, không cao quá `top`', () => {
  for (const kind in ash.make) for (let seed = 1; seed < 30; seed++) {
    const b = new Builder(), extra = { glow: new Builder(), cloth: new Builder(), flames: [], smokes: [] }, { w = 1, h = 1, top, slim } = ash.props[kind];
    ash.make[kind](b, makeRng(seed), extra, {});
    for (const g of [b, extra.glow]) for (let i = 0; i < g.p.length; i += 3) {
      const [x, y, z] = g.p.slice(i, i + 3), at = `${kind}/${seed} (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`;
      assert.ok(y <= top + 0.15, at);
      // Cành trên đầu được vươn ra; phần ngang người thì không.
      if (!slim || y < 1.5) assert.ok(Math.abs(x) <= w + 0.3 && Math.abs(z) <= h + 0.3, at);
    }
  }
});

test('tro tàn: thoáng, bãi còn chỗ xếp quái, mọi nơi tới được, đường mòn không bị chặn', () => {
  for (const [s, d] of maps) {
    const open = d.cells.filter((c) => c === 1).length, blocked = d.cells.filter((c) => c === 2).length;
    assert.ok(open / d.cells.length > 0.55 && blocked / open < 0.14, `${s}: vật cản ${(blocked / open).toFixed(3)}`);
    assert.equal(new Set(camps(d).map((r) => r.biome)).size, 3, s);
    for (const r of camps(d)) {
      let free = 0;
      for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) free += cellAt(d, x, z) === 1;
      assert.ok(free / (r.w * r.h) > 0.75, `${s}: ${r.name} trống ${(free / (r.w * r.h)).toFixed(2)}`);
      const at = [toWorld(r.cx), toWorld(r.cz)];
      assert.ok(canStand(d, ...at, 0.8) && findPath(d, toWorld(d.start.cx), toWorld(d.start.cz), ...at, 0.8).length, `${s}: ${r.name}`);
    }
    for (const o of d.obstacles) if (o.kind !== 'gatePost') for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) {
      assert.ok(d.trailAt(toWorld(o.x + i), toWorld(o.z + j)) >= 1.9, `${s}: ${o.kind} trên đường mòn`);
    }
  }
});

test('tro tàn: vật cao không che người chơi', () => {
  for (const [s, d] of maps) {
    const roof = new Map(), { height } = cliffs(d);
    for (const o of d.obstacles) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) roof.set((o.z + j) * d.size + o.x + i, o.slim ? 0 : o.top);
    for (let i = 0; i < d.cells.length; i++) for (let k = 0.2; d.cells[i] === 1 && k < 9; k += 0.2) {
      const x = toWorld(i % d.size) + k * Math.SQRT1_2, z = toWorld(Math.floor(i / d.size)) + k * Math.SQRT1_2, cx = toCell(x), cz = toCell(z);
      assert.ok(Math.max(roof.get(cz * d.size + cx) ?? 0, cellAt(d, cx, cz) ? 0 : height(x, z)) < 1.1 + k, `${s}: ô ${i % d.size},${Math.floor(i / d.size)}`);
    }
  }
});

test('tro tàn: dưới 850 nghìn tam giác ở các seed nặng nhất', () => {
  for (const seed of [19, 99991]) {
    const group = new THREE.Group();
    let tris = 0;
    buildLevel(group, make(seed), makeRng(seed));
    group.traverse((o) => { if (o.geometry && !o.geometry.isInstancedBufferGeometry) tris += o.geometry.index.count / 3; });
    assert.ok(tris < 850000, `${seed}: ${tris}`);
  }
});
