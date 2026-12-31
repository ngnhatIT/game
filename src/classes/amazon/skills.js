import { dist, yawTo } from '../../entities/actor.js';
import { cellAt, toCell } from '../../world/dungeon.js';
import { lineClear, moveCircle } from '../../world/pathfinding.js';
import { inShape } from '../../combat/shapes.js';
import { ash, clampAim, glint, growth, has, later, numsOf, pct, reach, smite, smoke, up, windUp } from '../../combat/skills/shared.js';
import { RULE } from './data.js';

const LEAF = 0xc8ff7a, LEAF_DEEP = 0x5a8a2a, VOLT = 0xf6ffa6, VOLT_DEEP = 0x34588c, ICE = 0x9ae8ff, ICE_DEEP = 0x2a7aa8, TOXIN = 0x8fd62a, FLAME = 0xff7a2a, HUNT = 0xffc23a, JADE = 0x7fe0b0, AMBER = 0xffb648, FEATHER = 0xf4ead0;
const SHOCK_TIME = 4;
const nums = (r) => ({ k: growth(r) });
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const refund = (p, amount) => { p.energy = Math.min(p.maxEnergy, p.energy + amount); };
const draw = (radius, color = LEAF, color2 = 0x1c3a08) => ({ radius, color, color2 });

// Ba kiểu lấy đà: nhóm tên gió giữ vòng lá chung của lớp; nhóm lao quấn điện quanh cán; nhóm săn siết vòng ngắm vào chân.
function lanceUp(g, p, act, release, color = VOLT, deep = VOLT_DEEP) {
  const winding = windUp(g, p, act, { style: 'none' }, release);
  g.huntFx?.coil(p, winding, { color, deep });
  return winding;
}
function huntUp(g, p, act, color, release, radius) {
  const winding = windUp(g, p, act, { style: 'none' }, release);
  g.huntFx?.scent(p, winding, { color, radius });
  return winding;
}

// Quái gần `at` nhất trong tầm mà chưa có trong `seen`.
function nearest(g, at, range, seen = null) {
  let best = null, bestD = range;
  for (const m of g.enemies()) {
    const d = dist(m, at) - m.r;
    if (m.alive && !m.invulnerable && !seen?.has(m) && d < bestD) { best = m; bestD = d; }
  }
  return best;
}

const around = (g, at, range, most) => g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, at) <= range + m.r).sort((a, b) => dist(a, at) - dist(b, at)).slice(0, most);

function strike(g, p, shape, mult, opts, onHit) {
  for (const m of g.enemies()) if (m.alive && inShape(shape, m.x, m.z, m.r) && smite(g, p, m, mult, opts)) onHit?.(m);
}

/**
 * Một vật bay thật sự: quét từng khung, gãy ở tường. `pierce`: số quái xuyên qua thêm; `fair(m)`: có được tính trúng con này không;
 * `steer(b, dt)`: tự bẻ lái; `again`: được trúng lại cùng một con; `stay`: số giây tên ghim lại trên quái hoặc cắm xuống đất, 0 là tan. `onEnd(b)` chạy đúng một lần khi vật dừng.
 */
function loose(g, p, { x = p.x, z = p.z, y = 1.3, yaw = p.yaw, speed = 34, range = 15, width = 0.35, mult, pierce = 0, opts, look, fair, steer, again = false, stay = look?.kind === 'arrow' ? 7 : 0, onHit, onEnd }) {
  const b = { x, z, yaw, gone: 0, left: pierce, hit: new Set(), power: mult, speed }, keepsake = { color: look?.color, size: Math.max(1.35, (look?.size ?? 1) * 0.95) };
  let struck = false;
  const flow = g.combat.during(range / speed + 1, (_, dt) => {
    steer?.(b, dt);
    if (!flow.on) return;
    const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw), step = Math.min(b.speed * dt, range - b.gone);
    // Con gần nhất trên quãng vừa bay trúng trước, để tên không xuyên thì dừng đúng ở con đầu tiên.
    while (flow.on) {
      let first = null, along = Infinity;
      for (const m of g.enemies()) {
        if (!m.alive || m.invulnerable || (!again && b.hit.has(m)) || (fair && !fair(m, b))) continue;
        const dx = m.x - b.x, dz = m.z - b.z, s = Math.max(0, Math.min(step, dx * sin + dz * cos));
        if (s < along && Math.hypot(dx - sin * s, dz - cos * s) < m.r + width) { first = m; along = s; }
      }
      if (!first) break;
      b.hit.add(first);
      const dealt = smite(g, p, first, b.power, opts);
      if (stay && first.alive) g.huntFx?.stick(first, b.yaw, { ...keepsake, life: stay });
      else if (stay) g.huntFx?.plant(first.x, first.z, b.yaw, { ...keepsake, life: stay }); // con chết tại chỗ thì tên cắm lại xuống đất
      if (dealt) onHit?.(first, b);
      if (b.left-- > 0) { if (again) break; continue; }
      b.x += sin * along; b.z += cos * along;
      struck = true;
      return stop();
    }
    b.x += sin * step; b.z += cos * step; b.gone += step;
    if (bolt) Object.assign(bolt, { x: b.x, y, z: b.z, dx: sin, dy: 0, dz: cos });
    if (b.gone >= range - 1e-6 || cellAt(g.dungeon, toCell(b.x), toCell(b.z)) !== 1) stop();
  });
  const stop = () => {
    flow.on = false;
    if (stay && !struck) g.huntFx?.plant(b.x, b.z, b.yaw, { ...keepsake, life: stay });
    onEnd?.(b);
  };
  const bolt = g.huntFx?.bolt({ ...look, flow });
  if (bolt) Object.assign(bolt, { x, y, z, dx: Math.sin(yaw), dy: 0, dz: Math.cos(yaw) });
  b.stop = stop;
  b.flow = flow;
  return b;
}

const arrow = (color, more) => ({ kind: 'arrow', color, ...more });
const twang = (g, p, volume = 1) => g.audio.play('shoot', { x: p.x, z: p.z, volume });
// Trúng đích: tia xuyên ra sau lưng theo đà bay của tên `b`.
const land = (g, m, b, color, k = 1) => g.huntFx?.spray(m.x, 1.15, m.z, b.yaw, color, k);
const chips = (g, x, z, color, count = 10) => g.particles.emit({ x, y: 1.1, z, count, color, color2: 0x10180a, spread: 1, speed: 5, drag: 3.5, size: 0.14, life: 0.45 });

// Sét đánh `m`: để lại dấu Nhiễm Điện trước đòn nên con chết ngay cũng tính.
function shock(g, p, m, mult, from = null, opts = null) {
  g.combat.expose(m, 'shock', 0, SHOCK_TIME);
  if (from) g.huntFx?.arc(from.x, from.y ?? 1.2, from.z, m.x, 1.1, m.z, { color: VOLT });
  g.particles.emit({ x: m.x, y: 1.1, z: m.z, count: 9, color: 0xf6ffc8, color2: VOLT_DEEP, spread: 1, speed: 6, drag: 3, size: 0.11, life: 0.4 });
  return smite(g, p, m, mult, { color: 0xf0ffa0, ...opts });
}

// `star`: điện tỏa tia từ tâm, dấu riêng của Sấm Giáng; chỗ khác nổ thành vành.
function thunderclap(g, x, z, radius, big = false, star = false) {
  g.huntFx?.mark({ x, z }, { kind: star ? 'volt' : 'storm', radius: radius * 1.35, color: VOLT, duration: big ? 0.8 : 0.45 });
  g.particles.emit({ x, y: 0.2, z, count: big ? 40 : 14, color: 0x6a6258, color2: 0x1a1816, radius: radius * 0.3, spread: 0.9, speed: radius * 1.8, up: 1.2, gravity: 1, drag: 2.6, size: big ? 0.7 : 0.45, life: 0.8, blend: 'normal' });
  g.lighting.flash(x, 2, z, VOLT, big ? 60 : 26, big ? 0.6 : 0.35);
  g.decals?.add(x, z, { kind: 'scorch', radius: radius * 0.8, color: VOLT, life: big ? 13 : 8 });
  g.audio.play('explosion', { x, z, volume: big ? 0.9 : 0.4 });
  g.camera.shake(big ? 0.8 : 0.25);
}

// Dây bật: tia tóe trước cánh cung, gió dạt sang hai bên.
function muzzle(g, p, color, k) {
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), x = p.x + sin * 0.9, z = p.z + cos * 0.9;
  for (const s of [-1, 1]) g.huntFx?.streak(x + cos * s * 0.95 * k - sin * 0.35, 1.35, z - sin * s * 0.95 * k - cos * 0.35, x, 1.35, z, color, 0.13 * k, 0.15, 4);
  g.huntFx?.hoop(x, 1.3, z, p.yaw, { color, radius: 0.75 * k, drift: 0.9 * k });
  g.particles.emit({ x, y: 1.3, z, count: Math.round(8 * k), color, color2: 0x1c3a08, dir: [sin, 0.05, cos], spread: 0.3, speed: 9, drag: 4, size: 0.1, life: 0.3 });
}

// Cú trúng có khối, chỉ cho vài con đầu mỗi đòn: hai mươi con cùng nổ thì chẳng còn thấy con nào.
const FEW = 4, GOLD = [0xf4ffa0, 0x2f66c4, 0x1c3458], WIND_HUE = [0xb4e07a, 0x245a34];
const PLAIN = new Set([GOLD, WIND_HUE]); // tên gió và sét chỉ hằn đất; vết nứt để dành cho băng, độc, bổ nhào
const pop = (g, m, yaw, [color, deep], size, y = 1.15) => g.huntFx?.burst(m.x, y, m.z, yaw, { color, deep, size });

// Lực của chiêu bậc thấp: loé trắng, thân quái giật ngửa theo đà (chỉ hình, không đẩy đi thêm), tia xuyên lưng, bụi và vết nứt còn lại.
function wallop(g, m, yaw, hue, k = 1) {
  const { x, z } = m, sin = Math.sin(yaw), cos = Math.cos(yaw);
  if (m.alive) m.rig.flash(0.55 + 0.45 * k, sin, cos);
  pop(g, m, yaw, hue, 0.95 * k);
  g.huntFx?.impact(x, 1.15, z, yaw, hue[0], 0.8 * k);
  g.lighting.flash(x, 1.5, z, hue[0], 11 * k, 0.2);
  g.decals?.add(x + sin * 0.6, z + cos * 0.6, { kind: PLAIN.has(hue) || hue === SWIFT_HIT ? 'scorch' : 'crack', radius: 1.35 * k, color: hue[2] ?? hue[1], life: 7.5 });
  g.particles.emit({ x, y: 0.25, z, count: Math.round(9 * k), color: 0x8a8068, color2: 0x1c1912, radius: 0.35, dir: [sin, 0.35, cos], spread: 0.45, speed: 5 * k, drag: 2.6, size: 0.45, life: 0.75, blend: 'normal' });
  g.particles.emit({ x, y: 1.1, z, count: Math.round(8 * k), color: hue[0], color2: hue[1], radius: 0.3, dir: [sin, 0.5, cos], spread: 0.7, speed: 2.4, gravity: 1.4, drag: 1.2, size: 0.09, life: 1.5 }); // tàn lửa phép rơi chậm
}

// ---- Mũi Tên Phép
// Khối bám theo tên thật `b`; tên dừng thì nó xuyên thêm một đoạn, ghim lại rồi tan. `real`: tên lao gỗ thép thay vì khối ánh sáng; `bank`: nghiêng cánh theo khúc lượn thay vì xoáy; `drift`: quãng xuyên thêm.
function gale(g, b, long, { shape = 'arrow', real = true, hue = WIND_HUE, wide = 0.95, hot = 1.15, hold = 0.28, drift = 0.9, bank = false, wrap = 1, core } = {}) {
  let past = 0, last = 0, yaw = b.yaw, roll = 0;
  g.huntFx?.[real ? 'missile' : 'solid'](shape, { yaw, size: [long * wide, long * wide, long], color: hue[0], deep: hue[1], core, wrap, duration: 4, melt: 1, hot, pad: 0.035, clear: 0.95, move: (o) => {
    const dt = o.t - last; last = o.t;
    if (!b.flow.on) past += dt;
    const far = 0.55 + drift * (1 - Math.exp(-past * 16));
    if (dt > 0) roll += (Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) / dt * 0.12)) - roll) * Math.min(1, dt * 14);
    yaw = b.yaw;
    o.obj.position.set(b.x + Math.sin(b.yaw) * far, 1.3, b.z + Math.cos(b.yaw) * far);
    o.obj.rotation.set(0, b.yaw, past ? Math.sin(past * 60) * 0.12 * Math.exp(-past * 9) : bank ? roll : o.t * 9);
    o.u.uGone.value = clamp01((past - hold) / 0.4);
    if (real) o.wrap = wrap * Math.exp(-past * 5); // cắm rồi thì gió tản, còn lại mũi tên rung
    return past > hold + 0.4;
  } });
}

const SHOT = { mult: 1.9, hop: 1, range: 7, burst: 0.9, radius: 2.2 };

function shot(g, p) {
  const { k } = numsOf(p, MAGIC);
  windUp(g, p, ['cast', 0.17, 0.22, 'shoot'], draw(1.4), () => {
    const seen = new Set(), burst = has(p, 'ama_shot_burst'), feed = up(p, 'ama_shot_feed');
    let hops = up(p, 'ama_shot_far') ? 3 : 1;
    const struck = (m, b) => {
      seen.add(m);
      if (feed) refund(p, 3);
      const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw);
      wallop(g, m, b.yaw, WIND_HUE, 1.25);
      g.huntFx?.hoop(m.x - sin * 0.5, 1.2, m.z - cos * 0.5, b.yaw, { color: LEAF, radius: 1.7, duration: 0.42, drift: 1.4 });
      g.huntFx?.furrow(m.x - sin * 0.6, m.z - cos * 0.6, b.yaw, 2.8, 0.75, { color: 0x6f9a48 });
      // Gió của mũi tên bung thành đóa xoáy có khối ngay chỗ trúng.
      g.huntFx?.solid('swirl', { x: m.x, y: 0.35, z: m.z, yaw: b.yaw, color: 0xeaffb8, deep: 0x1c5a34, hot: 0.8, duration: 0.8, melt: 0.45, pad: 0.06, clear: 0.95, move: (o) => { const r = 0.9 + 1.6 * (1 - (1 - clamp01(o.t / 0.3)) ** 3); o.obj.scale.set(r, 6, r); o.obj.rotation.y = b.yaw + o.t * 5; } });
      g.huntFx?.scatter(m.x, 1.2, m.z, { color: 0xb8e06a, count: 18, speed: 4.6, life: 6 }); // lá nằm lại quanh chỗ trúng
      if (burst) {
        g.effects.shockwave(m.x, m.z, { radius: SHOT.radius * 1.1, color: FLAME, duration: 0.35 });
        g.particles.emit({ x: m.x, y: 0.9, z: m.z, count: 26, color: FLAME, color2: 0x3a0c02, radius: 0.4, spread: 1, speed: 7, drag: 2.6, size: 0.2, life: 0.55 });
        g.audio.play('explosion', { x: m.x, z: m.z, volume: 0.35 });
        strike(g, p, { type: 'circle', x: m.x, z: m.z, radius: SHOT.radius }, SHOT.burst * k, { color: 0xff9a4a });
      }
      const next = hops-- > 0 ? nearest(g, m, SHOT.range, seen) : null;
      if (next) gale(g, loose(g, p, { x: m.x, z: m.z, yaw: yawTo(m, next), range: SHOT.range + 2, width: 0.5, mult: SHOT.mult * SHOT.hop * k, opts: { mark: 'blood' }, fair: (o) => !seen.has(o), look: arrow(LEAF, { size: 1.6, twist: 0.4 }), onHit: struck }), 3.3, { wide: 1.2, hold: 0.7, drift: 0.35 });
    };
    twang(g, p);
    gale(g, loose(g, p, { width: 0.45, mult: SHOT.mult * k, opts: { knock: 0.3, mark: 'blood' }, look: arrow(LEAF, { len: 4, size: 1.8, twist: 0.55 }), onHit: struck }), 5, { wide: 1.35, hold: 0.8, drift: 0.45 });
    g.huntFx?.furrow(p.x + Math.sin(p.yaw), p.z + Math.cos(p.yaw), p.yaw, 3, 0.5, { color: 0x6f9a48 });
    muzzle(g, p, LEAF, 0.9);
  });
}

// ---- Loạt Tên Quạt
const FAN = { mult: 1.1, count: 7, wide: 11, arc: 0.95, wideArc: 1.35, again: 0.6, range: 13 };

function fan(g, p, k) {
  const wide = up(p, 'ama_multi_wide'), tight = up(p, 'ama_multi_tight'), n = wide ? FAN.wide : FAN.count, arc = (wide ? FAN.wideArc : FAN.arc) * (tight ? 0.5 : 1), most = tight ? 4 : 2;
  const tally = new Map();
  let few = FEW;
  twang(g, p);
  later(g, p, 0.05, () => twang(g, p, 0.6));
  muzzle(g, p, LEAF, 0.9);
  g.huntFx?.mark({ x: p.x, z: p.z }, { kind: 'fan', radius: 9, half: arc / 2 + 0.08, yaw: p.yaw, color: 0x7fa04a, duration: 2.4 });
  // Lớp tên bắn thấp cắm thành hàng rào vòng cung, chỉ để nhìn.
  const { x, z, yaw } = p;
  for (const [row, far] of [6.4, 7.5].entries()) later(g, p, 0.12 + row * 0.05, () => {
    for (let i = 0; i < n + row; i++) {
      const a = yaw + ((i + 0.5 - row * 0.5) / n - 0.5) * arc * 1.12, r = far + (i % 2) * 0.35, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (cellAt(g.dungeon, toCell(px), toCell(pz)) === 1) g.huntFx?.plant(px, pz, a, { color: LEAF, size: 2.2, life: 7 + row * 0.4, steep: 0.72 });
    }
  });
  // Từng mũi tên thật bay tách nhau, gốc so le nên thấy đủ mũi chứ không dồn thành một phiến lục ở tay cung.
  for (let i = 0; i < n; i++) gale(g, loose(g, p, {
    yaw: p.yaw + ((i / (n - 1)) - 0.5) * arc, range: FAN.range, mult: FAN.mult * k, opts: { knock: 0.2, mark: 'blood' }, look: arrow(0x9ab85a, { len: 1.6 + (i % 2) * 1.2, size: 1.05 }),
    fair: (m) => (tally.get(m) ?? 0) < most, onHit: (m, b) => { tally.set(m, (tally.get(m) ?? 0) + 1); land(g, m, b, LEAF, 0.7); if (few-- > 0) wallop(g, m, b.yaw, WIND_HUE, 0.75); g.huntFx?.scatter(m.x, 1.2, m.z, { color: 0xb8e06a, count: 3, speed: 2.6, life: 6 }); },
  }), 2.7, { wide: 1.5, hold: 0.35, drift: 0.4, wrap: 0.25 });
}

function multi(g, p) {
  const { k } = numsOf(p, MULTI);
  windUp(g, p, ['cast', 0.2, 0.26, 'attack2'], draw(2), () => {
    fan(g, p, k);
    if (has(p, 'ama_multi_twice')) later(g, p, 0.3, () => fan(g, p, k * FAN.again));
  });
}

// ---- Tên Băng
const FROST = { mult: 2, radius: 3, hold: 0.9, trio: 0.6, amp: 0.15, shatter: 1.2 };

function freeze(g, p, x, z, k, first = true) {
  const deep = up(p, 'ama_frost_deep'), hold = FROST.hold * (deep ? 2 : 1);
  g.huntFx?.ice(x, z, { radius: FROST.radius * (first ? 1 : 0.8), duration: hold + 0.75 });
  for (let i = 0; i < 6; i++) g.huntFx?.furrow(x, z, i * 1.047 + 0.3, FROST.radius * 1.25, 0.42, { color: ICE });
  g.particles.emit({ x, y: 0.5, z, count: 60, color: 0xdff6ff, color2: ICE_DEEP, radius: 1.6, spread: 1, speed: 9, up: 2, drag: 2.4, size: 0.2, life: 0.8 });
  smoke(g, x, z, 2.4, 0x7aa8bc, 12);
  later(g, p, hold + 0.55, () => g.debris?.burst(x, 0.8, z, { kind: 'ice', count: 10, speed: 3.5, up: 2, color: ICE }));
  g.debris?.burst(x, 0.4, z, { kind: 'ice', count: first ? 16 : 9, speed: 4.5, up: 5, color: ICE });
  g.decals?.add(x, z, { kind: 'crack', radius: FROST.radius, color: ICE_DEEP, life: 8 });
  g.lighting.flash(x, 1.6, z, ICE, 22, 0.35);
  g.audio.play('shatter', { x, z, volume: first ? 0.9 : 0.5 });
  const area = { type: 'circle', x, z, radius: FROST.radius };
  for (const m of g.enemies()) if (m.alive && inShape(area, m.x, m.z, m.r)) g.combat.expose(m, 'frozen', 0, hold);
  strike(g, p, area, FROST.mult * k, { color: 0xbfeaff, slow: 2.5 }, (m) => {
    if (!m.alive) return;
    g.combat.hold(m, hold);
    if (deep) g.combat.expose(m, 'frost', FROST.amp, 4);
  });
}

function frost(g, p, aim) {
  const { k } = numsOf(p, ICY), range = Math.min(15, Math.max(3, dist(p, aim)));
  windUp(g, p, ['cast', 0.24, 0.28, 'shoot'], draw(2, ICE, 0x0c2a3a), () => {
    twang(g, p);
    // Nổ ở con đầu tiên trúng, không trúng ai thì nổ đúng chỗ con trỏ. Mũi tên không tự gây đau: vụ nổ lo hết.
    loose(g, p, { range, width: 0.4, mult: 0.01, stay: 0, look: arrow(ICE, { len: 6, size: 2.2, twist: 0.45 }), onEnd: ({ x, z, yaw }) => {
      const trio = has(p, 'ama_frost_trio');
      freeze(g, p, x, z, k * (trio ? FROST.trio : 1));
      if (trio) for (const i of [1, 2]) later(g, p, i * 0.14, () => freeze(g, p, x + Math.sin(yaw + (i - 1.5) * 1.1) * 2.8, z + Math.cos(yaw + (i - 1.5) * 1.1) * 2.8, k * FROST.trio, false));
    } });
  });
}

function shatter(g, p, m) {
  if (!up(p, 'ama_frost_shatter') || !g.combat.marked(m, 'frozen')) return;
  const { x, z } = m, { k } = numsOf(p, ICY);
  later(g, p, 0.08, () => {
    g.debris?.burst(x, 0.8, z, { kind: 'ice', count: 14, speed: 6, up: 4, color: ICE });
    g.effects.shockwave(x, z, { radius: 3.2, color: ICE, duration: 0.3 });
    g.audio.play('shatter', { x, z, volume: 0.6 });
    strike(g, p, { type: 'circle', x, z, radius: 3 }, FROST.shatter * k, { color: 0xbfeaff });
  });
}

// ---- Tên Dẫn Lối
const SWIFT = [0xb88a50, 0x6a4420]; // màu lông én, tách hẳn khỏi lục của Mũi Tên Phép
const SWIFT_HIT = [0xd8a25a, 0x6a4420];
const SEEK = { mult: 0.95, hunts: 5, more: 10, range: 13, pair: 0.65, taste: 0.2 };

function guided(g, p, aim) {
  const { k } = numsOf(p, GUIDE), pair = up(p, 'ama_guided_pair'), taste = up(p, 'ama_guided_taste');
  windUp(g, p, ['cast', 0.22, 0.26, 'shoot'], draw(1.8, SWIFT[0]), () => {
    twang(g, p);
    muzzle(g, p, SWIFT[0], 1.1);
    for (const side of pair ? [-0.45, 0.45] : [0]) {
      let prey = nearest(g, aim, SEEK.range) ?? nearest(g, p, SEEK.range + 3), rest = 0, keen = 0;
      const paths = [[], []];
      let shed = 0, spin = 0;
      const swift = loose(g, p, {
        yaw: p.yaw + side, speed: 23, range: 60, width: 0.45, mult: SEEK.mult * k * (pair ? SEEK.pair : 1), opts: { mark: 'blood' }, pierce: (has(p, 'ama_guided_hunt') ? SEEK.more : SEEK.hunts) - 1,
        again: true, stay: 0, fair: (m) => m === prey, look: arrow(SWIFT[0], { len: 2.4, size: 1.1 }),
        steer(b, dt) {
          const a = (spin += dt * 11); // hai dải quấn nhau thành đường lượn treo lại giữa không trung
          for (const i of [1, -1]) g.huntFx?.silk(paths[(i + 1) / 2], b.x + Math.cos(b.yaw) * Math.cos(a) * 0.42 * i, 1.35 + Math.sin(a) * 0.42 * i, b.z - Math.sin(b.yaw) * Math.cos(a) * 0.42 * i, 0xc08a48, 0.17, 1.5, true);
          if ((shed -= dt) <= 0) { shed = 0.05; g.huntFx?.scatter(b.x, 1.3, b.z, { kind: 'feather', color: 0xc8a880, count: 1, speed: 0.8, up: 0.8, life: 6.5, size: 0.9 }); } // lông rụng dọc đường lượn
          if ((rest -= dt) > 0) return;
          if (!prey?.alive || prey.invulnerable) { prey = nearest(g, b, SEEK.range); keen = 0; }
          if (!prey) return b.stop();
          // Càng lâu chưa trúng càng bẻ gắt, nên không bao giờ xoay vòng quanh mục tiêu mãi.
          keen += dt;
          const want = yawTo(b, prey), off = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)), turn = (9 + 40 * keen) * dt;
          b.yaw += Math.max(-turn, Math.min(turn, off));
        },
        onEnd: (b) => { const m = [...b.hit].pop(); if (b.gone < 59 && m?.alive) g.huntFx?.stick(m, b.yaw, { color: SWIFT[0], size: 2.3, life: 7.5 }); else g.huntFx?.plant(b.x, b.z, b.yaw, { color: SWIFT[0], size: 2.3, life: 7.5 }); },
        onHit(m, b) {
          land(g, m, b, SWIFT[0], 0.8);
          wallop(g, m, b.yaw, SWIFT_HIT, 0.6);
          g.huntFx?.stick(m, b.yaw, { color: SWIFT[0], size: 1.7, life: 7.5 }); // mỗi lượt xuyên để lại một mũi lông én trên mình quái
          g.huntFx?.scatter(m.x, 1.3, m.z, { kind: 'feather', color: 0xc8a880, count: 5, speed: 3.4, up: 2.4, life: 6.5 });
          g.huntFx?.hoop(m.x, 1.2, m.z, b.yaw, { color: SWIFT[0], radius: 1.1, drift: 0.8 });
          for (const s of [-0.35, 0.35]) g.huntFx?.furrow(m.x - Math.sin(b.yaw + s) * 0.8, m.z - Math.cos(b.yaw + s) * 0.8, b.yaw + s, 2.3, 0.32, { color: SWIFT_HIT[1] }); // hai vết cánh én cứa đất
          if (taste) b.power += SEEK.mult * k * SEEK.taste;
          prey = nearest(g, m, SEEK.range, new Set([m])) ?? m;
          rest = prey === m ? 0.12 : 0;
          keen = 0;
        },
      });
      gale(g, swift, 3.7, { shape: 'swallow', hue: SWIFT, wide: 1.35, bank: true, wrap: 0.15 });
    }
  });
}

// ---- Liên Xạ
// Tên nhỏ, thẳng, dồn dập: chỉ có vệt kẻ trắng mảnh, không gió xoáy như Mũi Tên Phép.
const TRACER = 0xeeffd6;
const STRAFE = { mult: 0.52, count: 12, more: 17, time: 1.35, range: 14, guard: 0.35 };

function strafe(g, p) {
  const { k } = numsOf(p, STORM), free = has(p, 'ama_strafe_free'), n = up(p, 'ama_strafe_more') ? STRAFE.more : STRAFE.count;
  windUp(g, p, ['cast', 0.24, free ? 0.2 : STRAFE.time + 0.05, free ? 'shoot' : 'strafe'], draw(2), () => {
    const { act } = p;
    let shots = 0, last = null;
    // Tên chờ xòe nan quạt sau vai, bắn mũi nào mất mũi đó. Nhỏ và lùi hẳn ra sau lưng để không che người.
    const spare = Array.from({ length: n }, () => ({ on: true })), held = spare.map((flow) => g.huntFx?.bolt({ ...arrow(0x8f9a5c), len: 0, size: 1.05, flow }));
    const fanOut = (t) => held.forEach((b, i) => {
      if (!b || !spare[i].on) return;
      const a = ((i + 0.5) / n - 0.5) * 2.2, r = 0.95 * Math.min(1, t * 9), side = Math.sin(a) * r, sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      const ox = cos * Math.sin(a) + sin * 0.35, oz = -sin * Math.sin(a) + cos * 0.35, l = Math.hypot(ox, Math.cos(a), oz);
      Object.assign(b, { x: p.x + cos * side - sin * 0.75, y: 1.25 + Math.cos(a) * r * 0.85, z: p.z - sin * side - cos * 0.75, dx: ox / l, dy: Math.cos(a) / l, dz: oz / l });
    });
    fanOut(0);
    // Gối tỳ xuống nứt đất, bụi dạt ra.
    g.decals?.add(p.x, p.z, { kind: 'scorch', radius: 1.7, color: LEAF_DEEP, life: 8 });
    g.particles.emit({ x: p.x, y: 0.15, z: p.z, count: 18, color: 0x8a8068, color2: 0x1c1912, radius: 0.5, spread: 0.9, speed: 4, drag: 2.8, size: 0.5, life: 0.8, blend: 'normal' });
    // Bó tên cắm sẵn quanh gối.
    for (let i = 0; i < 6; i++) { const a = p.yaw + (i / 5 - 0.5) * 2.5; g.huntFx?.plant(p.x + Math.sin(a) * 1.25, p.z + Math.cos(a) * 1.25, a + Math.PI, { color: LEAF, size: 1.2, life: STRAFE.time + 5.5 + i * 0.2, steep: 0.9 }); }
    if (up(p, 'ama_strafe_brace')) p.buff('ama_strafe_brace', STRAFE.time, { name: 'Thế Quỳ', color: '#c8e06a', guard: STRAFE.guard });
    const flow = g.combat.during(STRAFE.time, (t) => {
      if (!free && p.act !== act) { flow.on = false; for (const o of spare) o.on = false; return; } // lướt hoặc bị ngắt là dừng bắn
      fanOut(t);
      for (; shots < n && t >= shots / n; shots++) {
        const list = around(g, p, STRAFE.range, 6).filter((m) => lineClear(g.dungeon, p.x, p.z, m.x, m.z, 0.1)), m = list.find((o) => o !== last) ?? list[0];
        const yaw = m ? yawTo(p, m) : p.yaw + (g.rng.next() - 0.5) * 0.3, nth = shots;
        last = m;
        spare[shots].on = false;
        if (!free) p.yaw = yaw;
        twang(g, p, 0.55);
        gale(g, loose(g, p, { yaw: yaw + (g.rng.next() - 0.5) * 0.05, y: 1.25, speed: 40, range: STRAFE.range + 1, width: 0.4, mult: STRAFE.mult * k, opts: { mark: 'blood' }, stay: 7.5, look: arrow(TRACER, { len: 5.5, size: 1.15 }), onHit: (o, b) => { land(g, o, b, TRACER, 0.75); if (nth % 2) wallop(g, o, b.yaw, WIND_HUE, 0.5); } }), 2.05, { wide: 1.7, hold: 0.3, drift: 0.3, wrap: 0 });
        if (shots % 3 === 0) muzzle(g, p, LEAF, 0.8);
        // Luồng xé gió xuyên quá đích: quái áp sát thì đường tên thật quá ngắn để thấy.
        const sx = Math.sin(yaw), cz = Math.cos(yaw);
        g.huntFx?.streak(p.x + sx * 6.5, 1.25, p.z + cz * 6.5, p.x + sx * 0.6, 1.25, p.z + cz * 0.6, TRACER, 0.2, 0.2, 4);
        // Mũi trượt cắm quanh con mồi thành bụi tên.
        if (m) {
          const a = Math.random() * 6.28, r = m.r + 0.5 + Math.random() * 1.1, { x, z } = m;
          later(g, p, 0.14, () => g.huntFx?.plant(x + Math.sin(a) * r, z + Math.cos(a) * r, yaw, { color: LEAF, size: 1.3, life: 7 }));
          if (shots % 3 === 1) g.huntFx?.furrow(x - Math.sin(yaw), z - Math.cos(yaw), yaw, 2.6, 0.34, { color: LEAF_DEEP });
        }
      }
    }, () => { for (const o of spare) o.on = false; });
  });
}

// ---- Mưa Tên
const VOLLEY = 34; // số tên mỗi đợt, chỉ để nhìn
const RAIN = { mult: 1.75, radius: 5, time: 5, beats: 12, range: 14, fire: 0.4, burn: 4, drift: 6 };

function rain(g, p, aim) {
  const { k } = numsOf(p, DELUGE), at = clampAim(g, p, aim, RAIN.range), walk = has(p, 'ama_rain_walk'), pin = up(p, 'ama_rain_pin'), fire = up(p, 'ama_rain_fire'), color = fire ? FLAME : LEAF;
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.4, 0.4, 'volley'], draw(4), () => {
    for (let i = 0; i < 9; i++) g.huntFx?.streak(p.x + (i - 4) * 0.35, 12, p.z + (i % 3) * 0.5, p.x + (i - 4) * 0.05, 1.8, p.z, color, 0.3, 0.3 + i * 0.03, 0);
    muzzle(g, p, color, 1.6);
    twang(g, p);
    g.postfx.pulse(0.3);
    let beat = 0;
    const area = { type: 'circle', x: at.x, z: at.z, radius: RAIN.radius };
    const flow = g.combat.during(RAIN.time, (t, dt) => {
      if (walk) {
        const d = dist(at, p.aim), go = Math.min(1, (RAIN.drift * dt) / (d || 1));
        Object.assign(at, clampAim(g, p, { x: at.x + (p.aim.x - at.x) * go, z: at.z + (p.aim.z - at.z) * go }, RAIN.range));
      }
      area.x = at.x; area.z = at.z;
      // Tên rơi trước nhịp trúng 0,3 giây nên mắt thấy cắm xuống đúng lúc quái mất máu.
      for (; beat < RAIN.beats && t * RAIN.beats >= beat; beat++) {
        const first = beat === 0, last = beat === RAIN.beats - 1;
        // Trải đều suốt khoảng giữa hai nhịp nên trời lúc nào cũng đặc tên; cùng một hướng nghiêng như mưa thật.
        for (let i = 0; i < VOLLEY; i++) {
          const a = i * 2.39996 + beat * 1.3, r = RAIN.radius * Math.sqrt((i + 0.5) / VOLLEY) * 0.98;
          g.huntFx?.drop(at.x + Math.sin(a) * r, at.z + Math.cos(a) * r, { color, len: 6, size: 1.3 + (i % 3) * 0.25, lean: 0.2 + ((i * 5) % 7) * 0.05, slant: 0.8 + (((i * 3) % 5) - 2) * 0.22, delay: ((i * 7) % VOLLEY) / VOLLEY * 0.4, stick: beat > RAIN.beats - 3 ? 6 : 1.5, dust: i % 3 === 0 });
        }
        if (first || last) g.huntFx?.drop(at.x, at.z, { color, len: 9, size: last ? 4.4 : 3.2, lean: 0.3, slant: 0.8, stick: last ? 1.1 : 0.5 });
        later(g, p, 0.36, () => {
          g.audio.play('hit', { x: area.x, z: area.z, volume: 0.5 });
          g.camera.shake(first || last ? 0.4 : 0.12);
          if (first || last) g.debris?.burst(area.x, 0.3, area.z, { kind: 'stone', count: 14, speed: 6, up: 5, color: 0x6b645a });
          g.particles.emit({ x: area.x, y: 0.15, z: area.z, count: 22, color: 0x9a8f70, color2: 0x201c14, radius: RAIN.radius * 0.8, spread: 0.6, dir: [0, 1, 0], speed: 3, gravity: 9, size: 0.18, life: 0.6, blend: 'normal' });
          if (fire) g.particles.emit({ x: area.x, y: 0.2, z: area.z, count: 16, color: FLAME, color2: 0x3a0c02, radius: RAIN.radius * 0.8, spread: 0.4, speed: 2, up: 1.6, drag: 1.5, size: 0.24, life: 0.7 });
          strike(g, p, area, RAIN.mult * k, { color: fire ? 0xff9a4a : 0xd8e8a0, mark: fire ? 'burn' : 'blood', slow: pin ? 1.5 : 0 }, (m) => { if (pin && first && m.alive) g.combat.hold(m, 1); });
        });
      }
    }, () => {
      if (!fire) return;
      const { x, z } = at, ground = { type: 'circle', x, z, radius: RAIN.radius };
      g.effects.burn(x, z, { radius: RAIN.radius, color: FLAME, duration: RAIN.burn });
      for (let i = 1; i <= RAIN.burn * 2; i++) later(g, p, i * 0.5, () => strike(g, p, ground, RAIN.fire * k, { color: 0xff9a4a }));
    });
    g.huntFx?.mark(at, { kind: 'shade', radius: RAIN.radius * 1.12, color, duration: RAIN.time, flow });
  });
}

// ---- Liên Đâm
const FEND = { mult: 1.2, length: 4, width: 2.2, lunge: 4, bolt: 2, far: 9, gap: 0.095 };

function fend(g, p, aim) {
  const { k } = numsOf(p, STAB), n = up(p, 'ama_fend_more') ? 5 : 3, jump = up(p, 'ama_fend_lunge') ? Math.min(FEND.lunge, dist(p, aim) - 1.4) : 0;
  lanceUp(g, p, ['cast', 0.15, 0.12 + n * FEND.gap, 'fend'], () => {
    const { yaw, act } = p, sin = Math.sin(yaw), cos = Math.cos(yaw);
    if (jump > 0) {
      let gone = 0;
      g.combat.during(0.1, (t) => { moveCircle(g.dungeon, p, sin * jump * (t - gone), cos * jump * (t - gone)); gone = t; });
      g.particles.emit({ x: p.x, y: 0.4, z: p.z, count: 14, color: 0x9a8f70, color2: 0x201c14, dir: [-sin, 0.3, -cos], spread: 0.4, speed: 5, drag: 3, size: 0.3, life: 0.5, blend: 'normal' });
    }
    for (let i = 0; i < n; i++) later(g, p, i * FEND.gap, () => {
      if (p.act !== act && i) return;
      const lean = (i % 3 - 1) * 0.16, { x, z } = p, last = i === n - 1;
      g.audio.play('slash', { x, z, volume: 0.6 });
      // Hai nhát đầu lệch trái, lệch phải; nhát chốt xòe thành quạt năm ngọn lao thật rẽ đất.
      for (const a of last ? [-0.52, 0.52, -0.26, 0.26, 0] : [lean * 1.6]) g.huntFx?.thrust(x + sin * 0.7, 1.15 + (last ? 0 : lean), z + cos * 0.7, yaw + a, FEND.length * (last ? 1.2 - Math.abs(a) * 0.5 : 0.95), { color: VOLT, core: 0x5aa8ff, wide: last ? 0.6 : 0.8, wrap: last ? 0.3 : 0.5, duration: last ? 0.85 + Math.abs(a) * 0.3 : 0.3 });
      for (const a of last ? [-0.34, 0, 0.34] : [lean * 1.6]) g.huntFx?.furrow(x + sin * 0.9, z + cos * 0.9, yaw + a, FEND.length * (last ? 1.15 : 0.95), last ? 0.34 : 0.24, { color: 0x7a6238 });
      if (last) for (const [i, a] of [-0.5, 0, 0.5].entries()) later(g, p, 0.5 + i * 0.05, () => g.huntFx?.plant(x + Math.sin(yaw + a) * 4.3, z + Math.cos(yaw + a) * 4.3, yaw + a, { kind: 'lance', color: 0x9a7a48, size: 0.95, life: 6.5, steep: 0.8 })); // ba ngọn cắm lại cuối tầm
      if (last) g.decals?.add(x + sin * 3, z + cos * 3, { kind: 'scorch', radius: 1.9, color: VOLT, life: 8 });
      if (last) { g.huntFx?.hoop(x + sin * 2.4, 1.1, z + cos * 2.4, yaw, { color: 0xb09a48, radius: 1.7, duration: 0.35, drift: 2 }); g.debris?.burst(x + sin * 3.4, 0.2, z + cos * 3.4, { kind: 'stone', count: 8, speed: 4.5, up: 4, color: 0x6b645a }); }
      let few = FEW;
      strike(g, p, { type: 'line', x, z, yaw: yaw + lean, length: FEND.length, width: FEND.width }, FEND.mult * k, { knock: last ? 0.7 : 0.1, color: 0xf0ffa0 }, (m) => { if (few-- > 0) wallop(g, m, yaw + lean, GOLD, last ? 0.95 : 0.6); });
      if (last) g.camera.shake(0.15);
      if (!last || !has(p, 'ama_fend_arc')) return;
      const far = reach(g, x, z, yaw, FEND.far);
      for (const w of [0.9, 0.5]) g.huntFx?.arc(x + sin, 1.2, z + cos, x + sin * far, 1, z + cos * far, { width: w, life: 0.28 });
      g.audio.play('launch', { x, z, volume: 0.6 });
      for (const m of g.enemies()) if (m.alive && inShape({ type: 'line', x, z, yaw, length: far, width: 1.8 }, m.x, m.z, m.r)) shock(g, p, m, FEND.bolt * k);
    });
  });
}

// ---- Lao Độc
const VENOM = { mult: 1.4, tick: 0.42, step: 0.5, time: 4, half: 1.15, range: 12, weak: 0.25, cloud: { radius: 2.5, time: 3 } };

// Độc trên đất: vệt dài hoặc vũng tròn (length = 0). Đứng trong đó thì trúng độc.
function taint(g, p, { x, z, yaw, length }, half, seconds, k) {
  const area = length ? { type: 'line', x, z, yaw, length, width: half * 2 } : { type: 'circle', x, z, radius: half }, weak = up(p, 'ama_venom_weak');
  let beat = 0;
  const flow = g.combat.during(seconds, (t) => {
    if (t * seconds < beat * VENOM.step + 0.15) return;
    beat++;
    for (const m of g.enemies()) {
      if (!m.alive || m.invulnerable || !inShape(area, m.x, m.z, m.r)) continue;
      g.combat.expose(m, 'venom', 0, 1.6);
      if (weak) g.combat.weaken(m, VENOM.weak, 1.6);
      smite(g, p, m, VENOM.tick * k, { color: 0x9ad82a });
    }
  });
  g.huntFx?.venom(x, z, { yaw, length, half, duration: seconds, color: TOXIN, flow });
}

function venom(g, p) {
  const { k } = numsOf(p, POISON);
  lanceUp(g, p, ['cast', 0.24, 0.26, 'throw'], () => {
    const { x, z, yaw } = p;
    g.audio.play('launch', p);
    const reeks = [[], [], []];
    let drip = 0;
    const spear = loose(g, p, {
      speed: 27, range: VENOM.range, width: 0.7, mult: VENOM.mult * k, pierce: 99, opts: { knock: 0.2, color: 0x9ad82a }, look: { kind: 'spark', color: 0x000000, len: 0 },
      // Nhựa độc tuôn khỏi cán: ba dải nhớt võng dần, giọt nặng rơi và khói lục cuộn theo.
      steer(b, dt) {
        const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw);
        for (const [i, path] of reeks.entries()) { const a = b.gone * 0.9 + i * 2.1, w = 0.2 + 0.14 * i; g.huntFx?.silk(path, b.x - sin * 1.2 + cos * Math.sin(a) * w, 1.25 + Math.cos(a) * w, b.z - cos * 1.2 - sin * Math.sin(a) * w, i ? 0x6fb81e : 0xb4ea3a, 0.26 - i * 0.05, 0.75, true); }
        if ((drip -= dt) > 0) return;
        drip = 0.03;
        g.particles.emit({ x: b.x - sin, y: 1.2, z: b.z - cos, count: 3, color: 0x7ab82a, color2: 0x14240a, radius: 0.2, spread: 0.6, speed: 0.9, up: 0.3, gravity: -0.2, drag: 1, size: 0.8, life: 0.9, blend: 'normal' });
        g.particles.emit({ x: b.x - sin, y: 1.2, z: b.z - cos, count: 3, color: 0xd8ff5a, color2: 0x2c4a08, radius: 0.12, spread: 0.7, speed: 1.6, gravity: 9, size: 0.17, life: 0.6 });
      },
      onHit: (m) => g.combat.expose(m, 'venom', 0, 1.6),
      onEnd: (b) => { g.huntFx?.plant(b.x, b.z, b.yaw, { kind: 'lance', color: TOXIN, size: 1.7, life: 8, steep: 0.6 }); g.audio.play('corpseBlast', { x: b.x, z: b.z, volume: 0.3 }); chips(g, b.x, b.z, TOXIN, 18); },
    });
    gale(g, spear, 3.5, { shape: 'spear', hue: [0x8fd62a, 0x2c4a0a], core: 0x3a5a08, wide: 1.1, hold: 0.05 });
    for (let d = 2; d < VENOM.range; d += 3.2) if (cellAt(g.dungeon, toCell(x + Math.sin(yaw) * d), toCell(z + Math.cos(yaw) * d)) === 1) g.decals?.add(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, { kind: 'scorch', radius: 1.9, color: 0x5a8a14, life: 10 }); // độc rút rồi đất còn cháy đen
    taint(g, p, { x, z, yaw, length: Math.max(1, reach(g, x, z, yaw, VENOM.range)) }, VENOM.half, VENOM.time + (up(p, 'ama_venom_long') ? 2 : 0), k);
  }, TOXIN, 0x2c4a0a);
}

function plague(g, p, m) {
  if (!has(p, 'ama_venom_cloud') || !g.combat.marked(m, 'venom')) return;
  const { x, z } = m;
  later(g, p, 0.15, () => taint(g, p, { x, z, yaw: 0, length: 0 }, VENOM.cloud.radius, VENOM.cloud.time, numsOf(p, POISON).k));
}

// ---- Kích Điện
const CHARGE = { stab: 1.5, mult: 0.75, bolts: 5, more: 8, range: 9, numb: 0.5, forks: 6 };

function charged(g, p) {
  const { k } = numsOf(p, CHARGED), numb = up(p, 'ama_charged_numb');
  const winding = lanceUp(g, p, ['cast', 0.2, 0.26, 'lunge'], () => {
    const { x, z, yaw } = p, sin = Math.sin(yaw), cos = Math.cos(yaw), n = up(p, 'ama_charged_more') ? CHARGE.more : CHARGE.bolts;
    let forks = has(p, 'ama_charged_fork') ? CHARGE.forks : 0;
    g.audio.play('launch', p);
    g.huntFx?.thrust(x + sin * 0.7, 1.15, z + cos * 0.7, yaw, 2.8, { color: VOLT, core: 0x5aa8ff, wide: 1.5, duration: 0.34 });
    // Quả sấm vỡ ở mũi lao: cây sét đánh lại năm lần, mỗi lần mọc một dáng khác rồi thấp dần, không đứng im.
    g.huntFx?.solid('tree', { x: x + sin * 2.1, y: 0.02, z: z + cos * 2.1, yaw, color: 0xf2ff98, deep: 0x2f66c4, hot: 1.5, duration: 1.7, melt: 0.6, pad: 0.05, clear: 0.95, move: (o) => {
      const n = Math.min(4, Math.floor(o.t / 0.32)), t = o.t - n * 0.32, jolt = Math.sin(Math.floor(o.t * 24) * 2.4), tall = 1.4 - n * 0.2;
      o.u.uGrow.value = clamp01(0.35 + t / 0.07);
      o.u.uGone.value = Math.max(o.u.uGone.value, n < 4 ? clamp01((t - 0.2) / 0.2) : 0); // tàn giữa hai lần đánh
      o.obj.position.set(x + sin * (2.1 + n * 0.55), 0.02, z + cos * (2.1 + n * 0.55));
      o.obj.rotation.set(0, yaw + n * 2.3, jolt * 0.05);
      o.obj.scale.set(tall + jolt * 0.06, tall * (n % 2 ? 0.8 : 1.05), tall - jolt * 0.05);
    } });
    g.decals?.add(x + sin * 2.1, z + cos * 2.1, { kind: 'scorch', radius: 2.4, color: VOLT, life: 9 });
    g.debris?.burst(x + sin * 2.1, 0.2, z + cos * 2.1, { kind: 'stone', count: 9, speed: 5, up: 5, color: 0x6b645a });
    for (let i = -1; i < 2; i++) g.huntFx?.furrow(x + sin * 1.6, z + cos * 1.6, yaw + i * 0.42, 3.8 - Math.abs(i) * 0.7, 0.3, { color: 0x9a7a3a }); // gốc cây sét để lại rễ cháy
    let few = FEW;
    for (let i = 1; i <= 14; i++) later(g, p, 0.35 + i * 0.22, () => { const a = yaw + ((i * 0.37) % 1 - 0.5) * 1.3, r = 1.5 + (i % 3); g.huntFx?.arc(x + Math.sin(a) * r, 0.1, z + Math.cos(a) * r, x + Math.sin(a + 0.35) * (r + 1.3), 0.12, z + Math.cos(a + 0.35) * (r + 1.3), { color: VOLT, width: 0.42, life: 0.2 }); });
    g.camera.shake(0.18);
    g.lighting.flash(x + sin * 2, 1.2, z + cos * 2, VOLT, 24, 0.3);
    for (const m of g.enemies()) if (m.alive && inShape({ type: 'line', x, z, yaw, length: 3.6, width: 2 }, m.x, m.z, m.r)) { shock(g, p, m, CHARGE.stab * k, null, { knock: 0.4 }); if (few-- > 0) pop(g, m, yaw, GOLD, 1.35); }
    // Tia bò sát đất, ngoằn ngoèo, hơi bị quái gần hút về.
    const crawl = (from, dir, seen) => {
      let twist = 0, wait = 0;
      loose(g, p, {
        x: from.x, z: from.z, y: 0.45, yaw: dir, speed: 10, range: CHARGE.range, width: 0.5, mult: CHARGE.mult * k, look: { kind: 'spark', color: VOLT, len: 3, size: 2.6, wake: 0.4 }, fair: (m) => m !== seen,
        steer(b, dt) {
          if ((wait -= dt) <= 0) {
            wait = 0.12;
            const m = nearest(g, b, 3.5);
            twist = (g.rng.next() - 0.5) * 9 + (m && m !== seen ? Math.sin(yawTo(b, m) - b.yaw) * 7 : 0);
          }
          b.yaw += twist * dt;
        },
        onHit(m, b) {
          if (few-- > -4) pop(g, m, b.yaw, GOLD, 1);
          shock(g, p, m, 0.01);
          if (numb) g.combat.hold(m, CHARGE.numb);
          if (forks-- > 0) crawl(m, g.rng.range(0, Math.PI * 2), m);
        },
      });
    };
    for (let i = 0; i < n; i++) crawl({ x: x + sin * 1.2, z: z + cos * 1.2 }, yaw + ((i + 0.5) / n - 0.5) * 1.7, null);
  });
  // Quả sấm nén dần ở mũi lao suốt lúc lấy đà.
  g.huntFx?.solid('fruit', { color: 0xf2ff98, deep: 0x2f66c4, hot: 1.5, duration: 0.6, melt: 1, pad: 0.04, clear: 0.95, move: (o) => {
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), k1 = clamp01(o.t / 0.12);
    o.obj.position.set(p.x + sin * 1.5, 1.35, p.z + cos * 1.5);
    o.obj.rotation.set(o.t * 13, o.t * 17, 0);
    o.obj.scale.setScalar((0.25 + 0.7 * k1) * (1 + 0.1 * Math.sin(o.t * 70)));
    return !winding();
  } });
}

// ---- Lao Sấm
const FURY = { mult: 2, bolt: 1.15, range: 14, radius: 7, most: 10, chain: 0.5, twin: 0.6 };

// Bầy lao thật quấn điện nối đuôi ngọn thật `b`; ngọn thật dừng thì cả bầy lần lượt cắm quanh đó, đứng chừng giây rưỡi rồi tan. Chỉ để nhìn.
const HERD = 7;
const spot = ({ x, z, yaw }, i) => { const a = yaw + i * 2.4, r = i ? 1 + (i % 3) * 0.45 : 0; return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; };

function herd(g, b, swarm) {
  for (let i = 0; i < HERD; i++) {
    const long = i ? 3.3 - (i % 3) * 0.35 : 4.4, lag = i * 1.05, wave = i ? (i % 2 ? 1 : -1) * (0.35 + i * 0.08) : 0, start = { x: b.x, z: b.z };
    let from = null, left = false;
    g.huntFx?.missile('spear', { yaw: b.yaw, size: [long * 1.5, long * 1.5, long], color: VOLT, core: 0x5aa8ff, jag: 1, duration: 4, melt: 1, clear: 0.95, move: (o) => {
      const { position: at, rotation: turn } = o.obj, sin = Math.sin(b.yaw), cos = Math.cos(b.yaw);
      if (!swarm.land) { // đang bay: xếp hàng so le sau ngọn đầu, chưa rời tay thì chưa hiện
        const gone = Math.hypot(b.x - start.x, b.z - start.z) - lag, side = wave * clamp01(gone / 2);
        o.obj.visible = gone > 0.2;
        o.obj.scale.z = Math.min(long, Math.max(0.3, gone + 0.8)); // rút khỏi tay dài dần, không thò ra sau lưng
        at.set(b.x - sin * lag + cos * side, 1.3 + (i % 3) * 0.35, b.z - cos * lag - sin * side);
        from = null;
        return !b.flow.on; // người ném gục giữa chừng: cả bầy tắt theo
      }
      if (!from) { // ngọn chưa rời tay thì phóng nốt từ tay
        const gone = clamp01((Math.hypot(swarm.land.x - start.x, swarm.land.z - start.z) - lag) / 1.5);
        from = { x: start.x + (at.x - start.x) * gone + sin * 1.2 * (1 - gone), y: at.y + 0.5 * gone, z: start.z + (at.z - start.z) * gone + cos * 1.2 * (1 - gone), t: o.t };
      }
      const to = spot(swarm.land, i), t = o.t - from.t, go = clamp01((t - i * 0.022) / 0.1), sink = go * go;
      at.set(from.x + (to.x - from.x) * go, from.y + (0.05 - from.y) * sink, from.z + (to.z - from.z) * go);
      o.obj.visible = go > 0 || i < 3;
      o.obj.scale.z = long * (0.4 + 0.6 * clamp01(go * 2));
      turn.set(0.98 * clamp01(go * 1.5) + (go < 1 ? 0 : Math.sin(t * 55) * 0.09 * Math.exp(-t * 5)), b.yaw + Math.sin(i * 1.7) * 0.5 * go, 0); // cắm rồi còn rung cán
      o.wrap = 0.35 + 0.65 * Math.exp(-t * 3);
      o.u.uGone.value = clamp01((t - 1.6 - i * 0.05) / 0.5);
      if (!left && t > 1.6 + i * 0.05) { // điện tắt, lao phép tan, lõi gỗ cháy còn cắm lại
        left = true;
        g.huntFx.plant(to.x, to.z, b.yaw + Math.sin(i * 1.7) * 0.5, { kind: 'lance', color: 0x6a5a40, size: long * 0.46, life: 5.5, dust: false, steep: 0.83 });
      }
      return t > 2.1 + i * 0.05;
    } });
  }
}

function hurl(g, p, k) {
  const chain = up(p, 'ama_fury_chain'), core = up(p, 'ama_fury_core');
  g.audio.play('launch', p);
  const swarm = { land: null }, lead = loose(g, p, {
    speed: 30, range: FURY.range, width: 0.6, mult: FURY.mult * k * (core ? 2 : 1), opts: { knock: 0.6, color: 0xf0ffa0, launch: core ? 6 : 0 }, look: { kind: 'lance', color: VOLT, len: 5, size: 1.25 },
    onEnd({ x, z, yaw, hit }) {
      swarm.land = { x, z, yaw, t: 0 };
      g.decals?.add(x, z, { kind: 'scorch', radius: 2.8, color: 0x3f7ad8, life: 9 });
      // Cả bầy cày đất theo đà ném: năm luống song song, không tỏa tia.
      for (let i = -2; i <= 2; i++) g.huntFx?.furrow(x + Math.cos(yaw) * i * 0.62 - Math.sin(yaw) * 2, z - Math.sin(yaw) * i * 0.62 - Math.cos(yaw) * 2, yaw, 3.6 - Math.abs(i) * 0.6, 0.36, { color: 0x4a6ea8, duration: 9 });
      thunderclap(g, x, z, 1.9);
      // Bầy lao còn cắm thành vòng, điện nhảy từ cán này sang cán kia.
      for (let i = 1; i <= 16; i++) later(g, p, 0.2 + i * 0.19, () => {
        const [a, b] = [spot(swarm.land, i % HERD), spot(swarm.land, (i * 3 + 1) % HERD)];
        g.huntFx?.arc(a.x, 1.5, a.z, b.x, 1.3, b.z, { color: VOLT, width: 0.75, life: 0.22 });
      });
      for (const m of hit) g.combat.expose(m, 'shock', 0, SHOCK_TIME);
      const from = { x, z, y: 0.8 }, list = around(g, from, FURY.radius, FURY.most);
      for (let i = list.length; i < 6; i++) g.rng.next(); // giữ số lần rút như trước: xúc xắc của trận đấu không được đổi theo hình
      // Điện chạy khép vòng qua đuôi các cán lao, thành lồng sét chứ không tỏa tia.
      for (let i = 0; i < 7; i++) { const a = spot(swarm.land, i), c = spot(swarm.land, (i + 1) % HERD); g.huntFx?.arc(a.x, 2.6, a.z, c.x, 2.4, c.z, { color: VOLT, width: 0.8, life: 0.4 }); }
      let few = FEW;
      for (const m of list) {
        shock(g, p, m, FURY.bolt * k, from);
        if (few-- > 0) pop(g, m, yawTo(from, m), GOLD, 1.35);
        if (!chain) continue;
        const next = nearest(g, m, 5, new Set([m]));
        if (next) later(g, p, 0.1, () => { if (next.alive) shock(g, p, next, FURY.bolt * FURY.chain * k, m); });
      }
    },
  });
  herd(g, lead, swarm);
}

function fury(g, p) {
  const { k } = numsOf(p, THUNDER);
  lanceUp(g, p, ['cast', 0.25, 0.28, 'throw'], () => {
    hurl(g, p, k);
    if (has(p, 'ama_fury_twin')) later(g, p, 0.25, () => hurl(g, p, k * FURY.twin));
  });
}

// ---- Cọc Sét
const ROD = { mult: 0.75, time: 9, step: 0.6, range: 6, wide: 2.5, aim: 12, foes: 2, end: 3.5, radius: 4 };

function rod(g, p, aim) {
  const { k } = numsOf(p, PYLON), at = clampAim(g, p, aim, ROD.aim), range = ROD.range + (up(p, 'ama_rod_wide') ? ROD.wide : 0), foes = ROD.foes + (up(p, 'ama_rod_fork') ? 1 : 0), top = { ...at, y: 3 };
  // Giơ tay gọi cọc từ trời, khác hẳn dáng ném của Lao Độc và Lao Sấm; vành điện báo chỗ cọc sắp cắm.
  g.huntFx?.mark(at, { kind: 'storm', radius: 1.8, color: VOLT, duration: 0.5 });
  windUp(g, p, ['cast', 0.26, 0.3, 'cast'], draw(1.6, VOLT, VOLT_DEEP), () => {
    let beats = 0, last = -9;
    const flow = g.combat.during(ROD.time, (t) => {
      if (t * ROD.time < 0.35 + beats * ROD.step) return;
      if (!beats) thunderclap(g, at.x, at.z, 2);
      beats++;
      last = t * ROD.time;
      const list = around(g, at, range, foes);
      if (list.length) g.audio.play('launch', { ...at, volume: 0.35 });
      else if (beats % 3 === 0) g.huntFx?.arc(at.x, 3, at.z, at.x + Math.sin(beats) * 1.4, 0.1, at.z + Math.cos(beats) * 1.4, { width: 0.3 });
      for (const m of list) { shock(g, p, m, ROD.mult * k, top, { mark: 'shock' }); g.huntFx?.impact(m.x, 1.1, m.z, yawTo(at, m), VOLT, 0.9); }
      for (const s of [0, 2.1, 4.2]) g.huntFx?.arc(at.x + Math.sin(beats + s) * 0.35, 3.1, at.z + Math.cos(beats + s) * 0.35, at.x + Math.sin(beats + s + 2) * 0.3, 0.3, at.z + Math.cos(beats + s + 2) * 0.3, { width: 0.35, life: 0.3 });
      g.particles.emit({ x: at.x, y: 3, z: at.z, count: 5, color: 0xf6ffc8, color2: VOLT_DEEP, spread: 1, speed: 2.5, drag: 2, size: 0.12, life: 0.4 });
    }, () => {
      if (!has(p, 'ama_rod_end')) return;
      g.huntFx?.beam(at.x, at.z, { width: 1.5 });
      g.huntFx?.arc(at.x + 1, 12, at.z, at.x, 0, at.z, { width: 1.3, life: 0.35 });
      thunderclap(g, at.x, at.z, ROD.radius, true);
      for (const m of around(g, at, ROD.radius)) shock(g, p, m, ROD.end * k, null, { launch: 6 });
    });
    // Cọc là ngọn lao khổng lồ bằng gỗ thép cắm sâu trong ụ đá; mỗi nhịp giật thì cán rung, điện dâng lên rồi rút.
    const tilt = Math.PI / 2 - 0.13;
    g.huntFx?.streak(at.x, 14, at.z, at.x, 0, at.z, VOLT, 0.9, 0.3, 4);
    g.huntFx?.missile('spear', { size: [7.5, 7.5, 4.4], color: VOLT, core: 0x5aa8ff, jag: 1, duration: ROD.time + 0.6, melt: 1, clear: 0.95, move: (o) => {
      const fall = clamp01(o.t / 0.3), beat = Math.exp(-Math.max(0, o.t - last) * 7), rung = fall < 1 ? 0 : Math.sin(o.t * 70) * 0.05 * beat;
      o.obj.position.set(at.x, 12 * (1 - fall) - 0.75, at.z);
      o.obj.rotation.set(tilt + rung, Math.PI * 0.75, 0);
      o.wrap = 0.3 + 1.1 * beat;
      if (!flow.on) o.u.uGone.value = clamp01((o.t - ROD.time) / 0.5);
      return !flow.on && o.t < ROD.time - 0.1;
    } });
    later(g, p, 0.3, () => {
      for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.2; g.debris?.burst(at.x + Math.sin(a) * 0.6, 0.15, at.z + Math.cos(a) * 0.6, { kind: 'stone', count: 1, speed: 1.6, up: 2.4, color: 0x6b645a }); }
      g.decals?.add(at.x, at.z, { kind: 'scorch', radius: 2.6, color: VOLT, life: 14 });
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5; g.huntFx?.plant(at.x + Math.sin(a) * 1.15, at.z + Math.cos(a) * 1.15, a + Math.PI, { kind: 'lance', color: 0x9a7a48, size: 0.75, life: ROD.time + 2, steep: 0.86 }); } // bốn cọc phụ chống quanh
    });
    g.huntFx?.mark(at, { kind: 'storm', radius: range, color: 0xb4c448, duration: ROD.time, flow });
  });
}

// ---- Sấm Giáng
const DIVE = { mult: 8, radius: 5, range: 13, time: 0.62, field: 0.6, cut: 3, most: 15, echo: 2, bolts: 6, far: 10 };

function dive(g, p, aim) {
  const { k } = numsOf(p, BOLT), at = clampAim(g, p, aim, DIVE.range), { book } = p;
  g.audio.play('charge', p);
  lanceUp(g, p, ['cast', 0.22, 0.05, 'dash'], () => {
    const from = { x: p.x, z: p.z }, yaw = yawTo(from, at);
    p.mistUntil = g.time + DIVE.time + 0.05;
    p.perform('cast', DIVE.time, 0.3, null, 'throw');
    g.huntFx?.mark(from, { kind: 'volt', radius: 3, color: VOLT, duration: 0.5 });
    g.huntFx?.mark(at, { kind: 'aim', radius: 3.6, color: 0xf2ffb0, duration: DIVE.time + 0.1 });
    const path = [];
    let bolts = 0;
    g.debris?.burst(p.x, 0.2, p.z, { kind: 'stone', count: 8, speed: 4, up: 4, color: 0x6b645a });
    g.audio.play('dash', p);
    g.combat.during(DIVE.time, (t) => {
      p.dash.time = 0; // đang ở trên trời thì không lướt được
      p.x = from.x + (at.x - from.x) * t;
      p.z = from.z + (at.z - from.z) * t;
      p.yaw = yaw;
      p.y = Math.sin(Math.min(1, t * 1.02) * Math.PI) * 5.2;
      g.huntFx?.silk(path, p.x, p.y + 1.1, p.z, 0xf2ffb0, 0.6, 0.45);
      // Trời dẫn đường: tia mảnh giáng trước xuống chỗ sắp đáp.
      for (; bolts < 4 && t > 0.3 + bolts * 0.17; bolts++) g.huntFx?.arc(at.x + Math.sin(bolts * 2.2) * 1.5, 11, at.z + Math.cos(bolts * 2.2), at.x, 0, at.z, { color: 0xf6ffd0, width: 0.6 + bolts * 0.12, life: 0.2 });
      g.particles.emit({ x: p.x, y: p.y + 1, z: p.z, count: 3, color: 0xf6ffc8, color2: VOLT_DEEP, radius: 0.5, spread: 1, speed: 1.5, drag: 1, size: 0.16, life: 0.5 });
    }, () => {
      const { x, z } = at;
      p.y = 0;
      g.huntFx?.beam(x, z, { width: 2.6, life: 0.7 });
      for (let i = 0; i < 9; i++) { const a = i * 0.7; g.huntFx?.arc(x, 0.5, z, x + Math.sin(a) * DIVE.radius, 0.1, z + Math.cos(a) * DIVE.radius, { width: 0.7, life: 0.35 }); }
      g.huntFx?.arc(x + 1.5, 13, z, x, 0, z, { width: 1.6, life: 0.4 });
      thunderclap(g, x, z, DIVE.radius, true, true);
      g.decals?.add(x, z, { kind: 'crack', radius: DIVE.radius, color: VOLT_DEEP, life: 14 });
      g.debris?.burst(x, 0.3, z, { kind: 'stone', count: 18, speed: 7, up: 7, color: 0x6b645a });
      g.combat.hitStop(0.08);
      g.postfx.pulse(0.5);
      let cut = up(p, 'ama_dive_hunger') ? DIVE.most : 0;
      for (const m of around(g, at, DIVE.radius)) {
        shock(g, p, m, DIVE.mult * k, null, { launch: 8, knock: 1 });
        if (!m.alive && cut > 0) { cut -= DIVE.cut; if (book?.ama_dive) book.ama_dive.cd = Math.max(0, book.ama_dive.cd - DIVE.cut); }
      }
      if (up(p, 'ama_dive_field')) {
        for (let i = 1; i <= 8; i++) later(g, p, i * 0.5, () => {
          for (let j = 0; j < 4; j++) { const a = i + j * 1.6, r = DIVE.radius * 0.8; g.huntFx?.arc(x + Math.sin(a) * r, 0.1, z + Math.cos(a) * r, x + Math.sin(a + 1.9) * r * 0.6, 0.2, z + Math.cos(a + 1.9) * r * 0.6, { width: 0.4 }); }
          for (const m of around(g, at, DIVE.radius)) shock(g, p, m, DIVE.field * k);
        });
      }
      if (has(p, 'ama_dive_echo')) for (let i = 1; i <= DIVE.bolts; i++) later(g, p, 0.3 + i * 0.18, () => {
        const list = around(g, at, DIVE.far);
        if (!list.length) return;
        const m = list[Math.floor(g.rng.next() * list.length)];
        g.huntFx?.arc(m.x + 0.8, 12, m.z, m.x, 0, m.z, { width: 1.1, life: 0.3 });
        thunderclap(g, m.x, m.z, 1.6, false, true);
        shock(g, p, m, DIVE.echo * k);
      });
    });
  });
}

// Chủ chốt Sấm Dội: xác Nhiễm Điện nổ. Tiếng nổ không gieo thêm dấu nên chuỗi tự tắt.
function thunder(g, p, m) {
  if (!up(p, 'javelin_key') || !g.combat.marked(m, 'shock')) return;
  const { x, z } = m;
  later(g, p, 0.12, () => {
    thunderclap(g, x, z, RULE.thunder.radius);
    for (const o of around(g, { x, z }, RULE.thunder.radius)) { g.huntFx?.arc(x, 0.8, z, o.x, 1.1, o.z, {}); smite(g, p, o, RULE.thunder.mult, { color: 0xf0ffa0 }); }
  });
}

// Những thứ người này phải nhớ giữa các khung: chỗ đứng khung trước, đã đứng yên bao lâu, lần phóng Tĩnh Điện kế tiếp.
const memo = (p) => (p.hunter ??= { x: p.x, z: p.z, still: 0, dashing: false, sparkAt: 0 });

// Tĩnh Điện: nghỉ 0,25 giây để tên bắn nhanh không thành máy phát sét.
function crackle(g, p, m) {
  const rank = p.tree.rank('ama_static'), mind = memo(p);
  if (!rank || g.time < mind.sparkAt || !g.rng.chance(RULE.spark.chance * rank)) return;
  mind.sparkAt = g.time + 0.25;
  const next = nearest(g, m, RULE.spark.range, new Set([m]));
  if (next) later(g, p, 0.03, () => { if (next.alive) shock(g, p, next, RULE.spark.mult, m); });
}

// ---- Lui Bắn
const VAULT = { mult: 1.1, back: 5.5, time: 0.24, ghost: 2, slow: 2 };

function vault(g, p) {
  const { k } = numsOf(p, LEAP);
  windUp(g, p, ['cast', 0.07, 0.26, 'shoot'], draw(1.2, JADE, 0x0c3a28), () => {
    const { x, z, yaw } = p, sin = Math.sin(yaw), cos = Math.cos(yaw), n = up(p, 'ama_vault_fan') ? 5 : 3, slow = up(p, 'ama_vault_trap') ? VAULT.slow : 0;
    const paths = [[], []];
    let gone = 0;
    p.mistUntil = g.time + VAULT.time;
    g.audio.play('dash', p);
    g.particles.emit({ x, y: 0.2, z, count: 20, color: 0x9a8f70, color2: 0x201c14, dir: [sin, 0.4, cos], spread: 0.6, speed: 5, drag: 2.5, size: 0.4, life: 0.6, blend: 'normal' });
    for (let i = 0; i < n; i++) loose(g, p, { yaw: yaw + (i - (n - 1) / 2) * 0.16, range: 13, mult: VAULT.mult * k, opts: { knock: 0.8, slow }, look: arrow(JADE, { len: 6, size: 2, wake: 1 }), onHit: (m, b) => { land(g, m, b, JADE, 1); g.huntFx?.hoop(m.x, 1.2, m.z, yaw, { color: JADE, radius: 1.2 }); } });
    twang(g, p);
    // Đạp đất bật lùi: gió bung hai lớp, đất toạc theo gót, một hàng tên cắm chắn chỗ vừa đứng.
    for (const i of [0, 1]) g.huntFx?.hoop(x + sin * (0.6 + i * 0.9), 1.1, z + cos * (0.6 + i * 0.9), yaw, { color: JADE, radius: 2.3 - i * 0.7, duration: 0.45 + i * 0.12, drift: 2.4 });
    g.huntFx?.mark({ x, z }, { kind: 'fan', radius: 6.5, half: 0.62, yaw, color: JADE, duration: 3 });
    for (const s of [-0.16, 0.16]) g.huntFx?.furrow(x + cos * s * 1.6, z - sin * s * 1.6, yaw + Math.PI, VAULT.back * 0.62, 0.34, { color: JADE });
    for (let i = 0; i < 5; i++) { const s = (i - 2) * 0.62; g.huntFx?.drop(x + cos * s + sin * (1.5 - Math.abs(s) * 0.25), z - sin * s + cos * (1.5 - Math.abs(s) * 0.25), { color: JADE, len: 5, size: 1.7, from: 5, speed: 30, delay: i * 0.02, lean: 0.35, slant: Math.atan2(cos, sin), stick: 7, dust: true }); }
    g.huntFx?.scatter(x, 0.8, z, { color: 0x8fd08a, count: 16, speed: 5, up: 2.6, life: 2 });
    g.combat.during(VAULT.time, (t) => {
      const far = 1 - (1 - t) ** 2;
      moveCircle(g.dungeon, p, -sin * VAULT.back * (far - gone), -cos * VAULT.back * (far - gone));
      gone = far;
      p.y = Math.sin(t * Math.PI) * 0.9;
      for (const [i, s] of [-0.3, 0.3].entries()) g.huntFx?.silk(paths[i], p.x + cos * s, p.y + 0.9 + s, p.z - sin * s, JADE, 0.34, 0.6);
    }, () => {
      p.y = 0;
      g.particles.emit({ x: p.x, y: 0.15, z: p.z, count: 14, color: 0x9a8f70, color2: 0x201c14, radius: 0.4, spread: 0.9, speed: 4, drag: 3, size: 0.4, life: 0.6, blend: 'normal' });
      g.huntFx?.scatter(p.x, 0.6, p.z, { color: 0xc8d86a, count: 10, speed: 3, life: 1.8 });
      g.huntFx?.furrow(p.x + sin * 1.8, p.z + cos * 1.8, yaw + Math.PI, 2.4, 0.42, { color: JADE });
    });
    if (has(p, 'ama_vault_ghost')) puppet(g, p, x, z, VAULT.ghost);
  });
}

// ---- Gió Đứng
const HUSH = { time: 7, radius: 7, crawl: 5, sight: 0.12, guard: 0.2, turn: 1.5, back: 17, mult: 0.8 };

function hush(g, p) {
  const { k } = numsOf(p, WIND);
  windUp(g, p, ['cast', 0.16, 0.24, 'cast'], draw(2.6, JADE, 0x0c3a28), () => {
    const sight = up(p, 'ama_slow_sight'), turn = has(p, 'ama_slow_turn');
    if (up(p, 'ama_slow_still')) p.buff('ama_slow_still', HUSH.time, { name: 'Tâm Lặng', color: '#7fd0a0', guard: HUSH.guard });
    g.audio.play('mist', p);
    g.particles.emit({ x: p.x, y: 0.2, z: p.z, count: 40, color: 0x8f9a86, color2: 0x1c211c, radius: 1, spread: 0.95, speed: 13, up: 0.6, drag: 2.4, size: 0.7, life: 0.8, blend: 'normal' });
    // Dây gai trồi lên khóa chân từng con trong vùng, con vào sau cũng dính.
    const snared = new Set(), snare = (m) => { if (snared.has(m)) return; snared.add(m); g.huntFx?.sign(m, 'vine', { life: HUSH.time }); };
    strike(g, p, { type: 'circle', x: p.x, z: p.z, radius: HUSH.radius }, HUSH.mult * k, { knock: 1.2, color: 0xbff0d8, mark: 'venom' }, snare);
    const flow = g.combat.during(HUSH.time, () => {
      for (const b of g.projectiles.pool.active) {
        const v = Math.hypot(b.vx, b.vz);
        if (b.source || dist(b, p) > HUSH.radius) continue;
        if (turn) { // đổi phe rồi trả lại chủ
          const s = HUSH.back / (v || 1);
          Object.assign(b, { source: p, owner: null, mult: HUSH.turn, vx: -b.vx * s, vz: -b.vz * s, life: 1.2, hit: { color: 0xbff0d8 } });
          glint(g, b.x, b.y, b.z, JADE, 1);
        } else if (v > HUSH.crawl) {
          const s = HUSH.crawl / v;
          Object.assign(b, { vx: b.vx * s, vz: b.vz * s, life: b.life / s });
        }
      }
      for (const m of g.enemies()) {
        if (!m.alive || dist(m, p) > HUSH.radius + m.r) continue;
        m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + 0.3);
        snare(m);
        if (sight) g.combat.expose(m, 'sight', HUSH.sight, 0.3);
      }
    });
    g.huntFx?.mark(p, { kind: 'wind', radius: HUSH.radius * 1.08, color: JADE, duration: HUSH.time, flow });
    // Sóng gió có khối quét ra ngay lúc buông tay; vùng gió đứng thì hiện sau lưng nó.
    g.huntFx?.solid('cyclone', { x: p.x, y: 0.02, z: p.z, yaw: p.yaw, color: 0x9adcb8, deep: 0x1c6a4e, hot: 0.4, duration: 1.05, melt: 0.35, pad: 0.03, clear: 0.6, move: (o) => {
      const k = 1 - (1 - clamp01(o.t / 0.5)) ** 3, r = 1.2 + 2.4 * k;
      o.obj.scale.set(r, 1.2 + 3.2 * k, r);
      o.obj.rotation.y = p.yaw + o.t * 9;
    } });
    // Gió cày hai vòng rãnh cong quanh chỗ đứng, bụi vàng đọng lại sau khi gió tắt.
    for (let i = 0; i < 14; i++) { const a = i * 0.898, r = HUSH.radius * (i % 2 ? 0.82 : 0.5); g.huntFx?.furrow(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, a + 1.75, 2.5, 0.36, { color: 0xb89a4a, duration: 9.5 }); }
    g.huntFx?.gust(p, { radius: HUSH.radius, color: JADE, duration: HUSH.time, flow });
    for (const color of [0x8fd08a, 0xc8d86a, 0x5aa878]) g.huntFx?.scatter(p.x, 1, p.z, { color, count: 15, life: HUSH.time, size: 1.15, orbit: { target: p, radius: HUSH.radius, flow } });
  });
}

// ---- Hình Nhân
const DOLL = { time: 6, more: 3, range: 12, taunt: 9, blast: 3, radius: 3.5, pop: 1.2 };

// Dựng hình nhân tại (x, z): quái thường quanh đó quay sang đánh nó cho tới khi nó tan.
function puppet(g, p, x, z, seconds, blast = 0) {
  const m = g.minions.summon('decoy', x, z, { life: seconds });
  if (!m) return;
  if (g.huntFx && m.rig?.group) m.rig.group.visible = false; // bù nhìn rơm đứng thay; lính mồi dùng bể riêng nên không phải bật lại
  g.particles.emit({ x, y: 0.15, z, count: 24, color: 0x9a8f70, color2: 0x201c14, radius: 0.5, spread: 0.9, speed: 4.5, drag: 3, size: 0.5, life: 0.7, blend: 'normal' });
  g.particles.emit({ x, y: 0.3, z, count: 16, color: JADE, color2: 0x0c3a28, radius: 0.7, spread: 0.4, dir: [0, 1, 0], speed: 3.4, drag: 1.4, size: 0.18, life: 0.8 });
  g.audio.play('spirit', { x, z, volume: 0.6 });
  let call = 0;
  const flow = g.combat.during(seconds + 0.2, (t) => {
    if (m.alive) {
      if (t * seconds < call) return;
      call += 0.5;
      for (const o of g.enemies()) if (o.alive && !o.heavy && o.target !== undefined && dist(o, m) < DOLL.taunt) o.target = m;
      return;
    }
    flow.on = false;
    if (!blast) return;
    g.effects.shockwave(x, z, { radius: DOLL.radius * 1.15, color: FLAME, duration: 0.45 });
    g.particles.emit({ x, y: 0.8, z, count: 50, color: FLAME, color2: 0x3a0c02, radius: 0.6, spread: 1, speed: 9, up: 2, drag: 2.4, size: 0.26, life: 0.7 });
    g.lighting.flash(x, 1.5, z, FLAME, 36, 0.4);
    g.audio.play('explosion', { x, z, volume: 0.7 });
    g.camera.shake(0.4);
    strike(g, p, { type: 'circle', x, z, radius: DOLL.radius }, blast, { knock: 1, launch: 5, color: 0xff9a4a });
  });
  g.huntFx?.doll(m, flow);
  g.huntFx?.mark(m, { kind: 'wind', radius: 3.8, color: JADE, duration: seconds, flow });
  g.huntFx?.scatter(x, 1, z, { color: 0x8fe0b0, count: 14, life: seconds, orbit: { target: m, radius: 2.4, flow } });
}

function decoy(g, p, aim) {
  const { k } = numsOf(p, DOUBLE), at = clampAim(g, p, aim, DOLL.range);
  huntUp(g, p, ['cast', 0.2, 0.24, 'cast'], JADE, () => {
    const time = DOLL.time + (up(p, 'ama_decoy_tough') ? DOLL.more : 0), blast = up(p, 'ama_decoy_blast') ? DOLL.blast * k : 0;
    for (const o of has(p, 'ama_decoy_pair') ? [at, { x: p.x, z: p.z }] : [at]) {
      puppet(g, p, o.x, o.z, time, blast);
      strike(g, p, { type: 'circle', x: o.x, z: o.z, radius: DOLL.radius }, DOLL.pop * k, { color: 0xbff0d8, slow: 1.5 });
    }
  });
}

// ---- Nhịp Săn
const HUNTING = { time: 8, haste: 0.15, pace: 0.15, might: 0.06, more: 1, most: 6, sip: 0.008, hop: 0.6 };

function hunt(g, p) {
  const { k } = numsOf(p, RUSH);
  huntUp(g, p, ['cast', 0.14, 0.18, 'cast'], AMBER, () => {
    const hop = has(p, 'ama_hunt_ricochet'), sip = up(p, 'ama_hunt_sip');
    p.buff('ama_hunt', HUNTING.time, {
      name: 'Nhịp Săn', color: '#ff8a4a', haste: HUNTING.haste, pace: HUNTING.pace, might: HUNTING.might * k, spare: HUNTING.most,
      // Đòn thường gọi mỗi khi một mũi trúng đích, xem strike trong data.js.
      land(m, mult) {
        if (sip) g.combat.heal(p, p.maxHp * HUNTING.sip);
        const next = hop && nearest(g, m, 6, new Set([m]));
        if (next) loose(g, p, { x: m.x, z: m.z, yaw: yawTo(m, next), range: 8, width: 0.5, mult: mult * HUNTING.hop, fair: (o) => o !== m, look: arrow(AMBER, { size: 1.3, wake: 1 }) });
      },
    });
    g.audio.play('roar', { x: p.x, z: p.z, volume: 0.3 });
    g.huntFx?.scatter(p.x, 1.8, p.z, { kind: 'feather', color: 0xffcf86, count: 22, speed: 4.5, up: 3.2, life: 2.2, size: 1.3 });
    g.particles.emit({ x: p.x, y: 0.2, z: p.z, count: 22, color: AMBER, color2: 0x3a2404, radius: 0.9, spread: 0.3, dir: [0, 1, 0], speed: 5, drag: 1.5, size: 0.12, life: 0.9 });
    const flow = g.combat.during(HUNTING.time + HUNTING.most, () => { if (!p.buffs.ama_hunt) flow.on = false; });
    g.huntFx?.hawk(p, { color: AMBER, flow });
    // Ưng quét qua đầu từng con quanh đó, để lại ba vết vuốt trên mình nó suốt lúc săn; chỉ là dấu, không tính sát thương.
    around(g, p, 8, 10).forEach((m, i) => later(g, p, 0.3 + i * 0.05, () => {
      if (!m.alive) return;
      const yaw = yawTo(p, m);
      g.huntFx?.sign(m, 'claw', { life: HUNTING.time });
      g.huntFx?.impact(m.x, 1.2, m.z, yaw, AMBER, 0.7);
      m.rig.flash(0.5, Math.sin(yaw), Math.cos(yaw)); m.rig.scar?.('blood');
    }));
    // Ưng sà xuống: đất loé vàng, vuốt cào ba rãnh trước mặt.
    g.huntFx?.mark({ x: p.x, z: p.z }, { kind: 'dawn', radius: 3.4, color: AMBER, duration: 1.1 });
    for (const s of [-1, 0, 1]) g.huntFx?.furrow(p.x + Math.sin(p.yaw) + Math.cos(p.yaw) * s * 0.5, p.z + Math.cos(p.yaw) - Math.sin(p.yaw) * s * 0.5, p.yaw + s * 0.14, s ? 2.3 : 2.9, 0.42, { color: AMBER });
  });
}

function chase(g, p) {
  const buff = p.buffs.ama_hunt;
  if (!buff || !(buff.spare > 0) || !up(p, 'ama_hunt_long')) return;
  buff.spare -= HUNTING.more;
  buff.until += HUNTING.more;
}

// ---- Ấn Con Mồi
const PREY = { time: 6, range: 15, amp: 0.05, share: 0.4, deep: 0.55, floor: 1.6, cap: 6, leaps: 3, leap: 8, pack: 6, radius: 3.5, splash: 0.4 };

function brand(g, p, m, k, leaps) {
  const { combat } = g, share = up(p, 'ama_prey_deep') ? PREY.deep : PREY.share, from = m.hp;
  combat.expose(m, 'prey', PREY.amp, PREY.time);
  g.audio.play('curse', { x: m.x, z: m.z, volume: 0.6 });
  const burst = () => {
    const { x, z } = m, mult = Math.min(PREY.cap, PREY.floor + (Math.max(0, from - Math.max(0, m.hp)) * share) / p.stats.damage) * k, dead = !m.alive;
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; g.huntFx?.furrow(x + Math.sin(a) * PREY.radius, z + Math.cos(a) * PREY.radius, a + Math.PI, PREY.radius * 0.8, 0.6, { color: HUNT, duration: 9 }); } // bốn nhát chụm vào tâm, như ấn trên đầu
    for (let i = 0; i < 6; i++) g.huntFx?.drop(x + Math.sin(i * 1.05) * 0.35, z + Math.cos(i * 1.05) * 0.35, { color: HUNT, len: 5, size: 1.9, from: 3.2, speed: 40, lean: 0.8, slant: -i * 1.05 - Math.PI / 2, stick: 7, dust: true });
    g.lighting.flash(x, 1.5, z, HUNT, 26, 0.35);
    g.audio.play('crit', { x, z });
    if (!dead) smite(g, p, m, mult, { color: 0xffb08a });
    for (const o of around(g, { x, z }, PREY.radius)) if (o !== m) smite(g, p, o, mult * PREY.splash, { color: 0xffb08a, knock: 0.4 });
    if (!dead || !leaps || !up(p, 'ama_prey_leap')) return;
    const next = nearest(g, { x, z }, PREY.leap, new Set([m]));
    if (next) brand(g, p, next, k, leaps - 1);
  };
  const flow = combat.during(PREY.time, () => { if (!m.alive) { flow.on = false; burst(); } }, burst);
  // Ấn lớn treo trên đầu là thứ đọc được giữa đám đông; ba mũi tên lượn sát vòng ngoài, lần lượt bẻ hướng cắm vào nó.
  g.huntFx?.sign(m, 'brand', { life: PREY.time, size: 0.72 });
  for (let i = 0; i < 3; i++) {
    const leave = 1.2 + i * 1.5;
    g.huntFx?.missile('arrow', { size: [3, 3, 2.5], color: HUNT, core: 0xfff0b8, wrap: 0.5, duration: PREY.time + 1, melt: 1, move: (o) => {
      const { t } = o, at = Math.min(t, leave), k = clamp01((t - leave) / 0.15), open = (1 - clamp01(at / 0.25)) ** 2, a = i * 2.094 + at * 3.4, r = (m.r + 1.25 + open * 2.4) * (1 - k * k);
      const y = 1.75 + open * 2 + Math.sin(at * 2.6 + i * 2) * 0.4, turn = clamp01(k * 4);
      o.obj.position.set(m.x + Math.sin(a) * r, y + (1.1 - y) * k * k, m.z + Math.cos(a) * r);
      o.obj.rotation.set(-Math.cos(at * 2.6 + i * 2) * 0.3 * (1 - turn) + 0.3 * turn, a + Math.PI * (0.56 + 0.44 * turn), t * 5);
      if (k >= 1 && flow.on) {
        g.huntFx.stick(m, a + Math.PI, { color: HUNT, size: 1.5, life: PREY.time - t });
        g.huntFx.impact(m.x, 1.15, m.z, a + Math.PI, HUNT, 0.9);
        g.lighting.flash(m.x, 1.5, m.z, HUNT, 14, 0.2);
        if (m.alive) m.rig.flash(0.4, -Math.sin(a), -Math.cos(a));
      }
      return k >= 1 || !flow.on;
    } });
  }
  g.huntFx?.streak(m.x, 1.3, m.z, p.x, 1.5, p.z, HUNT, 0.3, 0.3, 4);
  if (m.alive) m.rig.scar?.('holy');
  g.decals?.add(m.x, m.z, { kind: 'scorch', radius: m.r + 1.5, color: HUNT, life: 8 });
  g.huntFx?.ring(m, { radius: m.r + 1.15, from: m.r + 3.4, color: HUNT, duration: PREY.time, flow });
}

function prey(g, p, aim) {
  const m = around(g, p, PREY.range).reduce((a, b) => (a && dist(a, aim) <= dist(b, aim) ? a : b), null);
  if (!m) return 'Không có mục tiêu trong tầm';
  const { k } = numsOf(p, MARK);
  huntUp(g, p, ['cast', 0.16, 0.22, 'cast'], HUNT, () => {
    for (const o of has(p, 'ama_prey_pack') ? around(g, m, PREY.pack, 3) : [m]) if (o.alive) brand(g, p, o, k, PREY.leaps);
  });
  return null;
}

// ---- Nữ Thần Chiến Tranh
const VALK = { time: 20, more: 8, land: 3, radius: 4.5, storm: { every: 2, foes: 4, range: 6, mult: 0.8 } };

function goddess(g, p, x, z, seconds, k) {
  g.huntFx?.beam(x, z, { color: 0xc8a050, width: 2.2, height: 15, life: 0.55, soft: true });
  g.huntFx?.mark({ x, z }, { kind: 'dawn', radius: 4.6, color: 0xa88448, duration: 1.1 });
  g.audio.play('portal', { x, z, volume: 0.7 });
  later(g, p, 0.3, () => {
    const m = g.minions.summon('valkyrie', x, z, { life: seconds });
    g.particles.emit({ x, y: 0.2, z, count: 46, color: 0xffd88a, color2: 0x5a3a10, radius: 0.8, spread: 0.95, speed: VALK.radius * 3, up: 1.4, gravity: 2, drag: 2.6, size: 0.16, life: 0.7 });
    g.particles.emit({ x, y: 0.2, z, count: 34, color: 0x8a7a60, color2: 0x1c1812, radius: 0.8, spread: 0.95, speed: VALK.radius * 2.2, up: 1, drag: 2.6, size: 0.8, life: 0.8, blend: 'normal' });
    g.lighting.flash(x, 3, z, 0xffd88a, 24, 0.5);
    g.debris?.burst(x, 0.3, z, { kind: 'stone', count: 12, speed: 6, up: 5, color: 0x6b645a });
    g.decals?.add(x, z, { kind: 'scorch', radius: 2.6, color: 0xc88a30, life: 14 });
    // Tám lông vũ lớn cắm quanh chỗ đáp thành vành, thay cho vết nứt rễ đen.
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.4; g.huntFx?.furrow(x + Math.sin(a) * 3.1, z + Math.cos(a) * 3.1, a + 1.75, 2.1, 0.42, { color: 0xc8963c, duration: 12 }); }
    g.huntFx?.scatter(x, 3.4, z, { kind: 'feather', color: FEATHER, count: 34, speed: 5, up: 1.5, radius: 1.6, life: 3, size: 1.5 });
    g.audio.play('slam', { x, z });
    g.camera.shake(0.6);
    strike(g, p, { type: 'circle', x, z, radius: VALK.radius }, VALK.land * k, { knock: 1.2, launch: 7, color: 0xffe08a, mark: 'holy' });
    if (!m) return;
    m.rig?.setOutfit({ armor: 'king', weapon: 'king', dye: 'bone', ring: null }); // vải trắng ngà: quái hay xanh lục, để tà lục thì lẫn
    if (m.rig) g.huntFx?.wing(m);
    g.huntFx?.mark(m, { kind: 'dawn', radius: 2.2, color: 0x5c4824, duration: seconds + 1, flow: { get on() { return m.alive; } } });
    if (!up(p, 'ama_valk_storm')) return;
    let beats = 1;
    const { every, foes, range, mult } = VALK.storm;
    const flow = g.combat.during(seconds, (t) => {
      if (!m.alive) { flow.on = false; return; }
      if (t * seconds < beats * every) return;
      beats++;
      for (const o of around(g, m, range, foes)) shock(g, p, o, mult * k, { x: m.x, z: m.z, y: 2 });
    });
  });
}

function valk(g, p, aim) {
  const { k } = numsOf(p, ASCEND), at = clampAim(g, p, aim, 10), twin = has(p, 'ama_valk_twin'), time = (VALK.time + (up(p, 'ama_valk_long') ? VALK.more : 0)) * (twin ? 0.5 : 1);
  g.audio.play('charge', p);
  huntUp(g, p, ['cast', 0.45, 0.4, 'cast'], 0xffd88a, () => {
    goddess(g, p, at.x, at.z, time, k);
    if (twin) later(g, p, 0.25, () => goddess(g, p, at.x + Math.cos(p.yaw) * 2.5, at.z - Math.sin(p.yaw) * 2.5, time, k * 0.5));
  }, 4);
}

// Né Tránh: đòn vừa tới, chưa tính sát thương; che trong khoảnh khắc đó là đủ.
function dodge(g, p) {
  const rank = p.tree.rank('ama_dodge');
  if (!rank || p.buffs.ama_dodge || !g.rng.chance(RULE.dodge.chance * rank)) return;
  p.buff('ama_dodge', 0.05, { guard: RULE.dodge.guard });
  g.particles.emit({ x: p.x, y: 1, z: p.z, count: 12, color: JADE, color2: 0x0c3a28, radius: 0.4, spread: 1, speed: 4, drag: 4, size: 0.12, life: 0.35 });
}

// Nín Thở đếm lúc đứng yên; Bản Năng Sống Còn bật khi vừa lướt xong.
function sense(g, p, dt) {
  const { tree } = p, pace = memo(p), moved = Math.hypot(p.x - pace.x, p.z - pace.z) > 0.6 * dt, dashing = p.dash.time > 0;
  pace.x = p.x; pace.z = p.z;
  pace.still = moved ? 0 : pace.still + dt;
  if (tree.has('ama_calm')) {
    if (pace.still >= RULE.still && !p.buffs.ama_calm) p.buff('ama_calm', 999, { name: 'Nín Thở', color: '#c8e06a' });
    else if (moved && p.buffs.ama_calm) p.unbuff('ama_calm');
  }
  if (pace.dashing && !dashing && tree.has('instinct_key')) p.buff('instinct_key', RULE.instinct.seconds, { name: 'Sống Còn', color: '#7fd0a0', haste: RULE.instinct.haste, might: RULE.instinct.might });
  pace.dashing = dashing;
}

const MAGIC = { id: 'ama_shot', name: 'Mũi Tên Phép', cost: 13, cooldown: 0.5, nums, cast: shot, tick: sense,
  desc: ({ k }) => `Bắn mũi tên gây ${pct(SHOT.mult * k)} sát thương rồi nảy sang một quái khác trong ${SHOT.range} mét, gây ${pct(SHOT.mult * SHOT.hop * k)}.` };
const MULTI = { id: 'ama_multi', name: 'Loạt Tên Quạt', cost: 20, cooldown: 1.4, nums, cast: multi,
  desc: ({ k }) => `Xòe ${FAN.count} mũi tên hình quạt, mỗi mũi gây ${pct(FAN.mult * k)} sát thương. Một quái ăn tối đa 2 mũi.` };
const ICY = { id: 'ama_frost', name: 'Tên Băng', cost: 24, cooldown: 5, nums, cast: frost, onSlay: shatter,
  desc: ({ k }) => `Mũi tên nổ băng ở con đầu tiên trúng hoặc tại con trỏ: ${pct(FROST.mult * k)} sát thương trong ${FROST.radius} mét, đóng băng 0,9 giây rồi làm chậm 2,5 giây. Tinh anh và boss chỉ bị chậm.` };
const GUIDE = { id: 'ama_guided', name: 'Tên Dẫn Lối', cost: 26, cooldown: 4, nums, cast: guided,
  desc: ({ k }) => `Mũi tên biết tự tìm đường: xuyên qua con mồi rồi quành sang con kế tiếp, ${SEEK.hunts} lượt, mỗi lượt gây ${pct(SEEK.mult * k)} sát thương. Chỉ còn một quái thì nó quay lại đâm tiếp.` };
const STORM = { id: 'ama_strafe', name: 'Liên Xạ', cost: 34, cooldown: 8, nums, cast: strafe,
  desc: ({ k }) => `Quỳ xuống bắn ${STRAFE.count} mũi trong 1,35 giây, tự chia đều cho quái trong ${STRAFE.range} mét, mỗi mũi gây ${pct(STRAFE.mult * k)} sát thương. Lướt để dừng sớm.` };
const DELUGE = { id: 'ama_rain', name: 'Mưa Tên', cost: 55, cooldown: 38, nums, cast: rain,
  desc: ({ k }) => `Tuyệt kỹ. Trời đổ tên xuống vùng ${RAIN.radius} mét suốt ${RAIN.time} giây, ${RAIN.beats} đợt, mỗi đợt gây ${pct(RAIN.mult * k)} sát thương.` };
const STAB = { id: 'ama_fend', name: 'Liên Đâm', cost: 13, cooldown: 0.5, nums, cast: fend, onStrike: crackle, onSlay: thunder,
  desc: ({ k }) => `Rút lao đâm liền 3 nhát về phía trước, dài ${FEND.length} mét, xuyên mọi quái, mỗi nhát gây ${pct(FEND.mult * k)} sát thương.` };
const POISON = { id: 'ama_venom', name: 'Lao Độc', cost: 20, cooldown: 4, nums, cast: venom, onSlay: plague,
  desc: ({ k }) => `Phóng lao xuyên mọi quái dài ${VENOM.range} mét, gây ${pct(VENOM.mult * k)} sát thương và rải một vệt độc suốt đường bay trong ${VENOM.time} giây, mỗi nửa giây gây ${pct(VENOM.tick * k)}.` };
const CHARGED = { id: 'ama_charged', name: 'Kích Điện', cost: 18, cooldown: 1.6, nums, cast: charged,
  desc: ({ k }) => `Nhát đâm gây ${pct(CHARGE.stab * k)} sát thương, tóe ra ${CHARGE.bolts} tia điện bò ngoằn ngoèo trên đất, mỗi tia gây ${pct(CHARGE.mult * k)}. Càng sát mặt quái càng trúng nhiều tia.` };
const THUNDER = { id: 'ama_fury', name: 'Lao Sấm', cost: 30, cooldown: 4.5, nums, cast: fury,
  desc: ({ k }) => `Phóng lao gây ${pct(FURY.mult * k)} sát thương. Chạm quái hoặc hết đường thì lao vỡ thành chùm sét đánh tối đa ${FURY.most} quái trong ${FURY.radius} mét, mỗi tia gây ${pct(FURY.bolt * k)}.` };
const PYLON = { id: 'ama_rod', name: 'Cọc Sét', cost: 32, cooldown: 14, nums, cast: rod,
  desc: ({ k }) => `Cắm ngọn lao xuống con trỏ trong ${ROD.time} giây. Cứ 0,6 giây nó giật ${ROD.foes} quái gần nhất trong ${ROD.range} mét, mỗi tia gây ${pct(ROD.mult * k)} sát thương.` };
const BOLT = { id: 'ama_dive', name: 'Sấm Giáng', cost: 50, cooldown: 32, nums, cast: dive,
  desc: ({ k }) => `Tuyệt kỹ. Nhảy vọt lên trời rồi đâm sầm xuống con trỏ cùng tia sét: ${pct(DIVE.mult * k)} sát thương trong ${DIVE.radius} mét, hất tung quái. Trên không thì bất khả xâm phạm.` };
const LEAP = { id: 'ama_vault', name: 'Lui Bắn', cost: 14, cooldown: 4, nums, cast: vault, onHurt: dodge,
  desc: ({ k }) => `Nhảy lùi ${String(VAULT.back).replace('.', ',')} mét, trong lúc nhảy không trúng đòn, đồng thời bắn 3 mũi về phía con trỏ, mỗi mũi gây ${pct(VAULT.mult * k)} sát thương và đẩy lùi.` };
const WIND = { id: 'ama_slow', name: 'Gió Đứng', cost: 22, cooldown: 16, nums, cast: hush,
  desc: ({ k }) => `Đẩy quái ra, gây ${pct(HUSH.mult * k)} sát thương, rồi giữ vùng gió ${HUSH.radius} mét quanh bạn trong ${HUSH.time} giây: đạn của quái bay vào chỉ còn lê từng bước, quái thì bị chậm.` };
const DOUBLE = { id: 'ama_decoy', name: 'Hình Nhân', cost: 24, cooldown: 12, nums, cast: decoy,
  desc: ({ k }) => `Dựng một bản sao đứng yên tại con trỏ trong ${DOLL.time} giây, gây ${pct(DOLL.pop * k)} sát thương quanh đó. Quái thường trong ${DOLL.taunt} mét bỏ bạn quay sang đánh nó.` };
const RUSH = { id: 'ama_hunt', name: 'Nhịp Săn', cost: 28, cooldown: 18, nums, cast: hunt, onSlay: chase,
  desc: ({ k }) => `Trong ${HUNTING.time} giây: đòn thường bắn ba mũi một lần, đánh nhanh hơn ${pct(HUNTING.haste)}, chạy nhanh hơn ${pct(HUNTING.pace)}, gây thêm ${pct(HUNTING.might * k)} sát thương.` };
const MARK = { id: 'ama_prey', name: 'Ấn Con Mồi', cost: 24, cooldown: 9, nums, cast: prey,
  desc: ({ k }) => `Đánh dấu quái gần con trỏ nhất: nó chịu thêm ${pct(PREY.amp)} sát thương. Sau ${PREY.time} giây hoặc khi nó chết, ấn nổ ${pct(PREY.floor * k)} sát thương cộng ${pct(PREY.share)} lượng máu nó đã mất, tối đa ${pct(PREY.cap * k)}; quái trong ${String(PREY.radius).replace('.', ',')} mét chịu ${pct(PREY.splash)} của vụ nổ.` };
const ASCEND = { id: 'ama_valk', name: 'Nữ Thần Chiến Tranh', cost: 55, cooldown: 45, nums, cast: valk,
  desc: ({ k }) => `Tuyệt kỹ. Nữ Thần giáng xuống con trỏ gây ${pct(VALK.land * k)} sát thương trong ${String(VALK.radius).replace('.', ',')} mét, rồi cầm giáo sát cánh cùng bạn ${VALK.time} giây.` };

export const SKILLS = [MAGIC, MULTI, ICY, GUIDE, STORM, DELUGE, STAB, POISON, CHARGED, THUNDER, PYLON, BOLT, LEAP, WIND, DOUBLE, RUSH, MARK, ASCEND];

export { LEAF, VOLT, JADE, around, shock, thunderclap };
