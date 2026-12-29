import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CameraRig } from '../src/fx/cameraRig.js';
import { cullProps, tend } from '../src/world/propModels.js';

test('cú máy mở vùng: ngắm vật mốc, về đúng chỗ nhân vật trong dưới 3 giây', () => {
  for (const far of [6, 25, 90]) {
    const rig = new CameraRig(16 / 9), focus = new THREE.Vector3();
    let signs = 0;
    rig.visit(far, 0, () => signs++);
    let t = 0, last = Infinity;
    for (; rig.tour && t < 5; t += 0.05) {
      focus.set(0, 0, 0);
      if (!rig.scout(0.05, focus)) break;
      if (!t) assert.ok(Math.abs(focus.x - far) < 0.2, `mở đầu ở vật mốc, cách ${far}`);
      assert.ok(focus.x <= last + 1e-6 && focus.x >= 0, 'chỉ đi về phía nhân vật');
      last = focus.x;
    }
    assert.ok(t > 2 && t < 3 && last < 0.5, `dài ${t.toFixed(2)} giây, dừng cách ${last.toFixed(2)}`);
    rig.leave();
    assert.equal(signs, 1, 'biển tên hiện đúng một lần');
  }
});

test('đạo cụ ngoài khung không vẽ, quay lại thì hiện đủ đúng chỗ đúng màu', () => {
  const n = 200, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), n), m = new THREE.Matrix4(), c = new THREE.Color(), key = {};
  for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, m.makeTranslation(i * 2 - 200, 0, 0)); mesh.setColorAt(i, c.setRGB(i / n, 0, 0)); }
  tend(mesh, key);
  const rig = new CameraRig(16 / 9);
  rig.update(0.016, 0, 0);
  cullProps(key, rig.camera);
  assert.ok(mesh.count > 5 && mesh.count < 40, `còn ${mesh.count}`);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m); mesh.getColorAt(i, c);
    assert.ok(Math.abs((m.elements[12] + 200) / 2 / n - c.r) < 1e-4, 'màu đi cùng vị trí');
  }
  rig.update(0.016, 900, 0);
  cullProps(key, rig.camera);
  assert.equal(mesh.visible, false);
  rig.update(0.016, 0, 0);
  cullProps(key, rig.camera);
  assert.ok(mesh.visible && mesh.count > 5);
});
