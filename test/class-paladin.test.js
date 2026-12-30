// Luật riêng của Thánh Kỵ Sĩ: hào quang, chiêu có luật lạ, động tác trong GLB và cân bằng so với Tử Linh Sư.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Scene } from 'three';
import { DEFS } from '../src/entities/defs/index.js';
import look from '../src/entities/defs/paladin.js';
import { HITS } from '../src/combat/combo.js';
import { KINDS, tread } from '../src/classes/paladin/auras.js';
import { HolyFx } from '../src/classes/paladin/fx.js';
import { auraOf, auraRadius } from '../src/classes/paladin/skills.js';
import { hero } from './hero.js';
import { USE, crowd, duel, horde, near } from './sim.js';
import { C, openMap } from './world.js';

const AURAS = ['pal_fire', 'pal_might', 'pal_freeze', 'pal_conviction', 'pal_vigor', 'pal_thorns', 'pal_prayer', 'pal_redeem'];
const pal = (ranks, spots = [], slots = Object.keys(ranks).slice(0, 6), powers = []) => {
  const h = hero(powers, spots, { pal_smite: 1, ...ranks }, slots, 'paladin');
  h.g.holyFx = new Proxy({}, { get: (_, k) => { assert.ok(k in HolyFx.prototype, `HolyFx.${String(k)} không tồn tại`); return () => {}; } });
  h.cast = (id, wait = 0.7) => { h.p.tree.slots[0] = id; h.p.book[id].cd = 0; h.p.energy = 100; h.p.tryCast(0, true); assert.equal(h.p.act?.skill?.id, id); h.tick(wait); };
  return h;
};

test('hào quang: tám cái là tám mặt đất và tám vật khác nhau', () => {
  assert.deepEqual(Object.keys(KINDS).sort(), [...AURAS].sort());
  for (const part of ['make', 'step', 'ground']) assert.equal(new Set(AURAS.map((id) => KINDS[id][part])).size, 8, part);
});

test('mỗi bộ trang phục trỏ vào một hình giáp và vũ khí có thật trong GLB', () => {
  const buf = readFileSync(new URL('../public/models/paladin.glb', import.meta.url)), { nodes } = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12))), names = new Set(nodes.map((n) => n.name));
  const { suits, blades, bits } = look; // sim.js gỡ hình lớp khỏi DEFS
  assert.equal(new Set(Object.values(suits)).size, 4);
  for (const n of Object.values(suits)) assert.ok(blades[n] && names.has(`armor${n}`) && names.has(`weapon${n}`), `hình ${n}`);
  // Mười bộ là mười dáng: hai bộ chung khung thì phải khác mảnh rời, và mảnh nào cũng có thật.
  const shapes = Object.keys(suits).map((id) => `${suits[id]}:${bits[id] ?? ''}`);
  assert.equal(new Set(shapes).size, shapes.length);
  for (const x of Object.values(bits).flat()) assert.ok(names.has(`armorbit_${x}`) && names.has(`weaponbit_${x}`), `mảnh ${x}`);
});

test('hào quang hiện từ lúc lấy đà rồi nhận lại chính vật đó, không dựng cái thứ hai', () => {
  const p = {}, other = {}, early = { target: p, out: 0 }, pool = { active: [{ target: other, out: 0 }, early] };
  assert.equal(HolyFx.prototype.adopt(pool, p, { r: 9 }), early);
  assert.equal(early.r, 9);
  early.out = 0.1; // đang tắt thì phải dựng cái mới
  assert.ok(!HolyFx.prototype.adopt(pool, p, { r: 5 }));
});

test('hào quang: bật cái nào chỉ còn cái đó, bấm lại thì tắt và chỉ số về như cũ', () => {
  const { p, cast } = pal(Object.fromEntries(AURAS.map((id) => [id, 3])));
  const { regen } = p.stats;
  for (const id of AURAS) {
    cast(id);
    assert.equal(auraOf(p), id);
    assert.equal(Object.keys(p.buffs).length, 1);
  }
  cast('pal_prayer');
  assert.ok(p.stats.regen > regen);
  cast('pal_prayer');
  assert.equal(auraOf(p), null);
  assert.equal(p.stats.regen, regen);
});

test('hào quang: đổi vùng thì tự bật lại cùng chỉ số, chết thì tắt hẳn kể cả sau khi sống lại, tẩy điểm thì mất', () => {
  const { g, p, cast, tick } = pal({ pal_prayer: 3 });
  const bare = p.stats.regen;
  cast('pal_prayer');
  const lit = p.stats.regen;
  g.dungeon = { ...openMap(), start: g.dungeon.start };
  g.combat.clear();
  assert.equal(auraOf(p), null);
  tick(0.1);
  assert.equal(auraOf(p), 'pal_prayer');
  assert.equal(p.stats.regen, lit);

  p.paragon.refuse = () => false;
  p.die();
  tick(1);
  assert.equal(auraOf(p), null);
  Object.assign(p, { alive: true, hp: 500 });
  tick(1);
  assert.equal(auraOf(p), null);
  assert.equal(p.stats.regen, bare);

  cast('pal_prayer');
  p.tree.respec();
  g.combat.clear();
  tick(0.1);
  assert.equal(p.aura, null);
});

test('hào quang chỉ chạm quái trong vòng; Vòng Ấn Rộng nới vòng; Kết Tội giúp cả đồng đội', () => {
  const { g, p, cast, tick } = pal({ pal_conviction: 1 }, [[0, 6], [0, 8.3]]);
  cast('pal_conviction', 1.2);
  assert.ok(g.combat.frailty(g.list[0]) > 1.1);
  assert.equal(g.combat.frailty(g.list[1]), 1);
  p.tree.ranks.wrath_reach = 3;
  assert.ok(auraRadius(p) > 8.5);
  tick(1);
  assert.ok(g.combat.frailty(g.list[1]) > 1.1);
});

test('Cuồng Tín: giữa bầy thì chém đều, gặp một con thì dồn hết; Bảy Nhát thêm hai nhát', () => {
  const blows = (ranks, spots) => { const { g, cast } = pal(ranks, spots); cast('pal_zeal', 1.2); return g.list.map((m) => g.hits.filter((h) => h.m === m).length); };
  assert.deepEqual(blows({ pal_zeal: 1 }, [[0, 1.5]]), [5]);
  assert.deepEqual(blows({ pal_zeal: 1, pal_zeal_seven: 1 }, [[0, 1.5]]), [7]);
  assert.ok(blows({ pal_zeal: 1 }, [[0, 3], [3, 0], [0, -3], [-3, 0]]).every((n) => n >= 1));
});

test('Xung Phong: ủi quái thường theo, không ủi quái nặng, không xuyên tường; Hai Hồi Kèn chỉ cho thêm đúng một lần', () => {
  const { g, p, cast, tick } = pal({ pal_charge: 1 }, [[0, 4], [0.5, 5, { heavy: true }]], ['pal_charge'], ['pal_charge_twice']);
  p.aim.z = C + 11;
  g.input.ground.z = C + 11;
  cast('pal_charge', 1);
  assert.ok(p.z > C + 9, `mới tới ${p.z - C}`);
  assert.ok(g.list[0].z > C + 9);
  assert.equal(g.list[1].z, C + 5);
  assert.equal(p.book.pal_charge.cd, 0);
  g.input.ground.z = p.z + 5;
  p.tryCast(0, true);
  tick(1);
  assert.ok(p.book.pal_charge.cd > 4);

  const walled = pal({ pal_charge: 1 });
  for (let x = 0; x < 72; x++) walled.g.dungeon.cells[38 * 72 + x] = 0;
  walled.g.input.ground.z = C + 11;
  walled.cast('pal_charge', 1);
  assert.ok(walled.p.z < C + 5, `lọt qua tường: ${walled.p.z - C}`);
});

test('Búa Thánh quét ra xa dần; Vành Búa không bao giờ quá 4 búa', () => {
  const { g, cast } = pal({ pal_hammer: 1 }, [[0, 2], [0, 5.6]]);
  cast('pal_hammer', 3);
  const first = g.list.map((m) => g.hits.find((h) => h.m === m)?.at);
  assert.ok(first[0] < first[1], String(first));
  const { p, cast: again } = pal({ pal_hammer: 1 }, [], ['pal_hammer'], ['pal_hammer_ring']);
  for (let i = 0; i < 7; i++) again('pal_hammer', 0.4);
  assert.ok(p.orbiting.filter((f) => f.on).length <= 4);
});

test('Thánh Thuẫn có lá chắn và đánh trả; Gai Thánh trả đòn; móc không tự gọi mình vô hạn', () => {
  const { g, p, cast } = pal({ pal_shield: 1, zeal_key: 1, pal_thorns: 1 }, [[0, 2]]);
  cast('pal_shield');
  assert.ok(p.shield > 100);
  const before = g.hits.length;
  p.wounded(g.list[0]);
  assert.ok(g.hits.length > before);
  cast('pal_thorns');
  const then = g.hits.length;
  p.wounded(g.list[0]);
  assert.ok(g.hits.length > then && g.hits.length < then + 6);
});

test('Cứu Chuộc hút đúng một xác mỗi nhịp, hồi máu, năng lượng cho mình và máu cho đồng đội', () => {
  const { g, p, cast, tick } = pal({ pal_redeem: 1 });
  const mate = { x: C + 1, z: C, r: 0.5, alive: true, hp: 100, maxHp: 1000, stats: p.stats };
  g.heroes.push(mate);
  cast('pal_redeem', 0.3);
  for (let i = 0; i < 6; i++) g.corpses.add(C + 2, C + i * 0.2);
  Object.assign(p, { hp: 200, energy: 0 }); // tối đa 290
  tick(1);
  assert.equal(g.corpses.list.length, 4);
  assert.ok(p.hp > 215 && mate.hp >= 160 && p.energy >= 10);
});

test('Cứu Rỗi: đứng trong vòm mới được che, ra ngoài thì hết, khép vòm thì sạch', () => {
  const { p, cast, tick } = pal({ pal_salvation: 1 });
  cast('pal_salvation', 1);
  assert.equal(p.sum('guard'), 0.4);
  p.place(C + 9, C);
  tick(0.1);
  assert.equal(p.sum('guard'), 0);
  p.place(C, C);
  tick(0.1);
  assert.equal(p.sum('guard'), 0.4);
  tick(7);
  assert.equal(p.sum('guard'), 0);
});

test('Sứ Giả Bình Minh: mỗi đòn thường thêm một lưỡi sáng tới 9 mét, hết giờ thì thôi', () => {
  const { g, p, cast, tick } = pal({ pal_dawn: 1 }, [[0, 8]]);
  cast('pal_dawn', 1);
  g.hits.length = 0;
  p.yaw = 0;
  p.attack();
  tick(0.7);
  assert.equal(g.hits.length, 1);
  tick(12);
  assert.ok(!p.dawn && !p.buffs.pal_dawn);
});

test('GLB có đủ động tác mà chiêu gọi tới và hai bậc trang phục', () => {
  const file = readFileSync(new URL('../public/models/paladin.glb', import.meta.url)), json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  const have = new Set(json.animations.map((a) => a.name)), code = readFileSync(new URL('../src/classes/paladin/skills.js', import.meta.url), 'utf8');
  const need = new Set([...HITS.map((h) => h.clip), 'dash', ...Object.values(DEFS.paladin?.clips ?? {}), ...[...code.matchAll(/windUp\(g, p, \[[^\]]*'(\w+)'\]/g)].map((m) => m[1])]);
  assert.ok(need.size > 10);
  for (const clip of need) assert.ok(have.has(clip), `thiếu động tác ${clip}`);
  const names = json.nodes.map((n) => n.name);
  for (const part of ['body', 'armor0', 'armor3', 'weapon0', 'weapon3']) assert.ok(names.includes(part), `thiếu ${part}`);
});

// ---- Cân bằng
const n = (id, times) => Array(times).fill(id);
const plan = (learn, order, cls = 'paladin') => ({ learn: learn.flat(), order, slots: order, cls });
const off = (id, use) => (s) => (s.p.aura === id ? null : use(s));
const awake = ({ p, foes }) => (foes.length ? p : null);
Object.assign(USE, {
  pal_smite: crowd(1.5, 3.8, 1), pal_zeal: near(3.4, 1), pal_charge: crowd(3, 11, 2), pal_hammer: near(5, 1), pal_blade: crowd(4.5, 12, 3), pal_dawn: near(8, 3),
  pal_fist: crowd(3, 12, 1), pal_judge: crowd(5, 12, 3), pal_shield: near(5, 1), pal_salvation: near(5, 3),
  ...Object.fromEntries(AURAS.map((id) => [id, off(id, awake)])),
});
// Bản chép các lối của Tử Linh Sư trong balance.test.js làm mốc.
const NECRO = {
  6: [plan([n('spear', 5), 'spear_echo', 'bone_edge'], ['spear', 'cleave'], 'necromancer'), plan([n('burst', 5), 'burst_rot', 'blood_scent'], ['burst', 'cleave'], 'necromancer'), plan([n('warriors', 5), 'warriors_fury', 'cleave'], ['warriors', 'cleave'], 'necromancer')],
  12: [plan([n('spear', 5), 'spear_echo', 'cleave_wide', n('bone_edge', 3), n('bone_focus', 3)], ['spear', 'cleave'], 'necromancer'), plan([n('burst', 5), 'burst_rot', n('blood_scent', 3), 'mist', n('cleave', 3)], ['burst', 'cleave', 'mist'], 'necromancer'), plan([n('warriors', 5), 'warriors_fury', 'minion_might', 'amplify', 'mages', 'golem', 'grave_call', n('cleave', 2)], ['warriors', 'mages', 'cleave', 'amplify'], 'necromancer')],
  30: [plan([n('cleave', 4), 'cleave_wide', n('spear', 5), 'spear_echo', n('bone_edge', 3), n('bone_break', 3), n('bone_focus', 3), n('nova', 2), 'nova_brand', n('bonestorm', 5), 'bonestorm_feed', 'bone_skin', 'bone_key'], ['bonestorm', 'spear', 'nova', 'cleave'], 'necromancer'), plan([n('drain', 5), 'drain_wide', n('burst', 5), 'burst_rot', n('blood_scent', 2), n('blood_thirst', 3), n('blood_rage', 2), n('wave', 5), 'wave_corpse', 'tendrils', 'mist', 'blood_key', n('cleave', 3)], ['burst', 'drain', 'cleave', 'wave'], 'necromancer'), plan([n('warriors', 5), 'warriors_fury', n('minion_might', 3), n('amplify', 2), 'amplify_wide', n('mages', 4), n('curse_deep', 2), n('grave_call', 3), n('golem', 2), 'golem_quake', n('army', 3), 'army_long', 'summon_key', n('cleave', 2)], ['warriors', 'army', 'mages', 'cleave'], 'necromancer')],
};
const BUILDS = {
  zeal: {
    6: plan([n('pal_smite', 2), n('pal_zeal', 4), 'pal_zeal_seven'], ['pal_zeal', 'pal_smite']),
    12: plan([n('zeal_edge', 2), n('pal_zeal', 5), 'pal_zeal_seven', n('zeal_fervor', 3), n('pal_charge', 2)], ['pal_charge', 'pal_zeal', 'pal_smite']),
    30: plan([n('zeal_edge', 3), n('pal_zeal', 5), 'pal_zeal_seven', n('zeal_fervor', 3), n('zeal_weight', 2), n('pal_hammer', 5), 'pal_hammer_twin', n('pal_blade', 5), 'pal_blade_stay', n('zeal_giant', 2), n('pal_dawn', 2), 'zeal_key'], ['pal_dawn', 'pal_blade', 'pal_zeal', 'pal_hammer']),
  },
  wrath: {
    6: plan([n('pal_fire', 2), n('pal_fist', 4), 'pal_fist_more'], ['pal_fire', 'pal_fist', 'pal_smite']),
    12: plan([n('pal_fire', 4), 'pal_fire_brand', n('pal_fist', 5), 'pal_fist_more', n('wrath_oil', 2)], ['pal_fire', 'pal_fist', 'pal_smite']),
    30: plan([n('pal_fire', 5), 'pal_fire_brand', n('pal_fist', 5), 'pal_fist_more', n('wrath_oil', 3), n('wrath_storm', 3), n('wrath_anger', 3), n('pal_judge', 5), 'pal_judge_mark', 'wrath_key', n('pal_smite', 2)], ['pal_fire', 'pal_judge', 'pal_fist', 'pal_smite']),
  },
  ward: {
    6: plan([n('pal_shield', 3), 'pal_shield_bash', n('pal_smite', 3)], ['pal_shield', 'pal_smite']),
    12: plan([n('pal_shield', 4), 'pal_shield_bash', n('ward_faith', 3), 'ward_plate', 'pal_prayer', n('pal_smite', 3)], ['pal_prayer', 'pal_shield', 'pal_smite']),
    30: plan([n('pal_shield', 5), 'pal_shield_bash', n('ward_faith', 3), n('pal_prayer', 5), 'pal_prayer_full', n('ward_calm', 2), n('pal_salvation', 5), 'pal_salvation_rise', 'ward_key', n('pal_smite', 4), 'pal_smite_long', n('zeal_edge', 2)], ['pal_prayer', 'pal_salvation', 'pal_shield', 'pal_smite']),
  },
};
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length, SEEDS = [1, 2, 3, 4];
const trial = (build, level) => {
  const h = SEEDS.map((s) => horde(build, level, s, { seconds: 20 })), d = SEEDS.map((s) => duel(build, level, s));
  return { horde: mean(h.map((r) => r.dps)), duel: mean(d.map((r) => r.dps)), alive: h.filter((r) => r.alive).length, won: d.filter((r) => r.won).length, casts: h[0].casts };
};

for (const level of [6, 12, 30]) {
  test(`cân bằng cấp ${level}: ba lối ngang Tử Linh Sư, lệch không quá 30%`, () => {
    const base = NECRO[level].map((b) => trial(b, level)), bar = { horde: mean(base.map((r) => r.horde)), duel: mean(base.map((r) => r.duel)) }, off = [];
    for (const name in BUILDS) {
      const r = trial(BUILDS[name][level], level), k = { horde: r.horde / bar.horde, duel: r.duel / bar.duel };
      if (process.env.BALANCE) console.log(level, name, 'đàn', k.horde.toFixed(2), 'boss', k.duel.toFixed(2), 'sống', r.alive, 'thắng', r.won, JSON.stringify(r.casts));
      if (r.alive < 3 || r.won < 3) off.push(`${name}: sống ${r.alive}/4, thắng ${r.won}/4`);
      for (const fight in k) if (k[fight] < 0.7 || k[fight] > 1.3) off.push(`${name} ${fight} x${k[fight].toFixed(2)}`);
    }
    assert.deepEqual(off, []);
  });
}

test('Dấu chân Cường Kiện: đứng yên có sẵn sau lưng, đi thì in thêm, dịch chuyển thì rải lại', () => {
  const a = { x: 0, z: 0, yaw: 0 }, first = tread(null, a), n = first.length;
  assert.ok(first.every((s) => s[5] < 0), 'cả hàng nằm sau lưng');
  assert.equal(tread(first, a), first, 'đứng yên không in thêm');
  let trail = first;
  for (let i = 0; i < 200; i++) { a.z += 0.1; trail = tread(trail, a); assert.equal(trail.length, n); }
  for (let i = 1; i < n; i++) {
    const gap = trail[i - 1][5] - trail[i][5];
    assert.ok(gap > 0.6 && gap < 2, `bước đều, đây là ${gap}`);
    assert.notEqual(trail[i][3], trail[i - 1][3], 'hai chân thay phiên');
  }
  a.x = 50;
  assert.ok(tread(trail, a).every((s) => Math.abs(s[0] - 50) < 1), 'tới chỗ mới thì rải lại từ đầu');
});

test('dấu đất: có trần số lượng, tan hết hạn, và không tính vào số chiêu đang hiện', () => {
  const game = { particles: { emit() {} }, dungeon: {}, player: { x: 0, z: 0 } };
  const fx = new HolyFx(game, new Scene());
  const rock = { x: 0, z: 0 };
  for (let i = 0; i < 40; i++) { fx.crater(i, 0, { last: 3 }); fx.furrow(rock); rock.x += 1; fx.update(0.016, i * 0.016); }
  const trail = fx.furrows.active[0], P = trail.obj.geometry.attributes.position; // đầu rãnh không được nối về gốc bản đồ
  assert.equal(P.getX(trail.n * 2), trail.px);
  assert.ok(fx.craters.active.length <= 14 && fx.craters.active.length > 5);
  assert.ok(fx.furrows.active.length <= 5);
  assert.ok(fx.kinds.every((k) => !fx.marks.includes(k)));
  for (let i = 0; i < 40; i++) fx.update(0.1, 1 + i * 0.1);
  assert.equal(fx.craters.active.length, 0);
  fx.crater(0, 0);
  game.dungeon = {}; // sang vùng khác thì dấu cũ phải sạch
  fx.update(0.016, 6);
  assert.equal(fx.craters.active.length + fx.furrows.active.length, 0);
});
