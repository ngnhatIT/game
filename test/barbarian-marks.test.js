import test from 'node:test';
import assert from 'node:assert/strict';
import { giveWay } from '../src/classes/barbarian/fx.js';

test('dấu đất quá đông thì vết cũ nhất mờ dần, vết trùng chỗ cũng nhường', () => {
  const at = (t, x, form = 'cross') => ({ t, x, z: 0, form, dur: 8 });
  const few = [at(1, 0), at(2, 9)];
  giveWay(few, at(0, 20), 3);
  assert.deepEqual(few.map((o) => o.dur), [8, 8]);
  giveWay(few, at(0, 0.5), 3);
  assert.deepEqual(few.map((o) => o.dur), [1.7, 8], 'cùng hình ngay cạnh thì nhường, còn đủ giờ để mờ');
  const full = [at(2, 0), at(5, 9), at(1, 18)]; // pool xóa kiểu tráo cuối nên vết cũ nhất có thể nằm giữa mảng
  giveWay(full, at(0, 30, 'rake'), 3);
  assert.deepEqual(full.map((o) => o.dur), [8, 5.7, 8]);
});
