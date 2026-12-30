import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Cloth } from '../src/entities/cloth.js';

// Khung xương giả đủ cho áo choàng: ngực và ba sợi, mỗi sợi ba đốt.
function rig() {
  const root = new THREE.Group();
  const bone = (name, parent, x, y, z) => { const o = new THREE.Bone(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
  const hips = bone('hips', root, 0, 0.96, 0), chest = bone('chest', bone('spine', hips, 0, 0.12, 0), 0, 0.17, 0);
  bone('neck', chest, 0, 0.25, 0);
  for (let i = 0; i < 3; i++) {
    let o = bone(`cape${i}_0`, chest, (i - 1) * 0.17, 0.19, -0.17);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -0.36, -0.08).normalize());
    for (let j = 1; j < 3; j++) o = bone(`cape${i}_${j}`, o, 0, 0.367, 0);
  }
  return { root, hips, chest, cloth: new Cloth(root, 1, ['cape']) };
}

// Chạy `frames` khung, trả về độ dốc cao nhất từng thấy của một đoạn vải (1 là dựng đứng lên trời) và đốt thấp nhất.
function play({ root, hips, chest, cloth }, frames, pose) {
  const from = new THREE.Vector3();
  let up = -1, low = 9, back = -9;
  for (let f = 0; f < frames; f++) {
    pose(f / 60, chest, hips);
    root.updateMatrixWorld(true);
    cloth.update(1 / 60, root);
    root.updateMatrixWorld(true);
    for (const c of cloth.chains) c.bones.forEach((o, j) => {
      o.getWorldPosition(from);
      up = Math.max(up, (c.tip[j].y - from.y) / c.tip[j].distanceTo(from));
      low = Math.min(low, c.tip[j].y);
      back = Math.max(back, c.tip[j].z);
    });
  }
  return { up, low, back };
}

test('áo choàng luôn rủ dốc xuống dù ngực gập hay giật mạnh', () => {
  const jolts = [(t) => 1.3 * Math.sin(Math.min(1, t / 0.12) * Math.PI), (t) => 0.95 * Math.min(1, t / 0.1), (t) => -0.9 * Math.sin(Math.min(1, t / 0.2) * Math.PI)];
  for (const jolt of jolts) {
    const { up } = play(rig(), 90, (t, chest) => { chest.rotation.x = jolt(Math.max(0, t - 0.3)); });
    assert.ok(up < -0.4, `có đoạn vải dốc ${up.toFixed(2)}`);
  }
});

test('đứng yên thì áo choàng nằm sau lưng', () => {
  assert.ok(play(rig(), 120, () => {}).back < -0.2);
});

test('ngã xuống đất thì vải trải trên mặt đất', () => {
  const { low } = play(rig(), 120, (t, chest, hips) => { hips.rotation.x = Math.min(1.5, t * 4); hips.position.y = Math.max(0.2, 0.96 - t * 3); });
  assert.ok(low > 0, `vải lún xuống ${low.toFixed(2)}`);
});

test('xác nằm ngửa thì vạt áo nằm yên', () => {
  const r = rig(), last = new THREE.Vector3();
  play(r, 180, (t, chest, hips) => { hips.rotation.x = -Math.min(1.5, t * 4); hips.position.y = Math.max(0.2, 0.96 - t * 3); });
  let most = 0;
  for (let f = 0; f < 60; f++) {
    last.copy(r.cloth.chains[1].tip[2]);
    play(r, 1, () => {});
    most = Math.max(most, last.distanceTo(r.cloth.chains[1].tip[2]));
  }
  assert.ok(most < 0.01, `vạt còn trườn ${most.toFixed(3)} mỗi khung`);
});
