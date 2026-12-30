import { BossCore, OPEN } from './boss.js';
import { turn, yawTo } from './actor.js';
import { moveCircle, nearestFree } from '../world/pathfinding.js';

const TAU = Math.PI * 2, CHAIN = 4;
const LAMP = 0xffd98a, FOAM = 0xcfe9e4, DEEP = 0x0e3a44;
export const DOCK = { lanes: 4, warn: 1.75, pass: 1.15, bow: 2.6, damage: 60, over: 9, reward: 4.5, mend: 0.2 }; // `bow`: nửa chiều dài mũi tàu; `over`: tàu chạy quá mép bãi bao xa
export const MIST = { life: 16, near: 2.1, light: 0.75, armor: 0.45, reward: 6.5, last: 0.7, mend: 0.09, gun: 0.16 }; // `gun`: phần máu mất vì một loạt pháo, mỗi đèn chưa thắp là một loạt; `light`: giây đứng cạnh để thắp; `last`: đòn trong sương nghỉ lâu hơn chừng này
export const CREW = { count: 5, apart: 4.5, width: 2.5, warn: 2.1, frail: 0.01, damage: 34 };
const PHASE2 = { title: 'CHUÔNG LÊN BOONG', sub: 'Thủy thủ đoàn đã vào vị trí', text: 'Ysmay Vorr: Tất cả lên boong! Ba trăm mười hai người đang đợi xuống tàu!' };

export const CAPTAIN = {
  type: 'captain', name: 'Thuyền Trưởng Ysmay Vorr', radius: 0.95, tier: 4.5, rank: 4.5, hp: 5400, late: 1, debut: { hp: 3, power: 1.8 }, leash: 25, color: 0x3fc6c0, dying: 4.4,
  phases: [0.55], ward: 0.55, title: 'THUYỀN TRƯỞNG YSMAY VORR', sub: 'Thắp đủ ba đèn hiệu, đèn nào tắt là ăn pháo', hint: 'Vorr nhìn thấy đèn trên bờ! Dồn sát thương ngay!',
  aggro: 'Ysmay Vorr: Tránh khỏi cầu tàu. Tàu tôi đang vào.', fall: 'Ngoài khơi có một tiếng còi đáp lại. Đèn trên cầu tàu số chín vẫn sáng.',
};

// Thủy thủ bóng: dàn hàng ở mép bãi rồi xông thẳng qua. Hạ một người thì hàng hở một chỗ.
class Sailor {
  constructor(captain, rig) {
    const { game } = captain;
    Object.assign(this, { game, captain, rig, y: 0, r: 0.6, armor: 0, alive: false, name: 'Thủy thủ Hi Vọng', type: 'captain', anim: { state: 'idle', clip: null, t: 0, speed: 1 } });
    game.scene.add(rig.group);
    rig.group.visible = false;
  }

  rise(x, z, yaw) {
    const g = this.game;
    Object.assign(this, { x, z, yaw, alive: true, lastHit: -99, marks: null, slowUntil: 0, weakUntil: 0, target: g.player, from: g.time, go: 0 });
    this.hp = this.maxHp = Math.max(1, Math.round(this.captain.maxHp * CREW.frail));
    this.rig.reset();
    this.rig.setTint(0x37d6cc);
    this.rig.setGlow(1.6);
    this.rig.group.visible = true;
  }

  launch() {}

  vanish() {
    this.game.combat.cancelOwner(this);
    this.alive = false;
    this.rig.group.visible = false;
  }

  die() {
    if (!this.alive) return;
    this.vanish();
    this.captain.spray(this, 26);
    this.game.audio.play('splash', this);
  }

  update(dt) {
    if (!this.alive) return;
    const { rig, anim } = this;
    anim.state = this.go ? 'walk' : 'idle';
    anim.speed = 2.4;
    if (this.go) {
      this.x += Math.sin(this.yaw) * this.go * dt;
      this.z += Math.cos(this.yaw) * this.go * dt;
    }
    rig.group.position.set(this.x, 0, this.z);
    rig.group.rotation.y = this.yaw;
    rig.update(dt, anim);
  }
}

// Bài học: ánh đèn là bến. Luồng trống, ngọn hải đăng và lúc bà khựng đều cùng một màu đèn.
export class Captain extends BossCore {
  constructor(game, rig, fx, mate) {
    super(game, rig, CAPTAIN);
    this.fx = fx;
    this.ships = []; // từng đợt tàu: luồng trống, hướng và lúc mũi tàu vào bãi
    this.lamps = [0, 1, 2].map((i) => ({ a: 0.9 + (i / 3) * TAU, x: 0, z: 0, k: 0, lit: false, view: null }));
    this.crew = Array.from({ length: CREW.count }, () => new Sailor(this, mate()));
    this.mist = null;
  }

  get pace() { return this.phase === 2 ? 4 : 3.3; }
  // Bán kính dùng được của bãi, phòng chữ nhật thì lấy cạnh ngắn.
  get reach() { return Math.min(13, this.room.radius ?? Math.min(this.room.w, this.room.h) - 2); }

  tidy() {
    for (const s of this.crew) if (s.alive) s.vanish();
    this.brood.length = this.ships.length = 0;
    this.mist = this.run = null;
    this.fx.clear();
    // Ba đèn hiệu là đồ của bãi: lúc nào cũng đứng đó, tắt.
    for (const l of this.lamps) {
      const far = this.reach - 1.4, at = nearestFree(this.game.dungeon, this.homeX + Math.sin(l.a) * far, this.homeZ + Math.cos(l.a) * far);
      Object.assign(l, { x: at.x, z: at.z, k: 0, lit: false, view: this.fx.beacon(at.x, at.z) });
    }
  }

  reset() {
    this.done = false;
    this.rite = 'dock';
    super.reset();
  }

  recover() {
    super.recover();
    if (this.phase === 2) this.rig.setGlow(1.7);
  }

  // Bà đứng quay lưng, vẫy đèn; ngoài khơi mũi tàu hiện ra rồi mới tới lượt người chơi.
  engage() {
    const g = this.game, { title, sub, aggro } = this.def;
    this.engaged = true;
    this.facing = g.time + 1; // từ lúc này bà mới quay lại
    this.next = g.time + 3.1;
    this.callAt = g.time + 12;
    this.beats = CHAIN; // mở trận bằng ngay sương mù để ai cũng kịp thấy bài học
    this.yaw = yawTo(g.player, this);
    this.perform('spawn', 1, 1.7, () => {
      g.camera.shake(0.7);
      g.lighting.flash(this.x, 5, this.z, LAMP, 170, 1.1);
      g.effects.shockwave(this.x, this.z, { radius: 9, color: LAMP, duration: 0.9 });
    }, 'hail');
    g.audio.play('shipHorn', this);
    g.combat.after(0.5, () => g.audio.play('shipBell', this), this);
    const back = yawTo(g.player, this), sin = Math.sin(back), cos = Math.cos(back);
    // Tàu lướt ngang ngay sau lưng bà để máy quay nào cũng thấy.
    this.fx.prow(this.x + sin * 4.5 - cos * 17, this.z + cos * 4.5 + sin * 17, this.x + sin * 4.5 + cos * 1.5, this.z + cos * 4.5 - sin * 1.5, 2.2, 1.6);
    g.combat.after(1.5, () => { g.audio.play('hull', this); g.camera.shake(0.5); }, this);
    g.ui.banner(title, sub);
    g.ui.chat.event('bossAggro', { text: aggro });
    g.audio.setMusic('boss');
  }

  onHit() {
    this.bleed();
    if (this.phase === 1 && this.hp <= this.maxHp * this.phases[0]) this.enter();
  }

  enter() {
    const g = this.game;
    g.combat.cancelOwner(this);
    this.tidy();
    this.phase = 2;
    this.beats = 0;
    this.done = false;
    this.rush = null;
    this.invulnerable = true;
    this.recover();
    g.ui.banner(PHASE2.title, PHASE2.sub);
    g.ui.chat.event('bossPhase', { text: PHASE2.text });
    this.perform('spin', 1.1, 1, () => {
      g.camera.shake(0.8);
      g.lighting.flash(this.x, 3, this.z, this.def.color, 170, 1);
      g.effects.shockwave(this.x, this.z, { radius: 13, color: this.def.color, duration: 1 });
      this.spray(this, 90);
    }, 'toll');
    for (const at of [1.1, 1.75]) g.combat.after(at, () => g.audio.play('shipBell', this), this);
    // Hết choáng là thủy thủ đoàn ra mắt ngay.
    g.combat.after(2.1, () => { this.invulnerable = false; this.boarding(g.player, 1); this.next = g.time + this.act.windup + this.act.recover + 0.6; }, this);
    this.next = g.time + 3;
  }

  exhaust(seconds, vulnerable) {
    this.done = false;
    super.exhaust(seconds, vulnerable);
  }

  spray({ x, z }, count) {
    this.game.particles.emit({ x, y: 1, z, count, color: FOAM, color2: DEEP, radius: 0.8, spread: 1, speed: 6, up: 3, gravity: 9, drag: 1.2, size: 0.24, life: 0.9 });
  }

  fight(dt) {
    const g = this.game;
    this.sail();
    this.lampwork(dt);
    this.muster(dt);
    if (g.time > this.facing && g.time < this.facing + 1.6) turn(this, yawTo(this, g.player), 5, dt);
    super.fight(dt);
    const dx = this.x - this.homeX, dz = this.z - this.homeZ, l = Math.hypot(dx, dz), far = this.reach - 0.5;
    if (l > far) { // cú lao dừng ở mép bãi, không văng ra ngoài vòng đá
      this.rush = null;
      moveCircle(g.dungeon, this, dx * (far / l - 1), dz * (far / l - 1));
    }
  }

  chooseAttack(t, d) {
    const g = this.game, k = this.phase === 2 ? 0.9 : 1;
    this.target = null;
    this.yaw = yawTo(this, t);
    if (this.mist) { // trong sương bà chỉ còn hai đòn, thưa hơn để người chơi kịp đi thắp đèn
      this.last = this.last === 'lunge' ? 'anchors' : 'lunge';
      this[this.last](t, 1);
      this.next = g.time + this.act.windup + this.act.recover + MIST.last;
      return;
    }
    if (this.beats >= CHAIN) {
      if (this.done) return this.exhaust(1.6);
      this.done = true;
      this.last = this.rite = this.rite === 'dock' ? 'fog' : 'dock';
    } else {
      this.beats++;
      const options = d < 8 ? ['cut', 'cut', 'anchors', 'lunge'] : ['lunge', 'anchors'];
      if (this.phase === 2) options.push('boarding');
      this.last = g.rng.pick(options.filter((o) => o !== this.last));
    }
    this[this.last](t, k);
    this.next = g.time + this.act.windup + this.act.recover + 0.7 * k * this.pause;
  }

  // ---- Tàu vào bến: bãi chia bốn luồng, ba luồng có tàu. Luồng trống luôn kề luồng người chơi đang đứng.
  dock(t, k) {
    const g = this.game, n = this.phase === 2 ? 3 : 2, every = DOCK.warn * k + DOCK.pass; // đợt trước chạy hết mới báo đợt sau, vạch không chồng nhau
    this.perform('cast', 0.7, (n - 1) * every + DOCK.warn * k + DOCK.pass - 0.4, () => g.audio.play('shipBell', this), 'hail');
    g.audio.play('shipHorn', this);
    this.run = { left: n, hits: 0 };
    let yaw = this.yaw + g.rng.pick([-1, 1]) * Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const way = yaw;
      yaw += g.rng.pick([-1, 1]) * Math.PI / 2;
      g.combat.after(i * every, () => this.fleet(way, DOCK.warn * k), this);
    }
  }

  // Hệ trục của một đợt tàu: `along` theo hướng tàu chạy, `lane` số luồng (luồng mép kéo dài ra ngoài bãi).
  laneOf(w, e) {
    const dx = e.x - this.homeX, dz = e.z - this.homeZ, across = dx * w.cos - dz * w.sin, wide = (2 * w.far) / DOCK.lanes;
    return { along: dx * w.sin + dz * w.cos, lane: Math.max(0, Math.min(DOCK.lanes - 1, Math.floor((across + w.far) / wide))), across, wide };
  }

  // Mép luồng trống nới thêm một chút: người đứng chạm vạch thì tha.
  spared(w, e) {
    const { across, wide, lane } = this.laneOf(w, e);
    return lane === w.free || Math.abs(across + w.far - (w.free + 0.5) * wide) < wide / 2 + e.r * 0.5;
  }

  fleet(yaw, warn) {
    const g = this.game, w = { yaw, sin: Math.sin(yaw), cos: Math.cos(yaw), far: this.reach, at: g.time + warn, seen: new Set() }, { lane, wide } = this.laneOf(w, g.player);
    w.free = lane === 0 ? 1 : lane === DOCK.lanes - 1 ? lane - 1 : lane + g.rng.pick([-1, 1]);
    this.ships.push(w);
    this.fx.lanes(this.homeX, this.homeZ, w.far, yaw, DOCK.lanes, w.free, warn, DOCK.pass);
    g.audio.play('telegraph', this);
    const run = w.far + DOCK.over;
    for (let i = 0; i < DOCK.lanes; i++) if (i !== w.free) {
      const a = (i + 0.5) * wide - w.far, x = this.homeX + w.cos * a, z = this.homeZ - w.sin * a;
      this.fx.ship(x - w.sin * run, z - w.cos * run, x + w.sin * run, z + w.cos * run, warn, DOCK.pass);
    }
    g.combat.after(warn, () => { g.audio.play('hull', this); g.camera.shake(0.7); }, this);
    if (!this.warned) g.ui.toast('Tàu đang vào! Chạy sang luồng sáng đèn.', '#ffe0a0');
    this.warned = true;
  }

  sail() {
    const g = this.game;
    for (const w of this.ships) {
      if (g.time < w.at) continue;
      const run = w.far + DOCK.over, front = -run + ((g.time - w.at) / DOCK.pass) * 2 * run;
      for (const h of g.heroes) {
        if (!h.alive || w.seen.has(h) || Math.abs(this.laneOf(w, h).along - front) > DOCK.bow || this.spared(w, h)) continue;
        w.seen.add(h);
        if (h === g.player && this.run) this.run.hits++;
        g.combat.hurtHero(h, DOCK.damage * this.power * (h.owner ? 0.5 : 1), this);
        this.spray(h, 30);
      }
    }
    if (!this.ships[0] || g.time <= this.ships[0].at + DOCK.pass) return;
    this.ships.shift();
    if (!this.run || --this.run.left > 0) return;
    // Đợt tàu cuối đã qua: tránh được cả thì bà mất đà, dính một lần thì thôi, dính nữa thì bà lấy lại sức.
    const { hits } = this.run;
    this.run = null;
    if (hits) return hits > 1 ? this.mend(DOCK.mend) : undefined;
    this.act = null;
    this.exhaust(DOCK.reward, OPEN);
  }

  // Đứng yên ở đây thì có sắp mất máu không: đang ở luồng có tàu mà tàu chưa qua.
  peril(h) {
    const g = this.game;
    for (const w of this.ships) {
      const run = w.far + DOCK.over, front = -run + ((g.time - w.at) / DOCK.pass) * 2 * run;
      if (!this.spared(w, h) && this.laneOf(w, h).along > front - DOCK.bow) return DOCK.damage;
    }
    return 0;
  }

  // ---- Sương mù: bà giảm sát thương phải chịu và lao ra từ sương. Thắp đủ ba đèn hiệu thì sương tan, bà khựng.
  fog() {
    const g = this.game;
    this.beats = CHAIN;
    this.perform('cast', 0.9, 0.9, () => {
      this.mist = { until: g.time + MIST.life, view: this.fx.mist(this.homeX, this.homeZ, this.reach + 7, MIST.life + 0.4) };
      this.vulnerable = MIST.armor;
      g.audio.play('shipHorn', this);
      this.spray(this, 60);
      g.ui.toast('Sương lên! Đứng cạnh từng đèn hiệu ở mép bãi để thắp, đủ ba đèn trước khi tàu nã pháo!', '#ffe0a0', undefined, 'đèn');
    }, 'fog');
  }

  // Cho người chơi máy biết phải đi đâu: giữa luồng trống khi tàu đang vào, ngọn đèn chưa thắp gần nhất khi có sương.
  errand(e) {
    const [w] = this.ships;
    if (w) {
      const { across, wide } = this.laneOf(w, e), need = (w.free + 0.5) * wide - w.far - across;
      return Math.abs(need) > wide * 0.25 ? { x: e.x + w.cos * need, z: e.z - w.sin * need } : null;
    }
    if (!this.mist) return null;
    let best = null;
    for (const l of this.lamps) if (!l.lit && (!best || Math.hypot(l.x - e.x, l.z - e.z) < Math.hypot(best.x - e.x, best.z - e.z))) best = l;
    return best && Math.hypot(best.x - e.x, best.z - e.z) > MIST.near * 0.6 ? best : null;
  }

  lampwork(dt) {
    const { mist: m, game: g } = this, p = g.player;
    if (!m) return;
    this.fx.clearing(m.view, p.x, p.z);
    let lit = 0;
    for (const [i, l] of this.lamps.entries()) {
      if (!l.lit) {
        l.k = Math.max(0, l.k + (Math.hypot(p.x - l.x, p.z - l.z) < MIST.near + p.r ? dt / MIST.light : -dt * 0.5));
        if (l.k >= 1) {
          l.lit = true;
          g.audio.play('beacon', l);
          g.lighting.flash(l.x, 3.4, l.z, LAMP, 130, 0.8);
          g.effects.shockwave(l.x, l.z, { radius: 5, color: LAMP, duration: 0.6 });
        }
      }
      if (l.lit) lit++;
      this.fx.kindle(l.view, l.k, l.lit, m.view, i, l.x, l.z);
    }
    if (lit === this.lamps.length) return this.guided();
    if (g.time > m.until) { this.lift(false); this.barrage(this.lamps.length - lit); }
  }

  lift(lit) {
    this.fx.drop(this.mist.view);
    this.mist = null;
    this.vulnerable = 1;
    if (lit) return;
    // Hết sương mà chưa thắp đủ: đèn tắt lại, trận đi tiếp với khoảng hở ngắn thường lệ.
    for (const [i, l] of this.lamps.entries()) { Object.assign(l, { k: 0, lit: false }); this.fx.kindle(l.view, 0, false, null, i, l.x, l.z); }
  }

  // Tàu ngoài khơi không thấy bến nên nã pháo: thiếu bao nhiêu đèn là bấy nhiêu loạt.
  barrage(n) {
    const g = this.game;
    g.audio.play('shipHorn', this);
    g.ui.toast(`Còn ${n} đèn chưa thắp: tàu nã pháo vào bến, Vorr hồi máu!`, '#ff8a6a');
    this.mend(MIST.mend * n);
    this.fed ||= n === this.lamps.length;
    for (let i = 0; i < n; i++) g.combat.after(0.35 + i * 0.4, () => {
      for (const h of g.heroes) if (h.alive && this.contains(h)) this.smite(h, MIST.gun);
      for (let k = 0; k < 4; k++) {
        const a = i * 2 + k * 1.571, r = k ? 3 + k : 0, x = g.player.x + Math.sin(a) * r, z = g.player.z + Math.cos(a) * r;
        g.effects.shockwave(x, z, { radius: 4, color: LAMP, duration: 0.4 });
        g.particles.emit({ x, y: 0.4, z, count: 40, color: 0xffb060, color2: 0x2a1408, radius: 0.8, spread: 0.9, speed: 9, up: 4, gravity: 11, size: 0.32, life: 0.9 });
      }
      g.audio.play('explosion', g.player);
      g.camera.shake(0.7);
    }, this);
  }

  guided() {
    const g = this.game;
    g.combat.cancelOwner(this);
    this.act = this.rush = null;
    this.lift(true);
    g.lighting.flash(this.x, 4, this.z, LAMP, 200, 1);
    g.effects.shockwave(this.x, this.z, { radius: 14, color: LAMP, duration: 1 });
    g.audio.play('shipHorn', this);
    g.combat.hitStop(0.1, true);
    g.ui.toast('Đèn bến đã sáng! Vorr khựng lại!', '#6affc8');
    this.exhaust(MIST.reward, OPEN);
    g.combat.after(MIST.reward, () => { for (const [i, l] of this.lamps.entries()) { Object.assign(l, { k: 0, lit: false }); this.fx.kindle(l.view, 0, false, null, i, l.x, l.z); } }, this);
  }

  // ---- Kiếm cong: hai nhát; pha hai thêm nhát bổ. Mỗi nhát quay lại nhìn mục tiêu rồi mới báo vùng.
  cut(t, k) {
    const g = this.game, first = 0.85 * k, more = this.phase === 2 ? ['back', 'slash', 'cleave'] : ['back'], beat = 0.74;
    const blow = (clip, wait) => {
      const { x, z, yaw } = this, last = clip === 'cleave', shape = last ? { type: 'line', x, z, yaw, length: 9.5, width: 3.2 } : { type: 'cone', x, z, yaw, radius: 6.8, arc: 2.2 };
      g.combat.strike(shape, wait, (last ? 44 : 30) * this.power, this, () => {
        if (last) {
          for (let r = 1.5; r < 9.5; r += 1.6) this.spray({ x: x + Math.sin(yaw) * r, z: z + Math.cos(yaw) * r }, 9);
          g.audio.play('anchor', shape);
          g.camera.shake(0.6);
          return;
        }
        g.effects.slash(x, z, yaw, { radius: 6.8, arc: clip === 'back' ? -2.2 : 2.2, color: FOAM, duration: 0.32 });
        g.audio.play('slash2', shape);
        g.camera.shake(0.3);
      });
    };
    blow('slash', first);
    this.perform('attack', first, 0.3 + more.length * beat + 0.35, null, 'slash');
    more.forEach((clip, i) => g.combat.after(first + 0.12 + i * beat, () => {
      this.yaw = yawTo(this, g.player);
      const wait = clip === 'cleave' ? beat + 0.22 : beat - 0.12;
      blow(clip, wait);
      this.act = { ...this.act, clip, windup: wait, recover: 0.3 + (more.length - 1 - i) * beat + (clip === 'cleave' ? 0.25 : 0.1), time: 0, fired: true, fn: null };
    }, this));
  }

  lunge(t, k) {
    const g = this.game, length = 12, delay = 0.95 * k;
    g.combat.strike({ type: 'line', x: this.x, z: this.z, yaw: this.yaw, length, width: 2.8 }, delay, 40 * this.power, this, () => {
      this.rush = { speed: (length - 1.5) / 0.26, time: 0.26 };
      g.audio.play('slash3', this);
      g.audio.play('splash', this);
      g.camera.shake(0.5);
    });
    this.perform('attack', delay, 0.75 * k, null, 'lunge');
  }

  // ---- Thả neo: neo rơi vào chỗ vừa đứng, cứ đi tiếp là thoát.
  anchors(t, k) {
    const g = this.game, n = 3 + this.phase, warn = 1 * k;
    this.perform('cast', 0.6 * k, n * 0.36 + 0.4, null, 'toll');
    g.audio.play('shipBell', this);
    for (let i = 0; i < n; i++) g.combat.after(0.3 + i * 0.36, () => {
      const { x, z } = g.player;
      this.fx.anchor(x, z, warn);
      g.combat.strike({ type: 'circle', x, z, radius: 2.1 }, warn, 28 * this.power, this, () => {
        g.effects.shockwave(x, z, { radius: 2.9, color: this.def.color, duration: 0.35 });
        g.audio.play('anchor', { x, z, volume: 0.7 });
        g.camera.shake(0.25);
        this.spray({ x, z }, 14);
      }, i > 0);
    }, this);
  }

  // ---- Thủy thủ đoàn: năm bóng dàn hàng ở mép bãi rồi xông qua. Giữa hai người luôn đủ chỗ đứng.
  boarding(t, k) {
    const g = this.game, far = this.reach - 0.6, yaw = yawTo({ x: this.homeX, z: this.homeZ }, g.player) + g.rng.pick([-1, 1]) * Math.PI / 2, sin = Math.sin(yaw), cos = Math.cos(yaw), warn = CREW.warn * k;
    this.perform('cast', 0.7, warn - 0.2, null, 'hail');
    g.audio.play('shipBell', this);
    this.crew.forEach((s, i) => {
      if (s.alive) s.vanish();
      const a = (i - (CREW.count - 1) / 2) * CREW.apart, from = Math.sqrt(Math.max(1, far * far - a * a)), x = this.homeX + cos * a - sin * from, z = this.homeZ - sin * a - cos * from, length = 2 * from + 1;
      s.rise(x, z, yaw);
      this.spray(s, 12);
      // Vùng đỏ thuộc về từng người: hạ người nào thì vệt của người ấy tắt.
      g.combat.strike({ type: 'line', x, z, yaw, length, width: CREW.width }, warn, CREW.damage * this.power, s, () => {
        s.go = length / 0.5;
        if (i === 2) { g.audio.play('surge', this); g.camera.shake(0.45); }
        for (let r = 1; r < length; r += 4) this.spray({ x: x + sin * r, z: z + cos * r }, 6);
      }, i > 0);
      g.combat.after(warn + 0.5, () => s.vanish(), s);
    });
    this.brood.length = 0;
    this.brood.push(...this.crew);
  }

  muster(dt) {
    for (const s of this.crew) s.update(dt);
  }

  // Bà buông kiếm, giơ đèn lên; ba đèn bến tự sáng và ngoài khơi có tiếng còi đáp lại.
  die() {
    super.die();
    const g = this.game, { x, z } = this;
    this.lamps.forEach((l, i) => g.combat.after(0.9 + i * 0.45, () => {
      Object.assign(l, { k: 1, lit: true });
      this.fx.kindle(l.view, 1, true, null, i, l.x, l.z);
      g.audio.play('beacon', l);
      g.lighting.flash(l.x, 3.4, l.z, LAMP, 130, 0.9);
    }));
    g.combat.after(2.6, () => {
      g.audio.play('shipHorn', { x, z, volume: 0.8 });
      g.lighting.flash(x, 4, z, LAMP, 220, 1.6);
      g.effects.shockwave(x, z, { radius: 17, color: LAMP, duration: 1.5 });
    });
    for (let i = 0; i < 14; i++) g.combat.after(2.6 + i * 0.16, () => g.particles.emit({ x, y: 0.4, z, count: 10, color: LAMP, color2: 0x6a4210, radius: 2, spread: 0.2, dir: [0, 1, 0], speed: 2.2, gravity: -1.1, drag: 0.6, size: 0.2, life: 2.8 }));
  }
}
