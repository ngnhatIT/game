import test from 'node:test';
import assert from 'node:assert/strict';
import { CALM, CROWD, gather, note, settle } from '../src/fx/calm.js';

const run = (bodies, casts) => { for (let i = 0; i < 300; i++) { gather(bodies); note(casts); settle(1 / 60); } return CALM.value; };

test('chiêu dịu theo số quái quanh người lẫn số chiêu chồng nhau, vắng thì đậm lại', () => {
  assert.ok(run(0, 1) > 0.99 && CROWD.value < 0.01);
  assert.ok(run(25, 0) > 0.99 && CROWD.value > 0.99, 'không có chiêu thì vẫn kẻ bóng dáng quái');
  const one = run(25, 1), two = run(25, 2), many = run(0, 11);
  assert.ok(one < 0.9 && two < one && many < two, `${one} ${two} ${many}`);
  assert.ok(run(3, 2) > 0.99, 'lẻ tẻ vài con thì chiêu giữ nguyên độ đậm');
});
