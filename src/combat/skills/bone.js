import { dist } from '../../entities/actor.js';
import { lineClear, moveCircle, nearestFree } from '../../world/pathfinding.js';
import { inShape } from '../shapes.js';
import { BONE, SOUL, SOUL_DEEP, ash, clampAim, glint, growth, has, later, numsOf, pct, reach, smite, smoke, tug, up, ward, windUp } from './shared.js';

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
    // Đất bị lưỡi hái cày một vòng: ba vết nứt nối nhau quanh chỗ đứng.
    for (let i = 0; i < 3; i++) g.decals?.add(x + Math.sin(yaw + i * 2.09) * radius * 0.5, z + Math.cos(yaw + i * 2.09) * radius * 0.5, { kind: 'crack', radius: radius * 0.44, color: SOUL_DEEP, life: 7 - i * 0.4, yaw: yaw + i * 1.7 });
    g.debris?.burst(x, 0.2, z, { kind: 'stone', count: 6, speed: 4, up: 3.5, color: 0x6b645a });
    ash(g, x, z, radius * 0.8, SOUL_DEEP, 14);
  });
}

function cleave(g, p) {
  const { k } = numsOf(p, CLEAVE);
  g.audio.play('cleave', p);
  const pull = has(p, 'cleave_pull'), windup = pull ? 0.24 : 0.18, wide = up(p, 'cleave_wide') ? 1.2 : 1;
  const onHit = up(p, 'cleave_reap') ? perFoe(6, () => refund(p, 2)) : null;
  const winding = windUp(g, p, ['spin', windup, 0.3, 'cleave'], { radius: pull ? 5 : 2.6, color: SOUL, color2: 0x06382c, style: 'tip' }, () => {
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
const MEND = 0.25; // Tân Tinh vá xương cho lính của mình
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
  for (const o of g.minions?.active ?? []) {
    if (!o.alive || dist(o, { x, z }) > 6.6) continue;
    o.hp = Math.min(o.maxHp, o.hp + o.maxHp * MEND);
    glint(g, o.x, 1, o.z, SOUL, 1.2);
  }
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
const SPEAR_LENGTH = 13, SPEAR_WIDTH = 3.8, SPEAR_MULT = 2, SHARDS = [-0.55, 0, 0.55], PIN = 0.6;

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
    for (const [t, radius] of [[0.3, 1.25], [0.65, 1.5], [1, 2]]) g.decals?.add(x + dx * length * t, z + dz * length * t, { kind: 'crack', radius, color: SOUL_DEEP, life: 7, yaw: yaw + t * 5 });
    for (const t of [0.35, 0.7]) ash(g, x + dx * length * t, z + dz * length * t, 0.7, SOUL_DEEP, 6);
  });
}

function spear(g, p) {
  const mult = SPEAR_MULT * numsOf(p, SPEAR).k;
  windUp(g, p, ['attack', 0.16, 0.24, 'attack2'], { radius: 1.8, color: SOUL, color2: 0x06382c, style: 'tip' }, () => {
    const { x, z, yaw } = p, dx = Math.sin(yaw), dz = Math.cos(yaw), length = reach(g, x, z, yaw, SPEAR_LENGTH);
    let first = null, best = Infinity;
    const hook = has(p, 'spear_hook');
    const nearest = (m) => {
      if (m.alive && m.weakUntil > g.time) g.combat.hold(m, PIN); // Suy Kiệt: thương ghim xuống đất
      if (hook) tug(m, x, z, SPEAR_LENGTH, 2);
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

// Ngục dựng xong tại (x, z). `tomb`: số ngục còn được mọc thêm của Mộ Nối Mộ, chung cho cả lần tung.
function entomb(g, p, x, z, k, tomb) {
  const crush = up(p, 'prison_crush'), frail = up(p, 'prison_frail'), area = { type: 'circle', x, z, radius: PRISON_RADIUS };
  g.boneFx.cage(x, z, { radius: PRISON_RADIUS, duration: PRISON_HOLD });
  g.effects.shockwave(x, z, { radius: PRISON_RADIUS * 1.2, color: SOUL_DEEP, duration: 0.4 });
  g.particles.emit({ x, y: 0.2, z, count: 34, color: BONE, color2: 0x5c5340, radius: PRISON_RADIUS, spread: 0.5, dir: [0, 1, 0], speed: 6, gravity: 13, drag: 1, size: 0.15, life: 0.8, blend: 'normal' });
  g.decals?.add(x, z, { kind: 'crack', radius: PRISON_RADIUS * 1.15, color: SOUL_DEEP, life: 4.5, yaw: p.yaw });
  g.lighting.flash(x, 2, z, SOUL, 18, 0.4);
  g.audio.play('boneCage', { x, z });
  g.camera.shake(0.3);
  // Dấu `cage` không cộng sát thương, chỉ để chiêu khác biết quái đang bị nhốt; đặt trước đòn để con chết ngay cũng tính.
  for (const m of g.enemies()) {
    if (!m.alive || m.invulnerable || !inShape(area, m.x, m.z, m.r)) continue;
    g.combat.expose(m, 'cage', 0, PRISON_HOLD);
    m.marks.cage.tomb = tomb;
  }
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
}

const spreadTomb = (g, p, m) => {
  const mark = m.marks?.cage, tomb = mark?.tomb;
  if (!(tomb?.left > 0) || mark.until <= g.time) return;
  tomb.left--;
  const { x, z } = m;
  later(g, p, 0.2, () => entomb(g, p, x, z, tomb.k, tomb));
};

function prison(g, p, aim) {
  const { k } = numsOf(p, PRISON), { x, z } = clampAim(g, p, aim, PRISON_RANGE);
  g.audio.play('charge', { x: p.x, z: p.z, volume: 0.5 });
  windUp(g, p, ['cast', 0.26, 0.34, 'attack3'], { radius: 2.6, color: SOUL, color2: 0x06382c, style: 'small' }, () => entomb(g, p, x, z, k, has(p, 'prison_tomb') ? { left: 2, k } : null));
}

// ---- Ngai Xương
const THRONE = { range: 11, time: 8, step: 0.6, mult: 0.7, reach: 10, guard: 4, twin: 0.6, slow: 1.5 };

// Gai nhắm con gần ngai nhất, tường chặn được; `spared` là con đã lãnh gai trong nhịp này.
function thorn(g, p, seat, mult, spared) {
  let foe = null, best = THRONE.reach;
  for (const m of g.enemies()) {
    const d = dist(m, seat) - m.r;
    if (m.alive && !m.invulnerable && m !== spared && d < best && lineClear(g.dungeon, seat.x, seat.z, m.x, m.z, 0.1)) { foe = m; best = d; }
  }
  if (!foe) return null;
  const length = Math.max(1, dist(foe, seat));
  g.boneFx.spear(seat.x, seat.z, Math.atan2(foe.x - seat.x, foe.z - seat.z), { length, width: 0.7, duration: length / 60 });
  smite(g, p, foe, mult, { knock: 0.15, color: 0xcfd8c8, slow: up(p, 'throne_pin') ? THRONE.slow : 0 });
  return foe;
}

function throne(g, p, aim) {
  const march = has(p, 'throne_march'), seat = march ? { x: p.x, z: p.z } : clampAim(g, p, aim, THRONE.range), mult = THRONE.mult * numsOf(p, SEAT).k;
  g.audio.play('charge', { x: p.x, z: p.z, volume: 0.6 });
  windUp(g, p, ['cast', 0.32, 0.36, 'attack3'], { radius: 2.8, color: SOUL, color2: 0x06382c, style: 'small' }, () => {
    const { x, z } = seat;
    g.audio.play('boneCage', seat);
    g.effects.shockwave(x, z, { radius: 3, color: SOUL_DEEP, duration: 0.45 });
    g.decals?.add(x, z, { kind: 'crack', radius: 2.6, color: SOUL_DEEP, life: march ? 3 : THRONE.time, yaw: p.yaw });
    g.debris?.burst(x, 0.3, z, { kind: 'bone', count: 12, speed: 4, up: 5, color: BONE });
    g.camera.shake(0.3);
    let beats = 0;
    const flow = g.combat.during(THRONE.time, (k, dt) => {
      if (march) { // trôi trễ sau lưng, không dính cứng vào người
        const pull = Math.min(1, dt * 4);
        seat.x += (p.x - Math.sin(p.yaw) * 1.7 - seat.x) * pull;
        seat.z += (p.z - Math.cos(p.yaw) * 1.7 - seat.z) * pull;
      }
      // Gia hạn từng khung: rời ngai là hết giáp. Không rút ngắn giáp của Bão Xương.
      if (dist(p, seat) <= THRONE.guard) p.guardUntil = Math.max(p.guardUntil ?? 0, g.time + 0.1);
      if (k * THRONE.time < (beats + 1) * THRONE.step) return;
      beats++;
      const first = thorn(g, p, seat, mult);
      if (!first) return;
      g.audio.play('boneSpear', { x: seat.x, z: seat.z, volume: 0.35 });
      if (up(p, 'throne_twin')) thorn(g, p, seat, mult * THRONE.twin, first);
    }, () => {
      g.debris?.burst(seat.x, 1, seat.z, { kind: 'bone', count: 18, speed: 5, up: 3, color: BONE });
      g.audio.play('bone', { x: seat.x, z: seat.z, volume: 0.5 });
      ash(g, seat.x, seat.z, 1.6, SOUL_DEEP, 16);
    });
    g.boneFx.throne(seat, { radius: THRONE.guard, duration: THRONE.time, valid: () => flow.on });
  });
}

// ---- Hồn Xương
const SPIRIT_RANGE = 14, SPIRIT_RADIUS = 3, SPIRIT_MULT = 6, SPIRIT_FLIGHT = 0.6, ROAM = { hops: 3, range: 8, share: 0.7 };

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
  windUp(g, p, ['cast', 0.32, 0.4, 'drain'], { radius: 3, color: SOUL, color2: 0x06382c, style: 'tip' }, () => {
    const roam = has(p, 'spirit_roam') ? new Set() : null;
    const launch = (to, from = { x: p.x, z: p.z }, power = mult, hops = ROAM.hops) => {
      g.boneFx.spirit(from, to, { duration: SPIRIT_FLIGHT });
      g.audio.play('spirit', from);
      glint(g, from.x, 1.3, from.z, SOUL, 1.6);
      // Mục tiêu chết giữa đường thì xác vẫn nằm đó quá 3 giây nên tọa độ còn đúng.
      later(g, p, SPIRIT_FLIGHT, () => {
        const at = { x: to.x, z: to.z };
        wail(g, p, at, power, onHit);
        if (!roam || !hops) return;
        // Hồn Vất Vưởng: tìm con gần nhất nằm ngoài vụ nổ vừa rồi mà chưa hồn nào ghé.
        roam.add(to);
        let next = null, best = ROAM.range;
        for (const m of g.enemies()) {
          const d = dist(m, at);
          if (m.alive && !m.invulnerable && !roam.has(m) && d > SPIRIT_RADIUS && d <= best) { next = m; best = d; }
        }
        if (!next) return;
        roam.add(next);
        launch(next, at, mult * ROAM.share, hops - 1);
      });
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
const JADE_BONE = 0x5fb596; // xương của lốc ngả ngọc để không lẫn với quái xương
const STORM_STEP = 0.5, STORM_BEATS = 16, STORM_RADIUS = 5, STORM_MULT = 1, STORM_FEAST = 5, EYE_RANGE = 11, EYE_PULL = 1;

function bonestorm(g, p, aim) {
  const eye = has(p, 'bonestorm_eye') ? clampAim(g, p, aim, EYE_RANGE) : p; // Mắt Bão: lốc đứng yên ở con trỏ
  const mult = STORM_MULT * numsOf(p, BONESTORM).k;
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.45, 0.4, 'meteor'], { radius: STORM_RADIUS, color: SOUL, color2: 0x06382c, style: 'tip' }, () => {
    const map = g.dungeon, start = g.time, guard = up(p, 'bonestorm_guard');
    let beats = STORM_BEATS, appetite = up(p, 'bonestorm_feed') ? STORM_FEAST : 0;
    // Đếm nhịp thay vì so giờ để trễ khung không nuốt mất nhịp cuối.
    const ends = () => start + beats * STORM_STEP;
    g.boneFx.cyclone(eye, {
      radius: STORM_RADIUS, duration: ends() - start + appetite,
      valid: () => p.alive && g.dungeon === map && g.time < ends(),
    });
    g.effects.shockwave(eye.x, eye.z, { radius: STORM_RADIUS * 1.3, color: SOUL, duration: 0.5 });
    g.lighting.flash(eye.x, 2, eye.z, SOUL, 30, 0.6);
    g.debris?.burst(eye.x, 0.4, eye.z, { kind: 'bone', count: 14, speed: 6, up: 5, color: JADE_BONE });
    g.audio.play('boneStorm', eye);
    g.camera.shake(0.5);
    // Gia hạn từng nhịp: lốc dừng vì bất cứ lý do gì thì giáp tự hết theo.
    const brace = () => { if (guard) p.guardUntil = g.time + STORM_STEP + 0.1; };
    const fade = () => {
      const { x, z } = eye;
      if (guard) p.guardUntil = g.time;
      g.effects.shockwave(x, z, { radius: STORM_RADIUS * 1.2, color: SOUL_DEEP, duration: 0.6 });
      g.debris?.burst(x, 1.2, z, { kind: 'bone', count: 20, speed: 7, up: 2.5, color: JADE_BONE });
      g.audio.play('bone', { x, z, volume: 0.6 });
      smoke(g, x, z, STORM_RADIUS * 0.7, 0x24453a, 16);
      ash(g, x, z, STORM_RADIUS, SOUL_DEEP, 30);
    };
    const beat = (i) => later(g, p, start + i * STORM_STEP - g.time, () => {
      const { x, z } = eye;
      strike(g, p, { type: 'circle', x, z, radius: STORM_RADIUS }, mult, { color: 0xcfd8c8 }, eye === p ? null : (m) => tug(m, x, z, EYE_PULL, 1.2));
      if (appetite) {
        const eaten = g.corpses.take(x, z, STORM_RADIUS, appetite);
        appetite -= eaten.length;
        beats += eaten.length / STORM_STEP;
        for (const c of eaten) {
          glint(g, c.x, 0.6, c.z, SOUL, 1.2);
          g.debris?.burst(c.x, 0.3, c.z, { kind: 'bone', count: 5, speed: 3, up: 6, color: BONE });
        }
      }
      g.particles.emit({ x, y: 0.6, z, count: 14, color: JADE_BONE, color2: 0x1c4a3c, radius: STORM_RADIUS * 0.8, spread: 0.8, speed: 4, up: 2.5, gravity: 7, drag: 1.5, size: 0.14, life: 0.7, blend: 'normal' });
      g.camera.shake(0.12);
      if (i % 4 === 0) g.decals?.add(x, z, { kind: 'crack', radius: STORM_RADIUS * 0.7, color: SOUL_DEEP, life: 2.4, yaw: i });
      if (i >= beats) return fade();
      if (i % 5 === 0 && beats - i > 3) g.audio.play('boneStorm', eye); // tiếng dài 3,4 giây, lốc dài hơn nhiều
      brace();
      beat(i + 1);
    });
    brace();
    beat(1);
  });
}

// ---- Rồng Xương
const DRAGON = { length: 20, width: 7, time: 1.5, mult: 9, slow: 3, back: 0.6, bodies: 6, tail: 3 };

// Một lượt bay từ (x, z): mũi quét đi đều, quái bị quét qua mới dính đòn.
function flight(g, p, { x, z, yaw, length }, mult, bodies, ride) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw), hit = new Set(), area = { type: 'line', x: x - sin * DRAGON.tail, z: z - cos * DRAGON.tail, yaw, width: DRAGON.width, length: 0 };
  const blow = { color: 0xcfd8c8, slow: DRAGON.slow, launch: 8, knock: 0.8 };
  let mark = 0, gone = 0;
  const flow = g.combat.during(DRAGON.time, (k, dt) => {
    const far = k * length;
    area.length = DRAGON.tail + far;
    strike(g, p, area, mult, blow, null, hit);
    if (ride && g.time < p.mistUntil) {
      if (p.dash?.time > 0) p.mistUntil = p.y = 0; // lướt là nhảy khỏi lưng rồng
      else {
        moveCircle(g.dungeon, p, sin * (far - gone), cos * (far - gone));
        p.yaw = yaw;
        p.y = Math.sin(k * Math.PI) * 2.2;
      }
    }
    gone = far;
    for (; mark < 6 && k >= (mark + 0.5) / 6; mark++) {
      const d = length * (mark + 0.5) / 6, side = (mark % 2 ? 1 : -1) * 1.6, sx = x + sin * d + cos * side, sz = z + cos * d - sin * side;
      g.effects.boneSpikes(sx, sz, { radius: 2.8, duration: 1.5 });
      g.effects.shockwave(sx, sz, { radius: 4, color: SOUL_DEEP, duration: 0.45 });
      g.decals?.add(sx, sz, { kind: 'crack', radius: 3.4, color: SOUL_DEEP, life: 6, yaw: yaw + mark });
      g.debris?.burst(sx, 0.4, sz, { kind: 'stone', count: 7, speed: 5, up: 6, color: 0x6b645a });
      g.lighting.flash(sx, 2.5, sz, SOUL, 30, 0.4);
      g.audio.play('bone', { x: sx, z: sz, volume: 0.6 });
      g.camera.shake(0.5);
      if (!bodies) continue;
      const at = nearestFree(g.dungeon, sx, sz);
      g.corpses.add(at.x, at.z);
    }
  }, () => {
    if (ride) p.y = 0;
    smoke(g, x + sin * length, z + cos * length, 3, 0x24453a, 16);
    ash(g, x + sin * length * 0.5, z + cos * length * 0.5, 5, SOUL_DEEP, 30);
  });
  g.boneFx.dragon(x, z, yaw, { length, width: DRAGON.width, duration: DRAGON.time, valid: () => flow.on });
  return flow;
}

function dragon(g, p, aim) {
  const { k } = numsOf(p, WYRM), yaw = Math.atan2(aim.x - p.x, aim.z - p.z); // chốt hướng ngay: `aim` là object sống
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.6, 0.5, 'meteor'], { radius: 6, color: SOUL, color2: 0x06382c, style: 'small' }, () => {
    const { x, z } = p, length = Math.max(4, reach(g, x, z, yaw, DRAGON.length)), ride = has(p, 'dragon_ride');
    glint(g, x, 1.6, z, SOUL, 3.6);
    g.effects.shockwave(x, z, { radius: 8, color: SOUL_DEEP, duration: 0.5 });
    g.boneFx.mark('rift', x, z, yaw, { duration: 2.6 });
    g.lighting.flash(x, 3, z, SOUL, 60, 0.9);
    g.postfx.pulse(0.5);
    g.combat.hitStop(0.08);
    g.camera.shake(0.8);
    g.audio.play('roar', p);
    if (ride) p.mistUntil = g.time + DRAGON.time;
    flight(g, p, { x, z, yaw, length }, DRAGON.mult * k, up(p, 'dragon_grave'), ride);
    if (!up(p, 'dragon_return')) return;
    later(g, p, DRAGON.time + 0.35, () => {
      g.audio.play('roar', { x: x + Math.sin(yaw) * length, z: z + Math.cos(yaw) * length, volume: 0.6 });
      flight(g, p, { x: x + Math.sin(yaw) * length, z: z + Math.cos(yaw) * length, yaw: yaw + Math.PI, length }, DRAGON.mult * DRAGON.back * k, false, false);
    });
  });
}

const CLEAVE = { id: 'cleave', name: 'Quét Hái', cost: 18, cooldown: 0.8, nums: (r) => ({ k: growth(r) }), cast: cleave,
  desc: ({ k }) => `Xoay lưỡi hái một vòng, gây ${pct(1.9 * k)} sát thương và hất tung kẻ địch xung quanh.` };
const NOVA = { id: 'nova', name: 'Tân Tinh Xương', cost: 32, cooldown: 6, nums: (r) => ({ k: growth(r) }), cast: nova,
  desc: ({ k }) => `Ba vành gai xương trồi lên lan ra, gây ${pct(2.4 * k)} sát thương, hất tung và làm chậm 2,5 giây. Lính của bạn đứng trong vùng nổ hồi ${pct(MEND)} máu.` };
const SPEAR = { id: 'spear', name: 'Thương Xương', cost: 14, cooldown: 0.6, nums: (r) => ({ k: growth(r) }), cast: spear,
  desc: ({ k }) => `Phóng ngọn thương xuyên mọi kẻ địch trên đường dài ${SPEAR_LENGTH} mét, gây ${pct(SPEAR_MULT * k)} sát thương. Tường chặn được thương. Quái đang Suy Kiệt bị ghim choáng 0,6 giây.` };
const PRISON = { id: 'prison', name: 'Ngục Xương', cost: 24, cooldown: 10, nums: (r) => ({ k: growth(r) }), cast: prison, onSlay: spreadTomb,
  desc: ({ k }) => `Dựng ngục xương tại con trỏ, gây ${pct(PRISON_MULT * k)} sát thương và giữ chân 2,5 giây. Tinh anh và boss chỉ bị chậm. Thiên Thạch rơi trúng quái trong ngục thì đau hơn hẳn.` };
const SEAT = { id: 'throne', name: 'Ngai Xương', cost: 35, cooldown: 16, nums: (r) => ({ k: growth(r) }), cast: throne,
  desc: ({ k }) => `Dựng Ngai Xương tại con trỏ ${THRONE.time} giây. Cứ 0,6 giây ngai bắn một gai vào kẻ địch gần nó nhất trong ${THRONE.reach} mét, gây ${pct(THRONE.mult * k)} sát thương. Đứng cách ngai không quá ${THRONE.guard} mét thì bạn chịu ít hơn 25% sát thương.` };
const SPIRIT = { id: 'spirit', name: 'Hồn Xương', cost: 40, cooldown: 9, nums: (r) => ({ k: growth(r) }), cast: spirit,
  desc: ({ k }) => `Thả hồn đuổi kẻ địch gần con trỏ nhất trong ${SPIRIT_RANGE} mét, nổ ${pct(SPIRIT_MULT * k)} sát thương trong ${SPIRIT_RADIUS} mét.` };
const BONESTORM = { id: 'bonestorm', name: 'Bão Xương', cost: 50, cooldown: 28, nums: (r) => ({ k: growth(r) }), cast: bonestorm,
  desc: ({ k }) => `Chiêu cuối. Lốc xương quanh người ${STORM_BEATS * STORM_STEP} giây, gây ${pct(STORM_MULT * k)} sát thương mỗi nửa giây trong ${STORM_RADIUS} mét.` };

const WYRM = { id: 'dragon', name: 'Rồng Xương', cost: 60, cooldown: 45, nums: (r) => ({ k: growth(r) }), cast: dragon,
  desc: ({ k }) => `Tuyệt kỹ. Rồng Xương bay sát đất một đường dài ${DRAGON.length} mét, rộng ${DRAGON.width} mét, gây ${pct(DRAGON.mult * k)} sát thương, hất tung và làm chậm ${DRAGON.slow} giây. Tường chặn được rồng.` };

export const BONE_SKILLS = [CLEAVE, SPEAR, NOVA, PRISON, SEAT, SPIRIT, BONESTORM, WYRM];
