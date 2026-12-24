import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/core/rng.js';
import { CELL } from '../src/core/config.js';
import { cellAt, toCell, toWorld } from '../src/world/dungeon.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { generateWild, roomGap } from '../src/world/wild.js';
import { cliffs } from '../src/world/wildProps.js';

const SEEDS = [1, 7, 12, 26, 33, 38, 512, 99991, 2147483640];
const maps = SEEDS.map((s) => [s, generateWild(s)]);
const each = (name, fn) => test(`hoang dã: ${name}`, () => { for (const [seed, d] of maps) fn(d, `seed ${seed}`); });
const camps = (d) => d.rooms.filter((r) => r.kind === 'normal');

each('9-11 bãi 7-10 ô, cách nhau xa, đủ ba miền, tên không trùng', (d, s) => {
  const list = camps(d);
  assert.ok(d.wild && d.rooms[0] === d.start && d.start.kind === 'start' && d.boss === null, s);
  assert.ok(list.length >= 9 && list.length <= 11, `${s}: ${list.length} bãi`);
  assert.equal(new Set(list.map((r) => r.name)).size, list.length, s);
  for (const b of ['forest', 'graves', 'cult']) assert.ok(list.filter((r) => r.biome === b).length >= 3, `${s}: thiếu ${b}`);
  for (const r of list) {
    assert.ok(r.name && Math.min(r.w, r.h) >= 7 && Math.max(r.w, r.h) <= 10, s);
    const near = Math.min(...d.rooms.filter((o) => o !== r).map((o) => roomGap(o, r)));
    assert.ok(near >= 10 && near <= 14, `${s}: ${r.name} cách bãi kế ${near.toFixed(1)} ô`);
  }
});

each('thoáng: đất trống chiếm phần lớn lưới, vật cản thưa', (d, s) => {
  const open = d.cells.filter((c) => c === 1).length, blocked = d.cells.filter((c) => c === 2).length;
  assert.ok(open / d.cells.length > 0.55, `${s}: ${(open / d.cells.length).toFixed(2)}`);
  assert.ok(blocked / open < 0.14, `${s}: vật cản ${(blocked / open).toFixed(2)}`);
});

each('mọi ô trống thông nhau; cổng, tâm bãi tới được với thân to 0.8', (d, s) => {
  const seen = new Set(), queue = [d.start.cz * d.size + d.start.cx];
  for (const i of queue) {
    if (seen.has(i) || d.cells[i] !== 1) continue;
    seen.add(i);
    queue.push(i + 1, i - 1, i + d.size, i - d.size);
  }
  assert.equal(seen.size, d.cells.filter((c) => c === 1).length, s);
  assert.equal(cellAt(d, d.gate.x, d.gate.z), 1, s);
  assert.ok(Math.hypot(d.gate.x - d.start.cx, d.gate.z - d.start.cz) <= 6, s);
  const at = (o) => [toWorld(o.cx ?? o.x), toWorld(o.cz ?? o.z)];
  for (const p of [d.gate, ...camps(d)]) {
    assert.ok(canStand(d, ...at(p), 0.8), `${s}: ${p.name ?? 'cổng'}`);
    assert.ok(findPath(d, ...at(d.start), ...at(p), 0.8).length, `${s}: ${p.name ?? 'cổng'}`);
  }
});

each('mỗi bãi phần lớn trống, xếp được 16 con cách nhau 1.1', (d, s) => {
  for (const r of camps(d)) {
    let free = 0;
    for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) free += cellAt(d, x, z) === 1;
    assert.ok(free / (r.w * r.h) > 0.75, `${s}: ${r.name} trống ${(free / (r.w * r.h)).toFixed(2)}`);
    // Cùng cách dò xoắn ốc với Monsters.seat, quanh tâm bãi.
    const seats = [];
    for (let k = 0; k < 420 && seats.length < 16; k++) {
      const x = toWorld(r.cx) + Math.sin(k * 2.399963) * k * 0.055, z = toWorld(r.cz) + Math.cos(k * 2.399963) * k * 0.055;
      if (x < r.x * CELL || z < r.z * CELL || x > (r.x + r.w) * CELL || z > (r.z + r.h) * CELL) continue;
      if (canStand(d, x, z, 0.8) && !seats.some((q) => Math.hypot(q.x - x, q.z - z) < 1.6)) seats.push({ x, z });
    }
    assert.equal(seats.length, 16, `${s}: ${r.name}`);
  }
});

each('vật cản nằm trên ô chặn, không chồng nhau; vật cao và vách đá không che người chơi', (d, s) => {
  const roof = new Map();
  for (const o of d.obstacles) for (let j = 0; j < (o.h ?? 1); j++) for (let i = 0; i < (o.w ?? 1); i++) {
    const cell = (o.z + j) * d.size + o.x + i;
    assert.equal(d.cells[cell], 2, `${s}: ${o.kind}`);
    assert.ok(!roof.has(cell), `${s}: ${o.kind} chồng lên vật khác`);
    roof.set(cell, o.slim ? 0 : o.top ?? 1.2);
  }
  assert.equal(roof.size, d.cells.filter((c) => c === 2).length, s);
  const { height } = cliffs(d);
  for (let i = 0; i < d.cells.length; i++) for (let k = 0.2; d.cells[i] === 1 && k < 9; k += 0.2) {
    const x = toWorld(i % d.size) + k * Math.SQRT1_2, z = toWorld(Math.floor(i / d.size)) + k * Math.SQRT1_2;
    const top = Math.max(roof.get(toCell(z) * d.size + toCell(x)) ?? 0, cellAt(d, toCell(x), toCell(z)) ? 0 : height(x, z));
    assert.ok(top < 1.1 + k, `${s}: ô ${i % d.size},${Math.floor(i / d.size)} bị che ở độ cao ${top}`);
  }
});

test('hoang dã: cùng seed ra cùng map, khác seed thì khác', () => {
  const data = (d) => JSON.stringify(d); // bỏ qua hàm tô màu
  assert.equal(data(generateWild(7)), data(generateWild(7)));
  assert.notEqual(data(generateWild(7)), data(generateWild(8)));
  const h = (d) => { const c = cliffs(d); return [3, 40, 90, 140].map((x) => c.height(x, 5)); };
  assert.deepEqual(h(generateWild(7)), h(generateWild(7)));
  assert.ok(makeRng(1).next() !== makeRng(2).next());
});
