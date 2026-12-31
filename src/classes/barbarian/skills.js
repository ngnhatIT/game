import { dist, yawTo } from '../../entities/actor.js';
import { itemPower } from '../../loot/items.js';
import { canStand, moveCircle } from '../../world/pathfinding.js';
import { inShape } from '../../combat/shapes.js';
import { clampAim, glint, growth, has, later, numsOf, pct, reach, smite, smoke, tug, up, ward, windUp } from '../../combat/skills/shared.js';
import { NUM } from './data.js';

export const FORGE = 0xff6a1a, STEEL = 0xffc48a, HORN = 0xffb52e, ELDER = 0x5ab4ff;
const GORE = 0x5a0606, EARTH = 0x6a5a4a, DARK = 0x2a0c02;

// ---- Dùng chung trong lớp
const sin = Math.sin, cos = Math.cos;
const ahead = (o, yaw, d) => ({ x: o.x + sin(yaw) * d, z: o.z + cos(yaw) * d });
const near = (g, at, range) => g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, at) <= range + m.r).sort((a, b) => dist(a, at) - dist(b, at));
const refund = (p, n) => { p.energy = Math.min(p.maxEnergy, p.energy + n); };
const loud = (p) => 1 + 0.1 * p.tree.rank('bar_voice'), far = (p) => 0.5 * p.tree.rank('bar_voice');

// Chỗ `radius` mét ôm được nhiều quái nhất quanh `at`.
function thickest(g, at, range, radius) {
  let best = null, most = 0;
  for (const m of near(g, at, range)) {
    let n = 0;
    for (const e of g.enemies()) if (e.alive && dist(e, m) <= radius + e.r) n++;
    if (n > most) { most = n; best = m; }
  }
  return best;
}

const dust = (g, x, z, radius, count, up = 4) => g.particles.emit({ x, y: 0.2, z, count, color: 0x8a7a68, color2: 0x1c1712, radius, spread: 0.6, speed: 4, up, gravity: 8, drag: 1.4, size: 0.5, life: 0.9, blend: 'normal' });
const sparks = (g, x, y, z, count, color = STEEL) => g.particles.emit({ x, y, z, count, color, color2: FORGE, spread: 1, speed: 10, up: 2, gravity: 12, drag: 2, size: 0.1, life: 0.5 });
const gore = (g, x, z, count) => g.particles.emit({ x, y: 0.9, z, count, color: 0xa00a0a, color2: 0x240202, radius: 0.3, spread: 1, speed: 7, up: 3, gravity: 15, drag: 0.8, size: 0.19, life: 0.8, blend: 'normal' });

/** Đất nứt dưới một cú nện: dấu đất `scar` (hình trong SCARS, chuỗi rỗng thì tự lo), đá văng, bụi, rung; `rocks` dựng thêm vành đá nhọn, hay một dáng riêng của `crater` (chuỗi rỗng: tự dựng lấy); lúc đó bụi tung thay cho vòng sáng. `flare` nhân phần lóe. */
function crush(g, x, z, radius, { weight = 0.5, color = FORGE, rocks = false, yaw = 0, flare = 1, scar = 'burst' } = {}) {
  const form = typeof rocks === 'string' ? rocks : 'ring';
  if (form === 'ring') g.effects.shockwave(x, z, { radius: radius * 1.15, color, duration: 0.45 });
  else g.particles.emit({ x, y: 0.3, z, count: 44, color: 0x6a5c4c, color2: 0x1c1712, radius: radius * 0.45, spread: 0.95, speed: radius * 2, up: 1.6, gravity: 2, drag: 2.4, size: 0.85, life: 1, blend: 'normal' });
  const wide = radius * 1.1, turn = g.rng.next() * 6.28; // luôn rút: xúc xắc của trận đấu không được đổi theo hình
  if (scar) g.barFx?.scar(x, z, { form: scar, size: [wide, wide], color, yaw: turn, dur: weight < 0.8 ? 7.5 : 13 });
  g.debris?.burst(x, 0.3, z, { kind: 'stone', count: Math.round(5 + 14 * weight), speed: 3 + radius, up: 4 + 5 * weight, color: EARTH });
  dust(g, x, z, radius * 0.5, Math.round(10 + 22 * weight));
  glint(g, x, 0.7, z, color, (1 + radius * 0.35) * flare);
  if (rocks) g.barFx?.crater(x, z, { radius, form, yaw });
  g.audio.play('slam', { x, z, volume: 0.45 + 0.55 * weight });
  g.camera.shake(0.2 + 0.7 * weight);
  if (weight < 0.6) return;
  g.lighting.flash(x, 2, z, color, 30 * weight * flare, 0.4);
  g.combat.hitStop(0.05 + 0.04 * weight);
  g.postfx.pulse(0.3 * weight);
}

// Trả về những con trúng còn sống. `arms`: chiêu Binh Khí, hưởng chủ chốt của nhánh.
function hit(g, p, shape, mult, { arms = false, seen = null, ...opts } = {}) {
  const struck = [];
  for (const m of g.enemies()) {
    if (!m.alive || seen?.has(m) || !inShape(shape, m.x, m.z, m.r)) continue;
    seen?.add(m);
    if (one(g, p, m, mult, arms, opts)) struck.push(m);
  }
  return struck;
}
function one(g, p, m, mult, arms = false, opts = {}) {
  const down = m.slowUntil > g.time || m.stunUntil > g.time || m.y > 0;
  return smite(g, p, m, arms && down && up(p, 'bar_arms_key') ? mult * (1 + NUM.broken) : mult, opts);
}
const disc = (x, z, radius) => ({ type: 'circle', x, z, radius });

// Tung chiêu kèm luật chủ chốt của nhánh, tính ở đúng nhịp chạm.
function wind(g, p, branch, pose, charge, fn) {
  return windUp(g, p, pose, { color: FORGE, color2: DARK, ...charge }, () => {
    if (branch === 'fury' && up(p, 'bar_fury_key')) {
      const { most, might, time } = NUM.savage, stack = Math.min(most, (p.buffs.bar_savage?.stack ?? 0) + 1);
      p.buff('bar_savage', time, { name: `Say Chiến ${stack}`, color: '#e2663a', might: might * stack, stack });
    }
    if (branch === 'cry' && up(p, 'bar_cry_key')) {
      g.combat.heal(p, p.maxHp * NUM.throat);
      if (p.dash.charges < p.dash.max && ++p.dash.charges === p.dash.max) p.dash.cd = 0;
    }
    fn();
  });
}

// Vùng Động Đất đang rung: cú nện nào của mình trong đó cũng gây thêm một dư chấn.
const AFTER = { hit: 1.4, every: 0.5 };
function aftershock(g, p, at) {
  const q = p.quake;
  if (!q?.flow.on || g.time < q.next || dist(q.at, at) > q.radius + 1) return;
  q.next = g.time + AFTER.every;
  later(g, p, 0.15, () => {
    crush(g, q.at.x, q.at.z, q.radius, { weight: 0.5 });
    hit(g, p, disc(q.at.x, q.at.z, q.radius), AFTER.hit * q.k, { arms: true, launch: 5 });
  });
}

// ==== CUỒNG CHIẾN ====

// ---- Bổ Rìu: con gần nhất bị móc văng đi, va đổ những con sau lưng.
const BASH = { hit: 2.5, radius: 3.6, arc: 2.2, hurl: 5.5, bump: 0.9, rift: 2 };

function hurl(g, p, m, yaw, k) {
  if (m.heavy) return;
  const seen = new Set([m]), from = { x: m.x, z: m.z };
  g.combat.during(0.32, (t, dt) => {
    if (!m.alive) return;
    const pace = (BASH.hurl / 0.32) * dt * 1.6 * (1 - 0.75 * t);
    moveCircle(g.dungeon, m, sin(yaw) * pace, cos(yaw) * pace);
    if (dist(m, from) > 1) hit(g, p, disc(m.x, m.z, 0.9), BASH.bump * k, { seen, knock: 0.8, launch: 3 });
  });
}

function bash(g, p) {
  const { k } = numsOf(p, SMASH);
  wind(g, p, 'fury', ['attack', 0.17, 0.25, 'upper'], { radius: 2 }, () => {
    const { x, z, yaw } = p, tip = ahead(p, yaw, 1.9), struck = hit(g, p, { type: 'cone', x, z, yaw, radius: BASH.radius, arc: BASH.arc }, BASH.hit * k, { launch: 6 });
    // Búa đá quét qua đất: phiến đất bật dựng theo hình nón, khe toác nằm lại.
    const mid = ahead(p, yaw, 2.5);
    g.barFx?.crater(x, z, { radius: BASH.radius * 1.15, form: 'cone', yaw });
    g.barFx?.scar(mid.x, mid.z, { form: 'cone', size: [2.6, 2.4], yaw });
    g.audio.play('slash3', p);
    dust(g, tip.x, tip.z, 0.7, 22, 7);
    g.debris?.burst(tip.x, 0.2, tip.z, { kind: 'stone', count: 11, speed: 5, up: 8, color: EARTH });
    glint(g, tip.x, 0.9, tip.z, STEEL, 2);
    g.camera.shake(struck.length ? 0.42 : 0.2);
    for (const m of struck.sort((a, b) => dist(a, p) - dist(b, p)).slice(0, up(p, 'bar_bash_wide') ? 3 : 1)) {
      sparks(g, m.x, 1.1, m.z, 14);
      if (up(p, 'bar_bash_crush')) g.combat.hold(m, 1.2);
      hurl(g, p, m, yawTo(p, m), k);
    }
    if (!has(p, 'bar_bash_rift') || (p.bashes = (p.bashes ?? 0) + 1) % 3) return;
    rift(g, p, { x, z }, yaw, 7, BASH.rift * k, { seen: new Set() });
  });
  const { act } = p;
  g.barFx?.maul(p, { delay: act.windup, valid: () => p.act === act });
}

// ---- Điên Cuồng: chém nhanh, càng chém càng nhanh.
const FRENZY = { hit: 0.68, radius: 3.3, arc: 2, most: 5, storm: 8, haste: 0.07, pace: 0.03, time: 4, wind: 0.8 };

function frenzy(g, p) {
  const { k } = numsOf(p, FRENETIC), old = p.buffs.bar_frenzy?.stack ?? 0, quick = 1 + 0.06 * old, left = (p.swings = (p.swings ?? 0) + 1) % 2;
  wind(g, p, 'fury', ['attack', 0.15 / quick, 0.17 / quick, left ? 'attack1' : 'attack2'], { radius: 1.4 }, () => {
    const stack = Math.min(up(p, 'bar_frenzy_storm') ? FRENZY.storm : FRENZY.most, old + 1);
    p.buff('bar_frenzy', FRENZY.time, { name: `Điên Cuồng ${stack}`, color: '#e2663a', haste: FRENZY.haste * stack, pace: FRENZY.pace * stack, stack });
    let any = false;
    for (let i = 0; i < 2; i++) later(g, p, i * 0.09, () => {
      const { x, z, yaw } = p, struck = hit(g, p, { type: 'cone', x, z, yaw, radius: FRENZY.radius, arc: FRENZY.arc }, FRENZY.hit * k, { knock: 0.15 });
      const at = ahead(p, yaw, 2);
      g.barFx?.chop(at.x, at.z, { side: i ? 1 : -1, size: 3.5 + 0.08 * stack }); // hai rìu lửa bắt chéo chữ X, càng say càng to
      if (!i) g.barFx?.scar(at.x, at.z, { form: 'cross', size: [3.1, 3.1], yaw: Math.PI / 4 + (Math.random() - 0.5) * 0.3 });
      sparks(g, at.x, 1, at.z, 16);
      dust(g, at.x, at.z, 0.8, 8, 7);
      g.audio.play(i ? 'slash2' : 'slash', p);
      for (const m of struck.slice(0, 3)) gore(g, m.x, m.z, 5);
      if (struck.length && !any && up(p, 'bar_frenzy_feast')) g.combat.heal(p, p.maxHp * 0.012);
      any ||= struck.length > 0;
    });
    if (stack < FRENZY.most || !has(p, 'bar_frenzy_wind')) return;
    fly(g, p, { x: p.x, z: p.z }, p.yaw, { length: 9, width: 2.4, pace: 26, mult: FRENZY.wind * k, view: false });
    g.barFx?.shout(p.x, p.z, { radius: 9, yaw: p.yaw, arc: 0.6, color: STEEL, duration: 0.4 });
  });
}

// ---- Nhảy Bổ
const LEAP = { hit: 2.8, radius: 3.8, range: 10.5, fire: 0.4, height: 3.4 };

// Dời người theo một đường bay tới `at`; bị lướt ngắt thì đứt. Trả về hàm chốt chỗ đáp.
function soar(g, p, at, seconds, height) {
  const { act, x, z } = p, crouch = 0.2;
  g.combat.during(seconds, (t) => {
    if (p.act !== act) { if (!act.fired) p.y = 0; return; }
    if (act.fired) return;
    const s = Math.max(0, (t - crouch) / (1 - crouch));
    p.x = x + (at.x - x) * s; p.z = z + (at.z - z) * s;
    p.y = 4 * height * s * (1 - s);
  });
  return () => { p.x = at.x; p.z = at.z; p.y = 0; };
}

function landing(g, p, aim, range) {
  const yaw = yawTo(p, aim);
  let d = reach(g, p.x, p.z, yaw, Math.min(range, dist(p, aim))), at = ahead(p, yaw, d);
  while (d > 0.5 && !canStand(g.dungeon, at.x, at.z, p.r)) at = ahead(p, yaw, d -= 0.3);
  return d > 0.5 ? at : { x: p.x, z: p.z };
}

function leap(g, p, aim) {
  const { k } = numsOf(p, JUMP), at = landing(g, p, aim, LEAP.range), seconds = 0.36 + dist(p, at) * 0.018;
  let down = null;
  wind(g, p, 'fury', ['cast', seconds, 0.3, 'leap'], { radius: 1.8 }, () => {
    down();
    crush(g, at.x, at.z, LEAP.radius, { weight: 0.75, rocks: '', flare: 0.45, scar: '' });
    g.barFx?.pit(at.x, at.z, { radius: LEAP.radius * 0.72 });
    g.particles.emit({ x: at.x, y: 0.3, z: at.z, count: 40, color: 0x7a6650, color2: 0x1c1610, radius: 1.6, spread: 0.3, dir: [0, 1, 0], speed: 7, gravity: 5, drag: 1.6, size: 0.8, life: 1.1, blend: 'normal' });
    const struck = hit(g, p, disc(at.x, at.z, LEAP.radius), LEAP.hit * k, { knock: 1, launch: 7, mark: 'burn' });
    if (up(p, 'bar_leap_stun')) for (const m of struck) if (m.alive) g.combat.hold(m, 1.2);
    if (up(p, 'bar_leap_again')) p.book.bar_leap.cd = Math.max(0, p.book.bar_leap.cd - Math.min(5, struck.length));
    aftershock(g, p, at);
    if (!has(p, 'bar_leap_crater')) return;
    g.effects.burn(at.x, at.z, { radius: 4, color: FORGE, duration: 4 });
    for (let i = 1; i <= 8; i++) later(g, p, i * 0.5, () => hit(g, p, disc(at.x, at.z, 4), LEAP.fire * k, { mark: 'burn' }));
  });
  down = soar(g, p, at, seconds, LEAP.height);
  p.mistUntil = Math.max(p.mistUntil, g.time + seconds); // trên không thì không đòn nào với tới
  dust(g, p.x, p.z, 0.6, 14, 2);
  g.audio.play('launch', p);
}

// ---- Lốc Rìu: xoay liên tục, vừa xoay vừa chạy theo con trỏ.
const WHIRL = { hit: 1.02, radius: 3.1, time: 2.4, beat: 0.2, turn: 0.36, pace: 7.6, more: 2, axe: 0.9 };

function whirl(g, p) {
  const { k } = numsOf(p, CYCLONE);
  wind(g, p, 'fury', ['spin', WHIRL.turn * 0.45, WHIRL.turn * 0.55, 'spin'], { radius: 2.6 }, () => {
    const form = (p.whirl = { until: g.time + WHIRL.time, more: up(p, 'bar_whirl_long') ? WHIRL.more : 0 });
    let mine = p.act, beat = 0, toss = 0.4, dug = null;
    const flow = g.combat.during(WHIRL.time + WHIRL.more, (_, dt) => {
      const round = p.act === null && mine.time >= mine.windup + mine.recover;
      if (g.time >= form.until || (p.act !== mine && !round)) {
        flow.on = false;
        return;
      }
      if (round) { // nối vòng mới đúng chỗ vòng cũ dừng nên động tác không khựng
        const { time, skill } = mine;
        p.perform('spin', WHIRL.turn * 0.45, WHIRL.turn * 0.55, null, 'spin');
        mine = Object.assign(p.act, { skill, energy: 0, toll: 0, fired: true, time: time - WHIRL.turn });
      }
      const d = dist(p, p.aim), step = Math.min(d, WHIRL.pace * (1 + p.sum('pace')) * dt);
      if (d > 0.4) moveCircle(g.dungeon, p, ((p.aim.x - p.x) / d) * step, ((p.aim.z - p.z) / d) * step);
      if (up(p, 'bar_whirl_pull')) for (const m of near(g, p, 6)) tug(m, p.x, p.z, 6 * dt, 1.8);
      if ((beat -= dt) <= 0) {
        beat += WHIRL.beat;
        if (!dug || dist(dug, p) > 2.6) g.barFx?.scar(p.x, p.z, { form: 'swirl', size: [WHIRL.radius, WHIRL.radius], yaw: (dug = { x: p.x, z: p.z }).x, dur: 8 }); // đi tới đâu đất bị xới tới đó
        const struck = hit(g, p, disc(p.x, p.z, WHIRL.radius), WHIRL.hit * k, { knock: 0.1 });
        g.audio.play('cleave', { x: p.x, z: p.z, volume: 0.55 });
        for (const m of struck.slice(0, 4)) { gore(g, m.x, m.z, 6); sparks(g, m.x, 1, m.z, 3); }
        if (struck.length) g.camera.shake(0.16);
      }
      if (!has(p, 'bar_whirl_axes') || (toss -= dt) > 0) return;
      toss += 0.4;
      const [m] = near(g, p, 12);
      if (m) fly(g, p, { x: p.x, z: p.z }, yawTo(p, m), { length: 11, mult: WHIRL.axe * k });
    });
    g.barFx?.whirl(p, { radius: WHIRL.radius, valid: () => flow.on });
    p.buff('bar_whirl', WHIRL.time, { name: 'Lốc Rìu', color: '#e2663a', guard: 0.25 });
    form.flow = flow;
  });
}

// ---- Cuồng Sát: một nhát vào một con, đổi máu lấy mạng.
const BERSERK = { hit: 5.1, range: 8, toll: 0.04, splash: 0.4, wide: 2.8, again: 0.6, blood: 0.12 };

function berserk(g, p, aim) {
  const [m] = near(g, aim, 5).filter((e) => dist(e, p) <= BERSERK.range + e.r);
  if (!m) return 'Không có con mồi nào gần con trỏ';
  const { k } = numsOf(p, SLAUGHTER);
  wind(g, p, 'fury', ['attack', 0.34, 0.3, 'attack3'], { radius: 2.4, color: 0xffb070, color2: 0x3a0a04 }, () => {
    const rage = 1 + (1 - p.hp / p.maxHp);
    p.hp = Math.max(1, p.hp - p.maxHp * BERSERK.toll);
    const chop = (mult) => {
      const { x, z } = m;
      if (!m.alive || dist(m, p) > 4.5 + m.r) return;
      one(g, p, m, mult);
      crush(g, x, z, 2, { weight: 0.7, color: 0xc8703a, rocks: 'fangs', yaw: p.yaw, flare: 0.5, scar: 'bite' });
      gore(g, x, z, 60);
      g.particles.emit({ x, y: 1, z, count: 46, color: 0x8a0808, color2: 0x1c0202, radius: 0.25, dir: [sin(p.yaw) * 0.6, 0.9, cos(p.yaw) * 0.6], spread: 0.35, speed: 10, gravity: 16, drag: 0.6, size: 0.26, life: 0.95, blend: 'normal' });
      for (let i = 1; i < 4; i++) { const s = ahead({ x, z }, p.yaw, i * 1.1); g.decals?.add(s.x, s.z, { kind: 'blood', radius: 1.5 - i * 0.25, color: GORE, life: 8, yaw: p.yaw + i }); }
      g.decals?.add(x, z, { kind: 'blood', radius: 2.4, color: GORE, life: 8, yaw: x });
      if (up(p, 'bar_berserk_sweep')) hit(g, p, disc(x, z, BERSERK.wide), mult * BERSERK.splash, { seen: new Set([m]), knock: 1, launch: 4 });
      if (m.alive) return;
      p.book.bar_berserk.cd = 0;
      if (up(p, 'bar_berserk_blood')) g.combat.heal(p, p.maxHp * BERSERK.blood);
      g.audio.play('roar', { x, z, volume: 0.5 });
      glint(g, p.x, 1.4, p.z, 0xffa050, 3);
    };
    chop(BERSERK.hit * k * rage);
    const twice = has(p, 'bar_berserk_twice');
    if (twice) g.barFx?.beast(m, { yaw: p.yaw, delay: 0.3 });
    if (twice) later(g, p, 0.3, () => { g.audio.play('slash3', p); chop(BERSERK.hit * BERSERK.again * k * rage); });
  });
  const { act } = p;
  g.barFx?.beast(m, { yaw: yawTo(p, m), delay: act.windup, valid: () => p.act === act });
  g.combat.during(0.34, (_, dt) => { // xộc tới sát con mồi trong lúc lấy đà
    const d = dist(p, m) - m.r - 1.7;
    if (p.act !== act || act.fired || !m.alive || d <= 0) return;
    const yaw = (p.yaw = yawTo(p, m)), s = Math.min(d, 26 * dt);
    moveCircle(g.dungeon, p, sin(yaw) * s, cos(yaw) * s);
  });
  g.audio.play('charge', p);
  return null;
}

// ---- Nộ Thần
const RAGE = { time: 10, blast: 2.5, wide: 7, might: 0.2, haste: 0.35, guard: 0.2, wave: 1.1, length: 8, quake: 2.6, more: 5 };

function rage(g, p) {
  const { k } = numsOf(p, WRATH);
  g.audio.play('charge', p);
  wind(g, p, 'fury', ['cast', 0.5, 0.45, 'rally'], { radius: 6 }, () => {
    const { x, z } = p, form = (p.wrath = { k, more: up(p, 'bar_rage_long') ? RAGE.more : 0 });
    p.buff('bar_rage', RAGE.time, { name: 'Nộ Thần', color: '#ff5a1c', might: RAGE.might + 0.04 * (p.tree.rank('bar_rage') - 1), haste: RAGE.haste, guard: RAGE.guard });
    p.rig.setTint(0xff4a10);
    crush(g, x, z, RAGE.wide, { weight: 1, rocks: 'rage' });
    g.particles.emit({ x, y: 0.3, z, count: 90, color: 0xffa040, color2: 0x7a1c02, radius: 2.6, spread: 0.35, dir: [0, 1, 0], speed: 11, gravity: 7, drag: 1.1, size: 0.17, life: 1.3 });
    smoke(g, x, z, 3, 0x2a1c16, 18);
    g.barFx?.wrath(p, { valid: () => p.alive && p.wrath === form });
    g.audio.play('roar', p);
    const struck = hit(g, p, disc(x, z, RAGE.wide), RAGE.blast * k, { knock: 2, launch: 7, mark: 'burn' });
    if (up(p, 'bar_rage_roar')) for (const m of struck) if (m.alive) g.combat.hold(m, 2);
  });
}

// Mọi việc theo dõi đòn đánh thường: Dư Chấn, sóng rìu của Nộ Thần; và dáng to lớn của Nộ Thần.
function watch(g, p, dt) {
  const on = Boolean(p.buffs.bar_rage && p.wrath), { armor, weapon } = p.rig.wanted ?? {};
  p.rig.setGlow((on ? 2.6 : 1) * (armor === 'ember' || weapon === 'ember' ? 0.36 : 1)); // bộ Vua Lò Nung nhiều mảng sáng, để nguyên thì cháy trắng cả mặt lẫn búa
  if (on) p.girth += dt * 2.7; // Player tự thu người về cỡ thường nên phải nong ra mỗi khung
  else if (p.wrath) {
    p.wrath = null;
    p.rig.setTint(null);
  }
  const { act } = p;
  if (!act?.fired || act.skill || act.state !== 'attack' || act === p.lastBlow) return;
  p.lastBlow = act;
  const heavy = act.clip === 'attack3', shock = heavy && p.tree.rank('bar_shock'), at = ahead(p, p.yaw, 2);
  if (shock) {
    crush(g, at.x, at.z, 3, { weight: 0.35 });
    hit(g, p, disc(at.x, at.z, 3), NUM.shock * shock, { launch: 3 });
  }
  if (!on) return;
  if (heavy && has(p, 'bar_rage_quake')) {
    crush(g, at.x, at.z, 4, { weight: 0.7, rocks: true });
    hit(g, p, disc(at.x, at.z, 4), RAGE.quake * p.wrath.k, { launch: 7, mark: 'burn' });
  }
  fly(g, p, { x: p.x, z: p.z }, p.yaw, { length: RAGE.length, width: 2.8, pace: 24, mult: RAGE.wave * p.wrath.k * (heavy ? 1.5 : 1), view: false });
  g.barFx?.shout(p.x, p.z, { radius: RAGE.length, yaw: p.yaw, arc: 0.8, color: 0xffa060, duration: 0.42 });
}

// ==== BINH KHÍ ====

// ---- Rìu Đôi Bay
const THROW = { hit: 0.85, length: 11.5, pace: 25, back: 0.6, fan: 0.7, stay: 5, gain: 9, honed: 0.6 };

// Một thứ bay thẳng, xuyên bầy; `done(at)` khi hết đường.
function fly(g, p, from, yaw, { length, width = 1.5, pace = THROW.pace, mult, view = true, arms = false, done = null, home = false }) {
  const span = home ? 1.5 : reach(g, from.x, from.z, yaw, length) / pace, at = { x: from.x, z: from.z, yaw }, seen = new Set();
  let held = false;
  const flow = g.combat.during(Math.max(span, 0.05), (_, dt) => {
    if (held) return;
    if (home) at.yaw = yawTo(at, p);
    at.x += sin(at.yaw) * pace * dt; at.z += cos(at.yaw) * pace * dt;
    hit(g, p, disc(at.x, at.z, width / 2 + 0.3), mult, { seen, arms, knock: 0.2 });
    if (home && dist(at, p) < 1) held = true;
  }, () => done?.(at));
  if (view) g.barFx?.axe(at, { valid: () => flow.on && !held });
}

function plant(g, p, at) {
  let taken = false;
  const flow = g.combat.during(THROW.stay, () => {
    if (taken || dist(at, p) > 1.7) return;
    taken = true;
    p.honed = true;
    refund(p, THROW.gain);
    glint(g, p.x, 1.2, p.z, STEEL, 1.6);
    g.audio.play('equip', p);
  });
  g.barFx?.stuck(at, { valid: () => flow.on && !taken });
}

function hatchets(g, p, aim) {
  const { k } = numsOf(p, DOUBLE), yaw = yawTo(p, aim), fan = up(p, 'bar_throw_fan'), honed = p.honed ? 1 + THROW.honed : 1;
  wind(g, p, 'arms', ['attack', 0.17, 0.2, 'throw'], { radius: 1.4, color: STEEL }, () => {
    p.honed = false;
    const mult = THROW.hit * k * honed * (fan ? THROW.fan : 1);
    for (const side of fan ? [-1.5, -0.5, 0.5, 1.5] : [-0.5, 0.5]) {
      const from = { x: p.x + cos(yaw) * side * 0.7, z: p.z - sin(yaw) * side * 0.7 };
      const turn = yaw + side * (fan ? 0.2 : 0.03), half = reach(g, from.x, from.z, turn, THROW.length) / 2, mid = ahead(from, turn, half);
      g.barFx?.scar(mid.x, mid.z, { form: 'furrow', size: [0.75, half], yaw: turn });
      fly(g, p, from, turn, { length: THROW.length, mult, arms: true, done: (at) => {
        sparks(g, at.x, 0.8, at.z, 14);
        dust(g, at.x, at.z, 0.4, 12, 4);
        g.barFx?.fling(at.x, at.z, { n: 6, radius: 1.4, high: 1.1, size: 0.45, yaw: at.yaw, arc: 2.4, dur: 1.5 });
        if (up(p, 'bar_throw_back')) fly(g, p, at, yaw + Math.PI, { mult: mult * THROW.back, arms: true, home: true });
        else if (has(p, 'bar_throw_stick')) plant(g, p, at);
      } });
    }
    g.audio.play('slash2', p);
    g.audio.play('dash', { x: p.x, z: p.z, volume: 0.6 });
  });
}

// ---- Dậm Đất
const STOMP = { hit: 1.3, radius: 5, stun: 1.6, pull: 9 };

function stomp(g, p) {
  const { k } = numsOf(p, TREAD), pull = has(p, 'bar_stomp_pull');
  const winding = wind(g, p, 'arms', ['cast', pull ? 0.34 : 0.24, 0.26, 'stomp'], { radius: pull ? STOMP.pull : 3.5, color: 0xb8763a }, () => {
    const { x, z } = p;
    crush(g, x, z, STOMP.radius, { weight: 0.7, color: 0xe08a3a, rocks: 'stomp', scar: 'sunk' });
    g.barFx?.gale(x, z, { radius: STOMP.radius });
    const struck = hit(g, p, disc(x, z, STOMP.radius), STOMP.hit * k, { arms: true, launch: 3 });
    for (const m of struck) {
      if (!m.alive) continue;
      g.combat.hold(m, STOMP.stun);
      if (up(p, 'bar_stomp_mud')) m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + STOMP.stun + 3);
    }
    if (up(p, 'bar_stomp_drum')) refund(p, Math.min(24, 4 * struck.length));
    aftershock(g, p, p);
  });
  if (!pull) return;
  const caught = near(g, p, STOMP.pull);
  g.combat.during(0.34, (_, dt) => { if (winding()) for (const m of caught) tug(m, p.x, p.z, 30 * dt, 1.9); });
}

// ---- Xích Móc: kéo quái về; móc trúng kẻ quá nặng thì chính mình bị kéo tới.
const HOOK = { hit: 1.5, length: 12, width: 1.9, most: 6, out: 0.12, back: 0.26, slam: 2 };

function hook(g, p, aim) {
  const { k } = numsOf(p, CHAIN), yaw = yawTo(p, aim);
  wind(g, p, 'arms', ['cast', 0.18, 0.42, 'throw'], { radius: 1.6, color: STEEL }, () => {
    const seen = new Set();
    let dragged = false;
    for (const turn of up(p, 'bar_hook_three') ? [0, -0.38, 0.38] : [0]) {
      const length = reach(g, p.x, p.z, yaw + turn, HOOK.length), area = { type: 'line', x: p.x, z: p.z, yaw: yaw + turn, width: HOOK.width, length };
      const caught = near(g, p, HOOK.length).filter((m) => !seen.has(m) && inShape(area, m.x, m.z, m.r)).slice(0, HOOK.most);
      const end = caught.length ? Math.min(length, dist(p, caught.at(-1))) : length, tip = { x: p.x, z: p.z }, { x, z } = p;
      for (const m of caught) seen.add(m);
      const flow = g.combat.during(HOOK.out + HOOK.back, (t, dt) => {
        const now = t * (HOOK.out + HOOK.back);
        if (now < HOOK.out) return void Object.assign(tip, ahead({ x, z }, yaw + turn, end * (now / HOOK.out)));
        if (!caught.bitten) {
          caught.bitten = true;
          for (const m of caught) {
            sparks(g, m.x, 1, m.z, 14);
            gore(g, m.x, m.z, 16);
            if (one(g, p, m, HOOK.hit * k, true) && m.alive) {
              g.combat.hold(m, 0.7);
              if (up(p, 'bar_hook_bleed')) g.combat.expose(m, 'bar_hook', 0.2, 4);
            }
          }
          if (caught.length) { g.audio.play('boneCage', tip); g.camera.shake(0.3); }
        }
        const heavy = caught.find((m) => m.heavy && m.alive);
        if (heavy && !dragged && p.act?.skill?.id === 'bar_hook') {
          const d = dist(p, heavy) - heavy.r - 1.6, s = Math.min(Math.max(0, d), 34 * dt), a = yawTo(p, heavy);
          if (d > 0.1) moveCircle(g.dungeon, p, sin(a) * s, cos(a) * s);
          Object.assign(tip, { x: heavy.x, z: heavy.z });
        } else Object.assign(tip, ahead(p, yaw + turn, Math.max(1.2, end * (1 - (now - HOOK.out) / HOOK.back))));
        for (const m of caught) tug(m, p.x, p.z, (HOOK.length / HOOK.back) * 1.2 * dt, 1.7 + m.r);
      }, () => {
        dragged = true;
        if (turn || !seen.size || !has(p, 'bar_hook_slam')) return;
        const at = ahead(p, yaw, 1.8);
        crush(g, at.x, at.z, 3, { weight: 0.6 });
        hit(g, p, disc(at.x, at.z, 3), HOOK.slam * k, { arms: true, launch: 6 });
        aftershock(g, p, at);
      });
      const mid = ahead(p, yaw + turn, end / 2 + 0.4);
      g.barFx?.scar(mid.x, mid.z, { form: 'furrow', size: [1.25, end / 2], yaw: yaw + turn });
      g.barFx?.chain(p, tip, { valid: () => flow.on });
    }
    g.audio.play('dash', p);
  });
}

// ---- Địa Liệt
const RIFT = { hit: 2.8, length: 12, width: 2.6, time: 0.4, side: 0.5, lava: 0.3, shut: 1.6 };

// Khe nứt chạy từ `from`; đá đội lên theo đầu khe. `seen` chung thì mỗi quái chỉ trúng một lần.
function rift(g, p, from, yaw, span, mult, { seen, width = RIFT.width, arms = false }) {
  const length = reach(g, from.x, from.z, yaw, span), line = { type: 'line', x: from.x, z: from.z, yaw, width, length };
  g.barFx?.ridge(from.x, from.z, yaw, { length, width, duration: RIFT.time });
  g.audio.play('explosion', { ...ahead(from, yaw, length / 2), volume: 0.6 });
  let step = 0;
  g.combat.during(RIFT.time, (t) => {
    hit(g, p, { ...line, length: length * t }, mult, { seen, arms, launch: 8, mark: 'burn' });
    for (; step < t * 5; step++) {
      const at = ahead(from, yaw, length * Math.min(1, (step + 0.5) / 5));
      g.decals?.add(at.x, at.z, { kind: 'crack', radius: width * 0.85, color: FORGE, life: 12, yaw: yaw + step });
      g.debris?.burst(at.x, 0.3, at.z, { kind: 'stone', count: 4, speed: 4, up: 7, color: EARTH });
      dust(g, at.x, at.z, width * 0.4, 9, 5);
      g.camera.shake(0.36);
    }
  });
  return line;
}

function fissure(g, p, aim) {
  const { k } = numsOf(p, SPLIT), yaw = yawTo(p, aim);
  wind(g, p, 'arms', ['attack', 0.32, 0.34, 'attack3'], { radius: 3 }, () => {
    const from = ahead(p, yaw, 0.8), seen = new Set(), mid = ahead(p, yaw, 5);
    const foot = ahead(p, yaw, 1.8);
    crush(g, foot.x, foot.z, 2.2, { weight: 0.7, scar: '' });
    g.decals?.add(foot.x, foot.z, { kind: 'crack', radius: 2.3, color: FORGE, life: 12, yaw: yaw + 1 }); // cùng nét nứt với cả dải
    const lines = [rift(g, p, from, yaw, RIFT.length, RIFT.hit * k, { seen, arms: true })];
    if (up(p, 'bar_fissure_fork')) for (const s of [-0.5, 0.5]) lines.push(rift(g, p, from, yaw + s, RIFT.length * 0.8, RIFT.hit * RIFT.side * k, { seen, arms: true }));
    aftershock(g, p, mid);
    if (up(p, 'bar_fissure_lava')) for (let i = 1; i <= 6; i++) later(g, p, RIFT.time + i * 0.5, () => {
      const [l] = lines;
      hit(g, p, l, RIFT.lava * k, { arms: true, mark: 'burn' });
      for (let n = 0; n < 5; n++) { const at = ahead(l, yaw, (l.length * (n + 0.5)) / 5); g.particles.emit({ x: at.x, y: 0.1, z: at.z, count: 7, color: FORGE, color2: 0x4a0c02, radius: 1, spread: 0.8, speed: 0.6, up: 2.6, gravity: -0.8, drag: 0.9, size: 0.4, life: 0.7 }); }
    });
    if (!has(p, 'bar_fissure_shut')) return;
    later(g, p, 0.9, () => {
      const [l] = lines, c = cos(yaw), s = sin(yaw), wide = { ...l, width: 6 };
      for (const m of g.enemies()) {
        if (!m.alive || !inShape(wide, m.x, m.z, m.r)) continue;
        const off = (m.x - l.x) * c - (m.z - l.z) * s; // lệch sang bên so với khe
        if (!m.heavy) m.shove?.(-off * c, off * s);
        one(g, p, m, RIFT.shut * k, true, { launch: 3 });
      }
      for (let n = 0; n < 4; n++) { const at = ahead(l, yaw, (l.length * (n + 0.5)) / 4); dust(g, at.x, at.z, 0.8, 12, 3); }
      g.audio.play('slam', mid);
      g.camera.shake(0.6);
    });
  });
}

// ---- Động Đất
const QUAKE = { hit: 0.62, radius: 6.5, time: 5, beat: 0.5, range: 11, rock: 2.2 };

function quake(g, p, aim) {
  const { k } = numsOf(p, TREMOR), spot = clampAim(g, p, aim, QUAKE.range), follow = up(p, 'bar_quake_follow');
  wind(g, p, 'arms', ['cast', 0.34, 0.34, 'stomp'], { radius: 4 }, () => {
    const at = follow ? p : spot, seconds = QUAKE.time + (up(p, 'bar_quake_long') ? 2 : 0), zone = (p.quake = { at, radius: QUAKE.radius, k, next: g.time + 0.3 });
    let beat = 0, rock = 0.5, step = 0;
    crush(g, at.x, at.z, QUAKE.radius, { weight: 0.9, color: 0xffb84a, rocks: 'quake' });
    zone.flow = g.combat.during(seconds, (_, dt) => {
      if ((rock -= dt) <= 0) {
        rock += 1;
        const list = has(p, 'bar_quake_rocks') ? near(g, at, QUAKE.radius) : [], m = list[Math.floor(g.rng.next() * list.length)];
        if (m) {
          g.barFx?.crater(m.x, m.z, { radius: 2.4, hot: true });
          hit(g, p, disc(m.x, m.z, 2.5), QUAKE.rock * k, { arms: true, launch: 8, mark: 'burn' });
        }
      }
      if ((beat -= dt) > 0) return;
      beat += QUAKE.beat;
      hit(g, p, disc(at.x, at.z, QUAKE.radius), QUAKE.hit * k, { arms: true, slow: 0.9, mark: 'burn' });
      const a = g.rng.next() * 6.28, r = QUAKE.radius * (0.2 + 0.7 * g.rng.next()), x = at.x + sin(a) * r, z = at.z + cos(a) * r;
      if (beat > 0 && step++ % 3 === 0) g.barFx?.scar(x, z, { form: 'burst', size: [2.2, 2.2], color: 0xffc860, yaw: a, dur: 12 }); // dư âm nằm lại sau khi đất hết rung
      g.debris?.burst(x, 0.2, z, { kind: 'stone', count: 6, speed: 3, up: 6, color: EARTH });
      dust(g, x, z, 1.2, 10, 4);
      g.audio.play('slam', { x, z, volume: 0.4 });
      g.camera.shake(0.32);
    });
    g.barFx?.quake(at, { radius: QUAKE.radius, valid: () => zone.flow.on });
  });
}

// ---- Đại Phủ Giáng Trần
const TITAN = { hit: 9, radius: 6, range: 13, delay: 0.75, stay: 5, might: 0.2, split: 3.5, again: 0.6 };

function titan(g, p, aim) {
  const { k } = numsOf(p, HEAVEN), spot = clampAim(g, p, aim, TITAN.range), yaw = yawTo(p, aim);
  let first = null;
  const drop = (at, lead, valid) => g.barFx?.titan(at.x, at.z, { yaw, delay: lead + TITAN.delay, stay: TITAN.stay, radius: TITAN.radius, valid });
  const fall = (at, share, last) => {
    let down = false;
    const flow = g.combat.during(TITAN.delay + TITAN.stay, (t) => {
      if (!down) {
        if (t * (TITAN.delay + TITAN.stay) < TITAN.delay) return;
        down = true;
        crush(g, at.x, at.z, TITAN.radius, { weight: 1, rocks: 'titan' });
        g.barFx?.gale(at.x, at.z, { radius: TITAN.radius * 1.4 });
        for (let i = 0; i < 8; i++) { const s = ahead(at, i * 0.785, TITAN.radius * 0.8); dust(g, s.x, s.z, 1.1, 12, 7); }
        g.audio.play('explosion', at);
        const struck = hit(g, p, disc(at.x, at.z, TITAN.radius), TITAN.hit * share * k, { arms: true, knock: 1.6, launch: 9, mark: 'burn' });
        if (up(p, 'bar_titan_bind')) for (const m of struck) if (m.alive) g.combat.hold(m, 2.5);
        if (up(p, 'bar_titan_split')) rift(g, p, at, yaw, 10, TITAN.split * share * k, { seen: new Set(), arms: true });
        aftershock(g, p, at);
        later(g, p, 0.4, () => smoke(g, at.x, at.z, 3, 0x3a312c, 16));
      }
      // Đứng gần lưỡi phủ thì đánh đau hơn; chỉ đổi khi bước qua mép vì mỗi lần đổi là tính lại chỉ số.
      const close = dist(p, at) < TITAN.radius;
      if (close !== Boolean(p.buffs.bar_titan)) close ? p.buff('bar_titan', TITAN.stay, { name: 'Bóng Đại Phủ', color: '#c9b48a', might: TITAN.might }) : p.unbuff('bar_titan');
    }, () => {
      p.unbuff('bar_titan');
      const next = !last && has(p, 'bar_titan_again') && thickest(g, p, 12, TITAN.radius);
      if (next) fall({ x: next.x, z: next.z }, TITAN.again, true);
    });
    if (last) drop(at, 0, () => flow.on);
    g.audio.play('meteorFall', at);
    return flow;
  };
  wind(g, p, 'arms', ['cast', 0.42, 0.5, 'rally'], { radius: 4 }, () => {
    first = fall(spot, 1, false);
  });
  const { act } = p; // phủ hiện trên đầu bầy quái ngay lúc bắt đầu gọi, bị ngắt giữa chừng thì tan
  drop(spot, act.windup, () => (first ? first.on : p.act === act));
  let shake = 0;
  g.combat.during(act.windup + TITAN.delay, (t, dt) => {
    if ((shake -= dt) > 0 || (!first && p.act !== act)) return;
    shake = 0.12;
    g.camera.shake(0.06 + 0.16 * t);
  });
  g.audio.play('charge', p);
}

// ==== TIẾNG THÉT ====

// ---- Tiếng Hú: quái quay lưng bỏ chạy.
const HOWL = { hit: 3.6, radius: 6.5, fear: 2.2, flee: 3.4, weak: 0.25, weakFor: 5 };

function howl(g, p) {
  const { k } = numsOf(p, TERROR);
  wind(g, p, 'cry', ['cast', 0.24, 0.3, 'roar'], { radius: 3, color: HORN }, () => {
    const radius = HOWL.radius + far(p), seconds = HOWL.fear * loud(p), afraid = new Set(), { x, z } = p;
    const scare = (m) => {
      afraid.add(m);
      g.combat.hold(m, seconds);
      g.combat.weaken(m, HOWL.weak, HOWL.weakFor);
      if (up(p, 'bar_howl_break')) g.combat.expose(m, 'bar_howl', 0.2, 5);
      g.particles.emit({ x: m.x, y: 2, z: m.z, count: 5, color: 0xd8c08a, color2: 0x2a1c08, radius: 0.3, spread: 0.7, speed: 1.6, up: 1.4, gravity: -0.4, size: 0.2, life: 0.8, blend: 'normal' });
    };
    g.barFx?.shout(x, z, { kind: 'howl', radius: radius * 1.15, color: 0xd8c8a0, duration: 0.7 });
    g.barFx?.wolf(p);
    g.barFx?.gale(x, z, { radius });
    g.barFx?.scar(x, z, { form: 'rake', size: [radius, radius], color: HORN, dur: 8 });
    dust(g, x, z, 2.2, 26, 3);
    g.audio.play('roar', p);
    g.camera.shake(0.4);
    g.postfx.pulse(0.2);
    for (const m of hit(g, p, disc(x, z, radius), HOWL.hit * k)) if (m.alive) scare(m);
    if (up(p, 'bar_howl_feed')) refund(p, Math.min(24, 4 * afraid.size));
    const spread = has(p, 'bar_howl_spread');
    g.combat.during(seconds, (_, dt) => {
      for (const m of afraid) {
        if (!m.alive || m.heavy) continue;
        const a = yawTo({ x, z }, m);
        m.yaw = a;
        moveCircle(g.dungeon, m, sin(a) * HOWL.flee * dt, cos(a) * HOWL.flee * dt);
        if (spread) for (const e of g.enemies()) if (e.alive && !afraid.has(e) && dist(e, m) < 2) scare(e);
      }
    });
  });
}

// ---- Hiệu Lệnh Xuất Trận
const ORDERS = { time: 16, more: 15 };

function orders(g, p) {
  const { life, armor, might } = numsOf(p, COMMAND);
  wind(g, p, 'cry', ['cast', 0.28, 0.32, 'rally'], { radius: 3, color: HORN }, () => {
    const was = p.maxHp;
    p.buff('bar_orders', ORDERS.time * loud(p), { name: 'Hiệu Lệnh', color: '#d9b23c', lifeShare: life, armor, might, haste: up(p, 'bar_orders_haste') ? 0.15 : 0, more: has(p, 'bar_orders_feed') ? ORDERS.more : 0 });
    g.combat.heal(p, Math.max(0, p.maxHp - was) + p.maxHp * 0.06);
    if (up(p, 'bar_orders_wall')) ward(g, p, p.maxHp * 0.15, Math.max(p.maxHp * 0.15, p.shield || 0), 8);
    const pole = ahead(p, p.yaw + 2.5, 1.5);
    g.barFx?.flag(pole.x, pole.z, Math.PI / 4); // luôn quay mặt cờ về máy quay
    dust(g, pole.x, pole.z, 0.3, 14, 3);
    g.debris?.burst(pole.x, 0.2, pole.z, { kind: 'stone', count: 6, speed: 3, up: 5, color: EARTH });
    g.barFx?.scar(p.x, p.z, { form: 'ranks', size: [6.2, 6.2], color: HORN, dur: 10 });
    g.barFx?.crater(p.x, p.z, { radius: 6.2, form: 'ranks' });
    const { x, z } = p;
    for (let row = 0; row < 3; row++) later(g, p, row * 0.13, () => { // bụi bật theo từng hàng như quân dậm chân
      for (let i = 0; i < 8; i++) { const s = ahead({ x, z }, (i + row / 3) * 0.785, 6.2 * (0.36 + row * 0.24)); dust(g, s.x, s.z, 0.35, 6, 4 + row); }
      g.camera.shake(0.18);
    });
    g.particles.emit({ x: p.x, y: 0.2, z: p.z, count: 46, color: HORN, color2: 0x5a2c04, radius: 1.3, spread: 0.2, dir: [0, 1, 0], speed: 6, drag: 1.4, size: 0.13, life: 1.1 });
    g.lighting.flash(p.x, 2, p.z, HORN, 24, 0.6);
    g.audio.play('roar', { x: p.x, z: p.z, volume: 0.8 });
    g.audio.play('upgrade', p);
    g.camera.shake(0.25);
  });
}

// ---- Lục Xác: vơ vét, rồi ném cái sọ vào mặt con gần nhất.
const FIND = { hit: 1.6, near: 5, range: 12, item: 0.05, flask: 0.12, flasks: 5, trophy: 5 };

function find(g, p, aim) {
  const at = clampAim(g, p, aim, FIND.range);
  if (!g.corpses.near(at.x, at.z, FIND.near)) return 'Không có xác nào gần con trỏ';
  const { k, gain } = numsOf(p, PILLAGE);
  wind(g, p, 'cry', ['cast', 0.2, 0.26, 'loot'], { radius: 2, color: 0xc9a23a }, () => {
    const depth = g.zones?.depth ?? 1;
    g.corpses.take(at.x, at.z, FIND.near, up(p, 'bar_find_more') ? 5 : 3).forEach((c, i) => later(g, p, i * 0.08, () => {
      refund(p, gain);
      gore(g, c.x, c.z, 26);
      glint(g, c.x, 0.8, c.z, 0xffc84a, 2.2);
      dust(g, c.x, c.z, 0.5, 10, 5);
      g.particles.emit({ x: c.x, y: 0.4, z: c.z, count: 26, color: 0xffd060, color2: 0x8a5a10, radius: 0.35, spread: 0.45, dir: [0, 1, 0], speed: 6.5, gravity: 13, drag: 0.5, size: 0.15, life: 1.1 });
      g.decals?.add(c.x, c.z, { kind: 'blood', radius: 1.9, color: GORE, life: 9, yaw: i });
      g.barFx?.crater(c.x, c.z, { radius: 1, form: 'ribs', yaw: Math.PI / 4 + 0.5 + i });
      g.debris?.burst(c.x, 0.4, c.z, { kind: 'bone', count: 11, speed: 4, up: 7, color: 0xcdb79a });
      g.audio.play('bone', { x: c.x, z: c.z, volume: 0.5 });
      g.drops?.spawn?.(c.x, c.z, Math.round(g.rng.range(3, 9) * depth), null);
      if (g.rng.chance(FIND.item)) g.drops?.spawn?.(c.x, c.z, 0, g.drops.loot(itemPower(depth), 0));
      if (up(p, 'bar_find_potion') && p.potions < FIND.flasks && g.rng.chance(FIND.flask)) {
        p.potions++;
        g.ui.toast('Tìm thấy một bình máu', '#ff8a6a');
      }
      if (has(p, 'bar_find_trophy')) {
        const stack = Math.min(FIND.trophy, (p.buffs.bar_trophy?.stack ?? 0) + 1);
        p.buff('bar_trophy', 10, { name: `Dây Sọ ${stack}`, color: '#d9b23c', might: 0.04 * stack, stack });
      }
      const [m] = near(g, c, FIND.range);
      if (!m) return;
      const flight = 0.2 + dist(c, m) * 0.02;
      g.barFx?.toss({ x: c.x, z: c.z }, m, { duration: flight, kind: 'skull' });
      later(g, p, flight, () => {
        if (!m.alive) return;
        g.debris?.burst(m.x, 1.4, m.z, { kind: 'bone', count: 8, speed: 6, up: 5, color: 0xcdb79a });
        sparks(g, m.x, 1.4, m.z, 14, 0xf0e0b8);
        glint(g, m.x, 1.4, m.z, 0xf0e0b8, 1.8);
        one(g, p, m, FIND.hit * k, false, { knock: 0.8, launch: 4 });
      });
    }));
  });
  return null;
}

// ---- Da Đồng: khiêu khích, nuốt đòn, rồi trả lại một lần.
const BRACE = { base: 1.6, per: 0.35, most: 10, time: 4, radius: 5.5, taunt: 9, guard: 0.45, thorn: 1.2, echo: 0.7 };

function brace(g, p) {
  const { k } = numsOf(p, BRONZE);
  wind(g, p, 'cry', ['cast', 0.16, 0.24, 'roar'], { radius: 2.6, color: 0xd8923a }, () => {
    const form = (p.braced = { n: 0, k }), seconds = BRACE.time * loud(p);
    p.buff('bar_brace', seconds, { name: 'Da Đồng', color: '#d8923a', guard: BRACE.guard });
    for (const m of near(g, p, BRACE.taunt + far(p))) if (!m.boss) m.target = p;
    g.barFx?.shout(p.x, p.z, { kind: 'pull', radius: BRACE.taunt, color: 0xd8923a, duration: 0.6 });
    g.barFx?.gale(p.x, p.z, { radius: BRACE.taunt, pull: true });
    g.barFx?.scar(p.x, p.z, { form: 'swirl', size: [4.4, 4.4], color: 0xd8923a });
    g.audio.play('roar', { x: p.x, z: p.z, volume: 0.7 });
    g.audio.play('shield', p);
    const boom = (radius, mult) => {
      crush(g, p.x, p.z, radius, { weight: 0.4 + 0.05 * form.n, color: 0xe89a3a, rocks: form.n >= 5 });
      hit(g, p, disc(p.x, p.z, radius), mult, { knock: 1.4, launch: 6 });
    };
    const flow = g.combat.during(seconds, () => {}, () => {
      if (p.braced !== form) return;
      p.braced = null;
      const mult = (BRACE.base + BRACE.per * form.n) * k;
      boom(BRACE.radius, mult);
      if (up(p, 'bar_brace_heal')) g.combat.heal(p, p.maxHp * Math.min(0.24, 0.03 * form.n));
      if (has(p, 'bar_brace_twice')) later(g, p, 0.5, () => boom(8, mult * BRACE.echo));
    });
    g.barFx?.shell(p, { valid: () => flow.on && p.braced === form });
  });
}

function absorb(g, p, m) {
  if (!p.buffs.bar_brace || !p.braced) return;
  p.braced.n = Math.min(BRACE.most, p.braced.n + 1);
  sparks(g, p.x, 1.2, p.z, 8, 0xffd08a);
  // Đợi hết lượt tính đòn của quái rồi mới trả, kẻo nó chết ngay giữa cú đánh.
  if (up(p, 'bar_brace_thorn')) g.combat.after(0, () => { if (m.alive && p.alive) one(g, p, m, BRACE.thorn * numsOf(p, BRONZE).k); });
}

// ---- Thét Chiến
const WARCRY = { hit: 3.6, radius: 9, time: 0.4, stun: 1, beam: 1.6, length: 14, echo: 0.5, cool: 0.4, coolMost: 3 };

function warcry(g, p, aim) {
  const { k } = numsOf(p, THUNDER), yaw = yawTo(p, aim), beam = has(p, 'bar_warcry_beam');
  const blast = (share) => {
    const { x, z } = p, seen = new Set(), radius = (beam ? WARCRY.length : WARCRY.radius) + far(p);
    let cooled = 0;
    g.barFx?.shout(x, z, { radius, yaw, arc: beam ? 0.75 : 6.3, color: 0xffd48a, duration: WARCRY.time + 0.25, strong: true });
    g.barFx?.gale(x, z, beam ? { radius, yaw, arc: 0.6 } : { radius });
    g.debris?.burst(x, 0.3, z, { kind: 'stone', count: 16, speed: radius * 1.1, up: 4, color: EARTH });
    g.audio.play('roar', p);
    g.audio.play('explosion', { x, z, volume: 0.5 * share });
    g.lighting.flash(x, 2.5, z, HORN, 50 * share, 0.6);
    g.postfx.pulse(0.45 * share);
    g.combat.hitStop(0.06 * share);
    g.camera.shake(0.8 * share);
    if (!beam) g.barFx?.scar(x, z, { form: 'blown', size: [radius, radius], color: HORN, dur: 12 });
    g.combat.during(WARCRY.time, (t) => {
      const area = beam ? { type: 'cone', x, z, yaw, radius: radius * t, arc: 0.55 } : disc(x, z, radius * t);
      for (const m of hit(g, p, area, WARCRY.hit * k * share * (beam ? WARCRY.beam : 1), { seen, knock: 2.4 })) {
        if (m.alive) g.combat.hold(m, WARCRY.stun);
        dust(g, m.x, m.z, 0.4, 5, 2);
        if (up(p, 'bar_warcry_drive')) cooled = Math.min(WARCRY.coolMost, cooled + WARCRY.cool);
      }
    }, () => { if (cooled) for (const id in p.book) if (id !== 'bar_warcry') p.book[id].cd = Math.max(0, p.book[id].cd - cooled); });
  };
  wind(g, p, 'cry', ['cast', 0.4, 0.45, 'roar'], { radius: 4.5, color: HORN }, () => {
    blast(1);
    if (up(p, 'bar_warcry_echo')) later(g, p, 0.7, () => blast(WARCRY.echo));
  });
  g.audio.play('charge', p);
}

// ---- Tổ Tiên Thức Tỉnh: người nhảy, người xoay, người ném.
const KIN = { time: 12, more: 4, leap: 1.9, leapWide: 2.8, spin: 0.4, spinWide: 2.5, axe: 1.1, range: 13, pace: 8.5, fall: 6, fallWide: 5, blast: 2 };

function kinsman(g, p, e, dt, k, i) {
  const foes = near(g, p, KIN.range), post = ahead(p, p.yaw + Math.PI + (i - 1) * 0.9, 2.4);
  const walk = (to, gap) => {
    const d = dist(e, to);
    if (d <= gap) { e.state = 'idle'; return true; }
    e.yaw = yawTo(e, to);
    const s = Math.min(d - gap, KIN.pace * dt);
    moveCircle(g.dungeon, e, sin(e.yaw) * s, cos(e.yaw) * s);
    e.state = 'walk';
    return false;
  };
  if (dist(e, p) > 18) Object.assign(e, { x: post.x, z: post.z, hop: null }); // tụt lại xa thì hiện ngay sau lưng
  e.cool -= dt;
  if (e.hop) return bound(g, e, dt);
  if (e.busy > 0) { e.busy -= dt; e.t = Math.min(1, 1 - e.busy / 0.5); return; }
  e.clip = null;
  if (!foes.length) return void walk(post, 0.6);
  if (i === 0) {
    const m = thickest(g, p, KIN.range, KIN.leapWide);
    if (e.cool > 0 || !m) return void walk(foes[0], 2);
    e.cool = 1.5;
    return jump(e, m, () => {
      crush(g, e.x, e.z, KIN.leapWide, { weight: 0.4, color: ELDER });
      hit(g, p, disc(e.x, e.z, KIN.leapWide), KIN.leap * k, { launch: 5, mark: 'frost' });
    });
  }
  if (i === 1) {
    if (!walk(foes[0], 1.6 + foes[0].r) && dist(e, foes[0]) > KIN.spinWide + 1) return;
    Object.assign(e, { state: 'spin', clip: 'spin', t: (e.t + dt / 0.4) % 1 });
    if (e.cool > 0) return;
    e.cool = 0.3;
    g.effects.slash(e.x, e.z, e.t * 6.28, { radius: KIN.spinWide, arc: 5.6, color: ELDER, duration: 0.3 });
    hit(g, p, disc(e.x, e.z, KIN.spinWide), KIN.spin * k, { knock: 0.1, mark: 'frost' });
    return;
  }
  const m = foes.at(-1);
  if (e.cool > 0) return void walk(post, 0.6);
  Object.assign(e, { cool: 0.95, busy: 0.5, state: 'attack', clip: 'throw', t: 0, yaw: yawTo(e, m) });
  later(g, p, 0.22, () => {
    const flight = 0.12 + dist(e, m) * 0.035;
    g.barFx?.toss({ x: e.x, z: e.z }, m, { duration: flight, kind: 'axe', color: ELDER });
    later(g, p, flight, () => { if (m.alive) { sparks(g, m.x, 1, m.z, 10, ELDER); one(g, p, m, KIN.axe * k, false, { knock: 0.4, mark: 'frost' }); } });
  });
}

const jump = (e, to, land) => Object.assign(e, { hop: { x: e.x, z: e.z, tx: to.x, tz: to.z, t: 0, land }, yaw: yawTo(e, to), state: 'attack', clip: 'leap' });
function bound(g, e, dt) {
  const h = e.hop;
  h.t = Math.min(1, h.t + dt / 0.5);
  const s = Math.max(0, (h.t - 0.15) / 0.85);
  e.x = h.x + (h.tx - h.x) * s; e.z = h.z + (h.tz - h.z) * s;
  e.y = 4 * 3 * s * (1 - s);
  e.t = h.t * 0.45;
  if (h.t < 1) return;
  Object.assign(e, { hop: null, y: 0, busy: 0.3 });
  h.land();
}

function ancients(g, p) {
  const { k } = numsOf(p, KINDRED);
  g.audio.play('charge', p);
  wind(g, p, 'cry', ['cast', 0.5, 0.45, 'rally'], { radius: 5, color: ELDER, color2: 0x04182a }, () => {
    const seconds = (KIN.time + (up(p, 'bar_ancients_long') ? KIN.more : 0)) * loud(p);
    const kin = [0, 1, 2].map((i) => ({ ...ahead(p, p.yaw + (i - 1) * 2.1, 2.6), y: 0, yaw: p.yaw, state: 'spawn', clip: null, t: 0, cool: 0.5 + i * 0.2, busy: 0.5, hop: null, i }));
    p.buff('bar_ancients', seconds, { name: 'Tổ Tiên', color: '#5ab4ff', guard: up(p, 'bar_ancients_bless') ? 0.2 : 0 });
    g.barFx?.shout(p.x, p.z, { kind: 'soul', radius: 8, color: ELDER, duration: 1.5 });
    g.lighting.flash(p.x, 3, p.z, ELDER, 60, 1);
    g.postfx.pulse(0.4);
    g.combat.hitStop(0.08);
    g.audio.play('roar', p);
    let gone = false;
    for (const e of kin) {
      crush(g, e.x, e.z, 2.6, { weight: 0.5, color: ELDER });
      hit(g, p, disc(e.x, e.z, 3), KIN.blast * k, { launch: 6, mark: 'frost' });
    }
    const flow = g.combat.during(seconds, (_, dt) => { for (const e of kin) kinsman(g, p, e, dt, k, e.i); }, () => {
      const m = has(p, 'bar_ancients_fall') && thickest(g, p, 14, KIN.fallWide);
      if (!m) { gone = true; return; }
      const at = { x: m.x, z: m.z };
      for (const e of kin) jump(e, ahead(at, e.i * 2.1, 1.2), () => {});
      g.combat.during(0.5, (_, dt) => { for (const e of kin) if (e.hop) bound(g, e, dt); }, () => {
        gone = true;
        crush(g, at.x, at.z, KIN.fallWide, { weight: 1, color: ELDER, rocks: true });
        hit(g, p, disc(at.x, at.z, KIN.fallWide), KIN.fall * k, { knock: 1.5, launch: 9, mark: 'frost' });
      });
    });
    const { dungeon } = g;
    for (const e of kin) g.barFx?.elder(e, { valid: () => !gone && p.alive && g.dungeon === dungeon && (flow.on || Boolean(e.hop)) });
  });
}

// ---- Hạ quái và đánh trúng
function slay(g, p) {
  const { tree, buffs } = p, hunt = tree.rank('bar_hunt');
  if (hunt && buffs.bar_hunt) buffs.bar_hunt.until = g.time + 3; // làm mới tại chỗ: hạ cả bầy một lúc không phải tính lại chỉ số chục lần
  else if (hunt) p.buff('bar_hunt', 3, { name: 'Chân Sói', color: '#e2663a', pace: NUM.hunt * hunt, haste: NUM.hunt * hunt });
  if (tree.has('bar_spoils')) refund(p, NUM.spoils * tree.rank('bar_spoils'));
  if (p.whirl?.flow?.on && p.whirl.more > 0) {
    p.whirl.more -= 0.25;
    p.whirl.until += 0.25;
  }
  if (buffs.bar_rage && p.wrath?.more > 0) {
    p.wrath.more -= 0.5;
    buffs.bar_rage.until += 0.5;
  }
  if (buffs.bar_orders?.more > 0) {
    buffs.bar_orders.more--;
    buffs.bar_orders.until++;
  }
}

function sip(g, p) {
  const rank = p.tree.rank('bar_thirst');
  if (!rank || g.time < (p.sipAt ?? 0)) return;
  p.sipAt = g.time + 0.25;
  g.combat.heal(p, p.maxHp * NUM.thirst * rank);
}

const k = (r) => ({ k: growth(r) });
const SMASH = { id: 'bar_bash', name: 'Bổ Rìu', cost: 13, cooldown: 0.6, nums: k, cast: bash, onSlay: slay, onStrike: sip, tick: watch,
  desc: ({ k }) => `Móc rìu từ dưới đất lên, gây ${pct(BASH.hit * k)} sát thương. Con gần nhất văng đi, va vào con nào con đó chịu ${pct(BASH.bump * k)}.` };
const FRENETIC = { id: 'bar_frenzy', name: 'Điên Cuồng', cost: 8, cooldown: 0.25, nums: k, cast: frenzy,
  desc: ({ k }) => `Chém liền hai nhát, mỗi nhát ${pct(FRENZY.hit * k)} sát thương. Mỗi lần tung cho một tầng: đánh nhanh hơn 7%, chạy nhanh hơn 3%, tối đa ${FRENZY.most} tầng, mất sau ${FRENZY.time} giây ngừng tay.` };
const JUMP = { id: 'bar_leap', name: 'Nhảy Bổ', cost: 20, cooldown: 9, nums: k, cast: leap,
  desc: ({ k }) => `Nhảy tới con trỏ, xa nhất 10 mét, trên không thì không ai đánh trúng. Cú đáp gây ${pct(LEAP.hit * k)} sát thương trong 3,8 mét và hất tung quái.` };
const CYCLONE = { id: 'bar_whirl', name: 'Lốc Rìu', cost: 32, cooldown: 7, nums: k, cast: whirl,
  desc: ({ k }) => `Xoay rìu 2,4 giây, vừa xoay vừa chạy theo con trỏ, gây ${pct(WHIRL.hit * k)} sát thương mỗi 0,2 giây trong 3 mét và chịu ít hơn 25% sát thương. Lướt để dừng sớm.` };
const SLAUGHTER = { id: 'bar_berserk', name: 'Cuồng Sát', cost: 24, cooldown: 9, nums: k, cast: berserk,
  desc: ({ k }) => `Xộc tới con mồi gần con trỏ, bổ một nhát ${pct(BERSERK.hit * k)} sát thương, máu càng thấp càng đau, tới gấp đôi. Tốn ${pct(BERSERK.toll)} máu tối đa. Hạ được nó thì hồi chiêu ngay.` };
const WRATH = { id: 'bar_rage', name: 'Nộ Thần', cost: 50, cooldown: 60, nums: k, cast: rage,
  desc: ({ k }) => `Tuyệt kỹ. Hóa thần giận dữ ${RAGE.time} giây: gây ${pct(RAGE.blast * k)} sát thương quanh mình, rồi đánh nhanh, đánh đau, chịu ít hơn 20% sát thương, mỗi nhát đánh thường phóng một luồng sóng ${pct(RAGE.wave * k)} xuyên bầy.` };
const DOUBLE = { id: 'bar_throw', name: 'Rìu Đôi Bay', cost: 14, cooldown: 0.6, nums: k, cast: hatchets,
  desc: ({ k }) => `Ném hai chiếc rìu bay xuyên bầy 11 mét, mỗi chiếc gây ${pct(THROW.hit * k)} sát thương.` };
const TREAD = { id: 'bar_stomp', name: 'Dậm Đất', cost: 18, cooldown: 8, nums: k, cast: stomp,
  desc: ({ k }) => `Dậm nứt đất trong ${STOMP.radius} mét, gây ${pct(STOMP.hit * k)} sát thương và choáng 1,6 giây. Tinh anh và boss chỉ bị chậm.` };
const CHAIN = { id: 'bar_hook', name: 'Xích Móc', cost: 16, cooldown: 7, nums: k, cast: hook,
  desc: ({ k }) => `Quăng xích 12 mét, móc tối đa ${HOOK.most} con lôi về chân bạn, gây ${pct(HOOK.hit * k)} sát thương. Móc trúng tinh anh hay boss thì chính bạn bị kéo tới nó.` };
const SPLIT = { id: 'bar_fissure', name: 'Địa Liệt', cost: 28, cooldown: 7, nums: k, cast: fissure,
  desc: ({ k }) => `Bổ đất nứt một khe dài ${RIFT.length} mét, đá nhọn đội lên gây ${pct(RIFT.hit * k)} sát thương và hất tung quái.` };
const TREMOR = { id: 'bar_quake', name: 'Động Đất', cost: 42, cooldown: 20, nums: k, cast: quake,
  desc: ({ k }) => `Đất rung ${QUAKE.time} giây trong 6,5 mét quanh con trỏ, mỗi nửa giây ${pct(QUAKE.hit * k)} sát thương và làm chậm. Nhảy Bổ, Dậm Đất, Địa Liệt hay Đại Phủ nện vào vùng này gây thêm dư chấn ${pct(AFTER.hit * k)}.` };
const HEAVEN = { id: 'bar_titan', name: 'Đại Phủ Giáng Trần', cost: 55, cooldown: 45, nums: k, cast: titan,
  desc: ({ k }) => `Tuyệt kỹ. Gọi lưỡi phủ của thần núi rơi xuống con trỏ, gây ${pct(TITAN.hit * k)} sát thương trong ${TITAN.radius} mét. Phủ cắm lại ${TITAN.stay} giây, đứng gần nó bạn gây thêm ${pct(TITAN.might)} sát thương.` };
const TERROR = { id: 'bar_howl', name: 'Tiếng Hú', cost: 12, cooldown: 8, nums: k, cast: howl,
  desc: ({ k }) => `Hú vang 6,5 mét, gây ${pct(HOWL.hit * k)} sát thương. Quái thường hoảng loạn bỏ chạy 2,2 giây; mọi quái trúng đánh yếu đi ${pct(HOWL.weak)} trong ${HOWL.weakFor} giây.` };
const COMMAND = { id: 'bar_orders', name: 'Hiệu Lệnh Xuất Trận', cost: 20, cooldown: 14, nums: (r) => ({ life: 0.12 + 0.03 * (r - 1), armor: 20 + 6 * (r - 1), might: 0.12 + 0.04 * (r - 1) }), cast: orders,
  desc: ({ life, armor, might }) => `Trong ${ORDERS.time} giây: +${pct(might)} sát thương, +${pct(life)} máu tối đa, +${armor} giáp. Hồi ngay phần máu vừa thêm và 6% máu tối đa.` };
const PILLAGE = { id: 'bar_find', name: 'Lục Xác', cost: 0, cooldown: 5, nums: (r) => ({ k: growth(r), gain: 7 + r }), cast: find,
  desc: ({ k, gain }) => `Lục tối đa 3 xác quanh con trỏ: mỗi xác hồi ${gain} năng lượng, rơi thêm vàng, đôi khi có đồ. Cái sọ thì ném vào con gần nhất, gây ${pct(FIND.hit * k)} sát thương.` };
const BRONZE = { id: 'bar_brace', name: 'Da Đồng', cost: 15, cooldown: 14, nums: k, cast: brace, onHurt: absorb,
  desc: ({ k }) => `Khiêu khích quái trong 9 mét và chịu ít hơn ${pct(BRACE.guard)} sát thương trong ${BRACE.time} giây. Hết giờ thì nổ ${pct(BRACE.base * k)} sát thương trong 5,5 mét, mỗi đòn đã chịu thêm ${pct(BRACE.per * k)}, tối đa ${BRACE.most} đòn.` };
const THUNDER = { id: 'bar_warcry', name: 'Thét Chiến', cost: 42, cooldown: 18, nums: k, cast: warcry,
  desc: ({ k }) => `Tiếng thét thành sóng quét ra ${WARCRY.radius} mét, gây ${pct(WARCRY.hit * k)} sát thương, đẩy lùi và choáng 1 giây. Tinh anh và boss chỉ bị chậm.` };
const KINDRED = { id: 'bar_ancients', name: 'Tổ Tiên Thức Tỉnh', cost: 55, cooldown: 60, nums: k, cast: ancients,
  desc: ({ k }) => `Tuyệt kỹ. Ba vị Tổ Tiên về đánh cùng bạn ${KIN.time} giây: một người nhảy bổ ${pct(KIN.leap * k)}, một người xoay rìu ${pct(KIN.spin * k)} mỗi 0,3 giây, một người ném rìu ${pct(KIN.axe * k)}.` };

export const SKILLS = [SMASH, FRENETIC, JUMP, CYCLONE, SLAUGHTER, WRATH, DOUBLE, TREAD, CHAIN, SPLIT, TREMOR, HEAVEN, TERROR, COMMAND, PILLAGE, BRONZE, THUNDER, KINDRED];
