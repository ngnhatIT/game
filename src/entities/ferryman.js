import { BossCore, OPEN } from './boss.js';
import { inShape } from '../combat/shapes.js';
import { yawTo } from './actor.js';
import { canStand, moveCircle, nearestFree } from '../world/pathfinding.js';

const TAU = Math.PI * 2, CHAIN = 4;
const PAPER = 0xffc27a, WATER = 0x8fd8cf, DEEP = 0x0b2f36;
export const COUNT = { seats: 5, first: 2.5, faster: 0.9, last: 1.7, r: 1.5, damage: 0.23, stride: 5.6, reward: 4, mend: 0.07 }; // `damage`: phần máu tối đa mất mỗi nhịp lỡ; // `stride`: m/s cần để đi từ chỗ trống này sang chỗ trống kế, chậm hơn người chạy
export const FARE = { coins: 3, r: 1.2, reward: 7 };
export const TIDE = { warn: 1.55, every: 1.45, damage: 42 };
export const HAUL = { time: 3.4, pull: 3.6, r: 4.4, damage: 0.25, reward: 5, mend: 0.2 }; // `pull` chậm bằng nửa người chạy: đi ngược dòng là thoát
const PHASE2 = { title: 'NƯỚC LÊN', sub: 'Đò kéo dây. Đi ngược dòng!', text: 'Người Lái Đò: Khách đứng xa quá. Để ta kéo đò lại gần.' };

export const FERRYMAN = {
  type: 'ferryman', name: 'Người Lái Đò', radius: 0.9, tier: 5.5, rank: 5.5, hp: 6600, late: 1, debut: { hp: 3.9, power: 1.8 }, leash: 25, color: 0x7fd6cc, dying: 5.4,
  phases: [0.5], rules: { 2: 'Ngồi đúng chỗ sáng đèn mỗi tiếng sào. Đò kéo thì chạy ngược dòng!' }, ward: 0.55, title: 'NGƯỜI LÁI ĐÒ', sub: 'Mỗi tiếng sào gõ, phải ngồi đúng chỗ trống sáng đèn', hint: 'Đủ tiền đò! Ông ngừng đếm, dồn sát thương ngay!',
  aggro: 'Người Lái Đò: Còn một chỗ.', fall: 'Người Lái Đò gác sào ngồi xuống. Ngoài sông không còn ai đếm nữa.',
};

// Bài học: chỗ trống là chỗ của mình. Ghế có người là chết, ghế trống sáng đèn là sống; đủ ba đồng thì khỏi phải ngồi.
export class Ferryman extends BossCore {
  constructor(game, rig, fx) {
    super(game, rig, FERRYMAN);
    this.fx = fx;
    this.tally = null; // lượt đếm đang diễn ra
    this.coins = [];
    this.pull = null;
  }

  get pace() { return this.phase === 2 ? 3.3 : 2.7; }
  // Bán kính dùng được của bãi, phòng chữ nhật thì lấy cạnh ngắn.
  get reach() { return Math.min(13, this.room.radius ?? Math.min(this.room.w, this.room.h) - 2); }

  tidy() {
    this.coins.length = 0;
    this.tally = this.pull = null;
    this.fx.clear();
    // Con đò đậu sẵn ở mép bắc của bãi, giữa cột góc và chậu lửa, kể cả khi ông còn đứng yên.
    const far = this.reach - 1.6, a = Math.PI * 1.13, at = nearestFree(this.game.dungeon, this.homeX + Math.sin(a) * far, this.homeZ + Math.cos(a) * far);
    this.dock = { x: at.x, z: at.z };
    this.fx.boat(at.x, at.z, a + Math.PI / 2);
  }

  reset() {
    this.done = false;
    this.rite = '';
    super.reset();
  }

  recover() {
    super.recover();
    if (this.phase === 2) this.rig.setGlow(1.5);
  }

  // Không gầm: ông gõ sào ba tiếng, mỗi tiếng một ngọn đèn giấy trên sông sáng lên.
  engage() {
    const g = this.game, { title, sub, aggro } = this.def;
    this.engaged = true;
    this.next = g.time + 3;
    this.callAt = g.time + 12;
    this.beats = CHAIN; // lượt đếm đầu tới ngay để ai cũng kịp thấy bài học
    this.yaw = yawTo(this, g.player);
    for (let i = 0; i < 3; i++) g.combat.after(0.2 + i * 0.75, () => {
      const a = this.yaw + (i - 1) * 0.9, x = this.homeX + Math.sin(a) * 6, z = this.homeZ + Math.cos(a) * 6;
      this.perform('cast', 0.18, 0.5, null, 'count');
      g.audio.play('poleKnock', this);
      g.camera.shake(0.15 + i * 0.12);
      g.effects.shockwave(this.x, this.z, { radius: 4 + i * 3.5, color: WATER, duration: 0.9 });
      this.fx.floater(x, z, 5);
      this.wet({ x, z }, 14);
    }, this);
    g.combat.after(2.1, () => g.audio.play('surge', this), this);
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
    this.beats = CHAIN; // mở pha bằng ngay chiêu kéo đò
    this.done = false;
    this.rite = 'count';
    this.invulnerable = true;
    this.recover();
    g.ui.banner(PHASE2.title, PHASE2.sub);
    g.ui.chat.event('bossPhase', { text: PHASE2.text });
    this.perform('spin', 1.1, 0.9, () => {
      g.audio.play('surge', this);
      g.camera.shake(0.7);
      g.lighting.flash(this.x, 4, this.z, this.def.color, 160, 1);
      g.effects.shockwave(this.x, this.z, { radius: 13, color: this.def.color, duration: 1.1 });
      this.wet(this, 90);
    }, 'roar');
    g.combat.after(1.9, () => { this.invulnerable = false; }, this);
    this.next = g.time + 2.2;
  }

  exhaust(seconds, vulnerable) {
    this.done = false;
    super.exhaust(seconds, vulnerable);
  }

  wet({ x, z }, count) {
    this.game.particles.emit({ x, y: 0.3, z, count, color: WATER, color2: DEEP, radius: 1, spread: 0.7, dir: [0, 1, 0], speed: 6, gravity: 9, drag: 1.2, size: 0.24, life: 0.9 });
  }

  fight(dt) {
    this.reckon();
    this.collect();
    this.tow(dt);
    super.fight(dt);
  }

  chooseAttack(t, d) {
    const g = this.game, k = this.phase === 2 ? 0.9 : 1;
    this.target = null;
    this.yaw = yawTo(this, t);
    if (this.beats >= CHAIN) {
      if (this.done) return this.exhaust(1.6);
      this.done = true;
      this.last = this.rite = this.phase === 2 && this.rite === 'count' ? 'haul' : 'count';
    } else {
      this.beats++;
      const options = ['tide', 'lanterns', 'slam'];
      if (d < 8) options.push('sweep', 'sweep');
      this.last = g.rng.pick(options.filter((o) => o !== this.last));
    }
    this[this.last](t, k);
    this.next = g.time + this.act.windup + this.act.recover + 0.75 * k * this.pause;
  }

  // ---- Đếm: mỗi lượt năm chỗ ngồi hiện lên, bốn chỗ có người. Sào gõ xuống, ai không ngồi ở chỗ trống thì chìm.
  count() {
    const g = this.game, n = this.phase === 2 ? 5 : 4;
    let total = COUNT.first;
    for (let i = 1, gap = COUNT.first; i < n; i++) total += gap = Math.max(COUNT.last, gap * COUNT.faster);
    this.tally = { missed: 0, left: n, gap: COUNT.first, from: g.time, at: g.time + COUNT.first, seat: { x: g.player.x, z: g.player.z }, seats: [] };
    this.perform('cast', 0.5, total + 0.2, null, 'count');
    this.seat();
    const turn = g.rng.range(0, TAU);
    for (let i = 0; i < FARE.coins; i++) {
      const at = this.spot(turn + (i / FARE.coins) * TAU, this.reach * 0.62);
      this.coins.push({ ...at, taken: false, view: this.fx.coin(at.x, at.z) });
    }
    g.ui.toast('Ngồi vào chỗ trống sáng đèn trước mỗi tiếng sào. Đủ ba đồng xu thì khỏi phải đếm.', '#ffe0a0', undefined, 'ghế');
  }

  // Chỗ đứng được gần nhất trong bãi, cách cột và chậu lửa một quãng.
  spot(a, far) {
    const { dungeon } = this.game;
    for (let r = far; r > 0; r -= 0.7) for (const s of [0, 0.35, -0.35]) {
      const x = this.homeX + Math.sin(a + s) * r, z = this.homeZ + Math.cos(a + s) * r;
      if (canStand(dungeon, x, z, 1)) return { x, z };
    }
    return { x: this.homeX, z: this.homeZ };
  }

  seat() {
    const g = this.game, c = this.tally, from = c.seat, room = c.gap * COUNT.stride, far = this.reach * 0.72, all = [];
    // Chỗ trống luôn trong tầm chạy từ chỗ trống trước, nhưng đủ xa để phải đi.
    let free = null;
    for (let i = 0; i < 24 && !free; i++) {
      const at = this.spot(g.rng.range(0, TAU), far * Math.sqrt(g.rng.range(0.1, 1))), d = Math.hypot(at.x - from.x, at.z - from.z);
      if (d > 4 && d < room - 1) free = at;
    }
    free ??= { x: this.homeX + (from.x - this.homeX) * 0.3, z: this.homeZ + (from.z - this.homeZ) * 0.3 };
    all.push(free);
    for (let i = 0; i < 60 && all.length < COUNT.seats; i++) {
      const at = this.spot(g.rng.range(0, TAU), far * Math.sqrt(g.rng.range(0.05, 1)));
      if (all.every((s) => Math.hypot(s.x - at.x, s.z - at.z) > COUNT.r * 2.3)) all.push(at);
    }
    c.seat = free;
    c.seats = all.map((s, i) => ({ ...s, view: this.fx.seat(s.x, s.z, COUNT.r, i === 0, c.gap) }));
  }

  reckon() {
    const { tally: c, game: g } = this;
    if (!c || g.time < c.at) return;
    g.audio.play('poleKnock', this);
    g.camera.shake(0.3);
    this.act = { ...(this.act ?? { state: 'cast', fn: null, fired: true }), clip: 'count', windup: 0.45, time: 0.4, recover: Math.max(0.3, (c.left - 1) * c.gap), fired: true };
    for (const h of g.heroes) if (h.alive && Math.hypot(h.x - c.seat.x, h.z - c.seat.z) > COUNT.r + h.r * 0.4 && Math.hypot(h.x - this.homeX, h.z - this.homeZ) < this.def.leash) {
      this.smite(h, COUNT.damage);
      if (h === g.player) { c.missed++; this.mend(COUNT.mend); }
      this.wet(h, 24);
    }
    g.effects.shockwave(c.seat.x, c.seat.z, { radius: COUNT.r + 0.8, color: PAPER, duration: 0.4 });
    for (const s of c.seats) this.fx.drop(s.view);
    if (--c.left <= 0) {
      this.hush();
      if (c.missed) return void g.ui.toast('Lỡ nhịp ngồi: Người Lái Đò hồi máu!', '#ff8a6a');
      this.act = null; // đủ khách cả chuyến: ông nghỉ sào
      return this.exhaust(COUNT.reward, OPEN);
    }
    c.gap = Math.max(COUNT.last, c.gap * COUNT.faster);
    c.at = g.time + c.gap;
    this.seat();
  }

  hush() {
    for (const s of this.tally?.seats ?? []) this.fx.drop(s.view);
    for (const c of this.coins) this.fx.drop(c.view);
    this.coins.length = 0;
    this.tally = null;
  }

  collect() {
    const g = this.game, p = g.player;
    if (!this.coins.length || !p.alive) return;
    let got = 0;
    for (const c of this.coins) {
      if (!c.taken && Math.hypot(p.x - c.x, p.z - c.z) < FARE.r + p.r) {
        c.taken = true;
        this.fx.drop(c.view);
        g.audio.play('coin', c);
        g.particles.emit({ x: c.x, y: 0.8, z: c.z, count: 16, color: PAPER, color2: 0x6a3a10, radius: 0.3, spread: 1, speed: 3.4, gravity: 3, size: 0.18, life: 0.7 });
      }
      if (c.taken) got++;
    }
    if (got === FARE.coins) this.paid();
  }

  // Đủ tiền đò: ông thôi đếm, khuỵu xuống nhìn mấy đồng xu.
  paid() {
    const g = this.game;
    this.hush();
    g.combat.cancelOwner(this);
    this.act = null;
    g.lighting.flash(this.x, 4, this.z, PAPER, 170, 0.8);
    g.effects.shockwave(this.x, this.z, { radius: 9, color: PAPER, duration: 0.8 });
    g.combat.hitStop(0.1, true);
    g.ui.toast('Đủ tiền đò! Ông ngừng đếm!', '#6affc8');
    this.exhaust(FARE.reward, OPEN);
  }

  // Đứng yên ở đây thì có sắp mất máu không: đang đếm mà chưa ngồi vào chỗ trống, hoặc đứng cạnh đò lúc dây sắp hết.
  peril(h) {
    const { tally: c, pull } = this;
    if (c && Math.hypot(h.x - c.seat.x, h.z - c.seat.z) > COUNT.r - 0.3) return COUNT.damage;
    return pull && Math.hypot(h.x - this.dock.x, h.z - this.dock.z) < HAUL.r + 3 ? HAUL.damage : 0;
  }

  // Còn dư thời gian trước tiếng gõ thì đi nhặt xu, rồi vẫn kịp về chỗ trống; không kịp nữa thì về ngồi.
  errand(e) {
    const { tally: c, game: g } = this;
    if (!c) return null;
    let best = null, near = Infinity;
    for (const o of this.coins) {
      const d = Math.hypot(o.x - e.x, o.z - e.z), back = Math.hypot(o.x - c.seat.x, o.z - c.seat.z);
      if (!o.taken && d < near && (d + back) / 6 + 0.35 < c.at - g.time) { best = o; near = d; }
    }
    return best ?? (Math.hypot(c.seat.x - e.x, c.seat.z - e.z) > COUNT.r * 0.6 ? c.seat : null);
  }

  // ---- Nước dâng: nửa bãi này rồi nửa bãi kia. Pha hai thêm một lượt cắt ngang.
  tide(t, k) {
    const g = this.game, n = this.phase === 2 ? 3 : 2, x = this.homeX, z = this.homeZ, warn = TIDE.warn * k, every = TIDE.every * k;
    let yaw = yawTo({ x, z }, g.player);
    this.perform('spin', warn, (n - 1) * every + 0.4, null, 'wave');
    for (let i = 0; i < n; i++) {
      const way = yaw;
      yaw += i === 1 ? Math.PI / 2 : Math.PI;
      g.combat.after(i * every, () => {
        this.fx.river(x, z, this.reach, way, warn);
        g.combat.strike({ type: 'cone', x, z, yaw: way, radius: this.reach, arc: Math.PI }, warn, TIDE.damage * this.power, this, () => {
          g.audio.play('surge', { x: x + Math.sin(way) * 5, z: z + Math.cos(way) * 5 });
          g.camera.shake(0.45);
          for (let a = -1.3; a < 1.4; a += 0.45) for (const r of [4, 8, 11]) this.wet({ x: x + Math.sin(way + a) * r, z: z + Math.cos(way + a) * r }, 7);
        });
      }, this);
    }
  }

  // ---- Đèn giấy: hai vòng đèn trôi chậm ra ngoài, giữa hai ngọn luôn có lối.
  lanterns(t, k) {
    const g = this.game, rings = this.phase + 1, n = 11;
    this.perform('cast', 0.75 * k, 0.4 + rings * 0.55, null, 'roar');
    g.audio.play('charge', this);
    for (let w = 0; w < rings; w++) g.combat.after(0.75 * k + w * 0.55, () => {
      for (let i = 0; i < n; i++) g.projectiles.fire({ x: this.x, z: this.z, y: 1, yaw: this.yaw + ((i + (w % 2) / 2 + 0.5) / n) * TAU, speed: 5.4, color: PAPER, size: 0.44, damage: 17 * this.power, owner: this, life: 4.2 });
      g.audio.play('shoot', this);
    }, this);
  }

  sweep(t, k) {
    const g = this.game, delay = 0.95 * k, shape = { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius: 8, arc: 2.5 };
    g.combat.strike(shape, delay, 38 * this.power, this, () => {
      g.effects.slash(shape.x, shape.z, shape.yaw, { radius: 8, arc: 2.5, color: PAPER, duration: 0.4 });
      for (let a = -1.1; a < 1.2; a += 0.37) this.wet({ x: shape.x + Math.sin(shape.yaw + a) * 6, z: shape.z + Math.cos(shape.yaw + a) * 6 }, 6);
      g.audio.play('slash3', shape);
      g.camera.shake(0.4);
    });
    this.perform('attack', delay, 0.7 * k, null, 'sweep');
  }

  // ---- Bổ sào: một vạch dài trước mặt, nước rẽ sang hai bên thành vạch ngang ngay sau đó.
  slam(t, k) {
    const g = this.game, delay = 1.05 * k, { x, z, yaw } = this, far = Math.min(9, Math.max(4, Math.hypot(t.x - x, t.z - z)));
    g.combat.strike({ type: 'line', x, z, yaw, length: 14, width: 2.8 }, delay, 42 * this.power, this, () => {
      for (let r = 1.5; r < 14; r += 1.8) this.wet({ x: x + Math.sin(yaw) * r, z: z + Math.cos(yaw) * r }, 9);
      g.audio.play('slam', { x, z });
      g.camera.shake(0.55);
      const cx = x + Math.sin(yaw) * far, cz = z + Math.cos(yaw) * far, across = yaw + Math.PI / 2;
      g.combat.strike({ type: 'line', x: cx - Math.sin(across) * 9, z: cz - Math.cos(across) * 9, yaw: across, length: 18, width: 2.8 }, 0.85, 32 * this.power, this, () => {
        for (let r = -8; r < 9; r += 1.8) this.wet({ x: cx + Math.sin(across) * r, z: cz + Math.cos(across) * r }, 7);
        g.audio.play('splash', { x: cx, z: cz });
      });
    });
    this.perform('attack', delay, 1.1 * k, null, 'slam');
  }

  // ---- Kéo đò: dây kéo mọi người về phía con đò; hết dây ai còn đứng cạnh đò thì bị nước dìm.
  haul(t, k) {
    const g = this.game, lead = 0.8 * k, { x, z } = this.dock;
    this.perform('cast', lead, HAUL.time + 0.3, () => {
      this.pull = { until: g.time + HAUL.time, view: this.fx.rope(x, z, HAUL.time) };
      g.audio.play('hull', this.dock);
      const pit = { type: 'circle', x, z, radius: HAUL.r };
      g.combat.strike(pit, HAUL.time, 0, this, () => {
        const caught = g.heroes.filter((h) => h.alive && inShape(pit, h.x, h.z, h.r * 0.6));
        for (const h of caught) this.smite(h, HAUL.damage);
        if (caught.includes(g.player)) this.mend(HAUL.mend);
        else g.combat.after(0.1, () => { this.act = null; this.exhaust(HAUL.reward, OPEN); }, this);
        g.audio.play('surge', { x, z });
        g.camera.shake(0.7);
        g.effects.shockwave(x, z, { radius: HAUL.r + 1.5, color: WATER, duration: 0.6 });
        this.wet({ x, z }, 60);
      });
      // Vừa ngược dòng vừa lách đèn: đèn thả từ phía đò nên ai chạy ngược là chạy cùng chiều với đèn.
      for (const at of [0.7, 1.7]) g.combat.after(at, () => {
        const yaw = yawTo(this.dock, g.player);
        for (let i = -2; i < 3; i++) g.projectiles.fire({ x, z, y: 1, yaw: yaw + i * 0.4 + 0.2, speed: 5.4, color: PAPER, size: 0.44, damage: 15 * this.power, owner: this, life: 4 });
      }, this);
    }, 'haul');
    g.ui.toast('Đò kéo khách lại. Chạy ngược dòng!', '#ffe0a0', undefined, 'kéo');
  }

  tow(dt) {
    const { pull, game: g } = this;
    if (!pull) return;
    if (g.time >= pull.until) { this.pull = null; return; }
    for (const h of g.heroes) {
      const dx = this.dock.x - h.x, dz = this.dock.z - h.z, l = Math.hypot(dx, dz);
      if (h.alive && !h.owner && l > 1.5 && l < 30) moveCircle(g.dungeon, h, (dx / l) * HAUL.pull * dt, (dz / l) * HAUL.pull * dt);
    }
  }

  // Ông không chết: gõ một tiếng cuối, nhìn quanh rồi ngồi xuống. Không nổ, không gầm, chỉ có nước lặng dần.
  die() {
    const g = this.game, { x, z } = this;
    this.alive = this.engaged = false;
    this.deadFor = this.hp = 0;
    this.act = null;
    this.recover();
    g.combat.cancelOwner(this);
    this.tidy();
    g.monsters.clearSummons();
    g.projectiles.clear();
    Object.assign(this.anim, { state: 'dead', clip: null, t: 0 });
    g.combat.hitStop(0.35, true);
    g.audio.setMusic('victory');
    g.combat.after(0.85, () => {
      g.audio.play('poleKnock', { x, z });
      g.effects.shockwave(x, z, { radius: 17, color: WATER, duration: 2.4 });
    });
    // Một chỗ trống sáng lên cạnh ông, lần này không có ai đếm.
    g.combat.after(4.2, () => {
      const at = nearestFree(g.dungeon, x + Math.sin(this.yaw) * 2.6, z + Math.cos(this.yaw) * 2.6);
      this.fx.light(at.x, at.z, 1.8, 14);
      g.audio.play('coin', at);
    });
    for (let i = 0; i < 9; i++) g.combat.after(1.4 + i * 0.4, () => {
      const a = i * 2.4, r = 3 + (i % 4) * 2;
      this.fx.floater(x + Math.sin(a) * r, z + Math.cos(a) * r, 11 - i * 0.4);
    });
    this.onDeath?.(this);
    g.ui.chat.event('bossDead', { text: this.def.fall });
    g.combat.after(14, () => g.audio.setMusic('explore'));
  }
}
