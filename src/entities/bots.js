import { menace } from './monsters.js';
import { Actor, dist, turn, yawTo } from './actor.js';
import { activeBoss } from './boss.js';
import { createRig } from './models.js';
import { inShape } from '../combat/shapes.js';
import { lineClear, nearestFree } from '../world/pathfinding.js';
import { toCell, toWorld } from '../world/dungeon.js';
import { generateItem } from '../loot/items.js';
import { CLASSES, hero } from '../classes/index.js';

const ROSTER = [
  { name: 'HắcLong99', type: 'barbarian', className: 'Man Tộc', color: '#ff9a5a', range: 1.9, hp: 420, skill: 'whirl' },
  { name: 'NguyệtDạ', type: 'sorceress', className: 'Phù Thủy', color: '#8ab4ff', range: 9, hp: 300, skill: 'frost' },
  { name: 'ThánhKỵSĩVN', type: 'paladin', className: 'Thánh Kỵ', color: '#ffe08a', range: 1.9, hp: 500, skill: 'bless' },
  { name: 'MộDạHành', type: 'necromancer', className: 'Tử Linh Sư', color: '#7fe0b8', range: 7, hp: 340, skill: 'frost' },
];
const SPEED = 6.6, CATCH_UP = 8.8;
const HUNT = 24, LOST = 38; // tầm săn quanh người chơi; xa hơn LOST thì dịch chuyển về

export class Bot extends Actor {
  constructor(game, def, i, makeRig) {
    super(game, makeRig(def.type), 0.5);
    game.scene.add(this.rig.group);
    Object.assign(this, { name: def.name, className: def.className, color: def.color, def });
    this.stats = { damage: 8, armor: 60, crit: 0.15, critDamage: 1.7 };
    this.target = null;
    this.think = i * 0.2;
    this.skillAt = 5 + i * 2;
    this.potionAt = this.fleeUntil = this.kiteAt = 0;
    this.respawnAt = 0;
    this.lootAt = 40 + i * 35;
    this.slot = i;
    this.load(game.zones.dungeon.map);
  }

  load({ start }) {
    // Bot lớn theo hầm để không tụt lại phía sau người chơi.
    const power = 1 + (this.game.zones.depth - 1) * 0.3;
    this.maxHp = this.hp = Math.round(this.def.hp * power * (1 + menace(this.game.zones.depth))); // quái dữ lên thì đồng đội cũng phải trụ được
    this.stats.damage = 8 * power;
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

  // Điểm tựa của cả nhóm: người chơi, hoặc chính mình khi người chơi đã gục.
  get anchor() {
    const { player } = this.game;
    return player.alive ? player : this;
  }

  // Hiện ra cạnh người chơi.
  warp() {
    const g = this.game, a = (this.slot / 3) * Math.PI * 2, { x, z } = g.player;
    const at = nearestFree(g.dungeon, x + Math.sin(a) * 3, z + Math.cos(a) * 3);
    this.place(toWorld(toCell(at.x)), toWorld(toCell(at.z)));
    this.target = null;
    this.perform('spawn', 0.3, 0.4, null);
    g.effects.shockwave(this.x, this.z, { radius: 2, color: 0x7ab0ff, duration: 0.4 });
  }

  chooseTarget() {
    const g = this.game;
    const boss = activeBoss(g);
    if (boss) return boss;
    const { anchor } = this, fit = this.hp > this.maxHp * 0.7;
    let best = null, bestD = Infinity;
    for (const m of g.monsters.active) {
      // Còn yếu thì không tự đánh thức bầy mới; không bao giờ bỏ người chơi đi săn xa.
      if (!m.alive || dist(anchor, m) > HUNT || !(m.target || fit)) continue;
      // Tránh dồn hết vào một con: quái đã có bot khác nhắm thì bị coi như xa hơn.
      const d = dist(this, m) + (m.target ? 0 : 6) + (g.bots.some((b) => b !== this && b.target === m) ? 4 : 0);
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
      if (!this.step(Math.sin(yaw) * SPEED, Math.cos(yaw) * SPEED, dt)) this.step(Math.cos(yaw) * SPEED, -Math.sin(yaw) * SPEED, dt);
      this.repath = 0;
      return true;
    }
    return false;
  }

  // Rút khỏi mục tiêu một nhịp; hết đường lùi thì quay lại đánh.
  retreat(dt) {
    const g = this.game, t = this.target;
    if (g.time >= this.fleeUntil || !t?.alive || this.act) return false;
    const yaw = yawTo(t, this);
    turn(this, yaw, 14, dt);
    this.anim.speed = SPEED / 5;
    if (this.step(Math.sin(yaw) * SPEED, Math.cos(yaw) * SPEED, dt)) return true;
    this.fleeUntil = 0;
    return false;
  }

  // Không có gì để đánh thì đi sát người chơi, không đứng lại phía sau.
  follow(dt) {
    const { anchor } = this, d = dist(this, anchor);
    if (anchor === this || d < 4.5 + this.slot * 0.6 || !this.travel(anchor.x, anchor.z, d > 9 ? CATCH_UP : SPEED, dt)) this.idle();
  }

  update(dt) {
    const g = this.game, now = g.time;
    if (!this.alive) {
      this.anim.t = Math.min(1, this.anim.t + dt / 1.2);
      if (now > this.respawnAt) {
        this.rig.reset();
        this.alive = true;
        this.hp = this.maxHp;
        this.warp();
      }
    } else {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.01 * dt);
      if (this.hp < this.maxHp * 0.4 && now > this.potionAt) {
        this.potionAt = now + 14;
        this.fleeUntil = now + 1.6;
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
    if (g.player.alive && dist(this, g.player) > LOST) this.warp();
    this.think -= dt; // đếm cả lúc đang ra đòn, nếu không bot đánh liên tay sẽ không bao giờ nghĩ lại
    if (this.stepAct(dt) || this.retreat(dt)) return;
    if (this.think <= 0 || !this.target?.alive) {
      this.think = 0.6;
      // Boss reset vẫn còn sống nhưng không đánh được nữa: phải bỏ mục tiêu, không đứng chém gió.
      if (!this.target?.alive || Boolean(this.target.boss) !== Boolean(activeBoss(g)) || dist(this.anchor, this.target) > HUNT + 4) this.target = this.chooseTarget();
    }
    const t = this.target;
    if (!t) return this.follow(dt);
    const reach = this.def.range + t.r + this.r;
    if (dist(this, t) > reach || (this.def.range > 3 && !lineClear(g.dungeon, this.x, this.z, t.x, t.z, 0.2))) {
      if (!this.travel(t.x, t.z, SPEED, dt)) this.idle();
      return;
    }
    if (this.def.range > 3 && dist(this, t) < 3.4 + t.r && g.time > this.kiteAt) {
      this.kiteAt = g.time + 2.4;
      this.fleeUntil = g.time + 0.6;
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

// Ba đồng đội đầu tiên không trùng lớp với người chơi.
export const createBots = (game, makeRig = createRig) => ROSTER.filter((d) => d.type !== CLASSES[hero.id].rig).slice(0, 3).map((def, i) => new Bot(game, def, i, makeRig));
