import { inShape } from '../shapes.js';
import { VS_BOSS } from '../../entities/minions.js';
import { nearestFree } from '../../world/pathfinding.js';
import { BONE, SOUL, SOUL_DEEP, ash, clampAim, glint, growth, later, numsOf, pct, smoke, up, windUp } from './shared.js';

const CAST_RANGE = 14; // bằng Thiên Thạch: xa nhất vẫn còn trong khung hình
const BOSS_NOTE = `Lên boss chỉ gây ${pct(VS_BOSS)} sát thương đó.`;
const HEX = 0x9a3aff, HEX_DEEP = 0x3a1070, ROT = 0x86a32e, ROT_DEEP = 0x2c3a10;

// Đất nứt, vụn xương văng lên và một con lính trồi khỏi mộ.
function rise(g, type, at, { size = 1, ...opts } = {}) {
  const { x, z } = nearestFree(g.dungeon, at.x, at.z);
  g.boneFx.grave(x, z, { duration: 0.9 * size });
  g.minions.summon(type, x, z, opts);
  g.decals?.add(x, z, { kind: 'crack', radius: 1.3 * size, color: SOUL_DEEP, life: 3.5, yaw: g.rng.next() * 6.28 });
  g.debris?.burst(x, 0.2, z, { kind: 'bone', count: Math.round(5 * size), speed: 2.6 * size, up: 4, color: BONE });
  g.particles.emit({ x, y: 0.2, z, count: Math.round(16 * size), color: 0x5b5146, color2: 0x1a1612, radius: 0.5 * size, spread: 0.5, dir: [0, 1, 0], speed: 4, gravity: 12, size: 0.18, life: 0.7, blend: 'normal' });
  glint(g, x, 0.9 * size, z, SOUL_DEEP, 1.1 * size);
}

// ---- Lính Xương và Pháp Sư Xương: dựng dậy từ xác quanh con trỏ
const RAISE_TIME = 0.28, RAISE_RANGE = 5;

function raise(g, p, aim, skill, type, limit, clip) {
  const { id, name } = skill, { x, z } = aim; // aim đổi theo chuột mỗi khung
  if (up(p, `${id}_sac`)) return `Đã hiến tế ${name}`;
  if (g.minions.count(type) >= g.minions.cap(type)) return `Đã đủ ${name}`;
  // Xác sắp tan trước nhịp tung không tính, nếu không sẽ mất năng lượng mà chẳng gọi được gì.
  if (!g.corpses.list.some((c) => c.until > g.time + RAISE_TIME + 0.1 && Math.hypot(c.x - x, c.z - z) <= RAISE_RANGE)) return 'Không có xác gần con trỏ';
  g.audio.play('cast', p);
  windUp(g, p, ['cast', RAISE_TIME, 0.32, clip], { radius: 2.4, color: SOUL, color2: 0x06382c }, () => {
    const bodies = g.corpses.take(x, z, RAISE_RANGE, Math.min(limit, g.minions.cap(type) - g.minions.count(type)));
    bodies.forEach((c, i) => {
      g.effects.beam(p, c, { color: SOUL, color2: 0x04201a, duration: 0.35 });
      g.decals?.add(c.x, c.z, { kind: 'rune', radius: 1.5, color: SOUL, life: 1.6, yaw: p.yaw });
      later(g, p, i * 0.12, () => {
        g.audio.play('raise', c);
        rise(g, type, c);
      });
      later(g, p, 0.35 + i * 0.12, () => ash(g, c.x, c.z, 0.9, SOUL_DEEP, 10));
    });
    if (bodies.length) g.lighting.flash(bodies[0].x, 1.6, bodies[0].z, SOUL, 14, 0.4);
    g.camera.shake(0.12);
  });
}

// ---- Golem Xương
function golem(g, p, aim) {
  if (up(p, 'golem_sac')) return `Đã hiến tế ${GOLEM.name}`;
  const at = clampAim(g, p, aim, CAST_RANGE), { x, z } = at;
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.5, 0.45, 'meteor'], { radius: 3.6, color: BONE, color2: 0x06382c }, () => {
    g.minions.dismiss('golem');
    g.audio.play('golem', at);
    rise(g, 'golem', at, { size: 2.2 });
    g.decals?.add(x, z, { kind: 'rune', radius: 3.4, color: SOUL, life: 2, yaw: p.yaw });
    g.effects.shockwave(x, z, { radius: 4, color: SOUL_DEEP, duration: 0.5 });
    g.lighting.flash(x, 2, z, SOUL, 26, 0.5);
    g.camera.shake(0.45);
    // Dư chấn: khối xương đứng vững, bụi tràn ra.
    later(g, p, 0.35, () => {
      g.debris?.burst(x, 0.4, z, { kind: 'stone', count: 10, speed: 4.5, up: 4, color: 0x6b645a });
      smoke(g, x, z, 2.4, 0x3a352c, 14);
      ash(g, x, z, 2.6, SOUL_DEEP, 20);
      g.camera.shake(0.2);
    });
  });
}

// ---- Đạo Quân Tử Thần
const ARMY_SIZE = 8, ARMY_STEP = 0.07;

function army(g, p, aim) {
  const { k, time } = numsOf(p, ARMY), at = clampAim(g, p, aim, CAST_RANGE), { x, z } = at;
  const opts = { life: time + (up(p, 'army_long') ? 6 : 0), blast: up(p, 'army_blast') ? 1.5 * k : 0 };
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.5, 0.55, 'nova'], { radius: 5, color: SOUL, color2: 0x06382c }, () => {
    g.audio.play('army', at);
    g.decals?.add(x, z, { kind: 'rune', radius: 5, color: SOUL, life: 2.4, yaw: p.yaw });
    g.effects.shockwave(x, z, { radius: 5.5, color: SOUL_DEEP, duration: 0.7 });
    glint(g, x, 1, z, SOUL_DEEP, 2.4);
    g.lighting.flash(x, 2.5, z, SOUL, 34, 0.8);
    g.postfx.pulse(0.25);
    g.camera.shake(0.6);
    // Vòng trong 3, vòng ngoài 5, trồi lên lần lượt.
    for (let i = 0; i < ARMY_SIZE; i++) {
      const inner = i < 3, a = p.yaw + (inner ? i / 3 : (i - 3) / 5 + 0.1) * Math.PI * 2, d = inner ? 1.5 : 3.4;
      later(g, p, i * ARMY_STEP, () => rise(g, 'skeleton', { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d }, opts));
    }
    later(g, p, ARMY_SIZE * ARMY_STEP + 0.1, () => {
      g.decals?.add(x, z, { kind: 'crack', radius: 4.6, color: SOUL_DEEP, life: 6, yaw: p.yaw });
      smoke(g, x, z, 4, 0x24453a, 20);
      ash(g, x, z, 4.6, SOUL_DEEP, 32);
      g.camera.shake(0.3);
    });
  });
}

// ---- Hai lời nguyền: yểm một lần ở nhịp tung, quái vào vòng sau đó không dính
function curse(g, p, aim, { radius, time }, [color, dark], afflict) {
  const at = clampAim(g, p, aim, CAST_RANGE), { x, z } = at, deep = p.tree?.rank('curse_deep') ?? 0;
  const area = { type: 'circle', x, z, radius: radius + 0.4 * deep };
  g.audio.play('cast', p);
  windUp(g, p, ['cast', 0.26, 0.34, 'drain'], { radius: 2.6, color, color2: dark }, () => {
    g.audio.play('curse', at);
    g.boneFx.curse(x, z, { radius: area.radius, color, duration: 1.2 });
    g.decals?.add(x, z, { kind: 'rune', radius: area.radius, color, life: 2.2, yaw: p.yaw });
    g.lighting.flash(x, 2, z, color, 20, 0.5);
    g.camera.shake(0.15);
    const hexed = g.enemies().filter((m) => m.alive && !m.invulnerable && inShape(area, m.x, m.z, m.r));
    for (const m of hexed) {
      afflict(m, time + deep);
      g.particles.emit({ x: m.x, y: m.rig.height, z: m.z, count: 8, color, color2: dark, radius: 0.35, spread: 0.6, speed: 1.6, drag: 2, size: 0.15, life: 0.8 });
    }
    // Dư chấn: lời nguyền ngấm xuống đất, khói rỉ ra từ những con đã dính.
    later(g, p, 0.3, () => {
      g.effects.shockwave(x, z, { radius: area.radius, color: dark, duration: 0.6 });
      ash(g, x, z, area.radius * 0.8, dark, 18);
      for (const m of hexed) if (m.alive) smoke(g, m.x, m.z, 0.5, dark, 3);
    });
  });
}

function amplify(g, p, aim) {
  const n = numsOf(p, AMPLIFY);
  curse(g, p, aim, { ...n, radius: up(p, 'amplify_wide') ? 7 : n.radius }, [HEX, HEX_DEEP], (m, time) => g.combat.expose(m, 'amplify', n.amp, time));
}

function decrepify(g, p, aim) {
  const n = numsOf(p, DECREPIFY), stop = up(p, 'decrepify_stop');
  curse(g, p, aim, n, [ROT, ROT_DEEP], (m, time) => {
    g.combat.weaken(m, n.amp, time);
    m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + time);
    if (stop) g.combat.hold(m, 0.8);
  });
}

// `cap` chỉ để mô tả; lúc đánh hỏi game.minions.cap vì còn cộng nút chủ chốt.
const WARRIORS = { id: 'warriors', name: 'Lính Xương', cost: 12, cooldown: 1, nums: (r) => ({ k: growth(r), cap: 4 + (r >= 3) + (r >= 5) }),
  cast: (g, p, aim) => raise(g, p, aim, WARRIORS, 'skeleton', 2, 'attack2'),
  desc: ({ k, cap }) => `Dựng tối đa 2 xác gần con trỏ thành Lính Xương, mỗi lính có ${pct(0.35 * k)} sát thương và ${pct(0.45 * k)} máu của bạn. Tối đa ${cap} lính. ${BOSS_NOTE}` };
const AMPLIFY = { id: 'amplify', name: 'Nguyền Khuếch Đại', cost: 16, cooldown: 4, nums: (r) => ({ amp: 0.25 + 0.04 * (r - 1), radius: 5, time: 10 }), cast: amplify,
  desc: ({ amp, radius, time }) => `Yểm vòng ${radius} mét tại con trỏ, kẻ địch bên trong chịu thêm ${pct(amp)} sát thương trong ${time} giây.` };
const MAGES = { id: 'mages', name: 'Pháp Sư Xương', cost: 16, cooldown: 1, nums: (r) => ({ k: growth(r), cap: 2 + (r >= 4) }),
  cast: (g, p, aim) => raise(g, p, aim, MAGES, 'skelmage', 1, 'attack3'),
  desc: ({ k, cap }) => `Dựng 1 xác gần con trỏ thành Pháp Sư Xương bắn xa, có ${pct(0.45 * k)} sát thương và ${pct(0.3 * k)} máu của bạn. Tối đa ${cap} pháp sư. ${BOSS_NOTE}` };
const DECREPIFY = { id: 'decrepify', name: 'Nguyền Suy Kiệt', cost: 16, cooldown: 6, nums: (r) => ({ amp: 0.25 + 0.04 * (r - 1), radius: 5, time: 8 }), cast: decrepify,
  desc: ({ amp, radius, time }) => `Yểm vòng ${radius} mét tại con trỏ, kẻ địch bên trong bị chậm và gây ít hơn ${pct(amp)} sát thương trong ${time} giây.` };
const GOLEM = { id: 'golem', name: 'Golem Xương', cost: 40, cooldown: 20, nums: (r) => ({ k: growth(r) }), cast: golem,
  desc: ({ k }) => `Gọi một Golem có ${pct(0.9 * k)} sát thương và ${pct(2 * k)} máu của bạn, mỗi 5 giây đập đất trong 3 mét. Không cần xác; gọi lại thì thay con cũ. ${BOSS_NOTE}` };
const ARMY = { id: 'army', name: 'Đạo Quân Tử Thần', cost: 55, cooldown: 40, nums: (r) => ({ k: growth(r), time: 12 }), cast: army,
  desc: ({ k, time }) => `Chiêu cuối. ${ARMY_SIZE} Lính Xương trồi lên quanh con trỏ trong ${time} giây, mỗi lính có ${pct(0.35 * k)} sát thương và ${pct(0.45 * k)} máu của bạn. Không cần xác, không tính vào giới hạn lính. ${BOSS_NOTE}` };

export const SUMMON_SKILLS = [WARRIORS, AMPLIFY, MAGES, DECREPIFY, GOLEM, ARMY];
