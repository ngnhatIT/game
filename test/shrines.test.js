import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { Combat } from '../src/combat/combat.js';
import { Monsters } from '../src/entities/monsters.js';
import { BOONS, SHRINES, corrupt, shrineKinds } from '../src/rpg/shrines.js';
import { Shrines } from '../src/town/shrines.js';
import { generateDungeon } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { generateWild } from '../src/world/wild.js';
import { Zones } from '../src/world/zones.js';

const noop = () => {};
const quiet = () => new Proxy({}, { get: () => noop });
const makeRig = () => ({ group: new Object3D(), height: 2, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, setOutfit: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });
const world = (c) => c * 2 + 1;

// Vùng, quái và luật thật; hình, tiếng và đồ rơi giả. Phần tương tác dựng lại theo vùng như main.js.
function makeGame() {
  const g = {
    time: 10, running: true, scene: new Scene(), rng: makeRng(3), bots: [], denied: [], toasts: [],
    audio: quiet(), particles: quiet(), camera: { shake: noop }, lighting: quiet(), projectiles: quiet(), decals: quiet(), debris: quiet(), events: quiet(),
    effects: { clear: noop, shockwave: noop, beam: noop, createAura: () => new Object3D(), telegraph: () => ({ cancel: noop }) },
    ui: { toast: (t) => g.toasts.push(t), banner: noop, damageNumber: noop, chat: { event: noop } },
    boss: { alive: false, load: noop, rig: makeRig() },
  };
  g.combat = new Combat(g);
  g.player = {
    x: 0, z: 0, alive: true, r: 0.5, hp: 10, maxHp: 200, energy: 5, maxEnergy: 120, boons: [],
    place(x, z) { Object.assign(this, { x, z }); }, bless(id) { assert.ok(BOONS[id]); this.boons.push(id); }, deny: (t) => g.denied.push(t),
  };
  g.zones = new Zones(g, 7);
  g.zones.arm({ dungeon: new Monsters(g, makeRig), wild: new Monsters(g, makeRig, { map: g.zones.wild.map, respawn: 15, apart: 26 }) });
  g.onMount = (r) => { r.site = new Shrines(g, r); };
  for (const r of [g.zones.dungeon, g.zones.wild]) g.onMount(r);
  g.go = (id) => {
    g.zones.enter(id);
    g.loot = [];
    g.drops = { spawn: (x, z, gold, item) => g.loot.push({ gold, item }), hide: noop, active: [] };
    return g.zones.current;
  };
  return g;
}

// Đặt một bàn thờ đúng loại cần thử bằng cách dời chỗ cho tới khi ra loại đó.
function shrineOf(g, kind, id = 'wild') {
  const r = g.go(id), spot = r.map.shrines[0];
  r.map.shrines = [{ ...spot }];
  while (shrineKinds(r.map)[0] !== kind) r.map.shrines[0].x++;
  r.site = new Shrines(g, r);
  return { r, at: { x: world(r.map.shrines[0].x), z: world(r.map.shrines[0].z) }, t: r.site.targets.find((o) => o.kind === 'shrine') };
}
const put = (g, type, at, dx) => g.monsters.spawn(type, at.x + dx, at.z, g.monsters.rooms[0], 1);
const clearAll = (g) => g.monsters.dismiss(() => true);

test('loại bàn thờ: tất định, không trùng trong một vùng, đủ năm loại khắp thế giới', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 4; seed++) {
    for (const [id, def] of Object.entries(REGIONS)) {
      if (id === 'town') continue;
      const map = (def.gen === 'wild' ? generateWild : generateDungeon)(seed, { ...def, region: id }), kinds = shrineKinds(map);
      assert.deepEqual(shrineKinds(map), kinds);
      assert.equal(kinds.length, map.shrines.length);
      assert.equal(new Set(kinds).size, kinds.length, id);
      kinds.forEach((k) => seen.add(k));
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(SHRINES).sort());
});

test('Quỷ: quái thường gần nhất hóa tinh anh tại chỗ, số quái của bãi không đổi', () => {
  const g = makeGame(), { at, t } = shrineOf(g, 'demon');
  clearAll(g);
  const far = put(g, 'ghoul', at, 6), near = put(g, 'cultist', at, 2), { room } = near;
  const before = [room.left, room.casters, g.monsters.active.length];
  let stopped = 0;
  near.interrupt = () => { stopped++; };
  t.use();
  assert.ok(near.elite && near.affixes.length && near.alive && !far.elite);
  assert.deepEqual([room.left, room.casters, g.monsters.active.length], before);
  assert.equal(stopped, 1, 'đòn đang ra phải bị hủy');
  assert.equal(near.target, g.player);
  delete near.interrupt;
  near.die(g.player);
  assert.equal(room.left, before[0] - 1);
  assert.deepEqual(g.player.boons, [], 'Quỷ không đè phúc lành đang có');
});

test('Quỷ: bỏ qua quái nhiệm vụ, tinh anh, xác chết và quái không có bãi', () => {
  const g = makeGame(), { at } = shrineOf(g, 'demon');
  clearAll(g);
  const quest = Object.assign(put(g, 'ghoul', at, 1), { quest: 'q1' }), champion = put(g, 'knight', at, 1.5), name = champion.name;
  const dead = Object.assign(put(g, 'ghoul', at, 2), { alive: false }), summoned = g.monsters.spawn('ghoul', at.x, at.z, null, 1);
  assert.equal(corrupt(g, at.x, at.z), null);
  const plain = put(g, 'ghoul', at, 5);
  assert.equal(corrupt(g, at.x, at.z), plain);
  assert.ok(!quest.elite && quest.quest === 'q1' && champion.name === name && !dead.elite && !summoned.elite);
});

test('Quỷ: không có quái thường nào gần thì báo và không mất lượt', () => {
  const g = makeGame(), { at, t, r } = shrineOf(g, 'demon');
  clearAll(g);
  put(g, 'ghoul', at, 60);
  t.use();
  assert.equal(g.denied.length, 1);
  assert.ok(r.site.targets.includes(t));
  const m = put(g, 'ghoul', at, 3);
  t.use();
  assert.ok(m.elite && !r.site.targets.includes(t));
});

test('Máu: đầy máu và năng lượng, dùng lại sau 120 giây, không đụng phúc lành', () => {
  const g = makeGame(), { r, t } = shrineOf(g, 'blood'), p = g.player;
  t.use();
  assert.deepEqual([p.hp, p.energy, p.boons.length], [200, 120, 0]);
  p.hp = 10;
  g.time += 119;
  t.use();
  assert.equal(p.hp, 10);
  assert.ok(!r.site.targets.includes(t));
  g.time += 1;
  assert.ok(r.site.targets.includes(t));
  t.use();
  assert.equal(p.hp, 200);
});

test('bấm dồn: phúc lành và rương chỉ nhận một lần; rương cho đồ từ Hiếm, vàng để riêng', () => {
  const g = makeGame(), { r, t } = shrineOf(g, 'fury');
  t.use();
  t.use();
  assert.deepEqual(g.player.boons, ['fury']);
  const coffer = r.site.targets.find((o) => o.kind === 'coffer');
  coffer.use();
  const n = g.loot.length;
  coffer.use();
  assert.equal(g.loot.length, n);
  assert.ok(!r.site.targets.includes(coffer));
  assert.ok(g.loot.every((d) => !(d.gold && d.item)), 'nhặt vàng sẽ xóa món đồ đi cùng');
  for (let i = 0; i < 200; i++) { r.memo = {}; coffer.use(); }
  const items = g.loot.filter((d) => d.item);
  assert.equal(items.length, 201);
  assert.ok(items.every((d) => d.item.rarity >= 2));
});

test('rời vùng rồi quay lại vẫn là đã dùng; sang vòng mới thì bật lại, kể cả khi vùng còn trên cảnh', () => {
  const g = makeGame(), { r } = shrineOf(g, 'stone');
  for (const t of r.site.targets) t.use();
  assert.deepEqual(r.site.targets, []);
  g.go('swamp');
  g.zones.flush();
  g.go('wild');
  const { site } = r, [altar, coffer] = site.list;
  assert.deepEqual(site.targets, []);
  site.update(0.016, null);
  assert.ok(!altar.aura.visible && altar.u.uGlow.value === 0 && coffer.lid.rotation.x < -1.8, 'vừa dựng lại đã tắt và mở nắp');
  g.zones.newDungeon();
  assert.equal(r.site, site, 'vùng không dựng lại');
  assert.equal(site.targets.length, 2);
  for (let i = 0; i < 120; i++) site.update(1 / 60, null);
  assert.ok(altar.aura.visible && altar.u.uGlow.value > 0.9 && coffer.lid.rotation.x > -0.05);
  for (const t of site.targets) t.use();
  assert.deepEqual(site.targets, []);
});
