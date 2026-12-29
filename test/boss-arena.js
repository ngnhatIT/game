// Bãi thử boss: luật và BossFx thật; rig, hạt và tiếng giả. Dùng chung cho test của hai boss Hồi Hai.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Object3D, Scene } from 'three';
import { SOUNDS } from '../src/audio/audio.js';
import { Combat } from '../src/combat/combat.js';
import { makeRng } from '../src/core/rng.js';
import { CLIP, DEFS } from '../src/entities/defs/index.js';
import { Monsters } from '../src/entities/monsters.js';
import { Bosses } from '../src/entities/worldBoss.js';
import { BossFx } from '../src/fx/bossFx.js';

export const noop = () => {}, STEP = 1 / 30, RUN = 7.4; // m/s người chạy
export const quiet = () => new Proxy({}, { get: () => noop });
export const makeRig = () => ({ group: new Object3D(), height: 2, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, setOutfit: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });

export async function arena(id, { map, room = map.arena, seed = 3, off = 6 }) {
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(seed), bots: [], music: [], heard: new Set(), shots: [], enemyList: [], dungeon: map,
    particles: quiet(), camera: { shake: noop }, lighting: quiet(), projectiles: { clear: noop, fire: (s) => g.shots.push(s) }, decals: quiet(), debris: quiet(), corpses: quiet(),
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
  const b = (g.b = await g.bosses.summon(id, { map, room, onDeath: () => { g.felled = (g.felled ?? 0) + 1; } }));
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
  // Chạy về phía `to` bằng tốc độ người thật.
  g.walk = (to, speed = RUN) => { const { player: p } = g, l = Math.hypot(to.x - p.x, to.z - p.z), k = Math.min(1, (speed * STEP) / (l || 1)); p.place(p.x + (to.x - p.x) * k, p.z + (to.z - p.z) * k); return l; };
  g.calm = () => { b.next = Infinity; b.act = null; b.rush = null; g.combat.cancelOwner(b); b.recover(); b.tidy(); g.hits.length = g.shots.length = 0; };
  g.cast = (move) => { g.calm(); b.yaw = Math.atan2(g.player.x - b.x, g.player.z - b.z); b[move](g.player, 1); };
  g.drop = (share) => { b.invulnerable = false; b.hp = b.maxHp * share; b.onHit(); };
  g.active = () => g.fx.kinds.reduce((n, k) => n + k.active.length, 0);
  g.player.place(b.homeX + off, b.homeZ);
  g.run(3.2);
  return g;
}

/** Đi hết hai pha rồi hạ: không kẹt, đủ khoảng hở, đủ mọi đòn trong `moves`; động tác và tiếng nào gọi tới cũng có thật. */
export async function tour(id, options, moves) {
  const g = await arena(id, options), { b } = g, used = new Set(), clips = new Set();
  for (let phase = 1; phase <= 2; phase++) {
    assert.equal(b.phase, phase);
    let idle = 0, rests = 0, was = false;
    g.run(90, () => {
      const a = g.time * 0.5;
      g.player.place(b.homeX + Math.sin(a) * 7, b.homeZ + Math.cos(a) * 7);
      used.add(b.last);
      if (b.act?.clip) clips.add(b.act.clip);
      const open = g.time < b.tiredUntil;
      idle = b.act || open ? 0 : idle + STEP;
      assert.ok(idle < 4, `pha ${phase} đứng im sau ${b.last}`);
      if (open && !was) rests++;
      was = open;
      assert.ok(Number.isFinite(b.x + b.z + b.yaw) && b.contains(b));
    });
    assert.ok(rests >= 2, `pha ${phase} chỉ hở ${rests} lần`);
    if (phase < 2) g.drop(b.phases[0]);
  }
  for (const m of moves) assert.ok(used.has(m), `chưa thấy đòn ${m}`);
  b.hp = 0;
  b.die();
  g.run(16);
  assert.equal(g.felled, 1);
  assert.deepEqual([b.alive, b.engaged, b.anim.state], [false, false, 'dead']);
  assert.ok(!g.combat.strikes.length && !g.combat.tasks.length);
  const file = readFileSync(new URL(`../public/models/${id}.glb`, import.meta.url)), real = new Set(JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12))).animations.map((a) => a.name));
  for (const c of [...clips, ...Object.values({ ...CLIP, ...DEFS[id].clips })]) assert.ok(real.has(c), `thiếu động tác ${c}`);
  for (const n of g.heard) assert.ok(Object.hasOwn(SOUNDS, n), `thiếu tiếng ${n}`);
  return g;
}

/** Bỏ trận bằng ba cách giữa từng đòn: không còn đòn, không còn hình nào ngoài đồ cố định của bãi. */
export async function leaves(id, options, moves) {
  const g = await arena(id, options), { b } = g;
  g.calm();
  const fixed = g.active();
  for (const move of moves) for (const wait of [0.5, 2.2]) for (const [i, out] of [
    () => { g.player.alive = false; g.run(STEP); },
    () => { g.player.place(b.homeX + b.def.leash + 5, b.homeZ); g.run(STEP); },
    () => g.bosses.dismiss(),
  ].entries()) {
    g.player.alive = true;
    if (!g.bosses.guest) await g.bosses.summon(id, { map: options.map, room: options.map.arena });
    g.player.place(b.homeX + 6, b.homeZ);
    g.run(3.2);
    g.cast(move);
    g.run(wait);
    out();
    assert.ok(!g.combat.strikes.length && !g.combat.tasks.length && !b.brood.length, `${move} sau ${wait} giây còn đòn treo`);
    g.fx.update(g.time);
    assert.equal(g.active(), i < 2 ? fixed : 0, `${move} sau ${wait} giây còn hình`);
    assert.deepEqual([b.engaged, b.hp, b.phase, b.vulnerable], [false, b.maxHp, 1, 1]);
  }
}
