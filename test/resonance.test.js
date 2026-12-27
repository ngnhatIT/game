// Cộng Hưởng: luật ghép (thuần), ba hiệu ứng, dọn dẹp, và ba chiêu mới.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { BloodFx } from '../src/fx/bloodFx.js';
import { BoneFx } from '../src/fx/boneFx.js';
import { Particles } from '../src/fx/particles.js';
import { PAIRS_OF, RECHARGE, WINDOW, newEcho, note, pairOf, powerOf, waiting } from '../src/combat/resonance.js';
import { SKILLS } from '../src/combat/skills.js';
import { SkillTree } from '../src/rpg/tree.js';
import { C, DT, mults, near, openMap, sum, world } from './world.js';

const release = (g) => { while (!g.player.act.fired) g.run(DT); };
// Tung như Player.tryCast: act phải mang theo chiêu thì mới được tính.
const cast = (g, id, aim = { x: C, z: C + 5 }) => {
  assert.ok(!g.cast(id, aim), id);
  g.player.act.skill = SKILLS.find((s) => s.id === id);
  release(g);
};

test('ghép: hai nhánh khác nhau trong 3 giây, đủ ba cặp, thứ tự nào cũng được', () => {
  const some = { bone: 'spear', blood: 'burst', summon: 'golem' }, seen = new Set();
  for (const a in some) for (const b in some) {
    const e = newEcho();
    assert.equal(note(e, some[a], 1), null);
    assert.equal(waiting(e, 1), a);
    const pair = note(e, some[b], 1 + WINDOW - 0.01);
    assert.equal(pair, a === b ? null : pairOf(a, b));
    if (pair) seen.add(pair.id);
  }
  assert.equal(seen.size, 3);
  const e = newEcho();
  note(e, 'spear', 0);
  assert.equal(waiting(e, WINDOW), null);
  assert.equal(note(e, 'burst', WINDOW), null, 'quá giờ');
  assert.equal(waiting(e, WINDOW), 'blood', 'chiêu muộn thành chiêu mở đầu');
});

test('Quét Hái không mở, không kết và không làm mất cặp đang chờ; kích rồi thì hồi 8 giây', () => {
  const e = newEcho();
  note(e, 'cleave', 0);
  assert.equal(waiting(e, 0), null);
  note(e, 'burst', 0);
  assert.equal(note(e, 'cleave', 1), null);
  assert.equal(note(e, 'spear', 2).id, 'stakes');
  // Bấm xen kẽ liên tục nửa giây một lần: chỉ kích lại khi đã hồi xong.
  const fired = [];
  for (let t = 2.5, i = 0; t < 30; t += 0.5, i++) if (note(e, i % 2 ? 'burst' : 'spear', t)) fired.push(t);
  assert.ok(fired[0] >= 2 + RECHARGE);
  for (let i = 1; i < fired.length; i++) assert.ok(fired[i] - fired[i - 1] >= RECHARGE);
});

test('sức mạnh theo nhánh ít điểm hơn, trần 40%', () => {
  const t = new SkillTree(), [stakes] = PAIRS_OF().necromancer;
  assert.equal(powerOf(t, stakes), 1);
  t.ranks = { cleave: 1, spear: 5, nova: 5, drain: 4 };
  near(powerOf(t, stakes), 1.08, 1e-9);
  t.ranks = { spear: 5, nova: 5, prison: 5, spirit: 5, bonestorm: 5, drain: 5, burst: 5, mist: 5, wave: 5, meteor: 5 };
  near(powerOf(t, stakes), 1.4, 1e-9);
});

test('Cọc Huyết: 5 con gần nhất, mỗi con 100%, hồi 1% máu mỗi con', () => {
  const g = world(null, [1, 2, 3, 4, 5, 6, 12].map((d) => [d, 0]), { cleave: 1 });
  g.player.echo = { branch: 'blood', until: 9, ready: 0 };
  cast(g, 'throne', { x: C, z: C - 11 });
  assert.deepEqual(g.list.map((m) => mults(g, m).length), [1, 1, 1, 1, 1, 0, 0]);
  near(mults(g, g.list[0])[0], 1, 1e-9);
  near(g.player.hp, 110);
});

test('Vòng Tay Mồ: níu chân 4,5 mét, khiên 8%, không gọt khiên dày hơn', () => {
  for (const had of [0, 90]) {
    const g = world(null, [[4, 0], [7, 0], [0, 3, { heavy: true }]], { cleave: 1 }), p = g.player;
    if (had) Object.assign(p, { shield: had, shieldUntil: 99 });
    p.echo = { branch: 'bone', until: 9, ready: 0 };
    cast(g, 'golem');
    assert.equal(p.shield, had || 16);
    assert.ok(g.list[0].stunUntil > g.time && !g.list[1].stunUntil && !g.list[2].stunUntil);
    assert.equal(g.hits.length, 0);
  }
});

test('Dây Oan: chịu thêm 10% trong 4 giây, tối đa 8 con; không gây sát thương', () => {
  const g = world(null, Array.from({ length: 10 }, (_, i) => [1 + i * 0.5, 0]), { cleave: 1 });
  g.player.echo = { branch: 'summon', until: 9, ready: 0 };
  cast(g, 'mist');
  assert.equal(g.list.filter((m) => g.combat.marked(m, 'thread')).length, 8);
  near(g.combat.frailty(g.list[0]), 1.1, 1e-9);
  g.run(4.1);
  assert.equal(g.combat.frailty(g.list[0]), 1);
});

test('chiêu bị ngắt trước nhịp tung thì không tính là đã tung', () => {
  const g = world(null, [[0, 3]], {});
  g.cast('spear');
  g.player.act.skill = SKILLS.find((s) => s.id === 'spear');
  g.player.act = null;
  g.run(1);
  assert.equal(waiting(g.player.echo, g.time), null);
});

test('Ngai Xương: 13 gai 70% vào con gần ngai nhất, tường chặn, chỉ che người đứng trong 4 mét', () => {
  const g = world(null, [[0, 7], [0, 14]], { throne: 1 }), p = g.player;
  cast(g, 'throne', { x: C, z: C + 3 });
  g.run(1);
  assert.ok(p.guardUntil > g.time);
  p.place(C, C - 3);
  g.run(0.3);
  assert.ok(p.guardUntil <= g.time, 'rời ngai là hết giáp');
  g.run(9);
  assert.equal(mults(g, g.list[0]).length, 13);
  assert.ok(mults(g, g.list[0]).every((m) => Math.abs(m - 0.7) < 1e-9));
  assert.equal(mults(g, g.list[1]).length, 0);
});

test('throne_twin bắn con thứ hai 60%, một mình thì không nhân đôi; throne_pin làm chậm; Ngai Di Hành theo người', () => {
  const two = world(null, [[0, 4], [0, 7]], { throne: 1, throne_twin: 1 });
  cast(two, 'throne', { x: C, z: C + 2 });
  two.run(0.7);
  near(mults(two, two.list[1])[0], 0.42, 1e-9);
  const one = world(null, [[0, 4]], { throne: 1, throne_twin: 1, throne_pin: 1 });
  cast(one, 'throne', { x: C, z: C + 2 });
  one.run(0.7);
  assert.equal(one.hits.length, 1);
  assert.ok(one.list[0].slowUntil > one.time);
  const g = world(['throne_march'], [[0, 24]], { throne: 1 });
  cast(g, 'throne');
  g.player.place(C, C + 20);
  g.run(3);
  assert.ok(g.hits.length > 0 && g.player.guardUntil > g.time);
});

test('Lưỡi Hái Máu: hai lượt 130%, lôi quái thường về, tinh anh đứng yên, về theo chỗ người đang đứng', () => {
  const g = world(null, [[0, 6], [0, 8, { heavy: true }]], { sickle: 1 });
  cast(g, 'sickle', { x: C, z: C + 9 });
  g.run(2);
  for (const m of g.list) assert.deepEqual(mults(g, m).map((v) => +v.toFixed(2)), [1.3, 1.3]);
  assert.ok(Math.hypot(g.list[0].x - C, g.list[0].z - C) < 3.2);
  near(g.list[1].z, C + 8, 1e-9);
  // Đứng lệch sang bên thì đường về bẻ theo, trúng con nằm ngoài đường đi.
  const h = world(null, [[5, 5]], { sickle: 1 });
  cast(h, 'sickle', { x: C, z: C + 9 });
  h.player.place(C + 9, C);
  h.run(2);
  assert.equal(h.hits.length, 1);
});

test('sickle_rend, sickle_sip chỉ tính lượt về; Lưỡi Treo xoáy 4 nhịp 50%', () => {
  const g = world(null, Array.from({ length: 10 }, (_, i) => [0, 3 + i * 0.6]), { sickle: 1, sickle_rend: 1, sickle_sip: 1 });
  cast(g, 'sickle', { x: C, z: C + 9 });
  g.run(0.4);
  assert.equal(g.player.hp, 100);
  g.run(1.2);
  near(g.player.hp, 124);
  assert.ok(g.combat.marked(g.list[0], 'sickle'));
  const h = world(['sickle_hang'], [[0, 11]], { sickle: 1 });
  cast(h, 'sickle', { x: C, z: C + 11 });
  h.run(5);
  near(sum(mults(h, h.list[0])), 1.3 * 2 + 0.5 * 4, 1e-9);
});

test('Đổi Hồn: đổi chỗ với lính gần con trỏ, nổ ở chỗ cũ; không có lính thì lao tới, để lại một lính', () => {
  const g = world(null, [[1, 0], [0, 8]], { swap: 1, swap_stun: 1, swap_guard: 1 }), ally = { alive: true, x: C, z: C + 8, place(x, z) { this.x = x; this.z = z; } };
  g.minions.active.push(ally);
  cast(g, 'swap', { x: C, z: C + 9 });
  assert.deepEqual([g.player.x, g.player.z, ally.x, ally.z], [C, C + 8, C, C]);
  assert.deepEqual(g.list.map((m) => mults(g, m).length), [1, 0]);
  near(mults(g, g.list[0])[0], 1.8, 1e-9);
  assert.ok(g.list[0].stunUntil > g.time);
  assert.equal(g.player.shield, 24);
  const h = world(null, [], { swap: 1 });
  h.dungeon.cells.fill(0, 72 * 38, 72 * 39);
  cast(h, 'swap', { x: C, z: C + 10 });
  assert.ok(h.player.z > C + 1 && h.player.z < 38 * 2, `tường chặn: ${h.player.z}`);
  assert.deepEqual(h.minions.calls[0].slice(0, 3), ['skeleton', C, C]);
});

test('ba chiêu mới dừng khi chết hoặc đổi vùng', () => {
  for (const id of ['throne', 'sickle']) for (const stop of [(g) => { g.player.alive = false; g.player.act = null; }, (g) => { g.dungeon = openMap(); }]) {
    const g = world(['sickle_hang'], [[0, 4], [0, 9]], { [id]: 1 });
    cast(g, id);
    g.run(0.7);
    stop(g);
    const { length } = g.hits;
    g.run(4);
    assert.equal(g.hits.length, length, id);
  }
});

test('hình của chiêu mới và Cộng Hưởng: hết vòng đời về pool, thả tham chiếu, không phình scene, không NaN', () => {
  const scene = new Scene(), particles = new Particles(scene), bone = new BoneFx(scene, particles), blood = new BloodFx(scene, particles);
  const born = scene.children.length, at = { x: 0, z: 0 }, live = () => [...bone.kinds, ...blood.kinds].reduce((n, k) => n + k.active.length, 0);
  let time = 0, on = true;
  const run = (seconds) => { for (const end = time + seconds; time < end;) { time += DT; at.x += 0.05; bone.update(DT, time); blood.update(DT, time); particles.update(time); } };
  const fire = () => {
    bone.throne(at, { duration: 2, valid: () => on });
    bone.passage(0, 0); bone.passage(3, 0, { radius: 2 });
    for (let i = 0; i < 5; i++) bone.stake(i, 0);
    blood.sickle(at, { valid: () => on });
  };
  for (let round = 0; round < 2; round++) {
    on = true;
    fire();
    bone.update(0, time); blood.update(0, time);
    run(1);
    assert.equal(live(), 2);
    on = false;
    run(1);
    assert.equal(live(), 0);
    assert.ok(particles.data.every(Number.isFinite));
  }
  on = true;
  fire();
  bone.clear(); blood.clear();
  assert.equal(live(), 0);
  assert.equal(scene.children.length, born);
});
