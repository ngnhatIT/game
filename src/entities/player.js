import { OUTFITS } from '../loot/outfits.js';
import { Wardrobe } from '../rpg/wardrobe.js';
import { Actor, dist, turn, yawTo } from './actor.js';
import { createRig } from './models.js';
import { WeaponTrail } from '../fx/trail.js';
import { computeStats, equippedPowers } from '../combat/stats.js';
import { SKILLS_OF } from '../combat/skills.js';
import { hero } from '../classes/index.js';
import { CLAWS, breakCombo, newCombo, nextCombo } from '../combat/combo.js';
import { REWARD, chain, fade, newStreak } from '../combat/streak.js';
import { fiendDash, rend } from '../combat/skills/blood.js';
import { SkillTree } from '../rpg/tree.js';
import { BOONS } from '../rpg/shrines.js';
import { baseAt, gainXp, MAX_LEVEL, xpNeed } from '../rpg/level.js';
import { Paragon } from '../rpg/paragon.js';
import { noMaterials } from '../rpg/materials.js';
import { setCounts } from '../rpg/sets.js';
import { Inventory } from '../loot/items.js';
import { canStand, lineClear, nearestFree, moveCircle } from '../world/pathfinding.js';
import { toCell, toWorld } from '../world/dungeon.js';
import { RIGHT } from '../core/input.js';

const BRAWL = 4; // quái gần vật hơn chừng này thì bấm chuột là đánh, không phải dùng vật
const VISIT_POINT = { x: 0, z: 0 };
const SPEED = 7.4, DASH_TIME = 0.2, WINGS_FLOOR = 0.3, DASH_SPEED = 26;
const KEYS = { click: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', RIGHT, 'KeyA'], wasd: [null, null, null, null, RIGHT, 'KeyE'] };
const POTION_HEAL = 0.45; // phần tối đa mỗi bình hồi, cả máu lẫn năng lượng
const FIEND = 0xff1408;
const CHILL = { pace: 0.6, most: 2.5, ice: 0x9ae8ff }; // nhiễm lạnh: phần tốc độ còn lại, số giây tối đa
const QUEUE = 0.3; // bấm chiêu sớm chừng này giây vẫn được nhận
// Né sát nút: lướt khi đòn sẽ trúng trong `window` giây.
export const GRAZE = { window: 0.3, every: 3, slow: 0.4, energy: 15, edge: 1.5, hold: 3 };
/** Mặt băng (`map.slick`, vùng Đèo Băng Khóc): hệ số chạy và lướt. Chỉ người chơi được lợi. */
export const ICE = { pace: 1.25, dash: 1.4 };
const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];

export class Player extends Actor {
  constructor(game, cls = hero.id) {
    const tree = new SkillTree(cls);
    super(game, createRig(tree.cls.rig), 0.5);
    this.tree = tree;
    this.buffs = {}; // trạng thái tạm do chiêu, xem buff()
    game.scene.add(this.rig.group);
    this.trail = new WeaponTrail(game.scene, this.cls.gleam);
    this.inventory = new Inventory();
    this.combo = newCombo();
    this.paragon = new Paragon();
    this.book = Object.fromEntries(this.skillset.map((s) => [s.id, { ...s, cd: 0 }])); // hồi chiêu gắn với chiêu, đổi ô không xóa được
    this.mistUntil = this.guardUntil = this.sapAt = this.chillUntil = 0;
    // `cd` là giờ chờ lượt kế tiếp; đủ lượt thì bằng 0.
    this.dash = { charges: 2, max: 2, cooldown: 2.2, cd: 0, time: 0, x: 0, z: 0 };
    this.rime = null; // vầng băng dưới chân lúc nhiễm lạnh
    this.flakeAt = 0;
    this.streak = newStreak();
    this.grazeAt = this.edgeUntil = 0; // lần né sát nút kế tiếp; hạn của đòn mạnh hơn
    this.red = false;
    this.girth = 1;
    this.demon = null; // đang là Huyết Quỷ {until, k}
    this.queued = null; // chiêu bấm sớm {i, until}
    this.gold = 0;
    this.potions = 2; // đủ gỡ một lần sảy tay trước khi có vàng mua
    this.energyPotions = 2;
    this.level = 1;
    this.xp = 0;
    this.xpNext = xpNeed(1);
    this.mats = noMaterials();
    this.gifts = {}; // phúc phần vĩnh viễn từ việc viết tay, xem rpg/gifts.js
    this.aspects = []; // Kho Quyền Năng: id trong POWERS, có một lần là dùng mãi
    this.wardrobe = new Wardrobe();
    this.boon = null; // phúc lành bàn thờ {id, until}
    this.leechAt = 0;
    this.potion = { cooldown: 6, cd: 0 };
    this.energyPotion = { cooldown: 6, cd: 0 };
    this.shield = this.shieldUntil = 0;
    this.energy = this.maxEnergy = 100;
    this.target = null; // quái đang đuổi đánh
    this.loot = null; // món đồ đang đi tới nhặt
    this.dest = null;
    this.visit = null; // NPC hoặc cổng đang đi tới
    this.deniedAt = -9;
    this.rooted = 0;
    this.stepAt = 0;
    this.aim = { x: 0, z: 0 };
    this.refreshStats();
    this.hp = this.maxHp;
    this.place(toWorld(game.dungeon.start.cx), toWorld(game.dungeon.start.cz));
  }

  /** Dữ liệu lớp, xem classes/index.js. */
  get cls() { return this.tree.cls; }
  get skillset() { return SKILLS_OF[this.cls.id]; }

  // Đang chịu luật Khát Hồn: khe chưa khép và mang thẻ đó.
  get parched() {
    const { rift } = this.game;
    return Boolean(rift?.inside && !rift.run.done && rift.run.mod === 'thirst');
  }

  get invulnerable() {
    return this.dash.time > 0 || this.game.time < this.mistUntil;
  }

  // Hệ số sát thương phải chịu.
  get frailty() {
    return (this.game.time < this.guardUntil ? 0.75 : 1) * Math.max(0.2, 1 - this.sum('guard'));
  }

  /**
   * Trạng thái tạm `id` trong `seconds` giây, tung lại thì làm mới. `gives`: {name, color, và các phần cộng}:
   * might (hệ số sát thương), haste (tốc đánh), pace (tốc chạy), guard (bớt sát thương phải chịu), armor, crit, lifeShare, regen.
   */
  buff(id, seconds, gives) {
    this.buffs[id] = { ...gives, until: this.game.time + seconds };
    this.refreshStats();
  }

  unbuff(id) {
    if (!this.buffs[id]) return;
    delete this.buffs[id];
    this.refreshStats();
  }

  sum(key) {
    let n = 0;
    for (const id in this.buffs) n += this.buffs[id][key] ?? 0;
    return n;
  }

  // Phúc lành đang có hiệu lực, theo bảng BOONS.
  get blessing() {
    return this.boon && this.game.time < this.boon.until ? BOONS[this.boon.id] : null;
  }

  bless(id) {
    this.boon = { id, until: this.game.time + BOONS[id].seconds };
    this.refreshStats();
  }

  // Sáu ô: Q W E R, chuột phải, A hoặc E; ô trống là null.
  get skills() {
    return this.tree.slots.map((id) => this.book[id] ?? null);
  }

  // Hệ số sát thương theo cây kỹ năng, tính lúc chạm.
  might(m) {
    const { tree, game: g } = this;
    let k = 1 + tree.sacrifice + (this.blessing?.might ?? 0) + this.sum('might') + (this.cls.might?.(this, m) ?? 0);
    if (m.slowUntil > g.time || m.stunUntil > g.time) k += 0.06 * tree.rank('bone_break');
    if (m.elite) k += this.stats?.elite ?? 0;
    if (this.sets?.marrow >= 4 && this.rooted >= 1) k += 0.3;
    if (this.hp < this.maxHp / 2) k += (this.sets?.blood >= 3 ? 0.25 : 0) + 0.07 * tree.rank('blood_rage');
    if (tree.has('grave_call')) k += 0.01 * tree.rank('grave_call') * Math.min(8, g.minions.active.filter((x) => x.alive).length);
    return k;
  }

  // Mình hoặc lính vừa đánh trúng `m`.
  struck(m) {
    const { game: g } = this;
    this.paragon.struck(m);
    for (const s of this.skillset) s.onStrike?.(g, this, m);
    if (this.sets?.marrow >= 4) m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + 1.5);
    if (!this.tree.has('decrepify_leech') || !(m.weakUntil > g.time) || g.time < this.sapAt) return;
    this.sapAt = g.time + 0.25;
    g.combat.heal(this, this.maxHp * 0.005);
  }

  // Mình hoặc lính vừa hạ `m`.
  slew(m) {
    const { game: g, tree } = this, tier = chain(this.streak, g.time);
    if (tier) this.rampage(tier);
    for (const s of this.skillset) s.onSlay?.(g, this, m);
    this.paragon.slew(this);
    if (tree.has('blood_thirst')) g.combat.heal(this, this.maxHp * 0.007 * tree.rank('blood_thirst'));
    if (tree.has('amplify_feed') && g.combat.marked(m, 'amplify')) this.energy = Math.min(this.maxEnergy, this.energy + 4);
  }

  // Đòn của `m` vừa chạm người, tính cả khi khiên đỡ hết.
  wounded(m) {
    for (const s of this.skillset) s.onHurt?.(this.game, this, m);
  }

  // Chạm mốc chuỗi hạ gục.
  rampage(tier) {
    const g = this.game;
    this.energy = Math.min(this.maxEnergy, this.energy + REWARD.energy * tier);
    g.combat.heal(this, this.maxHp * REWARD.heal * tier);
    g.effects.shockwave(this.x, this.z, { radius: 2.5 + tier, color: 0xff3a1a, duration: 0.5 });
    g.audio.play('roar', { x: this.x, z: this.z, volume: 0.25 + 0.1 * tier });
  }

  // Lướt đúng lúc đòn sắp trúng: thời gian chậm lại một thoáng, hồi năng lượng, đòn kế mạnh hơn.
  graze() {
    const g = this.game;
    if (!(this.dash.time > 0) || g.time < this.grazeAt) return;
    this.grazeAt = g.time + GRAZE.every;
    this.edgeUntil = g.time + GRAZE.hold;
    this.energy = Math.min(this.maxEnergy, this.energy + GRAZE.energy);
    g.combat.slowMo(GRAZE.slow);
    g.postfx.pulse(0.35);
    g.audio.play('shield', this);
    g.effects.shockwave(this.x, this.z, { radius: 3.4, color: 0xbfe8ff, duration: 0.45 });
    g.particles.emit({ x: this.x, y: 1, z: this.z, count: 26, color: 0xdff4ff, color2: 0x2a6a8a, radius: 0.5, spread: 1, speed: 7, drag: 4, size: 0.12, life: 0.5 });
  }

  // Hệ số của đòn kế sau khi né sát nút; mọi quái trúng cùng khung hình đều hưởng.
  sharpen() {
    const { time } = this.game;
    if (!(time <= this.edgeUntil)) return 1;
    this.edgeUntil = time;
    return GRAZE.edge;
  }

  // Chậm bước trong ít lâu; trúng thêm thì chỉ làm mới, không cộng dồn.
  chill(seconds) {
    const g = this.game;
    if (!this.alive || this.invulnerable) return;
    if (g.time >= this.chillUntil) g.audio.play('shatter', { x: this.x, z: this.z, volume: 0.4 });
    this.chillUntil = Math.max(this.chillUntil, g.time + Math.min(CHILL.most, seconds));
    g.effects.shockwave(this.x, this.z, { radius: 1.8, color: CHILL.ice, duration: 0.35 });
  }

  // Dứt mọi trạng thái tạm: đổi vùng, chết, tẩy điểm.
  calm() {
    this.chillUntil = this.dragUntil = this.mistUntil = this.guardUntil = this.edgeUntil = this.shield = this.dash.time = this.y = 0;
    this.guardedUntil = 0;
    this.demon = this.queued = this.act = this.echo = this.rimecoat = this.tempest = null;
    const buffed = Object.keys(this.buffs ?? {}).length > 0;
    this.buffs = {};
    if (buffed) this.refreshStats(); // phần cộng của buff nằm sẵn trong chỉ số
  }

  refreshStats() {
    const bonus = this.paragon.extend(this.tree.bonus());
    for (const k of ['armor', 'crit', 'lifeShare', 'regen']) if (this.sum(k)) bonus[k] = (bonus[k] ?? 0) + this.sum(k);
    const { life = 0, energy = 0, armor = 0, crit = 0 } = this.gifts ?? {}; // phúc phần vĩnh viễn, xem rpg/gifts.js
    for (const [k, v] of [['maxHp', life], ['energy', energy], ['crit', crit]]) if (v) bonus[k] = (bonus[k] ?? 0) + v;
    this.stats = computeStats(baseAt(this.cls.base, this.level), this.inventory.equipment, bonus);
    this.stats.armor = this.stats.armor * (1 + armor) + (this.blessing?.armor ?? 0);
    this.stats.luck += this.game.rift?.luck ?? 0;
    this.sets = setCounts(this.inventory.equipment);
    this.powers = equippedPowers(this.inventory.equipment);
    this.maxHp = this.stats.maxHp;
    this.maxEnergy = 100 + this.stats.energy;
    this.hp = Math.min(this.hp, this.maxHp);
    for (const def of this.skillset) {
      const s = this.book[def.id];
      s.desc = def.desc(def.nums(this.tree.rank(def.id) || 1)) + this.tree.extras(def.id);
      s.cooldown = def.cooldown * (def.haste?.(this.tree) ?? 1) * (1 - this.stats.cdr);
    }
    this.unveil(this.wardrobe.learn(this.inventory.equipment));
    const { outfit } = this;
    this.rig.setOutfit(outfit);
    this.gleam = OUTFITS[outfit.weapon].glow ?? this.cls.gleam;
    if (!this.red) this.trail?.tint(this.gleam);
  }

  // Ăn mừng trang phục vừa mở, nhiều bộ gộp một tin; lúc nạp bản lưu chưa có giao diện nên im lặng.
  unveil(ids) {
    if (!ids.length || !this.game.ui) return;
    this.game.ui.feat?.('garb', ids.length > 1 ? `${ids.length} trang phục mới` : OUTFITS[ids[0]].name, `${ids.length > 1 ? '' : 'Trang phục mới. '}Xem trong Tủ Trang Phục (U)`);
    this.game.audio.play('reveal');
  }

  get onIce() { return Boolean(this.game.dungeon?.slick?.(this.x, this.z)); }
  get pace() { return (this.cls.speed ?? SPEED) * (1 + this.stats.speed + this.sum('pace')) * (this.onIce ? ICE.pace : 1) * (this.game.time < this.chillUntil ? CHILL.pace : 1) * (this.game.time < this.dragUntil ? this.dragBy : 1); } // `drag`: đất dưới chân kéo lại, xem world/hazards.js

  // Hình đang mang; không đeo nhẫn là null vì nhẫn Thường (0) cũng có quầng.
  get outfit() {
    const { equipment } = this.inventory;
    return { ...this.wardrobe.look(equipment, this.sets), ring: equipment.ring?.rarity ?? null };
  }

  // `spot`: ô trên thanh dưới bị từ chối. Ô ấy tự giật và đỏ viền mỗi lần bấm, còn chữ chỉ nhắc thưa thớt.
  deny(text, spot) {
    if (this.game.time - this.deniedAt < 0.6) return;
    this.deniedAt = this.game.time;
    this.game.audio.play('deny');
    this.game.ui.toast(text, '#ffd08a', undefined, spot === undefined ? undefined : text);
    if (spot !== undefined) this.game.ui.hud?.balk(spot);
  }

  earn(xp) {
    const g = this.game;
    xp = Math.round(xp * (1 + (this.blessing?.xp ?? 0) + REWARD.xp * (this.streak?.tier ?? 0)));
    g.ui.damageNumber(this.x, 2.6, this.z, xp, 'xp');
    if (this.level >= MAX_LEVEL) return this.refine(xp);
    const ups = gainXp(this, xp);
    if (!ups) return;
    this.tree.points += ups;
    this.refreshStats();
    if (!this.alive) return; // xác nổ giết quái sau khi đã gục; revive() sẽ hồi đầy
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    g.audio.play('upgradeMax', this);
    g.effects.shockwave(this.x, this.z, { radius: 5, color: 0xffd27a, duration: 0.8 });
    g.particles.emit({ x: this.x, y: 0.2, z: this.z, count: 60, color: 0xffd98a, color2: 0x6a3200, radius: 1.2, spread: 0.25, dir: [0, 1, 0], speed: 5, drag: 1.2, size: 0.13, life: 1.3 });
    g.ui.levelUp(this.level, ups);
  }

  // Cấp tối đa: kinh nghiệm thành điểm Tinh Hoa.
  refine(xp) {
    const g = this.game, ups = this.paragon.gain(xp);
    if (!ups) return;
    g.audio.play('upgrade', this);
    g.particles.emit({ x: this.x, y: 0.2, z: this.z, count: 40, color: 0xc78bff, color2: 0x1c0638, radius: 0.9, spread: 0.25, dir: [0, 1, 0], speed: 4, drag: 1.2, size: 0.12, life: 1.1 });
    g.ui.feat('level', `Tinh Hoa ${this.paragon.level}`, `+${ups} điểm Tinh Hoa (P)`);
  }

  drink() {
    if (this.potion.cd > 0) return this.deny('Bình máu đang hồi', 'potion');
    if (!this.potions) return this.deny('Hết bình máu, hãy mua ở Thương Nhân', 'potion');
    if (this.hp >= this.maxHp) return this.deny('Máu đang đầy', 'potion');
    this.potions--;
    this.potion.cd = this.potion.cooldown;
    this.game.combat.heal(this, this.maxHp * POTION_HEAL);
    this.game.audio.play('potion', this);
    this.game.particles.emit({ x: this.x, y: 0.6, z: this.z, count: 26, color: 0xff4a3a, color2: 0x4a0406, radius: 0.6, spread: 0.4, dir: [0, 1, 0], speed: 2.4, drag: 1.5, size: 0.14, life: 0.8 });
  }

  drinkEnergy() {
    if (this.parched) return this.deny('Khát Hồn: không uống được bình năng lượng', 'ether');
    if (this.energyPotion.cd > 0) return this.deny('Bình năng lượng đang hồi', 'ether');
    if (!this.energyPotions) return this.deny('Hết bình năng lượng, hãy mua ở Thương Nhân', 'ether');
    if (this.energy >= this.maxEnergy) return this.deny('Năng lượng đang đầy', 'ether');
    this.energyPotions--;
    this.energyPotion.cd = this.energyPotion.cooldown;
    this.energy = Math.min(this.maxEnergy, this.energy + this.maxEnergy * POTION_HEAL);
    this.game.audio.play('potion', this);
    this.game.particles.emit({ x: this.x, y: 0.6, z: this.z, count: 26, color: 0x4aa8ff, color2: 0x06204a, radius: 0.6, spread: 0.4, dir: [0, 1, 0], speed: 2.4, drag: 1.5, size: 0.14, life: 0.8 });
  }

  tryCast(i, justPressed) {
    const s = this.skills[i];
    if (!s) {
      if (justPressed) this.deny('Ô kỹ năng trống, bấm K để học chiêu', i);
      return;
    }
    if (this.game.time < this.mistUntil) return;
    // Huyết Ước: phần năng lượng thiếu trả bằng máu, luôn chừa lại đường sống.
    const short = Math.max(0, s.cost - this.energy), toll = short * 0.004 * this.maxHp;
    if (s.cd > 0 || (short && !(this.tree.has('blood_key') && this.hp > toll + 1))) {
      if (justPressed) this.deny(s.cd > 0 ? 'Kỹ năng đang hồi' : 'Không đủ năng lượng', i);
      return;
    }
    this.yaw = yawTo(this, this.aim);
    const reason = s.cast(this.game, this, this.aim);
    if (reason) {
      if (justPressed) this.deny(reason, i);
      return;
    }
    Object.assign(this.act, { skill: s, energy: s.cost - short, toll });
    breakCombo(this.combo);
    this.energy -= s.cost - short;
    this.hp -= toll;
    s.cd = s.cooldown;
    this.queued = null;
    this.dest = this.target = this.loot = null;
  }

  tryDash(dx, dz) {
    const { dash } = this, winged = this.demon && this.powers?.has('demon_dash') && this.hp > this.maxHp * WINGS_FLOOR; // cạn máu mà vẫn lướt miễn phí thì thành bất tử
    if (dash.time > 0 || (!winged && !dash.charges)) return;
    const close = this.game.combat.threat(this, GRAZE.window);
    // Lướt ngắt chiêu khi chưa kịp tung thì hoàn lại năng lượng và hồi chiêu.
    const { act } = this;
    if (act?.skill && !act.fired) {
      this.energy = Math.min(this.maxEnergy, this.energy + act.energy);
      this.hp = Math.min(this.maxHp, this.hp + act.toll);
      act.skill.cd = 0;
    }
    const l = Math.hypot(dx, dz) || 1;
    if (winged) fiendDash(this.game, this, Math.atan2(dx, dz), DASH_SPEED * DASH_TIME);
    else {
      dash.charges--;
      dash.cd ||= dash.cooldown;
    }
    Object.assign(dash, { time: DASH_TIME, x: dx / l, z: dz / l });
    this.yaw = Math.atan2(dx, dz);
    this.act = this.dest = this.target = this.loot = null;
    breakCombo(this.combo);
    this.game.audio.play('dash', this);
    this.game.effects.shockwave(this.x, this.z, { radius: 2, color: this.demon ? FIEND : this.cls.dash[2], duration: 0.3 });
    if (close) this.graze();
  }

  attack() {
    const g = this.game;
    if (g.time < this.mistUntil) return this.idle(); // bất tử thì không được chém
    const { demon } = this, blow = nextCombo(this.combo, g.time, demon ? CLAWS : this.cls.hits), { clip, windup, recover, mult, radius, arc, knock, heavy } = blow, quick = 1 + this.sum('haste');
    this.perform('attack', windup / quick, recover / quick, () => {
      if (demon) return rend(g, this, blow, demon);
      if (this.cls.strike) return this.cls.strike(g, this, blow); // lớp đánh xa hoặc có đòn riêng tự lo cả năng lượng hồi lại
      const hit = g.combat.sweep(this, { type: 'cone', x: this.x, z: this.z, yaw: this.yaw, radius, arc }, mult, { knock });
      if (hit) this.energy = Math.min(this.maxEnergy, this.energy + (heavy ? 11 : 7));
      if (!blow.bash) g.effects.slash(this.x, this.z, this.yaw, { radius, arc: arc + 0.2, color: this.gleam, duration: 0.24 });
      if (!heavy) return;
      // Nhịp bổ xuống: đất nứt ngay mũi hái.
      const x = this.x + Math.sin(this.yaw) * 1.9, z = this.z + Math.cos(this.yaw) * 1.9;
      g.effects.shockwave(x, z, { radius: 2.4, color: this.gleam, duration: 0.4 });
      g.particles.emit({ x, y: 0.2, z, count: 26, color: 0x9a8f80, color2: 0x201c18, blend: 'normal', radius: 0.5, spread: 0.6, dir: [0, 1, 0], speed: 5, gravity: 13, size: 0.22, life: 0.8 });
      g.audio.play('slam', { x, z, volume: 0.5 });
      g.camera.shake(0.28);
    }, clip);
    g.audio.play(blow.sound ?? (clip === 'attack3' ? 'slash3' : clip === 'attack2' ? 'slash2' : 'slash'), this);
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
    for (let i = 0; i < this.tree.slots.length; i++) {
      const a = DIGITS[i], b = KEYS[g.controlMode][i], tapped = input.pressed.has(a) || input.pressed.has(b);
      if (!tapped && !input.held.has(a) && !input.held.has(b)) continue;
      const cd = this.book[this.tree.slots[i]]?.cd ?? 0;
      if (tapped && (this.act?.skill || (cd > 0 && cd <= QUEUE))) this.queued = { i, until: g.time + QUEUE };
      else if (!this.act?.skill) this.tryCast(i, tapped);
    }
    const q = this.queued;
    if (q && g.time > q.until) this.queued = null;
    else if (q && !this.act?.skill && !(this.book[this.tree.slots[q.i]]?.cd > 0)) {
      this.queued = null;
      this.tryCast(q.i, true);
    }
    if (input.pressed.has('Digit5') || input.pressed.has('KeyG')) this.drink();
    if (input.pressed.has('Digit6') || input.pressed.has('KeyC')) this.drinkEnergy();
    if (input.pressed.has('KeyF')) {
      const spot = g.nearest;
      // Đồ rơi cạnh cầu thang: nhặt trước, kẻo bấm một cái là sang tầng khác.
      const loot = spot?.to && this.inventory.bag.includes(null) && g.drops.nearestItem(this.x, this.z, Math.hypot(spot.x - this.x, spot.z - this.z));
      if (spot && !loot) return g.actions.interact(spot);
      const near = !g.zones.inTown && g.drops.nearestItem(this.x, this.z, 12);
      if (near) this.goLoot(near);
    }

    const standing = wasd || input.held.has('ShiftLeft') || input.held.has('ShiftRight');
    if (input.mouse.clicked) {
      // Nhãn đồ vẽ đè lên cảnh nên được chọn trước: bấm nhặt đồ cạnh cầu thang không được thành đi cầu thang.
      const drop = g.ui.dropAt(input.mouse.x, input.mouse.y);
      // Cắt tia ở ngang ngực để bấm vào người chứ không phải nền sau lưng họ.
      let seen = !drop && !g.hovered && g.interactAt(input.pointAt(1, VISIT_POINT).x, VISIT_POINT.z, 1.3);
      // Quái đứng sát chỗ bấm thì đó là cú đánh trượt, đừng mở bảng giữa trận; muốn dùng vật thì có phím F. Lối đi vẫn bấm được để chạy thoát.
      if (seen && !seen.to && g.enemyList?.some((m) => m.alive && Math.hypot(m.x - seen.x, m.z - seen.z) < BRAWL)) seen = null;
      if (seen) {
        this.setDest(seen);
        this.visit = seen;
        input.mouse.down = false;
        return;
      }
      if (drop) {
        if (drop.item) this.goLoot(drop);
        else this.setDest(drop); // vàng tự hút khi tới gần
        input.mouse.down = false; // giữ chuột sau khi bấm nhãn đồ không được kéo nhân vật đi chỗ khác
        return;
      }
      this.target = standing ? null : g.hovered;
      this.loot = this.dest = null;
    }
    if (input.mouse.down || input.mouse.clicked) { // chạm nhanh thì nút đã nhả trước khung hình này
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
    this.target = this.loot = this.visit = null;
    const d = this.game.dungeon, at = nearestFree(d, p.x, p.z);
    // Sát tường thì thân không đứng vừa: lấy tâm ô, nếu không sẽ chạy tại chỗ mãi.
    this.dest = canStand(d, at.x, at.z, this.r) ? at : { x: toWorld(toCell(at.x)), z: toWorld(toCell(at.z)) };
  }

  goLoot(drop) {
    this.loot = drop;
    this.target = this.dest = null;
  }

  update(dt) {
    const g = this.game;
    const { dash } = this;
    if (dash.charges < dash.max && (dash.cd -= dt) <= 0) dash.cd = ++dash.charges < dash.max ? dash.cooldown : 0;
    fade(this.streak, g.time);
    this.potion.cd = Math.max(0, this.potion.cd - dt);
    this.energyPotion.cd = Math.max(0, this.energyPotion.cd - dt);
    for (const id in this.book) this.book[id].cd = Math.max(0, this.book[id].cd - dt);
    if (this.boon && !this.blessing) { this.boon = null; this.refreshStats(); }
    for (const id in this.buffs) if (g.time >= this.buffs[id].until) this.unbuff(id);
    if (this.alive) {
      this.energy = Math.min(this.maxEnergy, this.energy + (7 + this.stats.regen) * dt);
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.008 * dt);
      for (const s of this.skillset) s.tick?.(g, this, dt);
      this.readInput();
      const { x, z } = this;
      this.move(dt);
      this.rooted = x === this.x && z === this.z ? this.rooted + dt : 0; // giây đứng yên
    } else this.anim.t = Math.min(1, this.anim.t + dt / 1.2);
    this.syncForm(dt);
    this.syncChill();
    this.syncRig();
    this.rig.update(dt, this.anim);
    // Chỉ quãng vung mới có vệt: kéo vũ khí ra sau và thu về dáng thì không.
    const { act } = this, swinging = act && (act.state === 'spin' || (act.state === 'attack' && act.time > act.windup * 0.5 && act.time < act.windup + act.recover * 0.35));
    this.trail.update(dt, this.rig.weaponBase, this.rig.weaponTip, Boolean(swinging));
    g.audio.setListener(this.x, this.z);
  }

  // Thân lớn dần thành Huyết Quỷ rồi thu lại. Đọc từ `demon` nên dứt kiểu gì cũng về dáng cũ.
  syncForm(dt) {
    if (this.demon && this.game.time >= this.demon.until) this.demon = null;
    const red = Boolean(this.demon), goal = red ? 1.32 : 1;
    if (red !== this.red) {
      this.red = red;
      this.rig.setTint(red ? FIEND : null);
      this.rig.dye?.(red ? 0xff3a2a : null);
      this.trail.tint(red ? FIEND : this.gleam);
      this.rig.setGlow(red ? 2.4 : 1);
      breakCombo(this.combo);
    }
    if (this.girth === goal) return;
    this.girth = Math.abs(goal - this.girth) < 0.01 ? goal : this.girth + (goal - this.girth) * Math.min(1, dt * 9);
    this.rig.group.scale.setScalar(this.girth);
  }

  syncChill() {
    const g = this.game, cold = g.time < this.chillUntil;
    if (cold && !this.rime) this.rig.group.add((this.rime = g.effects.createAura(CHILL.ice, 1.5)));
    if (this.rime) this.rime.visible = cold;
    if (!cold || g.time < this.flakeAt) return;
    this.flakeAt = g.time + 0.09;
    g.particles.emit({ x: this.x, y: 0.3, z: this.z, count: 5, color: 0xdff6ff, color2: 0x2a7aa8, radius: 0.55, spread: 0.6, dir: [0, 1, 0], speed: 1.6, drag: 1.5, size: 0.17, life: 0.7 });
  }

  move(dt) {
    const g = this.game;
    if (this.dash.time > 0) {
      this.dash.time = Math.max(0, this.dash.time - dt);
      Object.assign(this.anim, { state: 'walk', clip: 'dash', t: 1 - this.dash.time / DASH_TIME, speed: 2 });
      const reach = DASH_SPEED * (this.onIce ? ICE.dash : 1) * dt;
      moveCircle(g.dungeon, this, this.dash.x * reach, this.dash.z * reach);
      g.particles.emit({ x: this.x, y: 0.9, z: this.z, count: 5, color: this.demon ? FIEND : this.cls.dash[0], color2: this.demon ? 0x300004 : this.cls.dash[1], radius: 0.5, spread: 1, speed: 1, size: 0.3, life: 0.45 });
      return;
    }
    if (this.stepAct(dt)) return;
    if (this.wish) {
      const l = Math.hypot(this.wish.x, this.wish.z), { x, z } = this.wish;
      turn(this, Math.atan2(x, z), 16, dt);
      this.anim.speed = this.pace / 5;
      this.step((x / l) * this.pace, (z / l) * this.pace, dt);
      this.footstep();
      return;
    }
    if (this.visit && this.dest && (g.nearest === this.visit || g.interactAt?.(this.x, this.z, 2.6) === this.visit)) {
      const { visit } = this;
      this.visit = this.dest = null;
      this.yaw = yawTo(this, visit);
      this.idle();
      return g.actions.interact(visit);
    }
    if (this.target && !this.target.alive) this.target = null;
    if (this.loot && !this.loot.item) this.loot = null;
    const goal = this.target ?? this.loot ?? this.dest;
    if (!goal) return this.idle();
    if (goal === this.target && dist(this, goal) < this.cls.reach + goal.r && (this.cls.reach < 4 || lineClear(g.dungeon, this.x, this.z, goal.x, goal.z, 0.2))) {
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
    if (this.travel(goal.x, goal.z, this.pace, dt)) this.footstep();
    else {
      if (goal === this.dest) this.dest = null;
      this.idle();
    }
  }

  footstep() {
    if (this.game.time < this.stepAt) return;
    this.stepAt = this.game.time + 0.31;
    this.game.audio.play('step', this);
    if (!this.onIce) return;
    this.game.particles.emit({ x: this.x, y: 0.1, z: this.z, count: 7, color: 0xcfeeff, color2: 0x3a7aa8, radius: 0.3, spread: 0.7, dir: [0, 1, 0], speed: 2.2, gravity: 7, size: 0.09, life: 0.5 });
    if (this.skated) return;
    this.skated = true;
    this.game.ui.toast('Mặt băng trơn: chạy nhanh hơn 25%, lướt xa hơn 40%', '#9fe2ff');
  }

  die() {
    const g = this.game;
    if (this.paragon.refuse(this)) return;
    this.alive = false;
    this.dest = this.target = this.loot = null;
    this.calm();
    this.aura = null; // hào quang Thánh Kỵ: đổi vùng thì tự bật lại, chết thì tắt hẳn
    Object.assign(this.streak, newStreak());
    this.boon = null;
    this.refreshStats();
    g.minions.clear();
    Object.assign(this.anim, { state: 'dead', clip: null, t: 0 });
    g.audio.play('death', this);
    g.ui.chat.event('playerDeath');
    g.ui.showDeath(() => this.revive());
  }

  revive() {
    const { zones, rift } = this.game;
    if (rift?.inside) rift.revive();
    else {
      const post = this.game.deeds?.refuge; // Wulf còn giữ đèo thì gục trên đèo tỉnh dậy bên bếp của ông
      zones.enter(post ?? 'town');
      if (post) { const { x, z } = this.game.deeds.stand('wulf'), at = nearestFree(this.game.dungeon, x + 1.5, z + 1.5); this.place(at.x, at.z); }
      zones.dungeon.back = zones.wild.back = null; // vào lại từ đầu vùng, không rơi đúng chỗ vừa chết
    }
    this.rig.reset();
    this.alive = true;
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    breakCombo(this.combo);
    this.perform('spawn', 0.4, 0.5, null);
    this.game.input.reset();
  }
}
