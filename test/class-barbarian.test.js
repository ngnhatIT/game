import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFS } from '../src/entities/defs/index.js';
import { OUTFITS } from '../src/loot/outfits.js';

test('Man Tộc: mỗi trang phục chọn đúng một trong bốn hình có thật trong GLB', () => {
  const { suits, blades } = DEFS.barbarian, file = readFileSync(new URL('../public/models/barbarian.glb', import.meta.url));
  const names = new Set(JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12))).nodes.map((n) => n.name));
  assert.deepEqual(Object.keys(suits).sort(), Object.keys(OUTFITS).sort());
  assert.equal(new Set(Object.values(suits)).size, 4);
  for (const n of Object.values(suits)) assert.ok(blades[n] && names.has(`armor${n}`) && names.has(`weapon${n}`), `hình ${n}`);
});
