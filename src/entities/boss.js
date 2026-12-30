import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { menace, roomLevel } from './monsters.js';
import { canStand, moveCircle, nearestFree } from '../world/pathfinding.js';
import { CELL } from '../core/config.js';
import { toWorld } from '../world/dungeon.js';
import { box, cyl, Kit, makeMaterial, mat, ring } from './models/kit.js';
import { Mesh } from 'three';
import { Nail } from '../rpg/nail.js';

const SPEED = 3.6;
// Phần cộng vào boss khi vòng dữ hết mức; `call` là số quân kéo tới mỗi `every` giây: thêm sức ép, và nuôi các lối chơi cần xác.
const DIRE = { hp: 0.8, power: 0.55, haste: 0.35, call: 6, every: 12 };
export const OPEN = 2.2; // làm đúng luật của trùm thì nó gục và ăn đòn gấp chừng này
const CHAIN = 4; // số đòn liền nhau trước khi kiệt sức
const WHEEL = { arms: 4, steps: 9, gap: 0.42, warn: 0.85, length: 15, width: 1.9 };

/** Lần gặp đầu trong truyện: đồ rơi ở vùng Hồi Hai mạnh hơn hẳn vòng đang chơi, không nhân thêm thì boss gục trước khi kịp ra hết đòn. Hạ một lần rồi thì về số thường. */
export function debut(g, b) {
  const first = b?.def.debut;
  if (!first || g.feats?.n[`boss:${b.type}`] > (g.feats?.n[`rift:${b.type}`] ?? 0)) return b;
  b.maxHp = b.hp = Math.round((b.maxHp * first.hp) / (1 + 0.6 * Math.min(1, menace(g.zones.depth)))); // vòng sâu thì số gốc đã dày sẵn
  b.power *= first.power;
  return b;
}

// Boss đang giao chiến, null nếu không có. Mọi nơi hỏi "có đang đánh boss không" đều đi qua đây.
export function activeBoss({ boss, bosses }) {
  const b = bosses ? bosses.here : boss;
  return b?.alive && b.engaged ? b : null;
}

// Phần chung của mọi boss: bãi đấu, vào trận, bỏ trận, khoảng hở, chết. Bãi đấu là phòng chữ nhật (ô) hoặc `{cx, cz, radius}` với bán kính world.
export class BossCore extends Actor {
  // `ward`: phần sát thương lọt qua lúc người chơi chưa phá được luật riêng của trùm; `sub` là chính luật ấy, một câu.
  // def: {type, name, radius, tier: bậc gốc, rank: cấp gốc, hp: máu ở bậc gốc, leash, phases, title, sub, aggro, hint, rage, fall}
  constructor(game, rig, def) {
    super(game, rig, def.radius);
    game.scene.add(rig.group);
    this.def = def;
    this.type = def.type;
    this.name = def.name;
    this.phases = def.phases; // tỉ lệ máu chuyển pha, giảm dần; thanh máu vẽ vạch theo đây
    this.heavy = true;
    this.boss = true;
    this.armor = 40;
    this.brood = []; // vật thể đánh được do boss đẻ ra, đứng chung danh sách địch
    // Vòng xanh dưới chân: lúc này đánh thoải mái. Đỏ là né, xanh là vào.
    this.opening = game.effects.createAura(0x3dffb0, 3.4);
    rig.group.add(this.opening);
  }

  // `onDeath`: người thả boss tự lo phần thưởng, thay cho cái kết của cốt truyện.
  load(map, depth, { room = map.boss, tier = this.def.tier, onDeath = null } = {}) {
    const k = tier / this.def.tier, dire = menace(depth);
    this.map = map;
    this.room = room;
    this.onDeath = onDeath;
    this.level = roomLevel(0, depth) * this.def.rank * k;
    this.alive = true;
    this.maxHp = Math.round(this.def.hp * k * (1 + (depth - 1) * 0.35) * (1 + DIRE.hp * dire) * (1 + (this.def.late ?? 0) / depth)); // `late`: boss Hồi Hai, vòng đầu tới nơi đã mạnh hơn hẳn Hồi Một
    this.power = (1 + (depth - 1) * 0.15) * (0.64 + 0.36 * k) * (1 + DIRE.power * dire);
    this.pause = 1 - DIRE.haste * Math.min(1, dire); // quãng nghỉ giữa hai đòn
    this.escort = Math.round(DIRE.call * Math.min(1, dire));
    this.packLevel = (1.6 + (depth - 1) * 0.45) * k;
    this.reset();
  }

  get homeX() { return toWorld(this.room.cx); }
  get homeZ() { return toWorld(this.room.cz); }

  reset() {
    const g = this.game;
    g.combat.cancelOwner(this);
    this.tidy();
    this.rig.reset();
    this.hp = this.maxHp;
    this.phase = 1;
    this.engaged = false;
    this.invulnerable = false;
    this.byPlayer = false;
    this.act = this.rush = this.target = null;
    this.next = this.beats = this.tetherAt = 0;
    this.fed = false;
    this.recover();
    this.last = '';
    this.slowUntil = this.weakUntil = 0;
    this.marks = null;
    this.bled = 0;
    this.yaw = Math.PI / 4;
    Object.assign(this.anim, { state: 'idle', clip: null, t: 0 });
    this.place(this.homeX, this.homeZ);
  }

  tidy() {} // dọn vũng độc, trứng, cột than: gọi khi bỏ trận, sang pha, chết

  contains(e) {
    const r = this.room;
    if (r.radius) return Math.hypot(e.x - this.homeX, e.z - this.homeZ) < r.radius;
    return e.x > (r.x + 1) * CELL && e.x < (r.x + r.w - 1) * CELL && e.z > (r.z + 1) * CELL && e.z < (r.z + r.h - 1) * CELL;
  }

  engage() {
    const g = this.game, { title, sub, aggro, color } = this.def;
    this.engaged = true;
    this.next = g.time + 1.6;
    this.callAt = g.time + DIRE.every;
    this.perform('cast', 0.7, 0.8, () => {
      g.audio.play('roar', this);
      g.camera.shake(0.8);
      g.effects.shockwave(this.x, this.z, { radius: 9, color, duration: 0.8 });
    }, 'roar');
    g.ui.banner(title, sub);
    g.ui.chat.event('bossAggro', { text: aggro });
    g.audio.setMusic('boss');
  }

  disengage() {
    this.reset();
    this.game.monsters.clearSummons();
    this.game.projectiles.clear();
    this.game.audio.setMusic('explore');
  }

  // Sắp ra khỏi tầm thì nhắc một câu, kẻo người chơi lùi thêm vài bước là boss hồi đầy máu mà không hiểu vì sao.
  #recall() {
    const p = this.game.player, far = Math.hypot(p.x - this.homeX, p.z - this.homeZ) > this.def.leash - 6;
    if (far && !this.strayed) this.game.ui.toast(`Đi xa nữa là ${this.def.name} bỏ trận và hồi đầy máu!`, '#ffb060', undefined, 'stray');
    this.strayed = far;
  }

  // Giai đoạn đầu không có quân: boss tự rơi xác để lối chơi dùng xác không bị đói.
  bleed() {
    const bled = Math.floor((1 - this.hp / this.maxHp) * 20);
    for (; this.bled < bled; this.bled++) {
      const a = this.bled * 2.4;
      this.game.corpses?.add(this.x + Math.sin(a) * 2.6, this.z + Math.cos(a) * 2.6);
    }
  }

  /** Chưa phá được luật riêng: đòn chỉ lọt một phần. Thanh máu cũng hỏi ở đây. */
  get warded() { return this.engaged && !this.open && this.def.ward < 1; }

  /** Luật của trùm, một câu, treo dưới thanh máu suốt trận. */
  get rule() { return this.open && !this.warded ? 'Nó đã gục: dồn sát thương!' : (this.fed ? 'Da nó dày lên rồi! ' : '') + (this.def.rules?.[this.phase] ?? this.def.sub); }

  // `fed`: người chơi mặc kệ luật trọn một lượt thì da nó dày hẳn, tới lần gục kế tiếp mới thôi.
  parry(source, force) { return this.warded ? Math.max(1, Math.round(force * (this.def.ward ?? 1) * (this.fed ? 0.35 : 1))) : force; }

  // Người chơi bỏ qua luật: trùm hồi máu, nhưng không quá đầu pha đang đánh.
  mend(share) {
    const g = this.game, n = Math.round(Math.min(this.maxHp * share, this.maxHp * (this.phases[this.phase - 2] ?? 1) - this.hp));
    if (n <= 0 || !this.alive) return;
    this.hp += n;
    g.ui.damageNumber(this.x, this.rig.height + 0.6, this.z, n, 'heal', this);
    g.particles.emit({ x: this.x, y: 0.4, z: this.z, count: 60, color: this.def.color, color2: 0x14060a, radius: 1.8, spread: 0.25, dir: [0, 1, 0], speed: 5, gravity: -1, drag: 1, size: 0.3, life: 1.2 });
  }

  // Đòn phạt tính theo máu tối đa, giáp dày mấy cũng đau như nhau.
  smite(h, share) { this.game.combat.hurtHero(h, (share * (h.maxHp ?? 100) * (100 + (h.stats?.armor ?? 0)) / 100) * (h.owner ? 0.5 : 1), this); }

  // Sợi nối từ vật đang nuôi trùm về trùm, để thấy ngay phải phá cái gì.
  tether(list) {
    const g = this.game;
    if (g.time < this.tetherAt) return;
    this.tetherAt = g.time + 0.7;
    for (const e of list) g.effects.beam?.(e, this, { color: this.def.color, color2: 0x14060a, duration: 0.8, width: 0.3 });
  }

  // Trùm ngừng tay. Có `vulnerable` là khoảng hở thật nhờ phá được luật: gục xuống, lõi nguội, ăn thêm sát thương; không có thì chỉ là nghỉ lấy hơi.
  exhaust(seconds, vulnerable = 0) {
    const g = this.game;
    this.beats = 0;
    this.tiredFor = seconds;
    this.tiredUntil = g.time + seconds;
    this.next = this.tiredUntil + 0.8;
    this.open = vulnerable > 0;
    if (this.open) this.fed = false;
    this.vulnerable = vulnerable || 1;
    this.opening.visible = this.open && !this.warded; // Malgrath còn đinh thì chỉ mệt chứ hồn chưa tuột ra
    this.rig.setGlow(0.2);
    if (this.open) g.effects.shockwave(this.x, this.z, { radius: 5, color: 0x3dffb0, duration: 0.6 });
    g.particles.emit({ x: this.x, y: 2.4, z: this.z, count: 50, color: 0x8a94a0, color2: 0x14181c, blend: 'normal', radius: 1, spread: 0.6, dir: [0, 1, 0], speed: 2.5, gravity: -0.5, drag: 1, size: 0.6, life: 1.6 });
    g.audio.play('slam', this);
    if (!this.opening.visible) return;
    if (!this.hinted) g.ui.toast(this.def.hint, '#6affc8');
    this.hinted = true;
  }

  recover() {
    this.tiredUntil = 0;
    this.open = false;
    this.vulnerable = 1;
    this.opening.visible = false;
    this.rig.setGlow(1);
  }

  /** `quiet`: ngã xuống không nổ, không gầm; trận khép bằng lời. */
  die(quiet = false) {
    const g = this.game;
    this.alive = false;
    this.engaged = false;
    this.deadFor = 0;
    this.hp = 0;
    this.act = null;
    this.recover();
    g.combat.cancelOwner(this);
    this.tidy();
    g.monsters.clearSummons();
    g.projectiles.clear();
    Object.assign(this.anim, { state: 'dead', clip: null, t: 0 });
    if (quiet !== true) {
      g.combat.hitStop(0.35, true);
      g.camera.shake(1);
      g.audio.play('roar', this);
      g.audio.play('explosion', this);
      g.effects.shockwave(this.x, this.z, { radius: 16, color: 0xffb060, duration: 1.4 });
      g.particles.emit({ x: this.x, y: 2, z: this.z, count: 260, color: 0xffb060, color2: 0x501000, radius: 2, spread: 1, speed: 13, up: 5, gravity: 6, drag: 1, size: 0.35, life: 2.2 });
    }
    g.audio.setMusic('victory');
    this.onDeath ? this.onDeath(this) : this.finale();
    g.ui.chat.event('bossDead', { text: this.def.fall });
    if (this.onDeath) g.combat.after(14, () => g.audio.setMusic('explore'));
  }

  update(dt) {
    const g = this.game;
    if (!this.alive) {
      this.deadFor += dt;
      this.anim.t = Math.min(1, this.deadFor / (this.def.dying ?? 2.2));
    } else if (!this.engaged) {
      this.idle();
      if (g.player.alive && this.contains(g.player) && !g.deeds?.held?.ward) this.engage(); // đang dắt người đi ngang bãi thì nó chưa thèm để ý
    } else if (!g.player.alive || Math.hypot(g.player.x - this.homeX, g.player.z - this.homeZ) > this.def.leash) {
      this.disengage();
    } else {
      this.#recall();
      this.fight(dt);
    }
    const near = dist(this, g.player) < 42;
    this.rig.group.visible = near;
    this.syncRig();
    if (near) this.rig.update(dt, this.anim);
  }

  // Vật đặc do boss dựng (cột than, nến băng) đẩy `e` ra ngoài; không sửa bản đồ nên không ai bị nhốt.
  nudge(e, p, min) {
    const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz);
    if (l >= min) return;
    // Lệch thêm một chút theo phương ngang: đi thẳng vào giữa cột vẫn trượt vòng qua được.
    const nx = l > 0.01 ? dx / l : 1, nz = l > 0.01 ? dz / l : 0, k = Math.min(0.3, min - l);
    moveCircle(this.game.dungeon, e, (nx + nz * 0.35) * k, (nz - nx * 0.35) * k);
  }

  // Đang thở dốc thì chưa làm gì khác.
  resting() {
    const { time } = this.game;
    if (time < this.tiredUntil) {
      Object.assign(this.anim, { state: 'stun', clip: null, t: 1 - (this.tiredUntil - time) / this.tiredFor });
      return true;
    }
    if (this.tiredUntil) this.recover();
    return false;
  }

  dashOn(dt) {
    const c = this.rush, g = this.game;
    if (!c) return;
    moveCircle(g.dungeon, this, Math.sin(this.yaw) * c.speed * dt, Math.cos(this.yaw) * c.speed * dt);
    g.particles.emit({ x: this.x, y: 0.3, z: this.z, count: 6, color: 0x8a7a6a, color2: 0x1a1512, blend: 'normal', radius: 0.8, spread: 1, speed: 3, up: 2, gravity: 4, size: 0.6, life: 0.7 });
    if ((c.time -= dt) > 0) return;
    this.rush = null;
    c.end?.();
  }

  // Nhịp chung: thở, lao, diễn nốt đòn, rồi chọn đòn mới hoặc áp sát.
  fight(dt) {
    const g = this.game;
    if (g.time >= this.callAt) {
      this.callAt = g.time + DIRE.every;
      this.summonPack(this.escort);
    }
    if (this.resting()) return;
    this.dashOn(dt);
    if (this.stepAct(dt)) return;
    if (!this.target?.alive || !this.contains(this.target)) this.target = this.pickTarget();
    const t = this.target, d = dist(this, t);
    if (g.time >= this.next) return this.chooseAttack(t, d);
    if (d > this.r + 2.65) this.travel(t.x, t.z, this.pace * (g.time < this.slowUntil ? 0.7 : 1), dt);
    else {
      turn(this, yawTo(this, t), 5, dt);
      this.idle();
    }
  }

  summonPack(n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.game.monsters.summon(this.x + Math.sin(a) * 6, this.z + Math.cos(a) * 6, this.packLevel);
    }
  }

  pickTarget() {
    const allies = this.game.heroes.filter((h) => h !== this.game.player && h.alive && this.contains(h));
    return allies.length && this.game.rng.chance(0.3) ? this.game.rng.pick(allies) : this.game.player;
  }
}

const MALGRATH = {
  type: 'boss', name: 'Malgrath, Chúa Tể Hài Cốt', radius: 0.95, tier: 1.8, rank: 1, hp: 6500, debut: { hp: 4.4, power: 1.5 }, leash: 32, color: 0xff3a10,
  phases: [0.5], ward: 0.75, title: 'MALGRATH', sub: 'Ba chiếc đinh giữ hồn hắn. Tới tận nơi phá chiếc đang cháy!', hint: 'Hồn Malgrath tuột khỏi đinh! Dồn sát thương ngay!',
};

const LET_GO = 0.35; // máu còn chừng này thì ông buông tay
const STROKES = { n: 3, gap: 1.25, warn: 1.05 }; // ba nhát búa đóng đinh, mỗi nhát một vòng chấn động

// Đinh hòm hắn đóng quanh bãi: mỗi lúc một chiếc cháy, chỉ chiếc cháy mới phá được, nên phải chạy đủ ba nơi.
export const NAILS = { n: 3, life: 16, rest: 10, share: 0.01, open: 3.4, soft: 1.15, far: 6, mend: 0.16, pain: 0.13, near: 4.5, slack: 0.2 }; // `near`: phải đứng gần chừng này đinh mới chịu vỡ, đạn lạc từ xa chỉ sứt; `slack`: giây hắn chậm tay thêm khi còn bận giữ đinh
const NAIL_SHAPE = (() => {
  const k = new Kit(), IRON = mat(0x6e685c, 0.45, 0.55), HOT = mat(0x3a0c04, 0, 0.5, 1);
  k.add(cyl(0.3, 0.06, 2.6, 4), IRON, [0, 1.25, 0], [0, Math.PI / 4, 0], 1, true);
  k.add(box(1.05, 0.26, 0.98), IRON, [0, 2.6, 0], [0.04, 0.3, 0.05], 1, true);
  for (const y of [0.7, 1.25, 1.8]) k.add(ring(0.3, 0.05, 6), HOT, [0, y, 0], [Math.PI / 2, 0, 0]);
  return k.build();
})();

class Spike {
  constructor(boss) {
    const { game } = boss, mesh = new Mesh(NAIL_SHAPE, makeMaterial(0xff5a20));
    Object.assign(this, { game, boss, y: 0, r: 0.6, armor: 0, alive: false, heavy: true, name: 'Đinh Giữ Hồn' });
    mesh.castShadow = true;
    mesh.visible = false;
    mesh.rotation.z = -0.14;
    game.scene.add(mesh);
    this.rig = { height: 2.6, group: mesh, flash() {} };
  }

  // Đóng xuống ở (x, z); `lit` là chiếc đang cháy.
  drive(x, z) {
    Object.assign(this, { x, z, alive: true, invulnerable: true, marks: null, target: this.game.player, lastHit: -99 });
    this.hp = this.maxHp = Math.max(1, Math.round(this.boss.maxHp * NAILS.share));
    this.rig.group.position.set(x, 0, z);
    this.rig.group.material.userData.u.uGlow.value = 0; // đinh nguội
    this.rig.group.visible = true;
  }

  // Chiếc cháy có vòng báo giờ dưới chân: vòng đầy là hắn hút hồn.
  kindle(left) {
    this.invulnerable = false;
    this.rig.group.material.userData.u.uGlow.value = 2.2;
    this.game.lighting.flash(this.x, 2, this.z, 0xff6a2a, 90, 0.8);
    this.tell = this.game.effects.telegraph({ type: 'circle', x: this.x, z: this.z, radius: 1.6 }, left, 0xffa040);
  }

  vanish() {
    this.alive = false;
    this.tell?.cancel();
    this.tell = null;
    this.rig.group.visible = false;
  }

  launch() {}

  // Lính thì tính theo chỗ chủ đứng.
  parry(source, force) {
    const h = source.owner ?? source;
    return Math.hypot(h.x - this.x, h.z - this.z) > NAILS.near ? 1 : force;
  }

  die() {
    const g = this.game, { x, z } = this;
    this.vanish();
    g.audio.play('shatter', { x, z });
    g.particles.emit({ x, y: 1.4, z, count: 50, color: 0xffa040, color2: 0x2a0800, radius: 0.4, spread: 1, speed: 7, up: 3, gravity: 12, size: 0.22, life: 0.8 });
    g.camera.shake(0.3);
    this.boss.unnailed();
  }
}

// Bài học: phá thứ đang nuôi hắn trước, rồi mới tới hắn.
export class Boss extends BossCore {
  constructor(game, makeRig = createRig, map = game.zones.dungeon.map, depth = 1) {
    super(game, makeRig('boss'), MALGRATH);
    this.load(map, depth);
  }

  get pace() { return SPEED * (this.phase === 2 ? 1.35 : 1); }

  reset() {
    this.wheeled = false;
    this.nailAt = 0;
    this.grip = null; // xem rpg/nail.js
    this.phases = this.def.phases;
    super.reset();
  }

  tidy() {
    for (const s of this.brood) s.vanish();
    this.brood.length = 0;
  }

  // Chỉ lì đòn khi còn đinh giữ hồn.
  get warded() { return this.brood.length > 0; }

  // Đóng ba chiếc đinh quanh bãi. Chiếc nào không có chỗ thì thôi, phòng hẹp mấy cũng còn ít nhất một chiếc.
  drive() {
    const g = this.game, turnBy = g.rng.range(0, Math.PI * 2), { homeX, homeZ } = this;
    this.nailAt = Infinity;
    this.last = 'drive';
    this.perform('attack', 0.8, 0.6, () => {
      this.spikes ??= Array.from({ length: NAILS.n }, () => new Spike(this));
      g.audio.play('slam', this);
      g.camera.shake(0.6);
      for (const [i, s] of this.spikes.entries()) for (let r = NAILS.far; r >= 0; r -= 1) {
        const a = turnBy + (i / NAILS.n) * Math.PI * 2, x = homeX + Math.sin(a) * r, z = homeZ + Math.cos(a) * r;
        if (r >= 2 && (!canStand(g.dungeon, x, z, 0.9) || !this.contains({ x, z }))) continue;
        s.drive(x, z);
        this.brood.push(s);
        g.effects.shockwave(x, z, { radius: 3, color: 0xff6a2a, duration: 0.5 });
        break;
      }
      this.nailedUntil = g.time + NAILS.life;
      this.brood[0].kindle(NAILS.life);
      g.ui.toast('Ba chiếc đinh giữ hồn Malgrath. Tới tận nơi phá chiếc đang cháy!', '#ffb060', undefined, 'boss');
    }, 'slam');
    this.next = g.time + 1.9;
  }

  // Một chiếc vừa vỡ: chiếc kế bắt lửa; hết đinh thì hồn hắn tuột ra.
  unnailed() {
    const g = this.game;
    this.brood = this.brood.filter((s) => s.alive);
    if (this.brood.length) return this.brood[0].kindle(Math.max(0.5, this.nailedUntil - g.time));
    g.combat.cancelOwner(this);
    this.act = this.rush = null;
    this.nailAt = g.time + NAILS.open + NAILS.rest;
    g.lighting.flash(this.x, 3, this.z, 0xffb060, 170, 0.7);
    g.combat.hitStop(0.1, true);
    this.exhaust(NAILS.open, NAILS.soft);
  }

  // Hết giờ mà đinh còn: mỗi chiếc còn lại trả hắn một phần máu.
  nailed() {
    const g = this.game, left = this.brood.length;
    if (!left) return;
    this.tether(this.brood.slice(0, 1));
    if (g.time < this.nailedUntil) return;
    this.tidy();
    this.nailAt = g.time + 4;
    this.mend(NAILS.mend * left);
    for (let i = 0; i < left; i++) g.combat.after(i * 0.3, () => { for (const h of g.heroes) if (h.alive && this.contains(h)) this.smite(h, NAILS.pain); }, this);
    g.effects.shockwave(this.x, this.z, { radius: 14, color: 0xff3010, duration: 0.8 });
    g.audio.play('explosion', this);
    g.ui.toast('Đinh chưa vỡ hết: Malgrath hút hồn, hồi máu!', '#ff8a6a');
  }

  // Người chơi máy biết phải tới chiếc nào.
  errand(e) {
    const [s] = this.brood;
    return s && Math.hypot(s.x - e.x, s.z - e.z) > 2.2 ? s : null;
  }

  load(...at) {
    this.met = false;
    super.load(...at);
  }

  engage() {
    const g = this.game;
    if (!this.met && g.feats && !this.onDeath) debut(g, this); // tính lúc vào trận: sổ đếm nạp sau khi dựng boss
    this.met = true;
    super.engage();
    if (this.onDeath || !g.nail?.on) return;
    this.grip = 'held';
    this.phases = [...this.def.phases, LET_GO];
    g.ui.banner('CHIẾC ĐINH THỨ HAI MƯƠI LĂM', 'Người gác mộ đang đóng nó vào tim thành');
  }

  // Trận giằng đinh không kết thúc bằng một nhát chém, dù nhát ấy mạnh tới đâu.
  die(source) { this.grip === 'held' ? this.letGo() : super.die(source); }
  rest() { this.grip = null; super.die(true); }

  letGo() {
    const g = this.game;
    g.combat.cancelOwner(this);
    this.tidy();
    this.hp = Math.max(this.hp, Math.round(this.maxHp * LET_GO));
    this.act = this.rush = null;
    this.grip = 'open';
    this.phase = 3;
    this.invulnerable = true;
    this.recover();
    g.nail.begin(this);
  }

  fight(dt) {
    if (this.grip === 'open' || this.grip === 'done') return this.game.nail.hold(this, dt);
    this.nailed();
    super.fight(dt);
  }

  onHit() {
    if (this.grip === 'held' && this.hp <= this.maxHp * LET_GO) return this.letGo();
    this.bleed();
    if (this.phase === 1 && this.hp <= this.maxHp * this.phases[0]) this.enterPhase2();
  }

  exhaust(seconds, vulnerable) {
    this.wheeled = false;
    super.exhaust(seconds, vulnerable);
  }

  recover() {
    super.recover();
    if (this.phase === 2) this.rig.setGlow(3);
  }

  enterPhase2() {
    const g = this.game;
    g.combat.cancelOwner(this);
    this.tidy();
    this.nailAt = 0;
    this.beats = CHAIN - 1; // giới thiệu đòn mới sớm
    this.wheeled = false;
    this.phase = 2;
    this.rush = null;
    this.invulnerable = true;
    this.rig.setTint(0xff4a20);
    this.recover();
    g.ui.banner('GIAI ĐOẠN II', 'Lõi hồn của Malgrath bùng cháy');
    g.ui.chat.event('bossPhase');
    this.perform('spin', 1.3, 0.9, () => {
      g.audio.play('roar', this);
      g.camera.shake(1);
      g.lighting.flash(this.x, 3, this.z, 0xff4010, 200, 1);
      g.effects.shockwave(this.x, this.z, { radius: 14, color: 0xff4010, duration: 1 });
      g.particles.emit({ x: this.x, y: 2, z: this.z, count: 160, color: 0xff7a20, color2: 0x500800, radius: 1.5, spread: 1, speed: 12, drag: 2, size: 0.35, life: 1.4 });
      this.summonPack(5);
    }, 'roar');
    g.combat.after(2.2, () => { this.invulnerable = false; }, this);
    this.next = g.time + 2.6;
  }

  finale() {
    const g = this.game;
    g.drops.fromBoss(this);
    if (this.byPlayer) g.onKill?.(this);
    // Chờ người chơi còn sống mới báo thắng, để không đè lên màn hồi sinh.
    const celebrate = () => (g.player.alive ? g.ui.showVictory(g.actions.restart) : g.combat.after(2, celebrate));
    g.combat.after(6, celebrate);
  }

  chooseAttack(t, d) {
    const g = this.game, p2 = this.phase === 2;
    if (g.time >= this.nailAt) return this.drive();
    if (this.beats >= CHAIN) {
      if ((!p2 && !this.grip) || this.wheeled) return this.exhaust(p2 ? 3 : 2.4, 1.1);
      this.wheeled = true;
      this.grip ? this.hammer() : this.wheel();
      this.next = g.time + this.act.windup + this.act.recover;
      return;
    }
    this.beats++;
    const options = [];
    if (d < 7) options.push('slam', 'sweep');
    if (d > 5) options.push('charge');
    options.push('volley');
    if (p2) options.push('rain', 'rain', 'ring');
    const fresh = options.filter((o) => o !== this.last);
    this.last = g.rng.pick(fresh.length ? fresh : options);
    this.yaw = yawTo(this, t);
    this[this.last](t, p2 ? 0.8 : 1);
    this.next = g.time + this.act.windup + this.act.recover + (p2 ? 0.45 : 0.9) * this.pause + (this.brood.length ? NAILS.slack : 0);
    this.target = null; // chọn lại mục tiêu cho đòn sau
  }

  slam(t, k) {
    const g = this.game, delay = 1.05 * k;
    const at = nearestFree(g.dungeon, this.x + Math.sin(this.yaw) * 3, this.z + Math.cos(this.yaw) * 3);
    const quake = (radius, wait) => g.combat.strike({ type: 'circle', x: at.x, z: at.z, radius }, wait, 48 * this.power, this, () => {
      g.effects.shockwave(at.x, at.z, { radius: radius * 1.2, color: 0xff6a2a, duration: 0.5 });
      g.effects.boneSpikes(at.x, at.z, { radius, duration: 0.9 });
      g.audio.play('slam', at);
      g.camera.shake(0.7);
    });
    quake(4.6, delay);
    this.perform('attack', delay, 0.7 * k, null, 'slam');
  }

  sweep(t, k) {
    const g = this.game, delay = 0.9 * k;
    const shape = { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius: 7.5, arc: 2.3 };
    g.combat.strike(shape, delay, 38 * this.power, this, () => {
      g.effects.slash(shape.x, shape.z, shape.yaw, { radius: 7.5, arc: 2.3, color: 0xff5a20, duration: 0.4 });
      g.audio.play('slash', shape);
      g.camera.shake(0.45);
    });
    this.perform('attack', delay, 0.6 * k, null, 'sweep');
  }

  charge(t, k) {
    const g = this.game, length = 14, delay = 1.1 * k;
    g.combat.strike({ type: 'line', x: this.x, z: this.z, yaw: this.yaw, length, width: 3.4 }, delay, 42 * this.power, this, () => {
      this.rush = { speed: length / 0.32, time: 0.32 };
      g.audio.play('slam', this);
      g.camera.shake(0.6);
    });
    this.perform('cast', delay, 0.75 * k, null, 'charge');
  }

  volley(t, k) {
    const g = this.game, waves = this.phase === 2 ? 3 : 1, n = 16;
    this.perform('cast', 0.7 * k, 0.5 + waves * 0.3, () => {
      for (let w = 0; w < waves; w++) {
        g.combat.after(w * 0.35, () => {
          for (let i = 0; i < n; i++) {
            g.projectiles.fire({ x: this.x, z: this.z, y: 1.2, yaw: this.yaw + ((i + w / 2) / n) * Math.PI * 2, speed: 8.5, color: 0xff8a3a, size: 0.42, damage: 18 * this.power, owner: this, life: 3.5 });
          }
          g.audio.play('shoot', this);
        }, this);
      }
    }, 'volley');
  }

  rain() {
    const g = this.game;
    this.perform('cast', 0.6, 0.9, null, 'rain');
    g.audio.play('cast', this);
    for (let i = 0; i < 9; i++) {
      g.combat.after(i * 0.16, () => {
        // Ba quả nhắm người chơi, còn lại rải quanh để ép di chuyển.
        const p = g.player, spread = i % 3 ? 7 : 0.5;
        const at = nearestFree(g.dungeon, p.x + g.rng.range(-spread, spread), p.z + g.rng.range(-spread, spread));
        g.effects.meteor(at.x, at.z, { delay: 1.05, radius: 2.5, color: 0xff4a10 });
        g.combat.strike({ type: 'circle', x: at.x, z: at.z, radius: 2.5 }, 1.05, 34 * this.power, this, () => {
          g.audio.play('explosion', { x: at.x, z: at.z, volume: 0.5 });
          g.camera.shake(0.25);
        });
      }, this);
    }
  }

  ring() {
    const g = this.game, { x, z } = this;
    // Vành ngoài nổ trước, sau đó đến tâm: phải áp sát rồi chạy ra.
    g.combat.strike({ type: 'ring', x, z, inner: 4, outer: 12 }, 1.2, 45 * this.power, this, () => {
      g.effects.shockwave(x, z, { radius: 12, color: 0xff3010, duration: 0.6 });
      g.audio.play('slam', { x, z });
      g.camera.shake(0.6);
      g.combat.strike({ type: 'circle', x, z, radius: 4 }, 0.9, 45 * this.power, this, () => {
        g.effects.boneSpikes(x, z, { radius: 4, duration: 0.8 });
        g.audio.play('explosion', { x, z });
        g.camera.shake(0.6);
      });
    });
    this.perform('spin', 1.2, 1.1, null, 'ring');
  }

  // Bánh Xe Hồn: về giữa phòng rồi bốn nan lửa quay dần, phải chạy vòng theo chiều quay.
  // Xong thì chắc chắn kiệt sức.
  wheel() {
    const g = this.game, { arms, steps, gap, warn, length, width } = WHEEL, lead = 0.9;
    const cx = toWorld(this.room.cx), cz = toWorld(this.room.cz), d = Math.hypot(cx - this.x, cz - this.z);
    if (d > 1) {
      this.yaw = Math.atan2(cx - this.x, cz - this.z);
      this.rush = { speed: d / 0.7, time: 0.7 };
    }
    const base = g.rng.range(0, Math.PI), turnBy = g.rng.chance(0.5) ? 0.36 : -0.36;
    this.perform('spin', lead, (steps - 1) * gap + warn, null, turnBy > 0 ? 'wheel' : 'wheelR');
    g.audio.play('roar', this);
    for (let i = 0; i < steps; i++) {
      g.combat.after(lead + i * gap, () => {
        for (let k = 0; k < arms; k++) {
          const yaw = base + i * turnBy + (k / arms) * Math.PI * 2;
          g.combat.strike({ type: 'line', x: this.x, z: this.z, yaw, length, width }, warn, 30 * this.power, this, () => this.scorch(yaw, k), k > 0);
        }
      }, this);
    }
  }

  // Chỉ có ở trận giằng đinh: về bên tim thành đóng ba nhát, chấn động lan từ đinh, trong ngoài xen kẽ. Xong là hụt hơi.
  hammer() {
    const g = this.game, { n, gap, warn } = STROKES, lead = 0.8, at = Nail.heart(this.map), dx = at.x - 0.9 - this.x, dz = at.z - 0.9 - this.z, d = Math.hypot(dx, dz);
    if (d > 0.6) {
      this.yaw = Math.atan2(dx, dz);
      this.rush = { speed: d / 0.6, time: 0.6, end: () => { this.yaw = yawTo(this, at); } };
    }
    this.perform('cast', lead, (n - 1) * gap + warn + 0.3, null, 'charge');
    for (let i = 0; i < n; i++) g.combat.after(lead + i * gap, () => {
      const shape = i % 2 ? { type: 'circle', x: at.x, z: at.z, radius: 5 } : { type: 'ring', x: at.x, z: at.z, inner: 4, outer: 13 };
      this.perform('attack', warn, 0.2, null, 'slam');
      g.combat.strike(shape, warn, 44 * this.power, this, () => {
        g.effects.shockwave(at.x, at.z, { radius: i % 2 ? 6 : 14, color: 0xff4a20, duration: 0.6 });
        g.effects.boneSpikes(at.x, at.z, { radius: 2, duration: 0.6 });
        g.audio.play('slam', at);
        g.camera.shake(0.6);
      });
    }, this);
  }

  scorch(yaw, k) {
    const g = this.game, { length } = WHEEL, sin = Math.sin(yaw), cos = Math.cos(yaw);
    for (let s = 2; s < length; s += 3) {
      g.particles.emit({ x: this.x + sin * s, y: 0.2, z: this.z + cos * s, count: 12, color: 0xff8a2a, color2: 0x5a0c00, radius: 1, spread: 0.3, dir: [0, 1, 0], speed: 7, gravity: 6, drag: 1.5, size: 0.32, life: 0.6 });
    }
    if (k) return; // tiếng và rung chỉ một lần cho cả bốn nan
    g.audio.play('explosion', { x: this.x, z: this.z, volume: 0.45 });
    g.lighting.flash(this.x, 2, this.z, 0xff6a1a, 80, 0.3);
    g.camera.shake(0.3);
  }
}
