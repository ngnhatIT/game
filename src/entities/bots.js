import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { inShape } from '../combat/shapes.js';
import { lineClear } from '../world/pathfinding.js';
import { toWorld } from '../world/dungeon.js';
import { generateItem } from '../loot/items.js';

const ROSTER = [
  { name: 'HắcLong99', type: 'barbarian', className: 'Man Tộc', color: '#ff9a5a', range: 1.9, hp: 340, skill: 'whirl' },
  { name: 'NguyệtDạ', type: 'sorceress', className: 'Phù Thủy', color: '#8ab4ff', range: 9, hp: 230, skill: 'frost' },
  { name: 'ThánhKỵSĩVN', type: 'paladin', className: 'Thánh Kỵ', color: '#ffe08a', range: 1.9, hp: 400, skill: 'bless' },
];
const SPEED = 6.6;

export class Bot extends Actor {
  constructor(game, def, i) {
    super(game, createRig(def.type), 0.5);
    game.scene.add(this.rig.group);
    Object.assign(this, { name: def.name, className: def.className, color: def.color, def });
    this.maxHp = this.hp = def.hp;
    this.stats = { damage: 15, armor: 45, crit: 0.15, critDamage: 1.7 };
    this.target = null;
    this.think = i * 0.2;
    this.skillAt = 5 + i * 2;
    this.potionAt = 0;
    this.respawnAt = 0;
    this.lootAt = 40 + i * 35;
    this.slot = i;
    this.load(game.zones.dungeon.map);
  }

  load({ start }) {
    this.act = this.target = null;
    this.place(toWorld(start.cx + [-2, 2, 0][this.slot]), toWorld(start.cz + [1, 1, -2][this.slot]));
  }

  die() {
    const g = this.game;
    this.alive = false;
    this.act = this.target = null;
    Object.assign(this.anim, { state: 'dead', t: 0 });
    this.respawnAt = g.time + 9;
    g.ui.chat.event('botDeath', { who: this.name });
  }

  chooseTarget() {
    const g = this.game;
    if (g.boss.alive && g.boss.engaged) return g.boss;
    let best = null, bestD = Infinity;
    for (const m of g.monsters.active) {
      if (!m.alive) continue;
      // Tránh dồn hết vào một con: quái đã có bot khác nhắm thì bị coi như xa hơn.
      const d = dist(this, m) + (g.bots.some((b) => b !== this && b.target === m) ? 8 : 0);
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  // Chạy khỏi vùng cảnh báo mà mình đang đứng trong đó.
  dodge(dt) {
    for (const { shape: s } of this.game.combat.strikes) {
      if (!inShape(s, this.x, this.z, this.r + 0.3)) continue;
      let yaw = yawTo(s, this);
      if (s.type === 'ring') yaw += Math.PI;
      if (s.type === 'line') yaw = s.yaw + (Math.sin(yaw - s.yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2);
      this.act = null;
      turn(this, yaw, 16, dt);
      this.anim.speed = SPEED / 5;
      this.step(Math.sin(yaw) * SPEED, Math.cos(yaw) * SPEED, dt);
      this.repath = 0;
      return true;
    }
    return false;
  }

  update(dt) {
    const g = this.game, now = g.time;
    if (!this.alive) {
      this.anim.t = Math.min(1, this.anim.t + dt / 1.2);
      if (now > this.respawnAt) {
        const { start } = g.dungeon;
        this.rig.reset();
        this.alive = true;
        this.hp = this.maxHp;
        this.place(toWorld(start.cx), toWorld(start.cz + 1));
      }
    } else {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.01 * dt);
      if (this.hp < this.maxHp * 0.4 && now > this.potionAt) {
        this.potionAt = now + 14;
        g.combat.heal(this, this.maxHp * 0.5);
        g.particles.emit({ x: this.x, y: 0.3, z: this.z, count: 24, color: 0xff4050, color2: 0x400008, dir: [0, 1, 0], spread: 0.2, speed: 3, radius: 0.5, size: 0.2, life: 0.8 });
      }
      this.fight(dt);
      if (now > this.lootAt) this.brag();
    }
    const near = dist(this, g.player) < 32;
    this.rig.group.visible = near;
    this.syncRig();
    if (near) this.rig.update(dt, this.anim);
  }

  // Bot nhặt đồ của riêng mình (loot cá nhân) và khoe lên kênh thế giới.
  brag() {
    this.lootAt = this.game.time + 100 + Math.random() * 120;
    this.game.ui.chat.event('legendary', { who: this.name, item: generateItem(this.game.rng, 1.5, 3) });
  }

  fight(dt) {
    const g = this.game;
    if (this.dodge(dt)) return;
    if (this.stepAct(dt)) return;
    this.think -= dt;
    if (this.think <= 0 || !this.target?.alive) {
      this.think = 0.6;
      // Boss reset vẫn còn sống nhưng không đánh được nữa: phải bỏ mục tiêu, không đứng chém gió.
      if (!this.target?.alive || (this.target === g.boss) !== g.boss.engaged) this.target = this.chooseTarget();
    }
    const t = this.target;
    if (!t) return this.idle();
    const reach = this.def.range + t.r + this.r;
    if (dist(this, t) > reach || (this.def.range > 3 && !lineClear(g.dungeon, this.x, this.z, t.x, t.z, 0.2))) {
      if (!this.travel(t.x, t.z, SPEED, dt)) this.idle();
      return;
    }
    this.yaw = yawTo(this, t);
    if (g.time > this.skillAt) {
      this.skillAt = g.time + 7 + Math.random() * 3;
      return this[this.def.skill]();
    }
    if (this.def.range > 3) {
      this.perform('cast', 0.3, 0.4, () => {
        g.projectiles.fire({ x: this.x, z: this.z, yaw: yawTo(this, t), speed: 16, color: 0x5aa0ff, source: this });
        g.audio.play('shoot', { x: this.x, z: this.z, volume: 0.4 });
      });
    } else {
      this.perform('attack', 0.25, 0.35, () => {
        g.combat.sweep(this, { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius: 2.8, arc: 1.8 }, 1);
        g.audio.play('slash', { x: this.x, z: this.z, volume: 0.35 });
      });
    }
  }

  whirl() {
    const g = this.game;
    this.perform('spin', 0.25, 0.4, () => {
      g.effects.slash(this.x, this.z, this.yaw, { radius: 3.4, arc: Math.PI * 2, color: 0xff8a3a, duration: 0.4 });
      g.combat.sweep(this, { type: 'circle', x: this.x, z: this.z, radius: 3.4 }, 2);
    });
  }

  frost() {
    const g = this.game, { x, z } = this.target;
    this.perform('cast', 0.4, 0.4, () => {
      g.effects.shockwave(x, z, { radius: 3.6, color: 0x5ab0ff, duration: 0.6 });
      g.particles.emit({ x, y: 0.4, z, count: 40, color: 0xbfe6ff, color2: 0x1a4a9a, radius: 1.5, spread: 1, speed: 5, drag: 2, size: 0.22, life: 0.8 });
      g.combat.sweep(this, { type: 'circle', x, z, radius: 3.6 }, 1.8, { slow: 2 });
    });
  }

  bless() {
    const g = this.game;
    this.perform('cast', 0.35, 0.5, () => {
      g.effects.shockwave(this.x, this.z, { radius: 6, color: 0xffd870, duration: 0.8 });
      for (const h of g.heroes) if (h.alive && dist(h, this) < 6) g.combat.heal(h, h.maxHp * 0.12);
      g.combat.sweep(this, { type: 'circle', x: this.x, z: this.z, radius: 4 }, 1.2);
    });
  }
}

export const createBots = (game) => ROSTER.map((def, i) => new Bot(game, def, i));
