import test from 'node:test';
import assert from 'node:assert/strict';
import { CALM, CROWD, HUSH, PACK, fadeHush, gather, hush, note, settle } from '../src/fx/calm.js';

const run = (bodies, casts) => { for (let i = 0; i < 300; i++) { gather(bodies); note(casts); settle(1 / 60); } return CALM.value; };

test('chiêu dịu theo số quái quanh người lẫn số chiêu chồng nhau, vắng thì đậm lại', () => {
  assert.ok(run(0, 1) > 0.99 && CROWD.value < 0.01);
  assert.ok(run(25, 0) > 0.99 && CROWD.value > 0.99, 'không có chiêu thì vẫn kẻ bóng dáng quái');
  const one = run(25, 1), two = run(25, 2), many = run(0, 11);
  assert.ok(one < 0.9 && two < one && many < two, `${one} ${two} ${many}`);
  assert.ok(run(3, 2) > 0.99, 'lẻ tẻ vài con thì chiêu giữ nguyên độ đậm');
});

test('trúng đòn thì nền dịu nhẹ chừng 0,15 giây; đánh dồn dập không nhấp nháy', () => {
  const play = (every, seconds) => { const out = []; for (let i = 0; i < seconds * 60; i++) { if (every && i % every === 0) for (let k = 0; k < 5; k++) hush(); fadeHush(1 / 60); out.push(HUSH.value); } return out; };
  play(0, 2);
  hush();
  const one = play(0, 1);
  assert.ok(Math.max(...one) > 0.1 && Math.max(...one) < 0.2, `${Math.max(...one)}`);
  const long = one.filter((v) => v > 0.05).length / 60;
  assert.ok(long > 0.08 && long < 0.2, `${long}`);
  play(6, 1);
  assert.ok(Math.max(...play(6, 3)) < 0.01, 'mười đòn mỗi giây');
  play(18, 1);
  assert.ok(Math.max(...play(18, 3)) < 0.03, 'ba đòn mỗi giây');
});

test('quá 15 quái thì quái thường mới nhường sáng, và không bật tắt quanh mốc', () => {
  const at = (n) => { gather(n); for (let i = 0; i < 240; i++) settle(1 / 60); return PACK.value; };
  assert.ok(at(15) < 0.01);
  assert.ok(at(16) > 0.99);
  assert.ok(at(14) > 0.99, 'hạ vài con chưa đổi');
  assert.ok(at(10) < 0.01);
});
