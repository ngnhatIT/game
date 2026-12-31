import { BoxGeometry, Color, ConeGeometry, DodecahedronGeometry, IcosahedronGeometry, Mesh, MeshStandardMaterial, OctahedronGeometry, TetrahedronGeometry, TorusGeometry, TorusKnotGeometry } from 'three';
import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { CELL, GRID } from '../core/config.js';
import { Pool } from '../core/pool.js';
import { inShape } from '../combat/shapes.js';
import { lineClear, moveCircle, canStand } from '../world/pathfinding.js';
import { toCell, toWorld } from '../world/dungeon.js';
import { eliteName } from './eliteNames.js';
import { PACKS, mixOf } from './packs.js';
import { wearRegion } from './regionBits.js';
import { TYPES } from './types.js';

export { PACKS, TYPES };

// Mỗi thuộc tính của tinh anh có màu và hình riêng, bay quanh thân thành ấn.
export const AFFIXES = {
  swift: { name: 'Nhanh Nhẹn', color: 0x59d8ff, geo: new ConeGeometry(0.1, 0.36, 3) },
  burst: { name: 'Nổ Khi Chết', color: 0xff7a1e, geo: new IcosahedronGeometry(0.15, 0) },
  leech: { name: 'Hút Máu', color: 0xff1f3d, geo: new TetrahedronGeometry(0.19) },
  iron: { name: 'Da Sắt', color: 0xb9c4d8, geo: new BoxGeometry(0.24, 0.3, 0.07) },
  ember: { name: 'Địa Hỏa', color: 0xffc23a, geo: new OctahedronGeometry(0.18) },
  blink: { name: 'Dịch Chuyển', color: 0xb060ff, geo: new TorusGeometry(0.13, 0.04, 6, 14) },
  // Vành nổ quanh thân chừa ruột: ôm sát hoặc chạy hẳn ra ngoài.
  halo: { name: 'Vành Tử Khí', color: 0x7dff4a, geo: new TorusGeometry(0.17, 0.025, 5, 18) },
  // Còn lính quanh mình thì gần như không mất máu: dọn lính trước.
  bond: { name: 'Xiềng Hồn', color: 0xff5ad0, geo: new TorusKnotGeometry(0.1, 0.03, 32, 5) },
  // Yếu máu thì hóa điên: để dành chiêu mạnh kết liễu, hoặc chạy cho qua cơn.
  rage: { name: 'Cuồng Nộ', color: 0xff3a00, geo: new DodecahedronGeometry(0.15) },
};
for (const a of Object.values(AFFIXES)) {
  a.mat = new MeshStandardMaterial({ color: a.color, emissive: a.color, emissiveIntensity: 0.3, roughness: 0.35, flatShading: true }); // khối có mặt sáng mặt tối, dưới ngưỡng lóa để không át chiêu
}

const TAU = Math.PI * 2, GOLDEN = 2.39996;
const RESPAWN = 45, LEASH = 30, WAKE = 24, GRAVITY = 22, SLIDE = 9;
const POUNCE = { radius: 1.35, windup: 0.62, near: 2.4, far: 6 };
const LUNGE = { near: 0.8, far: 5.6, past: 3, width: 1.3, wait: 2.6 }; // chó: vọt quá người mục tiêu, chờ ra sau lưng tối đa `wait` giây
const WHITE = new Color(0xffffff);
const SMASH = { reach: 2.4, radius: 2.9, stuck: 2.8, open: 1.6 }; // đồ tể: đập trượt thì kẹt dao `stuck` giây, chịu sát thương nhân `open`
const VEIL = { hide: 2.4, show: 3.2, alpha: 0.2, pace: 1.5 }; // oan hồn: mờ tối đa, hiện tối thiểu (giây); lúc mờ lướt nhanh hơn để hiện ra là đã vào tầm
const MEND = { range: 9, share: 0.24, most: 5, windup: 1.3, every: 7 };
const HALO = { inner: 2.6, outer: 6 }, BOND = { range: 9, keep: 0.35 }, RAGE = { below: 0.4, seconds: 7, power: 1.35 };
// Khiên băng: đỡ trong nửa góc `arc`, chặn `share` sát thương; vỡ thì choáng `stun` giây và hở sườn `open` giây.
const GUARD = { arc: 1.15, share: 0.88, stun: 1.6, open: 4, stages: 3 };
const SHIVER = { radius: 2.2, delay: 0.6, chill: 1.6, color: 0x1e90ff }; // vòng băng khi Mảnh Khóc vỡ: xanh để phân biệt với đòn đau
const ICE = 0x9ae8ff;
// Mỏ neo của Kẻ Chết Đuối: ném theo đường thẳng tới hết `length`, móc trúng thì lôi về còn cách `stop`. Lướt là đứt xích. Trượt thì nó đứng hở sườn `miss` giây.
export const HOOK = { near: 3, far: 7, length: 8, width: 1.2, windup: 1.2, recover: 1.25, share: 0.6, every: 8, drag: 0.42, stop: 1.9, miss: 1.3 };
const BRITTLE = { from: 0.22, more: 1.6 }; // muối giòn: một đòn từ `from` máu tối đa trở lên thì vỡ thêm
const BRINE = { radius: 2.3, life: 5, chill: 0.3 }; // vũng muối Xác Muối để lại: chỉ chậm khi còn đứng trong
// Bài ca của San Hô Hát: từng vành nối nhau lan ra. Đứng ở vành ngoài, đợi vành trong tắt rồi bước vào là thoát.
export const SONG = { from: 1.1, band: 1.25, count: 6, step: 0.3, lead: 0.8, every: 2.6 };
const CORAL = 0x5affe0, ROSE = 0xffb8c4, WATER = 0x7fc4cc;
const HEX_RADIUS = 3, BURST_RADIUS = 3.6;
// Sắc da áo theo vùng, xám 0xcccccc là giữ nguyên; mỗi con lấy một sắc theo chỗ nó sinh ra.
export const HUES = {
  wild: [0xecd0a8, 0xaec496, 0x9a98a8], swamp: [0x8cd070, 0x5ea090, 0xdcd870], ash: [0xf49060, 0x807478, 0xf8c880], abbey: [0xb8a6ea, 0x88a0d8, 0xf0d4c8], frost: [0xacd6fa, 0xe0f0f8, 0x94b8e4],
  crypt1: [0xcccccc, 0xf0cc90, 0x909cac], crypt2: [0x98d4c4, 0x8098c8, 0xe8d8b0], crypt3: [0xf08878, 0xa87880, 0xe0ccb8], den: [0xf09058, 0xa88850, 0xdcb0a0], sunken: [0x78c8a0, 0xc8d8a0, 0x5c98a0], foundry: [0xffa868, 0xa08088, 0xe8d0a0], ossuary: [0xf0e4c0, 0xb0b0d8, 0xd8b8b0], icehall: [0x8ccaf4, 0xe8eef8, 0xb0a8e8],
  mill: [0xecd488, 0xa8a488, 0xc89878],
  // Hồi Hai: nhạt màu để sắc riêng của muối, áo dầu và san hô không bị nhuộm mất.
  salt: [0xf4d8cc, 0xe0dce4, 0xf0c8b0], harbor: [0xb4d8dc, 0xe0d4b8, 0x9cb8cc], coral: [0xe0c0ec, 0xb4e0e4, 0xf0c4d4], wreck: [0xc0b898, 0xa4c4c0, 0xd8c4a8], ferry: [0xc4c8d8, 0x9ca4bc, 0xe4d8b0], mine: [0xf4d4c4, 0xd0c4c8, 0xe8b8a0], bridal: [0xf0e4e4, 0xd8b0b8, 0xb8d4d4], rift: [0xb496f4, 0x8c94e4, 0xeca8e4],
};
const TONE = new Color(), MARK = new Color(), SHINE = 1.8; // mắt và lõi tinh anh sáng hơn chừng này lần
const scatter = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); }; // không đụng tới rng của trận
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const packSize = (area, depth) => Math.min(16, Math.max(10, Math.round(10 + (area - 64) / 26 + (depth - 1) * 0.5)));
export const roomLevel = (far, depth, tier = 1) => (tier + far / 60) * (1 + (depth - 1) * 0.3);
const ramp = (v) => Math.min(1, Math.max(0, v));
// Độ dữ: 0 ở hai vòng đầu để tập chơi, lên 1 qua vòng 3 và 4, rồi lên 3 từ vòng 12 tới 24 khi người chơi đã kín đồ Huyền Thoại. Khác `roomLevel` ở chỗ không kéo theo thưởng.
export const menace = (depth) => ramp((depth - 2) / 2) + 2 * ramp((depth - 12) / 12);
const DIRE = { hp: 0.8, damage: 1.6, haste: 0.35 }; // phần cộng khi dữ hết mức: máu, sát thương; `haste` là phần bớt của giờ nghỉ giữa hai đòn
// Hai vòng đầu bầy thường vẫn hiền, riêng tinh anh đánh đau thêm chừng này để phải né và uống bình. Bậc 1 sát thành thì chưa, Hồi Hai và từ vòng 4 thì đã có `menace` lo.
const SHARP = 1.2;
export const sharp = (level, dire, far = false) => 1 + SHARP * ramp((level - 1) * 1.5) * Math.max(far ? 0.3 : 0, ramp(4.6 - level)) * (1 - ramp(dire));
// Từ Tro Tàn trở đi đòn có báo trước nặng tay hơn chừng này: đã thấy vùng đỏ mà không tránh thì phải trả giá. Vùng bậc thấp hơn và Khe Nứt giữ nguyên.
const BRUNT = 0.7, FAR = 1.7; // `FAR`: bậc vùng. Tầng đáy Hầm Mộ (1.8) đến sau Tro Tàn trong truyện nên cũng tính
// Số quái cận chiến được cùng lúc áp sát người chơi.
export const meleeLimit = (depth) => Math.min(6, 3 + Math.floor((depth - 1) / 2));
export const rangedLimit = (depth) => Math.min(4, 2 + Math.floor((depth - 1) / 3));

export function rollAffixes(rng, depth) {
  const left = Object.keys(AFFIXES), out = [];
  for (let n = depth >= 3 ? 4 : 3; n > 0; n--) out.push(left.splice(rng.int(0, left.length - 1), 1)[0]);
  return out;
}

// Chia đều vòng vây theo thứ tự góc hiện tại để không con nào phải cắt ngang con khác.
export function spread(list) {
  const gap = TAU / list.length, ranks = Math.ceil(list.length / 12);
  let sin = 0, cos = 0;
  list.sort((a, b) => a.bearing - b.bearing);
  for (let i = 0; i < list.length; i++) {
    sin += Math.sin(list[i].bearing - i * gap);
    cos += Math.cos(list[i].bearing - i * gap);
  }
  const shift = Math.atan2(sin, cos);
  for (let i = 0; i < list.length; i++) {
    list[i].slot = shift + i * gap;
    list[i].slotR = 3.3 + (i % ranks) * 1.5;
  }
}

// Mặt trận quanh một anh hùng: ai đang vây, mấy con đang được đánh.
class Front {
  constructor() {
    this.list = [];
    this.melee = this.ranged = 0;
    this.nextAt = this.planAt = this.spin = this.songAt = 0;
  }
}

class Monster extends Actor {
  constructor(game, type, makeRig) {
    super(game, makeRig(type), TYPES[type].r);
    this.type = type;
    this.def = TYPES[type];
    this.thrifty = true;
    this.affixes = [];
    this.sigils = [];
    this.rig.group.rotation.order = 'YXZ'; // ngả người theo hướng đang nhìn
  }

  spawn(x, z, room, level, { elite = false, yaw = Math.random() * TAU, affixes = null } = {}) {
    const { rng } = this.game, { def } = this, { dire } = this;
    this.rig.reset();
    this.room = room;
    this.homeX = x;
    this.homeZ = z;
    this.elite = elite || Boolean(def.elite);
    this.heavy = this.elite || Boolean(def.heavy);
    const champion = this.elite && !def.elite;
    const lot = scatter(x, z);
    this.rig.group.scale.setScalar((champion ? 1.36 : 0.92 + 0.16 * lot) * (def.elite ? 1.04 : 1));
    this.r = def.r * (champion ? 1.3 : 1);
    this.maxHp = this.hp = Math.round(def.hp * level * (champion ? def.champ ?? 7 : 1) * (1 + DIRE.hp * dire));
    this.damage = def.damage * (0.7 + 0.3 * level) * (champion ? 1.5 : 1) * (this.elite ? sharp(level, dire, this.far) : 1) * (1 + DIRE.damage * dire);
    this.brunt = this.far ? 1 + BRUNT * (1 - ramp(dire)) : 1;
    this.pause = 1 - DIRE.haste * Math.min(1, dire);
    this.affixes = affixes?.length ? [...affixes] : this.elite ? rollAffixes(rng, this.game.zones.depth) : [];
    this.armor = def.armor + (this.has('iron') ? 60 : 0);
    this.level = level;
    this.name = this.elite ? [this.affixes.length ? eliteName(rng, this.region, this.affixes[0]) : def.name, ...this.affixes.slice(1).map((id) => AFFIXES[id].name)].join(', ') : def.name;
    this.alive = true;
    this.byPlayer = this.shatter = this.broken = this.token = this.sees = this.clear = this.settled = false;
    this.target = this.act = this.leap = this.tell = null;
    this.slowUntil = this.hastedUntil = this.stunUntil = this.coolUntil = this.calmUntil = this.tokenUntil = 0;
    this.pounceAt = this.emberAt = this.blinkAt = this.rallyAt = 0;
    this.quest = this.dx = undefined;
    this.marks = null;
    this.weakUntil = this.openUntil = this.flankAt = this.corneredUntil = 0;
    this.veilUntil = this.showUntil = this.wailAt = this.mendAt = this.haloAt = this.chainAt = 0;
    this.invulnerable = this.bonded = this.raged = this.landed = false;
    if (this.opening) this.opening.visible = false;
    this.titan = this.barren = false; // `barren`: không cho kinh nghiệm hay đồ
    this.hookAt = this.drip = 0;
    this.warden = this.caught = null; // `warden`: dòng của nó trong bảng kẻ có tên
    this.vy = this.kx = this.kz = this.lag = this.deadFor = this.slot = 0;
    this.slotR = 3.3;
    this.post = rng.range(-1.2, 1.2); // chỗ đứng trên vòng gác của bầy tế lễ
    this.think = Math.random() * 0.4;
    this.yaw = yaw;
    this.shine = this.elite ? SHINE : 1;
    this.dress((HUES[this.region] ?? HUES.crypt1)[Math.floor(lot * 97) % 3]);
    wearRegion(this.rig, this.type, this.region);
    this.place(x, z);
    Object.assign(this.anim, { state: 'idle', clip: null, t: 0, speed: 1 });
    this.game.rift?.temper(this);
    this.shield = this.maxShield = this.maxHp * (def.shield ?? 0); // sau khi Khe Nứt chỉnh máu
    this.guarded = false; // đòn vừa rồi có bị khiên đỡ không
    this.showGuard();
  }

  /** Hệ số sát thương phải chịu, Combat đọc. */
  get vulnerable() {
    return (this.game.time < this.openUntil ? SMASH.open : 1) * (this.bonded ? BOND.keep : 1) * (this.pact ?? 1);
  }

  /** Phần sát thương lọt qua khiên băng, Combat gọi trước khi trừ máu. Sau lưng, đang choáng hoặc đang bay thì khiên không đỡ được. */
  parry(source, force) {
    const g = this.game;
    if (this.def.brittle) return this.crack(force);
    this.guarded = this.shield > 0 && !this.y && g.time >= this.stunUntil && Math.abs(wrap(yawTo(this, source) - this.yaw)) < GUARD.arc;
    if (!this.guarded) return force;
    const before = this.guardStage(), x = this.x + Math.sin(this.yaw) * 0.9, z = this.z + Math.cos(this.yaw) * 0.9;
    this.shield = Math.max(0, this.shield - force * GUARD.share);
    g.particles.emit({ x, y: 1.4, z, count: 9, color: 0xe4f8ff, color2: 0x2a6a9a, radius: 0.4, spread: 0.9, speed: 5, gravity: 9, drag: 1.5, size: 0.13, life: 0.5 });
    const lost = before - this.guardStage();
    if (lost) {
      g.debris?.burst(x, 1.3, z, { kind: 'ice', count: 7 * lost, speed: 4, up: 3.5, color: 0xa8dcf4 });
      g.audio.play('shatter', { x, z, volume: 0.5 });
      this.showGuard();
    }
    if (!this.shield) this.unguard();
    return Math.max(1, Math.round(force * (1 - GUARD.share)));
  }

  // Muối giòn: đòn nặng làm vỡ thêm một mảng.
  crack(force) {
    if (force < this.maxHp * BRITTLE.from) return force;
    const g = this.game;
    g.debris?.burst(this.x, 1.3, this.z, { kind: 'ice', count: 6, speed: 4.5, up: 3.5, color: ROSE });
    g.audio.play('shatter', { x: this.x, z: this.z, volume: 0.4 });
    return Math.round(force * BRITTLE.more);
  }

  guardStage() {
    return this.shield > 0 ? Math.ceil((this.shield / this.maxShield) * GUARD.stages) : 0;
  }

  showGuard() {
    if (this.def.shield) this.rig.setGuard?.(this.guardStage());
  }

  // Vỡ khiên: khựng lại, kể cả tinh anh, rồi hở sườn một lúc.
  unguard() {
    const g = this.game;
    this.interrupt();
    this.stunUntil = Math.max(this.stunUntil, g.time + GUARD.stun);
    this.expose(GUARD.open);
    g.effects.shockwave(this.x, this.z, { radius: 3, color: ICE, duration: 0.45 });
    g.audio.play('shatter', { x: this.x, z: this.z, volume: 1 });
  }

  // Hở sườn: chịu thêm sát thương, vòng xanh dưới chân báo lúc vào đánh.
  expose(seconds) {
    const g = this.game;
    this.openUntil = g.time + seconds;
    if (!this.opening) this.rig.group.add((this.opening = g.effects.createAura(0x3dffb0, 2)));
    this.opening.visible = true;
  }

  has(id) {
    return this.affixes.includes(id);
  }

  // Sắc của vùng; tinh anh ngả hẳn sang màu dấu ấn đầu tiên. `rig.reset` đã trả màu gốc của kiếp trước.
  // Ấn và hào quang của tinh anh; mesh giữ lại theo con để dùng cho kiếp sau.
  dress(hue) {
    const { group } = this.rig, mark = this.elite ? AFFIXES[this.affixes[0]].color : null;
    TONE.set(hue);
    if (this.def.vivid) TONE.lerp(WHITE, 0.65); // áo dầu, muối, san hô là dấu nhận ra: sắc vùng chỉ phớt qua
    if (mark != null) {
      TONE.lerp(MARK.set(mark), 0.1); // chỉ phớt: màu dấu ấn nằm ở viền và vài mảng (skinnedRig), thân giữ chất gốc
      this.rig.setTint(mark);
    }
    this.rig.dye?.(TONE);
    this.rig.setEdge?.(mark ?? this.def.tone ?? hue, mark != null ? 0.7 : this.def.vivid ? 0.25 : 0.5, this.elite);
    if (this.elite && !this.aura) {
      this.aura = this.game.effects.createAura(0xffffff, 1.6);
      group.add(this.aura);
    }
    while (this.sigils.length < this.affixes.length) {
      const m = new Mesh();
      m.scale.setScalar(0.62);
      this.sigils.push(m);
      group.add(m);
    }
    this.sigils.forEach((m, i) => {
      const affix = AFFIXES[this.affixes[i]];
      m.visible = Boolean(affix);
      if (affix) { m.geometry = affix.geo; m.material = affix.mat; }
    });
    if (!this.aura) return;
    this.aura.visible = this.elite;
    if (this.elite) this.aura.material?.uniforms.uColor.value.set(mark).multiplyScalar(0.16); // vòng nhận mặt, không được sáng ngang vùng báo đòn hay chiêu
  }

  hideMarks() {
    if (this.aura) this.aura.visible = false;
    for (const m of this.sigils) m.visible = false;
  }

  ornament(dt) {
    if (this.type === 'drowned' && this.alive && (this.drip -= dt) <= 0) {
      this.drip = 0.16;
      this.game.particles.emit({ x: this.x, y: 1.5, z: this.z, count: 2, color: WATER, color2: 0x16343c, radius: 0.6, spread: 0.2, speed: 0.4, gravity: 13, size: 0.12, life: 0.45 });
    }
    if (!this.elite || !this.alive) return;
    const { time, particles } = this.game, n = this.affixes.length;
    for (let i = 0; i < n; i++) {
      const a = time * 1.6 + (i / n) * TAU, m = this.sigils[i];
      m.position.set(Math.sin(a) * 1.05, this.rig.height * 0.62 + Math.sin(time * 2.4 + i * 2) * 0.16, Math.cos(a) * 1.05);
      m.rotation.set(time * 1.3 + i, time * 2, 0);
    }
    if ((this.puff = (this.puff ?? 0) - dt) > 0) return;
    this.puff = 0.12;
    if (this.has('swift') && this.anim.state === 'walk') particles.emit({ x: this.x, y: 0.8, z: this.z, count: 5, color: AFFIXES.swift.color, color2: 0x06283a, radius: 0.45, spread: 0.3, speed: 0.6, size: 0.24, life: 0.4 });
    if (this.has('burst')) particles.emit({ x: this.x, y: 0.5, z: this.z, count: 2, color: AFFIXES.burst.color, color2: 0x3a0a00, radius: 0.5, spread: 0.3, up: 1.6, speed: 0.5, size: 0.15, life: 0.7 });
  }

  rise() {
    this.perform('spawn', 0.45, 0.55, null);
  }

  interrupt() {
    this.token = false;
    if (!this.act) return;
    this.act = this.leap = null;
    this.tell?.cancel();
    this.tell = null;
    this.game.combat.cancelOwner(this);
  }

  launch(up) {
    if (this.heavy) return;
    this.game.audio.play('launch', { x: this.x, z: this.z, volume: 0.6 });
    this.interrupt();
    this.vy = up;
    this.y = Math.max(this.y, 0.01);
  }

  // Đẩy lùi thành cú trượt tắt dần, tổng quãng đường đúng bằng (dx, dz).
  shove(dx, dz) {
    this.kx = dx * SLIDE;
    this.kz = dz * SLIDE;
  }

  drift(dt) {
    const g = this.game;
    if (this.kx || this.kz) {
      moveCircle(g.dungeon, this, this.kx * dt, this.kz * dt);
      const k = Math.exp(-SLIDE * dt);
      this.kx *= k;
      this.kz *= k;
      if (Math.abs(this.kx) + Math.abs(this.kz) < 0.05) this.kx = this.kz = 0;
    }
    if (this.y > 0 && !this.leap) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = this.vy = 0;
        this.stunUntil = Math.max(this.stunUntil, g.time + 0.35);
        g.particles.emit({ x: this.x, y: 0.1, z: this.z, count: 7, color: 0x6a6058, color2: 0x1c1815, blend: 'normal', radius: 0.4, spread: 0.9, speed: 2.4, up: 1, gravity: 4, drag: 2, size: 0.4, life: 0.5 });
      }
    }
    this.rig.group.rotation.x = this.leap ? 0.35 : -Math.min(1.1, this.y * 0.9);
  }

  // Cả bầy cùng phòng tỉnh dậy một lượt.
  engage(source) {
    this.target = source;
    if (!this.room) return;
    for (const m of this.game.monsters.active) if (m.room === this.room && !m.target && m.alive && dist(m, this) < 14) m.target = source;
  }

  onHit(source, crit) {
    if (crit && !this.heavy && !this.guarded && !source.owner) { // cả đàn lính chí mạng liên tục sẽ khóa cứng bầy quái
      this.stunUntil = Math.max(this.stunUntil, this.game.time + 0.4); // không thả sớm quái đang bị giữ chân
      this.interrupt();
    }
    if (!this.target) this.engage(source);
    if (!this.raged && this.hp < this.maxHp * RAGE.below && this.has('rage')) this.enrage();
  }

  enrage() {
    const g = this.game;
    this.raged = true;
    this.damage *= RAGE.power;
    this.hastedUntil = g.time + RAGE.seconds;
    g.effects.shockwave(this.x, this.z, { radius: 4, color: AFFIXES.rage.color, duration: 0.5 });
    g.audio.play('roar', { x: this.x, z: this.z, volume: 0.6 });
  }

  onDealt(h, amount) {
    this.landed = true;
    if (this.act?.state === 'cast' && this.type === 'drowned') this.caught ??= h;
    if (!this.alive || !this.has('leech')) return;
    this.hp = Math.min(this.maxHp, this.hp + Math.min(amount * 2, this.maxHp * 0.03)); // chặn trên để không thành bất tử
    this.game.effects.beam(h, this, { color: AFFIXES.leech.color, duration: 0.45 });
  }

  die(source) {
    const g = this.game, { room } = this;
    this.interrupt();
    g.combat.cancelOwner(this); // cả bẫy đặt lúc không ra đòn
    this.alive = false;
    this.deadFor = 0;
    this.hp = 0;
    this.hideMarks();
    this.reveal();
    this.openUntil = 0;
    if (this.opening) this.opening.visible = false;
    this.rig.setGlow(1);
    Object.assign(this.anim, { state: 'dead', clip: null, t: 0 });
    g.audio.play('death', { x: this.x, z: this.z, volume: this.elite ? 1 : 0.6 });
    g.particles.emit({ x: this.x, y: 0.9, z: this.z, count: this.elite ? 50 : 18, color: this.def.blood ?? 0x7a0c0c, color2: this.def.blood ? 0x0c3048 : 0x180202, blend: 'normal', radius: 0.4, spread: 1, speed: 5, up: 3, gravity: 14, size: 0.2, life: 1.2 });
    g.particles.emit({ x: this.x, y: 0.6, z: this.z, count: 10, color: 0x3dffb0, color2: 0x04201a, radius: 0.4, spread: 0.3, dir: [0, 1, 0], speed: 2, size: 0.3, life: 1.3 });
    if (source !== this) g.corpses?.add(this.x, this.z); // tự tan khi boss reset thì không để lại xác
    if (room) {
      room.left--;
      if (this.type === 'cultist') room.casters--;
    }
    if (this.has('burst')) this.detonate();
    if (this.type === 'shard') {
      this.shatter = true;
      if (source !== this) this.shiver();
    }
    if (this.type === 'salter') {
      this.shatter = true;
      if (source !== this) this.game.monsters.brine(this.x, this.z);
    }
    if (room?.pack === 'warband' && this.type === 'knight') this.rout();
    if (this.byPlayer && !this.barren) g.drops.fromMonster(this);
    if (this.byPlayer) g.onKill?.(this);
    if (this.elite) {
      if (source === g.player) g.camera.shake(0.6);
      g.ui.chat.event('eliteDead', { who: source === g.player ? 'Bạn' : source.name, victim: this.name });
    }
    this.crumble();
  }

  crumble() {
    const g = this.game;
    if (!this.shatter || this.broken || !g.debris) return;
    this.broken = true;
    this.rig.group.visible = false;
    this.deadFor = Math.max(this.deadFor, 2);
    const ice = { shard: 0xa8e4ff, salter: ROSE }[this.type];
    g.debris.burst(this.x, this.y + 0.9, this.z, { kind: ice ? 'ice' : 'bone', count: this.elite ? 30 : 13, speed: 5.5, up: 5, color: ice ?? 0xe6d9b8 });
    g.audio.play(this.type === 'salter' ? 'saltcrack' : 'shatter', { x: this.x, z: this.z, volume: 0.6 });
  }

  // Vòng cảnh báo không gắn chủ vì chủ đã chết và có thể được tái sử dụng.
  detonate() {
    const g = this.game, { x, z } = this;
    g.combat.strike({ type: 'circle', x, z, radius: BURST_RADIUS }, 1.2, this.damage * 1.5, null, () => {
      g.effects.shockwave(x, z, { radius: BURST_RADIUS * 1.2, color: AFFIXES.burst.color, duration: 0.5 });
      g.particles.emit({ x, y: 0.6, z, count: 70, color: 0xffb060, color2: 0x4a0c00, radius: 0.8, spread: 1, speed: 9, up: 3, gravity: 8, drag: 2, size: 0.28, life: 0.9 });
      g.decals?.add(x, z, { kind: 'scorch', radius: BURST_RADIUS * 0.8, color: AFFIXES.burst.color, life: 6 });
      g.lighting.flash(x, 2, z, AFFIXES.burst.color, 90, 0.5);
      g.audio.play('explosion', { x, z, volume: 0.7 });
      g.camera.shake(0.4);
    });
  }

  // Mảnh Khóc vỡ: vòng băng báo trước rồi mới lạnh, bước lùi là thoát. Chỉ làm chậm, không gây đau: cả đàn vỡ một lúc thì sát thương cộng dồn.
  // Không gắn chủ, như `detonate`.
  shiver() {
    const g = this.game, { x, z } = this, shape = { type: 'circle', x, z, radius: SHIVER.radius };
    g.combat.strike(shape, SHIVER.delay, 0, null, () => {
      const p = g.player;
      g.effects.shockwave(x, z, { radius: SHIVER.radius * 1.2, color: ICE, duration: 0.4 });
      g.particles.emit({ x, y: 0.2, z, count: 26, color: 0xdff6ff, color2: 0x1a5a8a, radius: SHIVER.radius * 0.7, spread: 0.35, dir: [0, 1, 0], speed: 4.5, gravity: 7, drag: 1.5, size: 0.2, life: 0.6 });
      if (inShape(shape, p.x, p.z, p.r * 0.6)) p.chill?.(SHIVER.chill);
    }, true, SHIVER.color);
    g.particles.emit({ x, y: 0.15, z, count: 16, color: ICE, color2: 0x0c3a5a, radius: SHIVER.radius * 0.8, spread: 0.3, dir: [0, 1, 0], speed: 1.2, size: 0.22, life: 0.7 });
  }

  // Mất chỉ huy: quân khựng lại, đúng lúc để dọn.
  rout() {
    const g = this.game;
    this.room.rallyUntil = 0;
    for (const m of g.monsters.active) {
      if (m.room !== this.room || !m.alive || m.heavy) continue;
      m.interrupt();
      m.hastedUntil = 0;
      m.stunUntil = Math.max(m.stunUntil, g.time + 1.4);
    }
  }

  chooseTarget() {
    let best = null, bestD = this.def.aggro;
    for (const h of this.game.heroes) {
      if (h.escorted) continue; // người được dắt đi luôn gần hơn ta: chỉ toán phục kích mới nhắm vào họ
      const d = dist(this, h);
      if (h.alive && d < bestD && lineClear(this.game.dungeon, this.x, this.z, h.x, h.z, 0.1)) { best = h; bestD = d; }
    }
    return best;
  }

  ponder() {
    const g = this.game, now = g.time;
    this.think = 0.3 + Math.random() * 0.2;
    if (!this.target?.alive) {
      this.target = null;
      this.token = false;
      const found = now < this.calmUntil ? null : this.chooseTarget();
      if (found) this.engage(found);
    }
    if (this.target && this.room && Math.hypot(this.x - this.homeX, this.z - this.homeZ) > LEASH) {
      this.target = null;
      this.token = false;
      this.hp = this.maxHp;
      this.calmUntil = now + 4; // về hẳn chỗ cũ, không giật qua giật lại ở mép
    }
    const t = this.target;
    if (!t) return;
    this.sees = lineClear(g.dungeon, this.x, this.z, t.x, t.z, 0.2);
    this.clear = this.sees && lineClear(g.dungeon, this.x, this.z, t.x, t.z, this.r);
  }

  // Xiềng Hồn: tia nối tới tối đa ba con cho thấy vì sao đánh không thấm.
  chain() {
    const g = this.game;
    let n = 0;
    this.chainAt = g.time + 0.4;
    for (const m of g.monsters.active) {
      if (m === this || !m.alive || m.room !== this.room || dist(m, this) > BOND.range) continue;
      if (++n <= 3) g.effects.beam(m, this, { color: AFFIXES.bond.color, duration: 0.28, width: 0.16 }); // chỉ là dấu hiệu, không được át chiêu của người chơi
    }
    this.bonded = n > 0;
  }

  update(dt) {
    const g = this.game, now = g.time;
    this.drift(dt);
    if (!this.alive) {
      this.crumble();
      this.deadFor += dt;
      this.anim.t = Math.min(1, this.deadFor / 1.1);
      return;
    }
    if (this.opening?.visible && now >= this.openUntil) this.opening.visible = false;
    // Theo đồng hồ, không theo lượt đánh: không bao giờ có con mờ mãi khiến bãi không dọn sạch được.
    if (this.invulnerable && (now >= this.veilUntil || !this.target?.alive)) this.reveal();
    // Đồng hồ riêng: con đang đánh liên tục rất ít khi tới lượt nghĩ.
    if (this.target && now >= this.chainAt && this.has('bond')) this.chain();
    if ((this.y > 0 && !this.leap) || now < this.stunUntil) {
      this.anim.state = 'stun';
      this.anim.clip = null;
      this.rig.setGlow(this.shine);
      return;
    }
    const { act } = this;
    // Mắt và lõi rực dần khi sắp ra đòn.
    this.rig.setGlow(act && !act.fired ? this.shine + (act.time / act.windup) * 3 : this.shine);
    if (this.stepAct(dt)) {
      if (this.leap) this.fly();
      return;
    }
    if ((this.think -= dt) <= 0) this.ponder();
    const t = this.target;
    const speed = this.def.speed * (now < this.slowUntil ? 0.45 : 1) * (now < this.hastedUntil ? 1.35 : 1) * (this.has('swift') ? 1.35 : 1);
    if (!t) {
      if (Math.hypot(this.x - this.homeX, this.z - this.homeZ) > 1 && this.travel(this.homeX, this.homeZ, speed * 0.6, dt)) return;
      return this.idle();
    }
    const d = dist(this, t) - t.r - this.r;
    if (this.elite && this.sees) this.useAffixes(t, d);
    if (this.type === 'wraith') this.prowl(t, d, speed, dt);
    else if (this.def.ranged) this.harass(t, d, speed, dt);
    else this.brawl(t, d, speed, dt);
  }

  useAffixes(t, d) {
    const g = this.game, now = g.time;
    if (now >= this.emberAt && d < 9 && this.has('ember')) {
      this.emberAt = now + 4.5;
      const { x, z } = t;
      g.combat.strike({ type: 'circle', x, z, radius: 2 }, 1.15, this.damage * 0.7, this, () => {
        g.particles.emit({ x, y: 0.2, z, count: 46, color: AFFIXES.ember.color, color2: 0x5a1000, radius: 1.3, spread: 0.35, dir: [0, 1, 0], speed: 7, gravity: 5, drag: 1.5, size: 0.3, life: 0.8 });
        g.decals?.add(x, z, { kind: 'scorch', radius: 2, color: AFFIXES.ember.color, life: 5 });
        g.audio.play('explosion', { x, z, volume: 0.35 });
      });
    }
    if (now >= this.haloAt && d < HALO.outer && this.has('halo')) {
      this.haloAt = now + 7;
      const { x, z } = this;
      g.combat.strike({ type: 'ring', x, z, ...HALO }, 1.35, this.damage * 0.9, this, () => {
        g.effects.shockwave(x, z, { radius: HALO.outer * 1.1, color: AFFIXES.halo.color, duration: 0.45 });
        g.audio.play('explosion', { x, z, volume: 0.4 });
      });
    }
    if (now >= this.blinkAt && d > 5 && d < 14 && this.has('blink')) {
      this.blinkAt = now + 7;
      const l = dist(this, t), x = t.x + ((t.x - this.x) / l) * 2.6, z = t.z + ((t.z - this.z) / l) * 2.6;
      if (!lineClear(g.dungeon, t.x, t.z, x, z, this.r)) return;
      this.smoke();
      this.place(x, z);
      this.yaw = yawTo(this, t);
      this.coolUntil = Math.max(this.coolUntil, now + 0.8); // hiện ra rồi mới được đánh
      this.smoke();
    }
  }

  smoke() {
    const g = this.game;
    g.effects.shockwave(this.x, this.z, { radius: 1.8, color: AFFIXES.blink.color, duration: 0.35 });
    g.particles.emit({ x: this.x, y: 1, z: this.z, count: 34, color: AFFIXES.blink.color, color2: 0x12041e, radius: 0.6, spread: 1, speed: 4, drag: 3, size: 0.3, life: 0.6 });
    g.audio.play('dash', { x: this.x, z: this.z, volume: 0.6 });
  }

  // ---- Cận chiến: có lượt thì áp sát, chưa có thì giữ vòng vây.
  brawl(t, d, speed, dt) {
    const g = this.game, now = g.time, front = g.monsters.front(t);
    if (this.type === 'drowned' && now >= this.hookAt && now >= this.coolUntil && now >= front.nextAt && d > HOOK.near && d < HOOK.far && this.clear && (this.token || g.monsters.open(t, this))) return this.hook(t, front);
    if (d > 8) this.flankAt = now + LUNGE.wait;
    if (this.token && now > this.tokenUntil && !this.elite) {
      this.token = false;
      this.coolUntil = Math.max(this.coolUntil, now + 0.7);
    }
    if (!this.token && now >= this.coolUntil && (this.elite || (d < 6.5 && this.sees && this.behind(t) && this.mayLeavePost(t) && g.monsters.open(t, this)))) {
      this.token = true;
      this.tokenUntil = now + 2.6;
      if (!this.elite) front.melee++;
    }
    if (!this.token) return this.surround(t, d, speed, front, dt);
    if (now >= this.coolUntil && now >= front.nextAt && this.sees) {
      if (this.type === 'knight' && this.room?.pack === 'warband' && now >= this.rallyAt && this.room.left > 1) return this.rally();
      if (this.def.lunge) {
        if (d > LUNGE.near && d < LUNGE.far && this.clear) return this.lunge(t, d, front);
      } else if (d < this.def.range && this.faces(t)) return this.strike(t, front);
      if (this.type === 'ghoul' && (this.room?.pack ?? 'swarm') === 'swarm'
        && d > POUNCE.near && d < POUNCE.far && now >= this.pounceAt && this.clear) return this.pounce(t, front);
    }
    if (d < this.def.range) {
      turn(this, yawTo(this, t), 10, dt);
      return this.idle();
    }
    if (this.clear && d < 8) return this.steer(t.x, t.z, speed, dt);
    if (!this.travel(t.x, t.z, speed, dt)) this.idle();
  }

  // Loại xoay chậm phải quay mặt tới nơi mới được vung.
  faces(t) {
    return !this.def.pivot || Math.abs(wrap(yawTo(this, t) - this.yaw)) < 0.4;
  }

  // Chó chỉ lao khi đã ở sau lưng; mục tiêu cứ quay mặt theo thì hết kiên nhẫn cũng lao.
  behind(t) {
    return this.type !== 'hound' || this.game.time > this.flankAt || Math.abs(wrap(Math.atan2(this.x - t.x, this.z - t.z) - t.yaw)) > 1.9;
  }

  guarding() {
    return this.room?.pack === 'ritual' && this.room.casters > 0;
  }

  mayLeavePost(t) {
    return !this.guarding() || Math.hypot(t.x - this.room.px, t.z - this.room.pz) < 8;
  }

  surround(t, d, speed, front, dt) {
    const { dungeon } = this.game;
    let x, z;
    if (this.guarding()) {
      // Dàn hàng chắn giữa người chơi và các tà giáo đồ.
      const a = Math.atan2(t.x - this.room.px, t.z - this.room.pz) + this.post;
      x = this.room.px + Math.sin(a) * 4.4;
      z = this.room.pz + Math.cos(a) * 4.4;
    } else {
      if (d > 8 || !this.clear) {
        if (d < 2.5 || !this.travel(t.x, t.z, speed, dt)) this.idle();
        return;
      }
      // Đi vòng theo cung, không cắt ngang qua người mục tiêu.
      const flank = this.type === 'hound', goal = flank ? t.yaw + Math.PI + this.post * 0.8 : this.slot + front.spin, far = flank ? 4.8 : this.slotR;
      const now = Math.atan2(this.x - t.x, this.z - t.z), diff = wrap(goal - now);
      const a = now + Math.max(-0.6, Math.min(0.6, diff));
      x = t.x + Math.sin(a) * (far + t.r);
      z = t.z + Math.cos(a) * (far + t.r);
    }
    const off = Math.hypot(x - this.x, z - this.z);
    this.settled = off < (this.settled ? 0.9 : 0.35);
    if (this.settled || !canStand(dungeon, x, z, this.r)) {
      turn(this, yawTo(this, t), 8, dt);
      return this.idle();
    }
    if (this.guarding() && off > 5) {
      if (!this.travel(x, z, speed, dt)) this.idle();
    } else this.steer(x, z, off > 1.6 ? speed : speed * 0.6, dt, off > 1.6 ? null : t);
  }

  steer(x, z, speed, dt, look = null) {
    const dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz) || 1, v = Math.min(speed, l / dt);
    turn(this, look ? yawTo(this, look) : Math.atan2(dx, dz), 12, dt);
    this.anim.speed = speed / 5;
    this.step((dx / l) * v, (dz / l) * v, dt);
  }

  // Khóa hướng, tính hồi đòn, nhả lượt cho con khác. Trả về hệ số tốc độ ra đòn.
  commit(t, front, windup, recover) {
    const now = this.game.time, k = this.has('swift') ? 0.85 : 1;
    if (!this.def.pivot) this.yaw = yawTo(this, t);
    front.nextAt = now + 0.2; // các đòn luôn lệch nhau để còn né được
    this.coolUntil = now + (windup + recover) * k + (this.elite ? 0.3 : 0.7 + Math.random() * 0.8) * this.pause;
    this.tokenUntil = now + (windup + recover) * k;
    return k;
  }

  strike(t, front) {
    const g = this.game, { windup, recover, range, swing } = this.def, k = this.commit(t, front, windup, recover);
    if (swing) {
      const { radius, arc, color } = swing, shape = { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius, arc };
      g.combat.strike(shape, windup * k, this.damage, this, () => {
        g.effects.slash(shape.x, shape.z, shape.yaw, { radius, arc, color, duration: 0.3 });
        g.audio.play('slam', { x: shape.x, z: shape.z, volume: 0.6 });
        g.camera.shake(0.18);
      });
      return this.perform('attack', windup * k, recover * k, null);
    }
    if (this.type === 'brute' || this.type === 'drowned') return this.smash(windup * k, recover * k);
    return this.perform('attack', windup * k, recover * k, () => {
      if (t.alive && dist(this, t) - t.r - this.r < range + 0.6) g.combat.hurtHero(t, this.damage, this);
    });
  }

  pounce(t, front) {
    const g = this.game, { windup, radius } = POUNCE, k = this.commit(t, front, windup, 0.6);
    this.pounceAt = g.time + 4 + Math.random() * 3;
    const { x, z } = t;
    this.leap = { x0: this.x, z0: this.z, x, z };
    g.combat.strike({ type: 'circle', x, z, radius }, windup * k, this.damage * 1.4, this, () => {
      g.particles.emit({ x, y: 0.1, z, count: 14, color: 0x7a6c5e, color2: 0x1c1815, blend: 'normal', radius: 0.7, spread: 0.9, speed: 4, up: 1.5, gravity: 7, drag: 2, size: 0.4, life: 0.5 });
      g.audio.play('slam', { x, z, volume: 0.25 });
    }, true);
    this.perform('attack', windup * k, 0.6 * k, null);
  }

  // Đập trúng thì hồi thế nhanh; đập trượt thì dao kẹt dưới đất, vòng xanh báo lúc vào đánh.
  smash(windup, recover) {
    const g = this.game, x = this.x + Math.sin(this.yaw) * SMASH.reach, z = this.z + Math.cos(this.yaw) * SMASH.reach;
    this.landed = false;
    g.combat.strike({ type: 'circle', x, z, radius: SMASH.radius }, windup, this.damage, this, () => {
      g.effects.shockwave(x, z, { radius: SMASH.radius * 1.3, color: 0xff6a3a, duration: 0.45 });
      g.particles.emit({ x, y: 0.1, z, count: 30, color: 0x7a6c5e, color2: 0x1c1815, blend: 'normal', radius: 1.6, spread: 0.8, speed: 5, up: 3, gravity: 9, drag: 2, size: 0.5, life: 0.7 });
      g.decals?.add(x, z, { kind: 'crack', radius: SMASH.radius * 0.8, color: 0xff5a2a, life: 5 });
      g.audio.play('slam', { x, z, volume: 0.8 });
      g.camera.shake(0.35);
      if (this.landed || !this.alive || !this.act) return;
      this.act.recover = SMASH.stuck;
      this.expose(SMASH.stuck);
      this.coolUntil = Math.max(this.coolUntil, this.openUntil);
    });
    this.perform('attack', windup, recover, null);
  }

  // Ném neo theo đường báo trước, trúng thì móc.
  hook(t, front) {
    const g = this.game, { windup, recover, length, width, share } = HOOK, k = this.commit(t, front, windup, recover), { x, z, yaw } = this;
    if (!this.token && !this.elite) front.melee++;
    this.token = true;
    this.hookAt = g.time + HOOK.every;
    this.caught = null;
    g.audio.play('anchor', { x, z, volume: 0.8 });
    g.combat.strike({ type: 'line', x, z, yaw, length, width }, windup * k, this.damage * share, this, () => {
      g.audio.play('slam', { x: x + Math.sin(yaw) * length, z: z + Math.cos(yaw) * length, volume: 0.45 });
      g.particles.emit({ x: x + Math.sin(yaw) * length, y: 0.2, z: z + Math.cos(yaw) * length, count: 18, color: WATER, color2: 0x16343c, radius: 0.5, spread: 0.7, speed: 5, up: 2.5, gravity: 11, size: 0.16, life: 0.6 });
      if (this.caught) this.reel(this.caught);
      else if (this.act) {
        this.expose(HOOK.miss);
        this.coolUntil = Math.max(this.coolUntil, this.openUntil);
      }
    });
    this.perform('cast', windup * k, recover * k, null);
  }

  // Lôi người về trước mặt. Lướt, nó chết hoặc nó choáng thì xích tuột.
  reel(h) {
    const g = this.game, from = dist(this, h), flow = g.combat.during(HOOK.drag, (k) => {
      if (!this.alive || !h.alive || h.invulnerable || g.time < this.stunUntil) { flow.on = false; return; }
      const d = dist(this, h), want = Math.max(HOOK.stop, from + (HOOK.stop - from) * k), pull = d - want;
      if (pull > 0) moveCircle(g.dungeon, h, ((this.x - h.x) / d) * pull, ((this.z - h.z) / d) * pull);
    });
  }

  // Vọt thẳng qua người mục tiêu theo dải báo trước; trượt thì đáp ra phía bên kia.
  lunge(t, d, front) {
    const g = this.game, { windup, recover } = this.def, k = this.commit(t, front, windup, recover), { x, z, yaw } = this, length = d + t.r + LUNGE.past;
    this.flankAt = this.coolUntil + LUNGE.wait;
    this.leap = { x0: x, z0: z, x: x + Math.sin(yaw) * length, z: z + Math.cos(yaw) * length, up: 0.7 };
    g.combat.strike({ type: 'line', x, z, yaw, length, width: LUNGE.width }, windup * k, this.damage, this, null, true);
    this.perform('attack', windup * k, recover * k, null);
  }

  // Thu mình nửa đầu, bật lên nửa sau, chạm đất đúng lúc vòng cảnh báo đầy.
  fly() {
    const { leap, act } = this;
    const k = act ? Math.min(1, (act.time / act.windup - 0.5) * 2) : 1;
    if (k <= 0) return;
    this.y = Math.max(0, Math.sin(k * Math.PI) * (leap.up ?? 1.3));
    moveCircle(this.game.dungeon, this, leap.x0 + (leap.x - leap.x0) * k - this.x, leap.z0 + (leap.z - leap.z0) * k - this.z);
    if (k < 1) return;
    this.y = 0;
    this.leap = null;
  }

  // Hiệu lệnh của hiệp sĩ: quân chạy nhanh hơn và được tràn lên đông hơn.
  rally() {
    const g = this.game, { room } = this;
    this.rallyAt = g.time + 11;
    this.perform('cast', 0.7, 0.6, () => {
      room.rallyUntil = g.time + 4.5;
      for (const m of g.monsters.active) if (m.room === room && m.alive) m.hastedUntil = room.rallyUntil;
      g.effects.shockwave(this.x, this.z, { radius: 7, color: 0xff3a1a, duration: 0.7 });
      g.audio.play('roar', { x: this.x, z: this.z, volume: 0.5 });
    });
  }

  // ---- Đánh xa: đường ngắm khóa từ lúc lấy đà nên bước ngang là né được.
  harass(t, d, speed, dt) {
    const g = this.game, now = g.time, front = g.monsters.front(t);
    const { keep, shy = 0, range } = this.def, close = d < shy && now >= this.corneredUntil; // bị áp sát thì lo chạy, dồn góc mới bắn liều
    if (this.def.song && now < front.songAt && this.sees && d < range) { // mỗi lúc một giọng, nghe mới ra nhịp
      turn(this, yawTo(this, t), 10, dt);
      if (d >= keep) return this.idle();
    } else if (!close && this.sees && d < range && now >= this.coolUntil && now >= front.nextAt && g.monsters.open(t, this)) {
      front.ranged++;
      if (this.def.song) return this.sing(t, front);
      if (this.room?.pack === 'ritual' && this.room.casters > 1 && now >= this.room.hexAt) return this.hex(t, front);
      return this.bolt(t, front);
    }
    if (d < keep && now >= this.corneredUntil) {
      // Lùi giữ khoảng cách, bị dồn tường thì đứng lại.
      const yaw = yawTo(t, this);
      turn(this, yaw, 10, dt);
      this.anim.speed = speed / 5;
      if (this.step(Math.sin(yaw) * speed, Math.cos(yaw) * speed, dt)) return;
      if (shy) this.corneredUntil = now + 1.6;
    }
    if (this.sees && d < this.def.range) {
      turn(this, yawTo(this, t), 10, dt);
      return this.idle();
    }
    if (!this.travel(t.x, t.z, speed, dt)) this.idle();
  }

  bolt(t, front) {
    const g = this.game, { windup, recover, shot } = this.def, k = this.commit(t, front, windup, recover), shots = this.elite ? 1 : 0;
    this.tell = g.effects.telegraph({ type: 'line', x: this.x, z: this.z, yaw: this.yaw, length: shot.length, width: 0.5 }, windup * k, shot.tell, true);
    this.perform('cast', windup * k, recover * k, () => {
      this.tell = null;
      for (let i = -shots; i <= shots; i++) g.projectiles.fire({ x: this.x, z: this.z, yaw: this.yaw + i * 0.26, speed: shot.speed, color: shot.color, damage: this.damage, owner: this });
      g.audio.play('shoot', this);
    });
  }

  // Từng vành nổ nối nhau từ trong ra ngoài; một bài chỉ trúng mỗi người một lần.
  sing(t, front, voices = this.elite ? 2 : 1) {
    const g = this.game, { windup, recover } = this.def, { from, band, count, step, lead, every } = SONG, long = (voices - 1) * step * 4;
    const k = this.commit(t, front, windup, recover + long), { x, z } = this;
    this.coolUntil += every;
    front.songAt = g.time + windup + count * step * 0.5 + long;
    for (let v = 0; v < voices; v++) {
      const heard = new Set();
      for (let i = 0; i < count; i++) {
        const shape = { type: 'ring', x, z, inner: from + i * band, outer: from + (i + 1) * band };
        // Mỗi vành chỉ hiện `lead` giây trước khi nổ: trên sàn luôn có hai ba vành, nhìn ra ngay vành nào tới trước.
        const due = windup * k + (i + v * 4) * step, wait = Math.max(0, due - lead);
        const show = () => g.combat.strike(shape, due - wait, 0, this, () => {
          for (const h of g.heroes) if (h.alive && !heard.has(h) && inShape(shape, h.x, h.z, h.r * 0.6) && g.combat.hurtHero(h, this.damage, this)) heard.add(h);
          this.ripple(shape.outer);
        }, i + v > 0);
        if (wait) g.combat.after(wait, show, this);
        else show();
      }
    }
    this.perform('cast', windup * k, (recover + long) * k, () => g.audio.play('chorus', { x, z, volume: 0.9 }));
  }

  // Gợn sáng chạy theo vành vừa nổ.
  ripple(r) {
    const { particles } = this.game, n = Math.ceil(r * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, dx = Math.sin(a), dz = Math.cos(a);
      particles.emit({ x: this.x + dx * r, y: 0.15, z: this.z + dz * r, count: 1, color: i % 3 ? CORAL : 0xff7ac0, color2: 0x0c2a4a, radius: 0.1, spread: 0.1, dir: [dx * 0.5, 1, dz * 0.5], speed: 2.6, gravity: 5, drag: 1.5, size: 0.2, life: 0.45 });
    }
  }

  // ---- Oan hồn: mờ thì lướt tới và không trúng đòn, hiện ra mới hồi máu cho bầy hoặc thét.
  prowl(t, d, speed, dt) {
    const g = this.game, now = g.time, front = g.monsters.front(t);
    if (this.invulnerable) {
      if (d < 1.8 && this.sees) return this.reveal();
      if (this.clear && d < 8) return this.steer(t.x, t.z, speed * VEIL.pace, dt);
      if (!this.travel(t.x, t.z, speed * VEIL.pace, dt)) this.idle();
      return;
    }
    if (now >= this.showUntil) return this.vanish();
    if (now >= this.coolUntil) {
      // Hiện ra sát người thì thét trước rồi mới lo hồi máu, nên để nó lại gần là có giá.
      if (now >= this.wailAt && this.sees && d < this.def.range && now >= front.nextAt && g.monsters.open(t, this)) return this.wail(t, front);
      if (now >= this.mendAt) {
        if (this.wounded().length) return this.mend(t, front);
        this.mendAt = now + 0.5; // chưa ai bị thương: lát nữa ngó lại, khỏi dò mỗi khung
      }
    }
    turn(this, yawTo(this, t), 8, dt);
    this.idle();
  }

  vanish() {
    const g = this.game;
    this.invulnerable = true;
    this.veilUntil = g.time + VEIL.hide;
    this.rig.setFade?.(VEIL.alpha);
    g.particles.emit({ x: this.x, y: 1.1, z: this.z, count: 14, color: 0x9ae8ff, color2: 0x06222c, radius: 0.5, spread: 1, speed: 1.6, up: 0.6, drag: 2, size: 0.3, life: 0.7 });
  }

  reveal() {
    if (!this.invulnerable) return;
    const g = this.game;
    this.invulnerable = false;
    this.showUntil = g.time + VEIL.show;
    this.coolUntil = Math.max(this.coolUntil, g.time + 0.45); // hiện hình xong mới được ra đòn
    this.rig.setFade?.(1);
    g.effects.shockwave(this.x, this.z, { radius: 1.5, color: 0x9ae8ff, duration: 0.35 });
  }

  wounded() {
    return this.game.monsters.active.filter((m) => m !== this && m.alive && m.room === this.room && m.hp < m.maxHp * 0.85 && dist(m, this) < MEND.range).slice(0, MEND.most);
  }

  // Vận lâu và đứng yên: đánh chết hoặc làm choáng thì bầy không được hồi.
  mend(t, front) {
    const g = this.game;
    this.mendAt = g.time + MEND.every;
    this.commit(t, front, MEND.windup, 0.6);
    g.audio.play('spirit', { x: this.x, z: this.z, volume: 0.6 });
    for (const m of this.wounded()) g.effects.beam(this, m, { color: 0x3dffb0, duration: MEND.windup });
    this.perform('cast', MEND.windup, 0.6, () => {
      for (const m of this.wounded()) {
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * MEND.share * (m.heavy ? 0.4 : 1));
        g.particles.emit({ x: m.x, y: 0.4, z: m.z, count: 12, color: 0x3dffb0, color2: 0x04301e, radius: 0.5, spread: 0.2, dir: [0, 1, 0], speed: 2.4, size: 0.22, life: 0.8 });
      }
      g.effects.shockwave(this.x, this.z, { radius: 3, color: 0x3dffb0, duration: 0.5 });
    });
  }

  wail(t, front) {
    const g = this.game, { windup, recover } = this.def, k = this.commit(t, front, windup, recover), { x, z, yaw } = this;
    front.ranged++;
    this.wailAt = g.time + 4;
    g.combat.strike({ type: 'cone', x, z, yaw, radius: 5, arc: 1.3 }, windup * k, this.damage, this, () => {
      g.effects.slash(x, z, yaw, { radius: 5, arc: 1.3, color: 0x9ae8ff, duration: 0.35 });
      g.audio.play('spirit', { x, z, volume: 0.8 });
    });
    this.perform('attack', windup * k, recover * k, null);
  }

  hex(t, front) {
    const g = this.game, k = this.commit(t, front, 1.4, 0.8), { x, z } = t;
    this.room.hexAt = g.time + 6;
    g.combat.strike({ type: 'circle', x, z, radius: HEX_RADIUS }, 1.4 * k, this.damage * 1.9, this, () => {
      g.effects.shockwave(x, z, { radius: HEX_RADIUS * 1.2, color: 0xa040ff, duration: 0.5 });
      g.particles.emit({ x, y: 0.2, z, count: 60, color: 0xc070ff, color2: 0x1c0630, radius: 2, spread: 0.3, dir: [0, 1, 0], speed: 8, gravity: 3, drag: 2, size: 0.3, life: 0.9 });
      g.decals?.add(x, z, { kind: 'rune', radius: HEX_RADIUS, color: 0xa040ff, life: 3 });
      g.audio.play('explosion', { x, z, volume: 0.45 });
    });
    g.audio.play('cast', this);
    this.perform('cast', 1.4 * k, 0.8 * k, null);
  }
}

export class Monsters {
  constructor(game, makeRig = createRig, { map = game.zones.dungeon.map, depth = 1, respawn = RESPAWN, apart = 34 } = {}) {
    this.game = game;
    this.respawn = respawn;
    this.apart = apart; // bãi chỉ hồi khi người chơi đứng xa hơn chừng này
    this.pools = {};
    this.active = []; // gộp mọi loại, cho UI và va chạm duyệt một mảng
    this.fronts = new Map();
    this.frame = 0;
    // Lưới băm cho separate(): đầu danh sách theo ô, phần tử kế theo chỉ số quái.
    this.head = new Int32Array(GRID * GRID).fill(-1);
    this.link = new Int32Array(512);
    for (const type of Object.keys(TYPES)) this.pools[type] = new Pool(() => new Monster(game, type, makeRig));
    this.load(map, depth);
  }

  load(map, depth) {
    for (const m of this.active) {
      m.alive = false; // người đang nhắm nó phải buông ra
      this.show(m, false);
      this.pools[m.type].release(m);
    }
    this.active.length = 0;
    this.fronts.clear();
    this.map = map;
    this.depth = depth;
    // Khe Nứt có thang độ khó riêng. Hỏi bản đồ chứ không hỏi `zones.id`: lúc xếp quái người chơi còn đứng ở vùng cũ.
    this.dire = map.region === 'rift' ? 0 : menace(depth);
    const { start } = map, far = (r) => Math.hypot(r.cx - start.cx, r.cz - start.cz);
    this.rooms = map.rooms.filter((r) => r.kind === 'normal').sort((a, b) => far(a) - far(b));
    // Rời vùng rồi quay lại trong cùng vòng: bãi đã dọn mà chưa tới giờ hồi thì vẫn trống.
    const wait = map.respawn ?? this.respawn, same = map.stocked === depth;
    map.stocked = depth;
    // Xếp xen kẽ từ gần ra xa: gặp đủ các kiểu bầy của vùng sớm, kiểu dễ đọc nhất trước.
    const kinds = mixOf(map.region);
    this.rooms.forEach((r, i) => {
      r.level = roomLevel(far(r), depth, map.tier);
      const empty = map.cleared || (same && r.clearedAt != null && this.game.time - r.clearedAt <= wait);
      if (empty) r.left = r.casters = 0;
      else this.populate(r, kinds[(i + depth - 1) % kinds.length]);
    });
  }

  spawn(type, x, z, room, level, opts) {
    const m = this.pools[type].acquire();
    m.dire = this.dire;
    m.region = this.map.region;
    m.far = this.map.region !== 'rift' && (this.map.tier ?? 1) >= FAR;
    m.spawn(x, z, room, level, opts);
    this.active.push(m);
    if (room) {
      room.left++;
      if (type === 'cultist') room.casters++;
    }
    return m;
  }

  // Chỗ đứng trống gần (x, z) nhất trong phòng, dò theo vòng xoắn.
  seat(room, x, z, r) {
    for (let k = 0; k < 420; k++) {
      const px = x + Math.sin(k * GOLDEN) * k * 0.055, pz = z + Math.cos(k * GOLDEN) * k * 0.055;
      if (px < room.x * CELL || pz < room.z * CELL || px > (room.x + room.w) * CELL || pz > (room.z + room.h) * CELL) continue;
      if (canStand(this.map, px, pz, r) && !this.active.some((m) => Math.hypot(m.x - px, m.z - pz) < 1.1)) return { x: px, z: pz };
    }
    return null;
  }

  populate(room, pack = this.game.rng.pick(mixOf(this.map.region))) {
    const { rng } = this.game, { start } = this.map;
    room.pack = pack;
    room.left = room.casters = room.rallyUntil = room.hexAt = 0;
    room.clearedAt = null;
    // Tâm bầy lệch ngẫu nhiên nhưng chừa mép để đội hình không vỡ vì tường.
    const mx = Math.max(0, room.w / 2 - 3.5), mz = Math.max(0, room.h / 2 - 3.5);
    room.px = toWorld(room.cx + rng.range(-mx, mx));
    room.pz = toWorld(room.cz + rng.range(-mz, mz));
    const yaw = Math.atan2(start.cx - room.cx, start.cz - room.cz), sin = Math.sin(yaw), cos = Math.cos(yaw);
    for (const p of PACKS[pack](packSize(room.w * room.h, this.depth), rng)) {
      const at = this.seat(room, room.px + p.x * cos + p.z * sin, room.pz - p.x * sin + p.z * cos, p.elite ? Math.max(0.8, TYPES[p.type].r * 1.35) : TYPES[p.type].r + 0.1);
      if (at) this.spawn(p.type, at.x, at.z, room, room.level, { elite: p.elite, yaw: yaw + (p.yaw ?? rng.range(-0.5, 0.5)) });
    }
  }

  // Vũng muối: đứng trong thì chậm, bước ra là hết. Của bãi chứ không của xác, vì xác được dùng lại.
  brine(x, z) {
    const g = this.game, shape = { type: 'circle', x, z, radius: BRINE.radius };
    g.decals?.add(x, z, { kind: 'blood', radius: BRINE.radius, life: BRINE.life, color: ROSE });
    g.particles.emit({ x, y: 0.2, z, count: 22, color: 0xfff0f0, color2: 0xa86a74, blend: 'normal', radius: BRINE.radius * 0.6, spread: 0.6, speed: 2.4, up: 1.4, gravity: 5, drag: 2, size: 0.3, life: 0.8 });
    g.combat.during(BRINE.life, () => {
      const p = g.player;
      if (p.invulnerable || !inShape(shape, p.x, p.z, 0)) return;
      if (g.time >= p.chillUntil) p.chill?.(BRINE.chill); // lần đầu bước vào mới có tiếng
      else p.chillUntil = Math.max(p.chillUntil, g.time + BRINE.chill);
    });
  }

  summon(x, z, level) {
    if (!canStand(this.game.dungeon, x, z, 0.5)) return;
    const m = this.spawn('ghoul', x, z, null, level);
    m.rise();
    m.target = this.game.player;
  }

  dismiss(test) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const m = this.active[i];
      if (!test(m)) continue;
      m.interrupt();
      if (m.alive && m.room) {
        m.room.left--;
        if (m.type === 'cultist') m.room.casters--;
      }
      m.alive = false; // người đang nhắm nó phải buông ra
      this.show(m, false);
      this.active.splice(i, 1);
      this.pools[m.type].release(m);
    }
  }

  hide() {
    for (const m of this.active) this.show(m, false);
  }

  // Tinh anh có tên của một nhiệm vụ săn, đứng giữa bãi của nó.
  hunt(quest) {
    const { camp } = quest, at = this.seat(camp, toWorld(camp.cx), toWorld(camp.cz), 0.9);
    // Bản lưu cũ chưa ghi loài con mồi: vẫn là hiệp sĩ.
    const m = this.spawn(quest.foe ?? 'knight', at?.x ?? toWorld(camp.cx), at?.z ?? toWorld(camp.cz), camp, camp.level * 1.2, { elite: true });
    camp.clearedAt = null; // bãi có quái trở lại, giờ dọn xong phải tính lại từ đầu
    m.quest = quest.id;
    m.name = quest.name;
    m.rig.group.scale.setScalar(m.def.elite ? 1.18 : 1.4);
  }

  clearSummons() {
    for (const m of this.active) {
      if (m.room || !m.alive) continue;
      m.byPlayer = false; // tự tan, không phải chiến công
      m.die(m);
    }
  }

  front(hero) {
    let f = this.fronts.get(hero);
    if (!f) this.fronts.set(hero, (f = new Front()));
    return f;
  }

  // Còn lượt đánh vào `hero` cho con `m` không. Bot chịu ít hơn để không bị nghiền; lính đông nên mỗi con chỉ một lượt.
  open(hero, m) {
    const f = this.front(hero), mine = hero === this.game.player;
    if (m.def.ranged) return f.ranged < (mine ? rangedLimit(this.depth) : 1);
    return f.melee < (mine ? meleeLimit(this.depth) + (m.room?.rallyUntil > this.game.time ? 2 : 0) : hero.owner ? 1 : 2);
  }

  // Đếm lại từ đầu mỗi khung nên lượt đánh không bao giờ rò khi quái chết hay choáng.
  marshal(dt) {
    const now = this.game.time;
    for (const f of this.fronts.values()) {
      f.melee = f.ranged = f.list.length = 0;
      f.spin += dt * 0.22;
    }
    for (const m of this.active) {
      if (!m.alive || !m.target) continue;
      const f = this.front(m.target);
      if (m.def.ranged) { if (m.act) f.ranged++; continue; }
      if (m.elite) continue;
      if (m.token) f.melee++;
      if (m.type !== 'hound') f.list.push(m); // chó tự vòng sau lưng, không giữ chỗ trong vòng vây
    }
    for (const [hero, f] of this.fronts) {
      if (now < f.planAt || !f.list.length) continue;
      f.planAt = now + 0.35;
      for (const m of f.list) m.bearing = Math.atan2(m.x - hero.x, m.z - hero.z) - f.spin;
      spread(f.list);
    }
  }

  // Xa thì gỡ hẳn khỏi cảnh: three.js vẫn duyệt ma trận của nhóm chỉ bị ẩn.
  show(m, on) {
    const { group } = m.rig;
    group.visible = on && !m.broken;
    if (on === Boolean(group.parent)) return;
    if (on) this.game.scene.add(group);
    else group.removeFromParent();
  }

  update(dt) {
    const g = this.game, list = this.active, p = g.player;
    this.frame++;
    this.marshal(dt);
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      m.awake = !m.alive || Boolean(m.room?.march); // kẻ đi gõ cổng phải tới nơi dù người chơi đứng xa
      for (let k = 0; k < g.heroes.length && !m.awake; k++) m.awake = (g.heroes[k].x - m.x) ** 2 + (g.heroes[k].z - m.z) ** 2 < WAKE * WAKE;
      if (m.awake) {
        const { yaw } = m, { pivot } = m.def;
        m.update(dt);
        if (pivot) m.yaw = yaw + Math.max(-pivot * dt, Math.min(pivot * dt, wrap(m.yaw - yaw)));
      }
      if (!m.alive && m.deadFor > 3.2) {
        this.show(m, false);
        list[i] = list[list.length - 1];
        list.pop();
        this.pools[m.type].release(m);
        continue;
      }
      // Ngoài màn hình thì khỏi dựng xương và đổ bóng.
      const far = Math.max(Math.abs(m.x - p.x), Math.abs(m.z - p.z)), near = far < 30;
      this.show(m, near);
      if (!near) continue;
      m.syncRig();
      m.ornament(dt);
      // Rìa màn hình chỉ dựng xương cách khung, bù đủ thời gian.
      m.lag += dt;
      if (far > 16 && (i + this.frame) % 2) continue;
      m.rig.update(m.lag, m.anim);
      m.lag = 0;
    }
    this.separate();
    for (const r of this.rooms) {
      if (r.left > 0) continue;
      r.clearedAt ??= g.time;
      const far = Math.hypot(toWorld(r.cx) - p.x, toWorld(r.cz) - p.z) > this.apart;
      if (far && g.time - r.clearedAt > (this.map.respawn ?? this.respawn)) this.populate(r);
    }
  }

  // Ô rộng 2, khoảng đẩy tối đa 1,65: chỉ cần xét 9 ô quanh mình.
  separate() {
    const { active: list, head, link } = this, d = this.game.dungeon;
    if (link.length < list.length) this.link = new Int32Array(list.length * 2);
    const next = this.link;
    head.fill(-1);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive || !a.awake || a.leap) continue;
      for (const h of this.game.heroes) if (h.alive) this.clearOf(d, a, h);
      const cx = toCell(a.x), cz = toCell(a.z);
      for (let z = Math.max(0, cz - 1); z <= Math.min(GRID - 1, cz + 1); z++) {
        for (let x = Math.max(0, cx - 1); x <= Math.min(GRID - 1, cx + 1); x++) {
          for (let j = head[z * GRID + x]; j >= 0; j = next[j]) this.push(d, a, list[j]);
        }
      }
      const cell = cz * GRID + cx;
      next[i] = head[cell];
      head[cell] = i;
    }
  }

  // Chỉ quái nhường chỗ, anh hùng không bị xô.
  clearOf(d, m, h) {
    const dx = m.x - h.x, dz = m.z - h.z, sq = dx * dx + dz * dz, min = m.r + h.r;
    if (sq >= min * min) return;
    // Gần như trùng tâm thì hướng đẩy vô nghĩa, chia cho số cực nhỏ sẽ thành bước dài vô tận và treo game.
    if (sq < 1e-6) return void moveCircle(d, m, 0.1, 0);
    const l = Math.sqrt(sq), k = Math.min(0.1, min - l) / l;
    moveCircle(d, m, dx * k, dz * k);
  }

  push(d, a, b) {
    let dx = a.x - b.x, dz = a.z - b.z;
    const min = a.r + b.r + 0.15;
    if (!dx && !dz) dx = 0.01; // trùng khít thì chọn đại một hướng
    const sq = dx * dx + dz * dz;
    if (sq >= min * min) return;
    const l = Math.sqrt(sq), k = ((min - l) / l) * 0.25;
    moveCircle(d, a, dx * k, dz * k);
    moveCircle(d, b, -dx * k, -dz * k);
  }
}
