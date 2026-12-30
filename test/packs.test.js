import test from 'node:test';
import assert from 'node:assert/strict';
import { NICKNAMES, eliteName } from '../src/entities/eliteNames.js';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { canStand } from '../src/world/pathfinding.js';
import { Combat } from '../src/combat/combat.js';
import { Projectiles } from '../src/combat/projectiles.js';
import { Actor, dist } from '../src/entities/actor.js';
import { AFFIXES, Monsters, PACKS, TYPES, meleeLimit, packSize, rangedLimit, roomLevel, spread } from '../src/entities/monsters.js';
import { MIX, mixOf, raidOf, roster } from '../src/entities/packs.js';
import { MATERIALS, rollMaterials } from '../src/rpg/materials.js';
import { gainXp, xpNeed, xpOf } from '../src/rpg/level.js';
import { Drops } from '../src/loot/drops.js';
import { REGIONS } from '../src/world/regions.js';
import { Boss } from '../src/entities/boss.js';
import { createBots } from '../src/entities/bots.js';
import { Patrol, WildEvents } from '../src/rpg/events.js';

const STEP = 1 / 60;
const makeRig = () => ({
  group: new Object3D(), height: 2, update() {}, flash() {}, setGlow() {}, setTint() {}, reset() {}, setOutfit() {},
  weaponBase: new Object3D(), weaponTip: new Object3D(),
});
const quiet = () => new Proxy({}, { get: () => () => {} });

// Game thật về luật, giả về hình và tiếng.
function makeGame(seed = 5, depth = 1) {
  const map = generateDungeon(seed), log = { strikes: [], bones: 0, deaths: 0 };
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(seed), dungeon: map, zones: { depth, dungeon: { map } }, enemyList: [], heroes: [],
    camera: { shake() {} }, audio: quiet(), particles: quiet(), lighting: quiet(), postfx: quiet(),
    effects: { ...Object.fromEntries(['shockwave', 'slash', 'boneSpikes', 'beam', 'meteor'].map((k) => [k, () => {}])), telegraph: () => ({ cancel() {} }), createAura: () => new Object3D() },
    drops: { fromMonster() {}, fromBoss() {} },
    debris: { burst: () => { log.bones++; } },
    ui: { damageNumber() {}, toast() {}, banner() {}, showVictory() {}, chat: { event: (type) => { if (type === 'botDeath') log.deaths++; } } },
    actions: {}, log,
  };
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  const { strike } = g.combat;
  g.combat.strike = function spy(shape, ...rest) { log.strikes.push({ at: g.time, shape }); return strike.call(this, shape, ...rest); };
  g.projectiles = new Projectiles(g);
  const p = (g.player = new Actor(g, makeRig(), 0.5));
  p.stats = { damage: 22, armor: 20, crit: 0, critDamage: 1.8 };
  p.hp = p.maxHp = 240;
  p.die = () => { p.alive = false; };
  p.place(toWorld(map.start.cx), toWorld(map.start.cz));
  g.heroes.push(p);
  g.monsters = new Monsters(g, makeRig);
  g.monsters.load(map, depth);
  g.boss = { alive: false, engaged: false };
  g.bots = [];
  return g;
}

function run(g, seconds, each) {
  for (let i = 0, n = Math.round(seconds / STEP); i < n; i++) {
    g.time += STEP;
    g.enemyList.length = 0;
    for (const m of g.monsters.active) if (m.alive) g.enemyList.push(m);
    if (g.boss.alive && g.boss.engaged) g.enemyList.push(g.boss);
    for (const b of g.bots) b.update(STEP);
    g.monsters.update(STEP);
    g.boss.update?.(STEP);
    g.combat.update();
    g.projectiles.update(STEP);
    each?.(i);
  }
}

const roomOf = (g, pack) => g.monsters.rooms.find((r) => r.pack === pack);
const members = (g, room) => g.monsters.active.filter((m) => m.room === room);
function stage(pack, seed = 5, depth = 1) {
  const g = makeGame(seed, depth), room = roomOf(g, pack);
  g.player.place(toWorld(room.cx), toWorld(room.cz));
  return { g, room, list: members(g, room) };
}

test('mỗi phòng 10 đến 16 con, đứng được, xếp cụm, đủ 3 kiểu bầy', () => {
  for (let seed = 1; seed < 25; seed++) {
    for (const depth of [1, 6]) {
      const g = makeGame(seed * 77, depth), kinds = new Set();
      for (const r of g.monsters.rooms) {
        const list = members(g, r);
        assert.ok(list.length >= 10 && list.length <= 16, `seed ${seed}: ${list.length} con`);
        assert.equal(r.left, list.length);
        kinds.add(r.pack);
        // Xếp cụm: cả bầy gói quanh tâm bầy chứ không rải khắp phòng.
        const reach = list.reduce((sum, m) => sum + Math.hypot(m.x - r.px, m.z - r.pz), 0) / list.length;
        assert.ok(reach < 5.2, `${r.pack} tản ${reach}`);
        for (const m of list) assert.ok(canStand(g.dungeon, m.x, m.z, m.r));
      }
      assert.deepEqual([...kinds].sort(), [...mixOf()].sort());
    }
  }
});

test('tinh anh có 3 đến 4 thuộc tính khác nhau, đều có trong tên và có dấu hiệu nhìn thấy', () => {
  for (const depth of [1, 5]) {
    const elites = makeGame(9, depth).monsters.active.filter((m) => m.elite);
    assert.ok(elites.length);
    for (const m of elites) {
      assert.ok(m.affixes.length >= 3 && m.affixes.length <= 4);
      assert.equal(new Set(m.affixes).size, m.affixes.length);
      assert.ok(NICKNAMES[m.affixes[0]].some((n) => m.name.includes(n)), m.name); // phụ tố đầu nói bằng biệt danh
      for (const id of m.affixes.slice(1)) assert.ok(m.name.includes(AFFIXES[id].name));
      assert.equal(m.sigils.filter((s) => s.visible).length, m.affixes.length);
    }
  }
});

test('độ khó tăng theo hầm, không có bước nhảy lớn', () => {
  for (let depth = 1; depth < 12; depth++) {
    const k = roomLevel(40, depth + 1) / roomLevel(40, depth);
    assert.ok(k > 1 && k < 1.4, `hầm ${depth}: x${k}`);
    assert.ok(meleeLimit(depth + 1) - meleeLimit(depth) <= 1);
  }
});

test('spread chia đều vòng vây và giữ thứ tự', () => {
  const list = Array.from({ length: 8 }, (_, i) => ({ bearing: 0.1 * i }));
  spread(list);
  const angles = list.map((m) => ((m.slot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).sort((a, b) => a - b);
  for (let i = 1; i < 8; i++) assert.ok(Math.abs(angles[i] - angles[i - 1] - Math.PI / 4) < 1e-6);
});

test('bầy bao vây người chơi nhưng số con áp sát ra đòn không vượt hạn mức', () => {
  const { g, list } = stage('swarm');
  g.player.maxHp = g.player.hp = 1e9;
  let worst = 0, quadrants = 0, frames = 0;
  run(g, 14, (i) => {
    worst = Math.max(worst, list.filter((m) => m.alive && !m.heavy && m.act && m.target === g.player).length);
    if (i < 300) return;
    const q = new Set(list.filter((m) => dist(m, g.player) < 7).map((m) => (m.x > g.player.x) * 2 + (m.z > g.player.z)));
    quadrants += q.size; frames++;
  });
  assert.ok(worst > 0 && worst <= meleeLimit(1), `cùng ra đòn: ${worst}`);
  assert.ok(quadrants / frames > 3, `chỉ vây ${quadrants / frames} hướng`);
  assert.ok(g.player.hp < 1e9);
});

test('ba kiểu bầy gốc đánh khác nhau: vồ, tế lễ, hiệu lệnh', () => {
  const seen = {};
  for (const pack of mixOf()) {
    const { g, room } = stage(pack);
    g.player.maxHp = g.player.hp = 1e9;
    for (const m of g.monsters.active) m.affixes = [];
    run(g, 12);
    seen[pack] = { pounce: g.log.strikes.some((s) => s.shape.radius < 2), hex: g.log.strikes.some((s) => s.shape.type === 'circle' && s.shape.radius > 2.5), rally: room.rallyUntil > 0 };
  }
  assert.deepEqual(seen, {
    swarm: { pounce: true, hex: false, rally: false },
    ritual: { pounce: false, hex: true, rally: false },
    warband: { pounce: false, hex: false, rally: true },
  });
});

test('launch hất quái thường lên rồi rơi, choáng khi bay; tinh anh đứng yên', () => {
  const { g, list } = stage('warband');
  const m = list.find((o) => !o.heavy), knight = list.find((o) => o.type === 'knight');
  run(g, 0.5);
  m.launch(7); knight.launch(7);
  run(g, 0.1);
  assert.ok(m.y > 0.3 && m.rig.group.position.y === m.y);
  assert.equal(m.act, null);
  assert.equal(m.anim.state, 'stun');
  assert.equal(knight.y, 0);
  run(g, 1.5);
  assert.equal(m.y, 0);
});

test('shatter: chết thì rã xương một lần, xác ẩn; kiếp sau hiện lại bình thường', () => {
  const { g, list } = stage('swarm');
  const m = list.find((o) => !o.elite);
  run(g, STEP);
  m.shatter = true;
  g.combat.hitEnemy(m, g.player, 1000);
  assert.equal(m.alive, false);
  run(g, 0.2);
  assert.equal(g.log.bones, 1);
  assert.equal(m.rig.group.visible, false);
  m.spawn(g.player.x + 2, g.player.z, null, 1);
  assert.equal(m.shatter, false);
  run(g, STEP);
  assert.equal(m.rig.group.visible, true);
});

test('sống sót sau đòn thì cờ shatter không dính sang lần chết sau', () => {
  const { g, list } = stage('swarm');
  const m = list[0];
  m.shatter = true;
  m.hp = 1e6;
  g.combat.hitEnemy(m, g.player, 1);
  assert.equal(m.shatter, false);
});

test('Nổ Khi Chết báo trước rồi mới nổ', () => {
  const { g, list } = stage('warband');
  const m = list.find((o) => o.elite);
  for (const o of list) if (o !== m) o.stunUntil = 99;
  m.affixes = ['burst'];
  g.player.place(m.x + 1, m.z);
  m.die(g.player);
  run(g, 0.5);
  assert.equal(g.player.hp, 240);
  run(g, 1.2);
  assert.ok(g.player.hp < 240);
});

test('hurtHero trừ khiên trước, trả về máu mất thật; Hút Máu hồi cho quái', () => {
  const { g, list } = stage('warband'), p = g.player;
  p.stats.armor = 0;
  p.shield = 30;
  assert.equal(g.combat.hurtHero(p, 10), 0);
  assert.equal(p.hp, 240);
  assert.ok(p.shield >= 19 && p.shield <= 21);
  const before = p.shield, lost = g.combat.hurtHero(p, 50);
  assert.equal(p.shield, 0);
  assert.equal(p.hp, 240 - lost);
  assert.ok(lost + before >= 45 && lost + before <= 55);
  const m = list.find((o) => o.elite);
  m.affixes = ['leech'];
  m.hp = 100;
  g.combat.hurtHero(p, 20, m);
  assert.ok(m.hp > 100);
});

test('findPath có hạn mức mỗi khung nhưng con bị hoãn vẫn được tìm sau', () => {
  const g = makeGame(5), room = g.monsters.rooms[0];
  g.dungeon = { ...g.dungeon };
  const crowd = Array.from({ length: 20 }, () => {
    const a = new Actor(g, makeRig(), 0.45);
    a.thrifty = true;
    a.place(toWorld(room.cx), toWorld(room.cz));
    return a;
  });
  const tx = toWorld(g.dungeon.boss.cx), tz = toWorld(g.dungeon.boss.cz);
  g.time = 1;
  for (const a of crowd) a.travel(tx, tz, 5, STEP);
  const first = crowd.filter((a) => a.path.length).length;
  assert.ok(first > 0 && first <= 4, `${first} lượt trong một khung`);
  for (let i = 0; i < 12; i++) { g.time += STEP; for (const a of crowd) a.travel(tx, tz, 5, STEP); }
  assert.ok(crowd.every((a) => a.path.length));
});

test('separate tách được đám chồng nhau', () => {
  const { g, list } = stage('swarm');
  list.forEach((m, i) => { m.stunUntil = 99; m.place(g.player.x + i * 0.01, g.player.z + (i % 3) * 0.01); });
  run(g, 2);
  let min = 9;
  for (const a of list) for (const b of list) if (a !== b) min = Math.min(min, dist(a, b));
  assert.ok(min > 0.75, `còn chồng: ${min}`);
  for (const m of list) assert.ok(dist(m, g.player) > 0.8, 'quái đứng xuyên người chơi');
});

test('boss: giai đoạn II có Bánh Xe Hồn, sau chuỗi đòn thì kiệt sức và ăn đòn đau hơn', () => {
  const g = makeGame(5, 3), { boss: room } = g.dungeon;
  g.monsters.load({ ...g.dungeon, rooms: [] }, 3);
  g.player.hp = g.player.maxHp = 1e9;
  g.boss = new Boss(g, makeRig);
  g.player.place(toWorld(room.cx) + 4, toWorld(room.cz));
  const rests = { 1: 0, 2: 0 };
  let was = false;
  const watch = () => {
    const now = g.time < g.boss.tiredUntil;
    if (now && !was) rests[g.boss.phase]++;
    if (now) assert.ok(g.boss.vulnerable > 1 && !g.boss.act);
    was = now;
  };
  run(g, 25, watch);
  assert.ok(rests[1] >= 1, 'giai đoạn I không có khoảng hở');
  assert.ok(!g.log.strikes.some((s) => s.shape.length === 15));
  g.boss.hp = g.boss.maxHp * 0.4;
  g.boss.onHit();
  run(g, 45, watch);
  assert.ok(rests[2] >= 2, 'giai đoạn II không có khoảng hở');
  assert.ok(g.log.strikes.filter((s) => s.shape.length === 15).length >= 16);
  g.boss.launch(9);
  assert.equal(g.boss.y, 0);
});

test('bot theo người chơi, tham chiến và không chết liên tục', () => {
  let deaths = 0, kills = 0;
  for (const seed of [3, 5, 11]) {
    const { g, list } = stage('swarm', seed);
    g.player.hp = g.player.maxHp = 1e9;
    g.bots = createBots(g, makeRig);
    g.heroes.push(...g.bots);
    for (const b of g.bots) b.place(g.player.x + b.slot - 1, g.player.z + 1);
    let far = 0, n = 0;
    run(g, 60, () => { for (const b of g.bots) { n++; if (dist(b, g.player) > 26) far++; } });
    assert.ok(far / n < 0.1, `seed ${seed}: đứng ngoài ${far / n}`);
    kills += list.filter((m) => !m.alive).length;
    deaths += g.log.deaths;
  }
  assert.ok(kills > 15, `chỉ hạ ${kills}`);
  assert.ok(deaths <= 4, `chết ${deaths} lần trong 3 phút`);
});

test('hết quái thì bot chạy về sát người chơi, lạc quá xa thì hiện ra bên cạnh', () => {
  const g = makeGame(5), room = g.monsters.rooms.at(-1);
  g.monsters.load({ ...g.dungeon, rooms: [] }, 1);
  g.bots = createBots(g, makeRig);
  g.heroes.push(...g.bots);
  g.player.place(toWorld(g.dungeon.start.cx) + 5, toWorld(g.dungeon.start.cz) + 5);
  run(g, 4);
  for (const b of g.bots) assert.ok(dist(b, g.player) < 6.5);
  g.player.place(toWorld(room.cx), toWorld(room.cz));
  run(g, 12);
  for (const b of g.bots) assert.ok(dist(b, g.player) < 6.5);
});

test('boss đã reset thì bot đang đánh liên tay cũng bỏ mục tiêu trong một giây', () => {
  const g = makeGame();
  for (const m of g.monsters.active) m.alive = false;
  const boss = (g.boss = new Boss(g, makeRig));
  boss.load(g.dungeon, 1);
  g.player.place(boss.x + 5, boss.z);
  g.bots = createBots(g, makeRig);
  g.heroes.push(...g.bots);
  for (const b of g.bots) b.place(boss.x + b.slot - 1, boss.z + 2.6);
  boss.engaged = true;
  boss.update = () => {};
  run(g, 3);
  assert.ok(g.bots.every((b) => b.target === boss));
  boss.engaged = false;
  g.player.alive = false;
  run(g, 1);
  assert.ok(g.bots.every((b) => b.target !== boss));
});

test('gỡ con mồi của việc bị bỏ: bãi vẫn đếm đúng để còn sinh bầy mới', () => {
  const g = makeGame(), room = g.monsters.rooms[0], before = room.left;
  g.monsters.hunt({ id: 9, name: 'Thử', camp: room });
  assert.equal(room.left, before + 1);
  g.monsters.dismiss((m) => m.quest === 9);
  assert.equal(room.left, before);
  assert.ok(!g.monsters.active.some((m) => m.quest === 9));
});

// Dùng tạm bản đồ hầm làm hoang dã: luật sự kiện không phụ thuộc hình dáng bản đồ.
function farm(kind) {
  const g = makeGame(), loot = [], xp = [];
  g.monsters.dismiss(() => true);
  for (const r of g.monsters.rooms) r.left = 1; // giữ các bãi trống trong lúc thử
  g.zones.wild = { monsters: g.monsters };
  g.drops.spawn = (...a) => loot.push(a);
  g.player.earn = (n) => xp.push(n);
  g.player.hp = g.player.maxHp = 1e9;
  const events = (g.events = new WildEvents(g));
  g.onKill = (m) => events.kill(m);
  events.start(kind);
  const slay = () => { for (const m of [...g.monsters.active]) if (m.alive) { m.byPlayer = true; m.die(g.player); } };
  return { g, events, loot, xp, slay, live: () => g.monsters.active.filter((m) => m.alive).length };
}

test('sự kiện bầy tràn: đủ ba đợt, dọn sạch thì có thưởng', () => {
  const { g, events, loot, xp, slay } = farm('horde');
  assert.equal(events.current.goal, 27);
  const young = farm('chest');
  young.g.player.level = 2;
  young.events.start('horde');
  assert.equal(young.events.current.goal, 15, 'người mới gặp bầy nhỏ hơn');
  run(g, 60, () => { events.update(STEP); slay(); });
  assert.equal(events.current, null);
  assert.equal(xp.length, 1);
  assert.ok(loot.some((a) => a[3]) && loot.some((a) => a[4]));
});

test('sự kiện rương: chưa mở thì không có quái, mở rồi hạ hết mới có đồ', () => {
  const { g, events, loot, slay, live } = farm('chest');
  run(g, 5, () => events.update(STEP));
  assert.equal(live(), 0);
  events.open();
  assert.equal(live(), 13);
  events.open();
  assert.equal(live(), 13, 'mở hai lần không gọi thêm quái');
  slay();
  assert.equal(events.current, null);
  assert.ok(loot.some((a) => a[3]?.rarity >= 2));
});

test('sự kiện boss: báo trước rồi mới trồi lên, hết giờ thì biến mất không thưởng', () => {
  const { g, events, loot, live } = farm('boss');
  run(g, 5, () => events.update(STEP));
  assert.equal(live(), 0);
  run(g, 4, () => events.update(STEP));
  assert.equal(live(), 1);
  assert.equal(events.current.foe.name, events.current.title);
  run(g, 145, () => events.update(STEP));
  assert.equal(events.current, null);
  assert.equal(live(), 0);
  assert.equal(loot.length, 0);
});

test('toán tuần tra: thật sự đi khỏi bãi đầu, chết hết thì nghỉ rồi mới có toán khác', () => {
  const { g, events, slay, live } = farm('chest');
  events.current = null;
  const patrol = new Patrol(g, g.dungeon);
  patrol.update(STEP);
  assert.equal(live(), 6);
  const { x, z } = patrol;
  g.player.alive = false; // không ai chen vào đường đi
  run(g, 25, () => patrol.update(STEP));
  assert.ok(Math.hypot(patrol.x - x, patrol.z - z) > 8);
  slay();
  run(g, 5, () => patrol.update(STEP));
  assert.equal(live(), 0);
  run(g, 60, () => patrol.update(STEP));
  assert.equal(live(), 6);
});

test('boss thế giới: thân không rộng hơn ô nên len được qua vật cản', () => {
  const { g, events } = farm('boss');
  run(g, 8, () => events.update(STEP));
  assert.ok(events.current.foe.r < 1, `bán kính ${events.current.foe.r}`);
});

test('quái bị gỡ khỏi bãi không còn là mục tiêu, giết trễ không trừ bãi hai lần', () => {
  const g = makeGame(), room = g.monsters.rooms[0], before = room.left;
  g.monsters.hunt({ id: 9, name: 'Thử', camp: room });
  const m = g.monsters.active.find((o) => o.quest === 9);
  g.monsters.dismiss((o) => o === m);
  assert.equal(m.alive, false);
  g.combat.hitEnemy(m, g.player, 1e6);
  assert.equal(room.left, before);
});

test('toán tuần tra đi tiếp khi người bị đuổi đã chạy xa', () => {
  const { g, events } = farm('chest');
  events.current = null;
  const patrol = new Patrol(g, g.dungeon);
  patrol.update(STEP);
  for (const m of patrol.team) { m.target = g.player; m.awake = false; }
  const { x, z } = patrol;
  for (let i = 0; i < 600; i++) patrol.update(STEP);
  assert.ok(Math.hypot(patrol.x - x, patrol.z - z) > 8);
});

test('dọn quái boss gọi ra: không tính là người chơi giết', () => {
  const g = makeGame();
  let kills = 0;
  g.onKill = () => kills++;
  g.monsters.summon(g.player.x, g.player.z, 1);
  g.monsters.active.find((m) => !m.room).byPlayer = true;
  g.monsters.clearSummons();
  assert.equal(kills, 0);
});

test('quái đáp gần trùng tâm anh hùng: bị đẩy nhẹ ra, không thành bước dài vô tận', () => {
  const g = makeGame(), p = g.player, m = g.monsters.active[0];
  for (const [dx, dz] of [[0, 0], [0, 1e-15], [1e-15, 0], [0, 0.2]]) {
    m.place(p.x + dx, p.z + dz);
    g.monsters.clearOf(g.dungeon, m, p);
    assert.ok(dist(m, p) > 0.05 && dist(m, p) < 0.5, `lệch ${dx}, ${dz}: ${dist(m, p)}`);
  }
});

// ---- Loại quái và bầy theo vùng

test('mọi loại quái: kinh nghiệm, đồ rơi, nguyên liệu, việc diệt đều hữu hạn và có thật', () => {
  const rng = makeRng(4), spoils = [], fake = Object.assign(Object.create(Drops.prototype), { game: { rng, player: { stats: { luck: 0 } }, zones: { depth: 1 } }, spawn: (...a) => spoils.push(a) });
  for (const [type, def] of Object.entries(TYPES)) {
    for (const elite of [false, true]) {
      const xp = xpOf({ type, elite, level: 1.7 });
      assert.ok(Number.isFinite(xp) && xp > 0, `${type}: ${xp} xp`);
      for (let i = 0; i < 60; i++) {
        const mats = rollMaterials(rng, { type, elite });
        for (const id in mats) assert.ok(MATERIALS[id] && Number.isInteger(mats[id]) && mats[id] > 0, `${type}: ${id} x${mats[id]}`);
        if (elite) assert.ok(Object.keys(mats).length, `${type} tinh anh không rơi nguyên liệu`);
        fake.fromMonster({ type, elite, level: 1.7, room: {}, x: 0, z: 0 });
      }
    }
    assert.ok(def.drop > 0 && def.drop <= 1 && def.mat[1] > 0, type);
    assert.ok(def.elite || (def.quota[0] <= def.quota[1] && def.relic.id && def.relic.name), `${type} thiếu nhiệm vụ`);
  }
  assert.ok(spoils.every(([, , gold, item, mat]) => Number.isFinite(gold) && (!item || Number.isFinite(item.value)) && (!mat || (mat.name && mat.n > 0))));
  const p = { level: 1, xp: 3, xpNext: xpNeed(1) };
  assert.equal(gainXp(p, NaN), 0);
  assert.equal(p.xp, 3);
});

test('mọi vùng đánh nhau có bầy riêng hợp lệ, không vùng nào giống vùng nào', () => {
  const seen = new Set();
  for (const id of Object.keys(REGIONS)) {
    if (id === 'town') continue;
    assert.ok(MIX[id]?.length, `${id} chưa có bầy`);
    for (const kind of MIX[id]) assert.ok(PACKS[kind], `${id}: ${kind}`);
    for (const type of [...roster(id), ...raidOf(id)]) assert.ok(TYPES[type], `${id}: ${type}`);
    const share = MIX[id].flatMap((kind) => PACKS[kind](12, { chance: () => false }).map((p) => p.type)).sort().join();
    assert.ok(!seen.has(share), `${id} trùng tỉ lệ với vùng khác`);
    seen.add(share);
  }
  assert.equal(Object.keys(MIX).length, seen.size);
});

// Bầy bất kỳ ở phòng đầu tiên của hầm thử.
function pit(pack, seed = 5, depth = 1) {
  const g = makeGame(seed, depth), room = g.monsters.rooms[0];
  g.monsters.dismiss(() => true);
  g.monsters.populate(room, pack);
  g.player.place(toWorld(room.cx), toWorld(room.cz));
  g.player.hp = g.player.maxHp = 1e9;
  return { g, room, list: members(g, room) };
}
const only = (type, pack, seed) => {
  const s = pit(pack, seed), m = s.list.find((o) => o.type === type);
  s.g.monsters.dismiss((o) => o !== m);
  m.affixes = [];
  return { ...s, m };
};

test('kiểu bầy nào cũng đủ quân, đứng được, xếp cụm', () => {
  for (const pack of Object.keys(PACKS)) {
    for (let size = 10; size <= 16; size++) assert.equal(PACKS[pack](size, makeRng(size)).length, size);
    for (let seed = 1; seed < 12; seed++) {
      const { g, room, list } = pit(pack, seed * 77, 6);
      assert.equal(list.length, packSize(room.w * room.h, 6), `${pack} seed ${seed}`);
      assert.equal(room.left, list.length);
      const reach = list.reduce((sum, m) => sum + Math.hypot(m.x - room.px, m.z - room.pz), 0) / list.length;
      assert.ok(reach < 5.2, `${pack} tản ${reach}`);
      for (const m of list) assert.ok(canStand(g.dungeon, m.x, m.z, m.r));
    }
  }
});

test('hạn mức cùng đánh giữ nguyên với mọi kiểu bầy', () => {
  for (const pack of Object.keys(PACKS)) {
    const { g, list } = pit(pack);
    let melee = 0, ranged = 0;
    run(g, 12, () => {
      const busy = list.filter((m) => m.alive && !m.elite && m.act && m.target === g.player);
      melee = Math.max(melee, busy.filter((m) => !m.def.ranged).length);
      ranged = Math.max(ranged, busy.filter((m) => m.def.ranged && !(m.type === 'wraith' && m.act.state === 'cast')).length);
    });
    assert.ok(melee <= meleeLimit(1) + (pack === 'warband' ? 2 : 0) && ranged <= rangedLimit(1) && melee + ranged > 0, `${pack}: cận ${melee}, xa ${ranged}`);
  }
});

test('xạ thủ: bắn theo đường báo trước, bị áp sát thì lùi', () => {
  const { g, m } = only('archer', 'hunt');
  g.player.place(m.x + 1.6, m.z);
  m.target = g.player;
  const near = dist(m, g.player);
  run(g, 1);
  assert.ok(dist(m, g.player) > near + 1, `chỉ lùi ${dist(m, g.player) - near}`);
  run(g, 10, () => g.player.place(m.x + 5, m.z));
  assert.ok(g.player.hp < 1e9, 'không bắn phát nào');
});

test('chó săn: vòng ra sau lưng rồi vọt theo đường thẳng qua người', () => {
  const { g, m } = only('hound', 'hunt');
  g.player.place(m.x + 5, m.z);
  g.player.yaw = Math.PI * 1.5; // nhìn thẳng vào nó
  m.target = g.player;
  let back = false;
  run(g, 6, () => { if (!back && m.act) back = Math.abs(Math.atan2(Math.sin(Math.atan2(m.x - g.player.x, m.z - g.player.z) - g.player.yaw), Math.cos(Math.atan2(m.x - g.player.x, m.z - g.player.z) - g.player.yaw))) > 1.2; });
  assert.ok(back, 'lao thẳng từ trước mặt');
  assert.ok(g.log.strikes.some((s) => s.shape.type === 'line'));
});

test('đồ tể: đập trượt thì hở sườn chịu thêm sát thương, đập trúng thì không', () => {
  for (const dodge of [true, false]) {
    const { g, m } = only('brute', 'butchery');
    g.player.place(m.x + 2.6, m.z);
    m.target = g.player;
    let open = 0;
    run(g, 5, () => {
      if (dodge && m.act) g.player.place(m.x - 5, m.z);
      open = Math.max(open, m.vulnerable);
    });
    assert.equal(open > 1, dodge, `né ${dodge}: nhân ${open}`);
    run(g, 0.1);
    m.act = null;
    run(g, 3, () => { m.stunUntil = 99; });
    assert.equal(m.vulnerable, 1, 'hở sườn mãi');
  }
});

test('oan hồn: mờ thì không trúng đòn, không bao giờ mờ quá lâu, hồi máu cho bầy', () => {
  const { g, list } = pit('haunt'), soul = list.find((m) => m.type === 'wraith');
  g.player.place(soul.x + 6, soul.z);
  soul.engage(g.player);
  let hidden = 0, longest = 0, shown = 0;
  for (const m of list) if (m.type !== 'wraith') { m.affixes = []; m.stunUntil = 99; m.maxHp = 1000; m.hp = 300; }
  run(g, 16, () => {
    if (soul.invulnerable) { hidden += STEP; assert.equal(g.combat.hitEnemy(soul, g.player, 1), 0); } else { shown += STEP; hidden = 0; }
    longest = Math.max(longest, hidden);
  });
  assert.ok(longest > 0.2 && longest < 2.6 && shown > 8, `mờ ${longest}, hiện ${shown}`);
  assert.ok(list.some((m) => m.type !== 'wraith' && m.hp > 400), 'không hồi máu cho ai');
  // Mất mục tiêu giữa lúc mờ: vẫn phải hiện ra để dọn sạch được bãi.
  soul.vanish();
  soul.target = null;
  g.player.alive = false;
  run(g, 0.1);
  assert.equal(soul.invulnerable, false);
});

test('ba thuộc tính tinh anh mới: vành chừa ruột, xiềng che khi còn lính, cuồng nộ khi yếu', () => {
  const { g, list } = pit('warband'), m = list.find((o) => o.elite);
  for (const o of list) if (o !== m) o.stunUntil = 99;
  m.affixes = ['halo'];
  g.player.place(m.x + 2, m.z);
  run(g, 2);
  const ring = g.log.strikes.find((s) => s.shape.type === 'ring');
  assert.ok(ring && ring.shape.inner > 2);
  m.affixes = ['bond'];
  run(g, 1);
  assert.ok(m.vulnerable < 0.5);
  for (const o of list) if (o !== m) o.die(g.player);
  run(g, 1);
  assert.equal(m.vulnerable, 1);
  m.affixes = ['rage'];
  m.hp = m.maxHp * 0.3;
  const { damage } = m;
  g.combat.hitEnemy(m, g.player, 0.01);
  g.combat.hitEnemy(m, g.player, 0.01);
  assert.ok(m.damage > damage && m.damage < damage * 1.5, 'chỉ điên một lần');
});

test('tên tinh anh: vùng nào cũng có bảng riêng, hết bảng mới gặp lại một tên, không gạch ngang dài', () => {
  const rng = makeRng(3), seen = {};
  for (const id in REGIONS) {
    if (!REGIONS[id].slot || REGIONS[id].gen === 'town') continue;
    const names = Array.from({ length: 14 }, () => eliteName(rng, id, 'iron'));
    const bare = names.map((n) => NICKNAMES.iron.reduce((s, k) => s.replace(` ${k}`, ''), n));
    assert.equal(new Set(bare).size, 14, id);
    assert.ok(names.every((n) => !/[–—]/.test(n)));
    if (REGIONS[id].gen === 'wild') for (const other in seen) assert.ok(!bare.some((n) => seen[other].includes(n)), `${id} trùng tên với ${other}`);
    if (REGIONS[id].gen === 'wild') seen[id] = bare;
  }
  assert.deepEqual(Object.keys(NICKNAMES).sort(), Object.keys(AFFIXES).sort());
});

test('từ Tro Tàn đòn báo trước mới nặng tay; vùng đầu và Khe Nứt giữ nguyên; từ vòng 4 để độ dữ lo', () => {
  for (const [region, depth, hard] of [['wild', 1, false], ['swamp', 2, false], ['crypt2', 1, false], ['crypt3', 1, true], ['rift', 1, false], ['ash', 1, true], ['harbor', 2, true], ['ash', 4, false]]) {
    const g = makeGame(5, depth), map = { ...g.dungeon, region, tier: region === 'rift' ? 5 : REGIONS[region].tier }, m = new Monsters(g, makeRig, { map, depth }).spawn('ghoul', 0, 0, null, 3);
    assert.equal(m.brunt > 1, hard, region);
    const { x, z } = g.player, hits = [];
    g.combat.hurtHero = (h, n) => hits.push(n);
    g.combat.strike({ type: 'circle', x, z, radius: 2 }, 0.1, 10, m);
    g.time += 0.2;
    g.combat.update();
    assert.deepEqual(hits, [10 * m.brunt]);
  }
});
