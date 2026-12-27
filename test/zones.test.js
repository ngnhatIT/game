import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeRng } from '../src/core/rng.js';
import { generateTown } from '../src/world/town.js';
import { generateWild } from '../src/world/wild.js';
import { cellAt, generateDungeon, toCell, toWorld } from '../src/world/dungeon.js';
import { buildLevel } from '../src/world/level.js';
import { MOODS } from '../src/world/lighting.js';
import { canStand, findPath } from '../src/world/pathfinding.js';

const SPEED = 7.4; // tốc độ chạy của người chơi
const t = generateTown(), sx = toWorld(t.start.cx), sz = toWorld(t.start.cz);

test('thành trì: từ chỗ xuất phát đi vài giây là tới cổng và mọi NPC', () => {
  assert.ok(canStand(t, sx, sz, 0.5));
  assert.deepEqual(t.npcs.map((n) => n.id).sort(), ['merchant', 'seer', 'smith']);
  for (const p of [t.portal, ...t.npcs]) {
    assert.equal(cellAt(t, p.x, p.z), 1, 'ô của NPC và cổng phải trống');
    const path = findPath(t, sx, sz, toWorld(p.x), toWorld(p.z), 0.5);
    assert.ok(path.length, JSON.stringify(p));
    let length = 0, x = sx, z = sz;
    for (const q of path) { length += Math.hypot(q.x - x, q.z - z); x = q.x; z = q.z; }
    assert.ok(length / SPEED < 3.5, `${p.id ?? 'portal'} cách ${(length / SPEED).toFixed(1)} giây`);
  }
});

test('thành trì: cổng ra hoang dã trống, tới được, không lẫn với cổng xuống hầm', () => {
  const { exit, portal } = t;
  assert.equal(cellAt(t, exit.x, exit.z), 1);
  assert.ok(findPath(t, sx, sz, toWorld(exit.x), toWorld(exit.z), 0.5).length);
  assert.ok(Math.hypot(exit.x - portal.x, exit.z - portal.z) >= 6);
  for (const n of t.npcs) assert.ok(Math.hypot(exit.x - n.x, exit.z - n.z) >= 3, n.id);
});

test('thành trì: đứng ở điểm xuất phát thấy cả ba NPC trong khung hình', () => {
  const camera = new THREE.PerspectiveCamera(35, 16 / 9, 1, 90);
  camera.position.set(13, 18.5, 13).multiplyScalar(0.72);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  for (const n of t.npcs) for (const y of [0.2, 1.9]) {
    const p = new THREE.Vector3(toWorld(n.x) - sx, y, toWorld(n.z) - sz).project(camera);
    assert.ok(Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.97, `${n.id}: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
  }
});

test('thành trì: mọi ô trống thông nhau và không khối cao nào che người chơi', () => {
  const seen = new Set(), queue = [t.start.cz * t.size + t.start.cx];
  for (const i of queue) {
    if (seen.has(i) || t.cells[i] !== 1) continue;
    seen.add(i);
    queue.push(i + 1, i - 1, i + t.size, i - t.size);
  }
  assert.equal(seen.size, t.cells.filter((c) => c === 1).length);
  assert.ok(t.obstacles.length > 20);

  const roof = new Map();
  for (const o of t.obstacles) for (let j = 0; j < (o.h ?? 1); j++) for (let i = 0; i < (o.w ?? 1); i++) {
    const cell = (o.z + j) * t.size + o.x + i;
    assert.equal(t.cells[cell], 2, `${o.kind} phải nằm trên ô chặn`);
    assert.ok(!roof.has(cell), `${o.kind} chồng lên vật khác`);
    roof.set(cell, o.slim ? 0 : o.top ?? 1.2);
  }
  // Camera nghiêng 45 độ: tia từ ngực người chơi về camera lên cao đúng bằng quãng đi ngang.
  for (const i of seen) for (let d = 0.2; d < 9; d += 0.2) {
    const x = toWorld(i % t.size) + d * Math.SQRT1_2, z = toWorld(Math.floor(i / t.size)) + d * Math.SQRT1_2;
    const top = roof.get(toCell(z) * t.size + toCell(x)) ?? 0;
    assert.ok(top < 1.1 + d, `ô ${i % t.size},${Math.floor(i / t.size)} bị che ở độ cao ${top}`);
  }
});

// Tam giác quay ngược thì bị cắt mặt trước hoặc ăn sáng sai phía.
function checkWinding(g) {
  const { position, normal } = g.attributes, i = g.index.array, v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3();
  let wrong = 0;
  for (let k = 0; k < i.length; k += 15) {
    v.forEach((p, j) => p.fromBufferAttribute(position, i[k + j]));
    n.fromBufferAttribute(normal, i[k]);
    if (v[1].sub(v[0]).cross(v[2].sub(v[0])).normalize().dot(n) < -0.1) wrong++;
  }
  assert.equal(wrong, 0);
}

const parts = (map, seed) => {
  const group = new THREE.Group(), found = new Set();
  buildLevel(group, map, makeRng(seed));
  group.traverse((o) => {
    if (!o.geometry) return;
    found.add(o.geometry).add(o.material);
    for (const a of Object.values(o.geometry.attributes)) {
      found.add(a);
      assert.ok(a.count > 0 && a.array.every(Number.isFinite), 'hình học phải có đỉnh và không có NaN');
    }
    if (!o.geometry.isInstancedBufferGeometry && o.material.vertexColors && o.material.side !== THREE.DoubleSide) checkWinding(o.geometry);
    for (const v of Object.values(o.material)) if (v?.isTexture) found.add(v);
    for (const u of Object.values(o.material.uniforms ?? {})) if (u.value?.isTexture) found.add(u.value);
  });
  return found;
};

test('dựng được cả ba vùng mà không dùng chung thứ gì Zones sẽ giải phóng', () => {
  const town = parts(t, 1), dungeon = parts(generateDungeon(7), 9), wild = parts(generateWild(12), 13);
  assert.ok(town.size > 10 && dungeon.size > 10 && wild.size > 10);
  for (const p of town) assert.ok(!dungeon.has(p) && !wild.has(p));
  for (const p of dungeon) assert.ok(!wild.has(p));
});

test('đổi vùng chỉ đổi màu và cường độ: các bảng ánh sáng cùng tham số', () => {
  for (const m of [MOODS.town, MOODS.wild]) assert.deepEqual(Object.keys(m), Object.keys(MOODS.dungeon));
});
