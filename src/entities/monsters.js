import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { Pool } from '../core/pool.js';
import { lineClear, moveCircle, canStand } from '../world/pathfinding.js';
import { toWorld } from '../world/dungeon.js';

const TYPES = {
  ghoul: { name: 'Xác Sống', hp: 46, damage: 9, armor: 0, speed: 4.9, r: 0.45, range: 1.3, windup: 0.42, recover: 0.6, aggro: 11 },
  cultist: { name: 'Tà Giáo Đồ', hp: 36, damage: 12, armor: 0, speed: 3.4, r: 0.45, range: 11, windup: 0.7, recover: 1.1, aggro: 14 },
  knight: { name: 'Hiệp Sĩ Sa Ngã', hp: 380, damage: 28, armor: 35, speed: 3.9, r: 0.75, range: 2.6, windup: 0.85, recover: 0.7, aggro: 12, elite: true },
};
const TITLES = ['Vorgath', 'Azmorr', 'Skarn', 'Ulthrek', 'Morvane', 'Drazhul', 'Keth', 'Ormund'];
const AURA_RADIUS = 7, RESPAWN = 45, LEASH = 30, WAKE = 24;

class Monster extends Actor {
  constructor(game, type) {
    super(game, createRig(type), TYPES[type].r);
    this.type = type;
    this.def = TYPES[type];
    this.elite = Boolean(this.def.elite);
    this.heavy = this.elite;
    if (this.elite) {
      this.aura = game.effects.createAura(0xff3a1a, 2.2);
      this.rig.group.add(this.aura);
    }
    game.scene.add(this.rig.group);
  }

  spawn(x, z, room, level) {
    this.rig.reset();
    this.room = room;
    this.homeX = x;
    this.homeZ = z;
    this.maxHp = this.hp = Math.round(this.def.hp * level);
    this.damage = this.def.damage * (0.7 + 0.3 * level);
    this.armor = this.def.armor;
    this.level = level;
    this.name = this.elite ? `${this.game.rng.pick(TITLES)}, ${this.def.name}` : this.def.name;
    this.alive = true;
    if (this.aura) this.aura.visible = true;
    this.byPlayer = false;
    this.target = null;
    this.slowUntil = this.hastedUntil = this.stunUntil = 0;
    this.think = Math.random() * 0.4;
    this.coolUntil = 0;
    this.act = null;
    this.yaw = Math.random() * 6.28;
    this.place(x, z);
    Object.assign(this.anim, { state: 'idle', t: 0, speed: 1 });
  }

  rise() {
    this.perform('spawn', 0.45, 0.55, null);
  }

  // Bị đánh thì cả nhóm cùng phòng tỉnh dậy.
  onHit(source, crit) {
    if (crit && !this.heavy) {
      this.stunUntil = this.game.time + 0.4;
      this.act = null;
    }
    if (this.target) return;
    this.target = source;
    if (this.room) for (const m of this.game.monsters.active) if (m.room === this.room && !m.target && dist(m, this) < 12) m.target = source;
  }

  die(source) {
    const g = this.game;
    this.alive = false;
    this.act = null;
    this.deadFor = 0;
    if (this.aura) this.aura.visible = false;
    this.hp = 0;
    g.combat.cancelOwner(this);
    Object.assign(this.anim, { state: 'dead', t: 0 });
    g.audio.play('death', { x: this.x, z: this.z, volume: this.elite ? 1 : 0.6 });
    g.particles.emit({ x: this.x, y: 0.9, z: this.z, count: this.elite ? 50 : 18, color: 0x7a0c0c, color2: 0x180202, blend: 'normal', radius: 0.4, spread: 1, speed: 5, up: 3, gravity: 14, size: 0.2, life: 1.2 });
    g.particles.emit({ x: this.x, y: 0.6, z: this.z, count: 10, color: 0x3dffb0, color2: 0x04201a, radius: 0.4, spread: 0.3, dir: [0, 1, 0], speed: 2, size: 0.3, life: 1.3 });
    if (this.room) this.room.left--;
    if (this.byPlayer) g.drops.fromMonster(this);
    if (this.elite) {
      if (source === g.player) g.camera.shake(0.6);
      g.ui.chat.event('eliteDead', { who: source === g.player ? 'Bạn' : source.name, victim: this.name });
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

  update(dt) {
    const g = this.game, now = g.time;
    if (!this.alive) {
      this.deadFor += dt;
      this.anim.t = Math.min(1, this.deadFor / 1.1);
      return;
    }
    if (now < this.stunUntil) {
      this.anim.state = 'stun';
      return;
    }
    const speed = this.def.speed * (now < this.slowUntil ? 0.45 : 1) * (now < this.hastedUntil ? 1.3 : 1);
    if (this.stepAct(dt)) {
      if (this.type === 'cultist' && !this.act?.fired && this.target) turn(this, yawTo(this, this.target), 8, dt);
      return;
    }
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.3 + Math.random() * 0.2;
      if (!this.target?.alive) this.target = this.chooseTarget();
      if (this.target && this.room && Math.hypot(this.x - this.homeX, this.z - this.homeZ) > LEASH) {
        this.target = null;
        this.hp = this.maxHp;
      }
      if (this.elite && this.target) this.empower();
    }
    const t = this.target;
    if (!t) {
      if (Math.hypot(this.x - this.homeX, this.z - this.homeZ) > 1 && this.travel(this.homeX, this.homeZ, speed * 0.6, dt)) return;
      return this.idle();
    }
    const d = dist(this, t) - t.r - this.r;
    const sees = d < this.def.range && (this.type !== 'cultist' || lineClear(g.dungeon, this.x, this.z, t.x, t.z, 0.2));
    if (sees && now >= this.coolUntil) return this.strike(t);
    if (this.type === 'cultist' && d < 4.5) {
      // Giữ khoảng cách: lùi ra xa mục tiêu, bị dồn tường thì đứng bắn tiếp.
      const yaw = yawTo(t, this);
      turn(this, yaw, 10, dt);
      if (this.step(Math.sin(yaw) * speed, Math.cos(yaw) * speed, dt)) return;
    }
    if (sees) {
      turn(this, yawTo(this, t), 10, dt);
      return this.idle();
    }
    if (!this.travel(t.x, t.z, speed, dt)) this.idle();
  }

  // Hào quang tinh anh: quái quanh đó chạy nhanh hơn.
  empower() {
    for (const m of this.game.monsters.active) if (m !== this && m.alive && dist(m, this) < AURA_RADIUS) m.hastedUntil = this.game.time + 0.8;
  }

  strike(t) {
    const g = this.game, { windup, recover, range } = this.def;
    this.yaw = yawTo(this, t);
    this.coolUntil = g.time + windup + recover + 0.15 + Math.random() * 0.4;
    if (this.type === 'knight') {
      const shape = { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius: 4.3, arc: 1.7 };
      g.combat.strike(shape, windup, this.damage, this, () => {
        g.effects.slash(shape.x, shape.z, shape.yaw, { radius: 4.3, arc: 1.7, color: 0xff5a2a, duration: 0.3 });
        g.audio.play('slam', { x: shape.x, z: shape.z, volume: 0.6 });
      });
      return this.perform('attack', windup, recover, null);
    }
    if (this.type === 'cultist') {
      return this.perform('cast', windup, recover, () => {
        g.projectiles.fire({ x: this.x, z: this.z, yaw: yawTo(this, t), speed: 11, color: 0xb04aff, damage: this.damage });
        g.audio.play('shoot', this);
      });
    }
    return this.perform('attack', windup, recover, () => {
      if (t.alive && dist(this, t) - t.r - this.r < range + 0.6) g.combat.hurtHero(t, this.damage);
    });
  }
}

export class Monsters {
  constructor(game) {
    this.game = game;
    this.pools = {};
    this.active = []; // gộp mọi loại, cho UI và va chạm duyệt một mảng
    for (const type of Object.keys(TYPES)) this.pools[type] = new Pool(() => new Monster(game, type));
    this.load(game.zones.dungeon.map, 1);
  }

  load(map, depth) {
    for (const m of this.active) {
      m.rig.group.visible = false;
      this.pools[m.type].release(m);
    }
    this.active.length = 0;
    this.map = map;
    this.rooms = map.rooms.filter((r) => r.kind === 'normal');
    const { start } = map;
    for (const r of this.rooms) {
      r.level = (1 + Math.hypot(r.cx - start.cx, r.cz - start.cz) / 60) * (1 + (depth - 1) * 0.35);
      this.populate(r);
    }
  }

  spawn(type, x, z, room, level) {
    const m = this.pools[type].acquire();
    m.spawn(x, z, room, level);
    this.active.push(m);
    if (room) room.left++;
    return m;
  }

  populate(room) {
    const { rng } = this.game, dungeon = this.map;
    room.left = 0;
    room.clearedAt = null;
    const types = rng.chance(0.5) ? ['knight'] : [];
    const count = Math.round((room.w * room.h) / 18);
    while (types.length < count) types.push(rng.chance(0.68) ? 'ghoul' : 'cultist');
    for (const type of types) {
      for (let k = 0; k < 20; k++) {
        const x = toWorld(rng.int(room.x + 1, room.x + room.w - 2)) + rng.range(-0.4, 0.4);
        const z = toWorld(rng.int(room.z + 1, room.z + room.h - 2)) + rng.range(-0.4, 0.4);
        if (!canStand(dungeon, x, z, 0.8) || this.active.some((m) => Math.hypot(m.x - x, m.z - z) < 1.2)) continue;
        this.spawn(type, x, z, room, room.level);
        break;
      }
    }
  }

  summon(x, z, level) {
    if (!canStand(this.game.dungeon, x, z, 0.5)) return;
    const m = this.spawn('ghoul', x, z, null, level);
    m.rise();
    m.target = this.game.player;
  }

  clearSummons() {
    for (const m of this.active) if (!m.room && m.alive) m.die(m);
  }

  update(dt) {
    const g = this.game, list = this.active, p = g.player;
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      const awake = !m.alive || g.heroes.some((h) => dist(h, m) < WAKE);
      if (awake) m.update(dt);
      if (!m.alive && m.deadFor > 3.2) {
        m.rig.group.visible = false;
        list[i] = list[list.length - 1];
        list.pop();
        this.pools[m.type].release(m);
        continue;
      }
      // Ngoài màn hình thì khỏi dựng xương và đổ bóng.
      const near = Math.abs(m.x - p.x) < 30 && Math.abs(m.z - p.z) < 30;
      m.rig.group.visible = near;
      m.syncRig();
      if (near) m.rig.update(dt, m.anim);
    }
    this.separate();
    for (const r of this.rooms) {
      if (r.left > 0) continue;
      r.clearedAt ??= g.time;
      const far = Math.hypot(toWorld(r.cx) - p.x, toWorld(r.cz) - p.z) > 34;
      if (far && g.time - r.clearedAt > RESPAWN) this.populate(r);
    }
  }

  separate() {
    const list = this.active, d = this.game.dungeon;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j], dx = a.x - b.x, dz = a.z - b.z, min = a.r + b.r + 0.15, sq = dx * dx + dz * dz;
        if (!b.alive || sq >= min * min || sq === 0) continue;
        const l = Math.sqrt(sq), push = ((min - l) / l) * 0.25;
        moveCircle(d, a, dx * push, dz * push);
        moveCircle(d, b, -dx * push, -dz * push);
      }
    }
  }
}
