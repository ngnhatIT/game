import { BossCore, OPEN } from './boss.js';
import { turn, yawTo } from './actor.js';
import { canStand, nearestFree } from '../world/pathfinding.js';

const TAU = Math.PI * 2, CHAIN = 3;
const GOLD = 0xffc860, SNOW = 0xd8f0ff, DEEP = 0x1c4a78;
export const HYMN = { speed: 6, gap: 1.35, every: 1.3, thick: 0.45, damage: 62 }; // `gap`: góc của khe hở, rad
export const AISLE = { side: 2.9, step: 1.7, count: 8, first: 1.6, r: 0.62, hold: 1.55 };
export const MIRROR = { life: 8.4, crack: 0.02, frail: 0.012, blast: 4, reward: 6, gaze: 1.7, mend: 0.25, pain: 0.24 }; // `crack`: máu của tấm gương thật, tính theo máu nàng; `pain`: phần máu người chơi mất khi hết giờ mà chưa đập đúng
export const VIGIL = { warn: 2.4, first: 1.3, faster: 0.87, last: 0.6, r: 3, turn: 0.5, damage: 52, spare: 1, reward: 5.5 }; // lỡ không quá `spare` tiếng chuông thì coi như qua được
const PHASES = [
  null, null,
  { title: 'GIAI ĐOẠN II', sub: 'Giờ là ba tấm gương. Tấm nào đang rơi lệ vàng?', text: 'Isolde: Ngươi có nhận ra ta không... khi ta còn không nhận ra chính mình?', tint: null },
  { title: 'GIAI ĐOẠN III', sub: 'Im lặng phủ xuống. Đi theo ánh nến!', text: 'Isolde: Suỵt... Nghe chuông kìa. Cả tu viện đang chờ ngươi quỳ xuống.', tint: 0xb9a4ff },
];

export const ABBESS = {
  type: 'abbess', name: 'Nữ Tu Viện Trưởng Isolde', radius: 1.2, tier: 3.4, rank: 3.4, hp: 6100, debut: { hp: 3.6, power: 1.5 }, leash: 25, color: 0x8fd0ff, dying: 4.6,
  phases: [0.68, 0.34], rules: { 3: 'Đập gương rơi lệ vàng. Chuông đổ thì đi theo ánh nến!' }, ward: 0.35, title: 'NỮ TU VIỆN TRƯỞNG ISOLDE', sub: 'Đập đúng tấm gương đang rơi lệ vàng', hint: 'Isolde rơi khỏi không trung! Dồn sát thương ngay!',
  aggro: 'Isolde: Quỳ xuống, con ta. Kinh chiều sắp bắt đầu.', fall: 'Chuông tu viện ngừng ngân. Giọt lệ cuối cùng của Isolde không kịp đóng băng.',
};

// Bóng trong gương: một bóng giữ hồn nàng và rơi lệ vàng, vỡ nó thì nàng rơi xuống. Các bóng kia vỡ thì nổ băng ngay chỗ đứng.
class Shade {
  constructor(mother, rig) {
    const { game } = mother;
    Object.assign(this, { game, mother, rig, y: 0, r: mother.r, armor: 0, alive: false, heavy: true, name: mother.name });
    game.scene.add(rig.group);
    rig.group.visible = false;
  }

  rise(x, z, gold) {
    Object.assign(this, { x, z, gold, alive: true, lastHit: -99, marks: null, slowUntil: 0, weakUntil: 0, target: this.game.player });
    this.hp = this.maxHp = Math.max(1, Math.round(this.mother.maxHp * (gold ? MIRROR.crack : MIRROR.frail)));
    this.rig.reset();
    this.rig.group.visible = true;
  }

  launch() {}

  vanish() {
    this.alive = false;
    this.rig.group.visible = false;
  }

  die() {
    if (!this.alive) return;
    this.vanish();
    this.mother.splinter(this);
    this.gold ? this.mother.unmask() : this.mother.blast(this);
  }
}

// Bài học: theo ánh vàng. Khe hở của vòng kinh, cửa giữa hàng nến, tấm gương thật và chỗ đứng trong Im Lặng đều cùng một màu.
export class Abbess extends BossCore {
  constructor(game, rig, fx, mirror) {
    super(game, rig, ABBESS);
    this.fx = fx;
    this.waves = [];
    this.tapers = []; // cột nến đang đứng
    this.shades = [0, 1, 2].map(() => new Shade(this, mirror()));
    this.mirror = this.vigil = null;
  }

  get pace() { return this.phase === 3 ? 3.2 : 2.5; }
  // Bán kính dùng được của bãi, phòng chữ nhật thì lấy cạnh ngắn.
  get reach() { return this.room.radius ?? Math.min(this.room.w, this.room.h) - 2; }

  tidy() {
    for (const s of this.shades) s.vanish();
    if (this.mirror) this.invulnerable = false;
    this.brood.length = this.waves.length = this.tapers.length = 0;
    this.mirror = this.vigil = null;
    this.fx.clear();
  }

  reset() {
    this.sung = false;
    this.rite = '';
    super.reset();
  }

  recover() {
    super.recover();
    if (this.phase === 3) this.rig.setGlow(1.8);
  }

  onHit() {
    this.bleed();
    if (this.hp <= this.maxHp * this.phases[this.phase - 1]) this.enter(this.phase + 1);
  }

  engage() {
    super.engage();
    this.beats = CHAIN; // mở trận bằng ngay bài học của nàng
  }

  enter(phase) {
    const g = this.game, { title, sub, text, tint } = PHASES[phase];
    g.combat.cancelOwner(this);
    this.tidy();
    this.phase = phase;
    this.beats = CHAIN; // mở pha bằng ngay nghi lễ mới
    this.sung = false;
    this.rite = '';
    this.invulnerable = true;
    this.rig.setTint(tint);
    this.recover();
    g.ui.banner(title, sub);
    g.ui.chat.event('bossPhase', { text });
    this.perform('spin', 1.1, 0.9, () => {
      g.audio.play('dirge', this);
      g.audio.play('toll', this);
      g.camera.shake(0.8);
      g.lighting.flash(this.x, 3, this.z, this.def.color, 170, 1);
      g.effects.shockwave(this.x, this.z, { radius: 13, color: this.def.color, duration: 1 });
      this.splinter(this);
    }, 'roar');
    g.combat.after(1.9, () => { this.invulnerable = false; }, this);
    this.next = g.time + 2.1;
  }

  exhaust(seconds, vulnerable) {
    this.sung = false;
    super.exhaust(seconds, vulnerable);
  }

  splinter({ x, z }) {
    const g = this.game;
    g.audio.play('shatter', { x, z });
    g.debris?.burst(x, 2, z, { kind: 'stone', count: 22, speed: 7, up: 5, color: 0x9fd4f0 });
    g.particles.emit({ x, y: 2, z, count: 50, color: SNOW, color2: DEEP, radius: 1.1, spread: 1, speed: 8, up: 2, gravity: 7, drag: 1.4, size: 0.24, life: 0.9 });
  }

  fight(dt) {
    this.chant(dt);
    this.crowd();
    this.reflect(dt);
    this.toll(dt);
    super.fight(dt);
  }

  chooseAttack(t, d) {
    const g = this.game, k = 1 - 0.08 * (this.phase - 1);
    this.target = null;
    this.yaw = yawTo(this, t);
    if (this.beats >= CHAIN) {
      if (this.sung) return this.exhaust(1.6);
      this.sung = true;
      this.last = this.rite = this.phase === 3 && this.rite !== 'silence' ? 'silence' : 'mirrors';
    } else {
      this.beats++;
      const options = ['hymn', 'tears', 'aisle'];
      if (d < 7) options.push('censer', 'censer');
      this.last = g.rng.pick(options.filter((o) => o !== this.last));
    }
    this[this.last](t, k);
    this.next = g.time + this.act.windup + this.act.recover + 0.75 * k * this.pause;
  }

  // ---- Kinh Cầu: vòng băng nở từ nàng, mỗi vòng chừa một khe sáng vàng.
  hymn(t, k) {
    const g = this.game, n = this.phase + 1, side = g.rng.chance(0.5) ? 1 : -1, arc = HYMN.gap - 0.1 * this.phase;
    let yaw = this.yaw + side * g.rng.range(0.3, 0.8);
    this.perform('cast', 0.95 * k, (n - 1) * HYMN.every * k + 0.7, null, 'hymn');
    g.audio.play('charge', this);
    for (let i = 0; i < n; i++) {
      const gap = yaw;
      yaw += (i % 2 ? side : -side) * g.rng.range(0.8, 1.25);
      g.combat.after(0.95 * k + i * HYMN.every * k, () => this.ring(this.x, this.z, gap, arc), this);
    }
  }

  ring(x, z, yaw, arc) {
    const g = this.game, max = this.reach + 3;
    this.waves.push({ x, z, yaw, arc, r: 1, max, seen: new Set() });
    this.fx.hymn(x, z, max, HYMN.speed, yaw, arc);
    g.audio.play('toll', { x, z, volume: 0.7 });
    g.camera.shake(0.2);
  }

  inGap(w, h, d) {
    const a = Math.atan2(h.x - w.x, h.z - w.z) - w.yaw;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < w.arc / 2 + h.r * 0.4 / Math.max(1, d);
  }

  chant(dt) {
    const g = this.game;
    for (const w of this.waves) {
      w.r += HYMN.speed * dt;
      for (const h of g.heroes) {
        if (!h.alive || w.seen.has(h)) continue;
        const d = Math.hypot(h.x - w.x, h.z - w.z);
        if (Math.abs(d - w.r) > HYMN.thick || this.inGap(w, h, d)) continue;
        w.seen.add(h);
        g.combat.hurtHero(h, HYMN.damage * this.power * (h.owner ? 0.5 : 1), this);
        g.particles.emit({ x: h.x, y: 1, z: h.z, count: 18, color: SNOW, color2: DEEP, radius: 0.4, spread: 1, speed: 4, gravity: 6, size: 0.18, life: 0.6 });
      }
    }
    if (this.waves[0]?.r > this.waves[0]?.max) this.waves.shift();
  }

  // Đứng yên ở đây thì có sắp mất máu không: vòng kinh gần nhất còn chưa qua, hoặc ở ngoài ánh nến.
  peril(h) {
    const { vigil } = this;
    if (vigil && Math.hypot(h.x - vigil.x, h.z - vigil.z) > VIGIL.r - 0.6) return VIGIL.damage;
    let near = null, best = Infinity;
    for (const w of this.waves) {
      const ahead = Math.hypot(h.x - w.x, h.z - w.z) - w.r;
      if (ahead > -HYMN.thick && ahead < best) { best = ahead; near = w; }
    }
    return near && best < HYMN.speed * 1.2 && !this.inGap(near, h, best + near.r) ? HYMN.damage : 0;
  }

  // ---- Hàng Nến Băng: hai dãy cột dựng lối đi giữa giáo đường, rồi cả lối đóng băng. Mỗi dãy có một cửa sáng vàng.
  aisle(t, k) {
    const g = this.game, { x, z, yaw } = this, delay = 1.05 * k, sin = Math.sin(yaw), cos = Math.cos(yaw), length = AISLE.first + AISLE.count * AISLE.step;
    this.perform('cast', delay, AISLE.hold + 0.5, () => { g.audio.play('slam', this); g.camera.shake(0.45); }, 'candles');
    for (const side of [-AISLE.side, AISLE.side]) {
      const row = { x: x + cos * side, z: z - sin * side }, door = g.rng.int(2, AISLE.count - 3);
      g.combat.strike({ type: 'line', ...row, yaw, length, width: 1.5 }, delay, 26 * this.power, this, () => {
        g.audio.play('boneCage', this);
        for (let i = 0; i < AISLE.count; i++) {
          const r = AISLE.first + i * AISLE.step, at = { x: row.x + sin * r, z: row.z + cos * r };
          if (!canStand(g.dungeon, at.x, at.z, 0.3)) continue;
          if (i === door) this.fx.light(at.x, at.z, 1.5, AISLE.hold);
          else this.tapers.push({ ...at, until: g.time + AISLE.hold + 0.35, view: this.fx.candle(at.x, at.z) });
        }
      }, side > 0);
    }
    g.combat.after(delay, () => g.combat.strike({ type: 'line', x, z, yaw, length, width: 2 * (AISLE.side - AISLE.r) }, AISLE.hold, 44 * this.power, this, () => {
      g.audio.play('explosion', { x: x + sin * 6, z: z + cos * 6, volume: 0.6 });
      g.camera.shake(0.6);
      for (let r = 2; r < length; r += 2) g.particles.emit({ x: x + sin * r, y: 0.3, z: z + cos * r, count: 22, color: SNOW, color2: DEEP, radius: 1.6, spread: 0.35, dir: [0, 1, 0], speed: 9, gravity: 8, drag: 1.3, size: 0.3, life: 0.8 });
    }), this);
  }

  crowd() {
    const g = this.game;
    if (!this.tapers.length) return;
    for (const c of this.tapers) {
      if (c.until < g.time) {
        this.fx.drop(c.view);
        g.debris?.burst(c.x, 1.2, c.z, { kind: 'stone', count: 5, speed: 4, up: 3, color: 0x9fd4f0 });
      } else for (const h of g.heroes) if (h.alive) this.nudge(h, c, AISLE.r + h.r * 0.6);
    }
    if (this.tapers[0].until < g.time) this.tapers = this.tapers.filter((c) => c.until >= g.time);
  }

  // ---- Lệ Băng: nhũ băng rơi đuổi theo chân người chơi, cứ đi tiếp là thoát.
  tears(t, k) {
    const g = this.game, n = 3 + this.phase, warn = 0.95 * k;
    this.perform('cast', 0.6 * k, n * 0.34 + 0.3, null, 'tears');
    for (let i = 0; i < n; i++) g.combat.after(0.3 + i * 0.34, () => {
      const { x, z } = g.player;
      this.fx.icicle(x, z, warn);
      g.combat.strike({ type: 'circle', x, z, radius: 1.9 }, warn, 25 * this.power, this, () => {
        g.effects.shockwave(x, z, { radius: 2.6, color: this.def.color, duration: 0.35 });
        g.debris?.burst(x, 0.5, z, { kind: 'stone', count: 7, speed: 5, up: 4, color: 0x9fd4f0 });
        g.audio.play('shatter', { x, z, volume: 0.5 });
      }, i > 0);
    }, this);
  }

  // ---- Lư Hương: quét nửa vòng bên này rồi nửa vòng bên kia; nổ xong bên nào thì bước sang bên đó.
  censer(t, k) {
    const g = this.game, delay = 0.95 * k, side = g.rng.chance(0.5) ? 1 : -1, { x, z, yaw } = this;
    this.perform('attack', delay, 1.3, null, 'censer');
    for (const [i, s] of [side, -side].entries()) g.combat.after(i * 0.75, () => {
      const shape = { type: 'cone', x, z, yaw: yaw + (s * Math.PI) / 2, radius: 6.6, arc: Math.PI };
      g.combat.strike(shape, delay, 36 * this.power, this, () => {
        g.effects.slash(x, z, shape.yaw, { radius: 6.6, arc: Math.PI, color: this.def.color, duration: 0.4 });
        for (let a = -1.4; a < 1.5; a += 0.4) g.particles.emit({ x: x + Math.sin(shape.yaw + a) * 4.6, y: 1, z: z + Math.cos(shape.yaw + a) * 4.6, count: 8, color: SNOW, color2: DEEP, radius: 0.8, spread: 1, speed: 2.5, drag: 1, size: 0.4, life: 0.8 });
        g.audio.play('slash3', shape);
        g.camera.shake(0.4);
      });
    }, this);
  }

  // ---- Gương Băng: nàng quỳ giữa bãi, không gì chạm tới được; hồn nàng ở trong tấm gương rơi lệ vàng.
  mirrors(t, k) {
    const g = this.game, lead = 0.9 * k;
    this.perform('cast', lead, MIRROR.life, () => {
      const base = g.rng.range(0, TAU), n = this.phase === 1 ? 2 : 3, real = g.rng.int(0, n - 1), far = this.reach * 0.6;
      g.audio.play('portal', this);
      g.lighting.flash(this.x, 3, this.z, this.def.color, 150, 0.5);
      this.splinter(this);
      this.place(this.homeX, this.homeZ);
      this.invulnerable = true;
      for (let i = 0; i < n; i++) {
        const a = base + (i / n) * TAU, { x, z } = nearestFree(g.dungeon, this.homeX + Math.sin(a) * far, this.homeZ + Math.cos(a) * far);
        this.shades[i].rise(x, z, i === real);
        g.effects.shockwave(x, z, { radius: 3.5, color: this.def.color, duration: 0.5 });
      }
      this.brood.push(...this.shades.slice(0, n));
      this.mirror = { key: this.shades[real], until: g.time + MIRROR.life - 0.2, gazeAt: g.time + 1.1, weepAt: 0, poolAt: 0, turn: 0 };
      g.ui.toast('Hồn nàng trong gương rơi lệ vàng. Đập đúng tấm đó, đập nhầm thì gương nổ!', '#ffd980', undefined, 'gương');
    }, 'pray');
  }

  reflect(dt) {
    const { mirror: m, game: g } = this;
    if (!m) return;
    for (const s of this.shades) if (s.alive) {
      s.yaw = yawTo(s, g.player);
      s.rig.group.position.set(s.x, 0, s.z);
      s.rig.group.rotation.y = s.yaw;
      s.rig.update(dt, this.anim);
    }
    turn(this, yawTo(this, g.player), 9, dt);
    this.tether(this.brood.filter((s) => s.alive));
    const { key } = m;
    if (g.time >= m.weepAt) {
      m.weepAt = g.time + 0.09;
      const ahead = 0.55, x = key.x + Math.sin(key.yaw) * ahead, z = key.z + Math.cos(key.yaw) * ahead;
      g.particles.emit({ x, y: 3.7, z, count: 2, color: 0xffd060, color2: 0xff9a20, radius: 0.16, spread: 0.2, speed: 0.5, gravity: 5, size: 0.24, life: 1.25 });
      g.particles.emit({ x: key.x, y: 0.15, z: key.z, count: 1, color: 0xffc850, color2: 0x6a3a00, radius: 1.3, spread: 0.3, dir: [0, 1, 0], speed: 0.8, gravity: -0.4, size: 0.16, life: 1.2 });
    }
    // Vũng lệ dưới chân: máy quay nhìn từ sau lưng thì không thấy mặt nàng.
    if (g.time >= m.poolAt) {
      m.poolAt = g.time + 1;
      this.fx.light(key.x, key.z, 3, 1.3);
    }
    if (g.time >= m.gazeAt && g.time < m.until - 1) {
      m.gazeAt = g.time + MIRROR.gaze;
      const all = this.shades.filter((e) => e.alive);
      this.gaze(all[m.turn++ % all.length]);
    }
    if (g.time < m.until) return;
    // Hết giờ mà chưa đập đúng: gương nào còn thì nổ hết, nàng uống lại hồn mình.
    this.mirror = this.act = null;
    this.invulnerable = false;
    key.vanish();
    this.splinter(key);
    for (const s of this.shades) s.die();
    this.brood.length = 0;
    this.beats = 0;
    this.next = g.time + 1;
    this.mend(MIRROR.mend);
    for (const h of g.heroes) if (h.alive && this.contains(h)) this.smite(h, MIRROR.pain);
    g.ui.toast('Chưa đập đúng gương: Isolde hồi máu!', '#ff8a6a');
  }

  gaze({ x, z }) {
    const g = this.game, yaw = yawTo({ x, z }, g.player);
    g.combat.strike({ type: 'line', x, z, yaw, length: 20, width: 2.2 }, 1, 32 * this.power, this, () => {
      for (let r = 1; r < 20; r += 1.6) g.particles.emit({ x: x + Math.sin(yaw) * r, y: 0.8, z: z + Math.cos(yaw) * r, count: 7, color: SNOW, color2: DEEP, radius: 0.6, spread: 0.6, speed: 3, drag: 1, gravity: 2, size: 0.3, life: 0.55 });
      g.audio.play('shoot', { x, z });
    });
  }

  blast({ x, z }) {
    const g = this.game;
    g.combat.strike({ type: 'circle', x, z, radius: MIRROR.blast }, 0.85, 42 * this.power, this, () => {
      g.effects.shockwave(x, z, { radius: MIRROR.blast + 1, color: this.def.color, duration: 0.5 });
      this.splinter({ x, z });
      g.audio.play('explosion', { x, z, volume: 0.5 });
      g.camera.shake(0.4);
    });
  }

  // Người chơi máy: tới tấm gương rơi lệ vàng.
  errand(e) {
    const key = this.mirror?.key;
    return key && Math.hypot(key.x - e.x, key.z - e.z) > 2.4 ? key : null;
  }

  // Trúng tấm gương thật: nàng rơi xuống và hở rất lâu.
  unmask() {
    const g = this.game;
    g.combat.cancelOwner(this);
    for (const s of this.shades) if (s.alive) { s.vanish(); this.splinter(s); }
    this.brood.length = 0;
    this.mirror = this.act = null;
    this.invulnerable = false;
    g.lighting.flash(this.x, 3, this.z, GOLD, 170, 0.8);
    g.effects.shockwave(this.x, this.z, { radius: 8, color: GOLD, duration: 0.7 });
    g.audio.play('dirge', this);
    g.combat.hitStop(0.1, true);
    g.ui.toast('Gương vỡ! Isolde lộ nguyên hình!', '#6affc8');
    this.exhaust(MIRROR.reward, OPEN);
  }

  // ---- Im Lặng: tuyết phủ trắng bãi, chuông dồn dần. Mỗi tiếng chuông ai đứng ngoài ánh nến thì đóng băng.
  silence() {
    const g = this.game, p = g.player;
    let last = VIGIL.warn;
    for (let gap = VIGIL.first; gap > VIGIL.last; gap *= VIGIL.faster) last += gap;
    this.beats = CHAIN; // hết chuông là kiệt sức
    this.vigil = { missed: 0, a: Math.atan2(p.x - this.homeX, p.z - this.homeZ), way: g.rng.chance(0.5) ? 1 : -1, x: 0, z: 0, from: g.time, at: g.time + VIGIL.warn, gap: VIGIL.first, view: this.fx.veil(this.homeX, this.homeZ, this.reach + 1.5, VIGIL.r, last + 0.6) };
    this.perform('cast', 1.1, last - 0.9, () => g.audio.play('dirge', this), 'pray');
    g.ui.toast('Im Lặng phủ xuống. Đứng trong ánh nến khi chuông điểm!', '#ffd980');
    this.toll(0);
  }

  toll(dt) {
    const { vigil: v, game: g } = this;
    if (!v) return;
    v.a += v.way * VIGIL.turn * dt;
    const far = this.reach * (0.5 + 0.14 * Math.sin(v.a * 2.3));
    v.x = this.homeX + Math.sin(v.a) * far;
    v.z = this.homeZ + Math.cos(v.a) * far;
    this.fx.hush(v.view, v.x, v.z, 1 - (v.at - g.time) / (v.at - v.from));
    if (g.time < v.at) return;
    g.audio.play('toll', { x: v.x, z: v.z });
    g.camera.shake(0.3);
    for (const h of g.heroes) if (h.alive && Math.hypot(h.x - v.x, h.z - v.z) > VIGIL.r + h.r * 0.4 && Math.hypot(h.x - this.homeX, h.z - this.homeZ) < this.def.leash) {
      if (h === g.player) v.missed++;
      g.combat.hurtHero(h, VIGIL.damage * this.power * (h.owner ? 0.5 : 1), this);
      g.particles.emit({ x: h.x, y: 1, z: h.z, count: 24, color: SNOW, color2: DEEP, radius: 0.5, spread: 1, speed: 4, gravity: 5, size: 0.2, life: 0.7 });
    }
    v.from = v.at;
    v.at += v.gap;
    v.gap *= VIGIL.faster;
    if (v.at - v.from > VIGIL.last) return;
    this.fx.drop(v.view);
    this.vigil = null;
    if (v.missed > VIGIL.spare) { g.ui.toast('Đứng ngoài ánh nến: Isolde hồi máu!', '#ff8a6a'); return this.mend(MIRROR.mend); }
    this.act = null;
    this.exhaust(VIGIL.reward, OPEN);
  }

  // Băng nứt khắp người rồi vỡ tung; thứ còn lại bay lên là ánh vàng.
  die() {
    super.die();
    const g = this.game, { x, z } = this, { color } = this.def;
    for (let i = 0; i < 6; i++) g.combat.after(0.5 + i * 0.38, () => {
      g.debris?.burst(x + Math.sin(i * 2) * 0.8, 3.4, z + Math.cos(i * 2) * 0.8, { kind: 'stone', count: 8, speed: 4, up: 3, color: 0x9fd4f0 });
      g.lighting.flash(x, 4, z, color, 80 + i * 25, 0.35);
      g.audio.play('shatter', { x, z, volume: 0.6 });
      g.camera.shake(0.2 + i * 0.06);
    });
    g.combat.after(2.95, () => {
      g.debris?.burst(x, 3, z, { kind: 'stone', count: 60, speed: 11, up: 8, color: 0xa8daf4 });
      g.effects.shockwave(x, z, { radius: 17, color: SNOW, duration: 1.3 });
      g.particles.emit({ x, y: 3, z, count: 220, color: SNOW, color2: DEEP, radius: 1.4, spread: 1, speed: 14, up: 4, gravity: 5, drag: 1.2, size: 0.32, life: 2 });
      g.lighting.flash(x, 4, z, SNOW, 240, 1);
      g.audio.play('explosion', { x, z });
      g.audio.play('toll', { x, z });
      g.camera.shake(1);
    });
    for (let i = 0; i < 12; i++) g.combat.after(3.3 + i * 0.16, () => g.particles.emit({ x, y: 0.4, z, count: 10, color: GOLD, color2: 0x7a4200, radius: 1.5, spread: 0.2, dir: [0, 1, 0], speed: 2.2, gravity: -1.2, drag: 0.6, size: 0.2, life: 2.6 }));
  }
}
