import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { Combat } from '../src/combat/combat.js';
import { Boss } from '../src/entities/boss.js';
import { Monsters } from '../src/entities/monsters.js';
import { Den } from '../src/rpg/den.js';
import { toWorld } from '../src/world/dungeon.js';
import { Zones } from '../src/world/zones.js';

const noop = () => {};
const quiet = () => new Proxy({}, { get: () => noop });
const makeRig = () => ({ group: new Object3D(), height: 2, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, setOutfit: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });

// Zones, Monsters, Boss và Combat thật; hình, tiếng và đồng đội giả. `calls` ghi thứ tự các móc.
function makeGame() {
  const calls = [], spy = (name) => ({ clear: () => calls.push(`${name}.clear`) });
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(3), calls, bots: [], toasts: [],
    audio: quiet(), particles: quiet(), camera: { shake: noop }, lighting: quiet(), projectiles: spy('projectiles'),
    effects: { ...quiet(), clear: noop, createAura: () => new Object3D(), shockwave: noop, telegraph: () => ({ cancel: noop }) },
    decals: spy('decals'), debris: { clear: noop, burst: noop }, corpses: { clear: () => calls.push('corpses.clear'), add: noop }, boneFx: spy('boneFx'), bloodFx: spy('bloodFx'),
    ui: { toast: (t) => g.toasts.push(t), banner: noop, chat: { event: noop }, damageNumber: noop }, events: { clear: () => calls.push('events.clear') },
    minions: { active: [], hide: () => calls.push('minions.hide'), regroup: () => calls.push(`regroup@${g.zones.id}`) },
  };
  g.combat = new Combat(g);
  g.player = { x: 0, z: 0, alive: true, r: 0.5, tree: { points: 0 }, mistUntil: 0, guardUntil: 0, place(x, z) { this.x = x; this.z = z; } };
  g.zones = new Zones(g, 7);
  g.zones.arm({ dungeon: new Monsters(g, makeRig), wild: new Monsters(g, makeRig, { map: g.zones.wild.map, respawn: 15, apart: 26 }) });
  g.boss = new Boss(g, makeRig, g.zones.record('crypt3').map);
  g.bots = [{ alive: true, rig: makeRig(), warps: 0, loads: 0, warp() { this.warps++; }, load() { this.loads++; } }];
  g.zones.enter('town');
  return g;
}
const scenes = (g) => g.scene.children.filter((o) => o.children.length > 5).length;

test('đổi vùng trong cùng ô cảnh: giữ đủ móc của cây kỹ năng, tắt trạng thái bất tử', () => {
  const g = makeGame(), p = g.player;
  g.zones.enter('wild');
  Object.assign(p, { mistUntil: 99, guardUntil: 99, shield: 50 });
  g.calls.length = 0;
  g.zones.enter('swamp', 'gate');
  for (const c of ['corpses.clear', 'boneFx.clear', 'bloodFx.clear', 'minions.hide', 'events.clear', 'projectiles.clear', 'regroup@swamp']) assert.ok(g.calls.includes(c), c);
  assert.ok(g.calls.indexOf('minions.hide') < g.calls.indexOf('regroup@swamp'));
  assert.deepEqual([p.mistUntil, p.guardUntil, p.shield], [0, 0, 0]);
  assert.ok(!g.heroes.includes(g.bots[0]) && g.dungeon === g.zones.wild.map && g.monsters === g.zones.wild.monsters);
  assert.ok(g.zones.inWild && g.zones.id === 'swamp');
});

test('qua cổng thì hiện cạnh cổng đối ứng, cả chiều về', () => {
  const g = makeGame(), { zones, player: p } = g, by = (to) => { const e = g.dungeon.exits.find((o) => o.to === to); return Math.hypot(e.x * 2 + 1 - p.x, e.z * 2 + 1 - p.z); };
  zones.enter('wild', 'gate');
  assert.ok(by('town') < 4);
  zones.enter('swamp', 'gate');
  assert.ok(by('wild') < 4);
  zones.enter('wild', 'gate');
  assert.ok(by('swamp') < 4);
  const at = { x: p.x, z: p.z };
  zones.enter('town');
  zones.enter('wild', 'back');
  assert.deepEqual({ x: p.x, z: p.z }, at);
});

test('mỗi ô cảnh chỉ một vùng: cảnh cũ bị hủy sau khi cảnh mới đã lên hình, map cũ còn nguyên', () => {
  const g = makeGame(), { zones } = g, base = scenes(g), wildMap = zones.wild.map, disposed = [];
  zones.wild.group.traverse((o) => o.geometry?.addEventListener('dispose', () => disposed.push(o)));
  zones.enter('swamp');
  assert.equal(disposed.length, 0, 'chưa vẽ cảnh mới thì chưa được hủy cảnh cũ');
  zones.flush();
  assert.ok(disposed.length > 50);
  assert.equal(scenes(g), base);
  for (const id of ['ash', 'abbey', 'frost', 'den', 'crypt2', 'crypt3', 'wild', 'swamp', 'wild']) { zones.enter(id); zones.flush(); }
  assert.equal(scenes(g), base);
  assert.equal(zones.wild.map, wildMap);
});

test('đồ rơi ở lại đúng vùng; đồ hiếm ở tầng bất kỳ giữ Hầm Mộ cũ mở', () => {
  const g = makeGame(), { zones } = g, drop = (id, rarity) => { const d = { item: { rarity }, visual: { group: new Object3D() } }; zones.record(id).drops.pool.active.push(d); d._slot = 0; return d; };
  drop('swamp', 1);
  zones.enter('swamp');
  zones.enter('ash');
  zones.enter('swamp');
  assert.equal(g.drops.active.length, 1);
  assert.equal(zones.treasureLeft, false);
  drop('crypt2', 2);
  zones.enter('crypt3');
  assert.equal(zones.treasureLeft, true);
});

test('đồng đội xuống theo mọi tầng Hầm Mộ, không vào hang', () => {
  const g = makeGame(), [bot] = g.bots;
  g.zones.enter('crypt1');
  assert.equal(bot.warps, 0, 'tầng dựng sẵn: đồng đội đã đứng ở đó');
  g.zones.enter('crypt2', 'gate');
  assert.equal(bot.warps, 1);
  assert.ok(g.heroes.includes(bot) && !g.zones.bossHere);
  g.zones.enter('crypt3', 'gate');
  assert.ok(g.zones.bossHere && g.boss.room === g.zones.dungeon.map.boss);
  g.zones.enter('den');
  assert.ok(!g.heroes.includes(bot) && !g.zones.inWild);
});

test('sang vòng mới: sinh lại ba tầng, boss về phòng mới, quên những gì đã dùng', () => {
  const g = makeGame(), { zones } = g;
  for (const id of ['crypt2', 'crypt3', 'town']) zones.enter(id);
  const old = ['crypt1', 'crypt2', 'crypt3'].map((id) => zones.record(id).map), wild = zones.wild.map;
  zones.wild.memo.used = true;
  zones.newDungeon();
  zones.newDungeon(); // tầng 1 thế chỗ chính nó
  zones.flush();
  assert.equal(zones.dungeon.id, 'crypt1');
  assert.ok(zones.dungeon.group.parent === g.scene, 'cảnh mới không được bị hủy nhầm');
  ['crypt1', 'crypt2', 'crypt3'].forEach((id, i) => assert.notEqual(zones.record(id).map, old[i]));
  assert.equal(g.boss.room, zones.record('crypt3').map.boss);
  assert.equal(zones.wild.map, wild);
  assert.deepEqual(zones.wild.memo, {});
  assert.equal(zones.depth, 3);
});

test('quái của vùng vừa rời không còn là mục tiêu', () => {
  const g = makeGame();
  g.zones.enter('wild');
  const old = [...g.monsters.active];
  g.zones.enter('town');
  g.zones.enter('swamp');
  const now = new Set(g.monsters.active);
  assert.ok(old.every((m) => now.has(m) || !m.alive));
});

test('Hang Quỷ Đói: báo 5 con cuối, thưởng một điểm một lần, vào lại vẫn sạch, quái không hồi', () => {
  const g = makeGame(), den = new Den(g), { zones } = g;
  zones.enter('den');
  const slay = () => { for (const m of g.monsters.active) if (m.alive) { m.alive = false; m.room.left--; den.kill(m); } };
  slay();
  assert.equal(g.toasts.length, 5);
  assert.equal(g.player.tree.points, 1);
  zones.enter('wild');
  zones.enter('den', 'gate');
  assert.equal(g.monsters.active.length, 0);
  g.time = 1e4;
  g.player.x = g.player.z = -500;
  g.monsters.update(0.016);
  assert.equal(g.monsters.active.length, 0);
  zones.dungeon.map.cleared = zones.wild.map.cleared = false;
  g.monsters.load(zones.wild.map, 2);
  assert.ok(g.monsters.active.length > 0);
  slay();
  assert.equal(g.player.tree.points, 1);
});

test('dọn một bãi rồi ra vào lại: hang vẫn trống bãi đó, ngoài trời tới giờ hồi mới đầy, sang vòng thì xếp lại', () => {
  const g = makeGame(), { zones } = g;
  for (const [id, waits] of [['den', false], ['swamp', true]]) {
    zones.enter(id);
    const room = g.monsters.rooms[0], there = () => g.monsters.active.filter((m) => m.room === room).length;
    assert.ok(there() > 0);
    for (const m of g.monsters.active) if (m.room === room) { m.alive = false; room.left--; }
    room.clearedAt = g.time;
    zones.enter('wild');
    zones.enter(id);
    assert.equal(there(), 0, id);
    assert.ok(g.monsters.active.length > 0, 'bãi khác vẫn còn quái');
    g.time += 100;
    zones.enter('wild');
    zones.enter(id);
    assert.equal(there() > 0, waits, id);
  }
  zones.enter('den');
  g.monsters.load(zones.wild.map, 2);
  assert.ok(g.monsters.rooms.every((r) => r.left > 0));
});

test('leo ngược lên tầng trên: không rơi vào giữa bầy quái, số quái của bãi vẫn khớp', () => {
  const g = makeGame(), { zones, player: p } = g;
  for (const id of ['crypt1', 'crypt2', 'crypt3', 'crypt2', 'crypt1']) {
    zones.enter(id, 'gate');
    assert.ok(g.monsters.active.every((m) => Math.hypot(m.x - p.x, m.z - p.z) >= 12), id);
    for (const r of g.monsters.rooms) assert.equal(r.left, g.monsters.active.filter((m) => m.room === r && m.alive).length);
  }
});

test('việc săn ở bãi đã dọn: giết con mồi xong mới bắt đầu đếm giờ hồi', () => {
  const g = makeGame();
  g.zones.enter('wild');
  const camp = g.monsters.rooms[0];
  camp.clearedAt = -100;
  g.monsters.hunt({ id: 9, name: 'Thử', camp });
  assert.equal(camp.clearedAt, null);
});

test('vừa tới nơi thì lối đi khóa một giây, kể cả vào lại đúng chỗ cạnh cầu thang', () => {
  const g = makeGame(), { zones } = g;
  g.time = 50;
  zones.enter('crypt2', 'gate');
  assert.ok(zones.settling);
  g.time = 51;
  assert.ok(!zones.settling);
  zones.enter('town');
  g.time = 60;
  zones.enter('crypt2', 'back');
  assert.ok(zones.settling);
});

test('vào hang bằng cổng: quái đứng sát cửa không bị dọn mất', () => {
  const g = makeGame(), { zones } = g, { load } = Monsters.prototype;
  let near;
  zones.enter('wild');
  // Đặt một con ngay cửa lúc vùng vừa xếp quái xong, trước khi `enter` dọn chỗ đặt chân.
  Monsters.prototype.load = function (...a) {
    load.apply(this, a);
    const e = zones.record('den').map.exits.find((o) => o.to === 'wild');
    near = this.active.find((m) => m.alive && m.room);
    near.x = toWorld(e.x) + 4; near.z = toWorld(e.z);
  };
  try { zones.enter('den', 'gate'); } finally { Monsters.prototype.load = load; }
  assert.ok(near.alive);
});
