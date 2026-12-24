import { dist } from '../entities/actor.js';
import { nearestFree } from '../world/pathfinding.js';

const BONE = 0xd8ffe8, SOUL = 0x3dffb0, BLOOD = 0xff1a2a, FIRE = 0xff6a1a;

function cleave(g, p) {
  p.perform('spin', 0.16, 0.26, () => {
    g.combat.sweep(p, { type: 'circle', x: p.x, z: p.z, radius: 4.2 }, 1.9, { knock: 0.7 });
    g.camera.shake(0.2);
  });
  g.effects.slash(p.x, p.z, p.yaw, { radius: 4.2, arc: Math.PI * 2, color: SOUL, duration: 0.4 });
  g.particles.emit({ x: p.x, y: 0.8, z: p.z, count: 40, color: SOUL, color2: 0x0a5a50, radius: 2.6, spread: 1, speed: 5, drag: 3, size: 0.16, life: 0.6 });
  g.audio.play('slash', p);
}

function nova(g, p) {
  p.perform('cast', 0.22, 0.3, () => {
    const { x, z } = p;
    g.effects.boneSpikes(x, z, { radius: 6.5, duration: 1.1 });
    g.effects.shockwave(x, z, { radius: 7, color: BONE, duration: 0.55 });
    g.particles.emit({ x, y: 0.3, z, count: 90, color: BONE, color2: 0x4a5a50, radius: 1, spread: 1, speed: 11, up: 3, gravity: 9, drag: 2, size: 0.2, life: 0.9 });
    g.lighting.flash(x, 2, z, BONE, 60, 0.4);
    g.audio.play('bone', p);
    g.camera.shake(0.4);
    // Sóng lan từ trong ra; `hit` dùng chung vì đòn đẩy lùi có thể hất quái sang vành kế tiếp.
    const hit = new Set();
    [[0, 2.4], [2.4, 4.6], [4.6, 6.6]].forEach(([inner, outer], i) => {
      g.combat.after(i * 0.09, () => {
        for (const m of g.enemies()) {
          const d = dist(m, { x, z });
          if (m.alive && d >= inner && d < outer + (i === 2 ? m.r : 0) && !hit.has(m)) {
            hit.add(m);
            g.combat.hitEnemy(m, p, 2.4, { knock: 1.1, slow: 2.5, color: 0xcfd8c8 });
          }
        }
      });
    });
  });
}

function drain(g, p, aim) {
  const inRange = g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) < 11);
  const targets = inRange.sort((a, b) => dist(a, aim) - dist(b, aim)).slice(0, 5);
  if (!targets.length) return 'Không có mục tiêu trong tầm';
  p.perform('cast', 0.2, 0.35, () => {
    g.audio.play('drain', p);
    for (const m of targets) g.effects.beam(m, p, { color: BLOOD, duration: 1.1 });
    for (let i = 0; i < 5; i++) {
      g.combat.after(i * 0.22, () => {
        if (!p.alive) return;
        for (const m of targets) {
          const dealt = g.combat.hitEnemy(m, p, 0.55);
          if (dealt) g.combat.heal(p, dealt * 0.35);
        }
      });
    }
  });
  return null;
}

function meteor(g, p, aim) {
  const d = dist(p, aim), k = Math.min(1, 14 / (d || 1));
  const at = nearestFree(g.dungeon, p.x + (aim.x - p.x) * k, p.z + (aim.z - p.z) * k);
  const fall = (x, z, radius, delay, mult) => {
    g.effects.meteor(x, z, { delay, radius, color: FIRE });
    g.combat.after(delay, () => {
      g.combat.sweep(p, { type: 'circle', x, z, radius }, mult, { knock: 1.6 });
      g.effects.shockwave(x, z, { radius: radius * 1.4, color: FIRE, duration: 0.6 });
      g.particles.emit({ x, y: 0.4, z, count: 30 * radius, color: 0xffc060, color2: 0x8a1200, radius: radius * 0.4, spread: 1, speed: 3 * radius, up: 5, gravity: 10, drag: 1.5, size: 0.26, life: 1.1 });
      g.lighting.flash(x, 2.5, z, FIRE, 45 * radius, 0.7);
      g.audio.play('explosion', { x, z, volume: radius / 5 });
      g.camera.shake(radius > 3 ? 1 : 0.35);
    });
  };
  p.perform('cast', 0.35, 0.45, () => {
    g.audio.play('meteor', at);
    fall(at.x, at.z, 5.2, 0.85, 8);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + g.rng.next();
      fall(at.x + Math.sin(a) * 4, at.z + Math.cos(a) * 4, 2.2, 1.15 + i * 0.16, 2);
    }
  });
}

// cast trả về chuỗi nghĩa là không tung được chiêu, kèm lý do.
export const SKILLS = [
  { id: 'cleave', name: 'Quét Hái', cost: 18, cooldown: 0.8, cast: cleave, desc: 'Xoay lưỡi hái một vòng, gây 190% sát thương cho mọi kẻ địch xung quanh.' },
  { id: 'nova', name: 'Tân Tinh Xương', cost: 32, cooldown: 6, cast: nova, desc: 'Gai xương trồi lên lan ra, gây 240% sát thương và làm chậm 2,5 giây.' },
  { id: 'drain', name: 'Hút Máu', cost: 26, cooldown: 8, cast: drain, desc: 'Rút máu tối đa 5 kẻ địch, tổng 275% sát thương mỗi mục tiêu, hồi máu bằng 35% sát thương gây ra.' },
  { id: 'meteor', name: 'Thiên Thạch Tử Vong', cost: 55, cooldown: 24, cast: meteor, desc: 'Chiêu cuối. Thiên thạch gây 800% sát thương, kèm 5 mảnh vỡ, mỗi mảnh 200%.' },
];
