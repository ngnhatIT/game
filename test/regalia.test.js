import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { dress, pledge } from '../src/entities/regalia.js';

const NAMES = ['head', 'chest', 'hand_L', 'weapon'];
const rigged = () => {
  const bones = NAMES.map((name, i) => { const b = new THREE.Bone(); b.name = name; b.position.set(0.1 * i, 1, 0); b.updateMatrixWorld(); return b; });
  return { skeleton: new THREE.Skeleton(bones), material: { userData: { edge: { value: new THREE.Color(0) } } }, dye(hex) { this.hex = hex; } };
};

test('chiến binh và pháp sư khoác đồ khác nhau, đồ nằm đúng chỗ trong tư thế nghỉ, đủ nhẹ', () => {
  const worn = ['skeleton', 'skelmage'].map((type) => {
    const rig = rigged();
    dress(rig, type);
    return rig.skeleton.bones.flatMap((bone) => bone.children.map((mesh) => {
      bone.updateMatrixWorld(true);
      assert.ok(mesh.matrixWorld.elements.every((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) < 1e-6)); // xương đứng yên thì đồ không xê dịch
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok((mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3 < 4000);
      return bone.name;
    }));
  });
  assert.deepEqual(worn, [['head', 'chest', 'hand_L'], ['head', 'chest', 'weapon']]);
});

test('kiểu lính khác và khung xương giả thì để yên; dấu phe mình là viền ngọc', () => {
  const rig = rigged();
  dress(rig, 'golem');
  dress({}, 'skeleton');
  assert.ok(rig.skeleton.bones.every((b) => !b.children.length));
  pledge(rig);
  const { r, g } = rig.material.userData.edge.value;
  assert.ok(g > r * 5 && rig.hex);
  pledge({});
});
