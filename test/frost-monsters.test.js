import test from 'node:test';
import assert from 'node:assert/strict';
import { SkillTree } from '../src/rpg/tree.js';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { Combat } from '../src/combat/combat.js';
import { Projectiles } from '../src/combat/projectiles.js';
import { AFFIXES, Monsters, TYPES } from '../src/entities/monsters.js';
import { roster } from '../src/entities/packs.js';
import { Player } from '../src/entities/player.js';
import { deathReport } from '../src/ui/hints.js';
import { crawl, horde } from './sim.js';
import { C, openMap } from './world.js';

const STEP = 1 / 60;
const quiet = () => new Proxy({}, { get: () => () => {} });

// Rig giả ghi lại những gì được tô lên người.
const makeRig = () => ({
  group: new Object3D(), height: 2, dyed: null, tint: null, guard: null, update() {}, flash() {}, setGlow(k) { this.glow = k; }, setGuard(n) { this.guard = n; },
  setTint(hex) { this.tint = hex; }, setEdge(hex, k) { this.edge = k; }, dye(c) { this.dyed = c && c.getHex(); }, reset() { this.setTint(null); this.dye(null); },
});

function field(region) {
  const map = { ...openMap(), rooms: [], start: { cx: 36, cz: 36 }, region };
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(5), dungeon: map, zones: { depth: 1, dungeon: { map } }, enemyList: [],
    camera: { shake() {} }, audio: quiet(), particles: quiet(), lighting: quiet(), postfx: quiet(), drops: quiet(), debris: { burst() {} },
    effects: new Proxy({}, { get: (_, key) => (key === 'telegraph' ? () => ({ cancel() {} }) : key === 'createAura' ? () => new Object3D() : () => {}) }),
    ui: { damageNumber() {}, chat: { event() {} } }, actions: {},
  };
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  g.projectiles = new Projectiles(g);
  // Người chơi tối giản nhưng dùng đúng luật nhiễm lạnh thật.
  const p = (g.player = Object.assign(Object.create(Player.prototype), { game: g, tree: new SkillTree(), x: C, y: 0, z: C, yaw: 0, r: 0.5, hp: 1e6, maxHp: 1e6, alive: true, chillUntil: 0, mistUntil: 0, guardUntil: 0, dash: { time: 0 }, stats: { damage: 20, armor: 0, crit: 0, critDamage: 2, speed: 0 }, rig: makeRig(), flakeAt: 0, rime: null, wounded() {}, struck() {}, sharpen: () => 1, might: () => 1 }));
  g.heroes = [p];
  g.monsters = new Monsters(g, makeRig, { map });
  g.run = (seconds, each) => {
    for (let i = 0, n = Math.round(seconds / STEP); i < n; i++) {
      g.time += STEP;
      g.enemyList = g.monsters.active.filter((m) => m.alive);
      g.monsters.update(STEP);
      g.combat.update();
      each?.();
    }
  };
  return g;
}
const guard = (g, opts) => Object.assign(g.monsters.spawn('revenant', C, C + 5, null, 1, { yaw: Math.PI, ...opts }), { affixes: [] });
const from = (m, side) => ({ x: m.x + Math.sin(m.yaw + side) * 3, z: m.z + Math.cos(m.yaw + side) * 3 });
const hit = (g, m, side, mult = 1) => { Object.assign(g.player, from(m, side)); const hp = m.hp; g.combat.hitEnemy(m, g.player, mult); return hp - m.hp; };

test('khiên băng: trước mặt chặn gần hết, sau lưng và lúc choáng thì ăn đủ', () => {
  const g = field(), m = guard(g), front = hit(g, m, 0), back = hit(g, m, Math.PI);
  assert.ok(back > 10 && front < back * 0.25, `trước ${front}, sau ${back}`);
  m.stunUntil = g.time + 1;
  assert.ok(hit(g, m, 0) > back * 0.7, 'choáng rồi mà khiên vẫn đỡ');
});

test('khiên băng: nứt từng nấc rồi vỡ, vỡ thì khựng và hở sườn có hạn, kể cả tinh anh', () => {
  for (const elite of [false, true]) {
    const g = field(), m = guard(g, { elite }), seen = new Set([m.rig.guard]);
    m.hp = m.maxHp = 1e5;
    m.target = g.player;
    for (let i = 0; i < 400 && m.shield; i++) { hit(g, m, 0, 0.5); seen.add(m.rig.guard); }
    assert.deepEqual([...seen], [3, 2, 1, 0]);
    assert.ok(m.stunUntil > g.time + 1 && m.vulnerable > 1);
    assert.ok(hit(g, m, 0) > 15, 'vỡ khiên rồi mà vẫn đỡ');
    g.run(5);
    assert.equal(m.vulnerable, 1);
    assert.equal(m.shield, 0);
  }
});

test('khiên băng: đòn chí mạng bị đỡ thì không làm choáng, kiếp sau khiên lành', () => {
  const g = field(), m = guard(g);
  g.player.stats.crit = 1;
  hit(g, m, 0, 0.1);
  assert.equal(m.stunUntil, 0);
  hit(g, m, Math.PI, 0.1);
  assert.ok(m.stunUntil > g.time);
  m.shield = 0;
  m.spawn(C, C, null, 1);
  assert.ok(m.shield > 0 && m.rig.guard === 3);
});

test('Lữ Khách xoay chậm: chạy vòng thì lộ lưng, đứng yên thì ăn nhát quét có báo trước', () => {
  const g = field(), m = guard(g), p = g.player, strikes = [];
  m.target = p;
  const { strike } = g.combat;
  g.combat.strike = function spy(shape, delay, ...rest) { strikes.push(delay); return strike.call(this, shape, delay, ...rest); };
  let worst = 0, a = 0;
  g.run(3, () => {
    a += (7.4 / 2.8) * STEP;
    Object.assign(p, { x: m.x + Math.sin(a) * 2.8, z: m.z + Math.cos(a) * 2.8 });
    const off = Math.atan2(p.x - m.x, p.z - m.z) - m.yaw;
    worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(off), Math.cos(off))));
  });
  assert.ok(worst > 1.6, `chỉ lộ góc ${worst}`);
  const { hp } = p;
  g.run(6);
  assert.ok(strikes.length && Math.min(...strikes) > 0.9, 'vung không kịp né');
  assert.ok(p.hp < hp);
});

test('Mảnh Khóc: vỡ rồi 0,6 giây sau mới lạnh; lùi ra kịp thì không sao; tự tan thì không nổ', () => {
  for (const flee of [false, true]) {
    const g = field(), p = g.player, m = g.monsters.spawn('shard', C + 1, C, null, 1);
    m.die(p);
    g.run(0.5);
    assert.equal(p.chillUntil, 0);
    if (flee) p.x -= 3;
    g.run(0.3);
    assert.equal(p.chillUntil > g.time, !flee);
    assert.equal(p.hp, 1e6);
  }
  const g = field(), m = g.monsters.spawn('shard', C + 1, C, null, 1);
  m.die(m);
  assert.equal(g.combat.strikes.length, 0);
});

test('nhiễm lạnh: chậm có trần, không cộng dồn, hết theo giờ, lướt qua thì miễn, đổi vùng hoặc chết thì dứt', () => {
  const g = field(), p = g.player, full = p.pace;
  for (let i = 0; i < 20; i++) p.chill(9);
  assert.ok(p.chillUntil <= 2.5 && p.pace > full * 0.5 && p.pace < full * 0.8);
  g.time = 2.6;
  assert.equal(p.pace, full);
  p.dash.time = 0.1;
  p.chill(1);
  assert.equal(p.pace, full);
  p.dash.time = 0;
  p.chill(1);
  assert.ok(p.pace < full);
  p.syncChill();
  assert.equal(p.rime.visible, true);
  g.combat.clear(); // zones.enter và die() đều đi qua calm()
  assert.equal(p.pace, full);
  p.syncChill();
  assert.equal(p.rime.visible, false);
});

test('sắc da theo vùng và cỡ lệch nhẹ; tinh anh to, sáng, mang màu dấu ấn; dùng lại từ pool thì sạch', () => {
  const looks = {};
  for (const region of ['swamp', 'ash', 'frost']) {
    const g = field(region), list = Array.from({ length: 24 }, (_, i) => g.monsters.spawn('ghoul', C + (i % 6), C + (i / 6), null, 1));
    looks[region] = new Set(list.map((m) => m.rig.dyed));
    assert.equal(looks[region].size, 3);
    const sizes = list.map((m) => m.rig.group.scale.x);
    assert.ok(Math.min(...sizes) >= 0.9 && Math.max(...sizes) <= 1.1 && Math.max(...sizes) - Math.min(...sizes) > 0.08);
    assert.ok(list.every((m) => m.r === TYPES.ghoul.r && m.rig.tint === null && m.rig.edge < 0.3));
    const m = list[0];
    m.spawn(C, C, null, 1, { elite: true });
    g.run(STEP);
    assert.equal(m.rig.tint, AFFIXES[m.affixes[0]].color);
    assert.ok(!looks[region].has(m.rig.dyed) && m.rig.group.scale.x > 1.25 && m.rig.glow > 1.5 && m.rig.edge > 1);
    m.spawn(C, C, null, 1);
    g.run(STEP);
    assert.ok(looks[region].has(m.rig.dyed) && m.rig.tint === null && m.rig.edge < 0.3 && m.rig.glow === 1 && m.rig.group.scale.x < 1.1);
  }
  assert.equal(new Set(Object.values(looks).flatMap((s) => [...s])).size, 9, 'hai vùng trùng sắc');
});

test('Đèo Băng Khóc gặp chắc cả hai loại mới, và gục vì chúng thì có lời khuyên riêng', () => {
  assert.ok(roster('frost').includes('revenant') && roster('frost').includes('shard'));
  const p = { potions: 0, potion: { cd: 0 }, tree: { points: 0 }, inventory: { bag: [], equipment: {} } }, tip = (type) => deathReport({ player: p }, { type, name: 'x' }).tip;
  assert.match(tip('revenant'), /khiên băng/);
  assert.match(tip('shard'), /vòng băng/);
});

// ---- Cân bằng: cùng luật và cùng biên với bốn quái mới trước đây trong balance.test.js.
const n = (id, times) => Array(times).fill(id);
const plan = (learn, order) => ({ learn: learn.flat(), order, slots: order });
const BUILDS = {
  6: [plan([n('spear', 5), 'spear_echo', 'bone_edge'], ['spear', 'cleave']), plan([n('burst', 5), 'burst_rot', 'blood_scent'], ['burst', 'cleave']), plan([n('warriors', 5), 'warriors_fury', 'cleave'], ['warriors', 'cleave'])],
  12: [plan([n('spear', 5), 'spear_echo', 'cleave_wide', n('bone_edge', 3), n('bone_focus', 3)], ['spear', 'cleave']), plan([n('burst', 5), 'burst_rot', n('blood_scent', 3), 'mist', n('cleave', 3)], ['burst', 'cleave', 'mist']), plan([n('warriors', 5), 'warriors_fury', 'minion_might', 'amplify', 'mages', 'golem', 'grave_call', n('cleave', 2)], ['warriors', 'mages', 'cleave', 'amplify'])],
};
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

test('hai quái băng trộn vào bầy: không lấn át, không vô hại, không kéo trận dài gấp đôi', () => {
  for (const level of [6, 12]) {
    const lost = {}, kills = {};
    for (const type of ['ghoul', 'revenant', 'shard']) {
      const list = BUILDS[level].flatMap((b) => [1, 2].map((seed) => horde({ ...b, alert: 0 }, level, seed, { seconds: 20, types: ['ghoul', type] })));
      lost[type] = mean(list.map((r) => r.taken / r.time));
      kills[type] = mean(list.map((r) => r.kills));
      const own = mean(list.map((r) => (r.hurtBy[type] ?? 0) / r.time));
      if (process.env.BALANCE) console.log(level, type, { lost: lost[type], own, kills: kills[type] });
      assert.ok(own > 0, `${type} cấp ${level} không gây nổi một vết xước`);
      assert.ok(lost[type] < lost.ghoul * 3.5, `${type} cấp ${level}: mất máu x${lost[type] / lost.ghoul}`);
    }
    assert.ok(kills.shard > kills.ghoul * 0.5, `cấp ${level}: Mảnh Khóc kéo trận dài`);
    assert.ok(kills.revenant > kills.ghoul * 0.25, `cấp ${level}: khiên băng thành bao cát, ${kills.revenant} so với ${kills.ghoul}`);
  }
});

test('Đèo Băng Khóc: dọn xong đúng hạn, người biết né không gục, không đòn nào quá nặng', () => {
  for (const level of [6, 12]) for (const b of BUILDS[level]) for (const seed of [level === 6 ? 1 : 2]) {
    const r = crawl(b, level, seed, { rooms: 5, region: 'frost' });
    const longest = Math.max(...r.marks.map((t, i) => t - (r.marks[i - 1] ?? 0)));
    if (process.env.BALANCE) console.log(level, b.order[0], seed, { won: r.won, longest, worst: r.worst, low: r.low });
    assert.ok(r.won, `cấp ${level} ${b.order[0]}: ${r.alive ? 'không dứt' : 'gục'}`);
    assert.ok(longest < 60 && r.worst < 0.4, `cấp ${level} ${b.order[0]}: phòng ${longest} giây, đòn ${r.worst}`);
  }
});
