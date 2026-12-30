// Nữ Tu Viện Trưởng Isolde: ba pha, bốn nghi lễ, ánh vàng luôn là đường sống. Luật và BossFx thật; rig, hạt và tiếng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Object3D, Scene } from 'three';
import { SOUNDS } from '../src/audio/audio.js';
import { Combat } from '../src/combat/combat.js';
import { makeRng } from '../src/core/rng.js';
import { AISLE, HYMN, MIRROR, VIGIL } from '../src/entities/abbess.js';
import { activeBoss } from '../src/entities/boss.js';
import abbess from '../src/entities/defs/abbess.js';
import { CLIP } from '../src/entities/defs/index.js';
import { Monsters } from '../src/entities/monsters.js';
import { Bosses } from '../src/entities/worldBoss.js';
import { BossFx } from '../src/fx/bossFx.js';
import { generateDungeon } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { generateWild } from '../src/world/wild.js';

const noop = () => {}, STEP = 1 / 30;
const quiet = () => new Proxy({}, { get: () => noop });
const makeRig = () => ({ group: new Object3D(), height: 2, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });
const MAP = generateWild(7, { ...REGIONS.swamp, region: 'swamp' }), CRYPT = generateDungeon(41);

async function arena({ map = MAP, room = map.arena, seed = 3, off = 6 } = {}) {
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(seed), bots: [], music: [], heard: new Set(), enemyList: [], dungeon: map,
    particles: quiet(), camera: { shake: noop }, lighting: quiet(), projectiles: { clear: noop, fire: noop }, decals: quiet(), debris: quiet(), corpses: quiet(),
    effects: { createAura: () => new Object3D(), shockwave: noop, slash: noop, telegraph: () => ({ cancel: noop }) },
    ui: { toast: noop, banner: noop, chat: { event: noop }, damageNumber: noop }, zones: { depth: 1, bossHere: false },
  };
  g.audio = { play: (n) => g.heard.add(n), setMusic: (m) => g.music.push(m) };
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  g.player = { x: 0, z: 0, r: 0.5, alive: true, armor: 0, stats: { damage: 100, crit: 0, critDamage: 1 }, place(x, z) { this.x = x; this.z = z; } };
  g.hits = [];
  g.combat.hurtHero = (h, raw) => { if (h === g.player) g.hits.push({ raw, at: g.time }); };
  g.heroes = [g.player];
  g.monsters = new Monsters(g, makeRig, { map: { ...map, rooms: [] } });
  g.fx = new BossFx(g.scene, g.particles);
  g.bosses = new Bosses(g, { rig: makeRig, load: async () => {}, fx: () => g.fx });
  const b = (g.b = await g.bosses.summon('abbess', { map, room, tier: 3.4 }));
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
  g.player.place(b.homeX + off, b.homeZ);
  g.run(2);
  return g;
}
test('đang dắt người đi ngang bãi thì boss không nổi dậy; người ấy tới nơi rồi nó mới để ý', async () => {
  const g = await arena(), { b, player: p } = g;
  assert.ok(b.engaged);
  g.combat.cancelOwner(b);
  b.engaged = false;
  g.deeds = { held: { ward: {} } };
  g.run(1);
  assert.equal(b.engaged, false);
  assert.ok(b.contains(p));
  g.deeds.held = null;
  g.run(0.5);
  assert.ok(b.engaged);
});
const calm = (g) => { g.b.next = Infinity; g.b.act = null; g.combat.cancelOwner(g.b); g.b.tidy(); g.hits.length = 0; };
const cast = (g, move) => { const { b } = g; calm(g); b.yaw = Math.atan2(g.player.x - b.x, g.player.z - b.z); b[move](g.player, 1); };
const drop = (g, share) => { g.b.invulnerable = false; g.b.hp = g.b.maxHp * share; g.b.onHit(); };
const clean = (g) => !g.b.brood.length && !g.b.waves.length && !g.b.tapers.length && !g.b.mirror && !g.b.vigil && !g.combat.strikes.length && !g.combat.tasks.length
  && g.b.shades.every((s) => !s.alive && !s.rig.group.visible) && g.fx.kinds.every((k) => !k.active.length);

test('đi hết ba pha: không kẹt, đủ khoảng hở, đủ mọi đòn, động tác và tiếng nào gọi tới cũng có thật', async () => {
  const g = await arena(), { b } = g, used = new Set(), clips = new Set();
  assert.equal(activeBoss(g), b);
  for (let phase = 1; phase <= 3; phase++) {
    assert.equal(b.phase, phase);
    let idle = 0, rests = 0, was = false;
    g.run(75, () => {
      const a = g.time * 0.5;
      g.player.place(b.homeX + Math.sin(a) * 7, b.homeZ + Math.cos(a) * 7);
      used.add(b.last);
      if (b.act?.clip) clips.add(b.act.clip);
      idle = b.act || g.time < b.tiredUntil ? 0 : idle + STEP;
      assert.ok(idle < 4, `pha ${phase} đứng im sau ${b.last}`);
      const open = g.time < b.tiredUntil;
      if (open && !was) rests++;
      was = open;
      assert.ok(Number.isFinite(b.x + b.z + b.yaw) && b.contains(b));
    });
    assert.ok(rests >= 2, `pha ${phase} chỉ hở ${rests} lần`);
    if (phase < 3) drop(g, b.phases[phase - 1]);
  }
  for (const m of ['hymn', 'tears', 'aisle', 'censer', 'mirrors', 'silence']) assert.ok(used.has(m), `chưa thấy đòn ${m}`);
  drop(g, 0.001);
  b.hp = 0;
  b.die();
  g.run(6);
  const file = readFileSync(new URL('../public/models/abbess.glb', import.meta.url));
  const real = new Set(JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12))).animations.map((a) => a.name));
  for (const c of [...clips, ...Object.values({ ...CLIP, ...abbess.clips })]) assert.ok(real.has(c), `thiếu động tác ${c}`);
  for (const n of g.heard) assert.ok(Object.hasOwn(SOUNDS, n), `thiếu tiếng ${n}`);
  assert.ok(g.heard.has('toll') && g.heard.has('dirge'));
});

test('Kinh Cầu: đứng trong khe thì vòng đi qua, đứng ngoài thì mỗi vòng đau đúng một lần', async () => {
  for (const inside of [true, false]) {
    const g = await arena(), { b } = g;
    cast(g, 'hymn');
    let seen = 0;
    g.run(8, () => {
      const w = b.waves.find((v) => v.r < 6.6);
      seen = Math.max(seen, b.waves.length);
      if (w) g.player.place(w.x + Math.sin(w.yaw + (inside ? 0 : Math.PI)) * 6, w.z + Math.cos(w.yaw + (inside ? 0 : Math.PI)) * 6);
      if (w && inside) assert.equal(b.peril(g.player), 0);
    });
    assert.ok(seen >= 2);
    assert.equal(g.hits.length, inside ? 0 : 2);
    assert.ok(!b.waves.length);
  }
  assert.ok(HYMN.speed < 7.4, 'vòng không được nhanh hơn người chạy');
});

test('Kinh Cầu: khe của vòng sau luôn chạy kịp tới từ khe vòng trước', async () => {
  for (let seed = 1; seed < 7; seed++) for (const phase of [1, 2, 3]) {
    const g = await arena({ seed }), { b } = g;
    b.phase = phase;
    cast(g, 'hymn');
    const yaws = [];
    g.run(6, () => { for (const w of b.waves) if (!yaws.includes(w.yaw)) yaws.push(w.yaw); });
    assert.equal(yaws.length, phase + 1);
    for (let i = 1; i < yaws.length; i++) assert.ok(Math.abs(yaws[i] - yaws[i - 1]) * 6 < HYMN.every * 7.4, `lệch ${yaws[i] - yaws[i - 1]}`);
  }
});

test('Hàng Nến: mỗi dãy một cửa, bước qua cửa thì thoát, đứng lì giữa lối thì dính', async () => {
  for (const flee of [true, false]) {
    const g = await arena(), { b } = g;
    g.player.place(b.x + 5, b.z);
    cast(g, 'aisle');
    const { yaw, x, z } = b;
    g.run(1.2);
    assert.ok(b.tapers.length >= 2 * (AISLE.count - 2) && b.tapers.length <= 2 * (AISLE.count - 1));
    assert.equal(g.fx.lights.active.length, 2);
    g.hits.length = 0;
    const door = g.fx.lights.active[0].obj.position;
    if (flee) {
      const { player: p } = g, far = { x: door.x + (door.x - x - Math.sin(yaw) * ((door.x - x) * Math.sin(yaw) + (door.z - z) * Math.cos(yaw))) * 0.6, z: door.z + (door.z - z - Math.cos(yaw) * ((door.x - x) * Math.sin(yaw) + (door.z - z) * Math.cos(yaw))) * 0.6 };
      let to = door;
      g.run(1.3, () => { const l = Math.hypot(to.x - p.x, to.z - p.z); if (l < 0.3) { to = far; return; } p.place(p.x + ((to.x - p.x) / l) * 7.4 * STEP, p.z + ((to.z - p.z) / l) * 7.4 * STEP); });
    }
    g.run(1.8);
    assert.equal(g.hits.length, flee ? 0 : 1);
    assert.ok(!b.tapers.length && !g.fx.tapers.active.length);
  }
});

test('Gương Băng: nàng quỳ giữa bãi không gì chạm tới; vỡ đúng gương lệ vàng thì nàng rơi xuống, đập nhầm thì gương nổ có báo trước', async () => {
  const g = await arena(), { b } = g;
  cast(g, 'mirrors');
  g.run(1.2);
  assert.equal(b.brood.length, 2);
  g.run(STEP);
  assert.equal(g.enemyList.length, 3);
  assert.ok(b.brood.every((e) => Math.hypot(e.x - b.homeX, e.z - b.homeZ) > 4), 'gương đứng cách nhau');
  assert.equal(g.combat.hitEnemy(b, g.player, 50), 0);
  const wrong = b.brood.find((e) => !e.gold), right = b.brood.find((e) => e.gold);
  assert.equal(b.errand(g.player), right);
  g.player.place(wrong.x + 1, wrong.z);
  g.combat.hitEnemy(wrong, g.player, 20);
  assert.ok(!wrong.alive && !wrong.rig.group.visible && g.combat.strikes.some((s) => s.shape.radius === MIRROR.blast), 'nổ phải có vùng đỏ');
  assert.equal(g.hits.length, 0);
  g.run(1);
  assert.ok(g.hits.length >= 1, 'đứng lì cạnh bóng vỡ thì dính');
  g.combat.hitEnemy(right, g.player, right.maxHp);
  assert.ok(!b.invulnerable && g.time < b.tiredUntil && b.vulnerable > 1.5 && !b.mirror && !b.brood.length);
  assert.equal(g.combat.strikes.length, 0);
});

test('Gương Băng: hết giờ thì gương tự tan, trận đi tiếp', async () => {
  const g = await arena(), { b } = g;
  cast(g, 'mirrors');
  g.run(1.2);
  b.hp = b.maxHp * 0.8;
  g.run(MIRROR.life + 1.5);
  assert.ok(b.hp > b.maxHp * 0.95 && !b.invulnerable && g.hits.length, 'nàng hồi máu, người đấu mất máu');
  assert.ok(!b.mirror && !b.brood.length && b.shades.every((s) => !s.alive) && b.alive);
});

test('Im Lặng: đi theo vệt nến thì lành lặn, ra ngoài thì đau đúng theo tiếng chuông, chuông dồn dần', async () => {
  for (const follow of [true, false]) {
    const g = await arena(), { b } = g;
    cast(g, 'silence');
    const { vigil } = b, p = g.player;
    let fastest = 0, last = null;
    g.run(12, () => {
      if (!b.vigil) return;
      if (last) fastest = Math.max(fastest, Math.hypot(vigil.x - last.x, vigil.z - last.z) / STEP);
      last = { x: vigil.x, z: vigil.z };
      if (!follow) return p.place(b.homeX, b.homeZ);
      const l = Math.hypot(vigil.x - p.x, vigil.z - p.z), k = Math.min(1, (5.5 * STEP) / (l || 1)); // chậm hơn người chơi thật
      p.place(p.x + (vigil.x - p.x) * k, p.z + (vigil.z - p.z) * k);
    });
    assert.ok(!b.vigil && fastest < 5, `vệt nến chạy ${fastest} m/s`);
    if (follow) { assert.equal(g.hits.length, 0); continue; }
    assert.ok(g.hits.length >= 5);
    const gaps = g.hits.slice(1).map((h, i) => h.at - g.hits[i].at);
    assert.ok(gaps.at(-1) < gaps[0] && Math.min(...gaps) > VIGIL.last - 0.1);
  }
});

test('bỏ trận, sang pha hay đổi vùng giữa bất kỳ nghi lễ nào cũng sạch bóng', async () => {
  for (const move of ['hymn', 'aisle', 'mirrors', 'silence', 'tears', 'censer']) for (const wait of [0.5, 2.2]) {
    const g = await arena(), { b } = g;
    const leave = [
      () => { g.player.alive = false; g.run(STEP); },
      () => { g.player.place(b.homeX + b.def.leash + 5, b.homeZ); g.run(STEP); },
      () => g.bosses.dismiss(),
    ];
    for (const out of leave) {
      g.player.alive = true;
      g.player.place(b.homeX + 6, b.homeZ);
      g.run(2);
      cast(g, move);
      g.run(wait);
      out();
      assert.ok(clean(g), `${move} sau ${wait} giây còn sót`);
      assert.deepEqual([b.engaged, b.hp, b.phase], [false, b.maxHp, 1]);
    }
    assert.equal(g.bosses.guest, null);
  }
});

test('phòng chữ nhật có vật cản: ba bóng và vệt nến không lọt ra ngoài', async () => {
  const g = await arena({ map: CRYPT, room: CRYPT.boss }), { b } = g;
  cast(g, 'mirrors');
  g.run(1.2);
  for (const e of [b, ...b.brood]) assert.ok(b.contains(e));
  cast(g, 'silence');
  g.run(9, () => { if (b.vigil) assert.ok(b.contains(b.vigil)); });
});
