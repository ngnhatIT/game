import { dist } from '../entities/actor.js';
import { moveCircle, nearestFree } from '../world/pathfinding.js';
import { inShape } from './shapes.js';

// Màu năng lượng để tối và đậm: nhiều lớp cộng sáng chồng nhau vẫn còn sắc, không cháy trắng.
const SOUL = 0x2ff0a4, SOUL_DEEP = 0x12a070, BONE = 0xd9ceb0, BLOOD = 0xe00812, FIRE = 0xff6a1a;
const SHIELD_TIME = 6;

const has = (p, id) => Boolean(p.powers?.has(id));

// Nhịp hẹn sau của chiêu: người chơi chết hoặc đã sang vùng khác thì bỏ.
function later(g, p, delay, fn) {
  const map = g.dungeon;
  g.combat.after(delay, () => { if (p.alive && g.dungeon === map) fn(); });
}

// Diễn chiêu kèm hiệu ứng lấy đà; bị ngắt trước nhịp tung thì hiệu ứng tự tắt.
function windUp(g, p, [state, windup, recover, clip], charge, release) {
  p.perform(state, windup, recover, release, clip);
  const { act } = p, winding = () => p.act === act && !act.fired;
  g.effects.charge(p, { ...charge, duration: windup, valid: winding });
  return winding;
}

// shatter phải bật trước khi trừ máu vì hitEnemy gọi thẳng die().
function smite(g, p, m, mult, { launch = 0, ...opts } = {}) {
  m.shatter = true;
  const dealt = g.combat.hitEnemy(m, p, mult, opts);
  if (m.alive) {
    m.shatter = false;
    if (dealt && launch) m.launch?.(launch);
  }
  return dealt;
}

function smiteArea(g, p, x, z, radius, mult, opts) {
  const area = { type: 'circle', x, z, radius };
  for (const m of g.enemies()) if (m.alive && inShape(area, m.x, m.z, m.r)) smite(g, p, m, mult, opts);
}

// Lóe một nhịp: một hạt lớn đứng yên, tắt trong chớp mắt.
const glint = (g, x, y, z, color, size) => g.particles.emit({ x, y, z, count: 2, color, speed: 0, size, life: 0.2 });

function smoke(g, x, z, r, color, count) {
  g.particles.emit({ x, y: 0.4, z, count, color, color2: 0x0c0d0d, radius: r, spread: 0.7, speed: 1.4, up: 1.3, gravity: -0.4, drag: 1.2, size: 1, life: 1.5, blend: 'normal' });
}

// Tro nguội bay lên, lẫn vài đốm còn cháy.
function ash(g, x, z, r, color, count) {
  g.particles.emit({ x, y: 0.15, z, count, color: 0x4a4744, color2: 0x191817, radius: r, spread: 0.5, speed: 0.7, up: 0.9, gravity: -0.25, drag: 0.7, size: 0.1, life: 2.6, blend: 'normal' });
  g.particles.emit({ x, y: 0.15, z, count: count >> 1, color, color2: 0x120604, radius: r, spread: 0.6, speed: 0.6, up: 1.1, gravity: -0.3, drag: 0.6, size: 0.08, life: 2.2 });
}

// ---- Q: Quét Hái
function reap(g, p, radius, mult, opts) {
  const { x, z, yaw } = p;
  g.effects.slash(x, z, yaw, { radius, arc: Math.PI * 2, color: SOUL, duration: 0.36 });
  g.effects.slash(x, z, yaw + 2.4, { radius: radius * 0.72, arc: 4.6, color: SOUL_DEEP, duration: 0.46 });
  g.effects.shockwave(x, z, { radius: radius * 1.08, color: SOUL_DEEP, duration: 0.42 });
  g.particles.emit({ x, y: 0.8, z, count: 30, color: SOUL, color2: 0x06382c, radius: radius * 0.6, spread: 1, speed: 5, drag: 3, size: 0.15, life: 0.6 });
  g.camera.shake(0.24);
  smiteArea(g, p, x, z, radius, mult, opts);
  later(g, p, 0.1, () => {
    g.decals?.add(x, z, { kind: 'crack', radius: radius * 0.6, color: SOUL_DEEP, life: 2.4, yaw });
    g.debris?.burst(x, 0.2, z, { kind: 'stone', count: 6, speed: 4, up: 3.5, color: 0x6b645a });
    ash(g, x, z, radius * 0.8, SOUL_DEEP, 14);
  });
}

function cleave(g, p) {
  g.audio.play('cleave', p);
  const pull = has(p, 'cleave_pull'), windup = pull ? 0.24 : 0.18;
  const winding = windUp(g, p, ['spin', windup, 0.3, 'cleave'], { radius: pull ? 5 : 2.6, color: SOUL, color2: 0x06382c }, () => {
    reap(g, p, 4.2, 1.9, { knock: pull ? 0.2 : 0.7, launch: 5 });
    if (!has(p, 'cleave_double')) return;
    later(g, p, 0.08, () => g.audio.play('cleave', p)); // tiếng gió lên đỉnh đúng lúc vòng hai chém
    later(g, p, 0.25, () => reap(g, p, 6.3, 1.3, { knock: 1.8, launch: 6.5 }));
  });
  if (!pull) return;
  const caught = g.enemies().filter((m) => m.alive && !m.heavy && !m.invulnerable && dist(m, p) < 8);
  for (const m of caught.slice(0, 6)) g.effects.beam(m, p, { color: SOUL_DEEP, color2: 0x04201a, duration: windup });
  // Chia thành nhiều bước ngắn để quái trượt vào thay vì nhảy cóc.
  const STEPS = 6;
  for (let i = 0; i < STEPS; i++) {
    later(g, p, i * 0.033, () => {
      if (!winding()) return;
      for (const m of caught) {
        const d = dist(m, p), k = (d - p.r - m.r - 0.7) / d / (STEPS - i);
        if (m.alive && k > 0) moveCircle(g.dungeon, m, (p.x - m.x) * k, (p.z - m.z) * k);
      }
    });
  }
}

// ---- W: Tân Tinh Xương
const RINGS = [[0, 2.4], [2.4, 4.6], [4.6, 6.6]];

function eruption(g, p, x, z, mult, stand, onHit) {
  g.effects.boneSpikes(x, z, { radius: 6.5, duration: stand, crowns: 3 });
  g.effects.shockwave(x, z, { radius: 7, color: SOUL_DEEP, duration: 0.55 });
  glint(g, x, 0.8, z, SOUL_DEEP, 2.6);
  g.particles.emit({ x, y: 0.3, z, count: 60, color: BONE, color2: 0x5c5340, radius: 1, spread: 0.9, speed: 9, up: 4, gravity: 13, drag: 1.4, size: 0.15, life: 1, blend: 'normal' });
  g.particles.emit({ x, y: 0.3, z, count: 36, color: SOUL, color2: 0x06382c, radius: 1.5, spread: 1, speed: 9, up: 2, gravity: 5, drag: 2.4, size: 0.14, life: 0.8 });
  g.lighting.flash(x, 2, z, SOUL, 26, 0.45);
  g.audio.play('bone', { x, z });
  g.camera.shake(0.42);
  // Sóng lan từ trong ra; `hit` dùng chung vì đòn đẩy lùi có thể hất quái sang vành kế tiếp.
  const hit = new Set();
  RINGS.forEach(([inner, outer], i) => {
    later(g, p, i * 0.09, () => {
      for (const m of g.enemies()) {
        const d = Math.hypot(m.x - x, m.z - z);
        if (!m.alive || d < inner || d >= outer + (i === 2 ? m.r : 0) || hit.has(m)) continue;
        hit.add(m);
        if (smite(g, p, m, mult, { knock: 1.1, slow: 2.5, color: 0xcfd8c8, launch: 5.5 + i })) onHit?.();
      }
      const a = i * 2.1;
      g.debris?.burst(x + Math.sin(a) * outer * 0.7, 0.3, z + Math.cos(a) * outer * 0.7, { kind: 'bone', count: 7, speed: 5, up: 5, color: BONE });
    });
  });
  later(g, p, 0.24, () => {
    g.decals?.add(x, z, { kind: 'crack', radius: 6.4, color: SOUL_DEEP, life: 6, yaw: p.yaw });
    smoke(g, x, z, 5, 0x24453a, 22);
  });
  // Gai rụt xuống thì vỡ vụn.
  later(g, p, stand - 0.3, () => {
    g.debris?.burst(x, 0.5, z, { kind: 'bone', count: 14, speed: 5.5, up: 2.5, color: BONE });
    g.audio.play('bone', { x, z, volume: 0.35 });
    ash(g, x, z, 5.6, SOUL_DEEP, 30);
  });
}

function nova(g, p) {
  g.audio.play('novaCharge', p);
  windUp(g, p, ['cast', 0.32, 0.38, 'nova'], { radius: 5.5, color: SOUL, color2: 0x06382c }, () => {
    const { x, z } = p, twice = has(p, 'nova_twice');
    let onHit = null;
    if (has(p, 'nova_shield')) {
      onHit = () => {
        const fresh = !(p.shield > 0) || g.time >= p.shieldUntil;
        p.shield = Math.round(Math.min(p.maxHp * 0.4, (fresh ? 0 : p.shield) + p.maxHp * 0.05));
        p.shieldUntil = g.time + SHIELD_TIME;
        g.combat.after(SHIELD_TIME, () => { if (g.time >= p.shieldUntil) p.shield = 0; });
        if (!fresh) return;
        g.audio.play('shield', p);
        g.effects.ward(p, { color: SOUL, valid: () => p.alive && p.shield > 0 && g.time < p.shieldUntil });
      };
    }
    eruption(g, p, x, z, 2.4, twice ? 0.85 : 1.6, onHit);
    if (twice) later(g, p, 0.8, () => eruption(g, p, x, z, 1.6, 1.6, onHit));
  });
}

// ---- E: Hút Máu
const DRAIN_TICKS = 5, DRAIN_STEP = 0.22, DRAIN_TIME = DRAIN_TICKS * DRAIN_STEP;

function heartburst(g, p, { x, z }) {
  g.effects.shockwave(x, z, { radius: 3.2, color: BLOOD, duration: 0.45 });
  glint(g, x, 1, z, BLOOD, 1.8);
  g.particles.emit({ x, y: 1, z, count: 46, color: 0xa00a0a, color2: 0x240202, radius: 0.4, spread: 1, speed: 8, up: 3, gravity: 15, drag: 0.8, size: 0.22, life: 0.9, blend: 'normal' });
  g.decals?.add(x, z, { kind: 'blood', radius: 2.6, color: 0x5a0606, life: 7, yaw: g.rng.next() * 6.28 });
  g.audio.play('explosion', { x, z, volume: 0.45 });
  g.camera.shake(0.3);
  smiteArea(g, p, x, z, 3, 1.5, { knock: 0.5, launch: 5 });
}

function drain(g, p, aim) {
  const targets = g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) < 11)
    .sort((a, b) => dist(a, aim) - dist(b, aim)).slice(0, 5);
  if (!targets.length) return 'Không có mục tiêu trong tầm';
  windUp(g, p, ['cast', 0.26, 0.5, 'drain'], { radius: 3, color: BLOOD, color2: 0x300004 }, () => {
    g.audio.play('drain', p);
    g.lighting.flash(p.x, 2, p.z, BLOOD, 22, DRAIN_TIME);
    const links = targets.filter((m) => m.alive).map((m) => ({ m, to: p, mult: 0.55 }));
    const hearts = has(p, 'drain_burst') ? new Set(links.map((l) => l.m)) : null;
    if (has(p, 'drain_chain')) {
      const taken = new Set(targets);
      for (const { m } of [...links]) {
        let next = null, best = 6;
        for (const e of g.enemies()) {
          const d = dist(e, m);
          if (e.alive && !e.invulnerable && !taken.has(e) && d <= best) { next = e; best = d; }
        }
        if (!next) continue;
        taken.add(next);
        links.push({ m: next, to: m, mult: 0.33 });
      }
    }
    for (const { m, to } of links) {
      g.effects.beam(m, to, { color: BLOOD, duration: DRAIN_TIME });
      g.particles.emit({ x: m.x, y: 1.1, z: m.z, count: 12, color: 0x9a0a0a, color2: 0x200202, spread: 1, speed: 4, gravity: 12, size: 0.17, life: 0.6, blend: 'normal' });
    }
    const popDead = () => {
      if (hearts) for (const m of hearts) if (!m.alive) { hearts.delete(m); heartburst(g, p, m); }
    };
    for (let i = 0; i < DRAIN_TICKS; i++) {
      later(g, p, i * DRAIN_STEP, () => {
        let gained = 0;
        for (const { m, mult } of links) gained += g.combat.hitEnemy(m, p, mult) * 0.35;
        if (gained) {
          g.combat.heal(p, gained);
          glint(g, p.x, 1.25, p.z, BLOOD, 1);
        }
        popDead();
      });
    }
    later(g, p, DRAIN_TIME, () => {
      // Dư chấn: máu vừa hút tỏa thành quầng quanh người, dưới chân nạn nhân còn vũng máu.
      g.effects.shockwave(p.x, p.z, { radius: 2.6, color: BLOOD, duration: 0.5 });
      for (const { m } of links) if (m.alive) g.decals?.add(m.x, m.z, { kind: 'blood', radius: 1.3, color: 0x5a0606, life: 6, yaw: m.yaw });
      if (hearts) for (const m of hearts) heartburst(g, p, m);
    });
  });
  return null;
}

// ---- R: Thiên Thạch Tử Vong
function impact(g, p, x, z, radius, mult) {
  const main = radius > 3;
  smiteArea(g, p, x, z, radius, mult, { knock: 1.6, launch: main ? 9 : 5 });
  g.audio.play('explosion', { x, z, volume: radius / 5 });
  g.camera.shake(main ? 1 : 0.35);
  g.decals?.add(x, z, { kind: 'scorch', radius: radius * 1.1, color: FIRE, life: main ? 9 : 5, yaw: x });
  g.debris?.burst(x, 0.4, z, { kind: 'stone', count: main ? 20 : 5, speed: radius * 1.7, up: main ? 8 : 5, color: 0x54463e });
  if (!main) return;
  glint(g, x, 1.4, z, FIRE, radius);
  g.lighting.flash(x, 2.5, z, FIRE, 45 * radius, 0.7);
  g.combat.hitStop(0.06);
  g.postfx.pulse(0.35);
  g.decals?.add(x, z, { kind: 'crack', radius: radius * 1.45, color: FIRE, life: 7, yaw: z });
  later(g, p, 0.16, () => g.effects.shockwave(x, z, { radius: radius * 1.9, color: 0x9a3208, duration: 0.7 }));
  later(g, p, 0.7, () => {
    smoke(g, x, z, radius * 0.7, 0x3a312c, 16);
    ash(g, x, z, radius * 1.2, FIRE, 44);
  });
}

function burnGround(g, p, x, z) {
  g.effects.burn(x, z, { radius: 5, color: FIRE, duration: 5 });
  for (let i = 1; i <= 10; i++) later(g, p, i * 0.5, () => smiteArea(g, p, x, z, 5, 0.4));
}

function meteor(g, p, aim) {
  const d = dist(p, aim), k = Math.min(1, 14 / (d || 1));
  const at = nearestFree(g.dungeon, p.x + (aim.x - p.x) * k, p.z + (aim.z - p.z) * k);
  const fall = (x, z, radius, delay, mult) => {
    g.effects.meteor(x, z, { delay, radius, color: FIRE });
    if (radius > 3) later(g, p, delay - 0.7, () => g.audio.play('meteorFall', { x, z })); // tiếng rơi dài 0,7 giây
    later(g, p, delay, () => impact(g, p, x, z, radius, mult));
  };
  windUp(g, p, ['cast', 0.5, 0.55, 'meteor'], { radius: 4.2, color: FIRE, color2: 0x3a0a04 }, () => {
    g.decals?.add(at.x, at.z, { kind: 'rune', radius: 5.4, color: FIRE, life: 1.4, yaw: p.yaw });
    if (has(p, 'meteor_split')) {
      const turn = g.rng.next() * Math.PI * 2;
      for (let i = 0; i < 3; i++) {
        const a = turn + (i / 3) * Math.PI * 2;
        fall(at.x + Math.sin(a) * 2.4, at.z + Math.cos(a) * 2.4, 3.6, 0.7 + i * 0.2, 3.8);
      }
    } else fall(at.x, at.z, 5.2, 0.7, 8);
    if (has(p, 'meteor_burn')) later(g, p, 0.75, () => burnGround(g, p, at.x, at.z));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + g.rng.next();
      fall(at.x + Math.sin(a) * 4, at.z + Math.cos(a) * 4, 2.2, 1.15 + i * 0.16, 2);
    }
  });
  g.audio.play('charge', p);
}

// cast trả về chuỗi nghĩa là không tung được chiêu, kèm lý do.
export const SKILLS = [
  { id: 'cleave', name: 'Quét Hái', cost: 18, cooldown: 0.8, cast: cleave, desc: 'Xoay lưỡi hái một vòng, gây 190% sát thương và hất tung kẻ địch xung quanh.' },
  { id: 'nova', name: 'Tân Tinh Xương', cost: 32, cooldown: 6, cast: nova, desc: 'Ba vành gai xương trồi lên lan ra, gây 240% sát thương, hất tung và làm chậm 2,5 giây.' },
  { id: 'drain', name: 'Hút Máu', cost: 26, cooldown: 8, cast: drain, desc: 'Rút máu tối đa 5 kẻ địch, tổng 275% sát thương mỗi mục tiêu, hồi máu bằng 35% sát thương gây ra.' },
  { id: 'meteor', name: 'Thiên Thạch Tử Vong', cost: 55, cooldown: 24, cast: meteor, desc: 'Chiêu cuối. Thiên thạch gây 800% sát thương và hất tung cả bầy, kèm 5 mảnh vỡ, mỗi mảnh 200%.' },
];
