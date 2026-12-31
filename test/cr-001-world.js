// Ván giả cho CR-001: truyện, hang, sự kiện, quái, boss, dẫn đường và người chơi là luật thật; vùng không dựng địa hình, hình và tiếng giả.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Color, Group, Mesh, Object3D, Scene } from 'three';
import { hero } from './hero.js';
import { AudioEngine } from '../src/audio/audio.js';
import { makeRng } from '../src/core/rng.js';
import { restore, snapshot } from '../src/core/save.js';
import { Boss, activeBoss } from '../src/entities/boss.js';
import { Minions } from '../src/entities/minions.js';
import { Monsters } from '../src/entities/monsters.js';
import { Bosses } from '../src/entities/worldBoss.js';
import { Effects } from '../src/fx/effects.js';
import { Drops } from '../src/loot/drops.js';
import { BloodMoon } from '../src/rpg/bloodMoon.js';
import { Deeds } from '../src/rpg/deeds.js';
import { Den } from '../src/rpg/den.js';
import { Patrol, WildEvents } from '../src/rpg/events.js';
import { Feats } from '../src/rpg/feats.js';
import { Guide } from '../src/rpg/guide.js';
import { Debt } from '../src/rpg/debt.js';
import { Nail } from '../src/rpg/nail.js';
import { xpOf } from '../src/rpg/level.js';
import { Quests } from '../src/rpg/quests.js';
import { CHAPTERS, Story } from '../src/rpg/story.js';
import { Waypoints } from '../src/rpg/waypoints.js';
import { Shop } from '../src/town/shop.js';
import { Wild } from '../src/town/wild.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { canStand, nearestFree } from '../src/world/pathfinding.js';
import { REGIONS } from '../src/world/regions.js';
import { generateTown } from '../src/world/town.js';
import { generateWild } from '../src/world/wild.js';
import { landing, riftMap } from '../src/world/zones.js';

export const STEP = 1 / 30;
const noop = () => {}, FAR_OFF = 1e9; // sự kiện, trăng và toán tuần không tự tới, trừ khi test vặn đồng hồ
const source = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

// Test nào cũng chạy lại y hệt: quái, đường đi và đồ rơi hỏi thẳng Math.random.
const dice = { rng: makeRng(1) };
Math.random = () => dice.rng.next();

// Gọi tới thứ không có thật thì đỏ, không được nuốt.
const strict = (what, has, own = {}) => new Proxy(own, { get: (o, key) => { if (key in o || typeof key === 'symbol') return o[key]; assert.ok(has(key), `${what}.${key} không tồn tại`); return noop; } });
const only = (what, ...names) => strict(what, (key) => names.includes(key));
const worded = (path) => { const text = source(path); return (key) => new RegExp(`\\b${key}\\b`).test(text); };
const inUi = worded('ui/ui.js'), inTale = worded('ui/story.js');
const aura = () => Object.assign(new Mesh(), { material: { uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uColor: { value: new Color() } } } });
const makeRig = () => ({ group: new Object3D(), height: 2, shell: true, setShell: noop, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, setOutfit: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });

/** Đúng là một vật ấy. `assert.equal` in cả ván game khi sai nên treo máy; cái này thì không. */
export const is = (a, b, what = 'không phải vật cần có') => assert.ok(a === b, what);
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const chapterAt = (id) => CHAPTERS.findIndex((c) => c.id === id);

const mapOf = (id, seed) => {
  if (id === 'town') return generateTown();
  const def = REGIONS[id], opts = { ...def, region: id }, n = seed + Object.keys(REGIONS).indexOf(id) * 101;
  return def.gen === 'wild' ? generateWild(n, opts) : generateDungeon(n, opts);
};

/** Ba ô cảnh như `Zones` thật, đủ các móc khi đổi vùng, chỉ không dựng địa hình. */
class Lands {
  constructor(game, seed, { depth, keepPacks }) {
    Object.assign(this, { game, seed, wildSeed: seed, depth, keepPacks, records: {}, id: 'town', arrivedAt: -9 });
    this.dungeon = this.record('crypt1');
    this.wild = this.record('wild');
  }

  record(id) {
    const r = (this.records[id] ??= { id, back: null, memo: {}, drops: id === 'town' ? null : new Drops(this.game), group: new Group() });
    r.map ??= mapOf(id, this.seed);
    return r;
  }

  openRift(plan) { this.records.rift = { id: 'rift', back: null, memo: {}, drops: new Drops(this.game), group: new Group(), map: riftMap(plan) }; }

  mount(r) {
    this.wild = r;
    r.group = new Group();
    r.monsters = this.pack ??= new Monsters(this.game, makeRig, { map: r.map, depth: this.depth, respawn: 15, apart: 26 });
    this.pack.load(r.map, this.depth);
    if (r.map.wild && !this.keepPacks) { // bãi quái thường không dính tới việc đang thử
      this.pack.dismiss(() => true);
      for (const room of this.pack.rooms) room.left = 1;
    }
    r.site = new Wild(this.game, r);
    const { patrol } = this.game;
    if (!r.map.wild || !patrol) return;
    patrol.reset(r.map);
    patrol.rest = FAR_OFF;
  }

  get name() { return REGIONS[this.id].slot; }
  get current() { return this.records[this.id]; }
  get inTown() { return this.id === 'town'; }
  get inWild() { return Boolean(this.current.map.wild); }
  get outside() { return REGIONS[this.wild.id].gen === 'wild' ? this.wild.id : 'wild'; }
  get bossHere() { return Boolean(this.current.map.boss); }
  get settling() { return this.game.time - this.arrivedAt < 1; }
  mounted(id) { return this[REGIONS[id].slot] === this.records[id]; }
  rally() { this.game.heroes = [this.game.player, ...(this.game.minions?.active ?? [])]; }

  enter(id, arrive = 'start') {
    const g = this.game, p = g.player, from = this.id;
    if (!this.inTown) this.current.back = { x: p.x, z: p.z };
    activeBoss(g)?.disengage();
    if (this.inWild) g.events.clear();
    g.combat.clear();
    g.projectiles.clear();
    g.bosses.hide();
    this.pack?.hide();
    this.current.drops?.hide();
    const fresh = !this.mounted(id), r = this.record(id);
    if (REGIONS[id].slot === 'wild' && (fresh || !r.site)) this.mount(r);
    else if (REGIONS[id].slot === 'dungeon') this.dungeon = r;
    this.id = id;
    Object.assign(g, { dungeon: r.map, drops: r.drops ?? g.drops, monsters: this.pack ?? g.monsters });
    this.rally();
    this.arrivedAt = g.time;
    const cell = arrive === 'gate' ? r.map.exits?.find((e) => e.to === from) : null;
    const at = cell ? landing(r.map, cell) : (arrive === 'back' && r.back) || { x: toWorld(r.map.start.cx), z: toWorld(r.map.start.cz) };
    p.dest = p.target = p.loot = p.visit = p.act = null;
    p.place(at.x, at.z);
    if (fresh && arrive === 'gate' && id !== 'den') g.monsters.dismiss((m) => !m.quest && gap(m, at) < 12);
    g.minions.regroup?.();
    g.onZone();
  }
}

/** `src/rpg/scenes.js` nạp trong thân test: chưa có thì đỏ vì assert. */
async function sceneSystem(need) {
  const at = new URL('../src/rpg/scenes.js', import.meta.url), there = existsSync(at);
  if (need) assert.ok(there, 'chưa có cảnh nào ngoài bãi: thiếu src/rpg/scenes.js');
  if (!there) return null;
  const { Scenes } = await import(at.href);
  assert.equal(typeof Scenes, 'function', 'src/rpg/scenes.js phải xuất lớp Scenes');
  return Scenes;
}

/**
 * `chapter`: chương đang dở (mặc định đã nghe kể), 'end' là hết truyện. `need: false`: ca giữ hành vi cũ, chạy được cả khi chưa có hệ cảnh.
 * Thứ tự trong `frame`, `onKill`, `onZone` chép của main.js; `scenes.update` đứng sau trăng và trước truyện, `scenes.kill` ngay sau `den.kill`.
 */
export async function makeGame({ cls = 'necromancer', level = 1, seed = 7, depth = 1, chapter = 'knock', met = true, zone = 'town', keepPacks = false, soldiers = false, need = true, saved = null, deeds = { deeds: [], chapters: {} } } = {}) {
  const Scenes = await sceneSystem(need);
  dice.rng = makeRng(seed);
  const { g, p } = hero([], [], {}, [], cls);
  Object.assign(g, {
    time: 1, running: true, paused: false, scene: new Scene(), rng: makeRng(seed + 1), bots: [], enemyList: [], enemies: () => g.enemyList,
    notes: [], says: [], tales: [], shown: null, xp: 0, hurts: [], looted: [], deaths: [],
    effects: strict('Effects', (key) => key in Effects.prototype, { createAura: aura, telegraph: () => ({ cancel: noop }), clear: noop }),
    audio: strict('AudioEngine', (key) => key in AudioEngine.prototype),
    lighting: only('Lighting', 'flash', 'setMap', 'stain'), postfx: only('PostFX', 'hush', 'pulse', 'stain'), weather: only('Weather', 'stain'), camera: { shake: noop },
    projectiles: { pool: { active: [] }, clear: noop, fire: noop, update: noop },
    settings: { trail: true }, rift: { xp: 1, best: 0, luck: 0, inside: false, run: null, trail: () => null, temper: noop, holds: () => false, revive: noop, save: () => ({}), load: noop },
  });
  g.input.reset = noop;
  const note = (text) => { g.notes.push(String(text)); };
  g.tale = strict('Tale', inTale, {
    play(lines, then) { g.tales.push(lines.map((l) => (Array.isArray(l) ? l[1] : l))); g.paused = !g.zones.inTown; g.closeTale = () => { g.closeTale = null; g.paused = false; then?.(); }; },
    say(name, text) { g.says.push({ name, text, at: g.time }); g.shown = text ? { name, text } : null; },
  });
  g.ui = strict('UI', inUi, {
    toast: note, banner: (a, b) => note(`${a}. ${b ?? ''}`), feat: (_, a, b) => note(`${a}. ${b ?? ''}`), gained: noop, damageNumber: noop, dropAt: () => null, isTyping: false, panels: [],
    showDeath: (revive) => { g.revive = revive; }, chat: { event: noop, isTyping: false }, tale: g.tale, inventory: { refresh: noop, isOpen: false }, shop: { open: noop, close: noop, isOpen: false },
  });
  Object.defineProperty(g.ui, 'hasModal', { get: () => Boolean(g.closeTale) });
  const { hurtHero } = g.combat;
  g.combat.hurtHero = function spied(h, raw, foe) { // người chơi không chết giữa chừng, nhưng mọi đòn đều được ghi lại
    g.hurts.push({ h, foe });
    return h === p ? 0 : hurtHero.call(this, h, raw, foe);
  };
  Object.assign(p, { level, xpNext: Infinity }); // kinh nghiệm cộng dồn, không lên cấp giữa ca
  if (soldiers) g.minions = new Minions(g, makeRig);
  g.boss = { alive: true, rig: makeRig(), engaged: false };
  g.bosses = new Bosses(g, { rig: makeRig, load: async () => {}, fx: () => new Proxy({}, { get: () => () => ({ obj: new Object3D(), ripe: 0 }) }) });
  Object.defineProperty(g, 'activeBoss', { get: () => activeBoss(g) });
  g.onZone = () => { g.settled = g.bosses.settle(g.zones.current); };
  g.zones = new Lands(g, saved?.seed ?? seed, { depth: saved?.depth ?? depth, keepPacks });
  Object.assign(g, { dungeon: g.zones.record('town').map, drops: g.zones.wild.drops });
  g.boss = new Boss(g, makeRig, g.zones.record('crypt3').map);
  const npc = g.dungeon;
  g.town = {
    npcs: npc.npcs.map((n) => ({ id: n.id, kind: 'npc', x: toWorld(n.x), z: toWorld(n.z), r: 1 })), portal: { x: toWorld(npc.portal.x), z: toWorld(npc.portal.z), kind: 'portal' },
    exit: { x: toWorld(npc.exit.x), z: toWorld(npc.exit.z), kind: 'exit' }, tear: { x: toWorld(npc.rift.x), z: toWorld(npc.rift.z), kind: 'rift' }, stone: { targets: [{ x: toWorld(npc.waypoint.x), z: toWorld(npc.waypoint.z), kind: 'waypoint' }] },
  };
  g.events = { clear: noop, current: null };
  g.waypoints = new Waypoints(g);
  g.shop = new Shop(g.rng);
  g.shop.restock(g.zones.depth);
  g.feats = new Feats(g);
  g.den = new Den(g);
  g.quests = new Quests(g.rng, g.zones.wild.map.rooms.filter((r) => r.kind === 'normal'), g.zones.depth);
  g.events = new WildEvents(g);
  g.moon = new BloodMoon(g);
  g.story = new Story(g);
  g.guide = new Guide(g);
  g.patrol = new Patrol(g, g.zones.wild.map);
  g.events.clock = g.moon.clock = FAR_OFF;
  if (Scenes) g.scenes = new Scenes(g);
  g.nail = new Nail(g);
  g.debt = new Debt(g);
  g.deeds = new Deeds(g, deeds); // mặc định không có việc nào và chương chạy theo `aim`, như trước khi có bước
  Object.defineProperty(g, 'gates', { get: () => g.zones.current.site?.gates ?? [] });
  g.interactAt = (x, z, range) => (g.zones.inTown ? null : g.zones.current.site.interactAt(x, z, range));
  Object.defineProperty(g, 'nearest', { get: () => g.interactAt(p.x, p.z) });
  g.actions = {
    travel: (id, arrive) => g.zones.enter(id, arrive),
    townPortal() {
      if (g.zones.inTown || !p.alive || p.act) return;
      p.perform('cast', 0.9, 0.1, () => g.zones.enter('town'), 'nova');
    },
    interact(o) {
      if (g.zones.settling && (o.to || o.kind === 'portal' || o.kind === 'exit')) return;
      if (g.scenes?.bars(o) || g.deeds.bars(o)) return;
      if (o.kind === 'exit') g.zones.enter(g.zones.outside, 'back');
      else if (o.kind === 'portal') g.zones.enter('crypt1', 'back');
      else if (o.to) g.zones.enter(o.to, o.arrive ?? 'gate');
      else o.use?.();
    },
  };
  const { earn } = p;
  p.earn = function spied(n) { g.xp += n; return earn.call(this, n); };
  const { fromMonster } = Drops.prototype;
  for (const id of ['wild', 'swamp', 'den']) g.zones.record(id).drops.fromMonster = function spied(m) { g.looted.push(m); return fromMonster.call(this, m); };
  // `barren`: con quái không cho gì; main.js bỏ phần kinh nghiệm của nó, monsters.js bỏ phần đồ rơi.
  g.onKill = (m) => {
    g.deaths.push(m.name);
    if (m.room && !m.barren) p.earn(xpOf(m) * g.rift.xp);
    p.slew(m);
    g.events.kill(m);
    g.moon.kill(m);
    g.den.kill(m);
    g.scenes?.kill(m);
    g.deeds.kill(m);
    g.feats.kill(m);
    g.quests.kill(m);
  };
  Object.assign(g.story, { at: chapter === 'end' ? CHAPTERS.length : chapterAt(chapter), met: chapter !== 'end' && met });
  if (saved) {
    restore(g, saved);
    p.xpNext = Infinity;
    g.events.clock = g.moon.clock = FAR_OFF;
  }
  g.zones.enter('town');
  if (zone !== 'town') g.zones.enter(zone);
  return g;
}

function frame(g, dt) {
  const { zones, player: p } = g, { inTown } = zones;
  g.time += dt;
  g.enemyList.length = 0;
  if (!inTown) for (const m of g.monsters.active) if (m.alive) g.enemyList.push(m);
  g.bosses.foes(g.enemyList);
  const boss = g.activeBoss;
  p.update(dt);
  g.input.pressed.clear();
  g.guide.update(dt);
  if (!g.zones.inTown) {
    if (zones.inWild) {
      if (boss) g.events.clear();
      else { g.events.update(dt); g.patrol.update(dt); }
    }
    g.monsters.update(dt);
  }
  g.bosses.update(dt);
  if (!zones.inTown) g.minions.update?.(dt);
  g.moon.update(dt);
  g.scenes?.update(dt);
  g.deeds.update(dt);
  g.debt.update(dt);
  g.story.update(dt);
  g.feats.update(dt);
  g.combat.update();
  g.corpses.update();
  if (!zones.inTown) { g.drops.update(dt); zones.current.site.update(dt); }
}

/** Chạy `seconds` giây game, dừng sớm khi `each` trả true; trả true nếu dừng sớm. Đang đọc câu kể thì game đứng, như Tale thật. */
export function run(g, seconds, each = noop) {
  for (let i = Math.round(seconds / STEP); i > 0; i--) {
    if (g.paused) return false;
    frame(g, STEP);
    if (each() === true) return true;
  }
  return false;
}
/** Boss được thả sau khi nạp model xong. */
export const settled = async (g) => { for (let i = 0; i < 5; i++) await new Promise(setImmediate); run(g, STEP); };

/** Gục thật, nằm `wait` giây rồi mới bấm hồi sinh: đứng dậy ở thành. */
export function perish(g, wait = 0.5) {
  g.player.die();
  assert.equal(g.player.alive, false);
  run(g, wait);
  g.revive();
  assert.equal(g.zones.id, 'town');
  run(g, 0.2);
}

export const alive = (g) => (g.zones.inTown ? [] : g.monsters.active.filter((m) => m.alive));
/** Mỗi lần gọi trả những con vừa trồi lên từ lần gọi trước; con đã chết được dùng lại vẫn tính là con mới. */
export function births(g, was = new Set()) {
  return () => { const now = alive(g), fresh = now.filter((m) => !was.has(m)); was = new Set(now); return fresh; };
}
export const slay = (g, m) => { m.byPlayer = true; m.die(g.player); };
export const props = (g, name) => (g.zones.current.site?.targets ?? []).filter((o) => o.name === name);
export const gateOf = (g) => g.gates.find((o) => o.to === 'town');

/** Tới cạnh vật rồi bấm F, đúng đường main.js đi: vật gần nhất trong tầm với mới nhận phím. */
export function press(g, target) {
  const at = nearestFree(g.dungeon, target.x, target.z);
  g.player.place(at.x, at.z);
  is(g.nearest, target, `đứng ngay cạnh mà F lại trúng ${g.nearest?.name}`);
  g.actions.interact(target);
}
export function touch(g, name) {
  const [target] = props(g, name);
  assert.ok(target, `không có «${name}» để bấm ở ${g.zones.id}`);
  press(g, target);
}

/** Chỗ đứng được cách `from` đúng `r` đơn vị. */
export function away(g, from, r) {
  for (let i = 0; i < 360; i++) {
    const a = (i * Math.PI) / 180, x = from.x + Math.sin(a) * r, z = from.z + Math.cos(a) * r;
    if (canStand(g.dungeon, x, z, 0.8)) return { x, z };
  }
  return assert.fail(`không có chỗ đứng cách ${r}`);
}

// ---- Giữ cổng
export const lampOn = (g) => props(g, 'Canh cổng').length === 1;
export function startWatch(g) {
  if (g.zones.id !== 'wild') g.zones.enter('wild');
  touch(g, 'Canh cổng');
  assert.equal(g.events.current?.kind, 'scene', 'bấm đèn canh thì cảnh phải bắt đầu');
}
/** Hạ từng con ngay khi trồi lên tới khi đủ `size` con. */
export function winWave(g, size = 5) {
  let n = 0;
  const slain = () => { for (const m of alive(g)) if (n < size) { slay(g, m); n++; } return n >= size; };
  assert.ok(slain() || run(g, 40, slain), `đợt chỉ ra ${n} trên ${size} con`);
  assert.equal(alive(g).length, 0);
}
/** Chờ con đầu của đợt kế; trả số giây đã chờ. */
export function nextWave(g, most = 10) {
  const from = g.time;
  assert.ok(run(g, most, () => alive(g).length > 0), 'đợt kế không tới');
  return g.time - from;
}
export function threeWaves(g, size = 5) {
  for (let w = 1; w <= 3; w++) { nextWave(g); winWave(g, size); }
}
export const lieDown = (g) => assert.ok(run(g, 90, () => !g.events.current), 'mẹ Gorrim không nằm xuống');
export function guardAll(g, size = 5) { startWatch(g); threeWaves(g, size); lieDown(g); }

// ---- Hang và đầm
export const CLUES = ['Chiếc giày trẻ con', 'Chùm chìa khóa gãy', 'Vạch đếm ngày'], LEADER = 'Kẻ Gõ Cuối Cùng', EGG = 'Ổ trứng';
/** Chạm rồi gấp câu kể lại; trả những con vừa trồi lên. */
export function readClue(g, name) {
  const before = new Set(alive(g));
  touch(g, name);
  assert.equal(typeof g.closeTale, 'function', 'chạm dấu vết thì phải hiện câu kể');
  g.closeTale();
  run(g, 0.5);
  return alive(g).filter((m) => !before.has(m));
}
export const leaders = (g) => alive(g).filter((m) => m.name === LEADER);
export const slayAll = (g, test = () => true) => { for (const m of alive(g)) if (test(m)) slay(g, m); run(g, 0.2); };
export const cleared = (g) => Boolean(g.zones.record('den').map.cleared);
export async function smash(g, n = 1) { for (let i = 0; i < n; i++) touch(g, EGG); await settled(g); }
export const bossUp = (g) => (g.bosses.here?.alive ? g.bosses.here : null);
/** Bước vào bãi, chờ boss vào trận rồi kết liễu bằng một đòn thật của người chơi. */
export function killBoss(g) {
  const b = bossUp(g);
  assert.ok(b, 'không có boss để hạ');
  g.player.place(b.homeX + 5, b.homeZ);
  run(g, 1);
  is(g.activeBoss, b);
  b.hp = 1;
  assert.ok(run(g, 10, () => { if (b.alive && !b.invulnerable) g.combat.hitEnemy(b, g.player, 1000); return !b.alive; }), 'boss không gục');
  run(g, 0.2);
}

export const wire = (g) => JSON.parse(JSON.stringify(snapshot(g), (_, v) => (v === Infinity ? 1e300 : v)));
