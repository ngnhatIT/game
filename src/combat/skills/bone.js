import { dist } from '../../entities/actor.js';
import { moveCircle } from '../../world/pathfinding.js';
import { BONE, SOUL, SOUL_DEEP, ash, glint, growth, has, later, numsOf, pct, smite, smiteArea, smoke, ward, windUp } from './shared.js';

const SHIELD_TIME = 6;

// ---- Quét Hái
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
  const { k } = numsOf(p, CLEAVE);
  g.audio.play('cleave', p);
  const pull = has(p, 'cleave_pull'), windup = pull ? 0.24 : 0.18;
  const winding = windUp(g, p, ['spin', windup, 0.3, 'cleave'], { radius: pull ? 5 : 2.6, color: SOUL, color2: 0x06382c }, () => {
    reap(g, p, 4.2, 1.9 * k, { knock: pull ? 0.2 : 0.7, launch: 5 });
    if (!has(p, 'cleave_double')) return;
    later(g, p, 0.08, () => g.audio.play('cleave', p)); // tiếng gió lên đỉnh đúng lúc vòng hai chém
    later(g, p, 0.25, () => reap(g, p, 6.3, 1.3 * k, { knock: 1.8, launch: 6.5 }));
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
        const d = dist(m, p), pace = (d - p.r - m.r - 0.7) / d / (STEPS - i);
        if (m.alive && pace > 0) moveCircle(g.dungeon, m, (p.x - m.x) * pace, (p.z - m.z) * pace);
      }
    });
  }
}

// ---- Tân Tinh Xương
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
  const { k } = numsOf(p, NOVA);
  g.audio.play('novaCharge', p);
  windUp(g, p, ['cast', 0.32, 0.38, 'nova'], { radius: 5.5, color: SOUL, color2: 0x06382c }, () => {
    const { x, z } = p, twice = has(p, 'nova_twice');
    let onHit = null;
    if (has(p, 'nova_shield')) {
      onHit = () => ward(g, p, p.maxHp * 0.05, p.maxHp * 0.4, SHIELD_TIME);
    }
    eruption(g, p, x, z, 2.4 * k, twice ? 0.85 : 1.6, onHit);
    if (twice) later(g, p, 0.8, () => eruption(g, p, x, z, 1.6 * k, 1.6, onHit));
  });
}

const CLEAVE = { id: 'cleave', name: 'Quét Hái', cost: 18, cooldown: 0.8, nums: (r) => ({ k: growth(r) }), cast: cleave,
  desc: ({ k }) => `Xoay lưỡi hái một vòng, gây ${pct(1.9 * k)} sát thương và hất tung kẻ địch xung quanh.` };
const NOVA = { id: 'nova', name: 'Tân Tinh Xương', cost: 32, cooldown: 6, nums: (r) => ({ k: growth(r) }), cast: nova,
  desc: ({ k }) => `Ba vành gai xương trồi lên lan ra, gây ${pct(2.4 * k)} sát thương, hất tung và làm chậm 2,5 giây.` };
const SPEAR = { id: 'spear', name: 'Thương Xương', cost: 20, cooldown: 0.6, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const PRISON = { id: 'prison', name: 'Ngục Xương', cost: 24, cooldown: 10, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const SPIRIT = { id: 'spirit', name: 'Hồn Xương', cost: 40, cooldown: 9, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const BONESTORM = { id: 'bonestorm', name: 'Bão Xương', cost: 50, cooldown: 28, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };

export const BONE_SKILLS = [CLEAVE, SPEAR, NOVA, PRISON, SPIRIT, BONESTORM];
