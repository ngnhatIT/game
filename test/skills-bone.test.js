import test from 'node:test';
import assert from 'node:assert/strict';
import { BONE_SKILLS } from '../src/combat/skills/bone.js';
import { NODES } from '../src/rpg/tree.js';
import { C, DT, mults, near, openMap, sum, world } from './world.js';

const ALL = Object.fromEntries(Object.values(NODES).filter((n) => n.branch === 'bone' && n.kind !== 'key').map((n) => [n.id, 1]));
assert.ok(ALL.bonestorm_guard && ALL.spear_echo && ALL.prison_crush);
const NEW = ['spear', 'prison', 'spirit', 'bonestorm', 'dragon'];
const crowd = (n) => Array.from({ length: n }, (_, i) => [Math.sin(i) * 2, Math.cos(i) * 2]);
const same = (got, want) => {
  assert.equal(got.length, want.length, `${got} khác ${want}`);
  got.forEach((v, i) => near(v, want[i], 1e-9));
};
// Người chơi quay mặt về +z nên quái trước mặt nằm ở [0, d].
const play = (id, spots, learn = {}, { powers = null, aim, time = 3 } = {}) => {
  const g = world(powers, spots, { [id]: 1, ...learn });
  assert.ok(!g.cast(id, aim));
  assert.ok(g.player.act, 'phải mở bằng windUp');
  assert.equal(g.hits.length, 0, 'chạm trước nhịp tung');
  g.run(time);
  return g;
};

test('giá, hồi chiêu và mô tả khớp bảng số', () => {
  const table = { cleave: [18, 0.8, 1.9], spear: [14, 0.6, 2], nova: [32, 6, 2.4], prison: [24, 10, 1.2], throne: [35, 16, 0.7], spirit: [40, 9, 6], bonestorm: [50, 28, 1], dragon: [60, 45, 9] };
  assert.deepEqual(BONE_SKILLS.map((s) => s.id), Object.keys(table));
  for (const s of BONE_SKILLS) {
    const [cost, cooldown, mult] = table[s.id];
    assert.deepEqual([s.cost, s.cooldown], [cost, cooldown], s.id);
    for (const [rank, k] of [[1, 1], [3, 1.3]]) assert.ok(s.desc(s.nums(rank)).includes(`${Math.round(mult * k * 100)}%`), `${s.id} bậc ${rank}`);
  }
});

test('bậc và Hài Cốt Cộng Hưởng nhân vào sát thương mọi chiêu mới', () => {
  for (const [id, mult] of [['spear', 2], ['prison', 1.2], ['spirit', 6], ['bonestorm', 1]]) {
    const g = play(id, [[0, 1.5]], { [id]: 3, bone_key: 1 });
    near(mults(g, g.list[0])[0], mult * 1.3 * 1.3, 1e-9);
  }
});

test('mọi chiêu mới: chết, đổi vùng thì nhịp sau dừng và hết giảm sát thương', () => {
  for (const id of NEW) {
    for (const stop of [(g) => { g.player.alive = false; g.player.act = null; }, (g) => { g.dungeon = openMap(); }]) {
      const g = world(null, [[0, 1], [0, 3], [1, 2]], ALL);
      g.cast(id);
      while (!g.player.act.fired) g.run(DT);
      if (id === 'bonestorm') g.run(1.2);
      const { length } = g.hits;
      stop(g);
      g.corpses.add(C, C);
      g.run(1);
      assert.ok(g.time >= (g.player.guardUntil ?? 0));
      g.run(3); // quá mốc ngục sụp
      assert.equal(g.hits.length, length, `${id} vẫn đánh`);
      assert.equal(g.corpses.list.length, 1);
    }
  }
});

test('mọi chiêu mới: bị ngắt trước nhịp tung thì không gây gì', () => {
  for (const id of NEW) {
    const g = world(null, [[0, 2]], ALL);
    assert.ok(!g.cast(id));
    g.player.act = null;
    g.run(3);
    assert.equal(g.hits.length, 0, id);
    assert.ok(!g.player.guardUntil && !g.list[0].stunUntil);
  }
});

test('cleave_wide: tầm quét 4,2 thành 5,04 mét, vòng hai cũng rộng theo', () => {
  const spots = [[0, 5.3], [0, 7.7]];
  assert.equal(play('cleave', spots).hits.length, 0);
  const g = play('cleave', spots, { cleave_wide: 1 }, { powers: ['cleave_double'] });
  same(mults(g, g.list[0]), [1.9, 1.3]);
  same(mults(g, g.list[1]), [1.3]);
});

test('cleave_reap: 2 năng lượng mỗi quái, tối đa 12, vòng hai không tính lại', () => {
  for (const [n, gain] of [[3, 6], [9, 12]]) {
    const g = world(['cleave_double'], crowd(n), { cleave_reap: 1 });
    g.player.energy = 10;
    g.cast('cleave');
    g.run(2);
    assert.equal(g.player.energy, 10 + gain);
  }
  const full = world(null, crowd(3), { cleave_reap: 1 });
  full.cast('cleave');
  full.run(1);
  assert.equal(full.player.energy, 100);
});

test('spear: xuyên mọi quái trên đường 13 mét rộng 3,8 mét, mỗi con một lần', () => {
  const g = play('spear', [[0, 2], [2.2, 7], [0, 13], [2.5, 7], [0, 14], [0, -2]]);
  assert.deepEqual(g.list.map((m) => mults(g, m)), [[2], [2], [2], [], [], []]);
});

test('spear: dừng ở tường', () => {
  const g = world(null, [[0, 3], [0, 10]], {});
  const row = Math.floor((C + 6) / 2);
  g.dungeon.cells.fill(0, row * 72, (row + 1) * 72);
  g.cast('spear');
  g.run(2);
  assert.deepEqual(g.list.map((m) => mults(g, m).length), [1, 0]);
});

test('spear_split: vỡ 3 mảnh ở quái đầu tiên, mỗi mảnh 40%, không vỡ tiếp', () => {
  // Con thứ hai nằm trên đường thương lẫn mảnh giữa; hai con bên chỉ trúng mảnh.
  const g = play('spear', [[0, 7], [0, 3], [2.4, 6.9], [-2.4, 6.9], [6, 3]], { spear_split: 1 }, { time: 6 });
  const [behind, first, left, right, far] = g.list;
  same(mults(g, first), [2]);
  same(mults(g, behind), [2, 0.8]);
  same(mults(g, left), [0.8]);
  same(mults(g, right), [0.8]);
  assert.equal(mults(g, far).length, 0);
  assert.equal(play('spear', [[3, 0]], { spear_split: 1 }).hits.length, 0, 'không trúng ai thì không vỡ');
});

test('spear_echo: bay ngược về một lần, 60%', () => {
  const g = play('spear', [[0, 3], [0, 11]], { spear_echo: 1 }, { time: 6 });
  for (const m of g.list) same(mults(g, m), [2, 1.2]);
});

test('nova_brand: quái trúng chịu thêm 15% trong 3 giây, không tự khuếch đại đòn đầu', () => {
  const g = play('nova', [[0, 1], [0, 12]], { nova_brand: 1 }, { time: 1 });
  near(g.combat.frailty(g.list[0]), 1.15, 1e-9);
  assert.equal(g.combat.frailty(g.list[1]), 1);
  assert.equal(1e6 - g.list[0].hp, 24);
  g.run(2.6);
  assert.equal(g.combat.frailty(g.list[0]), 1);
});

test('nova_tempo: 0,5 giây mỗi quái, tối đa 3, nổ hai lần vẫn tính mỗi quái một lần', () => {
  for (const [n, cd] of [[2, 5], [9, 3]]) {
    const g = world(['nova_twice'], crowd(n), { nova_tempo: 1 });
    g.player.book = { nova: { cd: 6 } };
    g.cast('nova');
    g.run(3);
    assert.equal(g.hits.length, n * 2);
    assert.equal(g.player.book.nova.cd, cd);
  }
  const low = world(null, crowd(9), { nova_tempo: 1 });
  low.player.book = { nova: { cd: 1 } };
  low.cast('nova');
  low.run(2);
  assert.equal(low.player.book.nova.cd, 0);
});

test('prison: vòng 3,2 mét trong tầm 11, 120%, giữ 2,5 giây; tinh anh chỉ bị chậm', () => {
  const g = play('prison', [[0, 11], [2, 11, { heavy: true }], [0, 15]], {}, { aim: { x: C, z: C + 30 }, time: 1 });
  const [m, elite, out] = g.list;
  same(mults(g, m), [1.2]);
  same(mults(g, elite), [1.2]);
  assert.equal(mults(g, out).length, 0);
  near(m.stunUntil - g.hits[0].at, 2.5, 1e-9);
  assert.ok(!elite.stunUntil);
  near(elite.slowUntil - g.hits[0].at, 2.5, 1e-9);
});

test('prison: đứt đòn chí mạng không rút ngắn thời gian giữ', () => {
  const g = world(null, [[0, 2]], {}), [m] = g.list;
  m.onHit = () => { m.stunUntil = g.time + 0.4; };
  g.cast('prison', { x: C, z: C + 2 });
  g.run(1);
  near(m.stunUntil - g.hits[0].at, 2.5, 1e-9);
});

test('prison_crush: sụp sau 2,5 giây thêm 180%; prison_frail: chịu thêm 20%', () => {
  const aim = { x: C, z: C + 4 };
  const g = play('prison', [[0, 4]], { prison_crush: 1 }, { aim, time: 8 });
  same(mults(g, g.list[0]), [1.2, 1.8]);
  near(g.hits[1].at - g.hits[0].at, 2.5, 0.03);
  const f = play('prison', [[0, 4], [0, 9]], { prison_frail: 1 }, { aim, time: 1 });
  assert.deepEqual(f.list.map((m) => f.combat.frailty(m)), [1.2, 1]);
  f.run(3);
  assert.equal(f.combat.frailty(f.list[0]), 1);
});

test('spirit: đuổi con gần con trỏ nhất, nổ 600% trong 3 mét; không có mục tiêu thì báo', () => {
  const aim = { x: C, z: C + 8 };
  const g = play('spirit', [[0, 2], [0, 8], [2, 8]], {}, { aim });
  assert.deepEqual(g.list.map((m) => mults(g, m)), [[], [6], [6]]);
  for (const spots of [[], [[0, 30]], [[0, 3, { invulnerable: true }]]]) {
    const e = world(null, spots, {});
    assert.equal(typeof e.cast('spirit'), 'string');
    assert.equal(e.player.act, null);
  }
});

test('spirit: bám theo mục tiêu đang chạy, con trỏ đổi chỗ sau khi bấm không đổi mục tiêu', () => {
  const g = world(null, [[0, 6], [8, 0]], {}), aim = { x: C, z: C + 6 }, [m, other] = g.list;
  g.cast('spirit', aim);
  aim.x = C + 8; aim.z = C;
  while (!g.player.act.fired) g.run(DT);
  m.z += 4;
  g.run(2);
  same(mults(g, m), [6]);
  assert.equal(mults(g, other).length, 0);
});

test('spirit: mục tiêu chết giữa đường thì vẫn nổ tại chỗ', () => {
  const g = world(null, [[0, 6], [1, 6]], {}), [m, by] = g.list;
  g.cast('spirit', { x: C, z: C + 6 });
  while (!g.player.act.fired) g.run(DT);
  m.alive = false;
  g.run(2);
  same(mults(g, by), [6]);
});

test('spirit_twin: hai hồn 60%, chia hai mục tiêu hoặc dồn vào một; spirit_feed: 5 mỗi quái, tối đa 30', () => {
  const aim = { x: C, z: C + 8 };
  const one = play('spirit', [[0, 8]], { spirit_twin: 1 }, { aim });
  same(mults(one, one.list[0]), [3.6, 3.6]);
  const two = play('spirit', [[0, 8], [5, 8]], { spirit_twin: 1 }, { aim });
  for (const m of two.list) same(mults(two, m), [3.6]);
  for (const [n, gain] of [[2, 10], [9, 30]]) {
    const g = world(null, crowd(n).map(([x, z]) => [x / 2, z / 2]), { spirit_feed: 1 });
    g.player.energy = 10;
    g.cast('spirit');
    g.run(2);
    assert.equal(g.player.energy, 10 + gain);
  }
});

test('bonestorm: 16 nhịp 100% trong 8 giây, 5 mét, đi theo người', () => {
  const g = world(null, [[0, 4], [0, 9]], {});
  g.cast('bonestorm');
  while (!g.player.act.fired) g.run(DT);
  const start = g.time;
  g.run(4.1);
  assert.deepEqual(g.list.map((m) => mults(g, m).length), [8, 0]);
  g.player.place(C, C + 9);
  g.run(20);
  assert.deepEqual(g.list.map((m) => mults(g, m).length), [16, 8]);
  near(sum(mults(g, g.list[1])), 8, 1e-9);
  near(g.hits.at(-1).at - start, 8, 0.05);
  assert.ok(!g.player.guardUntil, 'chưa học Tường Xương thì không đỡ đòn');
});

test('bonestorm_guard: đỡ suốt cơn lốc rồi thôi', () => {
  const g = world(null, [], { bonestorm_guard: 1 });
  g.cast('bonestorm');
  while (!g.player.act.fired) g.run(DT);
  for (const end = g.time + 7.9; g.time < end;) { g.run(DT); assert.ok(g.time < g.player.guardUntil, `hở ở ${g.time}`); }
  g.run(0.3);
  assert.ok(g.time >= g.player.guardUntil);
});

test('bonestorm_feed: mỗi xác thêm 1 giây, tối đa 5, xác xa để yên', () => {
  for (const [n, ticks, left] of [[2, 20, 1], [8, 26, 4]]) {
    const g = world(null, [[0, 2]], { bonestorm_feed: 1 });
    for (let i = 0; i < n; i++) g.corpses.add(C + 1, C + i * 0.1);
    g.cast('bonestorm');
    g.run(3);
    g.corpses.add(C, C + 20);
    assert.equal(g.corpses.list.length, left);
    g.run(15);
    assert.equal(g.hits.length, ticks);
  }
  const plain = world(null, [[0, 2]], {});
  plain.corpses.add(C, C);
  plain.cast('bonestorm');
  plain.run(2);
  assert.equal(plain.corpses.list.length, 1);
});
