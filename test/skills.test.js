import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKILLS } from '../src/combat/skills.js';
import { Combat } from '../src/combat/combat.js';
import { Actor } from '../src/entities/actor.js';
import { Particles } from '../src/fx/particles.js';
import { Effects } from '../src/fx/effects.js';
import { WeaponTrail } from '../src/fx/trail.js';

const noop = () => {};
const sink = () => new Proxy({}, { get: () => noop });
const openMap = () => ({ size: 72, cells: new Uint8Array(72 * 72).fill(1) });
const rig = () => ({ height: 1.9, flash: noop, group: { position: { set: noop }, rotation: {} } });
const C = 72; // giữa bản đồ trống
const DT = 1 / 60;

function world(powers, spots = []) {
  const g = {
    time: 0, dungeon: openMap(), hits: [], list: [],
    rng: { next: () => 0.5, range: (a, b) => (a + b) / 2, chance: () => false },
    effects: sink(), particles: sink(), audio: sink(), lighting: sink(), ui: sink(), postfx: sink(), camera: { shake: noop },
    enemies: () => g.list,
  };
  g.combat = new Combat(g);
  const real = g.combat.hitEnemy;
  g.combat.hitEnemy = function hitEnemy(m, source, mult, opts) {
    const dealt = real.call(this, m, source, mult, opts);
    if (dealt) g.hits.push({ m, mult, at: g.time, shatter: m.diedShattered });
    return dealt;
  };
  const p = (g.player = new Actor(g, rig(), 0.5));
  p.place(C, C);
  Object.assign(p, { hp: 100, maxHp: 200, stats: { damage: 10, armor: 0, crit: 0, critDamage: 2 } });
  if (powers) p.powers = new Set(powers);
  g.heroes = [p];
  g.list = spots.map(([dx, dz, o]) => {
    const m = { x: C + dx, z: C + dz, r: 0.45, hp: 1e6, armor: 0, alive: true, rig: rig(), launched: 0, ...o };
    m.launch = (up) => { assert.ok(m.alive && up > 0); m.launched++; };
    m.die = () => { m.alive = false; m.diedShattered = m.shatter; };
    return m;
  });
  g.run = (seconds) => {
    for (const end = g.time + seconds; g.time < end;) { g.time += DT; p.stepAct(DT); g.combat.update(); }
  };
  g.cast = (id, aim = { x: C, z: C }) => SKILLS.find((s) => s.id === id).cast(g, p, aim);
  return g;
}
const mults = (g, m) => g.hits.filter((h) => h.m === m).map((h) => h.mult);
const near = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} khác ${b}`);
const sum = (list) => list.reduce((a, b) => a + b, 0);

test('bốn chiêu chạy khi chưa có powers, decals, debris; sát thương gốc giữ nguyên', () => {
  // Thiên thạch: khối chính 800% cộng đúng một mảnh vỡ 200% rơi trúng chỗ đứng.
  for (const [id, total] of [['cleave', 1.9], ['nova', 2.4], ['drain', 2.75], ['meteor', 10]]) {
    const g = world(null, [[1.5, 0]]);
    assert.ok(!g.cast(id));
    assert.equal(g.hits.length, 0, `${id} chạm trước nhịp tung`);
    g.run(3);
    near(sum(mults(g, g.list[0])), total);
  }
  assert.equal(typeof world().cast('drain'), 'string');
});

test('nhịp còn lại của mọi chiêu dừng khi người chơi chết hoặc đổi vùng', () => {
  const all = ['cleave_double', 'nova_twice', 'nova_shield', 'drain_chain', 'drain_burst', 'meteor_split', 'meteor_burn'];
  for (const { id } of SKILLS) {
    for (const stop of [(g) => { g.player.alive = false; g.player.act = null; }, (g) => { g.dungeon = openMap(); }]) {
      const g = world(all, [[1, 0], [2, 1], [4, 1]]);
      g.cast(id);
      while (!g.player.act.fired) g.run(DT);
      const { length } = g.hits;
      stop(g);
      g.run(8);
      assert.equal(g.hits.length, length, `${id} vẫn đánh`);
    }
  }
});

test('lướt ngắt chiêu trước nhịp tung thì không gây gì', () => {
  for (const { id } of SKILLS) {
    const g = world(['cleave_pull', 'cleave_double', 'nova_shield'], [[5, 0]]);
    g.cast(id);
    g.player.act = null;
    g.run(3);
    assert.equal(g.hits.length, 0);
    assert.equal(g.list[0].x, C + 5);
    assert.ok(!g.player.shield);
  }
});

test('đòn kết liễu làm rã xương, quái sống sót bị hất tung và không giữ dấu', () => {
  for (const id of ['cleave', 'nova', 'meteor']) {
    const g = world(null, [[1.5, 0, { hp: 1 }], [-1.5, 0]]);
    const [weak, tough] = g.list;
    g.cast(id);
    g.run(3);
    assert.equal(weak.diedShattered, true, id);
    assert.equal(weak.launched, 0);
    assert.ok(tough.launched >= 1);
    assert.ok(!tough.shatter);
  }
});

test('cleave_double: vòng hai rộng hơn 50%, 130%, sau 0,25 giây', () => {
  const g = world(['cleave_double'], [[1.5, 0], [6, 0]]);
  g.cast('cleave');
  g.run(1);
  const [a, b] = g.list;
  assert.deepEqual(mults(g, a), [1.9, 1.3]);
  assert.deepEqual(mults(g, b), [1.3]);
  near(g.hits[1].at - g.hits[0].at, 0.25, 0.02);
});

test('cleave_pull: kéo quái trong 8 mét vào tầm chém, không kéo tinh anh', () => {
  const g = world(['cleave_pull'], [[7.5, 0], [0, 7.5, { heavy: true }], [-9, 0]]);
  g.cast('cleave');
  g.run(1);
  const [a, b, c] = g.list;
  assert.deepEqual([a, b, c].map((m) => mults(g, m).length), [1, 0, 0]);
  assert.equal(b.z, C + 7.5);
  assert.equal(c.x, C - 9);
});

test('nova_twice: nổ lần hai tại chỗ cũ sau 0,8 giây, 160%', () => {
  const g = world(['nova_twice'], [[1, 0]]);
  g.cast('nova');
  while (!g.hits.length) g.run(DT);
  g.player.place(C + 30, C);
  g.run(2);
  assert.deepEqual(mults(g, g.list[0]), [2.4, 1.6]);
  near(g.hits[1].at - g.hits[0].at, 0.8, 0.03);
});

test('nova_shield: 5% mỗi quái, trần 40%, hết hạn thì tính lại từ đầu', () => {
  const g = world(['nova_shield'], [[1, 0], [-1, 0], [0, 3]]);
  g.cast('nova');
  g.run(1);
  assert.equal(g.player.shield, 30);
  near(g.player.shieldUntil, 6.4, 0.3);
  g.run(7);
  assert.equal(g.player.shield, 0);
  g.cast('nova');
  g.run(1);
  assert.equal(g.player.shield, 30);
  const crowd = world(['nova_shield'], Array.from({ length: 12 }, (_, i) => [Math.sin(i) * 2, Math.cos(i) * 2]));
  crowd.cast('nova');
  crowd.run(1);
  assert.equal(crowd.player.shield, 80);
});

test('drain_chain: nảy sang quái chưa bị hút trong 6 mét, 60%', () => {
  // 5 mục tiêu gần nhất, con thứ 6 ở ngoài tầm chiêu nhưng trong tầm nảy, con thứ 7 quá xa.
  const g = world(['drain_chain'], [[1, 0], [2, 0], [3, 0], [4, 0], [10, 0], [14, 0], [25, 0]]);
  g.cast('drain');
  g.run(2);
  near(sum(mults(g, g.list[4])), 2.75);
  near(sum(mults(g, g.list[5])), 1.65);
  assert.equal(mults(g, g.list[6]).length, 0);
  assert.ok(g.player.hp > 100);
});

test('drain_burst: nổ 150% khi hết chiêu, mục tiêu chết sớm nổ tại chỗ', () => {
  const g = world(['drain_burst'], [[8, 0]]);
  g.list.push(...world(null, [[8, 14]]).list);
  g.cast('drain');
  g.run(2);
  assert.deepEqual(mults(g, g.list[0]), [0.55, 0.55, 0.55, 0.55, 0.55, 1.5]);
  const early = world(['drain_burst'], [[10, 0, { hp: 1 }], [12, 0]]);
  early.cast('drain');
  early.run(0.6);
  assert.deepEqual(mults(early, early.list[1]), [1.5]);
  early.run(2);
  assert.equal(mults(early, early.list[1]).length, 1, 'mỗi mục tiêu chỉ nổ một lần');
});

test('meteor_split: ba khối 380% rơi nối nhau thay cho khối lớn', () => {
  const g = world(['meteor_split'], [[0, 0]]);
  g.cast('meteor');
  g.run(4);
  const big = g.hits.filter((h) => h.mult === 3.8);
  assert.equal(big.length, 3);
  assert.ok(big[0].at < big[1].at && big[1].at < big[2].at);
  assert.ok(!g.hits.some((h) => h.mult === 8));
});

test('meteor_burn: cháy 10 nhịp 40% trong 5 mét', () => {
  const g = world(['meteor_burn'], [[0, 0], [7, 0]]);
  g.cast('meteor');
  g.run(9);
  assert.equal(mults(g, g.list[0]).filter((x) => x === 0.4).length, 10);
  assert.ok(!mults(g, g.list[1]).includes(0.4));
});

// Không có GPU: chỉ bắt lỗi chạy, NaN và hiệu ứng không trả về pool.
test('mọi hiệu ứng chạy hết vòng đời rồi về pool, clear() dọn sạch', () => {
  const scene = new THREE.Scene(), particles = new Particles(scene), fx = new Effects(scene, particles);
  const born = scene.children.length;
  const a = { x: 3, z: 2, alive: true, rig: { height: 5 } }, b = { x: 0, z: 0, alive: true };
  const fire = () => {
    fx.shockwave(0, 0); fx.slash(0, 0, 1); fx.boneSpikes(0, 0); fx.boneSpikes(0, 0, { radius: 6.5, crowns: 3 });
    fx.beam(a, b); fx.meteor(0, 0); fx.telegraph({ type: 'circle', x: 0, z: 0, radius: 2 }, 0.5);
    fx.charge(b, { duration: 0.3 }); fx.ward(b, { duration: 6 }); fx.burn(0, 0, { duration: 2 });
  };
  const live = () => sum(fx.kinds.map((k) => k.active.length));
  let time = 0;
  const run = (s) => { for (const end = time + s; time < end;) { time += DT; fx.update(DT, time); particles.update(time); } };
  fire();
  assert.equal(live(), 10);
  run(8);
  assert.equal(live(), 0);
  assert.ok(particles.data.every(Number.isFinite), 'hạt có NaN');
  fire();
  fx.clear();
  assert.equal(live(), 0);
  assert.ok(fx.kinds.every((k) => k.free.every((o) => !o.obj.visible)));
  assert.equal(scene.children.length, born, 'phải dùng lại vật thể trong pool');

  fx.beam(a, b, { duration: 5 });
  fx.charge(b, { duration: 5, valid: () => false });
  fx.ward(b, { duration: 5, valid: () => false });
  a.alive = false;
  run(1);
  assert.equal(live(), 0, 'nguồn chết hoặc chiêu bị ngắt thì hiệu ứng phải tắt sớm');
});

test('vệt vũ khí không có NaN', () => {
  const trail = new WeaponTrail(new THREE.Scene(), 0xffffff), base = new THREE.Object3D(), tip = new THREE.Object3D();
  for (let i = 0; i < 30; i++) {
    tip.position.set(Math.sin(i), 1, Math.cos(i));
    tip.updateMatrixWorld();
    trail.update(DT, base, tip, i < 20);
  }
  assert.ok(trail.pos.array.every(Number.isFinite));
});

test('bộ Canh Mộ: xác nổ lan từng nhịp, không nổ lại con đã chết', () => {
  const g = world(null, [[0, 0], [2, 0, { hp: 5 }], [4, 0, { hp: 5 }], [9, 0, { hp: 5 }]]);
  for (const m of g.list) m.die = () => { m.alive = false; g.combat.corpseBurst(m); };
  g.list[0].die();
  g.run(0.2);
  assert.deepEqual(g.list.map((m) => m.alive), [false, false, true, true], 'nhịp đầu chỉ tới con sát bên');
  g.run(1);
  assert.deepEqual(g.list.map((m) => m.alive), [false, false, false, true], 'con ở xa an toàn');
  assert.equal(g.hits.length, 2);
});

test('bộ Huyết Nguyệt: chí mạng hồi 3% máu, tối đa 4 lần mỗi giây', () => {
  const g = world(null, [[1, 0]]), p = g.player;
  g.rng.chance = () => true;
  Object.assign(p, { sets: { blood: 3 }, leechAt: 0, stats: { ...p.stats, crit: 1 } });
  for (let i = 0; i < 10; i++) g.combat.hitEnemy(g.list[0], p, 1);
  assert.equal(p.hp, 106);
  g.time += 0.3;
  g.combat.hitEnemy(g.list[0], p, 1);
  assert.equal(p.hp, 112);
  p.sets = { blood: 2 };
  g.time += 0.3;
  g.combat.hitEnemy(g.list[0], p, 1);
  assert.equal(p.hp, 112);
});
