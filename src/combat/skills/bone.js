import { dist } from '../../entities/actor.js';
import { lineClear, moveCircle } from '../../world/pathfinding.js';
import { inShape } from '../shapes.js';
import { BONE, SOUL, SOUL_DEEP, ash, clampAim, glint, growth, has, later, numsOf, pct, smite, smoke, up, ward, windUp } from './shared.js';

const SHIELD_TIME = 6;

// Đánh mọi quái trong vùng; `onHit(m)` chỉ gọi cho con thật sự mất máu. Quái trong `spared` được bỏ qua, trúng rồi thì thêm vào.
function strike(g, p, shape, mult, opts, onHit, spared) {
  for (const m of g.enemies()) {
    if (!m.alive || spared?.has(m) || !inShape(shape, m.x, m.z, m.r) || !smite(g, p, m, mult, opts)) continue;
    spared?.add(m);
    onHit?.(m);
  }
}

// Thưởng theo quái trúng: mỗi con tính một lần cho cả lượt tung, tối đa `limit` con.
function perFoe(limit, fn) {
  const seen = new Set();
  return (m) => {
    if (seen.size >= limit || seen.has(m)) return;
    seen.add(m);
    fn();
  };
}

const refund = (p, amount) => { p.energy = Math.min(p.maxEnergy, p.energy + amount); };

// ---- Quét Hái
function reap(g, p, radius, mult, opts, onHit) {
  const { x, z, yaw } = p;
  g.effects.slash(x, z, yaw, { radius, arc: Math.PI * 2, color: SOUL, duration: 0.36 });
  g.effects.slash(x, z, yaw + 2.4, { radius: radius * 0.72, arc: 4.6, color: SOUL_DEEP, duration: 0.46 });
  g.effects.shockwave(x, z, { radius: radius * 1.08, color: SOUL_DEEP, duration: 0.42 });
  g.particles.emit({ x, y: 0.8, z, count: 30, color: SOUL, color2: 0x06382c, radius: radius * 0.6, spread: 1, speed: 5, drag: 3, size: 0.15, life: 0.6 });
  g.camera.shake(0.24);
  strike(g, p, { type: 'circle', x, z, radius }, mult, opts, onHit);
  later(g, p, 0.1, () => {
    g.decals?.add(x, z, { kind: 'crack', radius: radius * 0.6, color: SOUL_DEEP, life: 2.4, yaw });
    g.debris?.burst(x, 0.2, z, { kind: 'stone', count: 6, speed: 4, up: 3.5, color: 0x6b645a });
    ash(g, x, z, radius * 0.8, SOUL_DEEP, 14);
  });
}

function cleave(g, p) {
  const { k } = numsOf(p, CLEAVE);
  g.audio.play('cleave', p);
  const pull = has(p, 'cleave_pull'), windup = pull ? 0.24 : 0.18, wide = up(p, 'cleave_wide') ? 1.25 : 1;
  const onHit = up(p, 'cleave_reap') ? perFoe(6, () => refund(p, 2)) : null;
  const winding = windUp(g, p, ['spin', windup, 0.3, 'cleave'], { radius: pull ? 5 : 2.6, color: SOUL, color2: 0x06382c }, () => {
    reap(g, p, 4.2 * wide, 1.9 * k, { knock: pull ? 0.2 : 0.7, launch: 5 }, onHit);
    if (!has(p, 'cleave_double')) return;
    later(g, p, 0.08, () => g.audio.play('cleave', p)); // tiếng gió lên đỉnh đúng lúc vòng hai chém
    later(g, p, 0.25, () => reap(g, p, 6.3 * wide, 1.3 * k, { knock: 1.8, launch: 6.5 }, onHit));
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
        if (smite(g, p, m, mult, { knock: 1.1, slow: 2.5, color: 0xcfd8c8, launch: 5.5 + i })) onHit?.(m);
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
    const shield = has(p, 'nova_shield'), brand = up(p, 'nova_brand'), book = p.book?.nova;
    const hasten = up(p, 'nova_tempo') && book ? perFoe(6, () => { book.cd = Math.max(0, book.cd - 0.5); }) : null;
    const onHit = (m) => {
      if (shield) ward(g, p, p.maxHp * 0.05, p.maxHp * 0.4, SHIELD_TIME);
      if (brand) g.combat.expose(m, 'nova', 0.15, 3);
      hasten?.(m);
    };
    eruption(g, p, x, z, 2.4 * k, twice ? 0.85 : 1.6, onHit);
    if (twice) later(g, p, 0.8, () => eruption(g, p, x, z, 1.6 * k, 1.6, onHit));
  });
}

// ---- Thương Xương
const SPEAR_LENGTH = 13, SPEAR_WIDTH = 1.4, SPEAR_MULT = 1.7, SHARDS = [-0.55, 0, 0.55];

// Thương gãy ở tường, không xuyên sang phòng bên.
function reach(g, x, z, yaw, length) {
  while (length > 0.5 && !lineClear(g.dungeon, x, z, x + Math.sin(yaw) * length, z + Math.cos(yaw) * length, 0.1)) length -= 0.5;
  return length;
}

function lance(g, p, line, mult, onHit, spared) {
  const { x, z, yaw, length, width } = line, dx = Math.sin(yaw), dz = Math.cos(yaw), full = width === SPEAR_WIDTH;
  const duration = full ? 0.22 : 0.18; // sát thương tính ngay lúc phóng nên thương phải bay nhanh
  g.boneFx.spear(x, z, yaw, { length, width, duration });
  g.particles.emit({ x: x + dx, y: 1, z: z + dz, count: full ? 26 : 8, color: SOUL, color2: 0x06382c, dir: [dx, 0.05, dz], spread: 0.18, speed: 15, drag: 2.5, size: 0.14, life: 0.45 });
  strike(g, p, line, mult, { knock: full ? 0.5 : 0.2, color: 0xcfd8c8, launch: full ? 3.5 : 2.5 }, onHit, spared);
  // Dư chấn: mũi thương vỡ ở cuối đường, bụi xương rơi dọc theo.
  later(g, p, duration, () => {
    const ex = x + dx * length, ez = z + dz * length;
    g.debris?.burst(ex, 0.8, ez, { kind: 'bone', count: full ? 7 : 3, speed: 4, up: 3, color: BONE });
    if (!full) return;
    g.effects.shockwave(ex, ez, { radius: 1.6, color: SOUL_DEEP, duration: 0.3 });
    g.decals?.add(ex, ez, { kind: 'crack', radius: 1.3, color: SOUL_DEEP, life: 2.4, yaw });
    for (const t of [0.35, 0.7]) ash(g, x + dx * length * t, z + dz * length * t, 0.7, SOUL_DEEP, 6);
  });
}

function spear(g, p) {
  const mult = SPEAR_MULT * numsOf(p, SPEAR).k;
  windUp(g, p, ['attack', 0.16, 0.24, 'attack2'], { radius: 1.8, color: SOUL, color2: 0x06382c }, () => {
    const { x, z, yaw } = p, dx = Math.sin(yaw), dz = Math.cos(yaw), length = reach(g, x, z, yaw, SPEAR_LENGTH);
    let first = null, best = Infinity;
    const nearest = (m) => {
      const along = (m.x - x) * dx + (m.z - z) * dz;
      if (along < best) { best = along; first = m; }
    };
    g.audio.play('boneSpear', p);
    glint(g, x + dx, 1.1, z + dz, SOUL, 1.4);
    g.camera.shake(0.18);
    lance(g, p, { type: 'line', x, z, yaw, length, width: SPEAR_WIDTH }, mult, nearest);
    if (first && up(p, 'spear_split')) {
      const at = { x: first.x, z: first.z }, hit = new Set([first]); // mỗi quái ăn tối đa một mảnh
      later(g, p, 0.08, () => {
        g.audio.play('bone', { ...at, volume: 0.45 });
        g.debris?.burst(at.x, 1, at.z, { kind: 'bone', count: 6, speed: 5, up: 3, color: BONE });
        for (const turn of SHARDS) {
          const a = yaw + turn;
          lance(g, p, { type: 'line', ...at, yaw: a, length: reach(g, at.x, at.z, a, 6), width: 0.9 }, mult * 0.4, null, hit);
        }
      });
    }
    if (up(p, 'spear_echo')) {
      later(g, p, 0.35, () => {
        const ex = x + dx * length, ez = z + dz * length;
        g.audio.play('boneSpear', { x: ex, z: ez, volume: 0.6 });
        lance(g, p, { type: 'line', x: ex, z: ez, yaw: yaw + Math.PI, length, width: SPEAR_WIDTH }, mult * 0.6);
      });
    }
  });
}

// ---- Ngục Xương
const PRISON_RADIUS = 3.2, PRISON_HOLD = 2.5, PRISON_MULT = 1.2, PRISON_RANGE = 11;

function prison(g, p, aim) {
  const { k } = numsOf(p, PRISON), { x, z } = clampAim(g, p, aim, PRISON_RANGE);
  const area = { type: 'circle', x, z, radius: PRISON_RADIUS };
  g.audio.play('charge', { x: p.x, z: p.z, volume: 0.5 });
  windUp(g, p, ['cast', 0.26, 0.34, 'attack3'], { radius: 2.6, color: SOUL, color2: 0x06382c }, () => {
    const crush = up(p, 'prison_crush'), frail = up(p, 'prison_frail');
    g.boneFx.cage(x, z, { radius: PRISON_RADIUS, duration: PRISON_HOLD });
    g.effects.shockwave(x, z, { radius: PRISON_RADIUS * 1.2, color: SOUL_DEEP, duration: 0.4 });
    g.particles.emit({ x, y: 0.2, z, count: 34, color: BONE, color2: 0x5c5340, radius: PRISON_RADIUS, spread: 0.5, dir: [0, 1, 0], speed: 6, gravity: 13, drag: 1, size: 0.15, life: 0.8, blend: 'normal' });
    g.decals?.add(x, z, { kind: 'crack', radius: PRISON_RADIUS * 1.15, color: SOUL_DEEP, life: 4.5, yaw: p.yaw });
    g.lighting.flash(x, 2, z, SOUL, 18, 0.4);
    g.audio.play('boneCage', { x, z });
    g.camera.shake(0.3);
    // Giữ và đánh dấu sau đòn: chí mạng ghi đè stunUntil bằng 0,4 giây.
    strike(g, p, area, PRISON_MULT * k, { color: 0xcfd8c8 }, (m) => {
      if (!m.alive) return;
      g.combat.hold(m, PRISON_HOLD);
      if (frail) g.combat.expose(m, 'prison', 0.2, PRISON_HOLD);
    });
    later(g, p, PRISON_HOLD, () => {
      g.debris?.burst(x, 0.8, z, { kind: 'bone', count: crush ? 18 : 10, speed: 4.5, up: 3, color: BONE });
      g.audio.play('bone', { x, z, volume: crush ? 1 : 0.4 });
      ash(g, x, z, PRISON_RADIUS, SOUL_DEEP, 18);
      if (!crush) return;
      g.effects.boneSpikes(x, z, { radius: PRISON_RADIUS, duration: 0.7 });
      g.effects.shockwave(x, z, { radius: PRISON_RADIUS * 1.5, color: SOUL, duration: 0.4 });
      smoke(g, x, z, PRISON_RADIUS * 0.7, 0x24453a, 10);
      g.camera.shake(0.45);
      strike(g, p, area, 1.8 * k, { color: 0xcfd8c8, launch: 6 });
    });
  });
}

// ---- Hồn Xương
const SPIRIT_RANGE = 14, SPIRIT_RADIUS = 3, SPIRIT_MULT = 4.2, SPIRIT_FLIGHT = 0.6;

function wail(g, p, { x, z }, mult, onHit) {
  g.effects.shockwave(x, z, { radius: SPIRIT_RADIUS * 1.2, color: SOUL, duration: 0.45 });
  g.effects.boneSpikes(x, z, { radius: SPIRIT_RADIUS * 0.8, duration: 0.8 });
  glint(g, x, 1.1, z, SOUL, 2.4);
  g.particles.emit({ x, y: 1, z, count: 44, color: SOUL, color2: 0x06382c, radius: 0.5, spread: 1, speed: 8, up: 2, drag: 2.6, size: 0.16, life: 0.8 });
  g.lighting.flash(x, 2, z, SOUL, 28, 0.45);
  g.debris?.burst(x, 0.8, z, { kind: 'bone', count: 12, speed: 5.5, up: 5, color: BONE });
  g.audio.play('explosion', { x, z, volume: 0.55 });
  g.camera.shake(0.45);
  strike(g, p, { type: 'circle', x, z, radius: SPIRIT_RADIUS }, mult, { knock: 1, color: 0xcfd8c8, launch: 6.5 }, onHit);
  later(g, p, 0.2, () => {
    g.decals?.add(x, z, { kind: 'crack', radius: SPIRIT_RADIUS, color: SOUL_DEEP, life: 5, yaw: p.yaw });
    smoke(g, x, z, SPIRIT_RADIUS * 0.6, 0x24453a, 10);
    ash(g, x, z, SPIRIT_RADIUS, SOUL_DEEP, 20);
  });
}

function spirit(g, p, aim) {
  const targets = g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) < SPIRIT_RANGE)
    .sort((a, b) => dist(a, aim) - dist(b, aim));
  if (!targets.length) return 'Không có mục tiêu trong tầm';
  const { k } = numsOf(p, SPIRIT), twin = up(p, 'spirit_twin'), mult = SPIRIT_MULT * k * (twin ? 0.6 : 1);
  const onHit = up(p, 'spirit_feed') ? perFoe(6, () => refund(p, 5)) : null;
  g.audio.play('novaCharge', p);
  windUp(g, p, ['cast', 0.32, 0.4, 'drain'], { radius: 3, color: SOUL, color2: 0x06382c }, () => {
    const launch = (to) => {
      const from = { x: p.x, z: p.z };
      g.boneFx.spirit(from, to, { duration: SPIRIT_FLIGHT });
      g.audio.play('spirit', from);
      glint(g, from.x, 1.3, from.z, SOUL, 1.6);
      // Mục tiêu chết giữa đường thì xác vẫn nằm đó quá 3 giây nên tọa độ còn đúng.
      later(g, p, SPIRIT_FLIGHT, () => wail(g, p, to, mult, onHit));
    };
    // Mục tiêu có thể vừa bị hạ trong lúc lấy đà.
    const alive = targets.filter((m) => m.alive), first = alive[0] ?? targets[0];
    g.camera.shake(0.15);
    launch(first);
    if (twin) later(g, p, 0.15, () => launch(alive[1] ?? first));
  });
  return null;
}

// ---- Bão Xương
const STORM_STEP = 0.5, STORM_BEATS = 16, STORM_RADIUS = 5, STORM_MULT = 0.6, STORM_FEAST = 5;

function bonestorm(g, p) {
  const mult = STORM_MULT * numsOf(p, BONESTORM).k;
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.45, 0.4, 'meteor'], { radius: STORM_RADIUS, color: SOUL, color2: 0x06382c }, () => {
    const map = g.dungeon, start = g.time, guard = up(p, 'bonestorm_guard');
    let beats = STORM_BEATS, appetite = up(p, 'bonestorm_feed') ? STORM_FEAST : 0;
    // Đếm nhịp thay vì so giờ để trễ khung không nuốt mất nhịp cuối.
    const ends = () => start + beats * STORM_STEP;
    g.boneFx.cyclone(p, {
      radius: STORM_RADIUS, duration: ends() - start + appetite,
      valid: () => p.alive && g.dungeon === map && g.time < ends(),
    });
    g.effects.shockwave(p.x, p.z, { radius: STORM_RADIUS * 1.3, color: SOUL, duration: 0.5 });
    g.lighting.flash(p.x, 2, p.z, SOUL, 30, 0.6);
    g.debris?.burst(p.x, 0.4, p.z, { kind: 'bone', count: 14, speed: 6, up: 5, color: BONE });
    g.decals?.add(p.x, p.z, { kind: 'rune', radius: STORM_RADIUS, color: SOUL, life: 1.6, yaw: p.yaw });
    g.audio.play('boneStorm', p);
    g.camera.shake(0.5);
    // Gia hạn từng nhịp: lốc dừng vì bất cứ lý do gì thì giáp tự hết theo.
    const brace = () => { if (guard) p.guardUntil = g.time + STORM_STEP + 0.1; };
    const fade = () => {
      const { x, z } = p;
      if (guard) p.guardUntil = g.time;
      g.effects.shockwave(x, z, { radius: STORM_RADIUS * 1.2, color: SOUL_DEEP, duration: 0.6 });
      g.debris?.burst(x, 1.2, z, { kind: 'bone', count: 20, speed: 7, up: 2.5, color: BONE });
      g.audio.play('bone', { x, z, volume: 0.6 });
      smoke(g, x, z, STORM_RADIUS * 0.7, 0x24453a, 16);
      ash(g, x, z, STORM_RADIUS, SOUL_DEEP, 30);
    };
    const beat = (i) => later(g, p, start + i * STORM_STEP - g.time, () => {
      const { x, z } = p;
      strike(g, p, { type: 'circle', x, z, radius: STORM_RADIUS }, mult, { color: 0xcfd8c8 });
      if (appetite) {
        const eaten = g.corpses.take(x, z, STORM_RADIUS, appetite);
        appetite -= eaten.length;
        beats += eaten.length / STORM_STEP;
        for (const c of eaten) {
          glint(g, c.x, 0.6, c.z, SOUL, 1.2);
          g.debris?.burst(c.x, 0.3, c.z, { kind: 'bone', count: 5, speed: 3, up: 6, color: BONE });
        }
      }
      g.particles.emit({ x, y: 0.6, z, count: 14, color: BONE, color2: 0x5c5340, radius: STORM_RADIUS * 0.8, spread: 0.8, speed: 4, up: 2.5, gravity: 7, drag: 1.5, size: 0.14, life: 0.7, blend: 'normal' });
      g.camera.shake(0.12);
      if (i % 4 === 0) g.decals?.add(x, z, { kind: 'crack', radius: STORM_RADIUS * 0.7, color: SOUL_DEEP, life: 2.4, yaw: i });
      if (i >= beats) return fade();
      if (i % 5 === 0 && beats - i > 3) g.audio.play('boneStorm', p); // tiếng dài 3,4 giây, lốc dài hơn nhiều
      brace();
      beat(i + 1);
    });
    brace();
    beat(1);
  });
}

const CLEAVE = { id: 'cleave', name: 'Quét Hái', cost: 18, cooldown: 0.8, nums: (r) => ({ k: growth(r) }), cast: cleave,
  desc: ({ k }) => `Xoay lưỡi hái một vòng, gây ${pct(1.9 * k)} sát thương và hất tung kẻ địch xung quanh.` };
const NOVA = { id: 'nova', name: 'Tân Tinh Xương', cost: 32, cooldown: 6, nums: (r) => ({ k: growth(r) }), cast: nova,
  desc: ({ k }) => `Ba vành gai xương trồi lên lan ra, gây ${pct(2.4 * k)} sát thương, hất tung và làm chậm 2,5 giây.` };
const SPEAR = { id: 'spear', name: 'Thương Xương', cost: 20, cooldown: 0.6, nums: (r) => ({ k: growth(r) }), cast: spear,
  desc: ({ k }) => `Phóng ngọn thương xuyên mọi kẻ địch trên đường dài ${SPEAR_LENGTH} mét, gây ${pct(SPEAR_MULT * k)} sát thương. Tường chặn được thương.` };
const PRISON = { id: 'prison', name: 'Ngục Xương', cost: 24, cooldown: 10, nums: (r) => ({ k: growth(r) }), cast: prison,
  desc: ({ k }) => `Dựng ngục xương tại con trỏ, gây ${pct(PRISON_MULT * k)} sát thương và giữ chân 2,5 giây. Tinh anh và boss chỉ bị chậm.` };
const SPIRIT = { id: 'spirit', name: 'Hồn Xương', cost: 40, cooldown: 9, nums: (r) => ({ k: growth(r) }), cast: spirit,
  desc: ({ k }) => `Thả hồn đuổi kẻ địch gần con trỏ nhất trong ${SPIRIT_RANGE} mét, nổ ${pct(SPIRIT_MULT * k)} sát thương trong ${SPIRIT_RADIUS} mét.` };
const BONESTORM = { id: 'bonestorm', name: 'Bão Xương', cost: 50, cooldown: 28, nums: (r) => ({ k: growth(r) }), cast: bonestorm,
  desc: ({ k }) => `Chiêu cuối. Lốc xương quanh người ${STORM_BEATS * STORM_STEP} giây, gây ${pct(STORM_MULT * k)} sát thương mỗi nửa giây trong ${STORM_RADIUS} mét.` };

export const BONE_SKILLS = [CLEAVE, SPEAR, NOVA, PRISON, SPIRIT, BONESTORM];
