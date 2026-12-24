import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { WeaponTrail } from '../fx/trail.js';
import { computeStats } from '../combat/stats.js';
import { SKILLS } from '../combat/skills.js';
import { Inventory } from '../loot/items.js';
import { nearestFree, moveCircle } from '../world/pathfinding.js';
import { toWorld } from '../world/dungeon.js';

const BASE = { damage: 22, armor: 20, crit: 0.12, critDamage: 1.8, maxHp: 240 };
const SPEED = 7.4, REACH = 2.5, DASH_TIME = 0.2, DASH_SPEED = 26;
const KEYS = { click: ['KeyQ', 'KeyW', 'KeyE', 'KeyR'], wasd: [] };
const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];

export class Player extends Actor {
  constructor(game) {
    super(game, createRig('necromancer'), 0.5);
    game.scene.add(this.rig.group);
    this.trail = new WeaponTrail(game.scene, 0x4dffc0);
    this.inventory = new Inventory();
    this.skills = SKILLS.map((s) => ({ ...s, cd: 0 }));
    this.dash = { cooldown: 2.2, cd: 0, time: 0, x: 0, z: 0 };
    this.gold = 0;
    this.energy = this.maxEnergy = 100;
    this.target = null; // quái đang đuổi đánh
    this.loot = null; // món đồ đang đi tới nhặt
    this.dest = null;
    this.deniedAt = -9;
    this.stepAt = 0;
    this.aim = { x: 0, z: 0 };
    this.refreshStats();
    this.hp = this.maxHp;
    this.place(toWorld(game.dungeon.start.cx), toWorld(game.dungeon.start.cz));
  }

  get invulnerable() {
    return this.dash.time > 0;
  }

  refreshStats() {
    this.stats = computeStats(BASE, this.inventory.equipment);
    this.maxHp = this.stats.maxHp;
    this.hp = Math.min(this.hp, this.maxHp);
  }

  deny(text) {
    if (this.game.time - this.deniedAt < 0.6) return;
    this.deniedAt = this.game.time;
    this.game.ui.toast(text, '#c9a86a');
  }

  tryCast(i, justPressed) {
    const s = this.skills[i];
    if (s.cd > 0 || this.energy < s.cost) {
      if (justPressed) this.deny(s.cd > 0 ? 'Kỹ năng đang hồi' : 'Không đủ năng lượng');
      return;
    }
    this.yaw = yawTo(this, this.aim);
    const reason = s.cast(this.game, this, this.aim);
    if (reason) {
      if (justPressed) this.deny(reason);
      return;
    }
    this.act.skill = true;
    this.energy -= s.cost;
    s.cd = s.cooldown;
    this.dest = this.target = this.loot = null;
  }

  tryDash(dx, dz) {
    if (this.dash.cd > 0) return;
    const l = Math.hypot(dx, dz) || 1;
    Object.assign(this.dash, { cd: this.dash.cooldown, time: DASH_TIME, x: dx / l, z: dz / l });
    this.yaw = Math.atan2(dx, dz);
    this.act = this.dest = this.target = this.loot = null;
    this.game.audio.play('dash', this);
    this.game.effects.shockwave(this.x, this.z, { radius: 2, color: 0x2a8a78, duration: 0.3 });
  }

  attack() {
    const g = this.game;
    this.perform('attack', 0.17, 0.21, () => {
      const hit = g.combat.sweep(this, { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius: 3.1, arc: 2 }, 1, { knock: 0.25 });
      if (hit) this.energy = Math.min(this.maxEnergy, this.energy + 7);
    });
    g.effects.slash(this.x, this.z, this.yaw, { radius: 3, arc: 2.2, color: 0x6affd0, duration: 0.24 });
    g.audio.play('slash', this);
  }

  readInput() {
    const g = this.game, { input } = g, wasd = g.controlMode === 'wasd';
    Object.assign(this.aim, g.hovered ? { x: g.hovered.x, z: g.hovered.z } : input.ground);

    let mx = 0, mz = 0;
    if (wasd) {
      const up = input.held.has('KeyW') - input.held.has('KeyS'), right = input.held.has('KeyD') - input.held.has('KeyA');
      // Trục màn hình của camera isometric: lên = (-1,-1), phải = (1,-1).
      mx = right - up;
      mz = -right - up;
    }
    if (input.pressed.has('Space')) {
      if (mx || mz) this.tryDash(mx, mz);
      else this.tryDash(this.aim.x - this.x, this.aim.z - this.z);
    }
    for (let i = 0; i < 4; i++) {
      const codes = [DIGITS[i], KEYS[g.controlMode][i]];
      if (codes.some((c) => input.held.has(c) || input.pressed.has(c)) && !this.act?.skill) {
        this.tryCast(i, codes.some((c) => input.pressed.has(c)));
      }
    }
    if (input.pressed.has('KeyF')) {
      const near = g.drops.nearestItem(this.x, this.z, 12);
      if (near) this.goLoot(near);
    }

    const standing = wasd || input.held.has('ShiftLeft') || input.held.has('ShiftRight');
    if (input.mouse.clicked) {
      const drop = g.ui.dropAt(input.mouse.x, input.mouse.y);
      if (drop) {
        if (drop.item) this.goLoot(drop);
        else this.setDest(drop); // vàng tự hút khi tới gần
        input.mouse.down = false; // giữ chuột sau khi bấm nhãn đồ không được kéo nhân vật đi chỗ khác
        return;
      }
      this.target = standing ? null : g.hovered;
      this.loot = this.dest = null;
    }
    if (input.mouse.down) {
      if (standing) {
        if (!this.act && !this.dash.time) {
          this.yaw = yawTo(this, this.aim);
          this.dest = this.target = this.loot = null;
          this.attack();
        }
      } else if (this.target?.alive) {
        // giữ nguyên mục tiêu
      } else if (g.hovered) this.target = g.hovered;
      else if (!this.loot && (input.mouse.clicked || dist(this, input.ground) > 1)) this.setDest(input.ground);
    }
    if (mx || mz) {
      this.dest = this.target = this.loot = null;
      this.wish = { x: mx, z: mz };
    } else this.wish = null;
  }

  setDest(p) {
    this.target = this.loot = null;
    this.dest = nearestFree(this.game.dungeon, p.x, p.z);
  }

  goLoot(drop) {
    this.loot = drop;
    this.target = this.dest = null;
  }

  update(dt) {
    const g = this.game;
    this.dash.cd = Math.max(0, this.dash.cd - dt);
    for (const s of this.skills) s.cd = Math.max(0, s.cd - dt);
    if (this.alive) {
      this.energy = Math.min(this.maxEnergy, this.energy + 7 * dt);
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.008 * dt);
      this.readInput();
      this.move(dt);
    } else this.anim.t = Math.min(1, this.anim.t + dt / 1.2);
    this.syncRig();
    this.rig.update(dt, this.anim);
    const swinging = this.act && (this.act.state === 'attack' || this.act.state === 'spin');
    this.trail.update(dt, this.rig.weaponBase, this.rig.weaponTip, Boolean(swinging));
    g.audio.setListener(this.x, this.z);
  }

  move(dt) {
    const g = this.game;
    if (this.dash.time > 0) {
      this.dash.time = Math.max(0, this.dash.time - dt);
      this.anim.state = 'walk';
      this.anim.speed = 2;
      moveCircle(g.dungeon, this, this.dash.x * DASH_SPEED * dt, this.dash.z * DASH_SPEED * dt);
      g.particles.emit({ x: this.x, y: 0.9, z: this.z, count: 5, color: 0x3dffc0, color2: 0x05302a, radius: 0.5, spread: 1, speed: 1, size: 0.3, life: 0.45 });
      return;
    }
    if (this.stepAct(dt)) return;
    if (this.wish) {
      const l = Math.hypot(this.wish.x, this.wish.z), { x, z } = this.wish;
      turn(this, Math.atan2(x, z), 16, dt);
      this.anim.speed = SPEED / 5;
      this.step((x / l) * SPEED, (z / l) * SPEED, dt);
      this.footstep();
      return;
    }
    if (this.target && !this.target.alive) this.target = null;
    if (this.loot && !this.loot.item) this.loot = null;
    const goal = this.target ?? this.loot ?? this.dest;
    if (!goal) return this.idle();
    if (goal === this.target && dist(this, goal) < REACH + goal.r) {
      this.yaw = yawTo(this, goal);
      this.attack();
      // Nhả chuột thì chỉ đánh một nhát, giữ chuột thì đánh tiếp.
      if (!g.input.mouse.down) this.target = null;
      return;
    }
    if (goal === this.loot && dist(this, goal) < 1.8) {
      g.drops.pickUp(goal);
      this.loot = null;
      return this.idle();
    }
    if (this.travel(goal.x, goal.z, SPEED, dt)) this.footstep();
    else {
      if (goal === this.dest) this.dest = null;
      this.idle();
    }
  }

  footstep() {
    if (this.game.time < this.stepAt) return;
    this.stepAt = this.game.time + 0.31;
    this.game.audio.play('step', this);
  }

  die() {
    const g = this.game;
    this.alive = false;
    this.act = this.dest = this.target = this.loot = null;
    this.dash.time = 0;
    Object.assign(this.anim, { state: 'dead', t: 0 });
    g.audio.play('death', this);
    g.ui.chat.event('playerDeath');
    g.ui.showDeath(() => this.revive());
  }

  revive() {
    const { start } = this.game.dungeon;
    this.rig.reset();
    this.alive = true;
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    this.idle();
    this.game.input.reset();
    this.place(toWorld(start.cx), toWorld(start.cz));
  }
}
