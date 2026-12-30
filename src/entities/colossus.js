import { inShape } from '../combat/shapes.js';
import { BossCore, OPEN as BARE } from './boss.js';
import { dist, turn, yawTo } from './actor.js';
import { canStand } from '../world/pathfinding.js';

export const SHELL = { cold: 0.14, hot: 0.35, cool: 6, mend: 0.2 }; // phần sát thương lọt qua giáp: vừa đúc xong còn mềm, nguội dần thì cứng
export const PILLAR = { max: 5, life: 26, r: 1.15 };
const RAM = { run: 4, track: 1.35, lock: 0.75, speed: 27, width: 3.4, far: 20, pain: 0.26 }; // `run`: cột gần hơn chừng này thì nó chưa đủ đà để vỡ giáp; `pain`: phần máu tối đa mất khi bị húc trúng
const OPEN = { seconds: 6.5, vulnerable: BARE };
const PHASES = [
  null, null,
  { title: 'GIAI ĐOẠN II', sub: 'Mặt đất nứt ra dưới chân nó', text: 'Khổng Lồ Tro: ĐẤT... LÀ XƯƠNG CỦA TA.', tint: null },
  { title: 'GIAI ĐOẠN III', sub: 'Giáp tan chảy. Không còn gì che lõi nữa!', text: 'Khổng Lồ Tro: CHÁY... CÙNG... TA!', tint: 0xff3a10 },
];

export const COLOSSUS = {
  type: 'colossus', name: 'Khổng Lồ Tro', radius: 1.3, tier: 2.2, rank: 2.2, hp: 6400, debut: { hp: 3.4, power: 1.5 }, leash: 26, color: 0xff6a1a, dying: 4.6,
  phases: [0.6, 0.25], rules: { 3: 'Giáp đã tan. Né cú lao rồi dồn đòn!' }, title: 'KHỔNG LỒ TRO', sub: 'Đứng sau cột than, dụ nó tự lao vỡ giáp', hint: 'Giáp đã vỡ, lõi hở! Dồn sát thương ngay!',
  aggro: 'Khổng Lồ Tro: AI... ĐÁNH THỨC... LÒ NUNG?', fall: 'Khổng Lồ Tro nguội hẳn. Gió cuốn phần còn lại đi.',
};

// Bài học: dụ đòn. Giáp chỉ vỡ khi nó lao vào cột than do chính nó ném ra.
export class Colossus extends BossCore {
  constructor(game, rig, fx) {
    super(game, rig, COLOSSUS);
    this.fx = fx;
    this.pillars = [];
    this.shell = true;
  }

  get pace() { return this.phase === 3 ? 3.4 : 2.2; }

  tidy() {
    this.pillars.length = 0;
    this.sight = null;
    this.fx.clear();
  }

  reset() {
    this.reforge(-99);
    super.reset();
  }

  engage() {
    super.engage();
    this.beats = 1; // cú lao đầu tới sớm để ai cũng kịp thấy bài học
    // Có sẵn ba cột để bài học hiện ra ngay từ cú lao đầu.
    const turnBy = this.game.rng.range(0, 6.28);
    for (let i = 0; i < 3; i++) this.raise(this.homeX + Math.sin(turnBy + i * 2.094) * 7, this.homeZ + Math.cos(turnBy + i * 2.094) * 7);
  }

  get warded() { return this.engaged && this.shell; }

  reforge(at = this.game.time) {
    this.shell = true;
    this.forgedAt = at;
    this.rig.setShell?.(true);
  }

  // Còn nóng bao nhiêu: 1 vừa đúc, 0 đã nguội hẳn.
  get heat() { return Math.max(0, 1 - (this.game.time - this.forgedAt) / SHELL.cool); }

  recover() {
    const open = this.tiredUntil > 0;
    super.recover();
    if (open && this.alive && !this.shell && this.phase < 3) {
      this.reforge();
      const g = this.game;
      g.audio.play('golem', this);
      g.effects.shockwave(this.x, this.z, { radius: 5, color: this.def.color, duration: 0.5 });
      g.particles.emit({ x: this.x, y: 2.5, z: this.z, count: 70, color: 0xff9a40, color2: 0x3a0c00, radius: 2.6, spread: 1, speed: 1.5, gravity: -2, drag: 1, size: 0.3, life: 0.9 });
    }
  }

  temper() {
    if (this.game.time < this.tiredUntil) return;
    const { heat } = this;
    this.vulnerable = this.shell ? SHELL.cold + (SHELL.hot - SHELL.cold) * heat : 1;
    this.rig.setGlow(this.shell ? 0.55 + heat * 1.6 : 2.4);
  }

  onHit() {
    this.bleed();
    if (this.hp <= this.maxHp * this.phases[this.phase - 1]) return this.enter(this.phase + 1);
    if (this.shell && !this.told && this.game.time - this.next > -99) {
      this.told = true;
      this.game.ui.toast('Giáp than quá cứng. Dụ nó lao vào cột than!', '#ffb060');
    }
  }

  enter(phase) {
    const g = this.game, { title, sub, text, tint } = PHASES[phase];
    g.combat.cancelOwner(this);
    this.fx.drop(this.sight);
    this.sight = this.rush = null;
    this.phase = phase;
    this.beats = 0;
    this.invulnerable = true;
    this.rig.setTint(tint);
    this.recover();
    if (phase === 3) this.crackShell();
    g.ui.banner(title, sub);
    g.ui.chat.event('bossPhase', { text });
    this.perform('spin', 1.2, 0.9, () => {
      g.audio.play('roar', this);
      g.camera.shake(1);
      g.lighting.flash(this.x, 3, this.z, this.def.color, 200, 1);
      g.effects.shockwave(this.x, this.z, { radius: 13, color: this.def.color, duration: 1 });
    }, 'roar');
    g.combat.after(2, () => { this.invulnerable = false; }, this);
    this.next = g.time + 2.3;
  }

  crackShell() {
    const g = this.game;
    this.shell = false;
    this.rig.setShell?.(false);
    g.debris?.burst(this.x, 2.4, this.z, { kind: 'stone', count: 46, speed: 9, up: 7, color: 0x4a4648 });
    g.particles.emit({ x: this.x, y: 2.5, z: this.z, count: 140, color: 0xffa040, color2: 0x4a0c00, radius: 1.4, spread: 1, speed: 11, up: 3, gravity: 8, drag: 1.4, size: 0.32, life: 1.1 });
    g.lighting.flash(this.x, 3, this.z, 0xff8a30, 200, 0.7);
    g.audio.play('shatter', this);
  }

  fight(dt) {
    this.temper();
    this.crowd();
    this.track(dt);
    super.fight(dt);
  }

  // Cột than: thân đặc, đẩy người và chính nó ra ngoài, nhưng không sửa bản đồ nên không ai bị nhốt.
  crowd() {
    const g = this.game;
    for (let i = this.pillars.length - 1; i >= 0; i--) if (this.pillars[i].until < g.time) this.topple(i, false);
    for (const p of this.pillars) {
      for (const h of g.heroes) if (h.alive) this.nudge(h, p, PILLAR.r + h.r * 0.6);
      if (!this.rush) this.nudge(this, p, PILLAR.r + this.r);
    }
  }

  raise(x, z) {
    const g = this.game;
    if (!canStand(g.dungeon, x, z, 1) || this.pillars.some((p) => dist(p, { x, z }) < 3)) return;
    if (this.pillars.length >= PILLAR.max) this.topple(0, false);
    this.pillars.push({ x, z, until: g.time + PILLAR.life, view: this.fx.pillar(x, z) });
    g.audio.play('slam', { x, z, volume: 0.5 });
  }

  topple(i, loud = true) {
    const g = this.game, [p] = this.pillars.splice(i, 1);
    this.fx.drop(p.view);
    g.debris?.burst(p.x, 1.2, p.z, { kind: 'stone', count: loud ? 26 : 10, speed: loud ? 8 : 3, up: loud ? 6 : 2, color: 0x3a3638 });
    if (loud) g.particles.emit({ x: p.x, y: 1.2, z: p.z, count: 70, color: 0xff9a40, color2: 0x2a0800, radius: 0.8, spread: 1, speed: 9, up: 3, gravity: 9, size: 0.28, life: 0.9 });
  }

  chooseAttack(t, d) {
    const g = this.game, k = 1 - 0.1 * (this.phase - 1);
    this.target = null;
    this.yaw = yawTo(this, t);
    // Hết cột thì ném thêm trước, để lúc nào cú lao cũng có thứ mà đâm vào.
    if (this.beats >= 2 && this.pillars.length) {
      this.beats = 0;
      this.last = 'ram';
      this.ram(k);
    } else {
      this.beats++;
      const options = this.pillars.length ? ['toss'] : ['toss', 'toss'];
      if (this.pillars.length) {
        if (d < 8) options.push('quake', 'quake');
        if (this.phase >= 2) options.push('fissure');
      }
      const fresh = options.filter((o) => o !== this.last);
      this.last = g.rng.pick(fresh.length ? fresh : options);
      this[this.last](t, k);
      if (this.phase === 3) this.embers();
    }
    this.next = g.time + this.act.windup + this.act.recover + (this.phase === 3 ? 0.5 : 0.9) * this.pause;
  }

  // Ném đá than: nổ xong thì dựng thành cột.
  toss(t, k) {
    const g = this.game, n = this.phase === 1 ? 2 : 3, base = g.rng.range(0, 6.28), p = g.player;
    this.perform('cast', 0.8 * k, 0.8, () => {
      g.audio.play('launch', this);
      for (let i = 0; i < n; i++) {
        const a = base + i * 2.2, r = i ? g.rng.range(4, 6) : 0, x = (i ? p : t).x + Math.sin(a) * r, z = (i ? p : t).z + Math.cos(a) * r;
        if (!canStand(g.dungeon, x, z, 0.6)) continue;
        this.fx.lob('rock', { x: this.x, y: 4.4, z: this.z }, { x, z }, 1.15);
        g.combat.strike({ type: 'circle', x, z, radius: 2.5 }, 1.15, 34 * this.power, this, () => {
          g.effects.shockwave(x, z, { radius: 3.2, color: this.def.color, duration: 0.45 });
          g.particles.emit({ x, y: 0.4, z, count: 40, color: 0xff8a30, color2: 0x2a0800, radius: 0.8, spread: 0.9, speed: 7, up: 3, gravity: 11, size: 0.26, life: 0.8 });
          g.audio.play('explosion', { x, z, volume: 0.5 });
          g.camera.shake(0.3);
          if (i) this.raise(x, z); // hòn nhắm vào người thì vỡ vụn: cột không mọc ngay chỗ đang đứng
        }, i > 0);
      }
    }, 'toss');
  }

  // Hai nắm đấm nện xuống, rồi sóng đất lan ra ngoài: lùi một bước, xong tiến vào chỗ vừa nổ.
  quake(t, k) {
    const g = this.game, delay = 1.15 * k, x = this.x + Math.sin(this.yaw) * 2.6, z = this.z + Math.cos(this.yaw) * 2.6;
    g.combat.strike({ type: 'circle', x, z, radius: 4.8 }, delay, 50 * this.power, this, () => {
      g.effects.shockwave(x, z, { radius: 5.6, color: this.def.color, duration: 0.5 });
      g.decals?.add(x, z, { kind: 'crack', radius: 4.4, color: this.def.color, life: 7 });
      g.audio.play('slam', { x, z });
      g.camera.shake(0.8);
      g.combat.strike({ type: 'ring', x, z, inner: 5, outer: 9.5 }, 0.8, 34 * this.power, this, () => {
        g.effects.shockwave(x, z, { radius: 10.5, color: this.def.color, duration: 0.6 });
        g.audio.play('slam', { x, z, volume: 0.6 });
        g.camera.shake(0.45);
      });
    });
    this.perform('attack', delay, 1.15 * k, null, 'quake');
  }

  // Dậm chân, ba khe nứt chạy ra: đứng giữa hai khe là an toàn.
  fissure(t, k) {
    const g = this.game, delay = 0.95 * k, base = this.yaw, { x, z } = this, n = this.phase === 3 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const yaw = base + (i - (n - 1) / 2) * 0.55;
      g.combat.strike({ type: 'line', x, z, yaw, length: 17, width: 2.2 }, delay, 36 * this.power, this, () => {
        for (let s = 2; s < 17; s += 3) g.particles.emit({ x: x + Math.sin(yaw) * s, y: 0.2, z: z + Math.cos(yaw) * s, count: 12, color: 0xff8a2a, color2: 0x5a0c00, radius: 0.8, spread: 0.3, dir: [0, 1, 0], speed: 7, gravity: 6, drag: 1.5, size: 0.32, life: 0.6 });
        if (i) return;
        g.audio.play('explosion', this);
        g.camera.shake(0.5);
      }, i > 0);
    }
    this.perform('spin', delay, 0.9, null, 'fissure');
  }

  // Pha cuối rò rỉ: mỗi đòn kèm một vòng tàn lửa.
  embers() {
    const g = this.game, base = g.rng.range(0, 1);
    g.combat.after(0.5, () => {
      for (let i = 0; i < 10; i++) g.projectiles.fire({ x: this.x, z: this.z, y: 1.2, yaw: base + (i / 10) * Math.PI * 2, speed: 6.5, color: 0xff7a20, size: 0.42, damage: 16 * this.power, owner: this, life: 3 });
      g.audio.play('shoot', this);
    }, this);
  }

  // Cú lao: vạch ngắm bám theo người chơi, khóa hướng, rồi lao. Vạch xanh nghĩa là đang trỏ vào cột.
  ram(k) {
    const g = this.game, track = RAM.track * k;
    this.sight = this.fx.aim();
    this.sightUntil = g.time + track;
    this.lockFor = RAM.lock * k;
    g.audio.play('charge', this);
    this.perform('cast', track + this.lockFor, 1.1, null, 'ram');
  }

  // Cú lao đi tới đâu theo hướng `yaw`, và có đâm vào cột nào không.
  course(yaw) {
    const g = this.game, sin = Math.sin(yaw), cos = Math.cos(yaw);
    let length = 3, hit = null, short = false;
    while (length < RAM.far && canStand(g.dungeon, this.x + sin * length, this.z + cos * length, this.r) && (length < 6 || this.contains({ x: this.x + sin * length, z: this.z + cos * length }))) length += 0.5;
    for (const p of this.pillars) {
      const dx = p.x - this.x, dz = p.z - this.z, along = dx * sin + dz * cos, side = Math.abs(dx * cos - dz * sin);
      if (along > 0 && along < length + PILLAR.r && side < RAM.width / 2 + PILLAR.r * 0.5) { length = Math.max(1, along - PILLAR.r * 0.6); hit = p; short = along <= RAM.run; }
    }
    return { length, hit, short };
  }

  track(dt) {
    if (!this.sight) return;
    const g = this.game;
    turn(this, yawTo(this, g.player), 7, dt);
    const { length, hit, short } = this.course(this.yaw);
    this.fx.point(this.sight, this.x, this.z, this.yaw, length, Boolean(hit));
    if (g.time < this.sightUntil) return;
    this.fx.drop(this.sight);
    this.sight = null;
    // Vùng đỏ dừng ngay trước cột: núp sau cột là an toàn.
    const lane = { type: 'line', x: this.x, z: this.z, yaw: this.yaw, length, width: RAM.width };
    g.combat.strike(lane, this.lockFor, 0, this, () => {
      for (const h of g.heroes) if (h.alive && inShape(lane, h.x, h.z, h.r * 0.6)) this.smite(h, RAM.pain);
      const caught = g.player.alive && inShape(lane, g.player.x, g.player.z, g.player.r * 0.6);
      g.audio.play('slam', this);
      g.camera.shake(0.6);
      this.rush = { speed: RAM.speed, time: length / RAM.speed, end: () => this.crash(hit, caught, short) };
    });
  }

  // `caught`: húc trúng người trước thì hết đà, cột chỉ đổ chứ giáp không vỡ. Phải nấp sau cột chứ không đứng chắn trước nó.
  crash(pillar, caught = false, short = false) {
    const g = this.game, i = this.pillars.indexOf(pillar);
    g.camera.shake(i < 0 ? 0.4 : 1);
    g.audio.play('slam', this);
    if (caught && this.shell) {
      this.mend(SHELL.mend);
      g.ui.toast('Nó húc trúng ngươi nên hết đà, giáp lại dày lên. Nấp SAU cột!', '#ff8a6a');
    }
    if (i < 0) return this.exhaust(1.6); // húc hụt: chỉ dừng lại lấy hơi
    this.topple(i);
    if (short && !caught && this.shell) g.ui.toast('Cột gần quá, nó chưa đủ đà. Chọn cột xa hơn!', '#ffd08a', undefined, 'short');
    if (caught || short) return this.exhaust(1.6); // khựng lại chứ giáp vẫn nguyên
    g.combat.hitStop(0.12, true);
    this.act = null;
    if (this.shell) this.crackShell();
    this.exhaust(this.phase === 3 ? 4 : OPEN.seconds, this.phase === 3 ? 1.4 : OPEN.vulnerable);
  }

  // Nứt từng tảng, lõi phình lên rồi nổ tung thành tro.
  die() {
    if (this.shell) this.crackShell();
    super.die();
    const g = this.game, { x, z } = this, { color } = this.def;
    for (let i = 0; i < 6; i++) g.combat.after(0.35 + i * 0.36, () => {
      g.debris?.burst(x + Math.sin(i * 2) * 1.2, 3 - i * 0.3, z + Math.cos(i * 2) * 1.2, { kind: 'stone', count: 12, speed: 6, up: 5, color: 0x3a3638 });
      g.lighting.flash(x, 3, z, color, 90 + i * 25, 0.35);
      g.audio.play('explosion', { x, z, volume: 0.5 });
      g.camera.shake(0.3 + i * 0.06);
    });
    g.combat.after(2.9, () => {
      g.effects.shockwave(x, z, { radius: 18, color: 0xffc070, duration: 1.4 });
      g.particles.emit({ x, y: 2, z, count: 260, color: 0xffb060, color2: 0x2a0800, radius: 1.6, spread: 1, speed: 15, up: 6, gravity: 5, drag: 1, size: 0.36, life: 2.4 });
      g.particles.emit({ x, y: 1, z, count: 120, color: 0x6a6460, color2: 0x1a1818, blend: 'normal', radius: 2.4, spread: 0.8, speed: 4, up: 2, gravity: -0.4, drag: 1, size: 0.9, life: 3.4 });
      g.decals?.add(x, z, { kind: 'scorch', radius: 6, color, life: 14 });
      g.lighting.flash(x, 4, z, 0xffa040, 260, 1.4);
      g.audio.play('explosion', { x, z });
      g.camera.shake(1);
    });
  }
}
