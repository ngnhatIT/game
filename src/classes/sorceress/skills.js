import { dist, turn, yawTo } from '../../entities/actor.js';
import { canStand, findPath, moveCircle } from '../../world/pathfinding.js';
import { toCell, toWorld } from '../../world/dungeon.js';
import { inShape } from '../../combat/shapes.js';
import data from './data.js';
import { FIRE, ash, clampAim, glint, growth, has, later, numsOf, pct, reach, smite, smoke, tug, up, windUp } from '../../combat/skills/shared.js';

export const ICE = 0x4ab4ff, ICE_DEEP = 0x0c3a78, VOLT = 0x5a70ff, VOLT_DEEP = 0x101a6a;
const BRANCH = Object.fromEntries(Object.entries(data.layout).flatMap(([branch, { skills }]) => skills.map(([id]) => [id, branch])));
// Viết thẳng số màu lửa: file này nằm trong vòng nạp của shared.js nên lúc nạp chưa đọc được FIRE.
const CHARGE = { fire: [0xff6a1a, 0x3a0a04], ice: [ICE, ICE_DEEP], storm: [VOLT, VOLT_DEEP] };
const BURN = 4, FROZEN = 1, THAW = 3; // giây: cháy, đóng băng, miễn đóng băng sau khi tan
const RANGE = 12;

const refund = (p, amount) => { p.energy = Math.min(p.maxEnergy, p.energy + amount); };
const nearestTo = (g, at, range, skip) => {
  let best = null, d = range;
  for (const m of g.enemies()) {
    const l = dist(m, at) - m.r;
    if (m.alive && !m.invulnerable && !skip?.has(m) && l <= d) { best = m; d = l; }
  }
  return best;
};

// Tung chiêu: lấy đà theo màu nhánh; Quá Tải và Bão Nghe Lời ăn theo mọi chiêu nên nằm ở đây.
function go(g, p, id, stage, radius, release) {
  const branch = BRANCH[id], [color, color2] = CHARGE[branch];
  return windUp(g, p, stage, { radius, color, color2 }, () => {
    release();
    if (branch === 'storm' && up(p, 'sor_storm_key')) p.buff('sor_storm_key', 5, { name: 'Quá Tải', color: '#b9a2ff', might: Math.min(0.16, (p.buffs.sor_storm_key?.might ?? 0) + 0.04) });
    if (id === 'sor_storm' || !(p.tempest?.until > g.time) || !has(p, 'sor_storm_call')) return;
    const foe = nearestTo(g, p.aim, 6) ?? nearestTo(g, p, RANGE);
    if (foe) thunder(g, p, foe.x, foe.z, 1.5 * p.tempest.k);
  });
}

// ---- Ba luật của ba nguyên tố
// Lửa: để lại dấu cháy, đặt TRƯỚC đòn để con chết ngay cũng tính là đang cháy.
export function burn(g, p, m, mult, opts) {
  g.combat.expose(m, 'burn', 0, BURN);
  return smite(g, p, m, mult, { color: 0x8a2a08, ...opts });
}

function freeze(g, p, m, seconds = FROZEN) {
  if (!m.alive || m.heavy || m.invulnerable || g.combat.marked(m, 'thaw')) return;
  seconds += 0.25 * (p.tree?.rank('sor_deepcold') ?? 0);
  g.combat.hold(m, seconds);
  g.combat.expose(m, 'frozen', 0, seconds);
  g.combat.expose(m, 'thaw', 0, seconds + THAW);
  g.sorFx?.encase(m, seconds);
  g.audio.play('shatter', { x: m.x, z: m.z, volume: 0.35 });
}

// Băng: làm chậm; con đang chậm mà trúng tiếp thì đóng băng.
export function chill(g, p, m, mult, { hard = false, seconds = 2, ...opts } = {}) {
  const cold = m.slowUntil > g.time;
  const dealt = smite(g, p, m, mult, { color: 0x9adfff, ...opts, slow: seconds });
  if (dealt && (cold || hard)) freeze(g, p, m, hard === true ? FROZEN : hard || FROZEN);
  return dealt;
}

const zap = (g, p, m, mult, opts) => smite(g, p, m, mult, { color: 0x4a5ad0, ...opts });

// `hit(m)` cho mọi quái trong vùng; quái trong `seen` bỏ qua, trúng rồi thì thêm vào.
function each(g, shape, hit, seen) {
  for (const m of g.enemies()) {
    if (!m.alive || seen?.has(m) || !inShape(shape, m.x, m.z, m.r)) continue;
    seen?.add(m);
    hit(m);
  }
}
const disc = (x, z, radius) => ({ type: 'circle', x, z, radius });

// Đạn bay từ tay theo `yaw`: dừng ở con đầu tiên chạm phải hoặc cuối đường, rồi gọi `land(at, m)`.
function missile(g, p, yaw, { speed, length, radius }, show, land) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw), at = { x: p.x + sin * 0.6, z: p.z + cos * 0.6, yaw };
  const far = reach(g, p.x, p.z, yaw, length);
  const flow = g.combat.during(far / speed, (k, dt) => {
    // Bước ngắn để đạn nhanh không nhảy qua quái lúc tụt khung hình.
    for (let left = speed * dt; left > 0; left -= 0.4) {
      const step = Math.min(left, 0.4);
      at.x += sin * step; at.z += cos * step;
      const m = nearestTo(g, at, radius);
      if (!m) continue;
      flow.on = false;
      return land(at, m);
    }
  }, () => land(at, null));
  show(at, () => flow.on);
}

const FLASHES = { t: -1 }; // đèn chớp chỉ có hai cái: nổ dồn thì con sau dùng lại, không giành nhau
const flash = (g, x, z, color, power, seconds = 0.3) => {
  if (g.time >= FLASHES.t || g.time < FLASHES.t - 1) { FLASHES.t = g.time + 0.12; g.lighting.flash(x, 2.2, z, color, power, seconds); }
};

// ==================== HỎA ====================
const BOLT = { hit: 1.65, radius: 2.2, speed: 21, length: 15, split: 0.4, fan: 0.6 };

// `tongues`: nổ bằng lưỡi lửa phun từ đất thay cho cầu lửa.
function blaze(g, x, z, radius, volume = 0.6, tongues = null, life = 7) {
  if (tongues) g.sorFx?.blast(x, z, { radius, ...tongues });
  else g.sorFx?.boom(x, z, { radius });
  g.decals?.add(x, z, { kind: 'scorch', radius: radius * 0.85, color: FIRE, life, yaw: x * 7 });
  flash(g, x, z, FIRE, 10 + radius * 5);
  g.audio.play('explosion', { x, z, volume });
  g.camera.shake(0.07 * radius);
}

function bolt(g, p, aim) {
  const { k } = numsOf(p, FREE), yaw = yawTo(p, aim), triple = has(p, 'sor_bolt_triple'), mult = BOLT.hit * k * (triple ? BOLT.fan : 1), radius = BOLT.radius * (up(p, 'sor_bolt_wide') ? 1.25 : 1);
  go(g, p, 'sor_bolt', ['attack', 0.17, 0.22, 'attack1'], 1.8, () => {
    g.audio.play('shoot', p);
    for (const off of triple ? [-0.24, 0, 0.24] : [0]) {
      missile(g, p, yaw + off, { speed: BOLT.speed, length: BOLT.length, radius: 0.35 }, (at, valid) => g.sorFx?.fireball(at, { valid }), ({ x, z }) => {
        blaze(g, x, z, radius);
        g.sorFx?.blast(x, z, { radius: radius * 0.95, core: 0, n: 14, tall: 1.05, hold: 0.34 });
        const seen = new Set();
        each(g, disc(x, z, radius), (m) => burn(g, p, m, mult, { knock: 0.5, launch: 3 }), seen);
        if (!up(p, 'sor_bolt_split')) return;
        for (let i = 0; i < 3; i++) {
          const m = nearestTo(g, { x, z }, 7, seen);
          if (!m) break;
          seen.add(m);
          g.sorFx?.ember({ x, z }, m, 0.22);
          later(g, p, 0.22, () => { if (m.alive) burn(g, p, m, mult * BOLT.split); g.sorFx?.boom(m.x, m.z, { radius: 1 }); });
        }
      });
    }
  });
}

const INFERNO = { time: 1.6, step: 0.16, hit: 0.5, radius: 8, arc: 0.85, turn: 7 };
// Nhịp nào để lại vết cháy nào: ít thôi, dấu đất cả trận dùng chung một vòng ô.
const SCORCH = { 2: [[0.36, -0.1, 1.5], [0.8, 0.14, 2.3]], 7: [[0.62, 0.05, 1.9]] };

function inferno(g, p, aim) {
  const { k } = numsOf(p, BREATH), walk = has(p, 'sor_inferno_walk'), seconds = INFERNO.time + (up(p, 'sor_inferno_long') ? 0.6 : 0), rend = up(p, 'sor_inferno_rend');
  p.yaw = yawTo(p, aim);
  go(g, p, 'sor_inferno', ['cast', 0.2, walk ? 0.12 : seconds, 'channel'], 2.4, () => {
    const { act } = p, cone = { type: 'cone', x: p.x, z: p.z, yaw: p.yaw, radius: INFERNO.radius, arc: INFERNO.arc };
    let beats = 0;
    g.audio.play('bloodWave', p);
    const flow = g.combat.during(seconds, (t, dt) => {
      if (!walk && p.act !== act) { flow.on = false; return; } // lướt hoặc bị ngắt là tắt lửa
      if (walk) turn(cone, yawTo(p, p.aim), INFERNO.turn, dt);
      else { turn(p, yawTo(p, p.aim), INFERNO.turn, dt); cone.yaw = p.yaw; }
      cone.x = p.x; cone.z = p.z;
      for (; t * seconds >= beats * INFERNO.step; beats++) {
        each(g, cone, (m) => { if (burn(g, p, m, INFERNO.hit * k, { knock: 0.12 }) && rend) g.combat.expose(m, 'inferno', 0.15, 4); });
        for (const [share, side, r] of SCORCH[beats] ?? []) { // đất cháy theo hình quạt, xa dần thì loang rộng
          const a = cone.yaw + side, d = share * INFERNO.radius;
          g.decals?.add(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, { kind: 'scorch', radius: r, color: FIRE, life: 13, yaw: a + beats });
        }
        if (beats % 3 === 0) { g.audio.play('dash', { x: p.x, z: p.z, volume: 0.5 }); flash(g, p.x + Math.sin(cone.yaw) * 3, p.z + Math.cos(cone.yaw) * 3, FIRE, 20, 0.5); }
        g.camera.shake(0.06);
      }
    });
    g.sorFx?.breath(cone, { radius: INFERNO.radius, arc: INFERNO.arc, valid: () => flow.on });
  });
}

const WALL = { length: 9, width: 1.9, time: 5, step: 0.5, hit: 0.62, ring: 4, share: 0.85 };

function wall(g, p, aim) {
  const { k } = numsOf(p, BLAZE), at = clampAim(g, p, aim, RANGE), face = yawTo(p, aim), ring = has(p, 'sor_wall_ring'), mire = up(p, 'sor_wall_mire');
  const length = WALL.length + (up(p, 'sor_wall_wide') ? 4 : 0), radius = WALL.ring * (up(p, 'sor_wall_wide') ? 1.25 : 1);
  go(g, p, 'sor_wall', ['cast', 0.26, 0.3, 'cast2'], 2.8, () => {
    const yaw = face + Math.PI / 2, area = ring ? disc(at.x, at.z, radius) : { type: 'line', x: at.x - Math.sin(yaw) * length / 2, z: at.z - Math.cos(yaw) * length / 2, yaw, length, width: WALL.width };
    g.sorFx?.wall(at.x, at.z, yaw, ring ? { ring: radius, duration: WALL.time } : { length, duration: WALL.time });
    g.audio.play('explosion', { ...at, volume: 0.5 });
    g.audio.play('meteorFall', { ...at, volume: 0.4 });
    for (let i = 0, n = ring ? 7 : Math.round(length / 1.8); i < n; i++) { // than tắt rồi đất vẫn còn cháy đen một vệt
      const a = ring ? (i / n) * Math.PI * 2 : yaw, d = ring ? radius : ((i + 0.5) / n - 0.5) * length;
      g.decals?.add(at.x + Math.sin(a) * d, at.z + Math.cos(a) * d, { kind: 'scorch', radius: 1.6, color: FIRE, life: WALL.time + 8, yaw: i * 2.4 });
    }
    flash(g, at.x, at.z, FIRE, 30, 0.7);
    g.camera.shake(0.25);
    for (let i = 0; i < WALL.time / WALL.step; i++) later(g, p, i * WALL.step, () => each(g, area, (m) => burn(g, p, m, WALL.hit * k * (ring ? WALL.share : 1), { slow: mire ? 1 : 0 })));
  });
}

const HYDRA = { time: 9, step: 0.85, hit: 0.54, heads: 3, range: 11, blast: 2, twin: 0.65 };

function hydra(g, p, aim) {
  const { k } = numsOf(p, SERPENT), at = clampAim(g, p, aim, RANGE), twin = has(p, 'sor_hydra_twin'), heads = HYDRA.heads + (up(p, 'sor_hydra_head') ? 1 : 0), blast = up(p, 'sor_hydra_blast');
  go(g, p, 'sor_hydra', ['cast', 0.32, 0.34, 'cast2'], 3, () => {
    const raise = ({ x, z }, mult) => {
      let beats = 0;
      const flow = g.combat.during(HYDRA.time, (t) => {
        // Các đầu khạc lệch nhịp nhau.
        for (; t * HYDRA.time >= 0.5 + beats * HYDRA.step / heads; beats++) {
          const i = beats % heads, skip = new Set();
          let foe = null;
          for (let n = 0; n <= i; n++) { const m = nearestTo(g, { x, z }, HYDRA.range, skip); if (!m) break; foe = m; skip.add(m); }
          if (!foe) continue;
          const yaw = yawTo({ x, z }, foe), a = (i / heads) * Math.PI * 2 + 3.93, from = { x: x + Math.sin(a) * 0.7, z: z + Math.cos(a) * 0.7 };
          view?.spit(i, yaw);
          g.audio.play('shoot', { x, z, volume: 0.4 });
          g.projectiles.fire({ ...from, y: 1.9, yaw: yawTo(from, foe), speed: 19, color: FIRE, size: 0.34, source: p, mult, life: 0.8, hit: { color: 0x8a2a08 },
            onHit(m) {
              g.combat.expose(m, 'burn', 0, BURN);
              if (!blast) return;
              g.sorFx?.boom(m.x, m.z, { radius: HYDRA.blast * 0.8 });
              each(g, disc(m.x, m.z, HYDRA.blast), (o) => { if (o !== m) burn(g, p, o, mult / 2); });
            } });
        }
      });
      const view = g.sorFx?.hydra(x, z, { heads, duration: HYDRA.time, valid: () => flow.on });
      blaze(g, x, z, 2.6, 0.5, { core: 0, n: 18, hold: 0.45 }, 14); // không có cầu lửa: phải thấy ba cái đầu ngóc lên
    };
    g.audio.play('roar', { x: at.x, z: at.z, volume: 0.45 });
    raise(at, HYDRA.hit * k * (twin ? HYDRA.twin : 1));
    if (twin) raise({ x: p.x + Math.cos(p.yaw) * 1.8, z: p.z - Math.sin(p.yaw) * 1.8 }, HYDRA.hit * k * HYDRA.twin);
  });
}

const IGNITE = { light: 4.5, reach: 13, hit: 1.7, splash: 0.28, radius: 2.4, most: 12, chain: 0.6, spread: 4 };

// Một lượt nổ: con đang cháy ăn trọn, con đứng cạnh ăn phần lan một lần dù nhiều đám nổ chồng nhau.
function detonate(g, p, list, mult, radius, keep) {
  const seen = new Set(list);
  list.forEach((m, i) => later(g, p, i * 0.035, () => {
    const { x, z } = m;
    if (i < 8) blaze(g, x, z, radius, 0.45, { tall: 1.25 });
    if (m.alive) burn(g, p, m, mult, { launch: 5 });
    if (!keep && m.marks?.burn) m.marks.burn.until = 0;
    each(g, disc(x, z, radius), (o) => burn(g, p, o, mult * IGNITE.splash), seen);
  }));
}

function ignite(g, p, aim) {
  const { k } = numsOf(p, SPARK), at = clampAim(g, p, aim, RANGE), again = up(p, 'sor_ignite_again'), radius = IGNITE.radius * (again ? 1.25 : 1);
  go(g, p, 'sor_ignite', ['cast', 0.24, 0.3, 'cast'], 3.4, () => {
    g.audio.play('charge', { ...at, volume: 0.6 });
    each(g, disc(at.x, at.z, IGNITE.light), (m) => { g.combat.expose(m, 'burn', 0, BURN); });
    const list = g.enemies().filter((m) => m.alive && !m.invulnerable && g.combat.marked(m, 'burn') && dist(m, p) < IGNITE.reach).sort((a, b) => dist(a, at) - dist(b, at)).slice(0, IGNITE.most);
    if (!list.length) { // không có gì để cháy: tàn lửa vẫn xì lên rồi tắt
      g.sorFx?.ember(p, at, 0.12);
      g.sorFx?.fizzle(p.x, p.z, 2.5); // quanh chân: con trỏ có thể nằm ngoài khung hình
      g.decals?.add(p.x, p.z, { kind: 'scorch', radius: 1.8, color: 0xff7a1c, life: 1.6, yaw: p.yaw });
      later(g, p, 0.12, () => { g.sorFx?.fizzle(at.x, at.z); g.audio.play('dash', { ...at, volume: 0.4 }); });
    }
    for (const m of list) g.sorFx?.ember(p, m, 0.12); // tàn lửa dẫn từ trượng tới từng con rồi mới nổ
    if (up(p, 'sor_ignite_feed')) refund(p, Math.min(28, 4 * list.length));
    const spread = has(p, 'sor_ignite_chain') ? new Set() : null;
    if (spread) for (const m of list) each(g, disc(m.x, m.z, IGNITE.spread), (o) => { if (!list.includes(o)) spread.add(o); });
    later(g, p, 0.12, () => detonate(g, p, list, IGNITE.hit * k, radius, again));
    if (spread?.size) later(g, p, 0.62, () => detonate(g, p, [...spread].filter((m) => m.alive).slice(0, IGNITE.most), IGNITE.hit * k * IGNITE.chain, radius, true));
  });
}

const BIRD = { dive: 0.75, hit: 5, radius: 5, time: 5, step: 0.5, rain: 0.65, ash: 0.4 };

function phoenix(g, p, aim) {
  const { k } = numsOf(p, PHOENIX), at = clampAim(g, p, aim, RANGE), soul = has(p, 'sor_phoenix_soul'), heal = up(p, 'sor_phoenix_heal');
  g.audio.play('charge', p);
  go(g, p, 'sor_phoenix', ['cast', 0.5, 0.5, 'meteor'], 5, () => {
    const nest = { x: at.x, z: at.z }, whole = BIRD.dive + BIRD.time;
    let beats = 0, landed = false;
    g.audio.play('meteorFall', at);
    const flow = g.combat.during(whole, (t) => {
      const now = t * whole - BIRD.dive;
      if (now < 0) return;
      if (!landed) {
        landed = true;
        g.sorFx?.blast(at.x, at.z, { radius: BIRD.radius, n: 44, core: 0.22, hold: 0.4 });
        g.decals?.add(at.x, at.z, { kind: 'scorch', radius: BIRD.radius, color: FIRE, life: 15, yaw: at.x });
        g.debris?.burst(at.x, 0.4, at.z, { kind: 'stone', count: 14, speed: 7, up: 7, color: 0x54463e });
        g.lighting.flash(at.x, 2.5, at.z, FIRE, 80, 0.7);
        g.audio.play('explosion', at);
        g.audio.play('roar', { ...at, volume: 0.6 });
        g.camera.shake(0.9);
        g.combat.hitStop(0.06);
        g.postfx.pulse(0.3);
        each(g, disc(at.x, at.z, BIRD.radius), (m) => burn(g, p, m, BIRD.hit * k, { knock: 1.4, launch: 9 }));
        if (up(p, 'sor_phoenix_ash')) {
          g.effects.burn(at.x, at.z, { radius: 4, color: FIRE, duration: 5 });
          for (let i = 1; i <= 10; i++) later(g, p, i * 0.5, () => each(g, disc(at.x, at.z, 4), (m) => burn(g, p, m, BIRD.ash * k)));
        }
        if (soul) p.buff('sor_phoenix_soul', BIRD.time, { name: 'Niết Bàn', color: '#ff7a3a', guard: 0.25 });
      }
      if (soul) { nest.x += (p.x - nest.x) * 0.12; nest.z += (p.z - nest.z) * 0.12; }
      for (; now >= (beats + 1) * BIRD.step; beats++) {
        let hit = false;
        each(g, disc(nest.x, nest.z, BIRD.radius), (m) => { if (burn(g, p, m, BIRD.rain * k)) hit = true; });
        if (hit && heal) g.combat.heal(p, p.maxHp * 0.015);
        g.audio.play('bone', { x: nest.x, z: nest.z, volume: 0.2 });
      }
    });
    g.sorFx?.phoenix(nest, { from: { x: p.x, z: p.z }, radius: BIRD.radius, dive: BIRD.dive, duration: whole, valid: () => flow.on });
  });
}

// ==================== BĂNG ====================
const SPIKE = { hit: 1.8, radius: 2.3, speed: 25, length: 14, twin: 0.6, deep: 1.5, shards: 6, share: 0.45, far: 5 };

function shardLine(g, p, x, z, yaw, mult, seen) {
  g.sorFx?.shard(x, z, yaw, SPIKE.far);
  each(g, { type: 'line', x, z, yaw, length: reach(g, x, z, yaw, SPIKE.far), width: 0.8 }, (m) => chill(g, p, m, mult), seen);
}

function spike(g, p, aim) {
  const { k } = numsOf(p, LANCE), yaw = yawTo(p, aim), twin = up(p, 'sor_spike_twin'), deep = up(p, 'sor_spike_deep'), mult = SPIKE.hit * k * (twin ? SPIKE.twin : 1);
  go(g, p, 'sor_spike', ['attack', 0.18, 0.24, 'attack2'], 1.8, () => {
    g.audio.play('boneSpear', p);
    for (const off of twin ? [-0.09, 0.09] : [0]) {
      missile(g, p, yaw + off, { speed: SPIKE.speed, length: SPIKE.length, radius: 0.35 }, (at, valid) => g.sorFx?.spike(at, { valid }), ({ x, z, yaw: dir }) => {
        g.sorFx?.burst(x, z, { radius: SPIKE.radius, yaw: dir });
        flash(g, x, z, ICE, 16);
        g.audio.play('shatter', { x, z, volume: 0.6 });
        g.camera.shake(0.16);
        const seen = new Set();
        each(g, disc(x, z, SPIKE.radius), (m) => chill(g, p, m, deep && g.combat.marked(m, 'frozen') ? mult * SPIKE.deep : mult, { knock: 0.3 }), seen);
        if (has(p, 'sor_spike_mirror')) for (let i = 0; i < SPIKE.shards; i++) shardLine(g, p, x, z, dir + ((i + 0.5) / SPIKE.shards) * Math.PI * 2, mult * SPIKE.share, seen);
      });
    }
  });
}

const NOVA = { hit: 2.1, radius: 6.6, time: 0.3, hold: 1.4, far: 0.7 };

function frost(g, p, x, z, mult, radius) {
  const seen = new Set(), tempo = up(p, 'sor_nova_tempo'), book = p.book?.sor_nova, area = disc(x, z, 0);
  g.sorFx?.nova(x, z, { radius, duration: NOVA.time });
  g.decals?.add(x, z, { kind: 'crack', radius: radius * 0.8, color: 0x1a5a9a, life: 13, yaw: x });
  flash(g, x, z, ICE, 34, 0.5);
  g.audio.play('shatter', { x, z });
  g.audio.play('bone', { x, z, volume: 0.6 });
  g.camera.shake(0.4);
  g.combat.during(NOVA.time, (t) => {
    area.radius = radius * (1 - (1 - t) ** 1.8);
    each(g, area, (m) => {
      if (chill(g, p, m, mult, { hard: NOVA.hold, seconds: 3, knock: 0.4 }) && tempo && book && seen.size <= 6) book.cd = Math.max(0, book.cd - 0.5);
    }, seen);
  });
}

function nova(g, p, aim) {
  const { k } = numsOf(p, RING), radius = NOVA.radius * (up(p, 'sor_nova_wide') ? 1.25 : 1), at = clampAim(g, p, aim, 11);
  g.audio.play('novaCharge', p);
  go(g, p, 'sor_nova', ['cast', 0.24, 0.32, 'nova'], 4.5, () => {
    frost(g, p, p.x, p.z, NOVA.hit * k, radius);
    if (has(p, 'sor_nova_far')) later(g, p, 0.18, () => frost(g, p, at.x, at.z, NOVA.hit * k * NOVA.far, radius));
  });
}

const ARMOR = { time: 10, shield: 0.2, armor: 40, thorn: 0.9, every: 0.5, burst: 3, radius: 5 };

function armor(g, p) {
  const { k } = numsOf(p, PLATE);
  go(g, p, 'sor_armor', ['cast', 0.16, 0.2, 'nova'], 2.4, () => {
    const coat = p.rimecoat = { until: g.time + ARMOR.time, k, thorn: up(p, 'sor_armor_thorn') ? 2 : 1, hits: new Map(), burst: has(p, 'sor_armor_burst') };
    p.shield = Math.round(Math.max(g.time < p.shieldUntil ? p.shield : 0, p.maxHp * ARMOR.shield * (0.7 + 0.3 * k)));
    p.shieldUntil = coat.until;
    p.buff('sor_armor', ARMOR.time, { name: 'Giáp Băng', color: '#8fd8ff', armor: ARMOR.armor, regen: up(p, 'sor_armor_flow') ? 4 : 0 });
    const worn = () => p.rimecoat === coat && p.shield > 0 && g.time < coat.until;
    g.sorFx?.armor(p, { valid: worn });
    g.sorFx?.frost(p.x, p.z, { radius: 3, duration: 1.2 });
    flash(g, p.x, p.z, ICE, 20, 0.4);
    g.audio.play('shield', p);
    g.audio.play('shatter', { x: p.x, z: p.z, volume: 0.4 });
    const flow = g.combat.during(ARMOR.time + 0.1, () => {
      if (worn()) return;
      flow.on = false;
      if (p.rimecoat !== coat) return;
      p.rimecoat = null;
      if (g.time >= coat.until) p.shield = 0;
      p.unbuff('sor_armor');
      g.sorFx?.shards(p.x, 1, p.z, { count: 16, speed: 6 });
      if (!coat.burst) return;
      g.sorFx?.nova(p.x, p.z, { radius: ARMOR.radius, duration: 0.2 });
      g.audio.play('shatter', p);
      g.camera.shake(0.4);
      each(g, disc(p.x, p.z, ARMOR.radius), (m) => chill(g, p, m, ARMOR.burst * coat.k, { hard: true, knock: 0.8 }));
    });
  });
}

// Đánh vào giáp băng: gai mọc ngược lại, mỗi con nửa giây một lần.
function thorns(g, p, m) {
  const coat = p.rimecoat;
  if (!coat || g.time >= coat.until || !m?.alive || g.time < (coat.hits.get(m) ?? 0)) return;
  coat.hits.set(m, g.time + ARMOR.every);
  chill(g, p, m, ARMOR.thorn * coat.k * coat.thorn);
  g.sorFx?.shards(m.x, 1, m.z, { count: 5, speed: 3 });
}

const RIDGE = { hit: 2.7, length: 12, width: 2.6, time: 0.42, stand: 1.7, shatter: 1.6, fan: 0.6 };

function ridge(g, p, aim) {
  const { k } = numsOf(p, GLACIER), yaw = yawTo(p, aim), fan = has(p, 'sor_ridge_fan'), width = RIDGE.width * (up(p, 'sor_ridge_wide') ? 1.5 : 1), late = RIDGE.shatter * (up(p, 'sor_ridge_break') ? 2 : 1) * k;
  go(g, p, 'sor_ridge', ['cast', 0.3, 0.38, 'slam'], 3, () => {
    const { x, z } = p, share = fan ? RIDGE.fan : 1;
    g.camera.shake(0.35);
    g.audio.play('boneCage', p);
    for (const off of fan ? [-0.5, 0, 0.5] : [0]) {
      const dir = yaw + off, length = reach(g, x, z, dir, RIDGE.length), area = { type: 'line', x, z, yaw: dir, length: 0, width }, seen = new Set();
      g.sorFx?.ridge(x, z, dir, { length, width, duration: RIDGE.time, stand: RIDGE.stand });
      g.combat.during(RIDGE.time, (t) => {
        area.length = length * t;
        each(g, area, (m) => chill(g, p, m, RIDGE.hit * k * share, { launch: 6, knock: 0.2 }), seen);
      });
      later(g, p, RIDGE.stand, () => {
        area.length = length;
        each(g, area, (m) => chill(g, p, m, late * share, { hard: true }));
        g.audio.play('shatter', { x: x + Math.sin(dir) * length / 2, z: z + Math.cos(dir) * length / 2 });
        for (const t of [0.25, 0.55, 0.85]) g.debris?.burst(x + Math.sin(dir) * length * t, 0.8, z + Math.cos(dir) * length * t, { kind: 'ice', count: 6, speed: 4, up: 4, color: 0x9ad8ff });
        g.camera.shake(0.25);
      });
    }
  });
}

const ORB = { time: 2.4, speed: 5.2, step: 0.25, hit: 0.72, radius: 3.8, burst: 2.6, blast: 4, stay: 2 };

function orb(g, p, aim) {
  const { k } = numsOf(p, GLOBE), yaw = yawTo(p, aim), slow = up(p, 'sor_orb_slow'), core = up(p, 'sor_orb_core'), fly = ORB.time + (slow ? 1 : 0), speed = ORB.speed * (slow ? 0.75 : 1);
  go(g, p, 'sor_orb', ['cast', 0.34, 0.36, 'cast'], 3.2, () => {
    const at = { x: p.x + Math.sin(yaw) * 0.8, z: p.z + Math.cos(yaw) * 0.8 }, far = reach(g, p.x, p.z, yaw, speed * fly), whole = fly + (has(p, 'sor_orb_stay') ? ORB.stay : 0);
    let gone = 0, beats = 0;
    g.audio.play('spirit', at);
    const flow = g.combat.during(whole, (t, dt) => {
      const step = Math.max(0, Math.min(far - 0.8 - gone, speed * dt));
      gone += step;
      at.x += Math.sin(yaw) * step; at.z += Math.cos(yaw) * step;
      for (; t * whole >= beats * ORB.step; beats++) {
        each(g, disc(at.x, at.z, ORB.radius), (m) => chill(g, p, m, ORB.hit * k));
        if (beats % 3 === 0) g.audio.play('shatter', { x: at.x, z: at.z, volume: 0.22 });
      }
    }, () => {
      g.sorFx?.nova(at.x, at.z, { radius: ORB.blast, duration: 0.2, stay: 1.4 }); // băng còn đứng một lúc rồi mới tan
      g.sorFx?.shards(at.x, 1.2, at.z, { count: 24, speed: 9 });
      flash(g, at.x, at.z, ICE, 34, 0.5);
      g.audio.play('shatter', at);
      g.audio.play('explosion', { ...at, volume: 0.4 });
      g.camera.shake(0.4);
      each(g, disc(at.x, at.z, ORB.blast), (m) => chill(g, p, m, ORB.burst * k * (core ? 2 : 1), { hard: core, launch: 5 }));
    });
    g.sorFx?.orb(at, { valid: () => flow.on });
  });
}

const STORM = { time: 8, step: 0.5, hit: 0.95, radius: 6.5, hail: 2 };

function blizzard(g, p, aim) {
  const { k } = numsOf(p, WINTER), follow = has(p, 'sor_blizzard_follow'), at = follow ? p : clampAim(g, p, aim, RANGE), seconds = STORM.time + (up(p, 'sor_blizzard_long') ? 3 : 0), hail = up(p, 'sor_blizzard_hail');
  g.audio.play('charge', p);
  go(g, p, 'sor_blizzard', ['cast', 0.46, 0.44, 'meteor'], 5, () => {
    let beats = 0;
    g.audio.play('boneStorm', at);
    g.lighting.flash(at.x, 3, at.z, ICE, 40, 0.8);
    g.camera.shake(0.4);
    const flow = g.combat.during(seconds, (t) => {
      for (; t * seconds >= (beats + 0.6) * STORM.step; beats++) {
        const area = disc(at.x, at.z, STORM.radius);
        each(g, area, (m) => chill(g, p, m, STORM.hit * k));
        if (beats % 6 === 5) g.audio.play('boneStorm', { x: at.x, z: at.z, volume: 0.7 });
        g.audio.play('shatter', { x: at.x, z: at.z, volume: 0.2 });
        g.camera.shake(0.08);
        if (!hail || beats % 2) continue;
        const list = g.enemies().filter((m) => m.alive && inShape(area, m.x, m.z, m.r));
        if (!list.length) continue;
        const { x, z } = list[Math.floor(g.rng.next() * list.length)];
        g.sorFx?.hail(x, z, { delay: 0.4, size: 2.4 });
        later(g, p, 0.4, () => {
          g.sorFx?.burst(x, z, { radius: 1.8 });
          g.audio.play('slam', { x, z, volume: 0.4 });
          each(g, disc(x, z, 1.4), (m) => chill(g, p, m, STORM.hail * k, { hard: true }));
        });
      }
    });
    g.sorFx?.blizzard(at, { radius: STORM.radius, duration: seconds, valid: () => flow.on });
  });
}

// ==================== LÔI ====================
const NO_FOE = 'Không có mục tiêu trong tầm';
const CHAIN = { hit: 1.45, jumps: 3, fall: 0.8, hop: 6.5, beat: 0.055, show: 0.13, fork: 0.65, loop: 0.4 };

function link(g, from, to, opts) {
  const look = { duration: 0.75, arch: 0.7, fork: 0.3, y2: 1.5, ...(from.rig ? null : { y1: 1.5 }), ...opts };
  g.sorFx?.bolt(from, to, look); // vồng qua đầu quái và sáng tới khi cả chuỗi nảy xong
  g.sorFx?.spark(to.x, to.z, 8);
  g.sorFx?.linger(to.x, to.z, 0.9);
}

// Chặng thứ `i` của chuỗi: tia đậm lóe rồi tắt, để lại sợi mảnh. Máu mất theo `beat`, hình chậm hơn (`show`) cho mắt đuổi kịp từng con.
function hopTo(g, p, from, to, i) {
  const a = from === p ? p : { x: from.x, z: from.z }, b = { x: to.x, z: to.z }, look = { arch: i ? 1.1 : 0.5, y2: 1.4, ...(i ? { y1: 1.4 } : null) };
  later(g, p, i * (CHAIN.show - CHAIN.beat), () => {
    g.sorFx?.bolt(a, b, { ...look, width: 1.75, duration: 0.4, fork: 0.7 });
    g.sorFx?.bolt(a, b, { ...look, width: 1.05, duration: 1.2, fork: 0 });
    g.sorFx?.star(b.x, b.z);
    g.sorFx?.spark(b.x, b.z, 12);
    g.sorFx?.linger(b.x, b.z, 1.2);
    g.sorFx?.scar(b.x, b.z, 1.9, 8);
    flash(g, b.x, b.z, VOLT, 18, 0.2);
  });
}

function chain(g, p, aim) {
  const first = nearestTo(g, aim, 5), list = [];
  if (first && dist(first, p) - first.r <= RANGE + 1) list.push(first);
  if (!list.length) { const m = nearestTo(g, p, RANGE); if (m) list.push(m); }
  if (!list.length) return NO_FOE;
  if (has(p, 'sor_chain_fork')) { const m = nearestTo(g, p, RANGE, new Set(list)); if (m) list.push(m); }
  const { k } = numsOf(p, ARC), jumps = CHAIN.jumps + (up(p, 'sor_chain_more') ? 3 : 0), loop = up(p, 'sor_chain_loop'), fork = has(p, 'sor_chain_fork');
  go(g, p, 'sor_chain', ['attack', 0.15, 0.22, 'attack3'], 1.8, () => {
    g.audio.play('lightning', p);
    for (const head of list) {
      const seen = new Set();
      let from = p, to = head, mult = CHAIN.hit * k * (fork ? CHAIN.fork : 1);
      const hop = (left) => {
        if (!to?.alive) to = nearestTo(g, from, CHAIN.hop, seen);
        if (!to) return;
        seen.add(to);
        hopTo(g, p, from, to, seen.size - 1);
        zap(g, p, to, mult);
        from = to;
        mult *= CHAIN.fall;
        const next = left > 0 ? nearestTo(g, from, CHAIN.hop, seen) : null;
        if (next) { to = next; later(g, p, CHAIN.beat, () => hop(left - 1)); }
        else if (loop && head.alive) later(g, p, CHAIN.beat, () => { hopTo(g, p, from, head, seen.size); zap(g, p, head, CHAIN.hit * CHAIN.loop * k * (fork ? CHAIN.fork : 1)); });
      };
      hop(jumps);
    }
  });
  return null;
}

// Tia sét từ trời xuống, nổ quanh điểm chạm.
function thunder(g, p, x, z, mult, radius = 2, opts) {
  g.sorFx?.sky(x, z, { radius });
  flash(g, x, z, VOLT, 34, 0.25);
  g.audio.play('lightning', { x, z, volume: 0.8 });
  g.camera.shake(0.12);
  each(g, disc(x, z, radius), (m) => zap(g, p, m, mult, { launch: 3, ...opts }));
}

const BLINK = { range: 11, hit: 1.6, radius: 3, echo: 3, wide: 4, wait: 0.5 };

// Chỗ đáp: gần con trỏ nhất mà thân đứng vừa và đi bộ cũng tới được, để không lọt vào khoang kín sau tường.
function landing(g, p, aim) {
  const at = clampAim(g, p, aim, BLINK.range), d = g.dungeon;
  const spot = canStand(d, at.x, at.z, p.r) ? at : { x: toWorld(toCell(at.x)), z: toWorld(toCell(at.z)) };
  return canStand(d, spot.x, spot.z, p.r) && findPath(d, p.x, p.z, spot.x, spot.z, p.r).length ? spot : null;
}

function teleport(g, p, aim) {
  const spot = landing(g, p, aim);
  if (!spot) return 'Không đứng được ở đó';
  const { k } = numsOf(p, BLINK_SKILL);
  go(g, p, 'sor_teleport', ['cast', 0.07, 0.16, 'teleport'], 1.6, () => {
    const from = { x: p.x, z: p.z };
    Object.assign(p, spot);
    p.path.length = 0;
    p.dest = p.target = null;
    g.sorFx?.blink(from, spot);
    g.audio.play('lightning', p);
    g.audio.play('dash', p);
    flash(g, p.x, p.z, VOLT, 30, 0.3);
    g.camera.shake(0.2);
    if (up(p, 'sor_teleport_guard')) p.buff('sor_teleport', 3, { name: 'Tàn Ảnh', color: '#b9a2ff', guard: 0.3 });
    each(g, disc(p.x, p.z, BLINK.radius), (m) => zap(g, p, m, BLINK.hit * k, { knock: 0.8 }));
    if (!has(p, 'sor_teleport_echo')) return;
    g.sorFx?.field(from, { radius: BLINK.wide, duration: BLINK.wait });
    later(g, p, BLINK.wait, () => thunder(g, p, from.x, from.z, BLINK.echo * k, BLINK.wide));
  });
  return null;
}

// Tĩnh điện gọt phần trăm máu còn lại; `cap` và phần nhỏ cho tinh anh, boss giữ nó khỏi thành chiêu diệt boss.
const STATIC = { radius: 7, share: 0.2, rank: 0.025, heavy: 0.05, cap: 5, floor: 0.7, pull: 6 };

function field(g, p) {
  const { k, share } = numsOf(p, TESLA), radius = STATIC.radius + (up(p, 'sor_static_wide') ? 2.5 : 0), mark = up(p, 'sor_static_mark');
  go(g, p, 'sor_static', ['cast', 0.22, 0.28, 'nova'], 4, () => {
    const area = disc(p.x, p.z, radius), pull = has(p, 'sor_static_pull');
    g.sorFx?.field(area, { radius, duration: 1 });
    for (let i = 0; i < 7; i++) later(g, p, 0.7 + i * 0.22, () => { const a = i * 2.4, d = radius * (0.3 + 0.09 * i); g.sorFx?.linger(area.x + Math.sin(a) * d, area.z + Math.cos(a) * d, 1.5); }); // điện dư nhảy quanh vùng rồi mới lặng
    g.audio.play('novaCharge', p);
    if (pull) for (let i = 0; i < 6; i++) later(g, p, i * 0.03, () => each(g, area, (m) => { const x = m.x, z = m.z, d = dist(m, area); if (!m.heavy && d > 2) moveCircle(g.dungeon, m, ((area.x - x) / d) * Math.min(1.2, d - 2), ((area.z - z) / d) * Math.min(1.2, d - 2)); }));
    later(g, p, pull ? 0.2 : 0.06, () => {
      g.audio.play('lightning', p);
      flash(g, area.x, area.z, VOLT, 40, 0.4);
      g.camera.shake(0.35);
      let arcs = 0;
      each(g, area, (m) => {
        const part = m.hp * (m.heavy ? STATIC.heavy : share) / (p.stats.damage * (p.might?.(m) ?? 1));
        if (arcs++ < 8) link(g, p, { x: m.x, z: m.z }, { width: 0.9 });
        zap(g, p, m, Math.min(STATIC.cap * k, Math.max(STATIC.floor * k, part)));
        if (mark) g.combat.expose(m, 'static', 0.15, 4);
      });
    });
  });
}

const BALLS = { time: 11, count: 3, orbit: 2.7, spin: 3.6, touch: 1.15, hit: 0.55, every: 0.45, last: 2.8, blast: 2.5 };

function balls(g, p) {
  const { k } = numsOf(p, ORBIT), n = BALLS.count + (up(p, 'sor_balls_more') ? 1 : 0), leech = up(p, 'sor_balls_leech');
  go(g, p, 'sor_balls', ['cast', 0.22, 0.24, 'cast2'], 3, () => {
    const list = Array.from({ length: n }, () => ({ x: p.x, z: p.z })), hits = new Map(), mine = p.orbit = {}; // tung lại thì bộ cũ tan
    g.audio.play('spirit', p);
    g.audio.play('lightning', { x: p.x, z: p.z, volume: 0.5 });
    const place = (t) => list.forEach((b, i) => { const a = t * BALLS.time * BALLS.spin + (i / n) * Math.PI * 2, r = BALLS.orbit * Math.min(1, t * BALLS.time * 3); b.x = p.x + Math.sin(a) * r; b.z = p.z + Math.cos(a) * r; });
    const flow = g.combat.during(BALLS.time, (t) => {
      if (p.orbit !== mine) { flow.on = false; return; }
      place(t);
      for (const b of list) for (const m of g.enemies()) {
        if (!m.alive || dist(m, b) > BALLS.touch + m.r || g.time < (hits.get(m) ?? 0)) continue;
        hits.set(m, g.time + BALLS.every);
        g.sorFx?.bolt(b, { x: m.x, z: m.z }, { width: 0.9, duration: 0.18 });
        g.sorFx?.spark(m.x, m.z, 5);
        if (zap(g, p, m, BALLS.hit * k, { knock: 0.25 }) && leech) refund(p, 0.7);
      }
    }, () => {
      if (!has(p, 'sor_balls_last')) return;
      const seen = new Set();
      for (const b of list) {
        const m = nearestTo(g, p, RANGE, seen) ?? nearestTo(g, p, RANGE);
        if (!m) break;
        seen.add(m);
        link(g, b, { x: m.x, z: m.z }, { width: 1.4 });
        thunder(g, p, m.x, m.z, BALLS.last * k, BALLS.blast);
      }
    });
    g.sorFx?.balls(list, { valid: () => flow.on });
  });
}

const LEAP = { hit: 1.8, again: 0.35, jumps: 6, hop: 9, beat: 0.1, radius: 1.8 };

function leap(g, p, aim) {
  const first = nearestTo(g, aim, 5) ?? nearestTo(g, p, RANGE);
  if (!first || dist(first, p) - first.r > RANGE + 1) return NO_FOE;
  const { k } = numsOf(p, FLASH), jumps = LEAP.jumps + (up(p, 'sor_leap_more') ? 3 : 0), stun = up(p, 'sor_leap_stun'), home = has(p, 'sor_leap_home');
  go(g, p, 'sor_leap', ['cast', 0.18, 0.12, 'dash'], 2.6, () => {
    const start = { x: p.x, z: p.z }, seen = new Set(), book = p.book?.sor_leap;
    let to = first, saved = 0;
    const land = () => {
      if (home) { g.sorFx?.bolt({ x: p.x, z: p.z }, start, { width: 1.6 }); Object.assign(p, start); }
      p.boltUntil = 0;
      if (p.mistUntil > g.time) p.mistUntil = g.time;
      g.sorFx?.arrive(p);
    };
    const hop = (left) => {
      if (!to?.alive) to = nearestTo(g, p, LEAP.hop, seen);
      // Hết con mới thì quay lại con cũ: một mình boss cũng ăn đủ số lần chớp.
      if (!to) to = nearestTo(g, p, LEAP.hop);
      if (!to || left <= 0) return land();
      const from = { x: p.x, z: p.z }, mult = LEAP.hit * k * (seen.has(to) ? LEAP.again : 1), side = left * 2.4, spot = { x: to.x + Math.sin(side) * (to.r + 0.7), z: to.z + Math.cos(side) * (to.r + 0.7) };
      if (canStand(g.dungeon, spot.x, spot.z, p.r) && findPath(g.dungeon, p.x, p.z, spot.x, spot.z, p.r).length) Object.assign(p, spot);
      p.path.length = 0;
      p.yaw = yawTo(from, to);
      g.sorFx?.dart(from, { x: p.x, z: p.z }, left === jumps);
      g.sorFx?.bolt({ x: p.x, z: p.z }, { x: to.x, z: to.z }, { width: 0.8, duration: 0.3 });
      g.sorFx?.spark(to.x, to.z, 14);
      flash(g, to.x, to.z, VOLT, 32, 0.25);
      g.audio.play('lightning', { x: to.x, z: to.z, volume: 0.7 });
      g.camera.shake(0.2);
      seen.add(to);
      each(g, disc(to.x, to.z, LEAP.radius), (m) => {
        zap(g, p, m, m === to ? mult : mult * 0.5, { launch: 4 });
        if (stun && m.alive) g.combat.hold(m, 1);
        if (home && !m.alive && saved < 5 && book) { saved++; book.cd = Math.max(0, book.cd - 2); }
      });
      to = nearestTo(g, p, LEAP.hop, seen);
      later(g, p, LEAP.beat, () => hop(left - 1));
    };
    p.boltUntil = p.mistUntil = g.time + LEAP.beat * (jumps + 1.5);
    hop(jumps);
  });
  return null;
}

const TEMPEST = { time: 16, step: 0.55, hit: 0.8, range: 11, radius: 2, twin: 0.62 };

function tempest(g, p) {
  const { k } = numsOf(p, SKY), twin = up(p, 'sor_storm_twin');
  g.audio.play('charge', p);
  go(g, p, 'sor_storm', ['cast', 0.5, 0.44, 'meteor'], 6, () => {
    const mine = p.tempest = { until: g.time + TEMPEST.time, k };
    let beats = 0;
    if (up(p, 'sor_storm_eye')) p.buff('sor_storm', TEMPEST.time, { name: 'Mắt Bão', color: '#b9a2ff', pace: 0.15, guard: 0.15 });
    g.sorFx?.sky(p.x, p.z, { radius: 3 });
    g.audio.play('roar', { x: p.x, z: p.z, volume: 0.5 });
    g.audio.play('lightning', p);
    g.lighting.flash(p.x, 4, p.z, VOLT, 70, 0.8);
    g.camera.shake(0.6);
    g.postfx.pulse(0.25);
    const flow = g.combat.during(TEMPEST.time, (t) => {
      if (p.tempest !== mine) { flow.on = false; return; }
      for (; t * TEMPEST.time >= (beats + 0.5) * TEMPEST.step; beats++) {
        const seen = new Set(), list = g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) < TEMPEST.range + m.r);
        for (let i = 0; i < (twin ? 2 : 1) && list.length; i++) {
          const rest = list.filter((m) => !seen.has(m)), m = (rest.length ? rest : list)[Math.floor(g.rng.next() * (rest.length || list.length))];
          seen.add(m);
          thunder(g, p, m.x, m.z, TEMPEST.hit * k * (twin ? TEMPEST.twin : 1), TEMPEST.radius);
        }
      }
    });
    g.sorFx?.clouds(p, { radius: 9, duration: TEMPEST.time, valid: () => flow.on });
  });
}

// ---- Luật chạy ngầm: cháy âm ỉ, và ẩn hình lúc hóa sét
const EMBER = { step: 0.5, hit: 0.05 };

const TRAIL = { fire: 0xff9a2a, ice: 0x3ab0ff, storm: VOLT }, BLOWS = { attack1: 'fire', attack2: 'ice', attack3: 'storm' }; // lửa ngả vàng cho khác đỏ của vùng báo đòn
function smoulder(g, p) {
  // Vệt trượng mang màu của đòn đang ra: lửa cam, băng xanh lơ, sét xanh chàm.
  const branch = p.act?.skill ? BRANCH[p.act.skill.id] : BLOWS[p.act?.clip], mesh = p.trail?.mesh;
  if (mesh) g.sorFx?.swish(mesh);
  if (!p.demon) p.trail?.tint(TRAIL[branch] ?? p.gleam);
  if (mesh?.visible && branch && p.rig.weaponTip) g.sorFx?.shed(p.rig.weaponTip, branch);
  const { group } = p.rig;
  if (group) group.visible = !(g.time < (p.boltUntil ?? 0));
  if (g.time < (p.emberAt ?? 0)) return;
  p.emberAt = g.time + EMBER.step;
  const rank = p.tree.rank('sor_ember');
  for (const m of g.enemies()) {
    if (!m.alive || !g.combat.marked(m, 'burn')) continue;
    g.sorFx?.lick(m);
    if (rank) smite(g, p, m, EMBER.hit * rank, { color: 0x8a2a08 }); // không nối dài dấu cháy, nếu không sẽ cháy mãi
  }
}

function pyre(g, p, m) {
  if (!g.combat.marked(m, 'burn')) return;
  if (up(p, 'sor_fuel')) refund(p, 2 * p.tree.rank('sor_fuel'));
  if (!up(p, 'sor_fire_key')) return;
  const { x, z } = m;
  later(g, p, 0.16, () => {
    blaze(g, x, z, 3, 0.4);
    each(g, disc(x, z, 3), (o) => burn(g, p, o, 0.6));
  });
}

const nums = (r) => ({ k: growth(r) });
const n1 = (v) => String(+v.toFixed(1)).replace('.', ',');
const FREE = { id: 'sor_bolt', name: 'Cầu Lửa', cost: 13, cooldown: 0.5, nums, cast: bolt, tick: smoulder, onSlay: pyre,
  desc: ({ k }) => `Ném cầu lửa nổ ở con đầu tiên chạm phải, gây ${pct(BOLT.hit * k)} sát thương trong ${n1(BOLT.radius)} mét và đốt cháy ${BURN} giây.` };
const BREATH = { id: 'sor_inferno', name: 'Hỏa Diệm', cost: 28, cooldown: 5, nums, cast: inferno,
  desc: ({ k }) => `Đứng yên phun lửa ${n1(INFERNO.time)} giây về phía con trỏ, xa ${INFERNO.radius} mét, tổng ${pct(INFERNO.hit * k * Math.ceil(INFERNO.time / INFERNO.step))} sát thương và đốt cháy. Lướt để ngừng sớm.` };
const BLAZE = { id: 'sor_wall', name: 'Tường Lửa', cost: 26, cooldown: 7, nums, cast: wall,
  desc: ({ k }) => `Dựng tường lửa dài ${WALL.length} mét chắn ngang con trỏ, cháy ${WALL.time} giây. Quái đứng trong lửa chịu ${pct(WALL.hit * k)} sát thương mỗi nửa giây.` };
const SERPENT = { id: 'sor_hydra', name: 'Hydra', cost: 32, cooldown: 11, nums, cast: hydra,
  desc: ({ k }) => `Gọi rắn lửa ${HYDRA.heads} đầu ở con trỏ ${HYDRA.time} giây. Mỗi đầu tự khạc lửa vào quái trong ${HYDRA.range} mét, mỗi viên gây ${pct(HYDRA.hit * k)} sát thương và đốt cháy.` };
const SPARK = { id: 'sor_ignite', name: 'Dẫn Hỏa', cost: 34, cooldown: 9, nums, cast: ignite,
  desc: ({ k }) => `Châm lửa quái quanh con trỏ, rồi cho mọi quái đang cháy trong ${IGNITE.reach} mét nổ tung, tối đa ${IGNITE.most} con: con cháy chịu ${pct(IGNITE.hit * k)} sát thương, con đứng cạnh ${pct(IGNITE.hit * IGNITE.splash * k)}. Nổ xong thì hết cháy.` };
const PHOENIX = { id: 'sor_phoenix', name: 'Phượng Hoàng', cost: 60, cooldown: 42, nums, cast: phoenix,
  desc: ({ k }) => `Tuyệt kỹ. Phượng Hoàng lao từ trời xuống con trỏ, gây ${pct(BIRD.hit * k)} sát thương và hất tung cả bầy, rồi lượn quanh đó ${BIRD.time} giây rải lông lửa, ${pct(BIRD.rain * k)} mỗi nửa giây trong ${BIRD.radius} mét.` };

const LANCE = { id: 'sor_spike', name: 'Trụ Băng', cost: 13, cooldown: 0.5, nums, cast: spike,
  desc: ({ k }) => `Phóng trụ băng vỡ ở con đầu tiên chạm phải, gây ${pct(SPIKE.hit * k)} sát thương trong ${n1(SPIKE.radius)} mét và làm chậm 2 giây. Quái đang chậm mà trúng chiêu Băng thì đóng băng ${FROZEN} giây; tan rồi thì ${THAW} giây sau mới đóng băng lại được.` };
const RING = { id: 'sor_nova', name: 'Vành Tuyết Tang', cost: 30, cooldown: 9, nums, cast: nova,
  desc: ({ k }) => `Vòng băng lan ra ${n1(NOVA.radius)} mét quanh bạn, gây ${pct(NOVA.hit * k)} sát thương và đóng băng ngay ${n1(NOVA.hold)} giây. Tinh anh và boss chỉ bị chậm.` };
const PLATE = { id: 'sor_armor', name: 'Giáp Băng', cost: 20, cooldown: 15, nums, cast: armor, onHurt: thorns,
  desc: ({ k }) => `Khoác giáp băng ${ARMOR.time} giây: +${ARMOR.armor} giáp và khiên bằng ${pct(ARMOR.shield * (0.7 + 0.3 * k))} máu tối đa. Kẻ đánh trúng bạn bị gai băng đâm lại ${pct(ARMOR.thorn * k)} sát thương và bị lạnh.` };
const GLACIER = { id: 'sor_ridge', name: 'Sống Băng', cost: 30, cooldown: 7, nums, cast: ridge,
  desc: ({ k }) => `Gõ trượng cho một dãy băng nhọn trồi lên dài ${RIDGE.length} mét, gây ${pct(RIDGE.hit * k)} sát thương và hất tung. ${n1(RIDGE.stand)} giây sau dãy băng vỡ, gây thêm ${pct(RIDGE.shatter * k)} và đóng băng.` };
const GLOBE = { id: 'sor_orb', name: 'Cầu Băng', cost: 40, cooldown: 9, nums, cast: orb,
  desc: ({ k }) => `Thả quả cầu băng trôi chậm về phía con trỏ, nhả mảnh băng ra bốn phía: ${pct(ORB.hit * k)} sát thương mỗi ${String(ORB.step).replace('.', ',')} giây trong ${n1(ORB.radius)} mét, cuối đường nổ ${pct(ORB.burst * k)}.` };
const WINTER = { id: 'sor_blizzard', name: 'Bão Tuyết', cost: 58, cooldown: 34, nums, cast: blizzard,
  desc: ({ k }) => `Tuyệt kỹ. Bão tuyết ${STORM.time} giây ở con trỏ, rộng ${n1(STORM.radius)} mét, gây ${pct(STORM.hit * k)} sát thương mỗi nửa giây và làm chậm; con ở lại trong bão sẽ đóng băng.` };

const ARC = { id: 'sor_chain', name: 'Sét Chuỗi', cost: 14, cooldown: 0.55, nums, cast: chain,
  desc: ({ k }) => `Phóng sét vào con gần con trỏ nhất rồi nảy qua ${CHAIN.jumps} con khác, gây ${pct(CHAIN.hit * k)} sát thương, mỗi lần nảy yếu đi ${pct(1 - CHAIN.fall)}.` };
const BLINK_SKILL = { id: 'sor_teleport', name: 'Dịch Chuyển', cost: 18, cooldown: 6, haste: (t) => (t.has('sor_teleport_quick') ? 0.7 : 1), nums, cast: teleport,
  desc: ({ k }) => `Biến tới con trỏ, xa nhất ${BLINK.range} mét, xuyên qua tường và quái. Sét nổ quanh chỗ đáp, gây ${pct(BLINK.hit * k)} sát thương trong ${BLINK.radius} mét.` };
const TESLA = { id: 'sor_static', name: 'Trường Tĩnh Điện', cost: 28, cooldown: 8, nums: (r) => ({ k: growth(r), share: STATIC.share + STATIC.rank * (r - 1) }), cast: field,
  desc: ({ k, share }) => `Phóng điện quanh bạn ${STATIC.radius} mét, gọt ${pct(share)} máu còn lại của mỗi quái, tối thiểu ${pct(STATIC.floor * k)} và tối đa ${pct(STATIC.cap * k)} sát thương. Tinh anh và boss chỉ mất ${pct(STATIC.heavy)}.` };
const ORBIT = { id: 'sor_balls', name: 'Cầu Sét Hộ Thân', cost: 32, cooldown: 14, nums, cast: balls,
  desc: ({ k }) => `${BALLS.count} quả cầu sét quay quanh bạn ${BALLS.time} giây, chạm con nào giật con đó ${pct(BALLS.hit * k)} sát thương, mỗi con nhiều nhất hai lần mỗi giây. Hãy lao vào giữa bầy.` };
const FLASH = { id: 'sor_leap', name: 'Hóa Sét', cost: 36, cooldown: 14, nums, cast: leap,
  desc: ({ k }) => `Biến thành tia sét, chớp qua ${LEAP.jumps} quái, mỗi con chịu ${pct(LEAP.hit * k)} sát thương, con đứng sát chịu một nửa, bị chớp lại thì chịu ${pct(LEAP.again)}. Không gì chạm được bạn cho tới khi hiện hình.` };
const SKY = { id: 'sor_storm', name: 'Lôi Bão', cost: 55, cooldown: 40, nums, cast: tempest,
  desc: ({ k }) => `Tuyệt kỹ. Mây giông theo bạn ${TEMPEST.time} giây, cứ ${String(TEMPEST.step).replace('.', ',')} giây tự giáng một tia sét ${pct(TEMPEST.hit * k)} sát thương xuống một quái trong ${TEMPEST.range} mét.` };

export const SKILLS = [FREE, BREATH, BLAZE, SERPENT, SPARK, PHOENIX, LANCE, RING, PLATE, GLACIER, GLOBE, WINTER, ARC, BLINK_SKILL, TESLA, ORBIT, FLASH, SKY];
