import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { generateDungeon, toCell, toWorld } from '../src/world/dungeon.js';
import { generateTown } from '../src/world/town.js';
import { canStand } from '../src/world/pathfinding.js';
import { Zones } from '../src/world/zones.js';
import { Combat } from '../src/combat/combat.js';
import { Corpses } from '../src/combat/corpses.js';
import { Projectiles } from '../src/combat/projectiles.js';
import { SKILLS } from '../src/combat/skills.js';
import { Effects } from '../src/fx/effects.js';
import { Actor, dist } from '../src/entities/actor.js';
import { Monsters } from '../src/entities/monsters.js';
import { Minions, VS_BOSS } from '../src/entities/minions.js';
import { NODES, QUAKE, SkillTree } from '../src/rpg/tree.js';
import { C, near, openMap } from './world.js';

const STEP = 1 / 60;
const quiet = () => new Proxy({}, { get: () => () => {} });
const makeRig = () => ({
  group: new Object3D(), height: 2, weaponBase: new Object3D(), weaponTip: new Object3D(), flashes: 0,
  update() {}, flash() { this.flashes++; }, setGlow() {}, setTint() {}, reset() {}, setOutfit() {},
});
// Gọi nhầm tên hiệu ứng thì test phải đỏ.
const effects = new Proxy({}, { get: (_, key) => {
  assert.ok(key in Effects.prototype, `Effects.${String(key)} không tồn tại`);
  if (key === 'telegraph') return () => ({ cancel() {} });
  return key === 'createAura' ? () => new Object3D() : () => {};
} });

// Luật và quái thật, hình và tiếng giả. Có `map` thì không có quái và người chơi đứng giữa.
function makeGame({ seed = 5, map = null, ranks = {} } = {}) {
  const d = map ?? generateDungeon(seed), log = { kills: [], shakes: 0, stops: 0 };
  const zones = Object.assign(Object.create(Zones.prototype), { name: 'dungeon', depth: 1, dungeon: { map: d } });
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(seed), dungeon: d, zones, enemyList: [], heroes: [], bots: [], log, effects,
    camera: { shake() { log.shakes++; } }, audio: quiet(), particles: quiet(), lighting: quiet(), postfx: quiet(), debris: quiet(), boneFx: quiet(),
    drops: { fromMonster() {} }, ui: { damageNumber() {}, toast() {}, chat: { event() {} } }, boss: { alive: false, engaged: false },
    onKill: (m) => log.kills.push(m),
  };
  zones.game = g;
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  g.combat.hitStop = () => { log.stops++; };
  g.projectiles = new Projectiles(g);
  g.corpses = new Corpses(g, { update() {} });
  const p = (g.player = new Actor(g, makeRig(), 0.5));
  p.stats = { damage: 100, armor: 20, crit: 0, critDamage: 1.8 };
  p.hp = p.maxHp = 1000;
  p.energy = p.maxEnergy = 100;
  p.tree = Object.assign(new SkillTree(), { ranks: { ...ranks } });
  p.die = () => { p.alive = false; g.minions.clear(); };
  if (map) p.place(C, C);
  else p.place(toWorld(d.start.cx), toWorld(d.start.cz));
  g.monsters = new Monsters(g, makeRig, { map: map ? { ...d, rooms: [], start: { cx: 0, cz: 0 } } : d });
  g.minions = new Minions(g, makeRig);
  zones.rally();
  return g;
}

function run(g, seconds, each) {
  for (let i = 0, n = Math.round(seconds / STEP); i < n; i++) {
    g.time += STEP;
    g.enemyList.length = 0;
    for (const m of g.monsters.active) if (m.alive) g.enemyList.push(m);
    g.player.stepAct(STEP);
    g.monsters.update(STEP);
    g.minions.update(STEP);
    g.combat.update();
    g.projectiles.update(STEP);
    each?.(i);
  }
}

const ALL = { warriors: 1, mages: 1, golem: 1 };
const arena = (ranks = ALL) => makeGame({ map: openMap(), ranks });
// Quái đứng im để đo đòn của lính.
function dummy(g, dx, dz, { hp = 1e6, awake = true } = {}) {
  const m = g.monsters.spawn('ghoul', g.player.x + dx, g.player.z + dz, null, 1);
  return Object.assign(m, { hp, maxHp: hp, stunUntil: 1e9, armor: 0, target: awake ? g.player : null });
}

test('giới hạn theo bậc, chủ chốt cộng thêm, hiến tế và chưa học thì không gọi được', () => {
  const caps = (ranks) => ['skeleton', 'skelmage', 'golem'].map((t) => arena(ranks).minions.cap(t));
  assert.deepEqual(caps({}), [0, 0, 0]);
  assert.deepEqual(caps(ALL), [4, 2, 1]);
  assert.deepEqual(caps({ warriors: 3, mages: 3, golem: 5 }), [5, 2, 1]);
  assert.deepEqual(caps({ warriors: 5, mages: 4, golem: 1, summon_key: 1 }), [8, 4, 1]);
  assert.deepEqual(caps({ ...ALL, summon_key: 1, warriors_sac: 1, mages_sac: 1, golem_sac: 1 }), [0, 0, 0]);
  const g = arena({});
  assert.equal(g.minions.summon('skeleton', C, C), null);
  assert.equal(g.minions.active.length, 0);
});

test('gọi quá giới hạn thì thay con cũ nhất cùng loại; lính có hạn giờ không chiếm chỗ', () => {
  const g = arena(), { minions } = g, mage = minions.summon('skelmage', C, C), list = [];
  for (let i = 0; i < 4; i++) list.push(minions.summon('skeleton', C + i, C + 2));
  for (let i = 0; i < 8; i++) minions.summon('skeleton', C, C + 4, { life: 12 });
  assert.equal(minions.count('skeleton'), 4);
  assert.deepEqual(minions.active.slice(0, 5), [mage, ...list]);
  assert.equal(minions.active.length, 13);
  const fresh = minions.summon('skeleton', C, C - 3);
  assert.equal(minions.count('skeleton'), 4);
  assert.deepEqual(minions.active.slice(0, 4), [mage, ...list.slice(1)]);
  assert.equal(minions.active.at(-1), fresh);
  assert.deepEqual(new Set(g.heroes), new Set([g.player, ...minions.active]));
});

test('chỉ số đúng bảng: loại, bậc, nội tại, chủ chốt', () => {
  const g = arena(), { tree } = g.player;
  const read = (type, opts) => { const m = g.minions.summon(type, C, C, opts); return [m.stats.damage, m.maxHp, m.hp, m.frailty]; };
  const is = (got, want) => got.forEach((v, i) => near(v, want[i], 0.01));
  is(read('skeleton'), [35, 450, 450, 1]);
  is(read('skelmage'), [45, 300, 300, 1]);
  is(read('golem'), [90, 2000, 2000, 1]);
  Object.assign(tree.ranks, { warriors: 3, minion_might: 2, minion_vigor: 1, summon_key: 1 });
  const maxHp = Math.round(450 * 1.3 * 1.15);
  is(read('skeleton'), [35 * 1.3 * 1.24, maxHp, maxHp, 0.7]);
  tree.ranks.army = 5; // Đạo Quân mạnh theo bậc của chính nó
  near(read('skeleton', { life: 9 })[0], 35 * 1.6 * 1.24, 0.01);
  for (const m of g.minions.active) {
    assert.equal(m.owner, g.player);
    assert.ok(m.name && m.thrifty);
    for (const k of ['damage', 'armor', 'crit', 'critDamage']) assert.ok(Number.isFinite(m.stats[k]), k);
  }
});

test('người chơi đổi đồ thì chỉ số lính đổi theo, máu không tự hồi', () => {
  const g = arena(), p = g.player, m = g.minions.summon('skeleton', C, C);
  m.hp = 200;
  const wear = (maxHp, damage) => { p.maxHp = maxHp; p.stats = { ...p.stats, damage }; run(g, STEP); return [m.stats.damage, m.maxHp, m.hp]; };
  assert.deepEqual(wear(2000, 200), [70, 900, 200]);
  assert.deepEqual(wear(400, 100), [35, 180, 180]);
  assert.deepEqual(wear(1000, 100), [35, 450, 180]);
});

for (const type of ['skeleton', 'skelmage', 'golem']) {
  test(`${type}: tự đánh quái đã tỉnh, công giết tính cho người chơi, không rung camera hay giật hình`, () => {
    const g = arena(), foe = dummy(g, 7, 0, { hp: 60 });
    g.player.stats.crit = 1;
    g.player.invulnerable = true; // chí mạng làm quái mẫu tỉnh dậy; người chơi bị thương thì camera rung là đúng
    const m = g.minions.summon(type, C, C);
    run(g, 6);
    assert.equal(foe.alive, false);
    assert.deepEqual(g.log.kills, [foe]);
    assert.ok(m.alive);
    assert.equal(g.log.shakes + g.log.stops, 0);
  });
}

function dealt(type, ranks) {
  const g = arena({ ...ALL, ...ranks }), foe = dummy(g, 3, 0);
  g.minions.summon(type, C + 1, C);
  let slowed = 0;
  run(g, 20, () => { slowed = Math.max(slowed, foe.slowUntil - g.time); });
  return { damage: 1e6 - foe.hp, slowed };
}

test('Hung Hãn đánh nhanh hơn khoảng 30%, Băng Cốt làm chậm 1,5 giây', () => {
  const k = dealt('skeleton', { warriors_fury: 1 }).damage / dealt('skeleton', {}).damage;
  assert.ok(k > 1.18 && k < 1.42, `x${k}`);
  assert.ok(dealt('skelmage', {}).slowed <= 0);
  near(dealt('skelmage', { mages_frost: 1 }).slowed, 1.5);
});

test('golem đập đất mỗi 5 giây; Địa Chấn rộng 5 m, choáng 2 giây và kéo quái sang đánh golem', () => {
  const g = arena({ ...ALL, golem_quake: 1 }), main = dummy(g, 3, 0), side = dummy(g, 3, 2), slams = [], held = [];
  g.combat.hold = (m, s) => { held.push([m, s]); if (m === side) slams.push(g.time); };
  const golem = g.minions.summon('golem', C, C);
  g.player.target = main;
  run(g, 21);
  assert.ok(main.target === golem && side.target === golem);
  assert.ok(slams.length >= 4 && slams.length <= 5, `${slams.length} cú`);
  for (let i = 1; i < slams.length; i++) near(slams[i] - slams[i - 1], 5, 1.5);
  assert.equal(held.length, slams.length * 2);
  assert.ok(held.every(([, s]) => s === 2));
  assert.ok(side.hp < side.maxHp);
  // Quái ở rìa: ngoài vòng 3 mét thường, trong vòng Địa Chấn.
  for (const quake of [0, 1]) {
    const w = arena({ ...ALL, ...(quake && { golem_quake: 1 }) }), near3 = dummy(w, 3, 0), rim = dummy(w, 3, -2.5), elite = Object.assign(dummy(w, 3, 2), { heavy: true });
    w.minions.summon('golem', C, C);
    w.player.target = near3;
    run(w, 8);
    assert.equal(rim.hp < rim.maxHp, Boolean(quake));
    assert.equal(elite.target, w.player, 'tinh anh không bị kéo');
  }
});

test('Hiến Tế Lính: +12% và 4% mỗi bậc sau bậc 1, cho người chơi lẫn lính còn lại; mô tả ghi đúng số', () => {
  for (const [rank, k] of [[1, 1.12], [5, 1.28]]) {
    const g = arena({ ...ALL, warriors: rank, warriors_sac: 1 }), golem = g.minions.summon('golem', C, C);
    near(g.player.tree.sacrifice, k - 1);
    near(golem.might({}), k);
    near(golem.might({ boss: true }), k * VS_BOSS);
  }
  for (const s of ['+12%', '4%']) assert.ok(NODES.warriors_sac.desc.includes(s));
  for (const s of [`${QUAKE.radius} mét`, `${QUAKE.stun} giây`]) assert.ok(NODES.golem_quake.desc.includes(s));
});

test('quái đánh được lính; lính chết thì rời active và heroes, gỡ khỏi scene', () => {
  const g = arena(), m = g.minions.summon('skeleton', C + 5, C);
  g.player.place(C - 9, C);
  const foe = Object.assign(g.monsters.spawn('ghoul', C + 7, C, null, 1), { hp: 1e6, maxHp: 1e6 });
  m.hp = 12;
  assert.equal(m.rig.group.parent, g.scene);
  g.player.invulnerable = true;
  run(g, 12);
  assert.equal(m.alive, false);
  assert.ok(m.rig.flashes > 0);
  assert.ok(!g.minions.active.includes(m) && !g.heroes.includes(m));
  assert.equal(m.rig.group.parent, null);
  assert.notEqual(foe.target, m);
});

test('không đánh thức bầy ở xa, nhưng quái đang ngủ sát người chơi thì đánh', () => {
  const g = arena(), far = dummy(g, 13, 0, { awake: false });
  for (let i = 0; i < 4; i++) g.minions.summon('skeleton', C, C);
  run(g, 5);
  assert.equal(far.hp, far.maxHp);
  assert.ok(g.minions.active.every((m) => dist(m, g.player) < 8));
  const close = dummy(g, 5, 0, { awake: false });
  run(g, 3);
  assert.ok(close.hp < close.maxHp);
});

test('ưu tiên mục tiêu người chơi đang đánh nhưng không dồn hết vào một con', () => {
  const g = arena({ ...ALL, warriors: 5, summon_key: 1 });
  const foes = [[6, 0], [6, 3], [6, -3], [-6, 0]].map(([x, z]) => dummy(g, x, z));
  for (let i = 0; i < 8; i++) g.minions.summon('skeleton', C, C);
  g.player.target = foes[3];
  run(g, 3);
  const on = foes.map((f) => g.minions.active.filter((m) => m.target === f).length);
  assert.ok(on[3] === Math.max(...on) && on[3] < 8, on.join());
});

test('theo người chơi: tách nhau kể cả khi trùng khít, không chắn trước mặt, lạc xa thì hiện ra bên cạnh', () => {
  const g = arena({ ...ALL, warriors: 5, mages: 4, summon_key: 1 }), p = g.player, list = g.minions.active;
  for (let i = 0; i < 8; i++) g.minions.summon('skeleton', C, C);
  for (let i = 0; i < 4; i++) g.minions.summon('skelmage', C, C);
  g.minions.summon('golem', C, C);
  assert.equal(list.length, 13);
  const apart = () => { for (const a of list) for (const b of list) if (a !== b) assert.ok(dist(a, b) > (a.r + b.r) * 0.8, `chồng ${dist(a, b)}`); };
  apart();
  for (const m of list) m.place(C, C); // ép trùng đúng một điểm
  run(g, 1.5);
  apart();
  run(g, 4, () => { p.x += 7.4 * STEP; });
  for (const a of list) assert.ok(dist(a, p) < 12, `tụt lại ${dist(a, p)}`);
  run(g, 3);
  apart();
  for (const a of list) assert.ok(dist(a, p) < 9 && a.x < p.x + 0.5, `${a.x - p.x}, ${a.z - p.z}`);
  p.place(C - 50, C - 40);
  run(g, 0.5);
  for (const a of list) assert.ok(dist(a, p) < 8 && canStand(g.dungeon, a.x, a.z, a.r));
});

test('đi qua cửa rộng một ô: cả golem cũng sang được phía bên kia', () => {
  const map = openMap(), wall = 40, door = 36;
  for (let z = 0; z < map.size; z++) if (z !== door) map.cells[z * map.size + wall] = 0;
  const g = makeGame({ map, ranks: ALL });
  for (let i = 0; i < 4; i++) g.minions.summon('skeleton', C, C);
  g.minions.summon('golem', C, C);
  g.minions.warp = () => assert.fail('phải đi bộ qua cửa');
  g.player.place(toWorld(wall + 5), toWorld(door) + 5);
  run(g, 8);
  for (const m of g.minions.active) assert.ok(toCell(m.x) > wall && dist(m, g.player) < 9, `${m.name} kẹt ở ${m.x}, ${m.z}`);
});

test('đổi vùng: sang theo người chơi, về thành thì ẩn, bỏ mục tiêu cũ; clear gỡ sạch', () => {
  const g = makeGame({ ranks: ALL }), { zones, minions, player: p } = g;
  zones.town = { map: generateTown() };
  for (let i = 0; i < 4; i++) minions.summon('skeleton', p.x, p.z);
  minions.summon('golem', p.x, p.z);
  const shown = () => minions.active.filter((m) => m.rig.group.parent === g.scene).length;
  const move = (name) => { // đúng thứ tự của Zones.enter
    minions.active[0].target = g.monsters.active[0];
    minions.hide();
    zones.name = name;
    g.dungeon = zones[name].map;
    zones.rally();
    p.place(toWorld(g.dungeon.start.cx), toWorld(g.dungeon.start.cz));
    minions.regroup();
    assert.equal(minions.active.length, 5);
    for (const m of minions.active) assert.ok(canStand(g.dungeon, m.x, m.z, m.r) && dist(m, p) < 8 && !m.target && g.heroes.includes(m));
  };
  assert.equal(shown(), 5);
  for (let i = 0; i < 8; i++) minions.summon('skeleton', p.x, p.z, { life: 12 }); // Đạo Quân không theo sang vùng mới
  move('town');
  assert.equal(shown(), 0);
  minions.summon('golem', p.x, p.z);
  assert.equal(shown(), 0);
  move('dungeon');
  assert.equal(shown(), 5);
  const groups = minions.active.map((m) => m.rig.group);
  minions.clear();
  assert.deepEqual([minions.active.length, g.heroes.length], [0, 1]);
  assert.ok(groups.every((o) => o.parent === null));
});

test('hết giờ thì nổ đúng một lần, 150% sát thương người chơi trong 3 m', () => {
  const g = arena({}), foe = dummy(g, 2, 0), out = dummy(g, 0, 9), blows = [], { hitEnemy } = g.combat;
  g.combat.hitEnemy = function spy(m, source, ...rest) { const n = hitEnemy.call(this, m, source, ...rest); if (n > 110) blows.push({ m, n, source }); return n; };
  const m = g.minions.summon('skeleton', C + 1, C, { life: 2, blast: 1.5 });
  run(g, 1.8);
  assert.ok(m.alive && !blows.length);
  run(g, 3);
  assert.equal(m.alive, false);
  assert.deepEqual(blows.map((b) => b.m), [foe]);
  assert.ok(blows[0].n >= 127 && blows[0].n <= 173, `${blows[0].n}`);
  assert.equal(blows[0].source.owner, g.player);
  assert.equal(foe.byPlayer, true);
  assert.equal(out.hp, out.maxHp);
  assert.equal(g.log.shakes, 0);
  // Bị hạ sớm cũng nổ một lần; bị giải tán thì không.
  const early = g.minions.summon('skeleton', foe.x - 1, foe.z, { life: 9, blast: 1.5 });
  early.die();
  early.die();
  assert.equal(blows.length, 2);
  g.minions.summon('skeleton', foe.x - 1, foe.z, { life: 9, blast: 1.5 });
  g.minions.dismiss('skeleton');
  assert.equal(blows.length, 2);
  assert.equal(g.minions.active.length, 0);
});

test('người chơi gục: lính tan sạch và không gọi thêm được', () => {
  const g = arena();
  g.minions.summon('golem', C, C);
  g.combat.hurtHero(g.player, 1e9);
  assert.equal(g.minions.active.length, 0);
  assert.equal(g.minions.summon('golem', C, C), null);
});

test('chiêu thật: dựng xác thành lính, gọi lại golem vẫn chỉ một con, Đạo Quân đủ 8 rồi tan', () => {
  const g = arena({ ...ALL, army: 1 }), { minions } = g;
  const cast = (id) => { assert.equal(SKILLS.find((s) => s.id === id).cast(g, g.player, { x: C + 3, z: C }), undefined); run(g, 1.8); };
  g.corpses.add(C + 3, C);
  g.corpses.add(C + 3, C); // hai xác trùng đúng một điểm
  cast('warriors');
  assert.equal(minions.count('skeleton'), 2);
  assert.ok(dist(minions.active[0], minions.active[1]) > 0.7);
  cast('golem');
  cast('golem');
  assert.equal(minions.count('golem'), 1);
  cast('army');
  assert.equal(minions.active.length, 11);
  assert.equal(minions.count('skeleton'), 2);
  run(g, 12);
  assert.equal(minions.active.length, 3);
});

test('60 giây với bầy quái thật: có đánh, có bị đánh, không NaN, không kẹt tường', () => {
  for (const seed of [3, 5, 11]) {
    const g = makeGame({ seed, ranks: { warriors: 5, mages: 4, golem: 1, summon_key: 1, mages_frost: 1, golem_quake: 1, army: 1 } }), p = g.player, { minions } = g;
    p.invulnerable = true;
    p.stats.damage = 22; // chỉ số khởi đầu
    p.maxHp = p.hp = 240;
    let hurt = 0;
    const { hurtHero } = g.combat;
    g.combat.hurtHero = function spy(h, ...rest) { const n = hurtHero.call(this, h, ...rest); if (h.owner && n) hurt++; return n; };
    run(g, 60, (i) => {
      if (i % 600 === 0) {
        const room = g.monsters.rooms[(i / 600) % g.monsters.rooms.length];
        p.place(toWorld(room.cx), toWorld(room.cz));
        for (const t of ['skeleton', 'skelmage', 'golem']) while (minions.count(t) < minions.cap(t)) minions.summon(t, p.x, p.z);
        for (let k = 0; k < 5; k++) minions.summon('skeleton', p.x, p.z, { life: 6, blast: 1.5 });
      }
      minions.update(0); // hai khung hình trùng mốc thời gian
      for (const m of minions.active) {
        for (const k of ['x', 'y', 'z', 'yaw', 'hp', 'maxHp']) assert.ok(Number.isFinite(m[k]), `${m.name}.${k}`);
        assert.ok(canStand(g.dungeon, m.x, m.z, m.r), `${m.name} trong tường`);
      }
    });
    for (const m of g.monsters.active) assert.ok(Number.isFinite(m.x + m.z + m.hp));
    assert.ok(g.log.kills.length > 25, `seed ${seed}: hạ ${g.log.kills.length}`);
    assert.ok(hurt > 5, `seed ${seed}: bị đánh ${hurt}`);
  }
});

test('đạn của lính hạ boss: đạn bị dọn ngay giữa vòng lặp mà không lỗi', () => {
  const g = arena({}), p = g.player, foe = dummy(g, 2, 0);
  for (let i = 0; i < 4; i++) g.projectiles.fire({ x: foe.x, z: foe.z, yaw: 0, speed: 0, source: p, mult: 1 });
  g.enemies = () => [foe];
  g.combat.hitEnemy = () => g.projectiles.clear();
  g.projectiles.update(STEP);
  assert.equal(g.projectiles.pool.active.length, 0);
});

test('làm chậm ngắn không cắt ngắn làm chậm dài', () => {
  const g = arena({}), foe = dummy(g, 2, 0);
  foe.slowUntil = g.time + 8;
  g.combat.hitEnemy(foe, g.player, 0.1, { slow: 1.5 });
  assert.equal(foe.slowUntil, g.time + 8);
});

test('Golem đang nhảy mà lịch bị dọn (khép khe, đứng dậy trong khe): rơi xuống đất, không treo lơ lửng', () => {
  const g = makeGame({ map: openMap(), ranks: { golem: 1 } }), p = g.player;
  p.powers = new Set(['golem_leap']);
  Object.assign(g, { decals: quiet() });
  const m = g.minions.summon('golem', C + 2, C), step = (s) => {
    for (const end = g.time + s; g.time < end;) { g.time += STEP; p.stepAct(STEP); g.combat.update(); g.minions.update(STEP); }
  };
  step(1);
  assert.ok(!SKILLS.find((s) => s.id === 'golem').cast(g, p, { x: C + 8, z: C }));
  while (!(m.y > 2) && g.time < 5) step(STEP);
  assert.ok(m.y > 2, 'chưa nhảy');
  g.combat.clear();
  step(1);
  assert.equal(m.y, 0);
  assert.ok(canStand(g.dungeon, m.x, m.z, m.r));
});
