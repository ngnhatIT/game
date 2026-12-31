import { inShape } from '../shapes.js';
import { VS_BOSS } from '../../entities/minions.js';
import { moveCircle, nearestFree } from '../../world/pathfinding.js';
import { dist, yawTo } from '../../entities/actor.js';
import { BONE, SOUL, SOUL_DEEP, ash, clampAim, glint, growth, has, later, numsOf, pct, reach, smiteArea, smoke, up, ward, windUp } from './shared.js';

const CAST_RANGE = 14; // bằng Thiên Thạch: xa nhất vẫn còn trong khung hình
const BOSS_NOTE = `Lên boss chỉ gây ${pct(VS_BOSS)} sát thương đó.`;
const HEX = 0x9a3aff, HEX_DEEP = 0x3a1070, ROT = 0x86a32e, ROT_DEEP = 0x2c3a10;

// Đất nứt, vụn xương văng lên và một con lính trồi khỏi mộ.
function rise(g, type, at, { size = 1, ...opts } = {}) {
  const { x, z } = nearestFree(g.dungeon, at.x, at.z);
  const mage = type === 'skelmage';
  if (!mage) g.boneFx.grave(x, z, { duration: 1.1 * size, stone: type === 'skeleton' });
  g.minions.summon(type, x, z, opts);
  const yaw = g.rng.next() * 6.28; // luôn rút: xúc xắc của trận đấu không được đổi theo hình
  g.decals?.add(x, z, mage ? { kind: 'scorch', radius: 2, color: 0x4a6a60, life: 8, yaw } : { kind: 'crack', radius: 1.5 * size, color: SOUL_DEEP, life: size > 2 ? 12 : 7, yaw });
  g.debris?.burst(x, 0.2, z, { kind: 'bone', count: Math.round(5 * size), speed: 2.6 * size, up: 4, color: BONE });
  g.particles.emit({ x, y: 0.2, z, count: Math.round(16 * size), color: 0x5b5146, color2: 0x1a1612, radius: 0.5 * size, spread: 0.5, dir: [0, 1, 0], speed: 4, gravity: 12, size: 0.18, life: 0.7, blend: 'normal' });
}

// ---- Lính Xương và Pháp Sư Xương: dựng dậy từ xác quanh con trỏ
const RAISE_TIME = 0.28, RAISE_RANGE = 5;

// Quyền năng của hai chiêu gọi lính: đủ quân rồi thì bấm nữa là ra lệnh, không cần xác.
const BOMB = 2.5, VOLLEY = [-0.16, 0, 0.16], ORDER_RADIUS = 3;

function command(g, p, aim, type, clip, order) {
  const { x, z } = aim;
  g.audio.play('cast', p);
  windUp(g, p, ['cast', 0.2, 0.25, clip], { radius: 2.4, color: SOUL, color2: 0x06382c, style: 'tip' }, () => order({ x, z }, g.minions.active.filter((m) => m.type === type && !m.timed)));
}

const detonate = (g, p, k) => (at, squad) => {
  const m = squad.reduce((a, b) => (!a || dist(b, at) < dist(a, at) ? b : a), null);
  if (!m) return;
  g.effects.beam(p, { x: m.x, z: m.z }, { color: SOUL, color2: 0x04201a, duration: 0.25 });
  g.bloodFx.corpseBlast(m.x, m.z, { radius: ORDER_RADIUS });
  g.camera.shake(0.3);
  m.blast = BOMB * k;
  m.die();
};

const volley = (g) => (at, squad) => {
  for (const m of squad) {
    m.yaw = yawTo(m, at);
    for (const turn of VOLLEY) g.projectiles.fire({ x: m.x, z: m.z, yaw: m.yaw + turn, speed: 18, color: SOUL, source: m, hit: up(g.player, 'mages_frost') ? { slow: 1.5 } : undefined });
    glint(g, m.x, 1.4, m.z, SOUL, 1.4);
  }
  g.audio.play('shoot', at);
};

function raise(g, p, aim, skill, type, limit, clip) {
  const { id, name } = skill, { x, z } = aim; // aim đổi theo chuột mỗi khung
  if (up(p, `${id}_sac`)) return `Đã hiến tế ${name}`;
  if (g.minions.count(type) >= g.minions.cap(type)) {
    if (has(p, 'warriors_bomb') && type === 'skeleton') return void command(g, p, aim, type, clip, detonate(g, p, numsOf(p, skill).k));
    if (has(p, 'mages_volley') && type === 'skelmage') return void command(g, p, aim, type, clip, volley(g));
    return `Đã đủ ${name}`;
  }
  // Xác sắp tan trước nhịp tung không tính, nếu không sẽ mất năng lượng mà chẳng gọi được gì.
  if (!g.corpses.list.some((c) => c.until > g.time + RAISE_TIME + 0.1 && Math.hypot(c.x - x, c.z - z) <= RAISE_RANGE)) return 'Không có xác gần con trỏ';
  g.audio.play('cast', p);
  windUp(g, p, ['cast', RAISE_TIME, 0.32, clip], { radius: 2.4, color: SOUL, color2: 0x06382c, style: 'tip' }, () => {
    const bodies = g.corpses.take(x, z, RAISE_RANGE, Math.min(limit, g.minions.cap(type) - g.minions.count(type)));
    bodies.forEach((c, i) => {
      // Lính bị giật dậy bằng sợi hồn; pháp sư được gọi lên giữa vòng sọ nến, không có sợi nào.
      if (type === 'skelmage') {
        g.boneFx.mark('wick', c.x, c.z, p.yaw, { radius: 2.6, duration: 3 });
        g.boneFx.seance(c.x, c.z, p.yaw);
      } else g.effects.beam(p, c, { color: SOUL, color2: 0x04201a, duration: 0.35 });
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

// ---- Đổi Hồn
const SWAP = { mult: 1.8, radius: 3.5, life: 6, shield: 0.12, stun: 1 };

function swap(g, p, aim) {
  const { k } = numsOf(p, SWITCH), at = clampAim(g, p, aim, CAST_RANGE), yaw = yawTo(p, at);
  const ally = g.minions.active.reduce((a, m) => (m.alive && !m.leap && dist(m, p) <= CAST_RANGE && (!a || dist(m, at) < dist(a, at)) ? m : a), null);
  g.audio.play('cast', p);
  windUp(g, p, ['cast', 0.16, 0.2, 'drain'], { radius: 2.2, color: SOUL, color2: 0x06382c, style: 'small' }, () => {
    const { x, z } = p, live = ally?.alive;
    // Không có lính thì đi thẳng tới con trỏ, tường chặn, và để lại một Lính Xương thế chỗ.
    const far = live ? 0 : reach(g, x, z, yaw, Math.min(CAST_RANGE, dist(p, at)));
    const to = live ? { x: ally.x, z: ally.z } : nearestFree(g.dungeon, x + Math.sin(yaw) * far, z + Math.cos(yaw) * far);
    p.place(to.x, to.z);
    if (live) { ally.act = ally.target = null; ally.place(x, z); } else g.minions.summon('skeleton', x, z, { life: SWAP.life });
    if (has(p, 'swap_all')) for (const m of g.minions.active) if (m !== ally && m.alive && !m.leap) g.minions.warp(m);
    g.boneFx.passage(x, z, { radius: SWAP.radius });
    g.boneFx.passage(to.x, to.z, { radius: 2 });
    g.boneFx.trade({ x, z }, to);
    for (const [q, radius] of [[{ x, z }, 2.8], [to, 1.7]]) {
      g.decals?.add(q.x, q.z, { kind: 'crack', radius, color: SOUL_DEEP, life: 8, yaw: q.x });
      g.debris?.burst(q.x, 0.3, q.z, { kind: 'stone', count: 6, speed: 3.5, up: 4, color: 0x6b645a });
      ash(g, q.x, q.z, radius * 0.7, SOUL_DEEP, 10);
    }
    g.lighting.flash(x, 2, z, SOUL, 22, 0.4);
    g.audio.play('spirit', { x, z });
    g.audio.play('dash', to);
    g.camera.shake(0.2);
    smiteArea(g, p, x, z, SWAP.radius, SWAP.mult * k, { knock: 0.4, slow: 1, color: 0xcfd8c8 });
    // Giữ sau đòn: chí mạng ghi đè stunUntil.
    if (up(p, 'swap_stun')) for (const m of g.enemies()) if (m.alive && !m.invulnerable && dist(m, { x, z }) <= SWAP.radius + m.r) g.combat.hold(m, SWAP.stun);
    if (up(p, 'swap_guard')) ward(g, p, p.maxHp * SWAP.shield, Math.max(p.maxHp * SWAP.shield, p.shield || 0), 4);
  });
}

// ---- Golem Xương
const LEAP = { time: 0.5, mult: 3, radius: 4 };

// Golem đang có nhảy tới con trỏ thay vì bị thay con mới; máu giữ nguyên.
function pounce(g, p, m, at) {
  const { x, z } = m;
  m.perform('cast', LEAP.time, 0.4, null, 'slam');
  m.yaw = yawTo(m, at);
  g.audio.play('launch', m);
  m.leap = g.combat.during(LEAP.time, (k) => {
    if (!m.alive) return;
    m.x = x + (at.x - x) * k;
    m.z = z + (at.z - z) * k;
    m.y = Math.sin(k * Math.PI) * 4;
  }, () => {
    if (!m.alive) return;
    m.leap = null;
    m.place(at.x, at.z);
    m.smash(at.x, at.z, LEAP.radius, LEAP.mult);
    g.effects.shockwave(at.x, at.z, { radius: LEAP.radius * 1.3, color: SOUL, duration: 0.6 });
    g.effects.boneSpikes(at.x, at.z, { radius: LEAP.radius, duration: 0.9 });
    g.decals?.add(at.x, at.z, { kind: 'crack', radius: LEAP.radius, color: SOUL_DEEP, life: 5, yaw: m.yaw });
    g.debris?.burst(at.x, 0.4, at.z, { kind: 'stone', count: 16, speed: 7, up: 6, color: 0x6b645a });
    g.audio.play('slam', at);
    g.camera.shake(0.6);
  });
}

function golem(g, p, aim) {
  if (up(p, 'golem_sac')) return `Đã hiến tế ${GOLEM.name}`;
  const old = has(p, 'golem_leap') && g.minions.active.find((m) => m.type === 'golem' && m.alive);
  if (old) {
    const spot = clampAim(g, p, aim, CAST_RANGE);
    g.audio.play('cast', p);
    return void windUp(g, p, ['cast', 0.25, 0.3, 'meteor'], { radius: 3, color: BONE, color2: 0x06382c, style: 'small' }, () => { if (old.alive) pounce(g, p, old, spot); });
  }
  const at = clampAim(g, p, aim, CAST_RANGE), { x, z } = at;
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.5, 0.45, 'meteor'], { radius: 3.6, color: BONE, color2: 0x06382c, style: 'small' }, () => {
    g.minions.dismiss('golem');
    g.audio.play('golem', at);
    rise(g, 'golem', at, { size: 2.2 });
    g.boneFx.gather(x, z, { radius: 3.6 });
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
const ARMY_SIZE = 8, ARMY_STEP = 0.07, CRYPT = { range: 10, most: 14, least: 4 };

function army(g, p, aim) {
  const { k, time } = numsOf(p, ARMY), at = clampAim(g, p, aim, CAST_RANGE), { x, z } = at;
  const opts = { life: time + (up(p, 'army_long') ? 6 : 0), blast: up(p, 'army_blast') ? 1.5 * k : 0 };
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.5, 0.55, 'nova'], { radius: 5, color: SOUL, color2: 0x06382c, style: 'small' }, () => {
    g.audio.play('army', at);
    g.boneFx.mark('graves', x, z, p.yaw);
    g.effects.shockwave(x, z, { radius: 5.5, color: 0x5b5146, duration: 0.7 }); // sóng bụi, để màu lục cho mắt lính
    g.decals?.add(x, z, { kind: 'crack', radius: 5, color: SOUL_DEEP, life: 13, yaw: p.yaw });
    g.lighting.flash(x, 2.5, z, SOUL, 34, 0.8);
    g.postfx.pulse(0.25);
    g.camera.shake(0.6);
    // Mộ Địa Thức Giấc: mỗi xác một lính, đứng ngay chỗ xác nằm.
    const bodies = has(p, 'army_crypt') ? g.corpses.take(x, z, CRYPT.range, CRYPT.most) : [], size = has(p, 'army_crypt') ? Math.max(CRYPT.least, bodies.length) : ARMY_SIZE;
    // Vòng trong 3, vòng ngoài 5, trồi lên lần lượt.
    for (let i = 0; i < size; i++) {
      if (bodies[i]) { later(g, p, i * ARMY_STEP, () => rise(g, 'skeleton', bodies[i], opts)); continue; }
      const inner = i < 3, a = p.yaw + (inner ? i / 3 : (i - 3) / 5 + 0.1) * Math.PI * 2, d = inner ? 1.5 : 3.4;
      later(g, p, i * ARMY_STEP, () => rise(g, 'skeleton', { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d }, opts));
    }
    later(g, p, ARMY_SIZE * ARMY_STEP + 0.1, () => {
      smoke(g, x, z, 4, 0x3a352c, 12);
      ash(g, x, z, 4.6, SOUL_DEEP, 20);
      g.camera.shake(0.3);
    });
  });
}

// ---- Hai lời nguyền: yểm một lần ở nhịp tung, quái vào vòng sau đó không dính
// `kind` chọn hình trên đất và dấu trên thân.
function curse(g, p, aim, { radius, time }, kind, [color, dark], afflict) {
  const at = clampAim(g, p, aim, CAST_RANGE), { x, z } = at, deep = p.tree?.rank('curse_deep') ?? 0;
  const area = { type: 'circle', x, z, radius: radius + 0.4 * deep };
  g.audio.play('cast', p);
  windUp(g, p, ['cast', 0.26, 0.34, 'drain'], { radius: 2.6, color, color2: dark, style: 'tip' }, () => {
    g.audio.play('curse', at);
    g.boneFx[kind](x, z, { radius: area.radius });
    g.decals?.add(x, z, { kind: kind === 'hex' ? 'crack' : 'scorch', radius: area.radius * 0.8, color: dark, life: 8, yaw: p.yaw });
    g.lighting.flash(x, 2, z, color, 20, 0.5);
    g.camera.shake(0.15);
    const hexed = g.enemies().filter((m) => m.alive && !m.invulnerable && inShape(area, m.x, m.z, m.r));
    for (const m of hexed) {
      afflict(m, time + deep);
      brand(g, m, kind === 'hex' ? 'amplify' : 'decrepify');
      m.rig.scar?.(kind === 'hex' ? 'shock' : 'venom');
      g.particles.emit({ x: m.x, y: m.rig.height, z: m.z, count: 8, color, color2: dark, radius: 0.35, spread: 0.6, speed: 1.6, drag: 2, size: 0.15, life: 0.8 });
    }
    // Dư chấn: lời nguyền ngấm xuống đất, khói rỉ ra từ những con đã dính.
    later(g, p, 0.3, () => {
      ash(g, x, z, area.radius * 0.8, dark, 18);
      for (const m of hexed) if (m.alive) smoke(g, m.x, m.z, 0.5, dark, 3);
    });
  });
}

// Dấu trên thân sống đúng bằng lời nguyền: hết hạn hay bị gỡ là rụng.
const brand = (g, m, id) => g.boneFx.brand(id, m, id === 'amplify' ? () => g.combat.marked(m, id) : () => m.weakUntil > g.time);

// Nguyền Lây: quái chết khi dính nguyền truyền nguyền sang con chưa dính ở quanh.
const CONTAGION = { radius: 4, time: 6 };
function infect(g, p, m) {
  if (!has(p, 'amplify_spread') || !g.combat.marked(m, 'amplify')) return;
  const { amp } = m.marks.amplify;
  for (const e of g.enemies()) {
    if (!e.alive || e.invulnerable || g.combat.marked(e, 'amplify') || dist(e, m) > CONTAGION.radius + e.r) continue;
    g.combat.expose(e, 'amplify', amp, CONTAGION.time);
    brand(g, e, 'amplify');
    g.effects.beam(m, e, { color: HEX, color2: HEX_DEEP, duration: 0.35 });
  }
}

// Nguyền Phản Phệ: hẹn sang nhịp sau để không trừ máu quái ngay giữa đòn của nó.
const THORNS = 2;
function recoil(g, p, m) {
  if (!has(p, 'decrepify_thorns') || !(m.weakUntil > g.time)) return;
  later(g, p, 0, () => {
    if (!m.alive) return;
    g.effects.beam(p, m, { color: ROT, color2: ROT_DEEP, duration: 0.3 });
    g.combat.hitEnemy(m, p, THORNS, { color: ROT });
  });
}

function amplify(g, p, aim) {
  const n = numsOf(p, AMPLIFY);
  curse(g, p, aim, { ...n, radius: up(p, 'amplify_wide') ? 7 : n.radius }, 'hex', [HEX, HEX_DEEP], (m, time) => g.combat.expose(m, 'amplify', n.amp, time));
}

function decrepify(g, p, aim) {
  const n = numsOf(p, DECREPIFY), stop = up(p, 'decrepify_stop');
  curse(g, p, aim, n, 'wither', [ROT, ROT_DEEP], (m, time) => {
    g.combat.weaken(m, n.amp, time);
    m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + time);
    if (stop) g.combat.hold(m, 0.8);
  });
}

// ---- Cổng Mộ
const GATE = { radius: 8, time: 4, step: 0.5, mult: 0.6, pull: 6, most: 6, deep: 10, least: 2, life: 14, slam: 4, slamRadius: 5 };

function gate(g, p, aim) {
  const { k } = numsOf(p, TOMB), walk = has(p, 'gate_walk'), at = walk ? p : clampAim(g, p, aim, CAST_RANGE);
  g.audio.play('charge', p);
  windUp(g, p, ['cast', 0.55, 0.5, 'nova'], { radius: 4, color: SOUL, color2: 0x06382c, style: 'small' }, () => {
    let beats = 0;
    g.audio.play('portal', at);
    g.audio.play('army', at);
    g.effects.shockwave(at.x, at.z, { radius: GATE.radius * 0.6, color: SOUL_DEEP, duration: 0.6 });
    g.debris?.burst(at.x, 0.4, at.z, { kind: 'stone', count: 18, speed: 7, up: 6, color: 0x6b645a });
    g.decals?.add(at.x, at.z, { kind: 'crack', radius: GATE.radius * 0.8, color: SOUL_DEEP, life: 14, yaw: p.yaw });
    g.lighting.flash(at.x, 3, at.z, SOUL, 60, 1);
    g.postfx.pulse(0.5);
    g.camera.shake(0.8);
    const flow = g.combat.during(GATE.time, (t, dt) => {
      const { x, z } = at, beat = t * GATE.time >= beats * GATE.step && beats < GATE.time / GATE.step;
      if (beat) {
        beats++;
        smiteArea(g, p, x, z, GATE.radius, GATE.mult * k, { color: SOUL_DEEP, slow: 1 });
        g.camera.shake(0.22);
      }
      for (const m of g.enemies()) {
        if (!m.alive || m.heavy || m.invulnerable) continue;
        const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz);
        if (d > GATE.radius + m.r || d < 1.4) continue;
        const step = Math.min(d - 1.4, GATE.pull * dt) / d;
        moveCircle(g.dungeon, m, dx * step, dz * step);
      }
    }, () => shut(g, p, at.x, at.z, k));
    g.boneFx.gate(at, { radius: GATE.radius, duration: GATE.time, valid: () => flow.on || g.time - flow.from >= GATE.time });
  });
}

// Cổng khép: sập xuống nếu có Cổng Sập, một nhịp sau thì người chết đứng dậy.
function shut(g, p, x, z, k) {
  g.effects.shockwave(x, z, { radius: GATE.radius * 0.6, color: SOUL_DEEP, duration: 0.5 });
  g.debris?.burst(x, 0.4, z, { kind: 'stone', count: 14, speed: 5, up: 5, color: 0x6b645a });
  g.lighting.flash(x, 3, z, SOUL, 34, 0.5);
  g.camera.shake(0.7);
  if (up(p, 'gate_slam')) {
    g.effects.boneSpikes(x, z, { radius: GATE.slamRadius, duration: 1.1, crowns: 3 });
    g.audio.play('explosion', { x, z });
    smiteArea(g, p, x, z, GATE.slamRadius, GATE.slam * k, { launch: 8, knock: 0.6 });
  }
  later(g, p, 0.2, () => {
    const bodies = g.corpses.take(x, z, GATE.radius, up(p, 'gate_deep') ? GATE.deep : GATE.most);
    while (bodies.length < GATE.least) bodies.push({ x: x + (bodies.length ? 1.4 : -1.4), z });
    bodies.forEach((c, i) => later(g, p, i * 0.08, () => {
      g.audio.play('raise', c);
      g.effects.beam({ x, z }, c, { color: SOUL, color2: 0x04201a, duration: 0.4 });
      rise(g, 'thrall', c, { size: 1.2, life: GATE.life });
    }));
  });
}

// `cap` chỉ để mô tả; lúc đánh hỏi game.minions.cap vì còn cộng nút chủ chốt.
const WARRIORS = { id: 'warriors', name: 'Lính Xương', cost: 12, cooldown: 1, nums: (r) => ({ k: growth(r), cap: 4 + (r >= 3) + (r >= 5) }),
  cast: (g, p, aim) => raise(g, p, aim, WARRIORS, 'skeleton', 2, 'attack2'),
  desc: ({ k, cap }) => `Dựng tối đa 2 xác gần con trỏ thành Lính Xương, mỗi lính có ${pct(0.35 * k)} sát thương và ${pct(0.45 * k)} máu của bạn. Tối đa ${cap} lính. ${BOSS_NOTE}` };
const AMPLIFY = { id: 'amplify', name: 'Nguyền Khuếch Đại', cost: 16, cooldown: 4, nums: (r) => ({ amp: 0.25 + 0.04 * (r - 1), radius: 5, time: 10 }), cast: amplify, onSlay: infect,
  desc: ({ amp, radius, time }) => `Yểm vòng ${radius} mét tại con trỏ, kẻ địch bên trong chịu thêm ${pct(amp)} sát thương trong ${time} giây.` };
const MAGES = { id: 'mages', name: 'Pháp Sư Xương', cost: 16, cooldown: 1, nums: (r) => ({ k: growth(r), cap: 2 + (r >= 4) }),
  cast: (g, p, aim) => raise(g, p, aim, MAGES, 'skelmage', 1, 'attack3'),
  desc: ({ k, cap }) => `Dựng 1 xác gần con trỏ thành Pháp Sư Xương bắn xa, có ${pct(0.45 * k)} sát thương và ${pct(0.3 * k)} máu của bạn. Tối đa ${cap} pháp sư. ${BOSS_NOTE}` };
const DECREPIFY = { id: 'decrepify', name: 'Nguyền Suy Kiệt', cost: 16, cooldown: 6, nums: (r) => ({ amp: 0.25 + 0.04 * (r - 1), radius: 5, time: 8 }), cast: decrepify, onHurt: recoil,
  desc: ({ amp, radius, time }) => `Yểm vòng ${radius} mét tại con trỏ, kẻ địch bên trong bị chậm và gây ít hơn ${pct(amp)} sát thương trong ${time} giây.` };
const SWITCH = { id: 'swap', name: 'Đổi Hồn', cost: 20, cooldown: 9, nums: (r) => ({ k: growth(r) }), cast: swap,
  desc: ({ k }) => `Đổi chỗ tức khắc với lính gần con trỏ nhất trong ${CAST_RANGE} mét. Chỗ cũ nổ hồn, gây ${pct(SWAP.mult * k)} sát thương trong 3,5 mét. Không có lính thì bạn lao tới con trỏ, tường chặn được, và một Lính Xương đứng thế chỗ ${SWAP.life} giây.` };
const GOLEM = { id: 'golem', name: 'Golem Xương', cost: 40, cooldown: 20, nums: (r) => ({ k: growth(r) }), cast: golem,
  desc: ({ k }) => `Gọi một Golem có ${pct(0.9 * k)} sát thương và ${pct(2 * k)} máu của bạn, mỗi 5 giây đập đất trong 3 mét. Không cần xác; gọi lại thì thay con cũ. ${BOSS_NOTE}` };
const ARMY = { id: 'army', name: 'Đạo Quân Tử Thần', cost: 55, cooldown: 40, nums: (r) => ({ k: growth(r), time: 12 }), cast: army,
  desc: ({ k, time }) => `Chiêu cuối. ${ARMY_SIZE} Lính Xương trồi lên quanh con trỏ trong ${time} giây, mỗi lính có ${pct(0.35 * k)} sát thương và ${pct(0.45 * k)} máu của bạn. Không cần xác, không tính vào giới hạn lính. ${BOSS_NOTE}` };

const TOMB = { id: 'gate', name: 'Cổng Mộ', cost: 55, cooldown: 50, nums: (r) => ({ k: growth(r) }), cast: gate,
  desc: ({ k }) => `Tuyệt kỹ. Mở Cổng Mộ tại con trỏ ${GATE.time} giây: hút quái trong ${GATE.radius} mét, gây ${pct(GATE.mult * k)} sát thương mỗi nửa giây. Cổng khép thì tối đa ${GATE.most} xác quanh đó đứng dậy đánh thuê ${GATE.life} giây (ít nhất ${GATE.least}), mỗi con có ${pct(0.5 * k)} sát thương và ${pct(0.5 * k)} máu của bạn. ${BOSS_NOTE}` };

export const SUMMON_SKILLS = [WARRIORS, AMPLIFY, MAGES, DECREPIFY, SWITCH, GOLEM, ARMY, TOMB];
