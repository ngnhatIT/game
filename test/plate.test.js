import test from 'node:test';
import assert from 'node:assert/strict';
import { plateName } from '../src/ui/overlay.js';

test('tên tinh anh: đang đánh chỉ còn tên, trỏ chuột hoặc lúc yên thì đủ từ khóa', () => {
  const m = { name: 'Dì Út Elsa Bụng Đầy Lửa, Xiềng Hồn, Dịch Chuyển' };
  assert.equal(plateName(m, false, true), 'Dì Út Elsa Bụng Đầy Lửa');
  assert.equal(plateName(m, true, true), m.name);
  assert.equal(plateName(m, false, false), m.name);
});
