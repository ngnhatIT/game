import test from 'node:test';
import assert from 'node:assert/strict';
import { SUMMON_SKILLS } from '../src/combat/skills/summon.js';
import { C, DT, near, openMap, world } from './world.js';

const skill = (id) => SUMMON_SKILLS.find((s) => s.id === id);
// Trận có sẵn xác tại các chỗ lệch tâm; `have`/`cap` là số lính đang có và giới hạn.
function grave(learn, corpses = [], { have = 0, cap = 4 } = {}) {
  const g = world(null, [], learn);
  for (const [dx, dz] of corpses) g.corpses.add(C + dx, C + dz);
  g.dismissed = [];
  Object.assign(g.minions, { count: () => have, cap: () => cap, dismiss: (type) => g.dismissed.push([type, g.minions.calls.length]) });
  return g;
}
const release = (g) => { while (!g.player.act.fired) g.run(DT); };
const refused = (g, id, pattern) => {
  const left = g.corpses.list.length;
  assert.match(g.cast(id) ?? '', pattern);
  assert.equal(g.player.act, null, `${id} đã lấy đà`);
  assert.equal(g.corpses.list.length, left);
  g.run(2);
  assert.equal(g.minions.calls.length, 0);
};

test('giá, hồi chiêu đúng bảng; mô tả đọc số từ nums', () => {
  const table = { warriors: [12, 1], amplify: [16, 4], mages: [16, 1], decrepify: [16, 6], swap: [20, 9], golem: [40, 20], army: [55, 40], gate: [55, 50] };
  assert.deepEqual(Object.fromEntries(SUMMON_SKILLS.map((s) => [s.id, [s.cost, s.cooldown]])), table);
  const text = (id, r) => skill(id).desc(skill(id).nums(r));
  for (const [id, r, ...found] of [
    ['warriors', 1, '35%', '45%', 'Tối đa 4'], ['warriors', 3, 'Tối đa 5'], ['warriors', 5, '56%', '72%', 'Tối đa 6'],
    ['mages', 1, '45%', '30%', 'Tối đa 2'], ['mages', 3, 'Tối đa 2'], ['mages', 4, 'Tối đa 3'],
    ['golem', 1, '90%', '200%'], ['golem', 3, '117%', '260%'], ['army', 1, '8 ', '12 giây', '35%'],
    ['amplify', 1, '25%', '10 giây'], ['amplify', 5, '41%'], ['decrepify', 1, '25%', '8 giây'], ['decrepify', 2, '29%'],
  ]) for (const s of found) assert.ok(text(id, r).includes(s), `${id} bậc ${r} thiếu "${s}": ${text(id, r)}`);
});

test('không tung được thì báo lý do trước khi lấy đà, xác còn nguyên', () => {
  for (const id of ['warriors', 'mages', 'golem']) refused(grave({ [id]: 1, [`${id}_sac`]: 1 }, [[1, 0]], { have: 0, cap: 0 }), id, /^Đã hiến tế/);
  for (const id of ['warriors', 'mages']) {
    refused(grave({ [id]: 1 }), id, /xác/);
    refused(grave({ [id]: 1 }, [[5.2, 0]]), id, /xác/);
    refused(grave({ [id]: 1 }, [[1, 0]], { have: 4 }), id, /^Đã đủ/);
  }
  // Xác sẽ tan trước nhịp tung thì coi như không có.
  const g = grave({ warriors: 1 }, [[1, 0]]);
  g.run(11.9);
  refused(g, 'warriors', /xác/);
});

test('Lính Xương và Pháp Sư: xác lấy ở nhịp tung, gần con trỏ nhất trước, đúng số lính còn thiếu', () => {
  for (const [id, type, have, want] of [['warriors', 'skeleton', 0, [1, 2]], ['warriors', 'skeleton', 3, [1]], ['mages', 'skelmage', 0, [1]]]) {
    const g = grave({ [id]: 1 }, [[4, 0], [2, 0], [1, 0]], { have });
    assert.ok(!g.cast(id));
    assert.equal(g.corpses.list.length, 3, 'mất xác trước nhịp tung');
    release(g);
    assert.equal(g.corpses.list.length, 3 - want.length);
    g.run(1);
    assert.deepEqual(g.minions.calls.map(([t, x, z]) => [t, x - C, z - C]), want.map((dx) => [type, dx, 0]));
  }
  const g = grave({ warriors: 1 }, [[20, 0]]);
  assert.ok(!g.cast('warriors', { x: C + 18, z: C }), 'vòng 5 m tính từ con trỏ, không từ người');
});

test('Golem: không cần xác, con cũ tan đúng nhịp tung rồi con mới mới trồi lên', () => {
  const g = grave({ golem: 1 }, [], { have: 1, cap: 1 });
  assert.ok(!g.cast('golem', { x: C + 3, z: C }));
  assert.deepEqual(g.dismissed, []);
  g.run(2);
  assert.deepEqual(g.dismissed, [['golem', 0]]);
  assert.equal(g.minions.calls.length, 1);
  assert.equal(g.minions.calls[0][0], 'golem');
});

test('Đạo Quân: 8 lính quanh con trỏ, 12 giây; army_long 18 giây; army_blast nổ 150% theo bậc', () => {
  for (const [learn, life, blast] of [[{ army: 1 }, 12, 0], [{ army: 1, army_long: 1, warriors_sac: 1 }, 18, 0], [{ army: 3, army_blast: 1 }, 12, 1.95]]) {
    const g = grave(learn, [], { have: 4 });
    assert.ok(!g.cast('army', { x: C + 5, z: C }));
    g.run(2);
    const { calls } = g.minions;
    assert.equal(calls.length, 8);
    assert.equal(new Set(calls.map(([, x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`)).size, 8);
    for (const [type, x, z, o] of calls) {
      assert.equal(type, 'skeleton');
      assert.ok(Math.hypot(x - C - 5, z - C) < 5);
      near(o.life, life);
      near(o.blast, blast, 1e-6);
    }
  }
});

test('lính gọi sát tường vẫn đứng trong ô trống', () => {
  for (const id of ['golem', 'army']) {
    const g = grave({ [id]: 1 });
    // Mỗi ô 2 m: chừa một dải trống quanh người chơi.
    g.dungeon.cells.fill(0);
    const cell = Math.floor(C / 2);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) g.dungeon.cells[(cell + j) * 72 + cell + i] = 1;
    g.cast(id, { x: C + 9, z: C });
    g.run(2);
    assert.ok(g.minions.calls.length);
    for (const [, x, z] of g.minions.calls) assert.ok(Math.abs(x - C) <= 4 && Math.abs(z - C) <= 4, `${id} ở ${x - C},${z - C}`);
  }
});

test('Khuếch Đại: 25% và +4% mỗi bậc, 10 giây trong 5 m, yểm một lần', () => {
  for (const [rank, amp] of [[1, 1.25], [3, 1.33], [5, 1.41]]) {
    const g = world(null, [[5.3, 0], [5.6, 0]], { amplify: rank }), [inside, late] = g.list;
    assert.ok(!g.cast('amplify'));
    assert.equal(g.combat.frailty(inside), 1, 'dính trước nhịp tung');
    release(g);
    near(g.combat.frailty(inside), amp, 1e-6);
    late.x = C + 1;
    g.run(9.9);
    assert.ok(g.combat.marked(inside, 'amplify'));
    assert.equal(g.combat.frailty(late), 1);
    g.run(0.2);
    assert.ok(!g.combat.marked(inside, 'amplify'));
    assert.equal(g.hits.length, 0);
  }
});

test('amplify_wide rộng 7 m; curse_deep thêm 1 giây và 0,4 m mỗi bậc cho cả hai lời nguyền', () => {
  for (const [id, learn, radius, time] of [
    ['amplify', { amplify_wide: 1 }, 7, 10], ['amplify', { amplify_wide: 1, curse_deep: 3 }, 8.2, 13],
    ['amplify', { curse_deep: 1 }, 5.4, 11], ['decrepify', { curse_deep: 2 }, 5.8, 10],
  ]) {
    const g = world(null, [[radius + 0.4, 0], [radius + 0.5, 0]], { [id]: 1, ...learn });
    g.cast(id);
    release(g);
    const until = ({ marks, weakUntil }) => (id === 'amplify' ? marks?.amplify.until : weakUntil);
    near(until(g.list[0]) - g.time, time);
    assert.equal(until(g.list[1]), undefined);
  }
});

test('Suy Kiệt: chậm và yếu 25% trong 8 giây; decrepify_stop choáng 0,8 giây, quái nặng chỉ chậm', () => {
  for (const stop of [0, 1]) {
    const g = world(null, [[2, 0], [-2, 0, { heavy: true }], [0, 2, { slowUntil: 60 }], [0, -2, { invulnerable: true }]], { decrepify: 2, ...(stop && { decrepify_stop: 1 }) });
    const [m, boss, slowed, immune] = g.list;
    g.cast('decrepify');
    release(g);
    for (const e of [m, boss]) {
      near(e.weak, 0.29, 1e-6);
      near(e.weakUntil - g.time, 8);
      near(e.slowUntil - g.time, 8);
    }
    assert.equal(slowed.slowUntil, 60, 'không được rút ngắn đòn chậm đang có');
    assert.equal(immune.weakUntil, undefined);
    assert.equal(boss.stunUntil, undefined);
    if (stop) near(m.stunUntil - g.time, 0.8);
    else assert.equal(m.stunUntil, undefined);
  }
});

test('ngắt trước nhịp tung thì không mất xác, không gọi, không yểm; chết hoặc đổi vùng thì nhịp sau dừng', () => {
  for (const { id } of SUMMON_SKILLS) {
    const g = grave({ [id]: 1 }, [[1, 0], [2, 0]]);
    g.cast(id);
    g.player.act = null;
    g.run(2);
    assert.equal(g.corpses.list.length, 2, id);
    assert.equal(g.minions.calls.length, 0, id);
  }
  for (const stop of [(g) => { g.player.alive = false; }, (g) => { g.dungeon = openMap(); }]) {
    const g = grave({ army: 1 });
    g.cast('army');
    release(g);
    stop(g);
    const { length } = g.minions.calls;
    assert.ok(length < 8);
    g.run(2);
    assert.equal(g.minions.calls.length, length);
  }
});
