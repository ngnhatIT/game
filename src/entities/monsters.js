import { BoxGeometry, ConeGeometry, IcosahedronGeometry, Mesh, MeshBasicMaterial, OctahedronGeometry, TetrahedronGeometry, TorusGeometry } from 'three';
import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { CELL, GRID } from '../core/config.js';
import { Pool } from '../core/pool.js';
import { lineClear, moveCircle, canStand } from '../world/pathfinding.js';
import { toCell, toWorld } from '../world/dungeon.js';

const TYPES = {
  ghoul: { name: 'Xác Sống', hp: 34, damage: 8, armor: 0, speed: 5.1, r: 0.45, range: 1.3, windup: 0.45, recover: 0.55, aggro: 12 },
  cultist: { name: 'Tà Giáo Đồ', hp: 30, damage: 12, armor: 0, speed: 3.4, r: 0.45, range: 11, windup: 0.75, recover: 1, aggro: 14 },
  knight: { name: 'Hiệp Sĩ Sa Ngã', hp: 380, damage: 28, armor: 35, speed: 3.9, r: 0.75, range: 2.6, windup: 0.85, recover: 0.7, aggro: 12, elite: true },
};
const TITLES = ['Vorgath', 'Azmorr', 'Skarn', 'Ulthrek', 'Morvane', 'Drazhul', 'Keth', 'Ormund'];

// Mỗi thuộc tính của tinh anh có màu và hình riêng, bay quanh thân thành ấn.
export const AFFIXES = {
  swift: { name: 'Nhanh Nhẹn', color: 0x59d8ff, geo: new ConeGeometry(0.1, 0.36, 3) },
  burst: { name: 'Nổ Khi Chết', color: 0xff7a1e, geo: new IcosahedronGeometry(0.15, 0) },
  leech: { name: 'Hút Máu', color: 0xff1f3d, geo: new TetrahedronGeometry(0.19) },
  iron: { name: 'Da Sắt', color: 0xb9c4d8, geo: new BoxGeometry(0.24, 0.3, 0.07) },
  ember: { name: 'Địa Hỏa', color: 0xffc23a, geo: new OctahedronGeometry(0.18) },
  blink: { name: 'Dịch Chuyển', color: 0xb060ff, geo: new TorusGeometry(0.13, 0.04, 6, 14) },
};
for (const a of Object.values(AFFIXES)) {
  a.mat = new MeshBasicMaterial({ color: a.color });
  a.mat.color.multiplyScalar(2); // vượt ngưỡng bloom để ấn tự sáng
}

const TAU = Math.PI * 2, GOLDEN = 2.39996;
const RESPAWN = 45, LEASH = 30, WAKE = 24, GRAVITY = 22, SLIDE = 9;
const POUNCE = { radius: 1.35, windup: 0.62, near: 2.4, far: 6 };
const HEX_RADIUS = 3, BURST_RADIUS = 3.6;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Mỗi kiểu bầy trả về đội hình quanh tâm, +Z là phía địch sẽ tới.
export const PACKS = {
  // Bầy đói: hai cụm kẹp hai bên, vồ từ xa.
  swarm(size, rng) {
    const champion = rng.chance(0.4);
    return Array.from({ length: size }, (_, i) => {
      const k = i >> 1, r = 1.15 * Math.sqrt(k), a = k * GOLDEN;
      return { type: 'ghoul', elite: champion && i === 0, x: (i % 2 ? 3.2 : -3.2) + Math.sin(a) * r, z: Math.cos(a) * r };
    });
  },
  // Hội tế: tà giáo đồ đứng vòng trong, xác sống giữ vòng ngoài.
  ritual(size, rng) {
    const casters = Math.round(size * 0.38), champion = rng.chance(0.5);
    return Array.from({ length: size }, (_, i) => {
      const inner = i < casters, n = inner ? casters : size - casters, a = (i / n) * TAU, r = inner ? 2 : 4.2;
      return { type: inner ? 'cultist' : 'ghoul', elite: champion && i === 0, x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: inner ? a + Math.PI : a };
    });
  },
  // Đội cận vệ: hiệp sĩ dẫn đầu, quân xếp hàng phía sau chờ hiệu lệnh.
  warband(size) {
    return Array.from({ length: size }, (_, i) => {
      if (!i) return { type: 'knight', x: 0, z: 2.6 };
      const row = (i - 1) >> 2, col = (i - 1) % 4;
      return { type: i > size - 2 ? 'cultist' : 'ghoul', x: (col - 1.5) * 1.5, z: 0.6 - row * 1.5 };
    });
  },
};
const KINDS = Object.keys(PACKS);

export const packSize = (area, depth) => Math.min(16, Math.max(10, Math.round(10 + (area - 64) / 26 + (depth - 1) * 0.5)));
export const roomLevel = (far, depth, tier = 1) => (tier + far / 60) * (1 + (depth - 1) * 0.3);
// Số quái cận chiến được cùng lúc áp sát người chơi.
export const meleeLimit = (depth) => Math.min(6, 3 + Math.floor((depth - 1) / 2));
const rangedLimit = (depth) => Math.min(4, 2 + Math.floor((depth - 1) / 3));

export function rollAffixes(rng, depth) {
  const left = Object.keys(AFFIXES), out = [];
  for (let n = depth >= 3 ? 4 : 3; n > 0; n--) out.push(left.splice(rng.int(0, left.length - 1), 1)[0]);
  return out;
}

// Chia đều vòng vây theo thứ tự góc hiện tại để không con nào phải cắt ngang con khác.
export function spread(list) {
  const gap = TAU / list.length, ranks = Math.ceil(list.length / 12);
  let sin = 0, cos = 0;
  list.sort((a, b) => a.bearing - b.bearing);
  for (let i = 0; i < list.length; i++) {
    sin += Math.sin(list[i].bearing - i * gap);
    cos += Math.cos(list[i].bearing - i * gap);
  }
  const shift = Math.atan2(sin, cos);
  for (let i = 0; i < list.length; i++) {
    list[i].slot = shift + i * gap;
    list[i].slotR = 3.3 + (i % ranks) * 1.5;
  }
}

// Mặt trận quanh một anh hùng: ai đang vây, mấy con đang được đánh.
class Front {
  constructor() {
    this.list = [];
    this.melee = this.ranged = 0;
    this.nextAt = this.planAt = this.spin = 0;
  }
}

class Monster extends Actor {
  constructor(game, type, makeRig) {
    super(game, makeRig(type), TYPES[type].r);
    this.type = type;
    this.def = TYPES[type];
    this.thrifty = true;
    this.affixes = [];
    this.sigils = [];
    this.rig.group.rotation.order = 'YXZ'; // ngả người theo hướng đang nhìn
  }

  spawn(x, z, room, level, { elite = false, yaw = Math.random() * TAU } = {}) {
    const { rng } = this.game, { def } = this;
    this.rig.reset();
    this.room = room;
    this.homeX = x;
    this.homeZ = z;
    this.elite = elite || Boolean(def.elite);
    this.heavy = this.elite;
    const champion = this.elite && !def.elite;
    this.rig.group.scale.setScalar(champion ? 1.3 : 1);
    this.r = def.r * (champion ? 1.3 : 1);
    this.maxHp = this.hp = Math.round(def.hp * level * (champion ? 7 : 1));
    this.damage = def.damage * (0.7 + 0.3 * level) * (champion ? 1.5 : 1);
    this.affixes = this.elite ? rollAffixes(rng, this.game.zones.depth) : [];
    this.armor = def.armor + (this.has('iron') ? 60 : 0);
    this.level = level;
    this.name = this.elite ? `${rng.pick(TITLES)} ${this.affixes.map((id) => AFFIXES[id].name).join(', ')}` : def.name;
    this.alive = true;
    this.byPlayer = this.shatter = this.broken = this.token = this.sees = this.clear = this.settled = false;
    this.target = this.act = this.leap = this.tell = null;
    this.slowUntil = this.hastedUntil = this.stunUntil = this.coolUntil = this.calmUntil = this.tokenUntil = 0;
    this.pounceAt = this.emberAt = this.blinkAt = this.rallyAt = 0;
    this.quest = this.dx = undefined;
    this.marks = null;
    this.weakUntil = 0;
    this.titan = false;
    this.vy = this.kx = this.kz = this.lag = this.deadFor = this.slot = 0;
    this.slotR = 3.3;
    this.post = rng.range(-1.2, 1.2); // chỗ đứng trên vòng gác của bầy tế lễ
    this.think = Math.random() * 0.4;
    this.yaw = yaw;
    this.dress();
    this.place(x, z);
    Object.assign(this.anim, { state: 'idle', clip: null, t: 0, speed: 1 });
    this.game.rift?.temper(this);
  }

  has(id) {
    return this.affixes.includes(id);
  }

  // Ấn và hào quang của tinh anh; mesh giữ lại theo con để dùng cho kiếp sau.
  dress() {
    const { group } = this.rig;
    if (this.elite && !this.aura) {
      this.aura = this.game.effects.createAura(0xffffff, 2.2);
      group.add(this.aura);
    }
    while (this.sigils.length < this.affixes.length) {
      const m = new Mesh();
      this.sigils.push(m);
      group.add(m);
    }
    this.sigils.forEach((m, i) => {
      const affix = AFFIXES[this.affixes[i]];
      m.visible = Boolean(affix);
      if (affix) { m.geometry = affix.geo; m.material = affix.mat; }
    });
    if (!this.aura) return;
    this.aura.visible = this.elite;
    if (this.elite) this.aura.material?.uniforms.uColor.value.set(AFFIXES[this.affixes[0]].color);
  }

  hideMarks() {
    if (this.aura) this.aura.visible = false;
    for (const m of this.sigils) m.visible = false;
  }

  ornament(dt) {
    if (!this.elite || !this.alive) return;
    const { time, particles } = this.game, n = this.affixes.length;
    for (let i = 0; i < n; i++) {
      const a = time * 1.6 + (i / n) * TAU, m = this.sigils[i];
      m.position.set(Math.sin(a) * 1.05, this.rig.height * 0.62 + Math.sin(time * 2.4 + i * 2) * 0.16, Math.cos(a) * 1.05);
      m.rotation.set(time * 1.3 + i, time * 2, 0);
    }
    if ((this.puff = (this.puff ?? 0) - dt) > 0) return;
    this.puff = 0.12;
    if (this.has('swift') && this.anim.state === 'walk') particles.emit({ x: this.x, y: 0.8, z: this.z, count: 5, color: AFFIXES.swift.color, color2: 0x06283a, radius: 0.45, spread: 0.3, speed: 0.6, size: 0.24, life: 0.4 });
    if (this.has('burst')) particles.emit({ x: this.x, y: 0.5, z: this.z, count: 2, color: AFFIXES.burst.color, color2: 0x3a0a00, radius: 0.5, spread: 0.3, up: 1.6, speed: 0.5, size: 0.15, life: 0.7 });
  }

  rise() {
    this.perform('spawn', 0.45, 0.55, null);
  }

  interrupt() {
    this.token = false;
    if (!this.act) return;
    this.act = this.leap = null;
    this.tell?.cancel();
    this.tell = null;
    this.game.combat.cancelOwner(this);
  }

  launch(up) {
    if (this.heavy) return;
    this.game.audio.play('launch', { x: this.x, z: this.z, volume: 0.6 });
    this.interrupt();
    this.vy = up;
    this.y = Math.max(this.y, 0.01);
  }

  // Đẩy lùi thành cú trượt tắt dần, tổng quãng đường đúng bằng (dx, dz).
  shove(dx, dz) {
    this.kx = dx * SLIDE;
    this.kz = dz * SLIDE;
  }

  drift(dt) {
    const g = this.game;
    if (this.kx || this.kz) {
      moveCircle(g.dungeon, this, this.kx * dt, this.kz * dt);
      const k = Math.exp(-SLIDE * dt);
      this.kx *= k;
      this.kz *= k;
      if (Math.abs(this.kx) + Math.abs(this.kz) < 0.05) this.kx = this.kz = 0;
    }
    if (this.y > 0 && !this.leap) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = this.vy = 0;
        this.stunUntil = Math.max(this.stunUntil, g.time + 0.35);
        g.particles.emit({ x: this.x, y: 0.1, z: this.z, count: 7, color: 0x6a6058, color2: 0x1c1815, blend: 'normal', radius: 0.4, spread: 0.9, speed: 2.4, up: 1, gravity: 4, drag: 2, size: 0.4, life: 0.5 });
      }
    }
    this.rig.group.rotation.x = this.leap ? 0.35 : -Math.min(1.1, this.y * 0.9);
  }

  // Cả bầy cùng phòng tỉnh dậy một lượt.
  engage(source) {
    this.target = source;
    if (!this.room) return;
    for (const m of this.game.monsters.active) if (m.room === this.room && !m.target && m.alive && dist(m, this) < 14) m.target = source;
  }

  onHit(source, crit) {
    if (crit && !this.heavy && !source.owner) { // cả đàn lính chí mạng liên tục sẽ khóa cứng bầy quái
      this.stunUntil = Math.max(this.stunUntil, this.game.time + 0.4); // không thả sớm quái đang bị giữ chân
      this.interrupt();
    }
    if (!this.target) this.engage(source);
  }

  onDealt(h, amount) {
    if (!this.alive || !this.has('leech')) return;
    this.hp = Math.min(this.maxHp, this.hp + Math.min(amount * 2, this.maxHp * 0.03)); // chặn trên để không thành bất tử
    this.game.effects.beam(h, this, { color: AFFIXES.leech.color, duration: 0.45 });
  }

  die(source) {
    const g = this.game, { room } = this;
    this.interrupt();
    g.combat.cancelOwner(this); // cả bẫy đặt lúc không ra đòn
    this.alive = false;
    this.deadFor = 0;
    this.hp = 0;
    this.hideMarks();
    this.rig.setGlow(1);
    Object.assign(this.anim, { state: 'dead', clip: null, t: 0 });
    g.audio.play('death', { x: this.x, z: this.z, volume: this.elite ? 1 : 0.6 });
    g.particles.emit({ x: this.x, y: 0.9, z: this.z, count: this.elite ? 50 : 18, color: 0x7a0c0c, color2: 0x180202, blend: 'normal', radius: 0.4, spread: 1, speed: 5, up: 3, gravity: 14, size: 0.2, life: 1.2 });
    g.particles.emit({ x: this.x, y: 0.6, z: this.z, count: 10, color: 0x3dffb0, color2: 0x04201a, radius: 0.4, spread: 0.3, dir: [0, 1, 0], speed: 2, size: 0.3, life: 1.3 });
    if (source !== this) g.corpses?.add(this.x, this.z); // tự tan khi boss reset thì không để lại xác
    if (room) {
      room.left--;
      if (this.type === 'cultist') room.casters--;
    }
    if (this.has('burst')) this.detonate();
    if (room?.pack === 'warband' && this.type === 'knight') this.rout();
    if (this.byPlayer) g.drops.fromMonster(this);
    if (this.byPlayer) g.onKill?.(this);
    if (this.elite) {
      if (source === g.player) g.camera.shake(0.6);
      g.ui.chat.event('eliteDead', { who: source === g.player ? 'Bạn' : source.name, victim: this.name });
    }
    this.crumble();
  }

  crumble() {
    const g = this.game;
    if (!this.shatter || this.broken || !g.debris) return;
    this.broken = true;
    this.rig.group.visible = false;
    this.deadFor = Math.max(this.deadFor, 2);
    g.debris.burst(this.x, this.y + 0.9, this.z, { kind: 'bone', count: this.elite ? 30 : 13, speed: 5.5, up: 5, color: 0xe6d9b8 });
    g.audio.play('shatter', { x: this.x, z: this.z, volume: 0.6 });
  }

  // Vòng cảnh báo không gắn chủ vì chủ đã chết và có thể được tái sử dụng.
  detonate() {
    const g = this.game, { x, z } = this;
    g.combat.strike({ type: 'circle', x, z, radius: BURST_RADIUS }, 1.2, this.damage * 1.5, null, () => {
      g.effects.shockwave(x, z, { radius: BURST_RADIUS * 1.2, color: AFFIXES.burst.color, duration: 0.5 });
      g.particles.emit({ x, y: 0.6, z, count: 70, color: 0xffb060, color2: 0x4a0c00, radius: 0.8, spread: 1, speed: 9, up: 3, gravity: 8, drag: 2, size: 0.28, life: 0.9 });
      g.decals?.add(x, z, { kind: 'scorch', radius: BURST_RADIUS * 0.8, color: AFFIXES.burst.color, life: 6 });
      g.lighting.flash(x, 2, z, AFFIXES.burst.color, 90, 0.5);
      g.audio.play('explosion', { x, z, volume: 0.7 });
      g.camera.shake(0.4);
    });
  }

  // Mất chỉ huy: quân khựng lại, đúng lúc để dọn.
  rout() {
    const g = this.game;
    this.room.rallyUntil = 0;
    for (const m of g.monsters.active) {
      if (m.room !== this.room || !m.alive || m.heavy) continue;
      m.interrupt();
      m.hastedUntil = 0;
      m.stunUntil = Math.max(m.stunUntil, g.time + 1.4);
    }
  }

  chooseTarget() {
    let best = null, bestD = this.def.aggro;
    for (const h of this.game.heroes) {
      const d = dist(this, h);
      if (h.alive && d < bestD && lineClear(this.game.dungeon, this.x, this.z, h.x, h.z, 0.1)) { best = h; bestD = d; }
    }
    return best;
  }

  ponder() {
    const g = this.game, now = g.time;
    this.think = 0.3 + Math.random() * 0.2;
    if (!this.target?.alive) {
      this.target = null;
      this.token = false;
      const found = now < this.calmUntil ? null : this.chooseTarget();
      if (found) this.engage(found);
    }
    if (this.target && this.room && Math.hypot(this.x - this.homeX, this.z - this.homeZ) > LEASH) {
      this.target = null;
      this.token = false;
      this.hp = this.maxHp;
      this.calmUntil = now + 4; // về hẳn chỗ cũ, không giật qua giật lại ở mép
    }
    const t = this.target;
    if (!t) return;
    this.sees = lineClear(g.dungeon, this.x, this.z, t.x, t.z, 0.2);
    this.clear = this.sees && lineClear(g.dungeon, this.x, this.z, t.x, t.z, this.r);
  }

  update(dt) {
    const g = this.game, now = g.time;
    this.drift(dt);
    if (!this.alive) {
      this.crumble();
      this.deadFor += dt;
      this.anim.t = Math.min(1, this.deadFor / 1.1);
      return;
    }
    if ((this.y > 0 && !this.leap) || now < this.stunUntil) {
      this.anim.state = 'stun';
      this.anim.clip = null;
      this.rig.setGlow(1);
      return;
    }
    const { act } = this;
    // Mắt và lõi rực dần khi sắp ra đòn.
    this.rig.setGlow(act && !act.fired ? 1 + (act.time / act.windup) * 3 : 1);
    if (this.stepAct(dt)) {
      if (this.leap) this.fly();
      return;
    }
    if ((this.think -= dt) <= 0) this.ponder();
    const t = this.target;
    const speed = this.def.speed * (now < this.slowUntil ? 0.45 : 1) * (now < this.hastedUntil ? 1.35 : 1) * (this.has('swift') ? 1.35 : 1);
    if (!t) {
      if (Math.hypot(this.x - this.homeX, this.z - this.homeZ) > 1 && this.travel(this.homeX, this.homeZ, speed * 0.6, dt)) return;
      return this.idle();
    }
    const d = dist(this, t) - t.r - this.r;
    if (this.elite && this.sees) this.useAffixes(t, d);
    if (this.type === 'cultist') this.harass(t, d, speed, dt);
    else this.brawl(t, d, speed, dt);
  }

  useAffixes(t, d) {
    const g = this.game, now = g.time;
    if (now >= this.emberAt && d < 9 && this.has('ember')) {
      this.emberAt = now + 4.5;
      const { x, z } = t;
      g.combat.strike({ type: 'circle', x, z, radius: 2 }, 1.15, this.damage * 0.7, this, () => {
        g.particles.emit({ x, y: 0.2, z, count: 46, color: AFFIXES.ember.color, color2: 0x5a1000, radius: 1.3, spread: 0.35, dir: [0, 1, 0], speed: 7, gravity: 5, drag: 1.5, size: 0.3, life: 0.8 });
        g.decals?.add(x, z, { kind: 'scorch', radius: 2, color: AFFIXES.ember.color, life: 5 });
        g.audio.play('explosion', { x, z, volume: 0.35 });
      });
    }
    if (now >= this.blinkAt && d > 5 && d < 14 && this.has('blink')) {
      this.blinkAt = now + 7;
      const l = dist(this, t), x = t.x + ((t.x - this.x) / l) * 2.6, z = t.z + ((t.z - this.z) / l) * 2.6;
      if (!lineClear(g.dungeon, t.x, t.z, x, z, this.r)) return;
      this.smoke();
      this.place(x, z);
      this.yaw = yawTo(this, t);
      this.coolUntil = Math.max(this.coolUntil, now + 0.8); // hiện ra rồi mới được đánh
      this.smoke();
    }
  }

  smoke() {
    const g = this.game;
    g.effects.shockwave(this.x, this.z, { radius: 1.8, color: AFFIXES.blink.color, duration: 0.35 });
    g.particles.emit({ x: this.x, y: 1, z: this.z, count: 34, color: AFFIXES.blink.color, color2: 0x12041e, radius: 0.6, spread: 1, speed: 4, drag: 3, size: 0.3, life: 0.6 });
    g.audio.play('dash', { x: this.x, z: this.z, volume: 0.6 });
  }

  // ---- Cận chiến: có lượt thì áp sát, chưa có thì giữ vòng vây.
  brawl(t, d, speed, dt) {
    const g = this.game, now = g.time, front = g.monsters.front(t);
    if (this.token && now > this.tokenUntil && !this.heavy) {
      this.token = false;
      this.coolUntil = Math.max(this.coolUntil, now + 0.7);
    }
    if (!this.token && now >= this.coolUntil && (this.heavy || (d < 6.5 && this.sees && this.mayLeavePost(t) && g.monsters.open(t, this)))) {
      this.token = true;
      this.tokenUntil = now + 2.6;
      if (!this.heavy) front.melee++;
    }
    if (!this.token) return this.surround(t, d, speed, front, dt);
    if (now >= this.coolUntil && now >= front.nextAt && this.sees) {
      if (this.type === 'knight' && this.room?.pack === 'warband' && now >= this.rallyAt && this.room.left > 1) return this.rally();
      if (d < this.def.range) return this.strike(t, front);
      if (this.type === 'ghoul' && (this.room?.pack ?? 'swarm') === 'swarm'
        && d > POUNCE.near && d < POUNCE.far && now >= this.pounceAt && this.clear) return this.pounce(t, front);
    }
    if (d < this.def.range) {
      turn(this, yawTo(this, t), 10, dt);
      return this.idle();
    }
    if (this.clear && d < 8) return this.steer(t.x, t.z, speed, dt);
    if (!this.travel(t.x, t.z, speed, dt)) this.idle();
  }

  guarding() {
    return this.room?.pack === 'ritual' && this.room.casters > 0;
  }

  mayLeavePost(t) {
    return !this.guarding() || Math.hypot(t.x - this.room.px, t.z - this.room.pz) < 8;
  }

  surround(t, d, speed, front, dt) {
    const { dungeon } = this.game;
    let x, z;
    if (this.guarding()) {
      // Dàn hàng chắn giữa người chơi và các tà giáo đồ.
      const a = Math.atan2(t.x - this.room.px, t.z - this.room.pz) + this.post;
      x = this.room.px + Math.sin(a) * 4.4;
      z = this.room.pz + Math.cos(a) * 4.4;
    } else {
      if (d > 8 || !this.clear) {
        if (d < 2.5 || !this.travel(t.x, t.z, speed, dt)) this.idle();
        return;
      }
      // Đi vòng theo cung, không cắt ngang qua người mục tiêu.
      const now = Math.atan2(this.x - t.x, this.z - t.z), diff = wrap(this.slot + front.spin - now);
      const a = now + Math.max(-0.6, Math.min(0.6, diff));
      x = t.x + Math.sin(a) * (this.slotR + t.r);
      z = t.z + Math.cos(a) * (this.slotR + t.r);
    }
    const off = Math.hypot(x - this.x, z - this.z);
    this.settled = off < (this.settled ? 0.9 : 0.35);
    if (this.settled || !canStand(dungeon, x, z, this.r)) {
      turn(this, yawTo(this, t), 8, dt);
      return this.idle();
    }
    if (this.guarding() && off > 5) {
      if (!this.travel(x, z, speed, dt)) this.idle();
    } else this.steer(x, z, off > 1.6 ? speed : speed * 0.6, dt, off > 1.6 ? null : t);
  }

  steer(x, z, speed, dt, look = null) {
    const dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz) || 1, v = Math.min(speed, l / dt);
    turn(this, look ? yawTo(this, look) : Math.atan2(dx, dz), 12, dt);
    this.anim.speed = speed / 5;
    this.step((dx / l) * v, (dz / l) * v, dt);
  }

  // Khóa hướng, tính hồi đòn, nhả lượt cho con khác. Trả về hệ số tốc độ ra đòn.
  commit(t, front, windup, recover) {
    const now = this.game.time, k = this.has('swift') ? 0.85 : 1;
    this.yaw = yawTo(this, t);
    front.nextAt = now + 0.2; // các đòn luôn lệch nhau để còn né được
    this.coolUntil = now + (windup + recover) * k + (this.elite ? 0.3 : 0.7 + Math.random() * 0.8);
    this.tokenUntil = now + (windup + recover) * k;
    return k;
  }

  strike(t, front) {
    const g = this.game, { windup, recover, range } = this.def, k = this.commit(t, front, windup, recover);
    if (this.type === 'knight') {
      const shape = { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius: 4.3, arc: 1.7 };
      g.combat.strike(shape, windup * k, this.damage, this, () => {
        g.effects.slash(shape.x, shape.z, shape.yaw, { radius: 4.3, arc: 1.7, color: 0xff5a2a, duration: 0.3 });
        g.audio.play('slam', { x: shape.x, z: shape.z, volume: 0.6 });
        g.camera.shake(0.18);
      });
      return this.perform('attack', windup * k, recover * k, null);
    }
    return this.perform('attack', windup * k, recover * k, () => {
      if (t.alive && dist(this, t) - t.r - this.r < range + 0.6) g.combat.hurtHero(t, this.damage, this);
    });
  }

  pounce(t, front) {
    const g = this.game, { windup, radius } = POUNCE, k = this.commit(t, front, windup, 0.6);
    this.pounceAt = g.time + 4 + Math.random() * 3;
    const { x, z } = t;
    this.leap = { x0: this.x, z0: this.z, x, z };
    g.combat.strike({ type: 'circle', x, z, radius }, windup * k, this.damage * 1.4, this, () => {
      g.particles.emit({ x, y: 0.1, z, count: 14, color: 0x7a6c5e, color2: 0x1c1815, blend: 'normal', radius: 0.7, spread: 0.9, speed: 4, up: 1.5, gravity: 7, drag: 2, size: 0.4, life: 0.5 });
      g.audio.play('slam', { x, z, volume: 0.25 });
    }, true);
    this.perform('attack', windup * k, 0.6 * k, null);
  }

  // Thu mình nửa đầu, bật lên nửa sau, chạm đất đúng lúc vòng cảnh báo đầy.
  fly() {
    const { leap, act } = this;
    const k = act ? Math.min(1, (act.time / act.windup - 0.5) * 2) : 1;
    if (k <= 0) return;
    this.y = Math.max(0, Math.sin(k * Math.PI) * 1.3);
    moveCircle(this.game.dungeon, this, leap.x0 + (leap.x - leap.x0) * k - this.x, leap.z0 + (leap.z - leap.z0) * k - this.z);
    if (k < 1) return;
    this.y = 0;
    this.leap = null;
  }

  // Hiệu lệnh của hiệp sĩ: quân chạy nhanh hơn và được tràn lên đông hơn.
  rally() {
    const g = this.game, { room } = this;
    this.rallyAt = g.time + 11;
    this.perform('cast', 0.7, 0.6, () => {
      room.rallyUntil = g.time + 4.5;
      for (const m of g.monsters.active) if (m.room === room && m.alive) m.hastedUntil = room.rallyUntil;
      g.effects.shockwave(this.x, this.z, { radius: 7, color: 0xff3a1a, duration: 0.7 });
      g.audio.play('roar', { x: this.x, z: this.z, volume: 0.5 });
    });
  }

  // ---- Đánh xa: đường ngắm khóa từ lúc lấy đà nên bước ngang là né được.
  harass(t, d, speed, dt) {
    const g = this.game, now = g.time, front = g.monsters.front(t);
    if (this.sees && d < this.def.range && now >= this.coolUntil && now >= front.nextAt && g.monsters.open(t, this)) {
      front.ranged++;
      if (this.room?.pack === 'ritual' && this.room.casters > 1 && now >= this.room.hexAt) return this.hex(t, front);
      return this.bolt(t, front);
    }
    if (d < 4.5) {
      // Lùi giữ khoảng cách, bị dồn tường thì đứng lại.
      const yaw = yawTo(t, this);
      turn(this, yaw, 10, dt);
      this.anim.speed = speed / 5;
      if (this.step(Math.sin(yaw) * speed, Math.cos(yaw) * speed, dt)) return;
    }
    if (this.sees && d < this.def.range) {
      turn(this, yawTo(this, t), 10, dt);
      return this.idle();
    }
    if (!this.travel(t.x, t.z, speed, dt)) this.idle();
  }

  bolt(t, front) {
    const g = this.game, { windup, recover } = this.def, k = this.commit(t, front, windup, recover), shots = this.elite ? 1 : 0;
    this.tell = g.effects.telegraph({ type: 'line', x: this.x, z: this.z, yaw: this.yaw, length: 11, width: 0.5 }, windup * k, 0x9a3aff);
    this.perform('cast', windup * k, recover * k, () => {
      this.tell = null;
      for (let i = -shots; i <= shots; i++) g.projectiles.fire({ x: this.x, z: this.z, yaw: this.yaw + i * 0.26, speed: 12, color: 0xb04aff, damage: this.damage, owner: this });
      g.audio.play('shoot', this);
    });
  }

  hex(t, front) {
    const g = this.game, k = this.commit(t, front, 1.4, 0.8), { x, z } = t;
    this.room.hexAt = g.time + 6;
    g.combat.strike({ type: 'circle', x, z, radius: HEX_RADIUS }, 1.4 * k, this.damage * 1.9, this, () => {
      g.effects.shockwave(x, z, { radius: HEX_RADIUS * 1.2, color: 0xa040ff, duration: 0.5 });
      g.particles.emit({ x, y: 0.2, z, count: 60, color: 0xc070ff, color2: 0x1c0630, radius: 2, spread: 0.3, dir: [0, 1, 0], speed: 8, gravity: 3, drag: 2, size: 0.3, life: 0.9 });
      g.decals?.add(x, z, { kind: 'rune', radius: HEX_RADIUS, color: 0xa040ff, life: 3 });
      g.audio.play('explosion', { x, z, volume: 0.45 });
    });
    g.audio.play('cast', this);
    this.perform('cast', 1.4 * k, 0.8 * k, null);
  }
}

export class Monsters {
  constructor(game, makeRig = createRig, { map = game.zones.dungeon.map, depth = 1, respawn = RESPAWN, apart = 34 } = {}) {
    this.game = game;
    this.respawn = respawn;
    this.apart = apart; // bãi chỉ hồi khi người chơi đứng xa hơn chừng này
    this.pools = {};
    this.active = []; // gộp mọi loại, cho UI và va chạm duyệt một mảng
    this.fronts = new Map();
    this.frame = 0;
    // Lưới băm cho separate(): đầu danh sách theo ô, phần tử kế theo chỉ số quái.
    this.head = new Int32Array(GRID * GRID).fill(-1);
    this.link = new Int32Array(512);
    for (const type of Object.keys(TYPES)) this.pools[type] = new Pool(() => new Monster(game, type, makeRig));
    this.load(map, depth);
  }

  load(map, depth) {
    for (const m of this.active) {
      m.alive = false; // người đang nhắm nó phải buông ra
      this.show(m, false);
      this.pools[m.type].release(m);
    }
    this.active.length = 0;
    this.fronts.clear();
    this.map = map;
    this.depth = depth;
    const { start } = map, far = (r) => Math.hypot(r.cx - start.cx, r.cz - start.cz);
    this.rooms = map.rooms.filter((r) => r.kind === 'normal').sort((a, b) => far(a) - far(b));
    // Rời vùng rồi quay lại trong cùng vòng: bãi đã dọn mà chưa tới giờ hồi thì vẫn trống.
    const wait = map.respawn ?? this.respawn, same = map.stocked === depth;
    map.stocked = depth;
    // Xếp xen kẽ từ gần ra xa: gặp đủ ba kiểu bầy sớm, kiểu dễ đọc nhất trước.
    this.rooms.forEach((r, i) => {
      r.level = roomLevel(far(r), depth, map.tier);
      const empty = map.cleared || (same && r.clearedAt != null && this.game.time - r.clearedAt <= wait);
      if (empty) r.left = r.casters = 0;
      else this.populate(r, KINDS[(i + depth - 1) % KINDS.length]);
    });
  }

  spawn(type, x, z, room, level, opts) {
    const m = this.pools[type].acquire();
    m.spawn(x, z, room, level, opts);
    this.active.push(m);
    if (room) {
      room.left++;
      if (type === 'cultist') room.casters++;
    }
    return m;
  }

  // Chỗ đứng trống gần (x, z) nhất trong phòng, dò theo vòng xoắn.
  seat(room, x, z, r) {
    for (let k = 0; k < 420; k++) {
      const px = x + Math.sin(k * GOLDEN) * k * 0.055, pz = z + Math.cos(k * GOLDEN) * k * 0.055;
      if (px < room.x * CELL || pz < room.z * CELL || px > (room.x + room.w) * CELL || pz > (room.z + room.h) * CELL) continue;
      if (canStand(this.map, px, pz, r) && !this.active.some((m) => Math.hypot(m.x - px, m.z - pz) < 1.1)) return { x: px, z: pz };
    }
    return null;
  }

  populate(room, pack = this.game.rng.pick(KINDS)) {
    const { rng } = this.game, { start } = this.map;
    room.pack = pack;
    room.left = room.casters = room.rallyUntil = room.hexAt = 0;
    room.clearedAt = null;
    // Tâm bầy lệch ngẫu nhiên nhưng chừa mép để đội hình không vỡ vì tường.
    const mx = Math.max(0, room.w / 2 - 3.5), mz = Math.max(0, room.h / 2 - 3.5);
    room.px = toWorld(room.cx + rng.range(-mx, mx));
    room.pz = toWorld(room.cz + rng.range(-mz, mz));
    const yaw = Math.atan2(start.cx - room.cx, start.cz - room.cz), sin = Math.sin(yaw), cos = Math.cos(yaw);
    for (const p of PACKS[pack](packSize(room.w * room.h, this.depth), rng)) {
      const at = this.seat(room, room.px + p.x * cos + p.z * sin, room.pz - p.x * sin + p.z * cos, p.elite ? 0.8 : TYPES[p.type].r + 0.1);
      if (at) this.spawn(p.type, at.x, at.z, room, room.level, { elite: p.elite, yaw: yaw + (p.yaw ?? rng.range(-0.5, 0.5)) });
    }
  }

  summon(x, z, level) {
    if (!canStand(this.game.dungeon, x, z, 0.5)) return;
    const m = this.spawn('ghoul', x, z, null, level);
    m.rise();
    m.target = this.game.player;
  }

  dismiss(test) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const m = this.active[i];
      if (!test(m)) continue;
      m.interrupt();
      if (m.alive && m.room) {
        m.room.left--;
        if (m.type === 'cultist') m.room.casters--;
      }
      m.alive = false; // người đang nhắm nó phải buông ra
      this.show(m, false);
      this.active.splice(i, 1);
      this.pools[m.type].release(m);
    }
  }

  hide() {
    for (const m of this.active) this.show(m, false);
  }

  // Tinh anh có tên của một nhiệm vụ săn, đứng giữa bãi của nó.
  hunt(quest) {
    const { camp } = quest, at = this.seat(camp, toWorld(camp.cx), toWorld(camp.cz), 0.9);
    const m = this.spawn('knight', at?.x ?? toWorld(camp.cx), at?.z ?? toWorld(camp.cz), camp, camp.level * 1.2);
    camp.clearedAt = null; // bãi có quái trở lại, giờ dọn xong phải tính lại từ đầu
    m.quest = quest.id;
    m.name = quest.name;
    m.rig.group.scale.setScalar(1.18);
  }

  clearSummons() {
    for (const m of this.active) {
      if (m.room || !m.alive) continue;
      m.byPlayer = false; // tự tan, không phải chiến công
      m.die(m);
    }
  }

  front(hero) {
    let f = this.fronts.get(hero);
    if (!f) this.fronts.set(hero, (f = new Front()));
    return f;
  }

  // Còn lượt đánh vào `hero` cho con `m` không. Bot chịu ít hơn để không bị nghiền; lính đông nên mỗi con chỉ một lượt.
  open(hero, m) {
    const f = this.front(hero), mine = hero === this.game.player;
    if (m.type === 'cultist') return f.ranged < (mine ? rangedLimit(this.depth) : 1);
    return f.melee < (mine ? meleeLimit(this.depth) + (m.room?.rallyUntil > this.game.time ? 2 : 0) : hero.owner ? 1 : 2);
  }

  // Đếm lại từ đầu mỗi khung nên lượt đánh không bao giờ rò khi quái chết hay choáng.
  marshal(dt) {
    const now = this.game.time;
    for (const f of this.fronts.values()) {
      f.melee = f.ranged = f.list.length = 0;
      f.spin += dt * 0.22;
    }
    for (const m of this.active) {
      if (!m.alive || !m.target) continue;
      const f = this.front(m.target);
      if (m.type === 'cultist') { if (m.act) f.ranged++; continue; }
      if (m.heavy) continue;
      if (m.token) f.melee++;
      f.list.push(m);
    }
    for (const [hero, f] of this.fronts) {
      if (now < f.planAt || !f.list.length) continue;
      f.planAt = now + 0.35;
      for (const m of f.list) m.bearing = Math.atan2(m.x - hero.x, m.z - hero.z) - f.spin;
      spread(f.list);
    }
  }

  // Xa thì gỡ hẳn khỏi cảnh: three.js vẫn duyệt ma trận của nhóm chỉ bị ẩn.
  show(m, on) {
    const { group } = m.rig;
    group.visible = on && !m.broken;
    if (on === Boolean(group.parent)) return;
    if (on) this.game.scene.add(group);
    else group.removeFromParent();
  }

  update(dt) {
    const g = this.game, list = this.active, p = g.player;
    this.frame++;
    this.marshal(dt);
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      m.awake = !m.alive;
      for (let k = 0; k < g.heroes.length && !m.awake; k++) m.awake = (g.heroes[k].x - m.x) ** 2 + (g.heroes[k].z - m.z) ** 2 < WAKE * WAKE;
      if (m.awake) m.update(dt);
      if (!m.alive && m.deadFor > 3.2) {
        this.show(m, false);
        list[i] = list[list.length - 1];
        list.pop();
        this.pools[m.type].release(m);
        continue;
      }
      // Ngoài màn hình thì khỏi dựng xương và đổ bóng.
      const far = Math.max(Math.abs(m.x - p.x), Math.abs(m.z - p.z)), near = far < 30;
      this.show(m, near);
      if (!near) continue;
      m.syncRig();
      m.ornament(dt);
      // Rìa màn hình chỉ dựng xương cách khung, bù đủ thời gian.
      m.lag += dt;
      if (far > 16 && (i + this.frame) % 2) continue;
      m.rig.update(m.lag, m.anim);
      m.lag = 0;
    }
    this.separate();
    for (const r of this.rooms) {
      if (r.left > 0) continue;
      r.clearedAt ??= g.time;
      const far = Math.hypot(toWorld(r.cx) - p.x, toWorld(r.cz) - p.z) > this.apart;
      if (far && g.time - r.clearedAt > (this.map.respawn ?? this.respawn)) this.populate(r);
    }
  }

  // Ô rộng 2, khoảng đẩy tối đa 1,65: chỉ cần xét 9 ô quanh mình.
  separate() {
    const { active: list, head, link } = this, d = this.game.dungeon;
    if (link.length < list.length) this.link = new Int32Array(list.length * 2);
    const next = this.link;
    head.fill(-1);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive || !a.awake || a.leap) continue;
      for (const h of this.game.heroes) if (h.alive) this.clearOf(d, a, h);
      const cx = toCell(a.x), cz = toCell(a.z);
      for (let z = Math.max(0, cz - 1); z <= Math.min(GRID - 1, cz + 1); z++) {
        for (let x = Math.max(0, cx - 1); x <= Math.min(GRID - 1, cx + 1); x++) {
          for (let j = head[z * GRID + x]; j >= 0; j = next[j]) this.push(d, a, list[j]);
        }
      }
      const cell = cz * GRID + cx;
      next[i] = head[cell];
      head[cell] = i;
    }
  }

  // Chỉ quái nhường chỗ, anh hùng không bị xô.
  clearOf(d, m, h) {
    const dx = m.x - h.x, dz = m.z - h.z, sq = dx * dx + dz * dz, min = m.r + h.r;
    if (sq >= min * min) return;
    // Gần như trùng tâm thì hướng đẩy vô nghĩa, chia cho số cực nhỏ sẽ thành bước dài vô tận và treo game.
    if (sq < 1e-6) return void moveCircle(d, m, 0.1, 0);
    const l = Math.sqrt(sq), k = Math.min(0.1, min - l) / l;
    moveCircle(d, m, dx * k, dz * k);
  }

  push(d, a, b) {
    let dx = a.x - b.x, dz = a.z - b.z;
    const min = a.r + b.r + 0.15;
    if (!dx && !dz) dx = 0.01; // trùng khít thì chọn đại một hướng
    const sq = dx * dx + dz * dz;
    if (sq >= min * min) return;
    const l = Math.sqrt(sq), k = ((min - l) / l) * 0.25;
    moveCircle(d, a, dx * k, dz * k);
    moveCircle(d, b, -dx * k, -dz * k);
  }
}
