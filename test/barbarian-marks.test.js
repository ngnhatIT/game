import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { giveWay, scarOut } from '../src/classes/barbarian/fx.js';

test('dấu đất quá đông thì vết cũ nhất mờ dần, vết trùng chỗ cũng nhường', () => {
  const at = (t, x, form = 'cross') => ({ t, x, z: 0, form, dur: 8, win: 2 });
  const few = [at(1, 0), at(2, 9)];
  giveWay(few, at(0, 20), 3);
  assert.deepEqual(few.map((o) => o.dur), [8, 8]);
  giveWay(few, at(0, 0.5), 3);
  assert.deepEqual(few.map((o) => o.dur), [3, 8], 'cùng hình ngay cạnh thì nhường');
  const full = [at(2, 0), at(5, 9), at(1, 18)]; // pool xóa kiểu tráo cuối nên vết cũ nhất có thể nằm giữa mảng
  giveWay(full, at(0, 30, 'rake'), 3);
  assert.deepEqual(full.map((o) => o.dur), [8, 7, 8]);
  assert.equal(scarOut(full[1]), 1, 'vừa nhường thì vẫn đậm nguyên, không tối sụp một nhịp');
  full[1].t = 6;
  assert.equal(scarOut(full[1]), 0.5);
});

test('mọi dấu đất mà chiêu gọi đều có hình trong SCARS', () => {
  const read = (f) => readFileSync(new URL(`../src/classes/barbarian/${f}.js`, import.meta.url), 'utf8');
  const fx = read('fx'), shapes = new Set([...fx.slice(fx.indexOf('const SCARS'), fx.indexOf('// Thú máu')).matchAll(/^ {2}(\w+): SCAR\(/gm)].map((m) => m[1]));
  const called = [...`${read('skills')}${fx}`.matchAll(/(?:scar: |scar\([^{]*\{ form: )'(\w+)'/g)].map((m) => m[1]);
  assert.ok(called.length > 8);
  assert.deepEqual(called.filter((form) => !shapes.has(form)), []);
});
