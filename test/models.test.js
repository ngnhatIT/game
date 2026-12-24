import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = readFileSync(new URL('../public/models/necromancer.glb', import.meta.url));
const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
const tris = (name) => gltf.meshes[gltf.nodes.find((n) => n.name === name).mesh].primitives
  .reduce((sum, p) => sum + gltf.accessors[p.indices].count / 3, 0);

test('GLB Tử Linh Sư đủ clip, đủ trang phục, đúng hạn mức', () => {
  const clips = gltf.animations.map((a) => a.name).sort();
  assert.deepEqual(clips, ['attack1', 'attack2', 'attack3', 'cleave', 'dash', 'dead', 'drain', 'hurt', 'idle', 'meteor', 'nova', 'revive', 'run']);
  for (const a of gltf.animations) assert.ok(a.channels.length > 10, `${a.name} gần như trống`);
  for (const name of ['body', 'armor0', 'armor3', 'weapon0', 'weapon3']) {
    const node = gltf.nodes.find((n) => n.name === name);
    assert.ok(node?.skin !== undefined, `${name} thiếu skin`);
  }
  assert.ok(tris('body') + tris('armor0') + tris('weapon0') < 16000);
  assert.ok(tris('body') + tris('armor3') + tris('weapon3') < 26000);
  assert.equal(gltf.materials.length, 1);
  assert.ok(file.length < 6e6, `${file.length} byte`);
});
