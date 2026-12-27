import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, SKILLS_OF } from '../src/combat/skills.js';
import { NODES, SkillTree } from '../src/rpg/tree.js';
import { computeStats } from '../src/combat/stats.js';
import { C, world } from './world.js';

const grow = (t, ...ids) => ids.forEach((id) => assert.deepEqual(t.add(id), { ok: true }, id));

test('cây khớp danh sách chiêu: Tử Linh Sư 24 chiêu, mỗi chiêu hai nâng cấp, mỗi nhánh 4 nội tại và 1 chủ chốt', () => {
  const of = (kind) => Object.values(NODES).filter((n) => n.kind === kind);
  assert.deepEqual(of('skill').map((n) => n.id).sort(), SKILLS.map((s) => s.id).sort());
  assert.equal(SKILLS_OF.necromancer.length, 24);
  for (const s of SKILLS) assert.equal(of('upgrade').filter((n) => n.of === s.id).length, 2, s.id);
  for (const b of ['bone', 'blood', 'summon']) assert.deepEqual([of('passive'), of('key')].map((l) => l.filter((n) => n.branch === b).length), [4, 1]);
});

test('tầng mở theo điểm trong nhánh, Quét Hái cho sẵn không tính', () => {
  const t = new SkillTree();
  assert.equal(t.spent('bone'), 0);
  assert.equal(t.check('nova').ok, false);
  grow(t, 'spear', 'spear');
  assert.equal(t.add('nova').reason, 'Hết điểm kỹ năng');
  t.points = 29;
  grow(t, 'nova');
  assert.equal(t.check('mages').ok, false, 'điểm nhánh khác không tính');
  assert.equal(t.check('không có').ok, false);
  assert.equal(t.check('toString').ok, false);
});

test('nâng cấp: cần học chiêu, chỉ một trong hai', () => {
  const t = new SkillTree();
  t.points = 9;
  assert.equal(t.check('spear_split').ok, false);
  grow(t, 'spear', 'spear_split');
  assert.equal(t.check('spear_echo').ok, false);
  assert.equal(t.check('spear_split').ok, false);
});

test('học chiêu thì vào ô trống; gán chiêu đang có ở ô khác thì đổi chỗ', () => {
  const t = new SkillTree();
  grow(t, 'spear');
  assert.deepEqual(t.slots, ['cleave', 'spear', null, null, null, null]);
  assert.ok(t.assign(0, 'spear'));
  assert.deepEqual(t.slots, ['spear', 'cleave', null, null, null, null]);
  assert.equal(t.assign(0, 'golem'), false);
  assert.equal(t.assign(7, 'spear'), false);
});

test('tẩy điểm trả đủ, không sinh thêm điểm', () => {
  const t = new SkillTree();
  t.points = 31;
  grow(t, 'cleave', 'cleave_reap', 'spear', 'nova', 'warriors', 'minion_might', 'amplify');
  t.respec();
  t.respec();
  assert.deepEqual([t.points, t.ranks, t.slots], [31, { cleave: 1 }, ['cleave', null, null, null, null, null]]);
});

test('nội tại cộng vào chỉ số, máu tính theo tỉ lệ sau cùng', () => {
  const t = new SkillTree();
  Object.assign(t.ranks, { blood_vital: 3, bone_skin: 2, bone_focus: 1, mages_sac: 1, golem_sac: 1 });
  const s = computeStats({ damage: 1, armor: 20, crit: 0.12, critDamage: 1.8, maxHp: 240 }, {}, t.bonus());
  assert.deepEqual([s.armor, s.crit.toFixed(2), s.maxHp, s.energy], [40, '0.20', 324, 6]);
});

test('bậc chiêu và Hài Cốt Cộng Hưởng nhân vào sát thương; mô tả đổi theo bậc', () => {
  const g = world(null, [[1.5, 0]], { cleave: 3, bone_key: 1 });
  g.cast('cleave');
  g.run(1);
  assert.ok(Math.abs(g.hits[0].mult - 1.9 * 1.3 * 1.3) < 1e-9);
  const s = SKILLS.find((x) => x.id === 'cleave');
  assert.match(s.desc(s.nums(3)), /247%/);
});

test('xác: mỗi xác dùng một lần, gần trước, tự tan sau 12 giây', () => {
  const g = world(null, [], { blood_scent: 2 }), { corpses } = g;
  g.player.energy = 10;
  for (const d of [3, 1, 9]) corpses.add(C + d, C);
  assert.deepEqual(corpses.take(C, C, 4, 1).map((c) => c.x), [C + 1]);
  assert.equal(g.player.energy, 14);
  assert.equal(corpses.take(C, C, 4, 5).length, 1);
  assert.equal(corpses.take(C, C, 4, 5).length, 0);
  g.run(12.1);
  assert.equal(corpses.list.length, 0);
  for (let i = 0; i < 60; i++) corpses.add(i, 0);
  assert.equal(corpses.list.length, 40);
});

test('công của lính tính cho chủ; dấu ấn cộng dồn theo khóa; quái suy yếu đánh nhẹ hơn', () => {
  const g = world(null, [[1, 0]], {}), [m] = g.list, p = g.player;
  g.combat.hitEnemy(m, { owner: p, x: C, z: C, stats: p.stats }, 1);
  assert.equal(m.byPlayer, true);
  g.combat.expose(m, 'amplify', 0.25, 5);
  g.combat.expose(m, 'amplify', 0.25, 5);
  g.combat.expose(m, 'prison', 0.2, 1);
  assert.ok(Math.abs(g.combat.frailty(m) - 1.45) < 1e-9);
  g.run(2);
  assert.equal(g.combat.frailty(m), 1.25);
  g.combat.weaken(m, 0.25, 5);
  p.hp = 200;
  g.combat.hurtHero(p, 40, m);
  assert.equal(p.hp, 170);
});

test('mô tả chiêu kể thêm nâng cấp và nội tại đã học, chưa học thì để nguyên', () => {
  const t = new SkillTree();
  assert.equal(t.extras('drain'), '');
  t.ranks = { cleave: 1, drain: 1, drain_wide: 1, warriors: 1, summon_key: 1, amplify: 1, curse_deep: 2 };
  assert.match(t.extras('drain'), /^ Khát Bầy: Hút tối đa 8/);
  assert.match(t.extras('warriors'), /Chúa Tể Vong Linh: Thêm 2/);
  assert.match(t.extras('amplify'), /Lời Nguyền Ăn Sâu bậc 2:/);
  assert.equal(t.extras('cleave'), '');
});
