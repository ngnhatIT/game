import { BossCore } from './boss.js';
import { dist, yawTo } from './actor.js';
import { canStand } from '../world/pathfinding.js';

const TAU = Math.PI * 2, CHAIN = 4;
export const POOL = { radius: 2.6, life: 9, max: 6, tick: 0.5, damage: 9 };
const WEAK = 2; // mẹ quỵ thì ăn đòn gấp chừng này
export const EGG = { ripen: 12, share: 0.02, rest: 5, reward: 6, brood: 2, mend: 0.12 };
const LIMB = { radius: 1.5, touch: 1.05, hold: 1.5, warn: 0.95 };
const TIDE = { warn: 2.1, life: 7.4, isle: 2.7, damage: 0.06, spare: 2, reward: 5 }; // `damage`: phần máu tối đa mất mỗi nhịp; dính không quá `spare` nhịp thì coi như qua triều
const PHASES = [
  null, null,
  { title: 'GIAI ĐOẠN II', sub: 'Ổ trứng đông hơn, xúc tu quây thành lồng!', text: 'Mẹ Đầm Lầy: Con ta... sẽ ăn ngươi trước.', tint: null },
  { title: 'GIAI ĐOẠN III', sub: 'Triều độc dâng. Chạy lên mô đất khô!', text: 'Mẹ Đầm Lầy: Cả đầm này là dạ dày của ta!', tint: 0xff9a2a },
];

export const MATRON = {
  type: 'matron', name: 'Mẹ Đầm Lầy', radius: 1.25, tier: 1.6, rank: 1.6, hp: 5400, debut: { hp: 2.5, power: 2.7 }, leash: 24, color: 0xd2c81e, dying: 4.2,
  phases: [0.66, 0.33], rules: { 3: 'Triều độc dâng thì lên mô đất khô. Vẫn phải phá trứng!' }, ward: 0.45, title: 'MẸ ĐẦM LẦY', sub: 'Trứng nở là mẹ hồi máu. Phá hết trứng trước đã!', hint: 'Mẹ Đầm Lầy kiệt sức! Dồn sát thương ngay!',
  aggro: 'Mẹ Đầm Lầy: Lại gần đây... bùn còn ấm lắm.', fall: 'Mẹ Đầm Lầy chìm xuống bùn. Mặt nước lặng trở lại.',
};

// Trứng: đứng yên, chỉ có máu và giờ nở. Đủ thứ `combat.hitEnemy` và lính triệu hồi cần ở một con địch.
class Egg {
  constructor(mother, x, z) {
    const { game, fx } = mother;
    Object.assign(this, { game, mother, x, z, y: 0, r: 0.8, armor: 0, alive: true, heavy: true, name: 'Trứng Độc', target: game.player, lastHit: -99 });
    this.view = fx.egg(x, z);
    this.rig = { height: 1.7, group: this.view.obj, flash: (k) => { this.view.ripe = Math.min(1.4, this.view.ripe + k * 0.4); } };
    this.hp = this.maxHp = Math.max(1, Math.round(mother.maxHp * EGG.share));
    this.born = game.time;
    // Vòng tím đầy dần đúng bằng giờ nở.
    this.tell = game.effects.telegraph({ type: 'circle', x, z, radius: 1.9 }, EGG.ripen, 0xa040ff);
  }

  launch() {}

  vanish() {
    if (!this.alive) return;
    this.alive = false;
    this.tell.cancel();
    this.mother.fx.drop(this.view);
  }

  die() {
    const g = this.game, { x, z } = this;
    this.vanish();
    g.audio.play('shatter', { x, z });
    g.particles.emit({ x, y: 0.8, z, count: 40, color: 0xb48cff, color2: 0x2a1030, blend: 'normal', radius: 0.5, spread: 1, speed: 6, up: 3, gravity: 13, size: 0.26, life: 0.9 });
    g.corpses?.add(x, z);
    this.mother.bereaved();
  }

  hatch() {
    const g = this.game, { x, z, mother } = this;
    this.vanish();
    g.audio.play('roar', { x, z, volume: 0.6 });
    for (let i = 0; i < EGG.brood; i++) g.monsters.summon(x + (i - 0.5) * 1.4, z, mother.packLevel);
    mother.puddle(x, z);
    mother.mend(EGG.mend);
  }
}

// Bài học: quản chỗ đứng. Đất an toàn hẹp dần, và trứng buộc phải rời chỗ an toàn.
export class Matron extends BossCore {
  constructor(game, rig, fx) {
    super(game, rig, MATRON);
    this.fx = fx;
    this.pools = [];
    this.limbs = [];
    this.tide = null;
  }

  get pace() { return this.phase === 3 ? 2.7 : 2.1; }

  tidy() {
    for (const e of this.brood) e.vanish();
    this.brood.length = this.pools.length = this.limbs.length = 0;
    this.tide = null;
    this.fx.clear();
  }

  reset() {
    this.broodAt = this.burnAt = 0;
    this.tided = false;
    super.reset();
  }

  recover() {
    super.recover();
    if (this.phase === 3) this.rig.setGlow(2.2);
  }

  onHit() {
    this.bleed();
    if (this.hp <= this.maxHp * this.phases[this.phase - 1]) this.enter(this.phase + 1);
  }

  enter(phase) {
    const g = this.game, { title, sub, text, tint } = PHASES[phase];
    g.combat.cancelOwner(this);
    this.tidy();
    this.phase = phase;
    this.beats = 0;
    this.broodAt = 0; // pha II mở màn bằng một ổ trứng, pha III bằng triều độc
    this.tided = false;
    this.rush = null;
    this.invulnerable = true;
    this.rig.setTint(tint);
    this.recover();
    g.ui.banner(title, sub);
    g.ui.chat.event('bossPhase', { text });
    this.perform('spin', 1.1, 0.8, () => {
      g.audio.play('roar', this);
      g.camera.shake(0.9);
      g.lighting.flash(this.x, 3, this.z, this.def.color, 160, 0.9);
      g.effects.shockwave(this.x, this.z, { radius: 12, color: this.def.color, duration: 0.9 });
    }, 'roar');
    g.combat.after(1.8, () => { this.invulnerable = false; }, this);
    this.next = g.time + 2;
  }

  // Mẹ mất cả ổ: gào lên và hở rất lâu. Đây là phần thưởng cho việc phá trứng kịp.
  bereaved() {
    this.brood = this.brood.filter((e) => e.alive);
    if (this.brood.length || !this.engaged || this.hatched) return;
    const g = this.game;
    g.combat.cancelOwner(this);
    this.invulnerable = false;
    this.act = null;
    this.tide = null;
    g.audio.play('roar', this);
    g.ui.toast('Ổ trứng đã vỡ, Mẹ Đầm Lầy quỵ xuống!', '#6affc8');
    this.broodAt = g.time + EGG.reward + EGG.rest;
    this.exhaust(EGG.reward, WEAK);
  }

  fight(dt) {
    this.hazards();
    super.fight(dt);
  }

  // Vũng, xúc tu và triều độc: đứng trong thì mất máu theo nhịp. Đủ mọi nguồn cũng chỉ ăn một lần mỗi nhịp.
  hazards() {
    const g = this.game, { time } = g;
    for (const e of [...this.brood]) {
      e.view.ripe += (Math.min(1, (time - e.born) / EGG.ripen) - e.view.ripe) * 0.1;
      if (time - e.born < EGG.ripen) continue;
      this.hatched = true;
      this.fed ||= this.brood.length === this.laid; // không phá nổi một quả nào
      e.hatch();
      if (this.brood.every((o) => !o.alive)) g.ui.toast('Trứng nở rồi, Mẹ Đầm Lầy hồi máu! Phá hết ổ sau để mẹ quỵ!', '#ff8a6a');
    }
    if (this.brood.length) this.brood = this.brood.filter((e) => e.alive);
    this.pools = this.pools.filter((p) => p.until > time);
    this.limbs = this.limbs.filter((p) => p.until > time);
    if (this.brood.length) this.tether(this.brood);
    if (this.tide?.until <= time) this.ebb();
    if (time < this.burnAt) return;
    this.burnAt = time + POOL.tick;
    for (const h of g.heroes) if (h.alive && !h.invulnerable) { // lướt qua vũng không phải là né sát nút
      const hurt = this.peril(h);
      if (!hurt) continue;
      if (hurt === TIDE) { this.smite(h, TIDE.damage); if (h === g.player) this.tide.wet++; }
      else g.combat.hurtHero(h, hurt * this.power * (h.owner ? 0.5 : 1), this);
    }
  }

  peril(h) {
    const { time } = this.game, on = (p, r) => time >= p.from && Math.hypot(p.x - h.x, p.z - h.z) < r + h.r * 0.3;
    if (this.limbs.some((p) => on(p, LIMB.touch))) return 14;
    if (this.tide && time >= this.tide.from && this.contains(h) && !this.tide.isles.some((i) => Math.hypot(i.x - h.x, i.z - h.z) < i.r + h.r * 0.5)) return TIDE;
    return this.pools.some((p) => on(p, p.r)) ? POOL.damage : 0;
  }

  // Triều rút: ai đứng được trên mô đất thì mẹ đuối sức, ai ngâm trong nước thì nuôi mẹ.
  ebb() {
    const g = this.game, dry = this.tide.wet <= TIDE.spare;
    this.tide = null;
    if (!dry) { g.ui.toast('Ngươi ngâm trong triều, Mẹ Đầm Lầy hồi máu!', '#ff8a6a'); return this.mend(0.2); }
    g.combat.cancelOwner(this);
    this.act = null;
    this.exhaust(TIDE.reward, WEAK);
  }

  puddle(x, z) {
    const { time } = this.game;
    if (this.pools.length >= POOL.max) this.pools.shift(); // luật bỏ vũng cũ nhất, hình của nó cũng tắt theo
    const view = this.fx.pool(x, z, POOL.radius, POOL.life);
    this.pools.push({ x, z, r: POOL.radius, from: time + 0.3, until: time + POOL.life - 0.5, view });
  }

  chooseAttack(t, d) {
    const g = this.game, k = 1 - 0.1 * (this.phase - 1);
    if (this.beats >= CHAIN) return this.exhaust(2.6);
    this.beats++;
    this.target = null;
    this.yaw = yawTo(this, t);
    if (this.phase === 3 && !this.tided) {
      this.tided = true;
      this.beats = CHAIN; // hết triều là kiệt sức
      this.last = 'flood';
      this.flood();
    } else if (!this.brood.length && g.time >= this.broodAt) {
      this.last = 'lay';
      this.lay();
    } else {
      const options = ['spit', 'lash'];
      if (d < 6.5) options.push('claw', 'claw');
      if (this.phase >= 2) options.push('cage');
      const fresh = options.filter((o) => o !== this.last);
      this.last = g.rng.pick(fresh);
      this[this.last](t, k);
    }
    this.next = Math.max(this.next, g.time + this.act.windup + this.act.recover + 0.9 * k * this.pause);
  }

  exhaust(seconds, vulnerable) {
    this.tided = false; // chu kỳ sau của pha III lại có triều
    super.exhaust(seconds, vulnerable);
  }

  // Phun độc: quả đầu nhắm người, các quả sau chặn đường chạy.
  spit(t, k) {
    const g = this.game, n = 2 + this.phase, turn = g.rng.range(0, TAU);
    const spots = Array.from({ length: n }, (_, i) => (i ? { x: t.x + Math.sin(turn + (i / (n - 1)) * TAU) * 4.6, z: t.z + Math.cos(turn + (i / (n - 1)) * TAU) * 4.6 } : { x: t.x, z: t.z }));
    this.perform('cast', 0.75 * k, 0.8, () => {
      g.audio.play('shoot', this);
      const mouth = { x: this.x + Math.sin(this.yaw) * 1.4, y: 3.2, z: this.z + Math.cos(this.yaw) * 1.4 };
      spots.forEach(({ x, z }) => {
        if (!canStand(g.dungeon, x, z, 0.3)) return;
        this.fx.lob('blob', mouth, { x, z }, 1.05);
        g.combat.strike({ type: 'circle', x, z, radius: POOL.radius }, 1.05, 20 * this.power, this, () => {
          g.particles.emit({ x, y: 0.3, z, count: 30, color: 0xe0d840, color2: 0x2a2804, blend: 'normal', radius: 1, spread: 0.8, speed: 5, up: 3, gravity: 12, size: 0.24, life: 0.7 });
          g.audio.play('explosion', { x, z, volume: 0.35 });
          this.puddle(x, z);
        }, true);
      });
      g.audio.play('telegraph', t);
    }, 'spit');
  }

  erupt(x, z, delay, hold = LIMB.hold, silent = true) {
    const g = this.game;
    if (!canStand(g.dungeon, x, z, 0.3)) return;
    this.fx.tentacle(x, z, yawTo({ x, z }, this), delay, hold);
    g.combat.strike({ type: 'circle', x, z, radius: LIMB.radius }, delay, 26 * this.power, this, () => {
      g.particles.emit({ x, y: 0.2, z, count: 22, color: 0x6a5a38, color2: 0x15110a, blend: 'normal', radius: 0.7, spread: 0.7, speed: 6, up: 4, gravity: 14, size: 0.32, life: 0.8 });
      g.audio.play('bone', { x, z, volume: 0.5 });
      this.limbs.push({ x, z, from: g.time + 0.35, until: g.time + hold - 0.2 });
    }, silent);
  }

  // Hàng xúc tu chạy từ mẹ tới người chơi: bước sang bên là thoát.
  lash(t, k) {
    const g = this.game, yaws = this.phase === 1 ? [0] : [-0.42, 0, 0.42], warn = LIMB.warn * k;
    this.perform('attack', warn, 0.8, () => { g.audio.play('slam', this); g.camera.shake(0.35); }, 'lash');
    const n = this.phase === 1 ? 6 : 4; // ba hàng thì mỗi hàng ngắn lại, tổng không quá số xúc tu dựng được
    for (const [w, off] of yaws.entries()) for (let i = 0; i < n; i++) {
      const r = 3 + i * 2.5;
      this.erupt(this.x + Math.sin(this.yaw + off) * r, this.z + Math.cos(this.yaw + off) * r, warn + i * 0.13, 0.9, w + i > 0);
    }
  }

  // Lồng xúc tu quanh người chơi, chừa đúng một cửa; giữa lồng nổ sau cùng.
  cage(t, k) {
    const g = this.game, { x, z } = g.player, door = g.rng.range(0, TAU), n = 9, warn = 0.95 * k;
    this.perform('cast', warn, 1.5, () => g.audio.play('bone', { x, z }), 'lash');
    for (let i = 1; i < n - 1; i++) this.erupt(x + Math.sin(door + (i / n) * TAU) * 4.6, z + Math.cos(door + (i / n) * TAU) * 4.6, warn, 1.7, i > 1);
    g.combat.strike({ type: 'circle', x, z, radius: 3.6 }, warn + 1.25, 40 * this.power, this, () => {
      g.effects.shockwave(x, z, { radius: 4.4, color: this.def.color, duration: 0.5 });
      g.audio.play('slam', { x, z });
      g.camera.shake(0.5);
      this.puddle(x, z);
    });
  }

  claw(t, k) {
    const g = this.game, delay = 0.9 * k, shape = { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius: 7, arc: 2.4 };
    g.combat.strike(shape, delay, 36 * this.power, this, () => {
      g.effects.slash(shape.x, shape.z, shape.yaw, { radius: 7, arc: 2.4, color: this.def.color, duration: 0.4 });
      g.audio.play('slash', shape);
      g.camera.shake(0.4);
    });
    this.perform('attack', delay, 0.7 * k, null, 'claw');
  }

  // Đẻ trứng ở phía xa người chơi: muốn phá phải băng qua bãi.
  lay() {
    const g = this.game, n = this.phase + 1, p = g.player;
    this.hatched = false;
    this.broodAt = g.time + EGG.ripen + EGG.rest;
    this.perform('spin', 0.9, 1.1, () => {
      const away = Math.atan2(this.homeX - p.x, this.homeZ - p.z);
      for (let i = 0; i < n; i++) {
        const a = away + (i - (n - 1) / 2) * 0.95, r = this.reach * 0.62;
        for (const s of [1, 0.6, 0.25]) {
          const x = this.homeX + Math.sin(a) * r * s, z = this.homeZ + Math.cos(a) * r * s;
          if (!canStand(g.dungeon, x, z, 0.8) || this.brood.some((e) => dist(e, { x, z }) < 1.8)) continue;
          this.brood.push(new Egg(this, x, z));
          g.particles.emit({ x, y: 0.4, z, count: 24, color: 0x9a70ff, color2: 0x1a0a24, blend: 'normal', radius: 0.7, spread: 0.8, speed: 4, up: 2, gravity: 9, size: 0.28, life: 0.8 });
          break;
        }
      }
      this.laid = this.brood.length;
      g.audio.play('gamble', this);
      g.ui.toast(`${this.brood.length} quả trứng độc sắp nở. Phá hết thì mẹ quỵ, để nở thì mẹ hồi máu!`, '#c79aff', undefined, 'trứng');
    }, 'lay');
  }

  // Người chơi máy: tới quả trứng gần nhất, triều dâng thì lên mô đất.
  errand(e) {
    if (this.tide) { // triều đang dâng: lên mô gần nhất
      const isle = this.tide.isles.reduce((a, b) => (dist(b, e) < dist(a, e) ? b : a));
      return dist(isle, e) > isle.r * 0.6 ? isle : null;
    }
    let best = null;
    for (const o of this.brood) if (o.alive && (!best || dist(o, e) < dist(best, e))) best = o;
    return best && dist(best, e) > 2.4 && !this.peril(best) ? best : null;
  }

  // Bán kính dùng được của bãi, phòng chữ nhật thì lấy cạnh ngắn.
  get reach() { return this.room.radius ?? Math.min(this.room.w, this.room.h) - 2; }

  flood() {
    const g = this.game, turn = g.rng.range(0, TAU), R = this.reach;
    const isles = [0, 1, 2].map((i) => ({ x: this.homeX + Math.sin(turn + i * 2.094) * R * 0.55, z: this.homeZ + Math.cos(turn + i * 2.094) * R * 0.55, r: TIDE.isle }));
    this.pools.length = 0;
    this.fx.clear();
    this.fx.flood(this.homeX, this.homeZ, R, isles, TIDE.warn, TIDE.life);
    this.tide = { isles, wet: 0, from: g.time + TIDE.warn, until: g.time + TIDE.life - 0.4 };
    this.perform('cast', 1.2, TIDE.life - 1.2, () => { g.audio.play('roar', this); g.camera.shake(0.5); }, 'lay');
    g.ui.toast('Triều độc dâng! Lên mô đất sáng viền trắng!', '#e8e070', undefined, 'triều');
    // Xúc tu lần lượt nhắm chỗ người chơi: không ở lì một mô được.
    for (let i = 0; i < 3; i++) g.combat.after(TIDE.warn + 0.5 + i * 1.5, () => this.erupt(g.player.x, g.player.z, 0.95, 0.6, false), this);
  }

  // Oằn mình, vỡ từng đợt rồi chìm xuống bùn.
  die() {
    super.die();
    const g = this.game, { x, z } = this, { color } = this.def;
    for (let i = 0; i < 7; i++) g.combat.after(0.4 + i * 0.34, () => {
      const a = i * 2.4, bx = x + Math.sin(a) * 1.8, bz = z + Math.cos(a) * 1.8;
      g.particles.emit({ x: bx, y: 1.4, z: bz, count: 60, color, color2: 0x1c1a04, blend: 'normal', radius: 0.8, spread: 1, speed: 8, up: 5, gravity: 14, size: 0.34, life: 1.2 });
      g.effects.shockwave(bx, bz, { radius: 4, color, duration: 0.5 });
      g.audio.play('explosion', { x: bx, z: bz, volume: 0.6 });
      g.camera.shake(0.4);
    });
    for (let i = 0; i < 8; i++) this.fx.tentacle(x + Math.sin(i * 0.785) * 4.2, z + Math.cos(i * 0.785) * 4.2, i * 0.785 + Math.PI, 0.5 + i * 0.12, 2.2, 1.25);
    g.combat.after(3, () => { g.lighting.flash(x, 3, z, color, 220, 1.2); g.effects.shockwave(x, z, { radius: 15, color, duration: 1.2 }); g.camera.shake(0.9); });
  }
}
