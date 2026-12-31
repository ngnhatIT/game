import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BITS, overgrow, wearRegion } from '../src/entities/regionBits.js';
import { HUES } from '../src/entities/monsters.js';

const body = () => {
  const g = new THREE.CapsuleGeometry(0.4, 1, 8, 16), n = g.attributes.position.count;
  g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : (i / 4) % 7)), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 255)), 4, true));
  return g;
};

test('dấu vùng: vùng nào có quái cũng có, thân gốc giữ nguyên, mảnh mới bám đúng xương và không nặng', () => {
  for (const id in HUES) assert.ok(BITS[id], id);
  for (const [id, rows] of Object.entries(BITS)) {
    const g = body(), n = g.attributes.position.count, out = overgrow(g, rows, 5), { position, skinIndex, skinWeight, aBit } = out.attributes;
    assert.deepEqual(position.array.slice(0, n * 3), g.attributes.position.array, id);
    assert.ok(position.count > n && (out.index.count - g.index.count) / 3 < 1100, `${id}: ${(out.index.count - g.index.count) / 3}`);
    for (let i = 0; i < position.count; i++) {
      assert.equal(aBit.getX(i) + aBit.getY(i) + aBit.getZ(i) > 0.003, i >= n, id);
      assert.ok(skinWeight.getX(i) === 1 && skinIndex.getX(i) < 7 && Math.hypot(position.getX(i), position.getZ(i)) < 1.1, id);
    }
    assert.ok(Math.max(...out.index.array) < position.count, id);
  }
});

test('dấu vùng: đổi vùng thì đổi lưới, quái bản địa và rig dựng bằng code không đụng tới', () => {
  const mesh = new THREE.SkinnedMesh(body()), rig = { parts: { body: mesh } }, bare = mesh.geometry;
  wearRegion(rig, 'ghoul', 'frost');
  const ice = mesh.geometry;
  wearRegion({ parts: { body: new THREE.SkinnedMesh(bare) } }, 'ghoul', 'crypt1');
  wearRegion(rig, 'ghoul', 'frost');
  assert.equal(mesh.geometry, ice, 'xuống hầm rồi quay lên: vùng còn dựng sẵn giữ nguyên lưới, không rò');
  wearRegion(rig, 'ghoul', 'ash');
  assert.ok(ice !== bare && mesh.geometry !== ice && mesh.userData.bare === bare);
  wearRegion({ parts: { body: new THREE.Mesh() } }, 'ghoul', 'ash');
  wearRegion({}, 'ghoul', 'ash');
  const own = { parts: { body: new THREE.SkinnedMesh(bare) } };
  wearRegion(own, 'shard', 'ash');
  assert.equal(own.parts.body.geometry, bare);
});
