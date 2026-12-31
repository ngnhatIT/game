import { dist, yawTo } from '../../entities/actor.js';
import { moveCircle, nearestFree } from '../../world/pathfinding.js';
import { CLAWS } from '../combo.js';
import { inShape } from '../shapes.js';
import { BLOOD, BONE, FIRE, ash, clampAim, glint, growth, has, later, numsOf, pct, reach, smite, smiteArea, smoke, up, ward, windUp } from './shared.js';

const REACH = 14; // tầm ngắm tối đa của chiêu đặt tại con trỏ
const NO_CORPSE = 'Không có xác nào gần con trỏ';
const GORE = 0x86100a; // vết trên đất: đủ đỏ để nằm trên tuyết và muối vẫn ra máu chứ không ra mực
// Máu đặc ngả rượu vang cho các chiêu đứng giữa bầy: BLOOD tươi trùng với màu báo đòn của quái.
const CLOT = 0x6a1026, CLOT_DEEP = 0x1c0309, CLOT_GLOW = 0xb01c34;

const gore = (g, x, z, count, radius, speed) => g.particles.emit({ x, y: 0.6, z, count, color: 0xa00a0a, color2: 0x240202, radius, spread: 1, speed, up: 3, gravity: 15, drag: 0.8, size: 0.2, life: 0.9, blend: 'normal' });

// Vệt lưỡi hái của nhánh Huyết Thi phải đỏ theo máu; `cool` trả màu ngọc khi nhịp vung đã xong, kể cả lúc bị ngắt.
const redden = (p) => { if (p.trail && !p.red) { p.trail.tint(CLOT_GLOW); p.steeped = p.act; } };
const cool = (g, p) => {
  if (!p.steeped || p.steeped === p.act) return;
  p.steeped = null;
  if (!p.red) p.trail.tint(p.gleam);
};

// ---- Hút Máu
const CURSED_SIP = 0.7, SIP = 0.35; // phần sát thương hóa thành máu; quái dính Nguyền Khuếch Đại chảy máu gấp đôi
const DRAIN_TICKS = 5, DRAIN_STEP = 0.22, DRAIN_TIME = DRAIN_TICKS * DRAIN_STEP;

function heartburst(g, p, { x, z }, k) {
  g.effects.shockwave(x, z, { radius: 3.2, color: CLOT, duration: 0.45 });
  glint(g, x, 1, z, CLOT_GLOW, 1.8);
  g.particles.emit({ x, y: 1, z, count: 46, color: 0xa00a0a, color2: 0x240202, radius: 0.4, spread: 1, speed: 8, up: 3, gravity: 15, drag: 0.8, size: 0.22, life: 0.9, blend: 'normal' });
  g.decals?.add(x, z, { kind: 'blood', radius: 2.6, color: GORE, life: 7, yaw: g.rng.next() * 6.28 });
  g.audio.play('explosion', { x, z, volume: 0.45 });
  g.camera.shake(0.3);
  smiteArea(g, p, x, z, 3, 1.5 * k, { knock: 0.5, launch: 5 });
}

function drain(g, p, aim) {
  const targets = g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) < 11)
    .sort((a, b) => dist(a, aim) - dist(b, aim)).slice(0, up(p, 'drain_wide') ? 8 : 5);
  if (!targets.length) return 'Không có mục tiêu trong tầm';
  const { k } = numsOf(p, DRAIN);
  windUp(g, p, ['cast', 0.26, 0.5, 'drain'], { radius: 3, color: CLOT, color2: CLOT_DEEP, style: 'tip' }, () => {
    g.audio.play('drain', p);
    g.lighting.flash(p.x, 2, p.z, 0xb04a50, 12, DRAIN_TIME);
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
      g.bloodFx.vein(m, to, { duration: DRAIN_TIME });
      // Máu rỏ dọc đường hút và đọng dưới chân nạn nhân.
      for (const [t, radius] of [[0, 1.6], [0.35, 1.15], [0.7, 0.8]]) g.decals?.add(m.x + (to.x - m.x) * t, m.z + (to.z - m.z) * t, { kind: 'blood', radius, color: GORE, life: 8, yaw: m.x + t * 9 });
      g.particles.emit({ x: m.x, y: 1.1, z: m.z, count: 12, color: 0x9a0a0a, color2: 0x200202, spread: 1, speed: 4, gravity: 12, size: 0.17, life: 0.6, blend: 'normal' });
    }
    const popDead = () => {
      if (hearts) for (const m of hearts) if (!m.alive) { hearts.delete(m); heartburst(g, p, m, k); }
    };
    for (let i = 0; i < DRAIN_TICKS; i++) {
      later(g, p, i * DRAIN_STEP, () => {
        let gained = 0;
        for (const { m, mult } of links) gained += g.combat.hitEnemy(m, p, mult) * (g.combat.marked(m, 'amplify') ? CURSED_SIP : SIP);
        if (gained) {
          const spare = gained - (p.maxHp - p.hp);
          g.combat.heal(p, gained);
          // Trần không được thấp hơn lá chắn đang có, nếu không sẽ gọt mất khiên của Tân Tinh Xương.
          if (spare >= 1 && up(p, 'drain_ward')) ward(g, p, spare, Math.max(p.maxHp * 0.25, p.shield || 0), 6);
          glint(g, p.x, 1.25, p.z, CLOT, 1);
        }
        popDead();
      });
    }
    later(g, p, DRAIN_TIME, () => {
      // Dư chấn: máu thừa trào khỏi người thành khói đặc.
      smoke(g, p.x, p.z, 1, 0x3a1018, 9);
      gore(g, p.x, p.z, 16, 0.4, 4);
      if (hearts) for (const m of hearts) heartburst(g, p, m, k);
    });
  });
  return null;
}

// ---- Nổ Xác
const BURST_HIT = 2, BURST_RADIUS = 3.5, ROT_RADIUS = 3, SWELL = 0.13, SELF_TOLL = 0.06;

function blast(g, p, { x, z }, radius, mult) {
  g.bloodFx.corpseBlast(x, z, { radius, force: true });
  // Xác phồng lên rồi mới nổ.
  later(g, p, SWELL, () => {
    g.effects.shockwave(x, z, { radius: radius * 1.1, color: CLOT, duration: 0.45 });
    glint(g, x, 0.9, z, 0xff7a3a, 2.6);
    g.lighting.flash(x, 1.4, z, 0xff7a4a, 26, 0.25);
    gore(g, x, z, 34, 0.5, 8);
    g.debris?.burst(x, 0.4, z, { kind: 'bone', count: 9, speed: 5, up: 5, color: 0xcdb79a });
    g.decals?.add(x, z, { kind: 'blood', radius: radius * 0.75, color: GORE, life: 7, yaw: g.rng.next() * 6.28 });
    g.audio.play('corpseBlast', { x, z });
    g.camera.shake(0.26);
    smiteArea(g, p, x, z, radius, mult, { launch: 4 });
  });
  later(g, p, 0.25, () => smoke(g, x, z, radius * 0.4, 0x3a1614, 6));
}

function burst(g, p, aim) {
  const chain = up(p, 'burst_chain'), range = chain ? 6 : 4, at = clampAim(g, p, aim, REACH);
  const own = !g.corpses.near(at.x, at.z, range), toll = p.maxHp * SELF_TOLL;
  if (own && !has(p, 'burst_self')) return NO_CORPSE;
  if (own && p.hp <= toll + 1) return 'Không đủ máu để nặn xác';
  const { k } = numsOf(p, BURST);
  windUp(g, p, ['attack', 0.14, 0.2, 'attack2'], { radius: 1.8, color: CLOT, color2: CLOT_DEEP, style: 'tip' }, () => {
    // Lấy hết xác một lượt: xác mới sinh ra vì nổ không bao giờ nổ theo.
    const bodies = g.corpses.take(at.x, at.z, range, chain ? 5 : 2);
    if (own && !bodies.length && p.hp > toll + 1) {
      p.hp -= toll;
      g.effects.beam(p, at, { color: BLOOD, duration: 0.3, width: 0.8 });
      bodies.push(at);
    }
    bodies.forEach((c, i) => later(g, p, i * 0.07, () => blast(g, p, c, BURST_RADIUS, BURST_HIT * k)));
    if (bodies.length && up(p, 'burst_rot')) rot(g, p, bodies, k);
  });
  redden(p);
  return null;
}

// Các vũng của một lần tung tính chung: đứng giữa hai vũng vẫn chỉ ăn một nhịp.
function rot(g, p, pools, k) {
  for (const { x, z } of pools) {
    g.bloodFx.rot(x, z, { radius: ROT_RADIUS, duration: 3 });
    g.decals?.add(x, z, { kind: 'blood', radius: ROT_RADIUS, color: 0x2c3008, life: 4, yaw: x });
  }
  const inside = (m) => pools.some((c) => dist(c, m) <= ROT_RADIUS + m.r);
  for (let i = 1; i <= 6; i++) later(g, p, i * 0.5, () => { for (const m of g.enemies()) if (m.alive && inside(m)) smite(g, p, m, 0.25 * k, { color: 0x5a6a10 }); });
}

// ---- Tua Tử Thi
const TENDRIL_HIT = 0.8, TENDRIL_RADIUS = 7, TENDRIL_STUN = 1.5, CORPSE_REACH = 5;

function tendrils(g, p, aim) {
  const at = clampAim(g, p, aim, REACH);
  const self = has(p, 'tendrils_self');
  if (!self && !g.corpses.near(at.x, at.z, CORPSE_REACH)) return NO_CORPSE;
  const { k } = numsOf(p, TENDRILS);
  windUp(g, p, ['cast', 0.26, 0.34, 'drain'], { radius: 2.6, color: CLOT, color2: CLOT_DEEP, style: 'small' }, () => {
    const [body] = self ? [{ x: p.x, z: p.z }] : g.corpses.take(at.x, at.z, CORPSE_REACH, 1);
    if (!body) return;
    const { x, z } = body, area = { type: 'circle', x, z, radius: TENDRIL_RADIUS }, caught = [];
    let count = 0;
    g.bloodFx.tendrils(x, z, { radius: TENDRIL_RADIUS, duration: 1.1 });
    for (let i = 0; i < 5; i++) g.debris?.burst(x + Math.sin(i * 1.26) * 4.6, 0.2, z + Math.cos(i * 1.26) * 4.6, { kind: 'stone', count: 3, speed: 2.5, up: 5, color: 0x54463e }); // rễ thịt đội đất mà lên
    glint(g, x, 0.8, z, CLOT_GLOW, 1.6);
    gore(g, x, z, 30, 0.6, 7);
    g.decals?.add(x, z, { kind: 'crack', radius: 4.6, color: CLOT, life: 8, yaw: p.yaw });
    g.lighting.flash(x, 1.6, z, 0xb04a50, 16, 0.5);
    g.audio.play('tendrils', { x, z });
    g.camera.shake(0.3);
    for (const m of g.enemies()) {
      if (!m.alive || !inShape(area, m.x, m.z, m.r) || !smite(g, p, m, TENDRIL_HIT * k)) continue;
      count++;
      if (!m.alive) continue;
      g.combat.hold(m, TENDRIL_STUN);
      if (up(p, 'tendrils_frail')) g.combat.expose(m, 'tendrils', 0.2, 4);
      if (!m.heavy) caught.push(m);
    }
    if (count && up(p, 'tendrils_feast')) g.combat.heal(p, p.maxHp * 0.02 * Math.min(8, count));
    // Chia thành nhiều bước ngắn để quái bị lôi đi thay vì nhảy cóc.
    const STEPS = 9;
    for (let i = 0; i < STEPS; i++) {
      later(g, p, i * 0.033, () => {
        for (const m of caught) {
          const d = dist(m, body), pace = (d - m.r - 0.6) / d / (STEPS - i);
          if (m.alive && pace > 0) moveCircle(g.dungeon, m, (x - m.x) * pace, (z - m.z) * pace);
        }
      });
    }
    // Dư chấn: tua siết lại rồi vỡ thành máu.
    later(g, p, 0.36, () => {
      gore(g, x, z, 26, 1.2, 5);
      g.decals?.add(x, z, { kind: 'blood', radius: 3.2, color: GORE, life: 8, yaw: x });
      g.camera.shake(0.18);
    });
    later(g, p, 1.1, () => ash(g, x, z, 2.6, CLOT, 16));
  });
  return null;
}

// ---- Sương Máu
const MIST_HIT = 0.4, MIST_RADIUS = 3, MIST_STEP = 0.5, MIST_TIME = 2.5, MIST_CHARGE = 0.6, MIST_FULL = 7, MIST_BLAST = 5;

function mist(g, p) {
  const { k } = numsOf(p, MIST), seconds = MIST_TIME + (up(p, 'mist_long') ? 1 : 0);
  // Hồi thế gần như bằng không để đi được ngay.
  windUp(g, p, ['cast', 0.12, 0.05, 'nova'], { radius: 2.4, color: CLOT, color2: CLOT_DEEP, style: 'small' }, () => {
    const until = p.mistUntil = g.time + seconds;
    let charge = 0; // Huyết Bạo: số nhịp có trúng
    const misty = () => p.alive && p.mistUntil === until; // chết hoặc đổi vùng thì mistUntil về 0
    g.bloodFx.mist(p, { radius: MIST_RADIUS, duration: seconds, valid: misty });
    gore(g, p.x, p.z, 44, 0.5, 6);
    smoke(g, p.x, p.z, 1.4, 0x3a1420, 12);
    g.decals?.add(p.x, p.z, { kind: 'blood', radius: 1.8, color: GORE, life: 6, yaw: p.yaw });
    g.audio.play('mist', p);
    g.camera.shake(0.16);
    const tick = () => {
      if (!misty()) return;
      g.decals?.add(p.x, p.z, { kind: 'blood', radius: 1.5, color: GORE, life: 8, yaw: p.x + p.z }); // đi tới đâu rỏ máu tới đó
      const area = { type: 'circle', x: p.x, z: p.z, radius: MIST_RADIUS };
      let hit = false;
      for (const m of g.enemies()) if (m.alive && inShape(area, m.x, m.z, m.r) && smite(g, p, m, MIST_HIT * k)) hit = true;
      if (hit) {
        g.combat.heal(p, p.maxHp * 0.01);
        charge = Math.min(MIST_FULL, charge + 1);
      }
      if (!up(p, 'mist_corpse')) return;
      const [body] = g.corpses.take(p.x, p.z, MIST_RADIUS, 1);
      if (body) blast(g, p, body, 3, 1.5 * k);
    };
    for (let t = 0; t < seconds; t += MIST_STEP) later(g, p, t, tick);
    later(g, p, seconds, () => {
      if (!misty()) return;
      gore(g, p.x, p.z, 18, 0.8, 4);
      smoke(g, p.x, p.z, 1.6, 0x3a1014, 10);
      if (!charge || !has(p, 'mist_burst')) return;
      g.bloodFx.corpseBlast(p.x, p.z, { radius: MIST_BLAST });
      later(g, p, SWELL, () => {
        g.lighting.flash(p.x, 2, p.z, BLOOD, 40, 0.6);
        g.audio.play('explosion', p);
        smiteArea(g, p, p.x, p.z, MIST_BLAST, MIST_CHARGE * charge * k, { knock: 1, launch: 6 });
      });
    });
  });
}

// ---- Lưỡi Hái Máu
const SICKLE = { hit: 1.3, length: 11, radius: 1.9, out: 0.45, pace: 20, home: 1.2, hang: 2, step: 0.5, spin: 0.5, wide: 3, sip: 0.015, sips: 8 };

function sickle(g, p, aim) {
  const { k } = numsOf(p, SCYTHE), yaw = yawTo(p, aim); // chốt hướng ngay: `aim` là object sống
  windUp(g, p, ['attack', 0.2, 0.3, 'attack2'], { radius: 2.4, color: CLOT, color2: CLOT_DEEP, style: 'tip' }, () => {
    const from = { x: p.x, z: p.z }, length = reach(g, from.x, from.z, yaw, SICKLE.length), at = { type: 'circle', ...from, radius: SICKLE.radius };
    const hang = has(p, 'sickle_hang') ? SICKLE.hang : 0, turn = SICKLE.out + hang, whole = turn + SICKLE.home;
    const rend = up(p, 'sickle_rend'), sip = up(p, 'sickle_sip'), away = new Set(), back = new Set();
    let beats = 0, homing = false, held = false, dripped = 0;
    const cut = (seen, onHit) => {
      for (const m of g.enemies()) {
        if (!m.alive || seen.has(m) || !inShape(at, m.x, m.z, m.r)) continue;
        seen.add(m);
        if (!smite(g, p, m, SICKLE.hit * k)) continue;
        gore(g, m.x, m.z, 8, 0.3, 5);
        onHit?.(m);
      }
    };
    const hook = (m) => {
      if (rend && m.alive) g.combat.expose(m, 'sickle', 0.15, 4);
      if (sip && back.size <= SICKLE.sips) g.combat.heal(p, p.maxHp * SICKLE.sip);
    };
    g.audio.play('slash3', p);
    g.camera.shake(0.18);
    const flow = g.combat.during(whole, (t, dt) => {
      const now = t * whole;
      if (held) return;
      if (now < turn) {
        const d = length * (1 - (1 - Math.min(1, now / SICKLE.out)) ** 2);
        at.x = from.x + Math.sin(yaw) * d; at.z = from.z + Math.cos(yaw) * d;
        // Rãnh máu dọc đường hái, chỗ quay đầu thì đất toác ra.
        for (; dripped * 2.4 + 1.6 <= d; dripped++) g.decals?.add(at.x, at.z, { kind: 'blood', radius: 1.2 + 0.75 * ((dripped * 0.618) % 1), color: GORE, life: 8, yaw: yaw + dripped * 1.9 });
        cut(away);
        for (; beats < hang / SICKLE.step && now >= SICKLE.out + beats * SICKLE.step; beats++) smiteArea(g, p, at.x, at.z, SICKLE.wide, SICKLE.spin * k, { slow: 0.6 });
        return;
      }
      if (!homing) {
        homing = true;
        g.audio.play('slash2', at);
        g.decals?.add(at.x, at.z, { kind: 'crack', radius: 2.1, color: CLOT, life: 8, yaw });
        g.debris?.burst(at.x, 0.3, at.z, { kind: 'stone', count: 5, speed: 3.5, up: 3.5, color: 0x54463e });
      }
      // Bay về chỗ bạn ĐANG đứng: chạy ngang trong lúc chờ là bẻ được đường gặt.
      const d = dist(at, p), step = Math.min(d, SICKLE.pace * dt), dx = d ? ((p.x - at.x) / d) * step : 0, dz = d ? ((p.z - at.z) / d) * step : 0;
      at.x += dx; at.z += dz;
      cut(back, hook);
      for (const m of back) if (m.alive && !m.heavy && !m.invulnerable && dist(m, p) > 1.8 + m.r) moveCircle(g.dungeon, m, dx, dz);
      if (d - step > 0.8) return;
      held = true;
      gore(g, p.x, p.z, 14, 0.4, 4);
    });
    g.bloodFx.sickle(at, { radius: SICKLE.radius, valid: () => flow.on && !held });
  });
  redden(p);
}

// ---- Sóng Máu
const WAVE_HIT = 6.5, WAVE_WIDTH = 8, WAVE_LENGTH = 14, WAVE_TIME = 0.8, WAVE_STEPS = 10;

// `fed` đếm quái đã hồi máu, chung cho cả hai sóng để trần 20% tính theo một lần tung.
// `ebb`: sóng ập về phía người chơi nên lôi quái theo thay vì đẩy đi.
function surge(g, p, { x, z, yaw, ebb = false }, mult, fed, bodies) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw), hit = new Set();
  g.bloodFx.wave(x, z, yaw, { width: WAVE_WIDTH, length: WAVE_LENGTH, duration: WAVE_TIME });
  g.audio.play('bloodWave', { x, z });
  g.camera.shake(0.5);
  for (let i = 1; i <= WAVE_STEPS; i++) {
    later(g, p, (i / WAVE_STEPS) * WAVE_TIME, () => {
      const length = (i / WAVE_STEPS) * WAVE_LENGTH, area = { type: 'line', x, z, yaw, width: WAVE_WIDTH, length };
      const fx = x + sin * length, fz = z + cos * length;
      for (const m of g.enemies()) {
        if (!m.alive || hit.has(m) || !inShape(area, m.x, m.z, m.r)) continue;
        hit.add(m);
        if (smite(g, p, m, mult, { knock: ebb ? -Math.min(7, Math.max(0, dist(m, p) - 2)) : 3.5, launch: ebb ? 3 : 7 }) && fed.count++ < 10) g.combat.heal(p, p.maxHp * 0.02);
      }
      gore(g, fx, fz, 16, WAVE_WIDTH * 0.4, 6);
      if (i % 2) return;
      const side = (i % 4 ? 1 : -1) * 1.8, sx = fx + cos * side, sz = fz - sin * side;
      g.decals?.add(sx, sz, { kind: 'blood', radius: 2.8, color: GORE, life: 8, yaw: yaw + i });
      g.camera.shake(0.2);
      if (!bodies) return; // năm nhịp chẵn, đúng 5 xác
      const at = nearestFree(g.dungeon, sx, sz);
      g.corpses.add(at.x, at.z);
    });
  }
  later(g, p, WAVE_TIME + 0.2, () => smoke(g, x + sin * WAVE_LENGTH * 0.8, z + cos * WAVE_LENGTH * 0.8, 3, 0x3a1014, 14));
}

function wave(g, p, aim) {
  const { k } = numsOf(p, WAVE), yaw = yawTo(p, aim); // chốt hướng ngay: `aim` là object sống
  windUp(g, p, ['cast', 0.42, 0.5, 'meteor'], { radius: 4, color: CLOT, color2: CLOT_DEEP, style: 'small' }, () => {
    const ebb = has(p, 'wave_ebb'), away = ebb ? reach(g, p.x, p.z, yaw, WAVE_LENGTH) : 0, fed = { count: 0 };
    const from = { x: p.x + Math.sin(yaw) * away, z: p.z + Math.cos(yaw) * away, yaw: ebb ? yaw + Math.PI : yaw, ebb };
    glint(g, p.x, 1.2, p.z, BLOOD, 2.6);
    g.effects.shockwave(p.x, p.z, { radius: 4, color: CLOT, duration: 0.5 });
    g.lighting.flash(p.x, 2, p.z, BLOOD, 40, 0.8);
    g.postfx.pulse(0.3);
    g.combat.hitStop(0.05);
    surge(g, p, from, WAVE_HIT * k, fed, up(p, 'wave_corpse'));
    if (up(p, 'wave_twice')) later(g, p, 0.5, () => surge(g, p, from, WAVE_HIT * 0.5 * k, fed, false));
  });
  g.audio.play('charge', p);
}

// ---- Thiên Thạch Tử Vong
const CAGED = 1.5; // quái bị Ngục Xương giữ thì ăn trọn khối đá
const METEOR_FEED = 0.6; // mỗi xác thêm 60% sát thương gốc, không phải 60% của cú rơi

function impact(g, p, x, z, radius, mult) {
  const main = radius > 3;
  const zone = { type: 'circle', x, z, radius }, opts = { knock: 1.6, launch: main ? 9 : 5 };
  for (const m of g.enemies()) {
    if (!m.alive || !inShape(zone, m.x, m.z, m.r)) continue;
    const caged = main && g.combat.marked(m, 'cage');
    if (caged) g.debris?.burst(m.x, 1, m.z, { kind: 'bone', count: 6, speed: 6, up: 6, color: BONE });
    smite(g, p, m, caged ? mult * CAGED : mult, opts);
  }
  g.audio.play('explosion', { x, z, volume: radius / 5 });
  g.camera.shake(main ? 1 : 0.35);
  g.decals?.add(x, z, { kind: 'scorch', radius: radius * 1.1, color: FIRE, life: main ? 14 : 7, yaw: x });
  g.debris?.burst(x, 0.4, z, { kind: 'stone', count: main ? 20 : 5, speed: radius * 1.7, up: main ? 8 : 5, color: 0x54463e });
  if (!main) return;
  glint(g, x, 1.4, z, FIRE, radius * 0.45); // lóe to nữa thì cả bầy chìm trong một khối cam
  g.lighting.flash(x, 2.5, z, FIRE, 26 * radius, 0.5);
  g.combat.hitStop(0.06);
  g.postfx.pulse(0.35);
  g.decals?.add(x, z, { kind: 'crack', radius: radius * 1.45, color: FIRE, life: 12, yaw: z });
  later(g, p, 0.16, () => g.effects.shockwave(x, z, { radius: radius * 1.5, color: 0x5a2008, duration: 0.6 }));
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
  let hunger = up(p, 'meteor_corpse') ? 5 : 0; // các khối của meteor_split chung một phần
  const devour = (x, z, radius) => {
    if (!hunger || radius <= 3) return 0;
    const eaten = g.corpses.take(x, z, radius, hunger);
    hunger -= eaten.length;
    for (const c of eaten) g.bloodFx.corpseBlast(c.x, c.z, { radius: 1.6 });
    return eaten.length * METEOR_FEED;
  };
  const fall = (x, z, radius, delay, mult) => {
    g.effects.meteor(x, z, { delay, radius, color: FIRE });
    if (radius > 3) later(g, p, delay - 0.7, () => g.audio.play('meteorFall', { x, z })); // tiếng rơi dài 0,7 giây
    later(g, p, delay, () => impact(g, p, x, z, radius, (mult + devour(x, z, radius)) * k));
  };
  windUp(g, p, ['cast', 0.5, 0.55, 'meteor'], { radius: 4.2, color: FIRE, color2: 0x3a0a04 }, () => {
    g.decals?.add(at.x, at.z, { kind: 'scorch', radius: 5.4, color: 0x7a2c08, life: 1.6, yaw: p.yaw }); // đất cháy sém dần dưới bóng khối đá; sẫm: vòng của mình không được sáng hơn vùng báo đòn của địch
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

// ---- Huyết Quỷ
const FIEND_TIME = 10, FIEND_BLAST = 3, FIEND_RADIUS = 5, FIEND_SIP = 0.02, FIEND_FEAST = 5, FIEND_DASH = 1.8, FIEND_TOLL = 0.03;

function demon(g, p) {
  const { k } = numsOf(p, DEMON);
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.55, 0.5, 'nova'], { radius: 6, color: CLOT, color2: CLOT_DEEP }, () => {
    const { x, z } = p, form = p.demon = { until: g.time + FIEND_TIME, k, feast: up(p, 'demon_feast') ? FIEND_FEAST : 0 };
    g.bloodFx.fiend(p, { valid: () => p.alive && p.demon === form });
    g.bloodFx.corpseBlast(x, z, { radius: FIEND_RADIUS });
    g.effects.shockwave(x, z, { radius: 9, color: CLOT, duration: 0.8 });
    glint(g, x, 1.6, z, BLOOD, 4);
    g.lighting.flash(x, 3, z, BLOOD, 70, 1.1);
    g.decals?.add(x, z, { kind: 'crack', radius: 6, color: 0x8a2010, life: 3.5, yaw: p.yaw });
    g.decals?.add(x, z, { kind: 'blood', radius: 5, color: GORE, life: 9, yaw: x });
    g.postfx.pulse(0.6);
    g.combat.hitStop(0.09);
    g.camera.shake(0.9);
    g.audio.play('roar', p);
    smiteArea(g, p, x, z, FIEND_RADIUS, FIEND_BLAST * k, { knock: 2, launch: 7 });
    later(g, p, 0.3, () => {
      gore(g, x, z, 50, 2, 8);
      smoke(g, x, z, 4, 0x3a1014, 18);
    });
  });
}

// Đòn thường khi là quỷ: ba vệt vuốt, nhịp cuối giáng xuống trước mặt.
export function rend(g, p, { mult, radius, arc, knock, heavy }, form) {
  const ahead = heavy ? 2.6 : 0, x = p.x + Math.sin(p.yaw) * ahead, z = p.z + Math.cos(p.yaw) * ahead;
  const area = heavy ? { type: 'circle', x, z, radius } : { type: 'cone', x, z, yaw: p.yaw, radius, arc };
  let hit = false;
  for (const m of g.enemies()) {
    if (!m.alive || !inShape(area, m.x, m.z, m.r) || !smite(g, p, m, mult * form.k, { knock, launch: heavy ? 6 : 0 })) continue;
    hit = true;
    if (up(p, 'demon_rend')) g.combat.expose(m, 'demon', 0.2, 4);
  }
  if (hit) {
    g.combat.heal(p, p.maxHp * FIEND_SIP);
    p.energy = Math.min(p.maxEnergy, p.energy + 5);
  }
  if (!heavy) {
    for (let i = 0; i < 3; i++) g.effects.slash(p.x, p.z, p.yaw + (i - 1) * 0.1, { radius: radius - i * 0.95, arc, color: i ? 0xb00610 : 0xff2a14, duration: 0.26 });
    return gore(g, p.x + Math.sin(p.yaw) * 2.6, p.z + Math.cos(p.yaw) * 2.6, 14, 1.2, 6);
  }
  g.bloodFx.corpseBlast(x, z, { radius });
  g.effects.shockwave(x, z, { radius: radius * 1.2, color: BLOOD, duration: 0.45 });
  g.decals?.add(x, z, { kind: 'crack', radius: radius * 0.9, color: BLOOD, life: 3, yaw: p.yaw });
  g.debris?.burst(x, 0.3, z, { kind: 'stone', count: 9, speed: 6, up: 6, color: 0x54343a });
  g.audio.play('slam', { x, z });
  g.camera.shake(0.45);
}

/** Lướt của Cánh Quỷ Xé Gió: tốn máu thay cho lượt, xé quái trên đường bay. */
export function fiendDash(g, p, yaw, length) {
  const { x, z } = p, area = { type: 'line', x, z, yaw, width: 3, length };
  p.hp = Math.max(1, p.hp - p.maxHp * FIEND_TOLL);
  for (const m of g.enemies()) if (m.alive && inShape(area, m.x, m.z, m.r)) smite(g, p, m, FIEND_DASH * p.demon.k, { launch: 4 });
  g.effects.slash(x, z, yaw, { radius: length, arc: 0.7, color: BLOOD, duration: 0.3 });
  for (const t of [0.3, 0.7]) gore(g, x + Math.sin(yaw) * length * t, z + Math.cos(yaw) * length * t, 16, 0.8, 5);
  g.audio.play('slash3', p);
}

const feast = (g, p) => {
  const form = p.demon;
  if (!(form?.feast > 0)) return;
  form.feast -= 0.5;
  form.until += 0.5;
};

const DRAIN = { id: 'drain', name: 'Hút Máu', cost: 26, cooldown: 8, nums: (r) => ({ k: growth(r) }), cast: drain,
  desc: ({ k }) => `Rút máu tối đa 5 kẻ địch, tổng ${pct(2.75 * k)} sát thương mỗi mục tiêu, hồi máu bằng ${pct(SIP)} sát thương gây ra. Quái dính Nguyền Khuếch Đại cho máu gấp đôi.` };
const METEOR = { id: 'meteor', name: 'Thiên Thạch Tử Vong', cost: 55, cooldown: 24, haste: (tree) => (tree.has('meteor_quick') ? 0.75 : 1), nums: (r) => ({ k: growth(r) }), cast: meteor,
  desc: ({ k }) => `Chiêu cuối. Thiên thạch gây ${pct(8 * k)} sát thương và hất tung cả bầy, kèm 5 mảnh vỡ, mỗi mảnh ${pct(2 * k)}. Quái đang bị Ngục Xương giữ ăn thêm ${pct(CAGED - 1)} từ khối lớn.` };
const BURST = { id: 'burst', name: 'Nổ Xác', cost: 14, cooldown: 0.4, nums: (r) => ({ k: growth(r) }), cast: burst, tick: cool,
  desc: ({ k }) => `Làm nổ tối đa 2 xác trong 4 mét quanh con trỏ, mỗi xác gây ${pct(BURST_HIT * k)} sát thương trong 3,5 mét.` };
const TENDRILS = { id: 'tendrils', name: 'Tua Tử Thi', cost: 18, cooldown: 9, nums: (r) => ({ k: growth(r) }), cast: tendrils,
  desc: ({ k }) => `Dùng 1 xác gần con trỏ: tua máu kéo quái trong 7 mét về xác, gây ${pct(TENDRIL_HIT * k)} sát thương và choáng 1,5 giây. Tinh anh và boss chỉ bị chậm.` };
const MIST = { id: 'mist', name: 'Sương Máu', cost: 0, cooldown: 16, nums: (r) => ({ k: growth(r) }), cast: mist,
  desc: ({ k }) => `Tan thành sương 2,5 giây: bất khả xâm phạm, vẫn đi được, gây ${pct(MIST_HIT * k)} sát thương mỗi nửa giây trong 3 mét, mỗi nhịp có trúng hồi 1% máu.` };
const SCYTHE = { id: 'sickle', name: 'Lưỡi Hái Máu', cost: 24, cooldown: 7, nums: (r) => ({ k: growth(r) }), cast: sickle,
  desc: ({ k }) => `Ném lưỡi hái xa ${SICKLE.length} mét rồi giật về chỗ bạn đang đứng, mỗi lượt gây ${pct(SICKLE.hit * k)} sát thương. Lượt về lôi theo mọi quái thường nó móc trúng. Đổi chỗ đứng để bẻ đường về.` };
const WAVE = { id: 'wave', name: 'Sóng Máu', cost: 50, cooldown: 24, nums: (r) => ({ k: growth(r) }), cast: wave,
  desc: ({ k }) => `Chiêu cuối. Sóng máu rộng 8 mét lao tới 14 mét, gây ${pct(WAVE_HIT * k)} sát thương và đẩy lùi. Mỗi quái trúng hồi 2% máu, tối đa 20%.` };

const DEMON = { id: 'demon', name: 'Huyết Quỷ', cost: 50, cooldown: 60, nums: (r) => ({ k: growth(r) }), cast: demon, onSlay: feast,
  desc: ({ k }) => `Tuyệt kỹ. Hóa Huyết Quỷ ${FIEND_TIME} giây: nổ ${pct(FIEND_BLAST * k)} sát thương trong ${FIEND_RADIUS} mét, đòn thường thành vuốt máu tầm rộng gây ${pct(CLAWS[0].mult * k)}, ${pct(CLAWS[1].mult * k)} rồi ${pct(CLAWS[2].mult * k)}, mỗi nhát trúng hồi ${pct(FIEND_SIP)} máu.` };

export const BLOOD_SKILLS = [DRAIN, BURST, TENDRILS, MIST, SCYTHE, WAVE, METEOR, DEMON];
