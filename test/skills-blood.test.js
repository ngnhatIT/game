import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOOD_SKILLS } from '../src/combat/skills/blood.js';
import { toCell } from '../src/world/dungeon.js';
import { C, DT, mults, near, openMap, sum, world } from './world.js';

const skill = (id) => BLOOD_SKILLS.find((s) => s.id === id);
const release = (g) => { while (!g.player.act.fired) g.run(DT); };
// Trận có sẵn xác ở các độ lệch cho trước so với tâm.
function graves(learn, spots, bodies) {
  const g = world(null, spots, learn);
  for (const [x, z] of bodies) g.corpses.add(C + x, C + z);
  return g;
}

test('giá và hồi chiêu theo spec; mô tả nêu số, đổi theo bậc', () => {
  const SPEC = { drain: [26, 8, 2.75], burst: [14, 0.4, 2], tendrils: [18, 9, 0.8], mist: [0, 16, 0.4], sickle: [24, 7, 1.3], wave: [50, 24, 6.5], meteor: [55, 24, 8], demon: [50, 60, 3] };
  assert.deepEqual(BLOOD_SKILLS.map((s) => s.id), Object.keys(SPEC));
  for (const [id, [cost, cooldown, hit]] of Object.entries(SPEC)) {
    const s = skill(id);
    assert.deepEqual([s.cost, s.cooldown], [cost, cooldown], id);
    for (const [rank, k] of [[1, 1], [3, 1.3], [5, 1.6]]) assert.ok(s.desc(s.nums(rank)).includes(`${Math.round(hit * k * 100)}%`), `${id} bậc ${rank}`);
  }
});

test('chiêu dùng xác: không có xác trong tầm thì trả lý do, chưa lấy đà', () => {
  for (const id of ['burst', 'tendrils']) {
    for (const bodies of [[], [[9, 0]]]) {
      const g = graves({}, [[1, 0]], bodies);
      assert.equal(typeof g.cast(id), 'string', id);
      assert.equal(g.player.act, null);
      assert.equal(g.corpses.list.length, bodies.length);
    }
  }
});

test('chiêu dùng xác: lướt ngắt chiêu thì còn xác, xác biến mất trước nhịp tung thì êm', () => {
  for (const id of ['burst', 'tendrils']) {
    const g = graves({}, [[1, 0]], [[0, 0]]);
    assert.ok(!g.cast(id));
    assert.equal(g.corpses.list.length, 1, 'xác chỉ mất ở nhịp tung');
    g.player.act = null;
    g.run(2);
    assert.deepEqual([g.corpses.list.length, g.hits.length], [1, 0]);
    g.cast(id);
    g.corpses.clear();
    g.run(2);
    assert.equal(g.hits.length, 0);
  }
});

test('mọi chiêu mới dừng khi chết hoặc đổi vùng', () => {
  const learn = { burst_chain: 1, burst_rot: 1, tendrils_feast: 1, mist_corpse: 1, wave_twice: 1, wave_corpse: 1 };
  for (const id of ['burst', 'tendrils', 'mist', 'wave']) {
    for (const stop of [(g) => { g.player.alive = false; g.player.act = null; }, (g) => { g.dungeon = openMap(); g.corpses.clear(); }]) {
      const g = graves(learn, [[1, 0], [0, 6], [0, 12]], [[0, 0], [0, 1], [1, 1]]);
      assert.ok(!g.cast(id, { x: C, z: C + 3 }));
      release(g);
      stop(g);
      const { length } = g.hits, bodies = g.corpses.list.length, at = g.list.map((m) => m.z);
      g.run(5);
      assert.equal(g.hits.length, length, `${id} vẫn đánh`);
      assert.ok(g.corpses.list.length <= bodies, `${id} vẫn rải xác`);
      assert.deepEqual(g.list.map((m) => m.z), at, `${id} vẫn kéo`);
    }
  }
});

test('burst: 2 xác trong 4 m, mỗi xác 200% trong 3,5 m, nhân theo bậc', () => {
  const g = graves({ burst: 3 }, [[1, 0], [7.5, 0]], [[0, 0], [2, 0], [3, 0], [5, 0]]);
  g.cast('burst');
  g.run(1);
  const [a, b] = g.list;
  assert.equal(mults(g, a).length, 2);
  near(sum(mults(g, a)), 2 * 2 * 1.3, 1e-9);
  assert.equal(mults(g, b).length, 0);
  assert.equal(g.corpses.list.length, 2);
});

test('burst_chain: 5 xác trong 6 m; xác mới sinh ra vì nổ không nổ theo', () => {
  const g = graves({ burst_chain: 1 }, [[1, 0, { hp: 1 }], [2, 0, { hp: 1 }], [0, 1]], [[0, 0], [1, 0], [2, 0], [3, 0], [5.5, 0], [5.8, 0], [7, 0]]);
  for (const m of g.list.slice(0, 2)) m.die = () => { m.alive = false; g.corpses.add(m.x, m.z); };
  g.cast('burst');
  g.run(3);
  assert.equal(g.corpses.list.length, 2 + 2);
  assert.equal(mults(g, g.list[2]).length, 4, 'xác thứ năm ở ngoài tầm 3,5 m');
});

test('burst_rot: vũng 3 giây, 6 nhịp 25%, vũng chồng nhau không nhân đôi', () => {
  const g = graves({ burst_rot: 1 }, [[0.5, 0], [6, 0]], [[0, 0], [1, 0]]);
  g.cast('burst');
  g.run(5);
  assert.equal(mults(g, g.list[0]).filter((x) => x === 0.25).length, 6);
  assert.ok(!mults(g, g.list[1]).includes(0.25));
});

test('tendrils: 1 xác, 80%, kéo quái trong 7 m, choáng 1,5 giây; tinh anh đứng yên và chỉ chậm', () => {
  const g = graves({}, [[6.5, 0], [0, 6, { heavy: true }], [-8, 0]], [[0, 0], [1, 1]]);
  g.cast('tendrils');
  release(g);
  const from = g.time;
  g.run(1);
  const [a, b, c] = g.list;
  assert.deepEqual([a, b, c].map((m) => mults(g, m)), [[0.8], [0.8], []]);
  assert.ok(a.x - C < 2 && a.x > C, `đứng ở ${a.x - C}`);
  near(a.stunUntil - from, 1.5, 0.03);
  assert.deepEqual([b.z, b.stunUntil, c.x], [C + 6, undefined, C - 8]);
  near(b.slowUntil - from, 1.5, 0.03);
  assert.equal(g.corpses.list.length, 1);
});

test('tendrils: tường chặn, quái không bị kéo xuyên qua', () => {
  const g = graves({}, [[6, 0]], [[0, 0]]), wall = toCell(C + 3), S = g.dungeon.size;
  for (let z = 0; z < S; z++) g.dungeon.cells[z * S + wall] = 0;
  g.cast('tendrils');
  g.run(2);
  assert.ok(toCell(g.list[0].x - g.list[0].r) > wall);
});

test('tendrils_feast hồi 2% mỗi quái, trần 16%; tendrils_frail chịu thêm 20% trong 4 giây', () => {
  for (const [n, gain] of [[3, 12], [11, 32]]) {
    const g = graves({ tendrils_feast: 1 }, Array.from({ length: n }, (_, i) => [Math.sin(i) * 3, Math.cos(i) * 3]), [[0, 0]]);
    g.cast('tendrils');
    g.run(1);
    near(g.player.hp, 100 + gain, 1e-6);
  }
  const g = graves({ tendrils_frail: 1 }, [[3, 0]], [[0, 0]]);
  g.cast('tendrils');
  g.run(1);
  near(g.combat.frailty(g.list[0]), 1.2, 1e-9);
  g.run(4);
  assert.equal(g.combat.frailty(g.list[0]), 1);
});

test('mist: 2,5 giây bất tử, 5 nhịp 40% quanh người đang đi, mỗi nhịp trúng hồi 1%', () => {
  const g = world(null, [[1, 0], [2, 0], [20, 0]], {}), p = g.player;
  g.cast('mist');
  release(g);
  near(p.mistUntil - g.time, 2.5, 0.001);
  const [a, , far] = g.list, until = p.mistUntil;
  g.run(0.1);
  assert.equal(p.act, null, 'phải đi được ngay');
  g.run(0.95);
  assert.equal(mults(g, a).length, 3);
  p.place(C + 20, C);
  g.run(4);
  assert.deepEqual([mults(g, a), mults(g, far)], [[0.4, 0.4, 0.4], [0.4, 0.4]]);
  near(p.hp, 110, 1e-6);
  assert.ok(g.time > until && p.mistUntil === until, 'hết giờ là hết bất tử');
});

test('mist: gỡ sương giữa chừng (đổi vùng) thì các nhịp sau dừng', () => {
  const g = world(null, [[1, 0]], {});
  g.cast('mist');
  release(g);
  g.run(0.6);
  g.player.mistUntil = 0;
  const { length } = g.hits;
  g.run(3);
  assert.equal(g.hits.length, length);
  assert.equal(g.player.mistUntil, 0);
});

test('mist_long thêm 1 giây; mist_corpse mỗi nhịp nổ đúng 1 xác, 150% trong 3 m', () => {
  const long = world(null, [[1, 0]], { mist_long: 1 });
  long.cast('mist');
  long.run(5);
  assert.equal(mults(long, long.list[0]).length, 7);
  const g = graves({ mist_corpse: 1 }, [[1, 0]], [[0, 0], [1, 1], [2, 0], [8, 0]]);
  g.cast('mist');
  release(g);
  assert.equal(g.corpses.list.length, 3);
  g.run(4);
  assert.equal(mults(g, g.list[0]).filter((x) => x === 1.5).length, 3);
  assert.equal(g.corpses.list.length, 1);
});

test('wave: rộng 8 m, dài 14 m, 650% một lần mỗi quái, gần trúng trước, đẩy lùi', () => {
  const pushed = [];
  const shove = (dx, dz) => pushed.push(dz);
  const g = world(null, [[0, 2, { shove }], [3.8, 13], [6, 5], [0, 16], [0, -3]], {});
  g.cast('wave', { x: C, z: C + 5 });
  g.run(3);
  assert.deepEqual(g.list.map((m) => mults(g, m)), [[6.5], [6.5], [], [], []]);
  assert.ok(g.hits[0].at < g.hits[1].at);
  assert.ok(pushed.length === 1 && pushed[0] > 1);
  near(g.player.hp, 108, 1e-6);
});

test('wave: hướng chốt lúc bấm dù con trỏ dời đi; hồi máu tối đa 20% cả hai sóng', () => {
  const g = world(null, Array.from({ length: 8 }, (_, i) => [1 + i, 0]), { wave_twice: 1 }), aim = { x: C + 5, z: C };
  g.player.hp = 20;
  g.cast('wave', aim);
  Object.assign(aim, { x: C - 5 });
  g.run(4);
  for (const m of g.list) assert.deepEqual(mults(g, m), [6.5, 3.25]);
  near(g.player.hp, 60, 1e-6);
  const [first, second] = g.hits.filter((h) => h.m === g.list[0]);
  near(second.at - first.at, 0.5, 0.03);
});

test('wave_corpse: đúng 5 xác trên đường sóng, không nằm trong tường', () => {
  const g = world(null, [], { wave_corpse: 1 }), S = g.dungeon.size;
  for (let z = toCell(C + 8); z < S; z++) g.dungeon.cells.fill(0, z * S, z * S + S);
  g.cast('wave', { x: C, z: C + 5 });
  g.run(3);
  assert.equal(g.corpses.list.length, 5);
  for (const c of g.corpses.list) {
    assert.ok(Math.abs(c.x - C) <= 4 && c.z >= C && c.z <= C + 14);
    assert.equal(g.dungeon.cells[toCell(c.z) * S + toCell(c.x)], 1);
  }
});

test('drain_wide hút 8 mục tiêu; drain_ward biến máu dư thành khiên, trần 25%', () => {
  const ring = Array.from({ length: 10 }, (_, i) => [1 + i * 0.5, 0]);
  for (const [learn, n] of [[{}, 5], [{ drain_wide: 1 }, 8]]) {
    const g = world(null, ring, learn);
    g.cast('drain');
    g.run(2);
    assert.equal(new Set(g.hits.map((h) => h.m)).size, n);
  }
  const g = world(null, ring, { drain_ward: 1 }), p = g.player;
  p.stats.damage = 100;
  g.cast('drain');
  g.run(2);
  assert.deepEqual([p.hp, p.shield], [200, 50]);
  const hurt = world(null, [[1, 0]], { drain_ward: 1 });
  hurt.cast('drain');
  hurt.run(2);
  assert.ok(!hurt.player.shield, 'chưa đầy máu thì không có khiên');
});

test('drain_ward không gọt lá chắn lớn hơn đang có', () => {
  const g = world(null, [[1, 0]], { drain_ward: 1 }), p = g.player;
  Object.assign(p, { hp: 200, shield: 80, shieldUntil: 99 });
  p.stats.damage = 100;
  g.cast('drain');
  g.run(2);
  assert.equal(p.shield, 80);
});

test('meteor_corpse: nuốt tối đa 5 xác lúc rơi, mỗi xác thêm 60%', () => {
  for (const [n, extra, left] of [[0, 0, 0], [2, 1.2, 0], [7, 3, 2]]) {
    const g = graves({ meteor_corpse: 1 }, [[0, 0]], Array.from({ length: n }, (_, i) => [i * 0.3, 0]));
    g.cast('meteor');
    release(g);
    assert.equal(g.corpses.list.length, n, 'chưa rơi thì chưa nuốt');
    g.run(4);
    near(Math.max(...mults(g, g.list[0])), 8 + extra, 1e-9);
    assert.equal(g.corpses.list.length, left);
  }
});

test('meteor_corpse với meteor_split: ba khối chung nhau 5 xác', () => {
  const g = world(['meteor_split'], [[0, 0]], { meteor_corpse: 1 });
  for (let i = 0; i < 9; i++) g.corpses.add(C, C);
  g.cast('meteor');
  g.run(4);
  assert.equal(g.corpses.list.length, 4);
  near(sum(mults(g, g.list[0]).filter((x) => x >= 3.8)), 3 * 3.8 + 5 * 0.6, 1e-9);
});

test('vệt lưỡi hái đỏ theo máu trong lúc vung rồi trả về màu của bộ đồ', () => {
  for (const id of ['burst', 'sickle']) {
    const g = world(null, [[2, 0]], { [id]: 1 }), p = g.player, tints = [];
    Object.assign(p, { gleam: 7, trail: { tint: (c) => tints.push(c) } });
    g.corpses.add(C + 1, C);
    g.cast(id, { x: C + 1, z: C });
    const { tick } = skill('burst'); // chạy mỗi khung cho cả lớp, không cần đeo chiêu
    tick(g, p);
    assert.equal(tints.length, 1);
    assert.notEqual(tints[0], 7);
    p.act = null; // bị ngắt giữa nhịp cũng phải trả màu
    tick(g, p); tick(g, p);
    assert.deepEqual(tints.slice(1), [7]);
  }
});
