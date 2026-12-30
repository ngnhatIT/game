import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import def from '../src/entities/defs/sorceress.js';
import data from '../src/classes/sorceress/data.js';
import { OUTFITS } from '../src/loot/outfits.js';

const file = readFileSync(new URL('../public/models/sorceress.glb', import.meta.url));
const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));

test('Phù Thủy: bộ trang phục nào cũng có áo, trượng và mũi trượng', () => {
  for (const id in OUTFITS) {
    const n = def.suits[id];
    assert.ok(def.blades[n], `${id} thiếu blades`);
    for (const slot of ['armor', 'weapon']) assert.ok(gltf.nodes.some((o) => o.name === `${slot}${n}`), `${id} thiếu ${slot}${n}`);
  }
});

test('Phù Thủy: mười bộ, bộ nào cũng có mũ áo và đầu trượng của riêng nó', () => {
  const ids = Object.keys(OUTFITS), owner = (x) => ids.filter((id) => def.bits[id].includes(x));
  for (const id of ids) {
    assert.ok(def.bits[id].some((x) => owner(x).length === 1), `${id} không có mảnh riêng`);
    for (const slot of ['armor', 'weapon']) assert.ok(gltf.nodes.some((o) => o.name === `${slot}bit_${id}`), `${id} thiếu ${slot}bit_${id}`);
  }
});

test('Phù Thủy: động tác mà đòn thường và chiêu gọi tên đều có trong model', () => {
  const have = new Set(gltf.animations.map((a) => a.name));
  const skills = readFileSync(new URL('../src/classes/sorceress/skills.js', import.meta.url), 'utf8');
  const called = [...data.hits.map((h) => h.clip), ...[...skills.matchAll(/go\(g, p, '\w+', \[.*?'(\w+)'\]/g)].map((m) => m[1])];
  assert.ok(called.length > 15);
  for (const clip of called) if (clip !== 'dash') assert.ok(have.has(clip), clip); // `dash` để trống: Hóa Sét diễn theo `cast`, thêm vào thì cú lướt cũng đổi
});

test('Phù Thủy: đầu trượng dời khỏi cán thì vệt đòn dời theo', () => {
  for (const id of ['plague', 'frost', 'marrow']) for (const [x] of def.blades[def.suits[id]]) assert.ok(x < -0.1, `${id}: vệt đòn còn nằm trên cán`);
});

test('Phù Thủy: nhịp đánh nào trúng quái cũng để lại dấu riêng', () => {
  const marks = data.hits.map((blow) => {
    const seen = [], sorFx = new Proxy({}, { get: (_, name) => () => seen.push(name) });
    data.strike({ sorFx, particles: { emit() {} }, projectiles: { fire: ({ onHit }) => onHit({ x: 0, z: 0 }) } }, { x: 0, z: 0, yaw: 0, energy: 0, maxEnergy: 9 }, blow);
    return seen.join();
  });
  assert.ok(marks.every(Boolean) && new Set(marks).size === 3, marks);
});
