import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { dress, pledge } from './regalia.js';
import { Pool } from '../core/pool.js';
import { inShape } from '../combat/shapes.js';
import { BONE, SOUL, SOUL_DEEP, growth } from '../combat/skills/shared.js';
import { canStand, lineClear, moveCircle, nearestFree } from '../world/pathfinding.js';
import { toCell, toWorld } from '../world/dungeon.js';
import { QUAKE } from '../rpg/tree.js';

// `damage`, `life`: phần sát thương và máu tối đa của người chơi. `r` dưới 1 để lọt cửa rộng một ô.
const TYPES = {
  skeleton: { name: 'Lính Xương', skill: 'warriors', damage: 0.35, life: 0.45, speed: 6.4, r: 0.42, range: 1.1, windup: 0.35, recover: 0.6 },
  skelmage: { name: 'Pháp Sư Xương', skill: 'mages', damage: 0.45, life: 0.3, speed: 5.8, r: 0.42, range: 10, windup: 0.5, recover: 0.9, ranged: true },
  // Quái đã chết do Cổng Mộ dựng dậy, luôn có hạn giờ.
  thrall: { name: 'Quái Đánh Thuê', skill: 'gate', rig: 'ghoul', tint: SOUL, damage: 0.5, life: 0.5, speed: 6.6, r: 0.42, range: 1.2, windup: 0.4, recover: 0.5 },
  golem: { name: 'Golem Xương', skill: 'golem', damage: 0.9, life: 2, speed: 4.4, r: 0.8, range: 1.7, windup: 0.6, recover: 0.8 },
  // Của Nữ Chiến Binh, luôn có hạn giờ. `still`: đứng yên làm mồi; `clip`: đòn riêng; `dust`: tan thành bụi sáng màu này thay vì rã xương.
  decoy: { name: 'Hình Nhân', skill: 'ama_decoy', rig: 'amazon', tint: 0x3f9a78, damage: 0.01, life: 1, speed: 0, r: 0.42, range: 0, windup: 0.3, recover: 0.3, still: true, dust: 0x7fe0b0 },
  valkyrie: { name: 'Nữ Thần Chiến Tranh', skill: 'ama_valk', rig: 'amazon', damage: 0.8, life: 2.2, speed: 8.4, r: 0.45, range: 2, windup: 0.26, recover: 0.42, clip: 'fend', dust: 0xffd88a },
};
export const VS_BOSS = 0.4; // cả đội dồn được vào một mục tiêu nên không giảm thì hạ boss nhanh gấp 2,5 lần nhánh khác
const CATCH_UP = 10; // nhanh hơn người chơi để không bị bỏ lại
const HUNT = 17, NEAR = 7, AIMED = 11, LOST = 26; // đo từ người chơi: quái đã tỉnh, quái còn ngủ, quái được chỉ mặt, lạc
const SLAM_EVERY = 5, SLAM_RADIUS = 3, BLAST_RADIUS = 3;
const FROST = { slow: 1.5 }, GOLDEN = 2.39996;
const area = { type: 'circle', x: 0, z: 0, radius: 0 };

class Minion extends Actor {
  constructor(game, type, makeRig) {
    super(game, makeRig(TYPES[type].rig ?? type), TYPES[type].r);
    dress(this.rig, type);
    this.type = type;
    this.def = TYPES[type];
    this.name = this.def.name;
    this.owner = game.player;
    this.thrifty = true;
    this.stats = { damage: 0, armor: 0, crit: 0, critDamage: 1 };
    this.alive = false;
  }

  spawn(at, life, blast) {
    this.rig.reset();
    if (this.def.tint) {
      this.rig.setTint(this.def.tint);
      this.rig.dye?.(0x6ad8a4);
    }
    if (!this.def.dust) { // nữ thần và hình nhân của Nữ Chiến Binh giữ màu riêng
      pledge(this.rig);
      this.rig.material?.userData.edge?.value.set(SOUL).multiplyScalar(0.8); // viền ngọc: giữa bầy hai chục con vẫn biết ai là phe mình
    }
    this.alive = true;
    this.timed = life > 0;
    this.left = life;
    this.blast = blast;
    this.target = this.leap = null;
    this.moving = false;
    this.think = Math.random() * 0.3;
    this.slamAt = this.lag = 0;
    this.lastHit = -99;
    this.tune();
    this.hp = this.maxHp;
    this.yaw = this.owner.yaw;
    this.place(at.x, at.z);
    this.perform('spawn', 0.3, 0.35, null);
  }

  might(m) { return (m.boss ? VS_BOSS : 1) * (1 + (this.owner.blessing?.might ?? 0) + this.owner.tree.sacrifice + (m.elite ? this.owner.stats.elite ?? 0 : 0)); }

  get frailty() {
    return this.owner.tree.has('summon_key') ? 0.7 : 1;
  }

  // Chỉ số luôn bám theo người chơi; máu tối đa tăng không kéo máu hiện có lên.
  tune() {
    const { owner: p, def, stats } = this, { tree } = p;
    const k = growth(Math.max(1, tree.rank(this.timed && this.type === 'skeleton' ? 'army' : def.skill)));
    stats.damage = p.stats.damage * def.damage * k * (1 + 0.12 * tree.rank('minion_might') + (p.stats.minion ?? 0));
    stats.armor = p.stats.armor;
    stats.crit = p.stats.crit;
    stats.critDamage = p.stats.critDamage;
    this.maxHp = Math.round(p.maxHp * def.life * k * (1 + 0.15 * tree.rank('minion_vigor') + (p.stats.minionLife ?? 0)));
    this.hp = Math.min(this.hp, this.maxHp);
  }

  die() {
    if (!this.alive) return;
    const { blast, x, z } = this, share = this.owner.stats.damage / this.stats.damage;
    this.game.minions.remove(this);
    if (!(blast > 0)) return;
    const g = this.game;
    g.effects.shockwave(x, z, { radius: BLAST_RADIUS * 1.2, color: SOUL, duration: 0.45 });
    g.audio.play('explosion', { x, z, volume: 0.4 });
    this.smash(x, z, BLAST_RADIUS, blast * share); // nguồn là lính nên không rung camera, công vẫn về chủ
  }

  // `stun`: Địa Chấn, giữ chân rồi kéo quái trúng đòn sang đánh mình tới khi một bên gục; tinh anh và boss chỉ bị chậm.
  smash(x, z, radius, mult, stun = 0) {
    const g = this.game;
    Object.assign(area, { x, z, radius });
    for (const m of g.enemies()) {
      if (!m.alive || !inShape(area, m.x, m.z, m.r)) continue;
      g.combat.hitEnemy(m, this, mult);
      if (!stun || !m.alive) continue;
      g.combat.hold(m, stun);
      if (!m.heavy) m.target = this;
    }
  }

  // Quái đã tỉnh thì đánh trong tầm săn; quái còn ngủ phải sát người chơi và nhìn thấy được.
  fair(m) {
    if (!m.alive || (m.boss && !m.engaged)) return false;
    const p = this.owner, d = dist(p, m);
    if (m.boss || m.target?.alive) return d < HUNT;
    return d < (m === this.game.minions.focus ? AIMED : NEAR) && lineClear(this.game.dungeon, p.x, p.z, m.x, m.z, 0.1);
  }

  chooseTarget() {
    const { minions } = this.game;
    let best = null, bestD = Infinity;
    for (const m of this.game.enemies()) {
      let d = dist(this, m) - (m === minions.focus ? 8 : 0) - (m === this.target ? 1.5 : 0);
      if (d >= bestD || !this.fair(m)) continue;
      for (const o of minions.active) if (o !== this && o.target === m) d += 1.6; // né dồn một mục tiêu
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  go(x, z, speed, dt) {
    if (!lineClear(this.game.dungeon, this.x, this.z, x, z, this.r)) return this.travel(x, z, speed, dt) || this.idle();
    const dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz) || 1, v = Math.min(speed, l / dt);
    this.path.length = this.repath = 0;
    turn(this, Math.atan2(dx, dz), 14, dt);
    this.anim.speed = speed / 5;
    this.step((dx / l) * v, (dz / l) * v, dt);
  }

  // Đội hình xếp hàng sau lưng hướng đi của người chơi; chỗ vướng tường thì cứ chạy theo người.
  follow(i, dt) {
    const { minions, dungeon } = this.game, p = this.owner, { heading } = minions;
    const back = 2.4 + Math.floor(i / 5) * 1.7, side = ((i % 5) - 2) * 1.7;
    let x = p.x - Math.sin(heading) * back + Math.cos(heading) * side, z = p.z - Math.cos(heading) * back - Math.sin(heading) * side, near = 0.5;
    if (!lineClear(dungeon, p.x, p.z, x, z, this.r)) ({ x, z } = p, near = 3);
    const off = Math.hypot(x - this.x, z - this.z);
    this.moving = off > (this.moving ? near : near + 1);
    if (!this.moving) return this.idle();
    this.go(x, z, Math.min(CATCH_UP, this.def.speed + off * 0.8), dt);
  }

  update(i, dt) {
    const g = this.game, { def } = this;
    this.tune();
    // Lịch chiêu bị dọn giữa cú nhảy (khép khe, đứng dậy trong khe): đáp xuống chỗ trống gần nhất, không treo lơ lửng.
    if (this.leap && !this.leap.on) {
      this.leap = null;
      const at = g.minions.seat(this.x, this.z, this);
      this.place(at.x, at.z);
    }
    if (dist(this, this.owner) > LOST) g.minions.warp(this);
    this.think -= dt;
    if (this.stepAct(dt)) return;
    if (this.think <= 0 || (this.target && !this.target.alive)) {
      this.think = 0.35 + Math.random() * 0.2;
      this.target = this.chooseTarget();
    }
    if (def.still) return this.idle();
    const t = this.target;
    if (!t) return this.follow(i, dt);
    if (dist(this, t) > def.range + t.r + this.r || (def.ranged && !lineClear(g.dungeon, this.x, this.z, t.x, t.z, 0.25))) return this.go(t.x, t.z, def.speed, dt);
    this.yaw = yawTo(this, t);
    this.strike(t);
  }

  strike(t) {
    const g = this.game, { def } = this, { tree } = this.owner;
    if (def.ranged) {
      return this.perform('cast', def.windup, def.recover, () => {
        g.projectiles.fire({ x: this.x, z: this.z, yaw: t.alive ? yawTo(this, t) : this.yaw, speed: 16, color: SOUL, source: this, hit: tree.has('mages_frost') ? FROST : undefined });
        g.audio.play('shoot', { x: this.x, z: this.z, volume: 0.3 });
      });
    }
    if (this.type === 'golem' && g.time >= this.slamAt) {
      this.slamAt = g.time + SLAM_EVERY;
      const quake = tree.has('golem_quake'), radius = quake ? QUAKE.radius : SLAM_RADIUS;
      return this.perform('cast', 0.7, 0.7, () => {
        const { x, z } = this;
        g.effects.shockwave(x, z, { radius: radius * 1.15, color: SOUL_DEEP, duration: 0.45 });
        g.particles.emit({ x, y: 0.2, z, count: 30, color: 0x9a8f80, color2: 0x201c18, blend: 'normal', radius: 1.6, spread: 0.6, dir: [0, 1, 0], speed: 5, gravity: 13, size: 0.24, life: 0.8 });
        g.audio.play('slam', { x, z, volume: 0.5 });
        this.smash(x, z, radius, 1, quake ? QUAKE.stun : 0);
      }, 'slam');
    }
    const k = this.type === 'skeleton' && tree.has('warriors_fury') ? 1.3 : 1;
    this.perform('attack', def.windup / k, def.recover / k, () => {
      if (t.alive && dist(this, t) < def.range + t.r + this.r + 0.7) g.combat.hitEnemy(t, this, 1);
    }, def.clip);
  }
}

// Lính triệu hồi của người chơi. `active` chỉ giữ con còn sống, cũ nhất đứng đầu.
export class Minions {
  constructor(game, makeRig = createRig) {
    this.game = game;
    this.active = [];
    this.pools = {};
    for (const type in TYPES) this.pools[type] = new Pool(() => new Minion(game, type, makeRig));
    this.focus = null; // quái người chơi đang đánh
    this.heading = this.frame = this.risenAt = 0;
    this.anchor = { x: 0, z: 0 };
  }

  // Lính có hạn giờ không tính vào giới hạn.
  count(type) {
    let n = 0;
    for (const m of this.active) if (m.type === type && !m.timed) n++;
    return n;
  }

  cap(type) {
    const { tree, paragon } = this.game.player, more = paragon?.has('legion'), { skill } = TYPES[type], rank = tree.rank(skill), key = tree.has('summon_key');
    if (!rank || tree.has(`${skill}_sac`)) return 0;
    if (type === 'skeleton') return 4 + (rank >= 3) + (rank >= 5) + (key ? 2 : 0) + (more ? 2 : 0);
    if (type === 'skelmage') return 2 + (rank >= 4) + (key ? 1 : 0) + (more ? 1 : 0);
    return 1;
  }

  summon(type, x, z, { life = 0, blast = 0 } = {}) {
    const g = this.game;
    if (!g.player.alive) return null;
    if (!(life > 0)) {
      const cap = this.cap(type);
      if (!cap) return null;
      while (this.count(type) >= cap) this.remove(this.active.find((m) => m.type === type && !m.timed));
    }
    const m = this.pools[type].acquire();
    m.spawn(this.seat(x, z, m), life, blast);
    this.active.push(m);
    this.show(m, !g.zones?.inTown);
    g.zones?.rally?.();
    return m;
  }

  // Bộ Quân Đoàn Câm: kẻ vừa gục đứng dậy theo mình một lúc.
  conscript({ x, z }) {
    if (this.game.time < this.risenAt) return;
    this.risenAt = this.game.time + 1.5;
    this.summon('skeleton', x, z, { life: 8 });
  }

  // Chỗ trống gần (x, z) nhất, không bị tường ngăn, không trùng con khác.
  seat(x, z, self) {
    const d = this.game.dungeon, from = nearestFree(d, x, z);
    if (!canStand(d, from.x, from.z, self.r)) Object.assign(from, { x: toWorld(toCell(from.x)), z: toWorld(toCell(from.z)) });
    for (let k = 0; k < 80; k++) {
      const r = 0.62 * Math.sqrt(k), px = from.x + Math.sin(k * GOLDEN) * r, pz = from.z + Math.cos(k * GOLDEN) * r;
      if (lineClear(d, from.x, from.z, px, pz, self.r) && !this.active.some((m) => m !== self && Math.hypot(m.x - px, m.z - pz) < m.r + self.r + 0.1)) return { x: px, z: pz };
    }
    return from;
  }

  settle(m) {
    const { x, z } = this.game.player, h = this.heading, at = this.seat(x - Math.sin(h) * 2, z - Math.cos(h) * 2, m);
    m.target = m.act = null;
    m.moving = false;
    m.place(at.x, at.z);
  }

  warp(m) {
    this.settle(m);
    m.perform('spawn', 0.2, 0.3, null);
    this.game.effects.shockwave(m.x, m.z, { radius: 1.6, color: SOUL_DEEP, duration: 0.35 });
  }

  // Rã thành xương tại chỗ rồi về pool ngay, nên không có xác lính nằm lại.
  remove(m, quiet = false) {
    const g = this.game, i = this.active.indexOf(m);
    if (i < 0) return;
    this.active.splice(i, 1);
    m.alive = false;
    m.act = m.target = null;
    this.show(m, false);
    this.pools[m.type].release(m);
    if (!quiet && !g.zones?.inTown && m.def.dust) g.particles.emit({ x: m.x, y: 1, z: m.z, count: 40, color: m.def.dust, radius: 0.6, spread: 0.6, speed: 2, up: 2, drag: 1.5, size: 0.17, life: 0.9 });
    else if (!quiet && !g.zones?.inTown) {
      g.debris?.burst(m.x, 0.8, m.z, { kind: 'bone', count: m.type === 'golem' ? 22 : 8, speed: 3.5, up: 3.5, color: BONE });
      g.audio.play('shatter', { x: m.x, z: m.z, volume: 0.35 });
    }
    g.zones?.rally?.();
  }

  dismiss(type) {
    for (let i = this.active.length - 1; i >= 0; i--) if (!type || this.active[i].type === type) this.remove(this.active[i]);
  }

  clear() {
    while (this.active.length) this.remove(this.active[0], true);
    this.focus = null;
  }

  regroup() {
    const { player: p, zones } = this.game;
    this.focus = null;
    // Đạo Quân không theo sang vùng mới: ở thành đồng hồ của nó đứng yên nên tích trữ được vô hạn.
    for (const m of this.active.filter((o) => o.timed)) this.remove(m, true);
    Object.assign(this.anchor, { x: p.x, z: p.z });
    for (const m of this.active) m.x = m.z = -99; // tọa độ vùng cũ không được giữ chỗ ở vùng mới
    for (const m of this.active) {
      this.settle(m);
      this.show(m, !zones?.inTown);
    }
  }

  hide() {
    for (const m of this.active) this.show(m, false);
  }

  // Gỡ hẳn khỏi cảnh như quái: nhóm chỉ bị ẩn vẫn tốn lượt duyệt ma trận.
  show(m, on) {
    const { group } = m.rig;
    if (on === Boolean(group.parent)) return;
    if (on) this.game.scene.add(group);
    else group.removeFromParent();
  }

  update(dt) {
    if (!(dt > 0)) return;
    const g = this.game, p = g.player, list = this.active, a = this.anchor;
    this.frame++;
    const foe = p.target ?? (p.act ? g.hovered : null);
    if (foe) this.focus = foe;
    if (this.focus && !this.focus.alive) this.focus = null;
    // Hướng đội hình theo quãng đã đi, không theo hướng nhìn, để lính không xoay vòng mỗi khi người chơi đánh.
    const dx = p.x - a.x, dz = p.z - a.z;
    if (dx * dx + dz * dz > 1) {
      this.heading = Math.atan2(dx, dz);
      a.x = p.x;
      a.z = p.z;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if (m.timed && (m.left -= dt) <= 0) m.die();
      else m.update(i, dt);
    }
    this.separate();
    for (let i = 0; i < list.length; i++) {
      const m = list[i], far = Math.max(Math.abs(m.x - p.x), Math.abs(m.z - p.z));
      this.show(m, far < 30);
      m.syncRig();
      m.lag += dt;
      if (far > 16 && (i + this.frame) % 2) continue; // rìa màn hình dựng xương cách khung
      m.rig.update(m.lag, m.anim);
      m.lag = 0;
    }
  }

  // Lính tách nhau và nhường chỗ cho người chơi, đồng đội; quái thì tự nhường lính.
  separate() {
    const list = this.active, { heroes } = this.game;
    for (let i = 0; i < list.length; i++) {
      for (let j = 0; j < i; j++) this.push(list[i], list[j], 0.25, true, i);
      for (const h of heroes) if (h.alive && !h.owner) this.push(list[i], h, 0.2, false, i);
    }
  }

  push(a, b, share, both, seed) {
    let dx = a.x - b.x, dz = a.z - b.z, sq = dx * dx + dz * dz;
    const d = this.game.dungeon, min = a.r + b.r + 0.12;
    if (sq >= min * min) return;
    if (sq < 1e-6) { // trùng khít: mỗi con một hướng riêng
      dx = Math.sin(seed * GOLDEN) * 0.01;
      dz = Math.cos(seed * GOLDEN) * 0.01;
      sq = 1e-4;
    }
    const l = Math.sqrt(sq), k = ((min - l) / l) * share;
    moveCircle(d, a, dx * k, dz * k);
    if (both) moveCircle(d, b, -dx * k, -dz * k);
  }
}
