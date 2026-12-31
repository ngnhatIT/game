// Phù Thủy: luật riêng của ba nguyên tố, và ba lối chơi mạnh ngang Tử Linh Sư.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hero } from './hero.js';
import { C, mults, sum } from './world.js';
import { USE, crowd, duel, horde, near } from './sim.js';
import { SKILLS_OF } from '../src/combat/skills.js';
import { ICONS } from '../src/classes/sorceress/icons.js';
import data from '../src/classes/sorceress/data.js';

const n = (id, times) => Array(times).fill(id);
const plan = (learn, order, cls = 'sorceress') => ({ learn: learn.flat(), order, slots: order, cls });
const calm = (id, use) => (s) => (s.p.buffs[id]?.until > s.g.time ? null : use(s));
const burning = ({ g, p, foes }) => (foes.filter((m) => g.combat.marked(m, 'burn')).length > (foes.length > 3 ? 2 : 0) ? foes[0] : null);
Object.assign(USE, {
  sor_bolt: crowd(2.4, 13, 1), sor_inferno: crowd(3, 7, 2), sor_wall: crowd(4, 12, 2), sor_hydra: crowd(5, 12, 1), sor_ignite: burning, sor_phoenix: crowd(5, 12, 3),
  sor_spike: crowd(2.3, 13, 1), sor_nova: near(6, 2), sor_armor: calm('sor_armor', near(5, 1)), sor_ridge: crowd(2, 10, 2), sor_orb: crowd(3.5, 11, 2), sor_blizzard: crowd(6, 12, 3),
  sor_chain: crowd(5, 12, 1), sor_static: near(6.5, 3), sor_balls: near(4, 2), sor_leap: crowd(4, 12, 2), sor_storm: near(9, 2),
});
const BUILDS = {
  fire: {
    6: plan([n('sor_bolt', 4), 'sor_bolt_wide', n('sor_ember', 2)], ['sor_bolt']),
    12: plan([n('sor_bolt', 4), 'sor_bolt_wide', n('sor_ember', 3), 'sor_wall', n('sor_melt', 3), 'sor_hydra'], ['sor_hydra', 'sor_wall', 'sor_bolt']),
    30: plan([n('sor_bolt', 4), 'sor_bolt_wide', n('sor_ember', 3), n('sor_melt', 3), n('sor_hydra', 5), 'sor_hydra_head', 'sor_ignite', 'sor_ignite_feed', n('sor_fuel', 3), n('sor_phoenix', 3), 'sor_fire_key', n('sor_temper', 3), 'sor_wall', 'sor_wall_mire'], ['sor_phoenix', 'sor_hydra', 'sor_ignite', 'sor_bolt']),
  },
  ice: {
    6: plan([n('sor_spike', 5), 'sor_spike_deep', 'sor_snowskin'], ['sor_spike']),
    12: plan([n('sor_spike', 5), 'sor_spike_deep', 'sor_nova', 'sor_armor', n('sor_brittle', 3), n('sor_ridge', 2)], ['sor_nova', 'sor_ridge', 'sor_spike', 'sor_armor']),
    30: plan([n('sor_spike', 5), 'sor_spike_deep', n('sor_nova', 1), n('sor_brittle', 3), n('sor_stillness', 3), n('sor_orb', 5), 'sor_orb_core', n('sor_blizzard', 5), 'sor_blizzard_hail', 'sor_ice_key', 'sor_armor', 'sor_armor_flow', n('sor_deepcold', 3)], ['sor_armor', 'sor_blizzard', 'sor_orb', 'sor_spike']),
  },
  storm: {
    6: plan([n('sor_chain', 5), 'sor_chain_more', 'sor_spark'], ['sor_chain']),
    12: plan([n('sor_chain', 5), 'sor_chain_loop', n('sor_spark', 3), 'sor_balls', n('sor_charge', 3)], ['sor_balls', 'sor_chain']),
    30: plan([n('sor_chain', 5), 'sor_chain_loop', n('sor_spark', 3), n('sor_charge', 3), n('sor_flux', 3), n('sor_balls', 3), 'sor_balls_leech', n('sor_leap', 5), n('sor_storm', 5), 'sor_storm_twin', 'sor_storm_key'], ['sor_storm', 'sor_leap', 'sor_balls', 'sor_chain']),
  },
};
// ==== test
const taken = (g, m) => sum(mults(g, m));
const cast = (id, { ranks = {}, powers = [], spots = [[0, 3]], seconds = 1 } = {}) => {
  const w = hero(powers, spots, { sor_bolt: 1, [id]: 1, ...ranks }, [id], 'sorceress');
  w.p.tryCast(0, true);
  w.tick(seconds);
  return w;
};

test('Băng: trúng lần đầu thì chậm, trúng tiếp thì đóng băng, tan rồi miễn 3 giây; tinh anh chỉ chậm', () => {
  const { g, p, tick } = cast('sor_spike', { spots: [[0, 3], [0.6, 3.4, { heavy: true }]], seconds: 0.45 }), [m, big] = g.list;
  assert.ok(m.slowUntil > g.time && !g.combat.marked(m, 'frozen'));
  p.energy = 100;
  p.tryCast(0, true);
  tick(0.4);
  p.tryCast(0, true);
  tick(0.4);
  assert.ok(g.combat.marked(m, 'thaw') && m.stunUntil > 0);
  assert.ok(!g.combat.marked(big, 'frozen') && !g.combat.marked(big, 'thaw') && big.slowUntil > g.time);
});

test('Dẫn Hỏa: không con nào cháy thì tàn lửa xì tắt, có con cháy thì không', () => {
  for (const [spot, hollow] of [[[0, 90], true], [[0, 3], false]]) {
    const w = hero([], [spot], { sor_bolt: 1, sor_ignite: 1 }, ['sor_ignite'], 'sorceress'), seen = [];
    w.g.sorFx = new Proxy({}, { get: (_, name) => () => { seen.push(name); } });
    w.p.tryCast(0, true);
    w.tick(0.6);
    assert.equal(seen.includes('fizzle'), hollow, `quái ở ${spot}: ${seen}`);
  }
});

test('Hỏa: Cầu Lửa đốt cháy; Bén Lửa rỉ máu rồi tắt; Dẫn Hỏa nổ xong thì hết cháy', () => {
  const { g, tick } = cast('sor_bolt', { ranks: { sor_ember: 3 } }), [m] = g.list, { hp } = m;
  assert.ok(g.combat.marked(m, 'burn'));
  tick(1);
  assert.ok(m.hp < hp);
  tick(6);
  const cold = m.hp;
  tick(2);
  assert.equal(m.hp, cold);
  const w = cast('sor_ignite', { spots: [[0, 3], [9, 9]] });
  assert.ok(taken(w.g, w.g.list[0]) > 0 && !w.g.combat.marked(w.g.list[0], 'burn'));
});

test('Trường Tĩnh Điện: gọt theo máu còn lại, có trần, tinh anh chỉ mất phần nhỏ', () => {
  const at = (hp, extra) => { const { g } = cast('sor_static', { spots: [[0, 3, { hp, maxHp: hp, ...extra }]] }); return taken(g, g.list[0]); };
  assert.ok(at(1000) > at(300));
  assert.equal(at(1e6), at(1e7));
  assert.ok(at(1000, { heavy: true }) < at(1000)); // máu nhiều hơn nữa thì cả hai cùng chạm trần
});

test('Dịch Chuyển: tới con trỏ, không chui vào tường, không quá tầm', () => {
  const w = hero([], [[0, 30]], { sor_bolt: 1, sor_chain: 1, sor_teleport: 1 }, ['sor_teleport'], 'sorceress'), { g, p, tick } = w;
  p.aim = { x: C + 6, z: C };
  Object.assign(g.input.ground ?? {}, p.aim);
  p.tryCast(0, true);
  tick(0.5);
  assert.ok(Math.hypot(p.x - C - 6, p.z - C) < 0.6, `${p.x} ${p.z}`);
  const { x, z } = p;
  p.energy = 100;
  p.book.sor_teleport.cd = 0;
  g.dungeon = { ...g.dungeon, cells: new Uint8Array(g.dungeon.size ** 2) };
  assert.equal(p.tryCast(0, true) ?? null, null);
  tick(0.5);
  assert.deepEqual([p.x, p.z], [x, z]);
});

test('Giáp Băng: có khiên, đâm lại kẻ đánh, Áo Cưới Băng nổ khi khiên vỡ', () => {
  const { g, p, tick } = cast('sor_armor', { powers: ['sor_armor_burst'], spots: [[0, 2]], seconds: 0.4 }), [m] = g.list;
  assert.ok(p.shield > 0 && p.buffs.sor_armor);
  g.combat.hurtHero(p, 1, m);
  const thorn = taken(g, m);
  assert.ok(thorn > 0);
  p.shield = 0;
  tick(0.2);
  assert.ok(taken(g, m) > thorn && !p.buffs.sor_armor);
});

test('Đòn thường chỉ hồi năng lượng khi trúng', () => {
  for (const [z, gain] of [[4, true], [30, false]]) {
    const { g, p, tick } = hero([], [[0, z]], { sor_bolt: 1 }, [], 'sorceress');
    p.stats.regen = p.regen = 0;
    p.energy = 10;
    data.strike(g, Object.assign(p, { yaw: 0 }), data.hits[0]);
    const [shot] = g.shots;
    assert.equal(typeof shot.onHit, 'function');
    if (gain) shot.onHit(g.list[0]);
    assert.equal(p.energy, gain ? 17 : 10);
  }
});

test('mỗi chiêu, nội tại, chủ chốt có biểu tượng', () => {
  for (const b of Object.values(data.layout)) for (const id of [...b.skills.map(([s]) => s), ...b.passives.map(([s]) => s), b.key[0]]) assert.match(ICONS[id] ?? '', /^<svg[^]*<\/svg>$/, id);
});

test('ba lối chơi ở cấp 6, 12, 30 mạnh ngang Tử Linh Sư, lệch không quá 30%', () => {
  const seeds = [1, 2, 3, 4], mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  // Trung bình ba nhánh của Tử Linh Sư, đo bằng các lối chơi trong balance.test.js (BALANCE=10).
  const BAR = { 6: [720, 247], 12: [1638, 516], 30: [3926, 1250] };
  const off = [];
  for (const [branch, levels] of Object.entries(BUILDS)) for (const [level, build] of Object.entries(levels)) {
    const mob = seeds.map((s) => horde(build, +level, s, { seconds: 20 })), boss = seeds.map((s) => duel(build, +level, s));
    const k = [mob, boss].map((runs, i) => mean(runs.map((r) => r.dps)) / BAR[level][i]);
    if (process.env.BALANCE) console.log(level, 'sorceress', branch, 'đàn', k[0].toFixed(2), 'boss', k[1].toFixed(2), JSON.stringify(mob[0].casts));
    if (k.some((v) => v < 0.7 || v > 1.3)) off.push(`${branch} cấp ${level}: đàn x${k[0].toFixed(2)}, boss x${k[1].toFixed(2)}`);
    assert.ok(mob.filter((r) => r.alive).length > 0 && boss.some((r) => r.won), `${branch} cấp ${level}: gục`);
  }
  assert.deepEqual(off, []);
});
