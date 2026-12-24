import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { canStand } from '../src/world/pathfinding.js';
import { Combat } from '../src/combat/combat.js';
import { Projectiles } from '../src/combat/projectiles.js';
import { Actor, dist } from '../src/entities/actor.js';
import { AFFIXES, Monsters, PACKS, meleeLimit, roomLevel, spread } from '../src/entities/monsters.js';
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
      assert.deepEqual([...kinds].sort(), Object.keys(PACKS).sort());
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
      for (const id of m.affixes) assert.ok(m.name.includes(AFFIXES[id].name));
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

test('ba kiểu bầy đánh khác nhau: vồ, tế lễ, hiệu lệnh', () => {
  const seen = {};
  for (const pack of Object.keys(PACKS)) {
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
