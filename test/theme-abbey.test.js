import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeRng } from '../src/core/rng.js';
import { cellAt, toCell, toWorld } from '../src/world/dungeon.js';
import { buildLevel } from '../src/world/level.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { Builder, DECOR } from '../src/world/props.js';
import { REGIONS } from '../src/world/regions.js';
import theme from '../src/world/themes/abbey.js';
import wild from '../src/world/themes/wild.js';
import { generateWild } from '../src/world/wild.js';
import { cliffs } from '../src/world/wildProps.js';

const make = (seed) => generateWild(seed, { ...REGIONS.abbey, region: 'abbey' });
const maps = [1, 7, 12, 26, 33, 512, 99991, 2147480000].map((s) => [`seed ${s}`, make(s)]);
const biomes = Object.values(theme.biomes);
/** Dựng một vật quanh gốc tọa độ, trả các đỉnh theo từng bộ gom. */
const draw = (fn, seed, o) => {
  const extra = { cloth: new Builder(), glow: new Builder(), flames: [], smokes: [] }, b = new Builder();
  fn(b, makeRng(seed), extra, o);
  return [b, extra.glow, extra.cloth].map(({ p }) => Array.from({ length: p.length / 3 }, (_, i) => p.slice(i * 3, i * 3 + 3)));
};

test('tu viện: nền đá, không mượn vật mốc của hoang dã, vật nào cũng có hàm vẽ', () => {
  assert.equal(theme.ground, 'stone');
  const used = new Set(biomes.flatMap((b) => [...b.big, b.fire, ...b.edge, ...b.stray]));
  for (const k of used) assert.ok(theme.make[k] && !wild.props[k], k);
  assert.deepEqual(Object.keys(theme.props).sort(), [...used].sort());
  for (const k of biomes.flatMap((b) => b.small)) assert.ok(theme.scatter[k] || DECOR[k], k);
});

test('tu viện: hình thật không cao hơn `top`, không tràn khỏi ô; vật mảnh thật sự mảnh ở tầm che người', () => {
  for (const [kind, o] of Object.entries(theme.props)) for (let seed = 1; seed < 30; seed++) {
    const { w = 1, h = 1, top, slim } = o;
    for (const [x, y, z] of draw(theme.make[kind], seed, { w, h }).flat()) {
      const at = `${kind}/${seed} (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`;
      assert.ok(y <= top, `${at} cao hơn ${top}`);
      const spill = y < 0.35 ? 0.45 : 0.15; // gạch vụn sát đất được lấn ra một chút
      assert.ok(Math.abs(x) <= w + spill && Math.abs(z) <= h + spill, `${at} tràn ô`);
      if (slim && y > 1) assert.ok(Math.hypot(x, z) < 0.55, `${at} quá to để gọi là mảnh`);
    }
  }
});

test('tu viện: vật rải nằm sát đất, mảng đất thấp hơn vùng cảnh báo', () => {
  for (let seed = 1; seed < 30; seed++) {
    for (const k of ['slab', 'glass']) for (const [, y] of draw(theme.scatter[k], seed).flat()) assert.ok(y < 0.25, `${k}/${seed}: ${y}`);
    const [ground] = draw(theme.scatter.patch, seed);
    // Năm đĩa đầu tiên là đất, mỗi đĩa 40 tam giác.
    for (const [, y] of ground.slice(0, 5 * 40 * 3)) assert.ok(y < 0.05, `patch/${seed}: ${y}`);
  }
});

test('tu viện: vật cao và vách không che người chơi', () => {
  for (const [name, d] of maps) {
    const roof = new Map(), { height } = cliffs(d);
    for (const o of d.obstacles) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) roof.set((o.z + j) * d.size + o.x + i, o.slim ? 0 : o.top);
    for (let i = 0; i < d.cells.length; i++) for (let k = 0.2; d.cells[i] === 1 && k < 9; k += 0.2) {
      const x = toWorld(i % d.size) + k * Math.SQRT1_2, z = toWorld(Math.floor(i / d.size)) + k * Math.SQRT1_2;
      const top = Math.max(roof.get(toCell(z) * d.size + toCell(x)) ?? 0, cellAt(d, toCell(x), toCell(z)) ? 0 : height(x, z));
      assert.ok(top < 1.1 + k, `${name}: ô ${i % d.size},${Math.floor(i / d.size)} bị che ở độ cao ${top}`);
    }
  }
});

test('tu viện: đường mòn trống, bãi thoáng, mọi bãi và lối đi tới được với thân to 0.8', () => {
  for (const [name, d] of maps) {
    const open = d.cells.filter((c) => c === 1).length, blocked = d.cells.filter((c) => c === 2).length;
    assert.ok(open / d.cells.length > 0.55 && blocked / open < 0.14, `${name}: ${(blocked / open).toFixed(2)}`);
    for (const o of d.obstacles) if (o.kind !== 'gatePost') for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) {
      assert.ok(d.trailAt(toWorld(o.x + i), toWorld(o.z + j)) >= 1.5, `${name}: ${o.kind} chắn đường mòn`);
    }
    for (const r of d.rooms.slice(1)) {
      let free = 0;
      for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) free += cellAt(d, x, z) === 1;
      assert.ok(free / (r.w * r.h) > 0.7, `${name}: ${r.name} trống ${(free / (r.w * r.h)).toFixed(2)}`);
    }
    for (const p of [...d.rooms.slice(1).map((r) => ({ x: r.cx, z: r.cz })), ...d.exits]) {
      assert.ok(canStand(d, toWorld(p.x), toWorld(p.z), 0.8), name);
      assert.ok(findPath(d, toWorld(d.start.cx), toWorld(d.start.cz), toWorld(p.x), toWorld(p.z), 0.8).length || p.z === d.gate.z, `${name}: (${p.x}, ${p.z})`);
    }
  }
});

test('tu viện: dưới 850 nghìn tam giác, không thêm đèn Three.js', () => {
  for (const seed of [7, 26, 512]) {
    const group = new THREE.Group();
    let tris = 0;
    buildLevel(group, make(seed), makeRng(seed));
    group.traverse((o) => {
      assert.ok(!o.isLight);
      if (o.geometry && !o.geometry.isInstancedBufferGeometry) tris += o.geometry.index.count / 3;
    });
    assert.ok(tris < 850000, `seed ${seed}: ${tris} tam giác`);
  }
});
