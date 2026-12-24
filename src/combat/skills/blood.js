import { dist } from '../../entities/actor.js';
import { BLOOD, FIRE, ash, clampAim, glint, growth, has, later, numsOf, pct, smiteArea, smoke, windUp } from './shared.js';

// ---- Hút Máu
const DRAIN_TICKS = 5, DRAIN_STEP = 0.22, DRAIN_TIME = DRAIN_TICKS * DRAIN_STEP;

function heartburst(g, p, { x, z }, k) {
  g.effects.shockwave(x, z, { radius: 3.2, color: BLOOD, duration: 0.45 });
  glint(g, x, 1, z, BLOOD, 1.8);
  g.particles.emit({ x, y: 1, z, count: 46, color: 0xa00a0a, color2: 0x240202, radius: 0.4, spread: 1, speed: 8, up: 3, gravity: 15, drag: 0.8, size: 0.22, life: 0.9, blend: 'normal' });
  g.decals?.add(x, z, { kind: 'blood', radius: 2.6, color: 0x5a0606, life: 7, yaw: g.rng.next() * 6.28 });
  g.audio.play('explosion', { x, z, volume: 0.45 });
  g.camera.shake(0.3);
  smiteArea(g, p, x, z, 3, 1.5 * k, { knock: 0.5, launch: 5 });
}

function drain(g, p, aim) {
  const targets = g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) < 11)
    .sort((a, b) => dist(a, aim) - dist(b, aim)).slice(0, 5);
  if (!targets.length) return 'Không có mục tiêu trong tầm';
  const { k } = numsOf(p, DRAIN);
  windUp(g, p, ['cast', 0.26, 0.5, 'drain'], { radius: 3, color: BLOOD, color2: 0x300004 }, () => {
    g.audio.play('drain', p);
    g.lighting.flash(p.x, 2, p.z, BLOOD, 22, DRAIN_TIME);
    const links = targets.filter((m) => m.alive).map((m) => ({ m, to: p, mult: 0.55 * k }));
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
        links.push({ m: next, to: m, mult: 0.33 * k });
      }
    }
    for (const { m, to } of links) {
      g.effects.beam(m, to, { color: BLOOD, duration: DRAIN_TIME });
      g.particles.emit({ x: m.x, y: 1.1, z: m.z, count: 12, color: 0x9a0a0a, color2: 0x200202, spread: 1, speed: 4, gravity: 12, size: 0.17, life: 0.6, blend: 'normal' });
    }
    const popDead = () => {
      if (hearts) for (const m of hearts) if (!m.alive) { hearts.delete(m); heartburst(g, p, m, k); }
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
      if (hearts) for (const m of hearts) heartburst(g, p, m, k);
    });
  });
  return null;
}

// ---- Thiên Thạch Tử Vong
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

function burnGround(g, p, x, z, k) {
  g.effects.burn(x, z, { radius: 5, color: FIRE, duration: 5 });
  for (let i = 1; i <= 10; i++) later(g, p, i * 0.5, () => smiteArea(g, p, x, z, 5, 0.4 * k));
}

function meteor(g, p, aim) {
  const { k } = numsOf(p, METEOR), at = clampAim(g, p, aim, 14);
  const fall = (x, z, radius, delay, mult) => {
    g.effects.meteor(x, z, { delay, radius, color: FIRE });
    if (radius > 3) later(g, p, delay - 0.7, () => g.audio.play('meteorFall', { x, z })); // tiếng rơi dài 0,7 giây
    later(g, p, delay, () => impact(g, p, x, z, radius, mult * k));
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
    if (has(p, 'meteor_burn')) later(g, p, 0.75, () => burnGround(g, p, at.x, at.z, k));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + g.rng.next();
      fall(at.x + Math.sin(a) * 4, at.z + Math.cos(a) * 4, 2.2, 1.15 + i * 0.16, 2);
    }
  });
  g.audio.play('charge', p);
}

const DRAIN = { id: 'drain', name: 'Hút Máu', cost: 26, cooldown: 8, nums: (r) => ({ k: growth(r) }), cast: drain,
  desc: ({ k }) => `Rút máu tối đa 5 kẻ địch, tổng ${pct(2.75 * k)} sát thương mỗi mục tiêu, hồi máu bằng 35% sát thương gây ra.` };
const METEOR = { id: 'meteor', name: 'Thiên Thạch Tử Vong', cost: 55, cooldown: 24, nums: (r) => ({ k: growth(r) }), cast: meteor,
  desc: ({ k }) => `Chiêu cuối. Thiên thạch gây ${pct(8 * k)} sát thương và hất tung cả bầy, kèm 5 mảnh vỡ, mỗi mảnh ${pct(2 * k)}.` };
const BURST = { id: 'burst', name: 'Nổ Xác', cost: 14, cooldown: 0.4, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const TENDRILS = { id: 'tendrils', name: 'Tua Tử Thi', cost: 18, cooldown: 9, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const MIST = { id: 'mist', name: 'Sương Máu', cost: 0, cooldown: 16, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const WAVE = { id: 'wave', name: 'Sóng Máu', cost: 50, cooldown: 24, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };

export const BLOOD_SKILLS = [DRAIN, BURST, TENDRILS, MIST, WAVE, METEOR];
