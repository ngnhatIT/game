import { dist, yawTo } from '../../entities/actor.js';
import { inShape } from '../../combat/shapes.js';
import { lineClear, moveCircle } from '../../world/pathfinding.js';
import { clampAim, glint, growth, has, later, numsOf, pct, reach, smite, smiteArea, tug, up, windUp } from '../../combat/skills/shared.js';

// Vàng hổ phách đậm: cộng sáng nhiều lớp vẫn còn màu, không cháy trắng.
export const GOLD = 0xffa632, EMBER = 0x3a1c04;
const FLAME = 0xff6a1c, ICE = 0x58b4ff, WRIT = 0xffdc96, GREEN = 0x7fd860, STEEL = 0xc8a878, SKY = 0x6aa0ff;
// Hào quang tránh hẳn đỏ và hồng: đó là màu vùng báo đòn của quái.
const HEARTH = 0xff9a24, VALOR = 0xffc646, IVORY = 0xffe2b0, LAW = 0xffdc9a;
// Mặt trời lấy đà là của Thánh Chiến; hai nhánh kia để chính vật của chiêu hiện ra từ khung đầu.
const charge = (radius, color = GOLD, style) => ({ radius, color, color2: EMBER, style });
const POISED = charge(2, GOLD, 'none'); // hình lấy đà nằm ở holyFx.poise

const inRing = (g, at, r) => g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, at) <= r + m.r);
const stain = (g, at, kind, radius, color, life = 7) => g.decals?.add(at.x, at.z, { kind, radius, color, life, yaw: at.x });
const nearest = (list, at) => list.reduce((a, m) => (!a || dist(m, at) < dist(a, at) ? m : a), null);
const allies = (g, p, r) => g.heroes.filter((h) => h.alive && dist(h, p) <= r);
const sparks = (g, x, z, count, color = GOLD, radius = 0.5) => g.particles.emit({ x, y: 0.5, z, count, color, color2: EMBER, radius, spread: 0.8, speed: 5, up: 3, gravity: 7, drag: 1.6, size: 0.13, life: 0.7 });

/** Lá chắn vàng: cộng dồn tới `cap`, hình là vành khiên sáng quanh người. */
export function bless(g, h, amount, cap, seconds) {
  const fresh = !(h.shield > 0) || g.time >= h.shieldUntil;
  h.shield = Math.round(Math.max(fresh ? 0 : h.shield, Math.min(cap, (fresh ? 0 : h.shield) + amount)));
  h.shieldUntil = Math.max(fresh ? 0 : h.shieldUntil, g.time + seconds);
  g.combat.after(seconds, () => { if (g.time >= h.shieldUntil) h.shield = 0; });
  if (!fresh) return;
  g.audio.play('shield', h);
  g.holyFx?.plates(h, { valid: () => h.alive && h.shield > 0 && g.time < h.shieldUntil });
}

/** Cột sáng giáng xuống (x, z). */
export function pillar(g, p, x, z, radius, mult, { color = GOLD, volume = 0.5, girth, ...opts } = {}) {
  g.holyFx?.pillar(x, z, { radius, color, girth });
  sparks(g, x, z, 14, color, radius * 0.4);
  g.audio.play('explosion', { x, z, volume });
  smiteArea(g, p, x, z, radius, mult, opts);
}

// ---- Hào quang: mỗi lúc một cái, nằm trong một trạng thái tạm duy nhất nên không thể chồng hai vòng.
const AURA = 'pal_aura', AURA_RADIUS = 7, BEAT = 0.5;
export const auraOf = (p) => p.buffs?.[AURA]?.aura ?? null;
export const auraRadius = (p) => AURA_RADIUS + 0.6 * (p.tree?.rank('wrath_reach') ?? 0);
const holy = (p) => 1 + 0.06 * p.tree.rank('wrath_oil');

// `beat(g, p, k, foes, r, n)` chạy mỗi nửa giây; `gives` là phần cộng thẳng cho người bật.
const AURAS = {};
function light(g, p, id) {
  const { color, gives } = AURAS[id];
  p.aura = id;
  p.auraBeat = 0;
  p.buff(AURA, Infinity, { aura: id, color, ...gives?.(p, numsOf(p, AURAS[id].skill).k) });
  g.holyFx?.aura(p, id, { radius: auraRadius(p), color, valid: () => p.alive && auraOf(p) === id });
}
function douse(p) {
  p.aura = null;
  p.unbuff(AURA);
}

function toggle(id) {
  return (g, p) => {
    const winding = windUp(g, p, ['cast', 0.12, 0.2, 'shield'], charge(2.2, AURAS[id].color, 'none'), () => {
      if (auraOf(p) === id) {
        douse(p);
        g.audio.play('deny', p);
        return;
      }
      light(g, p, id);
      g.audio.play('bell', p);
      AURAS[id].dawn?.(g, p);
    });
    if (auraOf(p) !== id) g.holyFx?.aura(p, id, { radius: auraRadius(p), color: AURAS[id].color, valid: winding });
  };
}

// Một nơi giữ nhịp cho mọi hào quang. Đổi vùng thì calm() xóa trạng thái tạm, nhịp kế bật lại đúng cái đang dùng; chết thì player.die() xóa luôn `aura`.
function auraTick(g, p, dt) {
  if (!p.aura) return;
  if (!p.tree.has(p.aura)) return douse(p);
  if (auraOf(p) !== p.aura) light(g, p, p.aura);
  const a = AURAS[p.aura];
  a.flow?.(g, p, dt);
  p.auraClock = (p.auraClock ?? 0) + dt;
  if (p.auraClock < BEAT) return;
  p.auraClock -= BEAT;
  p.auraBeat++;
  const r = auraRadius(p), foes = inRing(g, p, r), { k } = numsOf(p, a.skill);
  p.ringed = foes.length;
  a.beat?.(g, p, k * holy(p), foes, r, p.auraBeat);
  if (up(p, 'wrath_key') && p.auraBeat % 4 === 0 && foes.length) {
    const m = g.rng.pick?.(foes) ?? foes[0];
    pillar(g, p, m.x, m.z, 1.4, 1.1 * holy(p), { color: SKY, volume: 0.3, mark: 'shock' });
  }
}

function aura(def, rules) {
  const skill = { cost: 8, cooldown: 1, nums: (r) => ({ k: growth(r) }), ...def, cast: toggle(def.id) };
  AURAS[def.id] = { ...rules, skill };
  return skill;
}

// ---- Thánh Kích
const SMITE = { hit: 2.35, radius: 3.7, arc: 2.3, stun: 0.5, disc: 0.9, hops: 5 };

function throwDisc(g, p, first, k) {
  const at = { x: p.x, z: p.z }, seen = new Set();
  let goal = first;
  const flow = g.combat.during(2.5, (_, dt) => {
    if (!goal?.alive) goal = nearest(inRing(g, at, 8).filter((m) => !seen.has(m)), at);
    if (!goal) { flow.on = false; return; }
    const d = dist(at, goal), step = Math.min(d, 24 * dt);
    if (d > 0.01) { at.x += ((goal.x - at.x) / d) * step; at.z += ((goal.z - at.z) / d) * step; }
    if (d - step > 0.3) return;
    seen.add(goal);
    smite(g, p, goal, SMITE.disc * k, { knock: 0.3 });
    sparks(g, at.x, at.z, 8);
    g.audio.play('shield', { ...at, volume: 0.35 });
    goal = seen.size >= SMITE.hops ? null : nearest(inRing(g, at, 8).filter((m) => !seen.has(m)), at);
    if (!goal) flow.on = false;
  });
  g.holyFx?.disc(at, { valid: () => flow.on });
}

function bash(g, p) {
  let { k } = numsOf(p, SMITING);
  if (up(p, 'pal_shield_bash') && g.time < p.guardedUntil) k *= 1.4;
  const winding = windUp(g, p, ['attack', 0.17, 0.24, 'smite'], POISED, () => {
    const { x, z, yaw } = p, area = { type: 'cone', x, z, yaw, radius: SMITE.radius, arc: SMITE.arc };
    let first = null;
    for (const m of g.enemies()) {
      if (!m.alive || !inShape(area, m.x, m.z, m.r) || !smite(g, p, m, SMITE.hit * k, { knock: 0.5 })) continue;
      first ??= m;
      if (m.alive) g.combat.hold(m, SMITE.stun + (up(p, 'pal_smite_long') ? 0.6 : 0));
    }
    const fx = x + Math.sin(yaw) * 1.7, fz = z + Math.cos(yaw) * 1.7;
    g.holyFx?.bash(fx, fz, yaw, { radius: 2.7 });
    g.decals?.add(fx, fz, { kind: 'crack', radius: 3.2, color: GOLD, life: 8, yaw });
    g.holyFx?.crater(fx, fz, { radius: 2.3, last: 8, height: 0.65, yaw });
    g.debris?.burst(fx, 0.3, fz, { kind: 'stone', count: 5, speed: 4, up: 3, color: 0x6a5c48 });
    glint(g, fx, 1.2, fz, GOLD, 1.2);
    sparks(g, fx, fz, 16);
    g.audio.play('slam', { x: fx, z: fz, volume: 0.45 });
    g.camera.shake(0.16);
    if (up(p, 'pal_smite_wave')) lance(g, p, x, z, yaw, { length: 7, width: 2.4, mult: SMITE.hit * 0.6 * k });
    if (has(p, 'pal_smite_disc')) throwDisc(g, p, first ?? nearest(inRing(g, p, 10), p), k);
  });
  g.holyFx?.poise(p, 'pal_smite', { fall: p.act.windup, valid: winding });
}

/** Lưỡi sáng hình trăng khuyết bay thẳng, mỗi quái trúng một lần. */
function lance(g, p, x, z, yaw, { length, width, mult, onHit = null, color = GOLD }) {
  const hit = new Set(), far = reach(g, x, z, yaw, length), time = far / 24, area = { type: 'line', x, z, yaw, width, length: 0 };
  g.holyFx?.crescent(x, z, yaw, { width, length: far, duration: time, color });
  g.combat.during(time, (t) => {
    area.length = t * far;
    for (const m of g.enemies()) {
      if (!m.alive || hit.has(m) || !inShape(area, m.x, m.z, m.r)) continue;
      hit.add(m);
      if (smite(g, p, m, mult)) onHit?.(m);
    }
  });
}

// ---- Cuồng Tín
const ZEAL = { hit: 0.62, reach: 3.7, splash: 2.3, recover: 0.5, gap: 0.2163, wave: 0.45 }; // gap khớp nhịp lưỡi kiếm trong động tác

function zeal(g, p) {
  const { k } = numsOf(p, ZEALOT), blows = up(p, 'pal_zeal_seven') ? 7 : 5, speed = 1 + p.sum('haste');
  const winding = windUp(g, p, ['attack', 0.18 / speed, ZEAL.recover / speed, 'zeal'], POISED, () => {
    const { act } = p, last = new Map();
    for (let i = 0; i < blows; i++) later(g, p, ((i * ZEAL.recover * ZEAL.gap) / speed) * (5 / blows), () => {
      if (p.act !== act) return; // lướt đi là thôi chém
      // Mỗi nhát tìm con ít bị chém nhất trong tầm, nên giữa bầy thì chém đều, gặp một con thì dồn hết vào nó.
      const m = inRing(g, p, ZEAL.reach).sort((a, b) => (last.get(a) ?? 0) - (last.get(b) ?? 0) || dist(a, p) - dist(b, p))[0];
      if (m) {
        p.yaw = yawTo(p, m);
        const d = dist(p, m) - m.r - 1.5;
        if (d > 0) moveCircle(g.dungeon, p, Math.sin(p.yaw) * Math.min(d, 0.8), Math.cos(p.yaw) * Math.min(d, 0.8));
        for (const e of inRing(g, m, ZEAL.splash)) { last.set(e, (last.get(e) ?? 0) + 1); smite(g, p, e, ZEAL.hit * k); }
        if (up(p, 'pal_zeal_sip')) g.combat.heal(p, p.maxHp * 0.008);
      }
      const at = m ?? { x: p.x + Math.sin(p.yaw) * 2, z: p.z + Math.cos(p.yaw) * 2 };
      g.holyFx?.cut(p.x, p.z, p.yaw, { radius: 4.9, duration: 0.36, tilt: [0.5, -0.45, 0.12, -0.6, 0.35][i % 5], flip: i % 2 > 0, color: i % 2 ? 0xffd890 : GOLD });
      glint(g, at.x, 1.2, at.z, 0xffd890, 1);
      if (m && (i % 2 === 0 || i === blows - 1)) g.holyFx?.clang(at.x, 1.2, at.z, { radius: i === blows - 1 ? 2 : 1.3, duration: 0.24 });
      sparks(g, at.x, at.z, 9);
      g.camera.shake(0.07);
      g.audio.play(['slash', 'slash2', 'slash3'][i % 3], { x: p.x, z: p.z, volume: 0.6 });
      if (i === blows - 1) g.decals?.add(at.x, at.z, { kind: 'crack', radius: 2.6, color: GOLD, life: 7, yaw: p.yaw });
      else g.decals?.add(p.x + Math.sin(p.yaw) * 1.9, p.z + Math.cos(p.yaw) * 1.9, { kind: 'scorch', radius: 1.1, color: GOLD, life: 6 });
      if (has(p, 'pal_zeal_wave')) lance(g, p, p.x, p.z, p.yaw, { length: 8, width: 2, mult: ZEAL.wave * k });
    });
  });
  g.holyFx?.poise(p, 'pal_zeal', { fall: p.act.windup, valid: winding });
}

// ---- Xung Phong
const RUSH = { length: 12, time: 0.46, hit: 1.1, slam: 2.2, radius: 3.2, stun: 1, path: 0.35 };

function rush(g, p, aim) {
  const { k } = numsOf(p, RUSHING), yaw = yawTo(p, aim), far = Math.max(2, Math.min(RUSH.length, dist(p, aim) + 1.5));
  const winding = windUp(g, p, ['attack', 0.14, 0.72, 'charge'], POISED, () => {
    const { act } = p, from = { x: p.x, z: p.z }, hit = new Set(), dx = Math.sin(yaw), dz = Math.cos(yaw), area = { type: 'circle', x: p.x, z: p.z, radius: 1.6 };
    let left = 0;
    p.guardUntil = Math.max(p.guardUntil, g.time + RUSH.time);
    g.audio.play('dash', p);
    g.debris?.burst(p.x, 0.2, p.z, { kind: 'stone', count: 5, speed: 3, up: 3, color: 0x6a5c48 });
    const flow = g.combat.during(RUSH.time, (_, dt) => {
      if (p.act !== act) { flow.on = false; return; }
      const step = (far / RUSH.time) * dt;
      moveCircle(g.dungeon, p, dx * step, dz * step);
      p.yaw = yaw;
      area.x = p.x + dx; area.z = p.z + dz;
      for (const m of g.enemies()) {
        if (!m.alive) continue;
        if (!hit.has(m) && inShape(area, m.x, m.z, m.r)) { hit.add(m); smite(g, p, m, RUSH.hit * k); sparks(g, m.x, m.z, 10); glint(g, m.x, 1.1, m.z, GOLD, 1); g.camera.shake(0.1); }
        if (hit.has(m) && m.alive && !m.heavy) moveCircle(g.dungeon, m, dx * step, dz * step); // bị khiên ủi đi
      }
      left += dt;
      if (left < 0.05) return;
      left = 0;
      g.particles.emit({ x: p.x, y: 0.9, z: p.z, count: 7, color: GOLD, color2: EMBER, radius: 0.6, spread: 1, speed: 1, size: 0.26, life: 0.45 });
      g.particles.emit({ x: p.x, y: 0.2, z: p.z, count: 3, color: 0x5a5044, color2: 0x1a1816, radius: 0.5, spread: 0.7, speed: 1.5, up: 1, drag: 1.4, size: 0.7, life: 0.7, blend: 'normal' });
    }, () => {
      const x = p.x + dx * 1.2, z = p.z + dz * 1.2;
      g.holyFx?.bash(x, z, yaw, { radius: 3 });
      g.holyFx?.cone(x, z, yaw, { radius: RUSH.radius * 1.25, arc: Math.PI * 2 });
      g.combat.hitStop(0.05);
      g.decals?.add(x, z, { kind: 'crack', radius: 3, color: GOLD, life: 8, yaw });
      g.holyFx?.crater(x, z, { radius: 2.3, last: 8, height: 0.75 });
      g.debris?.burst(x, 0.3, z, { kind: 'stone', count: 8, speed: 5, up: 5, color: 0x6a5c48 });
      g.audio.play('slam', { x, z });
      g.camera.shake(0.4);
      for (const m of inRing(g, { x, z }, RUSH.radius)) if (smite(g, p, m, RUSH.slam * k, { knock: 1.2, launch: 4 }) && m.alive) g.combat.hold(m, RUSH.stun);
      const s = p.book.pal_charge;
      if (up(p, 'pal_charge_quick')) s.cd = Math.max(0, s.cd - Math.min(3.5, hit.size * 0.7));
      if (has(p, 'pal_charge_twice') && !(g.time < p.rushUntil)) {
        p.rushUntil = g.time + 3;
        s.cd = 0;
        p.energy = Math.min(p.maxEnergy, p.energy + s.cost);
      } else p.rushUntil = 0;
    });
    g.holyFx?.rush(p, { yaw, valid: () => flow.on });
    if (up(p, 'pal_charge_path')) later(g, p, RUSH.time, () => {
      const length = dist(from, p), area2 = { type: 'line', x: from.x, z: from.z, yaw, width: 2.4, length };
      for (let d = 1; d < length; d += 2.4) g.effects.burn(from.x + dx * d, from.z + dz * d, { radius: 1.3, color: FLAME, duration: 3 });
      for (let i = 1; i <= 6; i++) later(g, p, i * 0.5, () => g.combat.sweep(p, area2, RUSH.path * k));
    });
  });
  g.holyFx?.poise(p, 'pal_charge', { fall: p.act.windup, valid: winding });
}

// ---- Búa Thánh: quay trôn ốc ra xa, một con chỉ ăn lại sau khi búa vòng trọn lượt.
const HAMMER = { hit: 0.6, time: 2.4, turns: 2.6, from: 1.2, to: 6.5, width: 1.1, again: 0.45, ring: 3, orbit: 6, most: 4 };

function hammer(g, p) {
  const { k } = numsOf(p, HAMMERING);
  const winding = windUp(g, p, ['attack', 0.17, 0.2, 'hammer'], POISED, () => {
    const ring = has(p, 'pal_hammer_ring'), twin = up(p, 'pal_hammer_twin');
    for (let i = 0; i < (twin ? 2 : 1); i++) spin(g, p, p.yaw + i * Math.PI, (twin ? 0.6 : 1) * HAMMER.hit * k, ring);
    g.audio.play('slash3', p);
  });
  g.holyFx?.poise(p, 'pal_hammer', { fall: p.act.windup, valid: winding });
}

function spin(g, p, start, mult, ring) {
  const here = { x: p.x, z: p.z }, centre = ring || up(p, 'pal_hammer_follow') ? p : here, at = { type: 'circle', x: p.x, z: p.z, radius: HAMMER.width }, next = new Map();
  if (ring) {
    p.orbiting = (p.orbiting ?? []).filter((f) => f.on);
    if (p.orbiting.length >= HAMMER.most) p.orbiting.shift().on = false;
  }
  const flow = g.combat.during(ring ? HAMMER.orbit : HAMMER.time, (t) => {
    const a = start - (ring ? t * HAMMER.orbit * 5.2 : t * HAMMER.turns * Math.PI * 2 * (1.25 - 0.25 * t));
    const r = ring ? HAMMER.ring : HAMMER.from + (HAMMER.to - HAMMER.from) * t;
    at.x = centre.x + Math.sin(a) * r; at.z = centre.z + Math.cos(a) * r;
    if (!lineClear(g.dungeon, centre.x, centre.z, at.x, at.z, 0.1)) return; // sau tường thì không đánh
    for (const m of g.enemies()) {
      if (!m.alive || g.time < (next.get(m) ?? 0) || !inShape(at, m.x, m.z, m.r)) continue;
      next.set(m, g.time + (ring ? 0.9 : HAMMER.again));
      smite(g, p, m, mult * (ring ? 0.7 : 1));
      sparks(g, at.x, at.z, 6);
    }
  });
  if (ring) p.orbiting.push(flow);
  g.holyFx?.hammer(at, { valid: () => flow.on });
}

// ---- Thiên Kiếm
const BLADE = { fall: 0.55, hit: 5, radius: 4.5, stay: 5, pulse: 0.75 };

const bladeStay = (p) => BLADE.stay + (up(p, 'pal_blade_stay') ? 3 : 0);
function plantBlade(g, p, x, z, k, delay) {
  const stay = bladeStay(p), until = g.time + delay + BLADE.fall + stay;
  later(g, p, delay + BLADE.fall, () => {
    g.effects.shockwave(x, z, { radius: BLADE.radius * 1.4, color: GOLD, duration: 0.6 });
    g.decals?.add(x, z, { kind: 'crack', radius: BLADE.radius, color: GOLD, life: stay + 8, yaw: x });
    g.holyFx?.crater(x, z, { radius: 2, last: stay + 8, height: 1 });
    g.debris?.burst(x, 0.4, z, { kind: 'stone', count: 14, speed: 7, up: 7, color: 0x6a5c48 });
    g.lighting.flash(x, 2.5, z, GOLD, 34, 0.5);
    g.audio.play('slam', { x, z });
    g.audio.play('bell', { x, z, volume: 0.7 });
    g.camera.shake(0.7);
    g.combat.hitStop(0.05);
    smiteArea(g, p, x, z, BLADE.radius, BLADE.hit * k, { knock: 1, launch: 7 });
  });
  for (let t = delay + BLADE.fall + 1; g.time + t <= until + 0.01; t += 1) later(g, p, t, () => {
    g.holyFx?.pulse(x, z, { radius: BLADE.radius, color: GOLD });
    g.audio.play('bell', { x, z, volume: 0.25 });
    if (up(p, 'pal_blade_pull')) for (const m of inRing(g, { x, z }, BLADE.radius + 2)) tug(m, x, z, 1.5, 1);
    smiteArea(g, p, x, z, BLADE.radius, BLADE.pulse * k);
  });
}

function blade(g, p, aim) {
  const { k } = numsOf(p, HEAVENBLADE), at = clampAim(g, p, aim, 13);
  g.audio.play('charge', p);
  const three = has(p, 'pal_blade_three'), spots = three ? [0, 1, 2].map((i) => { const a = p.yaw + (i / 3) * Math.PI * 2; return { x: at.x + Math.sin(a) * 2.6, z: at.z + Math.cos(a) * 2.6 }; }) : [at];
  let struck = false;
  const winding = windUp(g, p, ['cast', 0.4, 0.45, 'judge'], charge(3.6, GOLD, 'small'), () => {
    struck = true;
    spots.forEach(({ x, z }, i) => plantBlade(g, p, x, z, (three ? 0.45 : 1) * k, i * 0.2));
  });
  // Kiếm hiện ngay trên chỗ sắp giáng từ khung đầu, tới lúc buông mới rơi.
  spots.forEach(({ x, z }, i) => g.holyFx?.sword(x, z, { hang: p.act.windup + i * 0.2, fall: BLADE.fall, stay: bladeStay(p), radius: BLADE.radius, valid: () => struck || winding() }));
}

// ---- Sứ Giả Bình Minh
const DAWN = { time: 10, burst: 3, radius: 6, wave: 1.1, length: 9, feast: 5, fall: 5 };

function dawn(g, p) {
  const { k } = numsOf(p, DAWNING);
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.5, 0.45, 'judge'], charge(2), () => {
    const { x, z } = p, form = p.dawn = { until: g.time + DAWN.time, k, feast: up(p, 'pal_dawn_long') ? DAWN.feast : 0, swing: null };
    p.buff('pal_dawn', DAWN.time + DAWN.feast, { name: 'Sứ Giả Bình Minh', color: '#ffd45a', haste: 0.25, pace: 0.15, guard: 0.15 });
    g.holyFx?.wings(p, { valid: () => p.alive && p.dawn === form });
    g.holyFx?.pillar(x, z, { radius: 3, color: GOLD });
    g.holyFx?.cone(x, z, p.yaw, { radius: DAWN.radius * 1.3, arc: Math.PI * 2, duration: 1 }); // mặt trời mọc dưới chân
    g.decals?.add(x, z, { kind: 'scorch', radius: 4.6, color: GOLD, life: 14 });
    g.decals?.add(x, z, { kind: 'crack', radius: 3.8, color: GOLD, life: 14 });
    g.holyFx?.crater(x, z, { radius: 3, last: 13, height: 0.6 });
    g.lighting.flash(x, 3, z, GOLD, 30, 0.9);
    g.combat.hitStop(0.07);
    g.camera.shake(0.7);
    g.audio.play('upgradeMax', p);
    smiteArea(g, p, x, z, DAWN.radius, DAWN.burst * k, { knock: 1.6, launch: 6 });
  });
}

function dawnTick(g, p) {
  const form = p.dawn;
  if (!form) return;
  if (!p.buffs.pal_dawn) { p.dawn = null; return; } // chết hoặc đổi vùng: calm() đã dọn
  if (g.time >= form.until) {
    p.dawn = null;
    p.unbuff('pal_dawn');
    if (!has(p, 'pal_dawn_fall')) return;
    g.effects.shockwave(p.x, p.z, { radius: 9, color: FLAME, duration: 0.7 });
    for (let i = 0; i < 6; i++) g.holyFx?.pillar(p.x + Math.sin(i * 1.047) * 4.6, p.z + Math.cos(i * 1.047) * 4.6, { radius: 1.8, color: FLAME });
    g.audio.play('explosion', p);
    g.camera.shake(0.8);
    smiteArea(g, p, p.x, p.z, 7, DAWN.fall * form.k, { knock: 1, launch: 6 });
    g.combat.heal(p, p.maxHp * 0.25);
    return;
  }
  // Đòn thường vừa chạm thì phóng thêm một lưỡi sáng.
  const { act } = p;
  if (!act?.fired || act.skill || act.state !== 'attack' || form.swing === act) return;
  form.swing = act;
  let warm = up(p, 'pal_dawn_heal');
  lance(g, p, p.x, p.z, p.yaw, { length: DAWN.length, width: 3.2, mult: DAWN.wave * form.k, onHit() {
    if (!warm) return;
    warm = false;
    for (const h of allies(g, p, 8)) g.combat.heal(h, h.maxHp * 0.015);
  } });
}

// ---- Thiên Phạt
const FIST = { hit: 2.6, radius: 1.8, bolt: 0.5, range: 13 };

// Tia thánh mọc từ rìa thân con bị giáng: nó đã ăn trọn cú sét, tia dành cho lũ đứng quanh.
function skyfall(g, p, at, k, share, rim = 0) {
  const bolts = up(p, 'pal_fist_more') ? 12 : 8, storm = p.tree.rank('wrath_storm');
  g.holyFx?.pillar(at.x, at.z, { radius: FIST.radius, color: SKY, jag: 1 });
  g.lighting.flash(at.x, 2.5, at.z, SKY, 20, 0.25);
  g.decals?.add(at.x, at.z, { kind: 'crack', radius: 3.4, color: SKY, life: 8, yaw: at.x });
  g.decals?.add(at.x, at.z, { kind: 'scorch', radius: 2.4, color: SKY, life: 8 });
  g.holyFx?.crater(at.x, at.z, { radius: 1.9, last: 8, height: 0.8 });
  g.holyFx?.cone(at.x, at.z, 0, { radius: 4.2, arc: Math.PI * 2, duration: 0.45, color: SKY });
  g.debris?.burst(at.x, 0.3, at.z, { kind: 'stone', count: 10, speed: 6, up: 6, color: 0x5a5650 });
  g.audio.play('explosion', { x: at.x, z: at.z, volume: 0.6 });
  g.camera.shake(0.25);
  let count = 0;
  for (const m of inRing(g, at, FIST.radius)) {
    if (smite(g, p, m, FIST.hit * k * share, { launch: 3, mark: 'shock' })) count++;
    if (storm && m.alive) g.combat.expose(m, 'pal_storm', 0.05 * storm, 4);
  }
  if (up(p, 'pal_fist_feed')) p.energy = Math.min(p.maxEnergy, p.energy + 3 * Math.min(3, count));
  for (let i = 0; i < bolts; i++) {
    const yaw = (i / bolts) * Math.PI * 2 + 0.2, off = rim && rim + 0.3;
    g.projectiles.fire({ x: at.x + Math.sin(yaw) * off, z: at.z + Math.cos(yaw) * off, y: 0.9, yaw, speed: 17, color: SKY, size: 0.2, source: p, mult: FIST.bolt * k * share, life: 0.45, hit: { mark: 'shock' } });
  }
}

function fist(g, p, aim) {
  const { k: base } = numsOf(p, FISTING), k = base * holy(p), spot = clampAim(g, p, aim, FIST.range);
  const prey = nearest(inRing(g, spot, 4), spot), at = prey ?? spot; // hút nhẹ vào kẻ gần con trỏ: sét phải trúng người
  const winding = windUp(g, p, ['cast', 0.22, 0.24, 'bless'], charge(2.2, SKY, 'tip'), () => {
    const from = { x: at.x, z: at.z };
    skyfall(g, p, from, k, 1, prey?.r);
    if (!has(p, 'pal_fist_twice')) return;
    const other = nearest(inRing(g, from, 8).filter((m) => m !== prey), from);
    if (!other) return;
    g.holyFx?.fist(other);
    later(g, p, 0.22, () => skyfall(g, p, other, k, 0.7, other.r));
  });
  g.holyFx?.fist(at, { fall: p.act.windup, valid: winding });
}

// ---- Ngày Phán Xét
const JUDGE = { hit: 4, radius: 4, side: 1.4, small: 2.3, range: 13, hunt: 11 };

function judge(g, p, aim) {
  const { k: base } = numsOf(p, JUDGING), k = base * holy(p), at = clampAim(g, p, aim, JUDGE.range), storm = p.tree.rank('wrath_storm');
  const strike = (x, z, radius, mult) => {
    for (const m of inRing(g, { x, z }, radius)) {
      if (storm) g.combat.expose(m, 'pal_storm', 0.05 * storm, 4);
      if (up(p, 'pal_judge_mark')) g.combat.expose(m, 'pal_judge', 0.2, 6);
    }
    pillar(g, p, x, z, radius, mult, { color: LAW, girth: 0.7, launch: 6 });
    g.decals?.add(x, z, { kind: 'crack', radius: radius * 0.9, color: LAW, life: radius > 3 ? 14 : 7, yaw: x });
    if (radius > 3) g.holyFx?.crater(x, z, { radius: 2.4, last: 13, height: 1 });
    g.camera.shake(radius > 3 ? 0.9 : 0.3);
  };
  let struck = false;
  g.audio.play('charge', p);
  const winding = windUp(g, p, ['cast', 0.5, 0.5, 'judge'], charge(4.4, LAW, 'tip'), () => {
    g.holyFx?.seal(at.x, at.z, { radius: 6.5, color: LAW });
    g.audio.play('toll', at);
    struck = true;
    later(g, p, 0.5, () => {
      g.lighting.flash(at.x, 3, at.z, LAW, 50, 0.6);
      g.effects.shockwave(at.x, at.z, { radius: 7.5, color: LAW, duration: 0.7 });
      g.combat.hitStop(0.06);
      g.postfx.pulse(0.3);
      strike(at.x, at.z, JUDGE.radius, JUDGE.hit * k);
    });
    const hunt = has(p, 'pal_judge_hunt');
    const spot = (i) => {
      const a = p.yaw + (i % 4) * (Math.PI / 2), r = 3.4 + Math.floor(i / 4) * 2.6, list = hunt ? inRing(g, at, JUDGE.hunt) : null;
      return list?.length ? list[i % list.length] : { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r };
    };
    for (let i = 0; i < 12; i++) {
      const t = 0.8 + (hunt ? i * 0.12 : Math.floor(i / 4) * 0.25);
      later(g, p, t - 0.18, () => { const { x, z } = spot(i); g.holyFx?.lancet(x, z, { fall: 0.18 }); });
      later(g, p, t, () => { const { x, z } = spot(i); strike(x, z, JUDGE.small, JUDGE.side * k); });
    }
  });
  g.holyFx?.verdict(at, { fall: p.act.windup + 0.5, valid: () => struck || winding() });
}

// ---- Thánh Thuẫn
const GUARD = { time: 8, share: 0.16, burst: 3.4, radius: 4.5, back: 0.9, orbit: 0.45 };

function guard(g, p) {
  const { k } = numsOf(p, GUARDING), seconds = GUARD.time + (up(p, 'pal_shield_long') ? 4 : 0);
  const winding = windUp(g, p, ['cast', 0.16, 0.22, 'shield'], charge(2.6, GOLD, 'none'), () => {
    const amount = p.maxHp * GUARD.share * k;
    p.guardedUntil = g.time + seconds;
    bless(g, p, amount, Math.max(amount, p.shield || 0), seconds);
    g.holyFx?.cone(p.x, p.z, p.yaw, { radius: GUARD.radius, arc: Math.PI * 2, duration: 0.6 });
    g.decals?.add(p.x, p.z, { kind: 'scorch', radius: 2.8, color: GOLD, life: 7 });
    smiteArea(g, p, p.x, p.z, GUARD.radius, GUARD.burst * k, { knock: 1 });
    if (!has(p, 'pal_shield_orbit')) return;
    const { guardedUntil } = p;
    for (let t = 0.5; t <= seconds; t += 0.5) later(g, p, t, () => { if (p.guardedUntil === guardedUntil) smiteArea(g, p, p.x, p.z, 3, GUARD.orbit * k); });
  });
  g.holyFx?.plates(p, { valid: () => winding() || (p.shield > 0 && g.time < p.shieldUntil) }); // bốn tấm khiên rơi xuống ngay từ lúc giơ tay
}

function guardBack(g, p, m) {
  if (!(g.time < p.guardedUntil) || !m.alive || g.time < (p.guardAt ?? 0)) return;
  p.guardAt = g.time + 0.25;
  g.holyFx?.pillar(m.x, m.z, { radius: 0.9, color: GOLD });
  smite(g, p, m, GUARD.back * numsOf(p, GUARDING).k);
}

// ---- Cứu Rỗi
const DOME = { time: 6, radius: 5.5, heal: 0.02, beat: 0.45, burst: 3, guard: 0.4 };

function salvation(g, p) {
  const { k } = numsOf(p, SAVING), r = DOME.radius + (up(p, 'pal_salvation_wide') ? 2 : 0);
  windUp(g, p, ['cast', 0.4, 0.4, 'plant'], charge(4, GOLD, 'small'), () => {
    const at = has(p, 'pal_salvation_walk') ? p : { x: p.x, z: p.z };
    let beat = 0;
    const flow = g.combat.during(DOME.time, (t) => {
      const inside = dist(p, at) <= r;
      if (inside !== Boolean(p.buffs.pal_dome)) {
        if (inside) p.buff('pal_dome', DOME.time, { name: 'Cứu Rỗi', color: '#9fc4ff', guard: DOME.guard });
        else p.unbuff('pal_dome');
      }
      for (; beat < DOME.time * 2 && t * DOME.time >= (beat + 1) * 0.5 - 1e-6; beat++) {
        for (const h of allies(g, at, r)) g.combat.heal(h, h.maxHp * DOME.heal);
        smiteArea(g, p, at.x, at.z, r, DOME.beat * k, { slow: 0.8 });
      }
    }, () => {
      p.unbuff('pal_dome');
      g.effects.shockwave(at.x, at.z, { radius: r * 1.3, color: GOLD, duration: 0.7 });
      g.lighting.flash(at.x, 2, at.z, GOLD, 30, 0.5);
      g.audio.play('explosion', { x: at.x, z: at.z });
      g.camera.shake(0.6);
      smiteArea(g, p, at.x, at.z, r, DOME.burst * k * (up(p, 'pal_salvation_rise') ? 1.6 : 1), { knock: 1.5, launch: 6 });
    });
    for (const h of allies(g, p, r)) if (h !== p) bless(g, h, h.maxHp * 0.2, h.maxHp * 0.2, DOME.time);
    g.holyFx?.dome(at, { radius: r, valid: () => flow.on && p.alive });
    g.decals?.add(at.x, at.z, { kind: 'crack', radius: 3, color: GOLD, life: 14, yaw: p.yaw });
    g.holyFx?.crater(at.x, at.z, { radius: 1.8, last: 13, height: 0.6 });
    g.audio.play('slam', p);
    g.audio.play('toll', p);
    g.camera.shake(0.5);
  });
}

// ---- Danh sách
const SMITING = { id: 'pal_smite', name: 'Thánh Kích', cost: 12, cooldown: 0.9, nums: (r) => ({ k: growth(r) }), cast: bash, onStrike: seventh, onSlay: slain, tick,
  desc: ({ k }) => `Đập khiên vào mọi quái trước mặt, gây ${pct(SMITE.hit * k)} sát thương và choáng ${String(SMITE.stun).replace('.', ',')} giây. Tinh anh và boss chỉ bị chậm.` };
const ZEALOT = { id: 'pal_zeal', name: 'Cuồng Tín', cost: 15, cooldown: 1.1, nums: (r) => ({ k: growth(r) }), cast: zeal,
  desc: ({ k }) => `Chém liền 5 nhát, mỗi nhát ${pct(ZEAL.hit * k)} sát thương, tự nhảy sang con ít bị chém nhất quanh bạn. Gặp một con thì dồn cả 5 nhát vào nó.` };
const RUSHING = { id: 'pal_charge', name: 'Xung Phong', cost: 22, cooldown: 7, nums: (r) => ({ k: growth(r) }), cast: rush,
  desc: ({ k }) => `Húc khiên tới 12 mét, ủi theo mọi quái thường trên đường, gây ${pct(RUSH.hit * k)} sát thương. Cuối đường nện ${pct(RUSH.slam * k)} sát thương và choáng 1 giây.` };
const HAMMERING = { id: 'pal_hammer', name: 'Búa Thánh', cost: 13, cooldown: 0.5, nums: (r) => ({ k: growth(r) }), cast: hammer,
  desc: ({ k }) => `Ném cây búa sáng bay trôn ốc từ người ra 6,5 mét, mỗi lần quét qua gây ${pct(HAMMER.hit * k)} sát thương. Ném liên tục để phủ kín quanh mình.` };
const HEAVENBLADE = { id: 'pal_blade', name: 'Thiên Kiếm', cost: 50, cooldown: 24, nums: (r) => ({ k: growth(r) }), cast: blade,
  desc: ({ k }) => `Chiêu cuối. Thanh kiếm khổng lồ rơi xuống con trỏ, gây ${pct(BLADE.hit * k)} sát thương trong 4,5 mét, rồi cắm lại ${BLADE.stay} giây, mỗi giây tỏa sáng gây ${pct(BLADE.pulse * k)}.` };
const DAWNING = { id: 'pal_dawn', name: 'Sứ Giả Bình Minh', cost: 50, cooldown: 60, nums: (r) => ({ k: growth(r) }), cast: dawn,
  desc: ({ k }) => `Tuyệt kỹ. Mọc cánh sáng ${DAWN.time} giây: nổ ${pct(DAWN.burst * k)} sát thương quanh người, đánh và chạy nhanh hơn, mỗi đòn thường phóng một lưỡi sáng bay 9 mét gây ${pct(DAWN.wave * k)}.` };

const FIRE = { hit: 0.3 }, FREEZE = { hit: 0.14, burst: 0.8, hold: 0.8 }, CONVICTION = 0.14, MIGHT = 0.18, REDEEM = { heal: 0.03, energy: 5, hit: 1.2 };
const THORNS = { back: 1.5, hum: 0.16 }, PRAYER = { regen: 4, hit: 0.75, radius: 6, heal: 0.015 }, VIGOR = { pace: 0.14, run: 6, hit: 1.7, radius: 3.2 };

const HOLYFIRE = aura({ id: 'pal_fire', name: 'Lửa Thánh',
  desc: ({ k }) => `Hào quang bật tắt. Mỗi nửa giây đốt mọi quái trong 7 mét, gây ${pct(FIRE.hit * k)} sát thương.` }, { color: HEARTH,
  beat(g, p, k, foes, r, n) {
    if (foes.length && n % 3 === 1) stain(g, foes[n % foes.length], 'scorch', 1.5, HEARTH);
    for (const m of foes) {
      if (up(p, 'pal_fire_brand')) g.combat.expose(m, 'pal_fire', 0.1, 1.5);
      smite(g, p, m, FIRE.hit * k * (up(p, 'pal_fire_core') && dist(m, p) <= 3.5 ? 1.6 : 1), { color: 0xc87018, mark: 'burn' });
      g.particles.emit({ x: m.x, y: 0.4, z: m.z, count: 5, color: HEARTH, color2: 0x4a2004, radius: 0.4, spread: 0.5, speed: 0.8, up: 2.4, gravity: -0.8, drag: 0.9, size: 0.32, life: 0.55 });
    }
  },
  slay(g, p, m) {
    if (!has(p, 'pal_fire_burst')) return;
    later(g, p, 0.12, () => { g.holyFx?.pillar(m.x, m.z, { radius: 2.4, color: HEARTH }); g.audio.play('explosion', { x: m.x, z: m.z, volume: 0.4 }); smiteArea(g, p, m.x, m.z, 3, 1.1, { launch: 3, mark: 'burn' }); stain(g, m, 'scorch', 2.4, HEARTH); });
  } });
const FISTING = { id: 'pal_fist', name: 'Thiên Phạt', cost: 16, cooldown: 1.4, nums: (r) => ({ k: growth(r) }), cast: fist,
  desc: ({ k }) => `Sét trời giáng xuống kẻ gần con trỏ, gây ${pct(FIST.hit * k)} sát thương, rồi vỡ thành 8 tia thánh tỏa ra bốn phía, mỗi tia ${pct(FIST.bolt * k)}.` };
const MIGHTY = aura({ id: 'pal_might', name: 'Uy Lực',
  desc: ({ k }) => `Hào quang bật tắt. Bạn gây thêm ${pct(MIGHT * k)} sát thương, và thêm 3% cho mỗi kẻ địch trong vòng, tính tối đa 6. Quái trong vòng chịu thêm 6% từ mọi đồng đội.` }, { color: VALOR,
  gives: (p, k) => ({ might: MIGHT * k, ...(up(p, 'pal_might_crit') && { crit: 0.08 }) }),
  beat(g, p, k, foes, r, n) {
    for (const m of foes) { g.combat.expose(m, 'pal_might', 0.06, 0.8); if (n % 5 === 1) m.rig?.scar?.('holy'); }
    if (foes.length && n % 4 === 1) stain(g, foes[n % foes.length], 'crack', 1.7, VALOR);
  },
  dawn(g, p) {
    if (!has(p, 'pal_might_shout') || g.time < (p.shoutAt ?? 0)) return;
    p.shoutAt = g.time + 8;
    g.audio.play('roar', p);
    g.camera.shake(0.4);
    for (const m of inRing(g, p, auraRadius(p))) { g.combat.weaken(m, 0.25, 5); smite(g, p, m, 1.8 * holy(p), { knock: 0.8 }); }
  } });
const HOLYFREEZE = aura({ id: 'pal_freeze', name: 'Băng Thánh',
  desc: ({ k }) => `Hào quang bật tắt. Quái trong vòng bị chậm, mỗi nửa giây chịu ${pct(FREEZE.hit * k)} sát thương. Cứ 3 giây vòng đóng băng một đợt: ${pct(FREEZE.burst * k)} sát thương và giữ chân 0,8 giây.` }, { color: ICE,
  beat(g, p, k, foes, r, n) {
    const burst = n % 6 === 0;
    for (const m of foes) {
      if (up(p, 'pal_freeze_brittle')) g.combat.expose(m, 'pal_freeze', 0.12, 0.8);
      smite(g, p, m, (burst ? FREEZE.burst : FREEZE.hit) * k, { slow: 1, color: 0x5a90c0, mark: 'frost' });
      if (burst && m.alive) g.combat.hold(m, FREEZE.hold + (up(p, 'pal_freeze_deep') ? 0.6 : 0));
      g.particles.emit({ x: m.x, y: 0.6, z: m.z, count: burst ? 9 : 3, color: 0xa8dcff, color2: 0x1c4a80, radius: 0.5, spread: 0.8, speed: 1.4, up: 0.8, gravity: 3, size: 0.13, life: 0.6 });
    }
    if (!burst || !foes.length) return;
    g.holyFx?.flare();
    stain(g, foes[0], 'crack', 2.2, ICE);
    g.audio.play('shatter', { x: p.x, z: p.z, volume: 0.4 });
  },
  slay(g, p, m) {
    if (!has(p, 'pal_freeze_shatter')) return;
    later(g, p, 0.1, () => { g.holyFx?.bloom(m.x, m.z, { radius: 3.5, color: ICE, petals: 6, duration: 0.5 }); g.audio.play('shatter', { x: m.x, z: m.z, volume: 0.5 }); smiteArea(g, p, m.x, m.z, 3.5, 0.9, { slow: 2, color: 0x5a90c0, mark: 'frost' }); });
  } });
const CONVICT = aura({ id: 'pal_conviction', name: 'Kết Tội',
  desc: ({ k }) => `Hào quang bật tắt. Quái trong vòng chịu thêm ${pct(CONVICTION * k)} sát thương từ mọi nguồn, đồng đội cũng được lợi.` }, { color: WRIT,
  beat(g, p, k, foes, r, n) {
    const amp = CONVICTION * numsOf(p, CONVICT).k;
    g.holyFx?.accuse(foes);
    if (foes.length && n % 4 === 1) stain(g, foes[n % foes.length], 'scorch', 1.4, WRIT);
    for (const m of foes) {
      const kept = g.combat.marked(m, 'pal_conviction');
      m.accused = up(p, 'pal_conviction_deep') ? Math.min(0.15, (kept ? m.accused ?? 0 : 0) + 0.015) : 0;
      g.combat.expose(m, 'pal_conviction', amp + m.accused, 0.9);
      if (n % 4 === 1) m.rig?.scar?.('holy'); // không gây sát thương nên tự đóng dấu
      if (up(p, 'pal_conviction_weak')) g.combat.weaken(m, 0.18, 0.9);
      if (!m.heavy && has(p, 'pal_conviction_execute') && m.maxHp && m.hp < m.maxHp * 0.15) pillar(g, p, m.x, m.z, 0.6, Math.max(4, (m.hp * 3) / p.stats.damage), { color: WRIT, volume: 0.3 });
    }
  } });
const JUDGING = { id: 'pal_judge', name: 'Ngày Phán Xét', cost: 55, cooldown: 26, haste: (tree) => (tree.has('pal_judge_quick') ? 0.75 : 1), nums: (r) => ({ k: growth(r) }), cast: judge,
  desc: ({ k }) => `Tuyệt kỹ. Cột sáng khổng lồ giáng xuống con trỏ, gây ${pct(JUDGE.hit * k)} sát thương, rồi 12 cột nhỏ lan ra thành hình thập tự, mỗi cột ${pct(JUDGE.side * k)}.` };

const GUARDING = { id: 'pal_shield', name: 'Thánh Thuẫn', cost: 22, cooldown: 9, nums: (r) => ({ k: growth(r) }), cast: guard, onHurt: guardBack,
  desc: ({ k }) => `Nổ ${pct(GUARD.burst * k)} sát thương quanh người và dựng lá chắn bằng ${pct(GUARD.share * k)} máu tối đa trong ${GUARD.time} giây. Kẻ nào đánh bạn trong lúc đó bị sáng giáng trả ${pct(GUARD.back * k)}.` };
const VIGOROUS = aura({ id: 'pal_vigor', name: 'Cường Kiện',
  desc: ({ k }) => `Hào quang bật tắt. Chạy nhanh hơn ${pct(VIGOR.pace * k)}, đánh nhanh hơn 8%. Cứ chạy đủ ${VIGOR.run} mét thì cú đánh trúng kế tiếp nổ ${pct(VIGOR.hit * k)} sát thương trong 3,2 mét.` }, { color: GREEN,
  gives: (p, k) => ({ pace: VIGOR.pace * k, haste: 0.08 }),
  flow(g, p, dt) {
    const d = Math.hypot(p.x - (p.ranX ?? p.x), p.z - (p.ranZ ?? p.z));
    p.ranX = p.x; p.ranZ = p.z;
    if (up(p, 'pal_vigor_dash') && p.dash.charges < p.dash.max) p.dash.cd -= dt * 0.35;
    if (d > 3) return; // vừa dịch chuyển, không phải chạy
    p.run = Math.min(VIGOR.run, (p.run ?? 0) + d);
    p.stepped = (p.stepped ?? 0) + d;
    if (p.run >= VIGOR.run && g.rng.next() < dt * 20) sparks(g, p.x, p.z, 2, GREEN);
    if (p.stepped < 2.2 || !has(p, 'pal_vigor_trail')) return;
    p.stepped = 0;
    const { x, z } = p;
    g.decals?.add(x, z, { kind: 'rune', radius: 1.4, color: 0x4a7a30, life: 0.8, yaw: p.yaw });
    later(g, p, 0.6, () => pillar(g, p, x, z, 2, 0.7 * holy(p), { color: GREEN, volume: 0.2 }));
  },
  strike(g, p, m) {
    if (!(p.run >= VIGOR.run)) return;
    p.run = 0;
    stain(g, m, 'crack', 2.2, GREEN);
    g.holyFx?.bloom(m.x, m.z, { radius: VIGOR.radius * 1.15, color: GREEN, petals: 5, twist: 1, duration: 0.55 });
    g.holyFx?.flare();
    g.audio.play('slam', { x: m.x, z: m.z, volume: 0.4 });
    smiteArea(g, p, m.x, m.z, VIGOR.radius, VIGOR.hit * numsOf(p, VIGOROUS).k * holy(p), { knock: 0.6, slow: up(p, 'pal_vigor_slow') ? 2 : 0 });
  } });
const THORNY = aura({ id: 'pal_thorns', name: 'Gai Thánh',
  desc: ({ k }) => `Hào quang bật tắt. Kẻ đánh trúng bạn chịu lại ${pct(THORNS.back * k)} sát thương, kể cả khi khiên đỡ hết. Quái trong vòng bị gai cào ${pct(THORNS.hum * k)} mỗi nửa giây.` }, { color: STEEL,
  gives: (p) => (up(p, 'pal_thorns_iron') ? { armor: 40 } : {}),
  beat(g, p, k, foes) { for (const m of foes) smite(g, p, m, THORNS.hum * k); },
  hurt(g, p, m) {
    if (!m.alive) return;
    const mult = THORNS.back * numsOf(p, THORNY).k * holy(p);
    smite(g, p, m, mult, { color: 0xc8a878 });
    sparks(g, m.x, m.z, 10, STEEL);
    g.holyFx?.flare();
    if (up(p, 'pal_thorns_splash')) for (const e of inRing(g, m, 3)) if (e !== m) smite(g, p, e, mult * 0.5);
    p.pricks = (p.pricks ?? 0) + 1;
    if (p.pricks < 6 || !has(p, 'pal_thorns_storm')) return;
    p.pricks = 0;
    g.effects.boneSpikes(p.x, p.z, { radius: auraRadius(p), duration: 0.8 });
    g.holyFx?.flare(2);
    g.audio.play('bone', p);
    smiteArea(g, p, p.x, p.z, auraRadius(p), 2.2 * holy(p), { knock: 0.6 });
  } });
const ring = (g, p, x, z, k) => {
  const r = PRAYER.radius + (up(p, 'pal_prayer_wide') ? 2 : 0);
  g.holyFx?.bloom(x, z, { radius: r, color: SKY, petals: 8, duration: 0.9 });
  g.holyFx?.flare();
  stain(g, { x, z }, 'scorch', 2.6, SKY);
  smiteArea(g, p, x, z, r, PRAYER.hit * k);
};
const PRAYING = aura({ id: 'pal_prayer', name: 'Thiền Định',
  desc: ({ k }) => `Hào quang bật tắt. Hồi thêm ${(PRAYER.regen * k).toFixed(1).replace('.', ',')} năng lượng mỗi giây. Mỗi chiêu bạn tung ngân một sóng cầu nguyện 6 mét, gây ${pct(PRAYER.hit * k)} sát thương và hồi 1,5% máu cho bạn cùng đồng đội trong vòng.` }, { color: SKY,
  gives: (p, k) => ({ regen: PRAYER.regen * k }),
  flow(g, p) {
    const { act } = p;
    if (!act?.fired || !act.skill || act.chimed || AURAS[act.skill.id]) return;
    act.chimed = true;
    const k = numsOf(p, PRAYING).k * holy(p), { x, z } = p;
    ring(g, p, x, z, k);
    g.audio.play('bell', { x, z, volume: 0.3 });
    for (const h of allies(g, p, auraRadius(p))) g.combat.heal(h, h.maxHp * PRAYER.heal);
    if (has(p, 'pal_prayer_echo')) later(g, p, 0.5, () => ring(g, p, x, z, k * 0.6));
  } });
const REDEEMING = aura({ id: 'pal_redeem', name: 'Cứu Chuộc',
  desc: ({ k }) => `Hào quang bật tắt. Mỗi nửa giây siêu độ 1 xác trong vòng: bạn và đồng đội hồi ${pct(REDEEM.heal * k)} máu, bạn hồi ${REDEEM.energy} năng lượng, linh hồn hóa tia sáng đánh kẻ địch gần nó nhất, gây ${pct(REDEEM.hit * k)} sát thương.` }, { color: IVORY,
  beat(g, p, k, foes, r) {
    for (const c of g.corpses.take(p.x, p.z, r, up(p, 'pal_redeem_two') ? 2 : 1)) {
      const heal = REDEEM.heal * numsOf(p, REDEEMING).k, spare = p.hp + p.maxHp * heal - p.maxHp;
      for (const h of allies(g, p, r)) g.combat.heal(h, h.maxHp * heal);
      if (spare >= 1 && up(p, 'pal_redeem_ward')) bless(g, p, spare, p.maxHp * 0.2, 6);
      p.energy = Math.min(p.maxEnergy, p.energy + REDEEM.energy);
      g.holyFx?.pillar(c.x, c.z, { radius: 1.1, color: IVORY });
      stain(g, c, 'scorch', 1.6, IVORY);
      g.holyFx?.flare();
      g.audio.play('spirit', { x: c.x, z: c.z, volume: 0.4 });
      if (has(p, 'pal_redeem_nova')) smiteArea(g, p, c.x, c.z, 3.5, 1.5 * holy(p), { knock: 0.5 });
      const m = nearest(foes.filter((e) => e.alive), c);
      if (!m) continue;
      g.effects.beam({ x: c.x, z: c.z }, m, { color: IVORY, color2: EMBER, duration: 0.35, width: 0.7 });
      smite(g, p, m, REDEEM.hit * k);
    }
  } });
const SAVING = { id: 'pal_salvation', name: 'Cứu Rỗi', cost: 45, cooldown: 28, nums: (r) => ({ k: growth(r) }), cast: salvation,
  desc: ({ k }) => `Tuyệt kỹ. Cắm khiên dựng vòm sáng 5,5 mét trong ${DOME.time} giây: người bên trong mỗi nửa giây hồi 2% máu, bạn chịu ít hơn 40% sát thương, quái bên trong bị chậm và chịu ${pct(DOME.beat * k)}. Khi khép, vòm nổ ${pct(DOME.burst * k)}.` };

// ---- Nhịp và móc chung của lớp, treo vào chiêu có sẵn để chạy đúng một lần mỗi khung.
const BULWARK = { at: 0.35, share: 0.3, seconds: 6, every: 30 };

function tick(g, p, dt) {
  auraTick(g, p, dt);
  dawnTick(g, p);
  if (p.hp >= p.maxHp * BULWARK.at || g.time < (p.bulwarkAt ?? 0) || !up(p, 'ward_key')) return;
  p.bulwarkAt = g.time + BULWARK.every;
  const amount = p.maxHp * BULWARK.share;
  bless(g, p, amount, Math.max(amount, p.shield || 0), BULWARK.seconds);
  g.effects.shockwave(p.x, p.z, { radius: 4, color: GOLD, duration: 0.5 });
}

let echoing = false; // đòn do móc sinh ra cũng đi qua hitEnemy, không được tự gọi lại mình
function seventh(g, p, m) {
  if (echoing) return;
  echoing = true;
  AURAS[auraOf(p)]?.strike?.(g, p, m);
  // Có nhịp nghỉ: Cuồng Tín giữa bầy trúng vài chục cú mỗi lần tung, không chặn thì cột sáng nối nhau quét sạch màn.
  if (up(p, 'zeal_key') && (p.seventh = (p.seventh ?? 0) + 1) >= 7 && g.time >= (p.seventhAt ?? 0)) {
    p.seventh = 0;
    p.seventhAt = g.time + 1;
    pillar(g, p, m.x, m.z, 2, 1.6, { volume: 0.3 });
  }
  echoing = false;
}

function slain(g, p, m) {
  if (up(p, 'zeal_fervor')) p.fervorUntil = g.time + 4;
  if (auraOf(p) && dist(p, m) <= auraRadius(p) + m.r) AURAS[auraOf(p)].slay?.(g, p, m);
  const form = p.dawn;
  if (!(form?.feast > 0)) return;
  form.feast -= 0.5;
  form.until += 0.5;
}

THORNY.onHurt = (g, p, m) => { if (auraOf(p) === 'pal_thorns') AURAS.pal_thorns.hurt(g, p, m); };

export const SKILLS = [SMITING, ZEALOT, RUSHING, HAMMERING, HEAVENBLADE, DAWNING, HOLYFIRE, FISTING, MIGHTY, HOLYFREEZE, CONVICT, JUDGING, GUARDING, VIGOROUS, THORNY, PRAYING, REDEEMING, SAVING];
