import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { generateDungeon } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { generateTown } from '../src/world/town.js';
import { generateWild } from '../src/world/wild.js';
import { riftMap } from '../src/world/zones.js';

const OUTDOOR = ['wild', 'swamp', 'ash', 'abbey'];
const make = (id, seed) => (REGIONS[id].gen === 'wild' ? generateWild : generateDungeon)(seed, { ...REGIONS[id], region: id });

// Chỉ băm phần bản lưu và lối chơi dựa vào; hình vẽ và chủ đề được phép đổi.
const layout = (d) => createHash('sha1').update(JSON.stringify([
  [...d.cells], d.rooms.map(({ x, z, w, h, cx, cz, kind, biome, name }) => [x, z, w, h, cx, cz, kind, biome, name]),
  d.exits?.map(({ x, z, to, kind }) => [x, z, to, kind]), d.obstacles.map((o) => [o.kind, o.x, o.z, o.w, o.h]), d.torches,
  [d.start.cx, d.start.cz], d.waypoint, d.shrines, d.chest, d.arena,
])).digest('hex').slice(0, 12);

const GOLDEN = {
  'abbey/33': 'c3d247c8da1e', 'abbey/7': '89167ed79343', 'abbey/99991': '3118353ecffd',
  'ash/33': '8f077eb95362', 'ash/7': 'c92a60bf4baa', 'ash/99991': '511cad5edb19',
  'crypt1/33': 'f1c7b98f963c', 'crypt1/7': '6fb3f2584212', 'crypt1/99991': 'c8f2bb92f705',
  'crypt2/33': 'a8ac3399d98b', 'crypt2/7': '61dae4ce3060', 'crypt2/99991': '2c1d7228ec4d',
  'crypt3/33': '0633d5c9d7dc', 'crypt3/7': '1312e02de812', 'crypt3/99991': '3baa04fc7dd0',
  'den/33': '14f439fb02c1', 'den/7': 'cf9c27fcda1d', 'den/99991': 'a7c704e1976f',
  'rift:abbey': '2351a6e3118b', 'rift:ash': '9610d6298761', 'rift:crypt': '47b96d5b6407',
  'rift:swamp': '3cb9f275861e', 'rift:wild': '0c741c812cda', 'swamp/33': 'e70275247a4e',
  'swamp/7': 'fe2e09d4af58', 'swamp/99991': '6acc98189f4d', 'wild/33': 'f09bceeec048',
  'wild/7': '18faca70b7d6', 'wild/99991': 'd0afcabcef3e', town: '1923d5be5b64',
};

test('lưới bản đồ của mọi vùng y nguyên với cùng seed: bản lưu dựa vào đó', () => {
  const found = { town: layout(generateTown()) };
  for (const id of [...OUTDOOR, 'crypt1', 'crypt2', 'crypt3', 'den']) for (const seed of [7, 33, 99991]) found[`${id}/${seed}`] = layout(make(id, seed));
  for (const look of [...OUTDOOR, 'crypt']) found[`rift:${look}`] = layout(riftMap({ seed: 512, look, tier: 1, depth: 1 }));
  assert.deepEqual(found, GOLDEN);
});
