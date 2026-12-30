// Vết sét cháy: nằm lại rồi tự hết, và dồn dập tới mấy cũng không quá số ô.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SorceressFx } from '../src/classes/sorceress/fx.js';

test('Vết sét có hạn số lượng, cái sắp tắt nhường chỗ, hết giờ thì dọn', () => {
  const kinds = [], scene = new THREE.Scene();
  const fx = new SorceressFx({ effects: { kinds, uTime: { value: 0 } }, particles: { emit() {} } }, scene), pool = fx.poolScar;
  fx.scar(0, 0, 1, 2);
  for (let i = 0; i < 40; i++) fx.scar(i, 0, 1, 7);
  const n = pool.active.length;
  assert.ok(n > 8 && n <= 16, n);
  assert.ok(pool.active.every((o) => o.dur === 7), 'vết ngắn hạn phải đi trước');
  for (const o of [...pool.active]) { o.t = 3; assert.ok(!pool.step(o, 0)); o.t = 7; assert.ok(pool.step(o, 0)); }
});
