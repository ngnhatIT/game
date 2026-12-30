import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { dress, pledge } from '../src/entities/regalia.js';

const NAMES = ['head', 'chest', 'hand_L', 'weapon'];
const rigged = () => {
  const root = new THREE.Group(), body = new THREE.Object3D();
  const bones = NAMES.map((name, i) => { const b = new THREE.Bone(); b.name = name; b.position.set(0.1 * i, 1, 0); root.add(b); return b; });
  root.add(body).updateMatrixWorld(true);
  return { root, parts: { body }, skeleton: new THREE.Skeleton(bones), material: { userData: { edge: { value: new THREE.Color(0) } } }, dye(hex) { this.hex = hex; } };
};
const worn = (rig) => rig.root.children.filter((o) => o.isSkinnedMesh);

test('chiến binh và pháp sư khoác đồ khác nhau, mỗi lính một lưới, món nào theo xương nấy', () => {
  const sets = ['skeleton', 'skelmage'].map((type) => {
    const rig = rigged();
    dress(rig, type);
    const [mesh, more] = worn(rig), { position, skinIndex } = mesh.geometry.attributes, v = new THREE.Vector3(), p = new THREE.Vector3();
    assert.equal(more, undefined);
    assert.ok(position.array.every(Number.isFinite));
    assert.ok((mesh.geometry.index ?? position).count / 3 < 8000);
    rig.skeleton.bones[0].position.y += 1; // nhấc đầu lên thì chỉ đồ đội đầu đi theo
    rig.root.updateMatrixWorld(true);
    for (let i = 0; i < position.count; i += 97) {
      mesh.applyBoneTransform(i, v.fromBufferAttribute(position, i));
      assert.ok(Math.abs(v.y - p.fromBufferAttribute(position, i).y - (skinIndex.getX(i) ? 0 : 1)) < 1e-5);
    }
    return [...new Set(skinIndex.array)].map((i) => NAMES[i]);
  });
  assert.deepEqual(sets, [['head', 'chest', 'hand_L'], ['head', 'chest', 'weapon']]);
});

test('kiểu lính khác và khung xương giả thì để yên; dấu phe mình là viền ngọc', () => {
  const rig = rigged();
  dress(rig, 'golem');
  dress({}, 'skeleton');
  assert.equal(worn(rig).length, 0);
  pledge(rig);
  const { r, g } = rig.material.userData.edge.value;
  assert.ok(g > r * 5 && rig.hex);
  pledge({});
});
