// Trận mô phỏng cho test cân bằng: người chơi, chiêu, lính, quái và boss đều là code thật; hình, tiếng giả; tay người do `pilot` đóng.
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { lineClear, nearestFree } from '../src/world/pathfinding.js';
import { Combat } from '../src/combat/combat.js';
import { Corpses } from '../src/combat/corpses.js';
import { Projectiles } from '../src/combat/projectiles.js';
import { inShape } from '../src/combat/shapes.js';
import { dist, yawTo } from '../src/entities/actor.js';
import { createBots } from '../src/entities/bots.js';
import { Abbess } from '../src/entities/abbess.js';
import { Boss } from '../src/entities/boss.js';
import { Captain } from '../src/entities/captain.js';
import { Colossus } from '../src/entities/colossus.js';
import { DEFS } from '../src/entities/defs/index.js';
import { Ferryman } from '../src/entities/ferryman.js';
import { debut } from '../src/entities/boss.js';
import { Matron } from '../src/entities/matron.js';
import { CLASSES } from '../src/classes/index.js';
import { Minions } from '../src/entities/minions.js';
import { createRig } from '../src/entities/models.js';
import { Monsters, roomLevel } from '../src/entities/monsters.js';
import { Player } from '../src/entities/player.js';
import { generateItem, itemPower, SLOTS } from '../src/loot/items.js';
import { xpOf } from '../src/rpg/level.js';
import { WARDENS, Wardens } from '../src/rpg/wardens.js';
import { REGIONS } from '../src/world/regions.js';
import { C, openMap } from './world.js';

// Node không nạp được GLB: Player dùng rig dựng bằng code, rồi bị thay ngay bằng rig giả.
for (const { rig } of Object.values(CLASSES)) delete DEFS[rig];
createRig('necromancer', true).constructor.prototype.setOutfit = () => {};

const STEP = 1 / 60;
const quiet = () => new Proxy({}, { get: () => () => {} });
const makeRig = () => ({ group: new Object3D(), height: 2, weaponBase: new Object3D(), weaponTip: new Object3D(), update() {}, flash() {}, setGlow() {}, setTint() {}, reset() {}, setOutfit() {} });
const effects = new Proxy({}, { get: (_, key) => (key === 'telegraph' ? () => ({ cancel() {} }) : key === 'createAura' ? () => new Object3D() : () => {}) });

const bossFx = new Proxy({}, { get: () => () => ({ obj: new Object3D(), ripe: 0 }) });
const BOSSES = { malgrath: (g) => new Boss(g, makeRig), matron: (g) => new Matron(g, makeRig(), bossFx), colossus: (g) => new Colossus(g, makeRig(), bossFx), abbess: (g) => new Abbess(g, makeRig(), bossFx, makeRig), captain: (g) => new Captain(g, makeRig(), bossFx, makeRig), ferryman: (g) => new Ferryman(g, makeRig(), bossFx) };

// `depth`: hầm người chơi thường đang ở lúc đạt cấp đó; `gear`: độ hiếm cả tám món, null là tay không.
// `tier`: bậc của vùng, mặc định 1; `power`: sức của đồ nếu nó không nhặt ở Hầm Mộ.
export const STAGES = { 1: { depth: 1, gear: null }, 6: { depth: 2, gear: 1 }, 12: { depth: 4, gear: 2 }, 30: { depth: 12, gear: 2 } };

function makeGame(seed, map, { level, depth, gear, worn, power = itemPower(depth) }, { cls = 'necromancer', learn = [], ranks, slots, alert = 0.8, hold = 0, still = false }, bots) {
  const rng = makeRng(seed);
  const g = {
    alert, hold, still, time: 0, scene: new Scene(), rng, dungeon: map, enemyList: [], hovered: null, controlMode: 'click', effects, bots: [], nearest: null,
    camera: { shake() {} }, audio: quiet(), particles: quiet(), lighting: quiet(), postfx: quiet(), debris: quiet(), decals: quiet(), boneFx: quiet(), bloodFx: quiet(),
    ui: { damageNumber() {}, toast() {}, banner() {}, showDeath() {}, showVictory() {}, levelUp() {}, dropAt: () => null, chat: { event() {} } },
    drops: { fromMonster() {}, fromBoss() {} }, interactAt: () => null,
    input: { held: new Set(), pressed: new Set(), mouse: { down: false, clicked: false }, ground: { x: 0, z: 0 } },
    boss: { alive: false, engaged: false },
  };
  g.zones = { name: 'dungeon', depth, dungeon: { map }, rally() { g.heroes = [g.player, ...g.bots, ...(g.minions?.active ?? [])]; } };
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  g.projectiles = new Projectiles(g);
  g.corpses = new Corpses(g, { update() {} });
  const p = (g.player = new Player(g, cls));
  Object.assign(p, { rig: makeRig(), trail: quiet(), level });
  p.tree.points = level + 1;
  for (const id of learn) {
    const r = p.tree.add(id);
    if (!r.ok) throw new Error(`Lối chơi cấp ${level}, nút ${id}: ${r.reason}`);
  }
  if (ranks) p.tree.ranks = { ...ranks }; // đo riêng một nút, không qua luật cộng điểm
  slots?.forEach((id, i) => p.tree.assign(i, id));
  if (gear !== null) for (const slot of Object.keys(SLOTS)) p.inventory.equipment[slot] = generateItem(rng, power, 0, { slot, rarity: gear });
  Object.assign(p.inventory.equipment, worn); // đồ thật nhặt được, thay cho bộ đều bậc
  p.refreshStats();
  p.hp = p.maxHp;
  p.energy = p.maxEnergy;
  g.minions = new Minions(g, makeRig);
  g.zones.rally();
  if (bots) g.bots = createBots(g, makeRig);
  g.onKill = (m) => { p.slew(m); g.log.kills++; g.onSlain?.(m); };
  g.log = { damage: 0, by: {}, taken: 0, kills: 0, casts: {}, low: 1, eaten: 0, braced: 0, worst: 0, hurtBy: {} };
  spy(g);
  return g;
}

// Sát thương tính theo máu mất thật, không tính phần thừa của đòn kết liễu.
function spy(g) {
  const { combat, log, player: p } = g, { hitEnemy, hurtHero, strike } = combat;
  combat.hitEnemy = function spied(m, source, ...rest) {
    const hp = Math.max(0, m.hp), n = hitEnemy.call(this, m, source, ...rest), real = Math.min(hp, n);
    if (source === p || source.owner === p) log.damage += real;
    const by = source === p ? 'player' : source.type;
    log.by[by] = (log.by[by] ?? 0) + real;
    return n;
  };
  combat.hurtHero = function spied(h, ...rest) {
    const n = hurtHero.call(this, h, ...rest);
    if (h === p) {
      const share = n / p.maxHp, by = rest[1]?.type ?? 'khác';
      log.taken += share;
      log.worst = Math.max(log.worst, share);
      log.hurtBy[by] = (log.hurtBy[by] ?? 0) + share;
    }
    return n;
  };
  const { take } = g.corpses;
  g.corpses.take = function spied(...args) { const got = take.apply(this, args); log.eaten += got.length; return got; };
  combat.strike = function spied(shape, delay, ...rest) {
    strike.call(this, shape, delay, ...rest);
    Object.assign(this.strikes.at(-1), { born: g.time, due: g.time + delay });
  };
}

const around = (list, at, r) => { let n = 0; for (const m of list) if (Math.hypot(m.x - at.x, m.z - at.z) < r + m.r) n++; return n; };
const densest = (list, from, r) => list.reduce((a, m) => { const n = around(list, m, r) - dist(from, m) * 0.01; return n > a.n ? { m, n } : a; }, { m: null, n: -1 }).m;
const bigOr = (list, n, min) => n >= min || (n > 0 && list.some((m) => m.heavy));

// Khi nào đáng bấm và ngắm vào đâu; trả về null là chưa bấm.
export const near = (r, min) => ({ p, foes }) => (bigOr(foes, around(foes, p, r), min) ? p : null);
export const crowd = (r, range, min) => ({ p, foes }) => {
  const list = foes.filter((m) => dist(m, p) < range), m = densest(list, p, r);
  return m && bigOr(list, around(list, m, r), min) ? m : null;
};
const corpse = (r, range, min) => ({ g, p, foes }) => {
  let best = null, most = min - 1;
  for (const c of g.corpses.list) if (dist(c, p) < range) { const n = around(foes, c, r); if (n > most) { most = n; best = c; } }
  return best;
};
const unmarked = (test) => (s) => { const at = crowd(5, 13, 2)(s); return at && !test(s.g, at) ? at : null; };
const raise = (type) => ({ g, p }) => (g.minions.count(type) < g.minions.cap(type) ? g.corpses.list.find((c) => dist(c, p) < 14 && c.until > g.time + 0.5) : null);
export const USE = { // lớp mới thêm chiêu của mình vào đây từ test riêng: USE.bar_x = near(4, 2)
  cleave: near(4, 2), nova: near(5.5, 3), bonestorm: near(5, 3),
  spear: crowd(1.5, 12, 1), spirit: crowd(3, 13, 1), prison: crowd(3.2, 11, 2), drain: crowd(6, 11, 2), wave: crowd(4, 11, 3), meteor: crowd(5, 13, 3),
  burst: corpse(3.4, 13, 1), tendrils: corpse(6.5, 13, 3),
  mist: ({ p, foes }) => (p.hp < p.maxHp * 0.55 && around(foes, p, 5) ? p : null),
  warriors: raise('skeleton'), mages: raise('skelmage'),
  golem: ({ g, p, foes }) => (g.minions.count('golem') < g.minions.cap('golem') && foes.length ? p : null), army: crowd(5, 13, 3),
  amplify: unmarked((g, m) => g.combat.marked(m, 'amplify')), decrepify: unmarked((g, m) => m.weakUntil > g.time),
  dragon: crowd(4, 14, 3), demon: near(8, 3), gate: crowd(7, 13, 4),
};
const REACT = 0.3; // phản xạ; `build.alert` là tỉ lệ vòng đỏ được để ý tới, 0 là không né gì; `build.still`: chỉ biết áp vào mà chém, không né, không làm theo luật của trùm

const ARENA = 12; // bán kính vòng đá ngoài trời; phòng boss trong hầm thì có tường chặn sẵn
// Hai bài học của boss vùng: ra khỏi vũng độc và triều độc, núp sau cột than khi nó sắp lao; và đừng để bị dồn khỏi bãi. Trả về chỗ phải tới, null là đứng đâu cũng được.
function shelter({ boss, player: p, dungeon }) {
  if (!boss.engaged) return null;
  const errand = boss.errand?.(p); // đèn hiệu phải thắp, đồng xu phải nhặt
  if (errand) return errand;
  if (boss.sight && boss.pillars.length) {
    const far = boss.pillars.filter((c) => dist(c, boss) > 5); // cột sát nó thì cú húc chưa đủ đà
    const c = (far.length ? far : boss.pillars).reduce((a, b) => (dist(b, p) < dist(a, p) ? b : a)), l = dist(c, boss) || 1, at = { x: c.x + ((c.x - boss.x) / l) * 2.6, z: c.z + ((c.z - boss.z) / l) * 2.6 };
    return dist(at, p) > 0.6 ? at : null;
  }
  if (!boss.peril?.(p)) return boss.type !== 'boss' && Math.hypot(p.x - boss.homeX, p.z - boss.homeZ) > ARENA ? { x: boss.homeX, z: boss.homeZ } : null;
  for (let r = 1; r < 14; r++) for (let i = 0; i < 12; i++) {
    const at = { x: p.x + Math.sin(i * 0.5236) * r, z: p.z + Math.cos(i * 0.5236) * r, r: p.r };
    if (boss.contains(at) && !boss.peril(at) && lineClear(dungeon, p.x, p.z, at.x, at.z, p.r)) return at;
  }
  return null;
}

// Một người chơi khá: né vòng đỏ, bấm chiêu theo thứ tự ưu tiên, chờ đủ năng lượng cho chiêu quan trọng hơn, còn lại chém thường.
function pilot(g, order) {
  const { player: p, input } = g, { held, pressed, mouse, ground } = input;
  held.clear();
  pressed.clear();
  mouse.down = false;
  g.hovered = null;
  const aim = (at) => { ground.x = at.x; ground.z = at.z; };
  if (!g.still) for (const s of g.combat.strikes) {
    if (g.time < s.born + REACT || !inShape(s.shape, p.x, p.z, p.r + 0.2)) continue;
    if ((s.seen ??= g.rng.chance(g.alert)) === false) continue;
    let yaw = yawTo(s.shape, p);
    if (s.shape.type === 'ring') yaw += Math.PI;
    if (s.shape.type === 'line') yaw = s.shape.yaw + (Math.sin(yaw - s.shape.yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2);
    aim({ x: p.x + Math.sin(yaw) * 5, z: p.z + Math.cos(yaw) * 5 });
    if (p.act || s.due - g.time < 0.35) pressed.add('Space');
    mouse.down = true;
    return;
  }
  const refuge = !g.still && shelter(g);
  if (refuge) { aim(refuge); mouse.down = true; return; }
  // Oan Hồn đang mờ thì không đánh trúng: người chơi đánh con khác, hết con khác thì đợi nó hiện.
  const foes = g.enemyList.filter((m) => m.alive && !(m.type === 'wraith' && m.invulnerable) && !(g.still && g.boss.brood.includes(m)) && dist(m, p) < 18 && lineClear(g.dungeon, p.x, p.z, m.x, m.z, 0.2));
  if (!foes.length) return g.wander?.(aim);
  if (!p.act?.skill) {
    const view = { g, p, foes };
    for (const id of order) {
      const s = p.book[id], i = p.tree.slots.indexOf(id);
      if (i < 0 || s.cd > 0) continue;
      const at = USE[id](view);
      if (!at) continue;
      if (p.energy < s.cost && !(p.tree.has('blood_key') && p.hp > p.maxHp * 0.6)) break;
      aim(at);
      pressed.add(i < 4 ? `Digit${i + 1}` : ['Mouse2', 'KeyA'][i - 4]);
      return;
    }
  }
  const t = foes.reduce((a, b) => (dist(b, p) - b.r < dist(a, p) - a.r ? b : a));
  aim(t);
  mouse.down = true;
  if (dist(t, p) < (g.hold || Math.max(2.9, p.cls.reach - 4)) + t.r) { g.hovered = t; held.add('ShiftLeft'); }
}

function step(g, order) {
  const { player: p, log } = g;
  g.time += STEP;
  g.enemyList.length = 0;
  for (const m of g.monsters.active) if (m.alive) g.enemyList.push(m);
  if (g.boss.alive && g.boss.engaged) g.enemyList.push(g.boss, ...g.boss.brood.filter((e) => e.alive));
  pilot(g, order);
  p.update(STEP);
  // Lướt có thể hủy chiêu trước nhịp tung nên chỉ đếm khi đã tung thật.
  const { act } = p;
  if (act?.skill && act.fired && !act.counted) { act.counted = true; log.casts[act.skill.id] = (log.casts[act.skill.id] ?? 0) + 1; }
  for (const b of g.bots) b.update(STEP);
  g.monsters.update(STEP);
  if (g.boss.update) g.boss.update(STEP);
  g.minions.update(STEP);
  g.combat.update();
  g.corpses.update();
  g.projectiles.update(STEP);
  if (p.frailty < 1) log.braced += STEP;
  log.low = Math.min(log.low, p.hp / p.maxHp);
}

// Cùng seed thì cùng trận: vài chỗ trong game dùng thẳng Math.random.
function seeded(seed, fn) {
  const { random } = Math;
  Math.random = makeRng(seed + 77).next;
  try { return fn(); } finally { Math.random = random; }
}

const fill = (g) => {
  for (const type of ['skeleton', 'skelmage', 'golem']) while (g.minions.count(type) < g.minions.cap(type)) g.minions.summon(type, g.player.x, g.player.z);
};
const report = (g, extra) => ({ time: g.time, dps: g.log.damage / g.time, alive: g.player.alive, hp: g.player.hp / g.player.maxHp, ...g.log, minions: g.minions.active.length, ...extra });

// Luôn có 8 quái thường quanh người trong `seconds` giây; gục là hết trận.
// `types`: đội hình, lặp lại cho đủ `size`. `bulk`: nhân máu quái, vì quái chết một đòn thì chỉ đo được tốc độ bù quái, không đo được sát thương.
export function horde(build, level, seed, { seconds = 40, stage = STAGES[level], size = 8, bulk = 5, types = ['ghoul', 'ghoul', 'ghoul', 'cultist'] } = {}) {
  return seeded(seed, () => {
    const map = { ...openMap(), rooms: [], start: { cx: 36, cz: 36 } }, g = makeGame(seed, map, { level, ...stage }, build);
    g.player.place(C, C);
    g.monsters = new Monsters(g, makeRig, { map, depth: stage.depth });
    fill(g);
    const tier = roomLevel(30, stage.depth, stage.tier), queue = [];
    const enter = (type, far) => {
      const a = g.rng.range(0, Math.PI * 2);
      const m = g.monsters.spawn(type, g.player.x + Math.sin(a) * far, g.player.z + Math.cos(a) * far, null, tier);
      m.target = g.player;
      m.hp = m.maxHp *= bulk;
    };
    for (let i = 0; i < size; i++) enter(types[i % types.length], 7);
    g.onSlain = (m) => queue.push({ type: m.type, at: g.time + 0.3 });
    while (g.time < seconds && g.player.alive) {
      step(g, build.order);
      while (queue[0]?.at <= g.time) enter(queue.shift().type, 6);
    }
    return report(g);
  });
}

// Đánh boss thật tới khi một bên gục hoặc hết giờ. Boss vùng thả vào phòng boss của hầm, ở bậc gốc của nó.
export function duel(build, level, seed, { limit = 240, stage = STAGES[level], boss = 'malgrath', first = false } = {}) {
  return seeded(seed, () => {
    const map = generateDungeon(seed), g = makeGame(seed, map, { level, ...stage }, build), p = g.player;
    g.monsters = new Monsters(g, makeRig, { map: { ...map, rooms: [] }, depth: stage.depth });
    g.boss = BOSSES[boss](g);
    g.boss.load(map, stage.depth, { onDeath: boss === 'malgrath' ? null : g.onKill });
    if (first) debut(g, g.boss);
    const at = nearestFree(map, g.boss.x, g.boss.z + 7);
    p.place(at.x, at.z);
    fill(g);
    g.wander = (aim) => { aim(g.boss); g.input.mouse.down = true; }; // lùi quá xa thì quay lại
    while (g.time < limit && p.alive && g.boss.alive) step(g, build.order);
    return report(g, { won: !g.boss.alive, left: g.boss.hp / g.boss.maxHp });
  });
}

// Đi từ cửa hầm dọn `rooms` phòng gần nhất, bầy và tinh anh như thật, tỉ lệ bầy theo `region`. `spend`: nút học dần khi lên cấp; có nó mới tính kinh nghiệm.
export function crawl(build, level, seed, { rooms = 3, limit = 240, bots = false, spend = null, region, stage = STAGES[level] } = {}) {
  return seeded(seed, () => {
    const map = Object.assign(generateDungeon(seed), { region, tier: stage.tier }), g = makeGame(seed, map, { level, ...stage }, build, bots), p = g.player, todo = [...(spend ?? [])];
    g.monsters = new Monsters(g, makeRig, { map, depth: stage.depth });
    g.zones.rally();
    const goal = g.monsters.rooms.slice(0, rooms), marks = [];
    if (spend) g.onSlain = (m) => {
      p.earn(xpOf(m));
      while (p.tree.points && todo.length) p.tree.add(todo.shift());
      p.refreshStats();
    };
    g.wander = (aim) => { const r = goal[marks.length]; aim({ x: r.px, z: r.pz }); g.input.mouse.down = true; };
    while (g.time < limit && p.alive && marks.length < goal.length) {
      step(g, build.order);
      while (goal[marks.length]?.left <= 0) marks.push(g.time);
    }
    return report(g, { won: marks.length === goal.length, marks, level: p.level });
  });
}

// Trận với một kẻ giữ hầm cùng hộ vệ, trong hầm thật của nó; `ROVERS` thì truyền `def` để cho đứng thế chỗ.
export function guardian(build, level, seed, { region, stage, def = null, limit = 180 } = {}) {
  return seeded(seed, () => {
    const map = generateDungeon(seed, { ...REGIONS[region], region, gen: null, side: true, lair: null, links: ['wild'], caves: [] }), g = makeGame(seed, map, { level, ...stage }, build), p = g.player;
    g.monsters = new Monsters(g, makeRig, { map, depth: stage.depth });
    g.drops.loot = () => null;
    g.drops.spawn = () => {};
    g.zones.current = { id: region, map: { ...map, region }, memo: {}, monsters: g.monsters };
    const mine = WARDENS[region];
    if (def) WARDENS[region] = def;
    const w = new Wardens(g);
    p.place(toWorld(map.end.cx), toWorld(map.end.cz));
    w.settle(g.zones.current);
    if (def) { if (mine) WARDENS[region] = mine; else delete WARDENS[region]; }
    const [boss] = w.foes, { update } = g.combat;
    g.combat.update = function stepped() { w.update(STEP); update.call(this); };
    fill(g);
    g.wander = (aim) => { aim(boss); g.input.mouse.down = true; };
    while (g.time < limit && p.alive && boss.alive) step(g, build.order);
    return report(g, { won: !boss.alive, left: boss.hp / boss.maxHp });
  });
}
