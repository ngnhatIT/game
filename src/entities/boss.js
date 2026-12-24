import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { moveCircle, nearestFree } from '../world/pathfinding.js';
import { CELL } from '../core/config.js';
import { toWorld } from '../world/dungeon.js';

const SPEED = 3.6;

export class Boss extends Actor {
  constructor(game) {
    super(game, createRig('boss'), 0.95);
    game.scene.add(this.rig.group);
    this.name = 'Malgrath, Chúa Tể Hài Cốt';
    this.heavy = true;
    this.boss = true;
    this.armor = 40;
    this.load(game.zones.dungeon.map, 1);
  }

  load(map, depth) {
    this.room = map.boss;
    this.alive = true;
    this.maxHp = Math.round(6500 * (1 + (depth - 1) * 0.35));
    this.reset();
  }

  reset() {
    const g = this.game;
    g.combat.cancelOwner(this);
    this.rig.reset();
    this.hp = this.maxHp;
    this.phase = 1;
    this.engaged = false;
    this.invulnerable = false;
    this.byPlayer = false;
    this.act = this.rush = this.target = null;
    this.next = 0;
    this.last = '';
    this.slowUntil = 0;
    this.yaw = Math.PI / 4;
    this.place(toWorld(this.room.cx), toWorld(this.room.cz));
  }

  contains(e) {
    const r = this.room;
    return e.x > (r.x + 1) * CELL && e.x < (r.x + r.w - 1) * CELL && e.z > (r.z + 1) * CELL && e.z < (r.z + r.h - 1) * CELL;
  }

  engage() {
    const g = this.game;
    this.engaged = true;
    this.next = g.time + 1.6;
    this.perform('cast', 0.7, 0.8, () => {
      g.audio.play('roar', this);
      g.camera.shake(0.8);
      g.effects.shockwave(this.x, this.z, { radius: 9, color: 0xff3a10, duration: 0.8 });
    });
    g.ui.banner('MALGRATH', 'Chúa Tể Hài Cốt đã thức giấc');
    g.ui.chat.event('bossAggro');
    g.audio.setMusic('boss');
  }

  disengage() {
    this.reset();
    this.game.monsters.clearSummons();
    this.game.projectiles.clear();
    this.game.audio.setMusic('explore');
  }

  onHit() {
    if (this.phase === 1 && this.hp <= this.maxHp / 2) this.enterPhase2();
  }

  enterPhase2() {
    const g = this.game;
    g.combat.cancelOwner(this);
    this.phase = 2;
    this.rush = null;
    this.invulnerable = true;
    this.rig.setTint(0xff4a20);
    this.rig.setGlow(3);
    g.ui.banner('GIAI ĐOẠN II', 'Lõi hồn của Malgrath bùng cháy');
    g.ui.chat.event('bossPhase');
    this.perform('spin', 1.3, 0.9, () => {
      g.audio.play('roar', this);
      g.camera.shake(1);
      g.lighting.flash(this.x, 3, this.z, 0xff4010, 200, 1);
      g.effects.shockwave(this.x, this.z, { radius: 14, color: 0xff4010, duration: 1 });
      g.particles.emit({ x: this.x, y: 2, z: this.z, count: 160, color: 0xff7a20, color2: 0x500800, radius: 1.5, spread: 1, speed: 12, drag: 2, size: 0.35, life: 1.4 });
      this.summonPack(5);
    });
    g.combat.after(2.2, () => { this.invulnerable = false; }, this);
    this.next = g.time + 2.6;
  }

  die() {
    const g = this.game;
    this.alive = false;
    this.engaged = false;
    this.deadFor = 0;
    this.hp = 0;
    this.act = null;
    g.combat.cancelOwner(this);
    g.monsters.clearSummons();
    g.projectiles.clear();
    Object.assign(this.anim, { state: 'dead', t: 0 });
    g.combat.hitStop(0.35, true);
    g.camera.shake(1);
    g.audio.play('roar', this);
    g.audio.play('explosion', this);
    g.audio.setMusic('victory');
    g.effects.shockwave(this.x, this.z, { radius: 16, color: 0xffb060, duration: 1.4 });
    g.particles.emit({ x: this.x, y: 2, z: this.z, count: 260, color: 0xffb060, color2: 0x501000, radius: 2, spread: 1, speed: 13, up: 5, gravity: 6, drag: 1, size: 0.35, life: 2.2 });
    g.drops.fromBoss(this);
    g.ui.chat.event('bossDead');
    // Chờ người chơi còn sống mới báo thắng, để không đè lên màn hồi sinh.
    const celebrate = () => (g.player.alive ? g.ui.showVictory(g.actions.restart) : g.combat.after(2, celebrate));
    g.combat.after(6, celebrate);
  }

  update(dt) {
    const g = this.game;
    if (!this.alive) {
      this.deadFor += dt;
      this.anim.t = Math.min(1, this.deadFor / 2.2);
    } else if (!this.engaged) {
      this.idle();
      if (g.player.alive && this.contains(g.player)) this.engage();
    } else if (!g.player.alive || Math.hypot(g.player.x - toWorld(this.room.cx), g.player.z - toWorld(this.room.cz)) > 32) {
      this.disengage();
    } else this.fight(dt);
    const near = dist(this, g.player) < 42;
    this.rig.group.visible = near;
    this.syncRig();
    if (near) this.rig.update(dt, this.anim);
  }

  fight(dt) {
    const g = this.game;
    if (this.rush) {
      const c = this.rush;
      moveCircle(g.dungeon, this, Math.sin(this.yaw) * c.speed * dt, Math.cos(this.yaw) * c.speed * dt);
      g.particles.emit({ x: this.x, y: 0.3, z: this.z, count: 6, color: 0x8a7a6a, color2: 0x1a1512, blend: 'normal', radius: 0.8, spread: 1, speed: 3, up: 2, gravity: 4, size: 0.6, life: 0.7 });
      if ((c.time -= dt) <= 0) this.rush = null;
    }
    if (this.stepAct(dt)) return;
    if (!this.target?.alive || !this.contains(this.target)) this.target = this.pickTarget();
    const t = this.target, d = dist(this, t);
    if (g.time >= this.next) return this.chooseAttack(t, d);
    if (d > 3.6) this.travel(t.x, t.z, SPEED * (this.phase === 2 ? 1.35 : 1), dt);
    else {
      turn(this, yawTo(this, t), 5, dt);
      this.idle();
    }
  }

  pickTarget() {
    const allies = this.game.bots.filter((b) => b.alive && this.contains(b));
    return allies.length && this.game.rng.chance(0.3) ? this.game.rng.pick(allies) : this.game.player;
  }

  chooseAttack(t, d) {
    const g = this.game, p2 = this.phase === 2;
    const options = [];
    if (d < 7) options.push('slam', 'sweep');
    if (d > 5) options.push('charge');
    options.push('volley');
    if (p2) options.push('rain', 'rain', 'ring');
    const fresh = options.filter((o) => o !== this.last);
    this.last = g.rng.pick(fresh.length ? fresh : options);
    this.yaw = yawTo(this, t);
    this[this.last](t, p2 ? 0.8 : 1);
    this.next = g.time + this.act.windup + this.act.recover + (p2 ? 0.35 : 0.9);
    this.target = null; // chọn lại mục tiêu cho đòn sau
  }

  slam(t, k) {
    const g = this.game, delay = 1.05 * k;
    const at = nearestFree(g.dungeon, this.x + Math.sin(this.yaw) * 3, this.z + Math.cos(this.yaw) * 3);
    const quake = (radius, wait) => g.combat.strike({ type: 'circle', x: at.x, z: at.z, radius }, wait, 48, this, () => {
      g.effects.shockwave(at.x, at.z, { radius: radius * 1.2, color: 0xff6a2a, duration: 0.5 });
      g.effects.boneSpikes(at.x, at.z, { radius, duration: 0.9 });
      g.audio.play('slam', at);
      g.camera.shake(0.7);
    });
    quake(4.6, delay);
    this.perform('attack', delay, 0.7 * k, null);
  }

  sweep(t, k) {
    const g = this.game, delay = 0.9 * k;
    const shape = { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius: 7.5, arc: 2.3 };
    g.combat.strike(shape, delay, 38, this, () => {
      g.effects.slash(shape.x, shape.z, shape.yaw, { radius: 7.5, arc: 2.3, color: 0xff5a20, duration: 0.4 });
      g.audio.play('slash', shape);
      g.camera.shake(0.45);
    });
    this.perform('attack', delay, 0.6 * k, null);
  }

  charge(t, k) {
    const g = this.game, length = 14, delay = 1.1 * k;
    g.combat.strike({ type: 'line', x: this.x, z: this.z, yaw: this.yaw, length, width: 3.4 }, delay, 42, this, () => {
      this.rush = { speed: length / 0.32, time: 0.32 };
      g.audio.play('slam', this);
      g.camera.shake(0.6);
    });
    this.perform('cast', delay, 0.75 * k, null);
  }

  volley(t, k) {
    const g = this.game, waves = this.phase === 2 ? 3 : 1, n = 16;
    this.perform('cast', 0.7 * k, 0.5 + waves * 0.3, () => {
      for (let w = 0; w < waves; w++) {
        g.combat.after(w * 0.35, () => {
          for (let i = 0; i < n; i++) {
            g.projectiles.fire({ x: this.x, z: this.z, y: 1.2, yaw: this.yaw + ((i + w / 2) / n) * Math.PI * 2, speed: 8.5, color: 0xff8a3a, size: 0.42, damage: 18, life: 3.5 });
          }
          g.audio.play('shoot', this);
        }, this);
      }
    });
  }

  rain() {
    const g = this.game;
    this.perform('cast', 0.6, 0.9, null);
    g.audio.play('cast', this);
    for (let i = 0; i < 9; i++) {
      g.combat.after(i * 0.16, () => {
        // Ba quả nhắm người chơi, còn lại rải quanh để ép di chuyển.
        const p = g.player, spread = i % 3 ? 7 : 0.5;
        const at = nearestFree(g.dungeon, p.x + g.rng.range(-spread, spread), p.z + g.rng.range(-spread, spread));
        g.effects.meteor(at.x, at.z, { delay: 1.05, radius: 2.5, color: 0xff4a10 });
        g.combat.strike({ type: 'circle', x: at.x, z: at.z, radius: 2.5 }, 1.05, 34, this, () => {
          g.audio.play('explosion', { x: at.x, z: at.z, volume: 0.5 });
          g.camera.shake(0.25);
        });
      }, this);
    }
  }

  ring() {
    const g = this.game, { x, z } = this;
    // Vành ngoài nổ trước, sau đó đến tâm: phải áp sát rồi chạy ra.
    g.combat.strike({ type: 'ring', x, z, inner: 4, outer: 12 }, 1.2, 45, this, () => {
      g.effects.shockwave(x, z, { radius: 12, color: 0xff3010, duration: 0.6 });
      g.audio.play('slam', { x, z });
      g.camera.shake(0.6);
      g.combat.strike({ type: 'circle', x, z, radius: 4 }, 0.9, 45, this, () => {
        g.effects.boneSpikes(x, z, { radius: 4, duration: 0.8 });
        g.audio.play('explosion', { x, z });
        g.camera.shake(0.6);
      });
    });
    this.perform('spin', 1.2, 1.1, null);
  }

  summonPack(n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.game.monsters.summon(this.x + Math.sin(a) * 6, this.z + Math.cos(a) * 6, 1.6);
    }
  }
}
