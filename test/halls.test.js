import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { makeRng } from '../src/core/rng.js';
import { generateDungeon } from '../src/world/dungeon.js';
import { buildLevel } from '../src/world/level.js';
import { REGIONS } from '../src/world/regions.js';

const make = (id, seed) => generateDungeon(seed, { ...REGIONS[id], region: id });
const build = (id, seed) => { const scene = new THREE.Group(), d = make(id, seed); return { scene, d, level: buildLevel(scene, d, makeRng(seed + 2)) }; };
/** Băm mọi thuộc tính hình học của cảnh. */
const hash = (scene) => {
  const h = createHash('sha1');
  scene.traverse((o) => { for (const [k, a] of Object.entries(o.geometry?.attributes ?? {})) h.update(k).update(Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength)); });
  return h.digest('hex').slice(0, 12);
};

test('ba tầng Hầm Mộ giữ nguyên từng đỉnh hình', () => {
  const found = {};
  for (const id of ['crypt1', 'crypt2', 'crypt3']) for (const seed of [7, 33]) found[`${id}/${seed}`] = hash(build(id, seed).scene);
  assert.deepEqual(found, { 'crypt1/7': '479ca9907eec', 'crypt1/33': 'feab3621b643', 'crypt2/7': 'c060eafae706', 'crypt2/33': '02bc5fbff8fa', 'crypt3/7': 'e175a3d589d8', 'crypt3/33': 'adbe3d5dcc19' });
});
