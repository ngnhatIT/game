// Boss vùng: bãi đấu, máy trạng thái, trứng, cột than, thưởng một lần mỗi vòng. Luật thật, hình và tiếng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { Combat } from '../src/combat/combat.js';
import { Boss, activeBoss } from '../src/entities/boss.js';
import { SHELL } from '../src/entities/colossus.js';
import { EGG } from '../src/entities/matron.js';
import { Monsters } from '../src/entities/monsters.js';
import { BOSS_IDS, Bosses } from '../src/entities/worldBoss.js';
import { Drops } from '../src/loot/drops.js';
import { xpOf } from '../src/rpg/level.js';
import { generateDungeon } from '../src/world/dungeon.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { REGIONS } from '../src/world/regions.js';
import { toWorld } from '../src/world/dungeon.js';
import { generateWild } from '../src/world/wild.js';
import { Zones } from '../src/world/zones.js';

const noop = () => {}, STEP = 1 / 30;
const quiet = () => new Proxy({}, { get: () => noop });
const makeRig = () => ({ group: new Object3D(), height: 2, shell: true, setShell(on) { this.shell = on; }, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, setOutfit: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });

const CRYPT = generateDungeon(41), maps = {};
const wildMap = (id) => (maps[id] ??= (REGIONS[id].gen === 'wild' ? generateWild : generateDungeon)(7, { ...REGIONS[id], region: id }));

// `full`: Zones thật, dựng cả cảnh nên chậm; chỉ dùng cho test đổi vùng và sang vòng.
function makeGame({ full = false, load = async () => {} } = {}) {
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(3), bots: [], xp: 0, kills: [], music: [], enemyList: [],
    audio: { play: noop, setMusic: (m) => g.music.push(m) }, particles: quiet(), camera: { shake: noop }, lighting: quiet(), projectiles: { clear: noop, fire: noop },
    effects: { clear: noop, createAura: () => new Object3D(), shockwave: noop, slash: noop, telegraph: () => ({ cancel: noop }) },
    decals: quiet(), debris: quiet(), corpses: quiet(), boneFx: quiet(), bloodFx: quiet(),
    ui: { toast: noop, banner: noop, chat: { event: noop }, damageNumber: noop }, events: { clear: noop },
  };
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  g.player = { x: 0, z: 0, r: 0.5, alive: true, armor: 0, hits: 0, stats: { damage: 100, crit: 0, critDamage: 1 }, tree: { points: 0 }, place(x, z) { this.x = x; this.z = z; } };
  g.combat.hurtHero = (h) => { h.hits++; };
  if (full) {
    g.zones = new Zones(g, 7);
    g.zones.arm({ dungeon: new Monsters(g, makeRig), wild: new Monsters(g, makeRig, { map: g.zones.wild.map }) });
  } else g.heroes = [g.player], g.zones = { depth: 1, bossHere: false, records: {}, record: () => ({ map: CRYPT }) };
  g.boss = new Boss(g, makeRig, g.zones.record('crypt3').map);
  g.bosses = new Bosses(g, { rig: makeRig, load });
  g.onKill = (m) => { g.kills.push(m.type); if (m.room) g.xp += xpOf(m); };
  g.onZone = () => { g.settled = g.bosses.settle(g.zones.current); };
  if (full) g.zones.enter('town');
  g.go = (id) => {
    if (full) g.zones.enter(id);
    else {
      const map = REGIONS[id].lair ? wildMap(id) : { cells: [] };
      g.dungeon = map;
      g.zones.current = g.zones.records[id] ??= { id, map, memo: {}, drops: new Drops(g) };
      g.drops = g.zones.current.drops;
      if (map.rooms) g.monsters = new Monsters(g, makeRig, { map });
      g.onZone();
    }
    return g.settled;
  };
  g.run = (seconds, each = noop) => {
    for (let t = 0; t < seconds; t += STEP) {
      g.time += STEP;
      g.enemyList.length = 0;
      g.bosses.foes(g.enemyList);
      each();
      g.bosses.update(STEP);
      g.combat.update();
    }
  };
  return g;
}
const stepIn = (g, off = 5) => { const b = g.bosses.here; g.player.place(b.homeX + off, b.homeZ); g.run(3); return b; };
const slay = (g) => g.run(12, () => { const b = g.bosses.here; if (b.alive && !b.invulnerable) g.combat.hitEnemy(b, g.player, b.maxHp / 60); });

test('bãi boss: tới được, trống, không đè lối đi, trụ, bàn thờ, rương; cùng seed thì cùng chỗ', () => {
  for (const id of ['swamp', 'ash', 'frost', 'harbor']) for (const seed of [1, 26, 99991]) {
    const make = () => generateWild(seed, { ...REGIONS[id], region: id }), d = make(), a = d.arena;
    assert.deepEqual(a, make().arena);
    assert.equal(a.boss, REGIONS[id].lair.boss);
    assert.ok(findPath(d, toWorld(d.start.cx), toWorld(d.start.cz), a.x, a.z, 0.5).length, `${id} ${seed}`);
    for (let k = 0; k < 24; k++) { const r = a.radius * 0.7; assert.ok(canStand(d, a.x + Math.sin(k) * r, a.z + Math.cos(k) * r, 1), `${id} ${seed} hướng ${k}`); }
    for (const o of [...d.exits, ...d.shrines, d.waypoint, d.chest]) assert.ok(Math.hypot(toWorld(o.x) - a.x, toWorld(o.z) - a.z) > a.radius, `${id} ${seed}`);
    assert.equal(d.rooms.filter((r) => r.kind === 'lair').length, 1);
  }
  assert.equal(generateWild(7, { ...REGIONS.wild, region: 'wild' }).arena, undefined);
});

for (const [region, id, phases] of [['swamp', 'matron', 3], ['ash', 'colossus', 3], ['harbor', 'captain', 2], ['ferry', 'ferryman', 2]]) {
  test(`${id}: bước vào mới đánh, đi hết các pha không kẹt, mỗi đòn đều có lúc ra`, async () => {
    const g = makeGame(), b = await g.go(region), used = new Set();
    assert.equal(b.type, id);
    assert.equal(activeBoss(g), null);
    g.player.place(b.homeX + b.room.radius + 3, b.homeZ);
    g.run(2);
    assert.ok(!b.engaged && !g.enemyList.length, 'đứng ngoài thì boss chưa động');
    g.player.place(b.homeX + 5, b.homeZ);
    g.run(0.1);
    assert.equal(activeBoss(g), b);
    for (let phase = 1; phase <= phases; phase++) {
      assert.equal(b.phase, phase);
      let idle = 0, rests = 0, was = false;
      g.run(70, () => {
        const a = g.time * 0.5;
        g.player.place(b.homeX + Math.sin(a) * 7, b.homeZ + Math.cos(a) * 7);
        used.add(b.last);
        const busy = b.act || b.rush || g.time < b.tiredUntil;
        idle = busy ? 0 : idle + STEP;
        assert.ok(idle < 4, `pha ${phase} đứng im sau ${b.last}`);
        const open = g.time < b.tiredUntil;
        if (open && !was) rests++;
        was = open;
        assert.ok(Number.isFinite(b.x + b.z + b.yaw + b.vulnerable));
      });
      assert.ok(rests >= 2, `pha ${phase} chỉ hở ${rests} lần`);
      if (phase === phases) break;
      const at = b.phases[phase - 1] * b.maxHp; // vạch trên thanh máu phải đúng chỗ boss chuyển pha
      g.run(40, () => {
        if (b.phase !== phase) return;
        const { hp } = b;
        g.combat.hitEnemy(b, g.player, 3);
        assert.equal(b.phase > phase, b.hp <= at, `pha ${phase}: máu ${hp} còn ${b.hp}, vạch ${at}`);
      });
    }
    assert.equal(b.phases.length, phases - 1);
    const all = { matron: ['spit', 'lash', 'claw', 'cage', 'lay', 'flood'], colossus: ['toss', 'quake', 'fissure', 'ram'], captain: ['dock', 'fog', 'cut', 'boarding'], ferryman: ['count', 'tide', 'slam', 'haul'] }[id];
    for (const a of all) assert.ok(used.has(a), `chưa thấy đòn ${a}`);
  });

  test(`${id}: gục hoặc chạy xa thì boss về chỗ, đầy máu, sạch vật thể; vào lại đánh được`, async () => {
    const g = makeGame(), b = await g.go(region);
    for (const leave of [() => { g.player.alive = false; }, () => g.player.place(b.homeX + b.def.leash + 5, b.homeZ)]) {
      stepIn(g);
      b.hp = b.maxHp * 0.62;
      b.onHit();
      g.run(8);
      leave();
      g.run(0.1);
      assert.deepEqual([b.engaged, b.hp, b.phase, b.x, b.z], [false, b.maxHp, 1, b.homeX, b.homeZ]);
      assert.ok(!b.brood.length && !g.combat.strikes.length && !(b.pillars ?? b.pools ?? b.ships ?? b.coins).length);
      assert.equal(g.music.at(-1), 'explore');
      g.player.alive = true;
    }
    stepIn(g);
    assert.equal(activeBoss(g), b);
  });

  test(`${id}: đổi vùng giữa trận thì dọn sạch, quay lại boss mới tinh`, async () => {
    const g = makeGame({ full: ['matron', 'ferryman'].includes(id) }), b = await g.go(region);
    stepIn(g);
    b.hp = b.maxHp * 0.62;
    b.onHit();
    g.run(8);
    await g.go('wild');
    assert.ok(!g.bosses.here && !activeBoss(g) && !b.rig.group.visible && !b.alive);
    assert.ok(!g.combat.tasks.length && !g.combat.strikes.length && !b.brood.length);
    assert.ok(b.fx.kinds.every((k) => !k.active.length) && !b.fx.limbs.visible);
    g.run(1);
    const again = await g.go(region);
    assert.ok(again.alive && !again.engaged && again.hp === again.maxHp);
  });

  test(`${id}: thưởng đúng một lần mỗi vòng, kể cả lưu rồi mở lại; sang vòng thì đánh lại được`, async () => {
    const g = makeGame({ full: ['colossus', 'ferryman'].includes(id) }), b = await g.go(region);
    stepIn(g);
    slay(g);
    assert.ok(!b.alive);
    const drops = g.zones.current.drops.active;
    assert.equal(drops.filter((d) => d.item?.rarity === 3).length, 1);
    assert.ok(drops.some((d) => d.mat?.id === 'soul') && drops.some((d) => d.gold > 0));
    assert.ok(Number.isFinite(g.xp) && g.xp > 0);
    assert.deepEqual(g.kills, [id]);
    assert.equal(g.zones.current.memo.boss, true);
    assert.ok(g.boss.alive, 'Malgrath không liên quan');
    await g.go('town');
    assert.equal(await g.go(region), null, 'đã hạ thì không còn');

    const memos = JSON.parse(JSON.stringify(snapshotMemos(g))), h = makeGame();
    h.zones.records[region] = { id: region, map: wildMap(region), memo: memos[region], drops: new Drops(h) };
    assert.equal(await h.go(region), null, 'mở lại bản lưu vẫn nhớ');

    await g.go('town');
    if (['colossus', 'ferryman'].includes(id)) g.zones.newDungeon();
    else { g.zones.depth++; g.zones.current = null; for (const r of Object.values(g.zones.records)) r.memo = {}; }
    const next = await g.go(region);
    assert.ok(next.alive && next.maxHp > REGIONS[region].tier * 1000);
    stepIn(g);
    slay(g);
    assert.deepEqual(g.kills, [id, id]);
  });
}
const snapshotMemos = (g) => Object.fromEntries(Object.values(g.zones.records).map((r) => [r.id, r.memo]));

test('Mẹ Đầm Lầy: phá hết trứng thì quỵ, để nở thì ra quái', async () => {
  const g = makeGame(), b = await g.go('swamp');
  stepIn(g);
  b.hp = b.maxHp * 0.6;
  b.onHit();
  for (let i = 0; i < 300 && !b.brood.length; i++) g.run(STEP);
  assert.ok(b.brood.length >= 2);
  g.run(STEP);
  assert.equal(g.enemyList.length, 1 + b.brood.length, 'trứng nằm trong danh sách địch');
  for (const e of [...b.brood]) g.combat.hitEnemy(e, g.player, 1e4);
  assert.ok(!b.brood.length && g.time < b.tiredUntil && b.vulnerable > 1.5);
  assert.equal(g.monsters.active.filter((m) => m.alive && !m.room).length, 0);
  for (let i = 0; i < 3000 && !b.brood.length; i++) g.run(STEP);
  const n = b.brood.length;
  assert.ok(n >= 2);
  g.run(EGG.ripen + 0.5);
  assert.equal(g.monsters.active.filter((m) => m.alive && !m.room).length, n * EGG.brood);
});

test('Khổng Lồ Tro: giáp nguội thì lì đòn, lao vào cột mới vỡ, hết hở thì đúc lại', async () => {
  const g = makeGame(), b = await g.go('ash');
  stepIn(g, 4);
  assert.ok(b.pillars.length >= 2 && b.shell && b.vulnerable <= SHELL.cold + 0.01);
  // Đứng ngay sau cột gần nhất: cú lao phải dừng ở cột và người chơi không dính.
  const behind = () => { const p = b.pillars[0]; if (!p || b.rush) return; const l = Math.hypot(p.x - b.x, p.z - b.z) || 1; g.player.place(p.x + ((p.x - b.x) / l) * 2.6, p.z + ((p.z - b.z) / l) * 2.6); };
  let hits = null;
  for (let i = 0; i < 1500 && b.shell; i++) { if (b.last === 'ram' && hits === null) hits = g.player.hits; if (b.last !== 'ram') hits = null; g.run(STEP, behind); }
  assert.ok(!b.shell && !b.rig.shell && g.time < b.tiredUntil && b.vulnerable > 1.5);
  assert.equal(g.player.hits, hits, 'núp sau cột là an toàn');
  g.run(b.tiredUntil - g.time + 0.2);
  assert.ok(b.shell && b.rig.shell && b.vulnerable > SHELL.hot - 0.05, 'vừa đúc xong còn mềm');
  const soft = b.vulnerable;
  g.run(3);
  if (b.shell) assert.ok(b.vulnerable < soft);
});

test('thả bất kỳ boss nào vào một bản đồ sinh tự động, kể cả Malgrath', async () => {
  for (const id of BOSS_IDS) {
    const g = makeGame(), done = [], map = CRYPT;
    g.dungeon = map;
    g.monsters = new Monsters(g, makeRig, { map: { ...map, rooms: [] } });
    g.zones.bossHere = false;
    const b = await g.bosses.summon(id, { map, depth: 5, tier: 2, onDeath: (x) => done.push(x) });
    assert.ok(b !== g.boss && g.bosses.here === b, id);
    stepIn(g, 6);
    assert.equal(activeBoss(g), b);
    slay(g);
    assert.deepEqual(done, [b]);
    assert.ok(g.boss.alive && Number.isFinite(g.xp));
    g.bosses.dismiss();
    assert.equal(g.bosses.here?.engaged ?? false, false);
  }
});

test('đi khỏi vùng trong lúc model còn đang tải: không boss nào hiện nhầm chỗ', async () => {
  let ready;
  const g = makeGame({ load: () => new Promise((r) => { ready = r; }) }), first = g.go('swamp');
  await null;
  const loaded = ready;
  await g.go('town');
  loaded();
  assert.equal(await first, null);
  assert.equal(g.bosses.guest, null);
});

test('tải model hỏng thì game chạy tiếp, lần sau vào vùng thử lại', async () => {
  let broken = true;
  const { error } = console;
  console.error = noop;
  const g = makeGame({ load: async () => { if (broken) throw new Error('mất mạng'); } });
  assert.equal(await g.go('ash'), null);
  console.error = error;
  broken = false;
  await g.go('town');
  assert.equal((await g.go('ash')).type, 'colossus');
});

test('từ vòng 4 boss vùng gọi quân tới chỗ đứng được; thua hay chạy xa thì quân tan theo', async () => {
  for (const region of ['swamp', 'ash', 'frost', 'harbor', 'ferry']) {
    const g = makeGame();
    g.zones.depth = 4;
    const b = await g.go(region);
    const called = (list) => list.filter((m) => !m.room && m.alive);
    for (const leave of [() => { g.player.alive = false; }, () => g.player.place(b.homeX + b.def.leash + 5, b.homeZ)]) {
      stepIn(g);
      g.run(14);
      const { monsters } = g, pack = called(monsters.active);
      assert.ok(pack.length >= 3 && pack.length <= 12, `${region}: ${pack.length} quân`);
      for (const m of pack) assert.ok(canStand(g.dungeon, m.x, m.z, 0.3));
      leave();
      g.run(0.1);
      assert.equal(called(monsters.active).length, 0, region);
      assert.ok(monsters.active.some((m) => m.room && m.alive), 'bầy có sẵn của vùng phải còn');
      g.player.alive = true;
    }
  }
});

test('Khổng Lồ Tro chết lúc đang vỡ giáp: xác không tự đúc lại giáp', async () => {
  const g = makeGame();
  await g.go('ash');
  const b = stepIn(g);
  b.crackShell();
  b.exhaust(5);
  b.hp = 0;
  b.die();
  assert.equal(b.shell, false);
});

test('Vorr và Người Lái Đò: lần gặp đầu dày máu hơn, hạ một lần rồi thì về số thường', async () => {
  for (const [id, region] of [['captain', 'harbor'], ['ferryman', 'ferry']]) {
    const g = makeGame();
    g.feats = { n: {} };
    await g.go(region);
    const b = g.bosses.here, { maxHp, power } = b;
    assert.equal(b.hp, maxHp);
    b.reset();
    assert.equal(b.hp, maxHp, 'bỏ trận quay lại vẫn là số ấy');
    g.feats.n = { [`boss:${id}`]: 1, [`rift:${id}`]: 1 }; // mới chỉ gặp bóng trong Khe Nứt
    await g.go(region);
    assert.equal(g.bosses.here.maxHp, maxHp);
    g.feats.n[`boss:${id}`] = 2;
    await g.go(region);
    assert.ok(g.bosses.here.maxHp < maxHp / 2 && g.bosses.here.power < power);
  }
});
