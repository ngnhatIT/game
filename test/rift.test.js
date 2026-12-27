// Khe Nứt: độ khó, biến số, trọn một lượt với boss thật, dọn dẹp và bản lưu. Luật thật, hình và tiếng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { Combat } from '../src/combat/combat.js';
import { Boss, activeBoss } from '../src/entities/boss.js';
import { Monsters } from '../src/entities/monsters.js';
import { BOSS_IDS, Bosses } from '../src/entities/worldBoss.js';
import { generateItem, Inventory } from '../src/loot/items.js';
import { LIMIT, MODS, Rift, TOLL, leap, spoils, toll } from '../src/rpg/rift.js';
import { toWorld } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { landing, riftMap, Zones } from '../src/world/zones.js';
import { canStand, findPath } from '../src/world/pathfinding.js';

const noop = () => {};
const quiet = () => new Proxy({}, { get: () => noop });
const makeRig = () => ({ group: new Object3D(), height: 2, shell: true, setShell(on) { this.shell = on; }, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, setOutfit: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });

function makeGame({ seed = 3, load = async () => {} } = {}) {
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(seed), bots: [], toasts: [], banners: [], enemyList: [],
    audio: quiet(), particles: quiet(), camera: { shake: noop }, lighting: quiet(), projectiles: { clear: noop, fire: noop }, decals: quiet(), debris: quiet(), corpses: quiet(), boneFx: quiet(), bloodFx: quiet(),
    effects: { clear: noop, createAura: () => new Object3D(), shockwave: noop, slash: noop, beam: noop, burn: noop, meteor: noop, boneSpikes: noop, telegraph: () => ({ cancel: noop }) },
    ui: { toast: (t) => g.toasts.push(t), banner: (t) => g.banners.push(t), damageNumber: noop, dropAt: () => null, chat: { event: noop } },
    events: { clear: noop }, minions: { active: [], hide: noop, regroup: noop }, onRelic: noop,
  };
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  g.player = {
    x: 0, z: 0, yaw: 0, alive: true, r: 0.5, hp: 1000, maxHp: 1000, energy: 50, maxEnergy: 100, gold: 0, xp: 0, mats: new Proxy({}, { get: (t, k) => t[k] ?? 0 }), stats: { regen: 0, luck: 0, armor: 0, damage: 10, crit: 0, critDamage: 1 },
    inventory: new Inventory(), tree: { points: 0, has: () => false, rank: () => 0 }, mistUntil: 0, guardUntil: 0, place(x, z) { this.x = x; this.z = z; }, refreshStats: noop, earn(n) { this.xp += n; },
  };
  g.hurt = 0;
  g.combat.hurtHero = (h, n) => { g.hurt += n; };
  g.combat.hitEnemy = () => 0;
  g.zones = new Zones(g, 7);
  g.zones.arm({ dungeon: new Monsters(g, makeRig), wild: new Monsters(g, makeRig, { map: g.zones.wild.map, respawn: 15, apart: 26 }) });
  g.boss = new Boss(g, makeRig, g.zones.record('crypt3').map);
  g.boss.alive = false;
  g.bosses = new Bosses(g, { rig: makeRig, load });
  g.rift = new Rift(g);
  g.actions = { travel: (id, arrive) => g.zones.enter(id, arrive) };
  g.onZone = () => { g.rift.moved(); g.bosses.settle(g.zones.current); };
  g.onKill = (m) => g.rift.kill(m);
  g.zones.enter('town');
  return g;
}
const start = (g, tier = 1, mod = 'glass') => { g.rift.offer[0] = mod; const r = g.rift.start(tier, mod); assert.ok(r.ok, r.reason); return g.rift.run; };
const run = (g, seconds, dt = 0.1) => { for (const end = g.time + seconds; g.time < end;) { g.time += dt; g.rift.update(dt); g.combat.update(); } };
const beat = () => new Promise((done) => setImmediate(done));
const summon = async (g) => { g.rift.run.points = g.rift.run.goal; run(g, 3); await beat(); return g.rift.run?.foe; };

test('độ khó: bảng số chốt, mỗi bậc máu x1,12 và sát thương x1,08, không bậc nào nhảy vọt', () => {
  const real = (k) => { const t = toll(k); return [t.hp * t.level, t.damage * (0.7 + 0.3 * t.level)]; };
  assert.deepEqual([1, 5, 10, 20, 30].map((k) => real(k).map((v) => Number(v.toFixed(1)))), [[1.3, 1.1], [2, 1.5], [3.6, 2.2], [11.2, 4.7], [34.8, 10.2]]);
  for (let k = 1; k < 60; k++) {
    const [a, b] = real(k), [c, d] = real(k + 1);
    assert.ok(Math.abs(c / a - 1.12) < 1e-9 && Math.abs(d / b - 1.08) < 1e-9);
    assert.ok(toll(k + 1).level > toll(k).level && toll(k + 1).crowd - toll(k).crowd <= 1);
  }
  assert.deepEqual([toll(1).crowd, toll(99).crowd], [1, 8]);
});

test('lên bậc theo giờ còn lại; thưởng tăng theo bậc, quá giờ vẫn có', () => {
  assert.deepEqual([LIMIT, LIMIT / 2, LIMIT * 0.3, 1, 0, -5].map(leap), [3, 3, 2, 1, 0, 0]);
  for (let k = 1; k < 40; k++) for (const key of ['xp', 'gold', 'gems', 'soul', 'legend']) assert.ok(spoils(k + 1)[key] >= spoils(k)[key], key);
  const late = spoils(8, {}, true), full = spoils(8);
  assert.ok(late.items && late.gold && late.xp && late.soul && late.gold < full.gold / 2 && late.xp < full.xp / 2);
});

test('biến số: ít nhất tám, thẻ nào cũng đổi cách đánh và có phần thưởng', () => {
  assert.ok(Object.keys(MODS).length >= 8);
  for (const [id, m] of Object.entries(MODS)) {
    assert.ok(m.name && m.bad && m.good && (m.kill || m.step || m.temper), id);
    assert.ok(id === 'hunted' || ['luck', 'xp', 'fill', 'gold', 'gems', 'items', 'soul'].some((k) => m[k]), `${id}: không thưởng`);
  }
});

test('bản đồ khe: vẻ nào cũng có đúng một lối về, không trụ, không rương, bãi nào cũng tới được', () => {
  for (const look of ['crypt', 'wild', 'swamp', 'ash', 'abbey', 'frost']) for (const seed of [11, 502]) {
    const map = riftMap({ seed, look, tier: 1.3, depth: 1 }), at = landing(map, map.exits[0]);
    assert.deepEqual(map.exits.map((e) => e.to), ['town'], look);
    assert.equal(map.region, 'rift', look); // độ khó của bầy hỏi đúng trường này
    assert.ok(!map.waypoint && !map.chest && !map.boss && !map.arena, look);
    assert.ok(canStand(map, at.x, at.z, 0.5), look);
    assert.ok(map.rooms.filter((r) => r.kind === 'normal' && findPath(map, at.x, at.z, toWorld(r.cx), toWorld(r.cz))?.length).length >= 6, `${look} ${seed}`);
  }
});

test('chỉ mở khi đã hạ Malgrath; bậc và thẻ phải hợp lệ', () => {
  const g = makeGame(), { rift } = g;
  g.boss.alive = true;
  assert.equal(rift.start(1, rift.offer[0]).ok, false);
  g.zones.depth = 2;
  assert.ok(rift.open);
  assert.equal(rift.start(2, rift.offer[0]).ok, false);
  assert.equal(rift.start(1, 'không có').ok, false);
  assert.equal(new Set(rift.offer).size, 3);
});

test('trọn một lượt: đầy thanh gọi boss thật, hạ boss thì thưởng và lên bậc, về thành được nhặt hộ đồ hiếm', async () => {
  const g = makeGame(), r = start(g, 1, 'oath'), { rift } = g;
  assert.equal(g.zones.id, 'rift');
  assert.ok(g.monsters.active.length > 30 && r.goal > 20 && r.goal <= 90, `${g.monsters.active.length} quái, cần ${r.goal}`);
  rift.kill(g.monsters.active.find((o) => !o.elite));
  assert.equal(r.points, 1);
  run(g, 5);
  assert.ok(Math.abs(r.time - (LIMIT - 5)) < 0.2);
  const foe = await summon(g);
  assert.ok(foe === g.bosses.here && canStand(g.dungeon, foe.x, foe.z, foe.r), 'boss đứng chỗ trống');
  assert.ok(!g.monsters.active.some((o) => o.alive && o.room), 'quái thường tan hết');
  g.player.place(foe.x + 3, foe.z);
  foe.update(0.1);
  assert.equal(activeBoss(g), foe);
  foe.die();
  rift.update(0.1);
  assert.deepEqual([r.done, rift.top, rift.best, rift.wins, rift.swift], [true, 4, 1, 1, 1]);
  const precious = g.drops.active.filter((d) => d.item?.rarity >= 2).length;
  assert.ok(precious >= 2 && g.player.xp > 0);
  g.actions.travel('town');
  assert.equal(rift.run, null);
  assert.equal(g.player.inventory.bag.filter(Boolean).length, precious);
  assert.ok(g.player.gold > 0 && g.player.mats.soul > 0 && g.toasts.some((t) => t.startsWith('Mang về')));
  assert.equal(g.zones.records.rift.drops.active.length, 0);
  g.zones.enter('wild');
  assert.ok(g.zones.id === 'wild' && g.monsters.active.every((o) => o.vulnerable === 1), 'quái ngoài khe không mang biến số');
});

test('boss gác khe mạnh dần theo bậc và chịu thẻ Thủy Tinh; không trùng boss lượt trước', async () => {
  const g = makeGame(), seen = [], stats = [];
  g.rift.top = 30;
  for (const [tier, mod] of [[1, 'oath'], [11, 'oath'], [11, 'glass']]) {
    g.rift.boss = BOSS_IDS[1];
    g.rng.pick = ((pick) => (list) => (list.includes('malgrath') && list.length === 2 ? 'malgrath' : pick.call(g.rng, list)))(makeRng(1).pick);
    seen.push(start(g, tier, mod).boss);
    const foe = await summon(g);
    stats.push([foe.maxHp, foe.power]);
    g.actions.travel('town');
    assert.ok(!foe.alive && !activeBoss(g));
  }
  assert.ok(!seen.includes(BOSS_IDS[1]));
  assert.ok(Math.abs(stats[1][0] / stats[0][0] - 1.12 ** 10) < 0.01 && Math.abs(stats[1][1] / stats[0][1] - 1.08 ** 10) < 0.01);
  assert.ok(stats[2][0] < stats[1][0] && stats[2][1] > stats[1][1]);
});

test('không tải được model boss thì Malgrath thay chỗ; rời khe lúc đang tải thì boss không hiện ở nơi khác', async (t) => {
  t.mock.method(console, 'error', noop);
  const g = makeGame({ load: async () => { throw new Error('mất mạng'); } });
  g.rift.boss = 'malgrath'; // lượt này chắc chắn không phải Malgrath
  start(g);
  await beat();
  assert.equal((await summon(g)).type, 'boss');
  g.actions.travel('town');

  let arrive;
  const h = makeGame({ load: () => new Promise((done) => { arrive = done; }) });
  h.rift.boss = 'malgrath';
  start(h);
  assert.equal(await summon(h), null);
  h.actions.travel('town');
  arrive();
  await beat();
  assert.equal(h.bosses.guest, null);
});

test('quá giờ: vẫn chơi tiếp, thưởng ít hơn, không lên bậc', async () => {
  const g = makeGame(), r = start(g);
  r.time = 0.05;
  g.rift.update(0.1);
  assert.ok(r.late && !r.done && g.rift.inside);
  (await summon(g)).die();
  g.rift.update(0.1);
  assert.deepEqual([r.done, g.rift.top, g.rift.wins], [true, 1, 0]);
  assert.ok(g.drops.active.some((d) => d.item) && g.player.xp > 0);
});

test('gục: đồng hồ chờ, đứng dậy tại chỗ, mất đúng số giây, boss giữ nguyên máu đã mất', async () => {
  const g = makeGame(), r = start(g), foe = await summon(g), { time } = r;
  g.player.place(foe.x + 3, foe.z);
  foe.update(0.1);
  foe.hp = foe.maxHp * 0.7;
  g.rift.update(0);
  g.player.alive = false;
  foe.update(0.1);
  run(g, 20);
  assert.equal(r.time, time);
  g.player.alive = true;
  g.rift.revive();
  assert.equal(r.time, time - TOLL);
  assert.ok(g.rift.inside && g.player.mistUntil > g.time && Math.abs(foe.hp / foe.maxHp - 0.7) < 0.001);
});

test('rời khe khi chưa xong phải bấm hai lần; túi đầy thì đồ hiếm gửi lại và nhận được sau', () => {
  const g = makeGame(), { inventory } = g.player;
  start(g);
  assert.deepEqual([g.rift.holds(), g.rift.holds()], [true, false]);
  g.time += 10;
  assert.equal(g.rift.holds(), true, 'lâu quá thì hỏi lại');
  while (inventory.add(generateItem(g.rng, 1, 0)));
  g.drops.spawn(g.player.x, g.player.z, 0, generateItem(g.rng, 2, 0, { slot: 'weapon', rarity: 3 }));
  g.actions.travel('town');
  assert.ok(g.rift.left.length === 1 && g.toasts.some((t) => t.startsWith('Túi đầy')));
  assert.equal(g.rift.reclaim().ok, false);
  inventory.bag[inventory.bag.findIndex(Boolean)] = null;
  assert.deepEqual([g.rift.reclaim().n, g.rift.left.length], [1, 0]);
});

test('từng biến số chạy một phút: làm đúng điều đã hứa, dọn sạch khi về thành', () => {
  const g = makeGame();
  for (const id in MODS) {
    const r = start(g, 1, id), foes = g.monsters.active.filter((m) => m.alive && !m.elite), lord = g.monsters.active.find((m) => m.elite), p = g.player;
    Object.assign(p, { energy: 50 });
    g.hurt = 0;
    const [dead, pal] = foes;
    for (const m of [dead, pal]) { m.awake = true; m.x = p.x + 1; m.z = p.z; }
    if (lord) { lord.awake = true; lord.x = p.x + 2; lord.z = p.z; }
    if (id === 'glass') assert.deepEqual([pal.vulnerable], [1.4]);
    g.rift.kill(dead);
    if (id === 'frenzy') assert.ok(pal.hastedUntil > g.time);
    if (id === 'thirst') assert.equal(p.energy, 59);
    if (id === 'brood') for (const m of foes) g.rift.kill(m);
    run(g, 3.5); // thẻ chờ ba giây đầu
    if (id === 'oath' && lord) assert.equal(pal.vulnerable, 0.35);
    if (id === 'brood') { r.points = 0; assert.ok(g.monsters.active.some((m) => !m.room)); }
    p.x = dead.x; // đứng vào chỗ con vừa chết
    run(g, 60);
    if (['still', 'sky', 'embers'].includes(id)) assert.ok(g.hurt > 0, `${id}: không ai bị đau`);
    if (id === 'thirst') assert.equal(p.energy, 0);
    if (id === 'hunted') assert.equal(g.monsters.active.filter((m) => m.room === r.band).length, 2);
    g.actions.travel('town');
    assert.equal(g.rift.luck + g.rift.xp, 1, id);
  }
});

test('bậc 1 vừa sức người vừa hạ Malgrath vòng 1: quái không vượt tầng cuối, boss không trâu hơn bản cốt truyện', async () => {
  const g = makeGame();
  start(g, 1, 'oath');
  assert.ok(toll(1).level <= REGIONS.crypt3.tier && toll(1).crowd === 1);
  const foe = await summon(g);
  assert.ok(foe.maxHp <= g.boss.maxHp && foe.power <= 1.05, `${foe.maxHp} máu, sức ${foe.power}`);
});

test('bản lưu: giữ tiến trình và đồ hiếm dưới đất, bỏ lượt đang chơi; bản cũ thiếu trường vẫn mở', () => {
  const g = makeGame();
  Object.assign(g.rift, { top: 6, best: 5, wins: 7, swift: 2 });
  start(g, 3);
  g.drops.spawn(g.player.x, g.player.z, 0, generateItem(g.rng, 2, 0, { slot: 'weapon', rarity: 2 }));
  const s = JSON.parse(JSON.stringify(g.rift.save())), b = new Rift(g);
  b.load(s);
  assert.deepEqual([b.top, b.best, b.wins, b.swift, b.left.length, b.run], [6, 5, 7, 2, 1, null]);
  assert.deepEqual(b.offer, g.rift.offer);
  b.load(undefined);
  assert.deepEqual([b.top, b.best, b.left.length], [1, 0, 0]);
});

test('quái trong khe không cộng chồng độ khó của vòng, dù được xếp lúc người chơi còn ở thành', () => {
  const g = makeGame(), pack = (region, depth) => {
    g.zones.depth = depth;
    const m = new Monsters(g, makeRig, { map: { ...g.zones.wild.map, region }, depth: region === 'rift' ? 1 : depth });
    return m.active.filter((x) => !x.elite).reduce((s, x) => s + x.maxHp / x.def.hp / x.level, 0) / m.active.filter((x) => !x.elite).length;
  };
  assert.ok(Math.abs(pack('rift', 6) - 1) < 0.05);
  assert.ok(pack('wild', 6) > 1.7); // vùng thường thì vẫn dữ lên theo vòng
});

test('Tro Nóng: lướt hay lẫn sương qua vũng lửa không tính là né sát nút', () => {
  const g = makeGame(), r = start(g, 1, 'embers'), p = g.player;
  g.combat.hurtHero = Combat.prototype.hurtHero;
  p.graze = () => { g.grazed = true; };
  p.invulnerable = true;
  r.fires.push({ type: 'circle', x: p.x, z: p.z, radius: 2, until: g.time + 9 });
  run(g, 2);
  assert.ok(!g.grazed, 'đứng trong lửa mà được thưởng né');
});

test('gần đầy thanh thì chỉ tới con quái gần nhất; khép xong giữ lại món tốt nhất để tổng kết', async () => {
  const g = makeGame(), r = start(g, 1);
  assert.equal(g.rift.trail(), null);
  r.points = r.goal - 1;
  const prey = g.rift.trail(), d = (m) => Math.hypot(m.x - g.player.x, m.z - g.player.z);
  assert.ok(prey.alive && g.monsters.active.every((m) => !m.alive || !m.room || d(m) >= d(prey)));
  const foe = await summon(g);
  assert.equal(g.rift.trail(), null);
  foe.hp = 0;
  foe.die();
  run(g, 1);
  assert.ok(r.done && r.prize.name);
  assert.equal(r.prize.rarity, Math.max(...g.drops.active.filter((o) => o.item).map((o) => o.item.rarity)));
});
