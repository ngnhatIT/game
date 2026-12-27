// Cảm giác đánh và tuyệt kỹ: lướt hai lượt, né sát nút, chuỗi hạ gục, chiêu xếp hàng, trần dừng hình, dọn dẹp giữa chừng.
import test from 'node:test';
import assert from 'node:assert/strict';
import './sim.js'; // gỡ GLB để Player dựng được trong Node
import { DEFS } from '../src/entities/defs/index.js';
import { Combat } from '../src/combat/combat.js';
import { REWARD, STREAKS, WINDOW, chain, fade, newStreak } from '../src/combat/streak.js';
import { GRAZE, Player } from '../src/entities/player.js';
import { SKILLS } from '../src/combat/skills.js';
import { C, DT, near, world } from './world.js';

assert.equal(DEFS.necromancer, undefined);
const quiet = () => new Proxy({}, { get: () => () => {} });

// Trận giả nhưng người chơi thật.
function hero(powers = [], spots = [], ranks = {}, slots = []) {
  const g = world(null, spots);
  Object.assign(g, {
    controlMode: 'click', hovered: null, decals: quiet(), debris: quiet(), scene: { add() {} }, interactAt: () => null, projectiles: { pool: { active: [] }, fire() {} },
    ui: { ...Object.fromEntries(['damageNumber', 'toast', 'showDeath', 'levelUp', 'banner'].map((k) => [k, () => {}])), dropAt: () => null },
    input: { held: new Set(), pressed: new Set(), mouse: { down: false, clicked: false }, ground: { x: C, z: C + 5 } },
  });
  g.effects = new Proxy({}, { get: (_, k) => (k === 'createAura' ? () => ({ position: { set() {} }, rotation: {} }) : k === 'telegraph' ? () => ({ cancel() {} }) : () => {}) });
  g.dungeon.start = { cx: 36, cz: 36 };
  const p = (g.player = new Player(g));
  g.heroes = [p];
  const rig = { tint: null, glow: 1, scale: 1 };
  Object.assign(p, {
    trail: quiet(),
    rig: { height: 2, group: { position: { set() {} }, rotation: {}, scale: { setScalar(s) { rig.scale = s; } } }, weaponBase: {}, weaponTip: {}, update() {}, flash() {}, reset() {}, setOutfit() {}, setTint(t) { rig.tint = t; }, setGlow(k) { rig.glow = k; } },
  });
  p.place(C, C);
  Object.assign(p.aim, g.input.ground);
  g.minions.clear = () => {};
  g.ui.chat = { event() {} };
  Object.assign(p.tree.ranks, ranks);
  slots.forEach((id, i) => { p.tree.slots[i] = id; });
  p.refreshStats();
  Object.assign(p, { hp: 1000, maxHp: 1000, energy: 100, maxEnergy: 100, powers: new Set(powers) });
  const tick = (seconds = DT) => { for (const end = g.time + seconds - 1e-9; g.time < end;) { g.time += DT; p.update(DT); g.combat.update(); g.input.pressed.clear(); } };
  return { g, p, rig, tick };
}

test('sáu ô: chuột phải là ô 5, A hoặc E là ô 6 tùy chế độ', () => {
  for (const [mode, code, slot] of [['click', 'Mouse2', 4], ['click', 'KeyA', 5], ['wasd', 'Mouse2', 4], ['wasd', 'KeyE', 5]]) {
    const { g, p, tick } = hero();
    p.tree.slots = Array(6).fill(null);
    p.tree.slots[slot] = 'cleave';
    g.controlMode = mode;
    g.input.pressed.add(code);
    tick();
    assert.equal(p.act?.skill?.id, 'cleave', `${mode} ${code}`);
  }
});

test('lướt: hai lượt, hồi từng lượt một', () => {
  const { p, tick } = hero(), { dash } = p;
  const go = () => { p.tryDash(); const on = dash.time > 0; tick(0.4); return on; };
  assert.deepEqual([go(), go(), go()], [true, true, false]);
  assert.equal(dash.charges, 0);
  tick(dash.cooldown - 0.8);
  assert.equal(dash.charges, 1);
  tick(dash.cooldown + DT);
  assert.deepEqual([dash.charges, dash.cd], [dash.max, 0]);
});

test('né sát nút: lướt lúc đòn sắp trúng thì hồi năng lượng, đòn kế mạnh hơn đúng một lần; lướt suông thì không', () => {
  const { g, p, tick } = hero([], [[0, 2]]), [m] = g.list;
  p.energy = 0;
  p.tryDash();
  assert.equal(p.energy, 0);
  tick(0.5);
  p.energy = 0;
  g.combat.strike({ type: 'circle', x: p.x, z: p.z, radius: 3 }, 0.2, m, { mult: 1 });
  p.tryDash();
  near(p.energy, GRAZE.energy);
  assert.ok(g.combat.timeScale(0.01) < 0.5);
  const hit = () => { const hp = m.hp; g.combat.hitEnemy(m, p, 1); return hp - m.hp; };
  const strong = hit();
  g.time += DT;
  near(strong / hit(), GRAZE.edge, 0.01);
  // Còn khóa thì lướt nữa không ăn thêm.
  tick(0.4);
  p.energy = 0;
  g.combat.strike({ type: 'circle', x: p.x, z: p.z, radius: 9 }, 0.2, m, { mult: 1 });
  p.dash.charges = 1;
  p.tryDash();
  assert.ok(p.energy < GRAZE.energy);
});

test('chuỗi hạ gục: lên bậc đúng mốc, đứt sau vài giây, thưởng năng lượng và máu', () => {
  const s = newStreak(), tiers = [];
  for (let i = 1; i <= 100; i++) if (chain(s, i * 0.1)) tiers.push(i);
  assert.deepEqual(tiers, STREAKS.map((t) => t.at));
  fade(s, 10 + WINDOW + 0.1);
  assert.deepEqual([s.count, s.tier], [0, 0]);
  const { p } = hero();
  Object.assign(p, { energy: 0, hp: 500 });
  for (let i = 0; i < 10; i++) p.slew({ x: C, z: C, marks: {} });
  assert.deepEqual([p.streak.count, p.streak.tier], [10, 1]);
  assert.ok(p.energy >= REWARD.energy);
  near(p.hp, 500 + 1000 * REWARD.heal, 1);
  p.die();
  assert.equal(p.streak.count, 0);
});

test('chiêu xếp hàng: bấm sớm trong lúc chiêu trước chưa xong vẫn ra, bấm quá sớm thì bỏ', () => {
  const { g, p, tick } = hero([], [], { spear: 1 }, ['cleave', 'spear']);
  g.input.pressed.add('KeyQ');
  tick();
  assert.equal(p.act.skill.id, 'cleave');
  while (p.act && p.act.windup + p.act.recover - p.act.time > 0.2) tick();
  g.input.pressed.add('KeyW');
  tick(0.3);
  assert.equal(p.act?.skill?.id, 'spear');
});

test('dừng hình có trần: mưa đòn chí mạng trong 5 giây không đứng quá một phần năm thời gian', () => {
  const c = new Combat({ time: 0 });
  let still = 0;
  for (let i = 0; i < 300; i++) { c.hitStop(0.1); if (c.timeScale(1 / 60) < 0.1) still++; }
  assert.ok(still > 5 && still < 60, `${still}/300 khung đứng hình`);
});

const ULTIMATES = ['dragon', 'demon', 'gate'];
test('tuyệt kỹ: clear, chết giữa chừng đều dọn sạch', () => {
  for (const id of ULTIMATES) for (const end of ['clear', 'die']) {
    const { g, p, rig, tick } = hero([`${id}_ride`, `${id}_walk`, `${id}_dash`], [[0, 3], [2, 4]], { [id]: 1 }, [id]);
    p.tryCast(0, true);
    assert.equal(p.act?.skill?.id, id);
    tick(1.1);
    assert.ok(g.combat.flows.length || p.demon, `${id} chưa chạy`);
    if (end === 'clear') g.combat.clear(); else p.die();
    if (end === 'die') g.combat.update();
    g.hits.length = 0;
    assert.deepEqual([g.combat.flows.length, p.demon, p.mistUntil, p.shield, p.queued], [0, null, 0, 0, null], `${id} ${end}`);
    if (end === 'die') continue;
    tick(2);
    assert.equal(g.hits.length, 0, `${id} còn đánh sau khi dọn`);
    assert.equal(p.y, 0);
    assert.deepEqual([rig.tint, rig.scale], [null, 1]);
  }
});

test('Huyết Quỷ: đòn thường thành vuốt hồi máu, hết giờ thì về dáng cũ', () => {
  const { g, p, rig, tick } = hero([], [[0, 3]], { demon: 1 }, ['demon']);
  p.tryCast(0, true);
  tick(1.2);
  assert.equal(rig.tint, 0xff1408);
  p.hp = 100;
  g.hits.length = 0;
  p.attack({ x: C, z: C + 3 });
  tick(0.4);
  near(g.hits[0].mult, 2);
  assert.ok(p.hp > 100);
  tick(11);
  assert.deepEqual([p.demon, rig.tint, rig.scale], [null, null, 1]);
});

test('Rồng Xương trúng mỗi quái một lần, Cổng Mộ kéo quái thường vào và gọi đủ lính', () => {
  let { g, tick } = hero([], [[0, 5], [0, 15], [9, 9]], { dragon: 1 }, ['dragon']);
  g.player.tryCast(0, true);
  tick(3);
  assert.deepEqual(g.list.map((m) => g.hits.filter((h) => h.m === m).length), [1, 1, 0]);
  ({ g, tick } = hero([], [[0, 10], [4, 5]], { gate: 1 }, ['gate']));
  for (let i = 0; i < 9; i++) g.corpses.add(C + i * 0.3, C + 5);
  g.player.tryCast(0, true);
  tick(6);
  assert.ok(g.list.every((m) => Math.hypot(m.x - C, m.z - C - 5) < 2.5));
  assert.deepEqual([g.minions.calls.length, g.minions.calls[0][0]], [6, 'thrall']);
});

test('quyền năng đổi hẳn cách dùng chiêu', () => {
  // Không có xác vẫn nổ được, trả bằng máu.
  let { g, p, tick } = hero(['burst_self', 'tendrils_self', 'prison_tomb', 'amplify_spread', 'decrepify_thorns'], [[0, 5]], { burst: 1 }, ['burst', 'tendrils']);
  p.tryCast(0, true);
  tick(1);
  assert.ok(p.hp < 950 && g.hits.length > 0);
  // Nguyền lây khi quái chết.
  g.list.push({ ...g.list[0], x: C + 1, z: C + 5, marks: {} });
  g.combat.expose(g.list[0], 'amplify', 0.3, 5);
  p.slew(g.list[0]);
  assert.ok(g.combat.marked(g.list[1], 'amplify'));
  // Suy Kiệt phản đòn, nhưng sang nhịp sau.
  const foe = g.list[1];
  foe.weakUntil = g.time + 5;
  const { hp } = foe;
  p.wounded(foe);
  assert.equal(foe.hp, hp);
  tick(2 * DT);
  assert.ok(foe.hp < hp);
  // Lướt của quỷ tốn máu, không tốn lượt.
  ({ p } = hero(['demon_dash']));
  p.demon = { until: 99, k: 1, feast: 0 };
  p.tryDash();
  assert.equal(p.dash.charges, 2);
  near(p.hp, 970);
  // Dưới 30% máu thì hết lướt miễn phí, không thì cả phép biến hình là bất tử.
  Object.assign(p, { hp: 290 });
  p.dash.time = 0;
  p.tryDash();
  assert.equal(p.dash.charges, 1);
  near(p.hp, 290);
});

test('phối hợp: ngục rồi thiên thạch đau hơn, Suy Kiệt cộng thương thì ghim, Tân Tinh vá lính', () => {
  const blast = (caged) => {
    const g = world(null, [[0, 5]], { meteor: 1 });
    if (caged) g.combat.expose(g.list[0], 'cage', 0, 9);
    g.cast('meteor', { x: C, z: C + 5 });
    g.run(3);
    return Math.max(...g.hits.map((h) => h.mult));
  };
  near(blast(true) / blast(false), 1.5, 0.01);
  const g = world(null, [[0, 5]], { spear: 1 });
  g.list[0].weakUntil = 9;
  g.cast('spear', { x: C, z: C + 5 });
  g.run(0.5);
  assert.ok(g.list[0].stunUntil > g.time);
  const h = world(null, [], { nova: 1 }), ally = { alive: true, x: C + 1, z: C, hp: 10, maxHp: 100 };
  h.minions.active.push(ally);
  h.cast('nova');
  h.run(1);
  near(ally.hp, 35);
});

test('mọi chiêu tung được với đủ quyền năng, không văng lỗi', async () => {
  const { POWERS } = await import('../src/loot/powers.js'), { NODES } = await import('../src/rpg/tree.js');
  for (const s of SKILLS) {
    const ranks = { [s.id]: 5, ...Object.fromEntries(Object.values(NODES).filter((n) => n.of === s.id && !n.id.endsWith('_sac')).map((n) => [n.id, 1])) };
    const { g, p, tick } = hero(POWERS.map((x) => x.id), [[0, 3], [2, 5], [-3, 6]], ranks, [s.id]);
    g.corpses.add(C, C + 4);
    p.tryCast(0, true);
    assert.equal(p.act?.skill?.id, s.id, s.id);
    tick(6);
  }
});
