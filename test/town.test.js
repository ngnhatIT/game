import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GRID } from '../src/core/config.js';
import { makeRng } from '../src/core/rng.js';
import { generateTown } from '../src/world/town.js';
import { toCell, toWorld } from '../src/world/dungeon.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { Particles } from '../src/fx/particles.js';
import { Effects } from '../src/fx/effects.js';
import { Town } from '../src/town/town.js';
import { CRIES, SKY, Streets } from '../src/town/streets.js';
import { nearestTarget, nextSpot, walkSpots } from '../src/town/folk.js';

// Sân 20x20 ô, một khối nhà ở giữa và một hốc kín không đường vào.
function yard() {
  const cells = new Uint8Array(GRID * GRID), set = (x0, z0, w, h, v) => {
    for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) cells[z * GRID + x] = v;
  };
  set(10, 10, 20, 20, 1);
  set(18, 18, 4, 4, 2);
  set(40, 10, 9, 9, 1);
  return { size: GRID, cells, start: { cx: 14, cz: 26 }, portal: { x: 14, z: 12 }, npcs: [{ id: 'smith', x: 27, z: 14 }, { id: 'merchant', x: 27, z: 26 }, { id: 'seer', x: 14, z: 19 }] };
}

function fakeGame(map) {
  const scene = new THREE.Group(), group = new THREE.Group();
  const game = {
    scene, time: 0, running: true, dungeon: map,
    zones: { inTown: true, town: { map, group } },
    player: { x: toWorld(map.start.cx), z: toWorld(map.start.cz), r: 0.5, alive: true },
    audio: { play() {} },
  };
  game.particles = new Particles(scene);
  game.effects = new Effects(scene, game.particles);
  return game;
}

test('nearestTarget chọn vật gần nhất trong tầm, ngoài tầm thì null', () => {
  const a = { x: 0, z: 0 }, b = { x: 3, z: 0 };
  assert.equal(nearestTarget([a, b], 1, 0, 2.6), a);
  assert.equal(nearestTarget([a, b], 2, 0, 2.6), b);
  assert.equal(nearestTarget([a, b], 0, 2.6, 2.6), a);
  assert.equal(nearestTarget([a, b], 0, 2.7, 2.6), null);
});

test('điểm đi dạo: tới được, thoáng, cách nhau, không chắn cổng và NPC', () => {
  for (const map of [yard(), generateTown()]) for (let seed = 1; seed < 6; seed++) {
    const spots = walkSpots(map, makeRng(seed));
    assert.ok(spots.length >= 3, `chỉ có ${spots.length} điểm`);
    for (const s of spots) {
      assert.ok(canStand(map, s.x, s.z, 0.9));
      assert.ok(findPath(map, toWorld(map.start.cx), toWorld(map.start.cz), s.x, s.z, 0.4).length, 'điểm trong hốc kín');
      for (const p of [map.portal, ...map.npcs]) assert.ok(Math.hypot(toWorld(p.x) - s.x, toWorld(p.z) - s.z) >= 4.5);
      for (const o of spots) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) >= 5);
    }
  }
});

test('nextSpot không chọn chỗ đang đứng hoặc chỗ người khác đã nhắm', () => {
  const rng = makeRng(3), spots = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 20, z: 0 }];
  const me = { x: 0, z: 0, spot: null }, other = { x: 9, z: 9, spot: spots[1] };
  for (let i = 0; i < 30; i++) assert.equal(nextSpot(spots, me, [me, other], rng), spots[2]);
  assert.equal(nextSpot([spots[0]], me, [me], rng), null);
});

test('Town: đứng ô kề NPC hoặc cổng thì tương tác được đúng vật', () => {
  const map = generateTown(), town = new Town(fakeGame(map));
  assert.deepEqual(town.npcs.map((n) => n.id).sort(), ['merchant', 'seer', 'smith']);
  for (const n of town.npcs) {
    assert.ok(n.name && n.title && n.r > 0);
    assert.ok(!canStand(map, n.x, n.z, 0.1), 'đi xuyên qua được NPC');
    const hit = town.interactAt(n.x + 2, n.z);
    assert.equal(hit.kind, 'npc');
    assert.equal(hit.id, n.id);
  }
  assert.equal(town.interactAt(toWorld(map.portal.x), toWorld(map.portal.z) + 2).kind, 'portal');
  assert.equal(town.interactAt(0, 0), null);
  // Màn hình bắt đầu vẽ thành trước khi update() chạy lần đầu.
  for (const m of town.markers) assert.ok(m.group.position.x === m.npc.x && m.group.position.y > 2, 'dấu hiệu chưa đặt đúng chỗ');
});

test('Town: chạy 90 giây, dân đi lại trên đường, NPC đứng yên và quay nhìn người chơi', () => {
  const map = generateTown(), game = fakeGame(map), town = new Town(game);
  assert.ok(town.people.length <= 10 && town.people.length >= 8);
  const from = town.people.map((p) => [p.x, p.z]), walked = town.people.map(() => 0);
  const smith = town.npcs.find((n) => n.id === 'smith');
  for (let i = 0; i < 90 * 30; i++) {
    game.time += 1 / 30;
    town.update(1 / 30);
    town.people.forEach((p, k) => {
      if (p.kind !== 'npc') assert.ok(canStand(map, p.x, p.z, p.r), `người ${k} kẹt ở ô ${toCell(p.x)},${toCell(p.z)}`);
      walked[k] = Math.max(walked[k], Math.hypot(p.x - from[k][0], p.z - from[k][1]));
    });
  }
  assert.ok(walked.filter((d) => d > 5).length >= 4, `quãng đi: ${walked.map((d) => d.toFixed(1))}`);
  for (const n of town.npcs) assert.equal(walked[town.people.indexOf(n)], 0);
  assert.ok(town.people.filter((p, k) => p.kind !== 'npc' && walked[k] < 0.5).length >= 2, 'không ai đứng tán gẫu');

  for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2]]) {
    Object.assign(game.player, { x: smith.x + dx, z: smith.z + dz });
    for (let i = 0; i < 90; i++) town.update(1 / 30);
    const want = Math.atan2(dx, dz), off = Math.atan2(Math.sin(smith.yaw - want), Math.cos(smith.yaw - want));
    assert.ok(Math.abs(off) < 0.1, `lệch ${off}`);
    assert.equal(town.nearest?.id, 'smith');
  }
  game.zones.inTown = false;
  assert.equal(town.nearest, null);
});

test('Thợ Rèn gõ búa: đầu búa chạm mặt đe đúng lúc nảy tia lửa', () => {
  const map = generateTown(), game = fakeGame(map), town = new Town(game);
  const smith = town.npcs.find((n) => n.id === 'smith'), v = new THREE.Vector3();
  Object.assign(game.player, { x: smith.x + 9, z: smith.z });
  const strikes = [];
  const { emit } = game.particles;
  game.particles.emit = function (o) {
    if (Math.hypot(o.x - smith.x, o.z - smith.z) < 2) {
      smith.rig.group.updateMatrixWorld(true);
      smith.hammer.getWorldPosition(v);
      strikes.push([v.x - o.x, v.y - o.y, v.z - o.z]);
    }
    emit.call(this, o);
  };
  for (let i = 0; i < 60 * 12; i++) { game.time += 1 / 60; town.update(1 / 60); }
  assert.ok(strikes.length >= 4, `chỉ ${strikes.length} nhát`);
  for (const [x, y, z] of strikes) assert.ok(Math.hypot(x, z) < 0.06 && Math.abs(y) < 0.05, `búa lệch đe ${[x, y, z].map((n) => n.toFixed(2))}`);
});

test('chọn chuông: mỗi lần về thành chuông kêu đủ ba tiếng; chọn người gác mộ thì im', () => {
  for (const [choice, n] of [['bell', 3], ['keeper', 0]]) {
    const g = fakeGame(generateTown()), heard = [];
    g.story = { choice };
    g.audio.play = (id) => { if (id === 'chime') heard.push(g.time); };
    const town = new Town(g);
    town.chime();
    for (let i = 0; i < 480; i++) { g.time += 1 / 60; town.update(1 / 60); }
    assert.equal(heard.length, n, choice);
  }
});

test('hai lựa chọn lớn đổi dáng thành: bốn ngả bốn cảnh, lần đầu về thì mở ra đúng một lần', () => {
  const seen = new Set();
  for (const choice of ['keeper', 'bell']) for (const fate of [null, 'father', 'ferry']) {
    const map = generateTown(), game = fakeGame(map), looks = [], said = [];
    Object.assign(game.player, { hp: 1, maxHp: 90, energy: 0, maxEnergy: 100, potions: 0, energyPotions: 0 });
    Object.assign(game, { story: { choice, fate }, shop: {}, look: (x, z, then) => { looks.push([x, z]); then(); }, scenes: { say: (n, t) => said.push(t) }, combat: { heal: (p, n) => { p.hp = Math.min(p.maxHp, p.hp + n); } } });
    game.ui = { hasModal: true, toast() {}, tale: {} };
    const s = new Streets(game, game.zones.town.group, map, { x: toWorld(map.start.cx), z: toWorld(map.start.cz) - 2 });
    s.update(0.1, game.player);
    assert.equal(map.mood, undefined, 'đang mở khung thoại thì phố chưa đổi');
    game.ui.hasModal = false;
    for (let i = 0; i < 4; i++) s.update(0.1, game.player);
    assert.equal(looks.length, 1, 'chỉ mở ra một lần');
    assert.equal(said[0], CRIES[fate ?? choice].text);
    assert.equal(map.mood, SKY[choice]);
    seen.add(`${map.mood.fog}:${s.targets[0]?.name}`);
    assert.equal(game.shop.favor, choice === 'keeper' ? 0.9 : 1);
    s.welcome();
    assert.equal(game.player.potions, choice === 'bell' ? 3 : 0);
    // Vật to giữa phố không chặn mất lối tới người bán hàng, cổng ra và cổng hầm.
    for (const o of [map.exit, map.portal, map.rift]) assert.ok(findPath(map, toWorld(map.start.cx), toWorld(map.start.cz), toWorld(o.x), toWorld(o.z))?.length, `${choice} ${fate}: mất lối`);
    if (fate === 'father') { s.targets[0].use(); assert.deepEqual([game.player.hp, game.player.energy, game.player.energyPotions], [90, 100, 3]); }
  }
  assert.equal(seen.size, 6);
});
