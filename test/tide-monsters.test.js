import test from 'node:test';
import assert from 'node:assert/strict';
import { HOOK, SONG } from '../src/entities/monsters.js';
import { TYPES } from '../src/entities/types.js';
import { field } from './field.js';
import { C } from './world.js';

const put = (g, type, z, opts) => Object.assign(g.monsters.spawn(type, C, C + z, null, 1, { yaw: Math.PI, affixes: [], ...opts }), { target: g.player });
const lost = (g) => 1e6 - g.player.hp;
const far = (g, m) => Math.hypot(g.player.x - m.x, g.player.z - m.z);

test('Kẻ Chết Đuối: đứng yên ở tầm ném thì bị móc, lôi về sát người nó', () => {
  const g = field(), m = put(g, 'drowned', 6);
  let near = Infinity;
  g.run(HOOK.windup + HOOK.drag + 1.2, () => { near = Math.min(near, far(g, m)); });
  assert.ok(lost(g) > 0, 'neo không trúng người đứng yên');
  assert.ok(near < HOOK.stop + 0.3, `còn cách ${near}`);
});

test('Kẻ Chết Đuối: bước ngang khỏi vạch thì neo trượt, nó đứng hở sườn', () => {
  const g = field(), m = put(g, 'drowned', 6);
  let open = false;
  g.run(HOOK.windup + 1.2, () => { if (m.act) g.player.x = C + 4; open ||= m.openUntil > g.time; }); // nó nghĩ một nhịp ngẫu nhiên rồi mới ném
  assert.equal(lost(g), 0);
  assert.ok(open, 'ném trượt mà không hở');
});

test('Kẻ Chết Đuối: đang bị lôi mà lướt là đứt xích, nó chết cũng tuột', () => {
  for (const cut of [(g) => { g.player.dash.time = 1; }, (g, m) => { m.die(g.player); }]) {
    const g = field(), m = put(g, 'drowned', 6);
    let done = false;
    g.run(HOOK.windup + 1, () => { if (!done && lost(g) > 0) { done = true; cut(g, m); g.at = far(g, m); } });
    assert.ok(done && Math.abs(Math.hypot(g.player.x - m.x, g.player.z - m.z) - g.at) < 0.6, `bị lôi tiếp tới ${far(g, m)}`);
  }
});

test('Xác Muối: đòn nhẹ ăn đúng số, đòn nặng vỡ thêm', () => {
  const g = field(), m = put(g, 'salter', 2), light = Math.floor(m.maxHp * 0.1), hard = Math.ceil(m.maxHp * 0.3);
  assert.equal(m.crack(light), light);
  assert.ok(m.crack(hard) > hard * 1.4);
});

test('Xác Muối: chết để lại vũng, đứng trong thì chậm, bước ra là hết, rồi vũng tan', () => {
  const g = field(), m = put(g, 'salter', 1), p = g.player, hp = p.hp;
  m.die(p);
  g.run(0.5);
  assert.ok(p.chillUntil > g.time, 'đứng giữa vũng mà không chậm');
  const spent = hp - p.hp;
  p.x = C + 6;
  g.run(0.6);
  assert.ok(p.chillUntil < g.time, 'ra khỏi vũng rồi vẫn chậm');
  g.run(5);
  p.x = C;
  g.run(0.3);
  assert.ok(p.chillUntil < g.time && spent === 0, 'vũng không tan, hoặc làm đau');
});

// Bước vào trong lúc vành ngoài vừa tắt: đúng cách né mà chiêu muốn dạy.
const listen = (g, m, move) => {
  let at = null;
  g.run(SONG.count * SONG.step + 2.6, () => { if (m.act?.state === 'cast') at ??= g.time; if (at) move?.(g.time - at); });
  assert.ok(at, 'không hát');
};
test('San Hô Hát: đứng yên thì trúng đúng một lần mỗi bài', () => {
  const g = field(), m = put(g, 'siren', 5);
  listen(g, m);
  assert.ok(lost(g) > 0 && lost(g) <= Math.ceil(m.damage * 1.1), `mất ${lost(g)} cho một bài ${m.damage}`);
});

test('San Hô Hát: đợi vành trong tắt rồi bước qua thì không mất máu', () => {
  const g = field(), m = put(g, 'siren', 6.5), p = g.player, { windup } = TYPES.siren;
  let own = null; // vành trong cùng mà người đang chạm
  listen(g, m, (t) => {
    const d = far(g, m), fired = Math.floor((t - windup) / SONG.step - 0.05);
    own ??= Math.floor((d - 0.3 - SONG.from) / SONG.band);
    if (fired >= own - 1 && d > SONG.from + own * SONG.band - 0.35) p.z += 0.12; // chạy quãng 7 ô mỗi giây
  });
  assert.equal(lost(g), 0);
});

test('San Hô Hát: hai con cạnh nhau thay phiên, không chồng bài', () => {
  const g = field(), a = put(g, 'siren', 6), b = put(g, 'siren', 6);
  b.x += 3;
  let both = 0;
  g.run(12, () => { g.player.hp = 1e6; if (a.act?.state === 'cast' && b.act?.state === 'cast' && a.act.time < 1 && b.act.time < 1) both++; });
  assert.equal(both, 0);
});
