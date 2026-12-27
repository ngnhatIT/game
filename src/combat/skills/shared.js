import { inShape } from '../shapes.js';
import { lineClear, nearestFree } from '../../world/pathfinding.js';
import { NODES } from '../../rpg/tree.js';
import { resonate } from '../resonance.js';

// Màu năng lượng để tối và đậm: nhiều lớp cộng sáng chồng nhau vẫn còn sắc, không cháy trắng.
export const SOUL = 0x2ff0a4, SOUL_DEEP = 0x12a070, BONE = 0xd9ceb0, BLOOD = 0xe00812, FIRE = 0xff6a1a;

export const has = (p, id) => Boolean(p.powers?.has(id));

// Nhịp hẹn sau của chiêu: người chơi chết hoặc đã sang vùng khác thì bỏ.
export function later(g, p, delay, fn) {
  const map = g.dungeon;
  g.combat.after(delay, () => { if (p.alive && g.dungeon === map) fn(); });
}

// Diễn chiêu kèm hiệu ứng lấy đà; bị ngắt trước nhịp tung thì hiệu ứng tự tắt.
export function windUp(g, p, [state, windup, recover, clip], charge, release) {
  p.perform(state, windup, recover, () => { release(); resonate(g, p); }, clip);
  const { act } = p, winding = () => p.act === act && !act.fired;
  g.effects.charge(p, { ...charge, duration: windup, valid: winding });
  return winding;
}

// shatter phải bật trước khi trừ máu vì hitEnemy gọi thẳng die().
export function smite(g, p, m, mult, { launch = 0, ...opts } = {}) {
  m.shatter = true;
  const dealt = g.combat.hitEnemy(m, p, mult, opts);
  if (m.alive) {
    m.shatter = false;
    if (dealt && launch) m.launch?.(launch);
  }
  return dealt;
}

export function smiteArea(g, p, x, z, radius, mult, opts) {
  const area = { type: 'circle', x, z, radius };
  for (const m of g.enemies()) if (m.alive && inShape(area, m.x, m.z, m.r)) smite(g, p, m, mult, opts);
}

// Lóe một nhịp: một hạt lớn đứng yên, tắt trong chớp mắt.
export const glint = (g, x, y, z, color, size) => g.particles.emit({ x, y, z, count: 2, color, speed: 0, size, life: 0.2 });

export function smoke(g, x, z, r, color, count) {
  g.particles.emit({ x, y: 0.4, z, count, color, color2: 0x0c0d0d, radius: r, spread: 0.7, speed: 1.4, up: 1.3, gravity: -0.4, drag: 1.2, size: 1, life: 1.5, blend: 'normal' });
}

// Tro nguội bay lên, lẫn vài đốm còn cháy.
export function ash(g, x, z, r, color, count) {
  g.particles.emit({ x, y: 0.15, z, count, color: 0x4a4744, color2: 0x191817, radius: r, spread: 0.5, speed: 0.7, up: 0.9, gravity: -0.25, drag: 0.7, size: 0.1, life: 2.6, blend: 'normal' });
  g.particles.emit({ x, y: 0.15, z, count: count >> 1, color, color2: 0x120604, radius: r, spread: 0.6, speed: 0.6, up: 1.1, gravity: -0.3, drag: 0.6, size: 0.08, life: 2.2 });
}

export const up = (p, id) => Boolean(p.tree?.has(id));
export const RANK_GAIN = 0.15;
export const growth = (rank) => 1 + RANK_GAIN * (rank - 1);
export const pct = (v) => `${Math.round(v * 100)}%`;

// Con số lúc đánh. `k` nhân vào MỌI hệ số sát thương của chiêu; chủ chốt Hài Cốt Cộng Hưởng cộng luôn ở đây.
export function numsOf(p, skill) {
  const n = skill.nums(p.tree?.rank(skill.id) || 1);
  if (NODES[skill.id]?.branch === 'bone' && up(p, 'bone_key') && p.energy >= 50) n.k *= 1.3;
  return n;
}

// Điểm ngắm kéo về trong tầm và ra khỏi tường.
export function clampAim(g, p, aim, range) {
  const d = Math.hypot(aim.x - p.x, aim.z - p.z), k = Math.min(1, range / (d || 1));
  return nearestFree(g.dungeon, p.x + (aim.x - p.x) * k, p.z + (aim.z - p.z) * k);
}

// Chiều dài thông thoáng từ (x, z) theo hướng yaw: chiêu bay gãy ở tường, không xuyên sang phòng bên.
export function reach(g, x, z, yaw, length) {
  while (length > 0.5 && !lineClear(g.dungeon, x, z, x + Math.sin(yaw) * length, z + Math.cos(yaw) * length, 0.1)) length -= 0.5;
  return length;
}

// Lôi quái thường về phía (x, z), dừng khi còn cách `gap` mét.
export function tug(m, x, z, limit, gap) {
  if (m.heavy || !m.alive) return;
  const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), step = Math.min(limit, d - gap);
  if (step > 0) m.shove?.((dx / d) * step, (dz / d) * step);
}

// Cộng khiên, không vượt `cap`. Khiên cũ hết hạn thì tính lại từ đầu.
export function ward(g, p, amount, cap, seconds) {
  const fresh = !(p.shield > 0) || g.time >= p.shieldUntil;
  p.shield = Math.round(Math.min(cap, (fresh ? 0 : p.shield) + amount));
  p.shieldUntil = g.time + seconds;
  g.combat.after(seconds, () => { if (g.time >= p.shieldUntil) p.shield = 0; });
  if (!fresh) return;
  g.audio.play('shield', p);
  g.effects.ward(p, { color: SOUL, valid: () => p.alive && p.shield > 0 && g.time < p.shieldUntil });
}
