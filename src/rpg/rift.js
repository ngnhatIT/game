import { dist } from '../entities/actor.js';
import { inShape } from '../combat/shapes.js';
import { isPrecious, matDrop } from '../loot/drops.js';
import { rollGem } from '../loot/gems.js';
import { nearestFree } from '../world/pathfinding.js';

export const LIMIT = 480, TOLL = 30; // giây cho một lượt, giây mất mỗi lần gục
const FILL = 90, SHARE = 0.7, ELITE = 8; // điểm cần để gọi boss (không quá SHARE số quái có trên bản đồ), điểm của một tinh anh
const LOOKS = ['crypt', 'wild', 'swamp', 'ash', 'abbey'];
export const LOOK_NAMES = { crypt: 'Hầm mộ lạc giữa hư không', wild: 'Đồng hoang không người nhớ', swamp: 'Đầm lầy đọng bóng tối', ash: 'Cao nguyên còn âm ỉ cháy', abbey: 'Tu viện không có chuông' };
const TAU = Math.PI * 2;

/**
 * Độ khó bậc `k`, hàm mũ êm: máu x1,12 và sát thương x1,08 mỗi bậc.
 * `level` là cấp quái, quyết định đồ rơi và kinh nghiệm nên chỉ tăng đều; `hp`, `damage` là phần nhân thêm vào chỉ số của cấp đó.
 */
export function toll(k) {
  const level = 1.3 + 0.2 * (k - 1);
  return { level, hp: (1.3 * 1.12 ** (k - 1)) / level, damage: (1.09 * 1.08 ** (k - 1)) / (0.7 + 0.3 * level), crowd: Math.min(8, 1 + Math.floor((k - 1) / 4)) };
}
/** Xong khi còn `left` giây thì được lên mấy bậc. */
export const leap = (left) => (left <= 0 ? 0 : left >= LIMIT / 2 ? 3 : left >= LIMIT * 0.3 ? 2 : 1);

const pct = (v) => `${Math.round(v * 100)}%`, dec = (v) => String(v).replace('.', ',');
const EMBER = { radius: 2, life: 4 }, HUNT = 26, FRENZY = { range: 8, time: 4 }, OATH = { range: 7, taken: 0.35 }, SKY = { every: 3, radius: 2.6, mult: 3 };
const GLASS = { deal: 1.4, take: 1.6 }, STILL = { time: 2, radius: 2.1 }, FEED = 9, BROOD = 0.3;

/**
 * Biến số: `bad` đổi cách đánh, `good` là phần thưởng đi kèm (số trong chữ là hợp đồng).
 * Phần thưởng: `luck` cộng May Mắn, `xp` nhân kinh nghiệm, `fill` nhân tiến độ, `gold`/`gems`/`items`/`soul` ở phần thưởng cuối.
 * Móc: `temper(m)` lúc quái hiện ra, `kill(rift, m)`, `step(rift, dt)` mỗi khung khi còn đang chạy giờ.
 */
export const MODS = {
  embers: {
    name: 'Tro Nóng', bad: `Quái chết để lại vũng lửa cháy ${EMBER.life} giây`, good: '+60% May Mắn', luck: 0.6,
    kill(r, m) {
      const { x, z } = m, { game: g, run } = r;
      g.combat.after(0.7, () => { // kịp bước ra khỏi con vừa hạ
        g.effects.burn(x, z, { radius: EMBER.radius, duration: EMBER.life });
        run.fires.push({ type: 'circle', x, z, radius: EMBER.radius, until: g.time + EMBER.life });
      });
    },
    step({ game: g, run, sting }) {
      while (run.fires[0]?.until <= g.time) run.fires.shift();
      const p = g.player;
      if (g.time < run.at || !run.fires.some((f) => inShape(f, p.x, p.z, 0))) return;
      run.at = g.time + 0.5;
      g.combat.hurtHero(p, 7 * sting);
    },
  },
  hunted: {
    name: 'Kẻ Theo Dấu', bad: `Cứ ${HUNT} giây một tinh anh hiện ra sau lưng bạn`, good: 'Mỗi kẻ theo dấu rơi 1 viên ngọc và cho gấp đôi tiến độ',
    kill(r, m) { if (m.room === r.run.band) r.game.drops.spawn(m.x, m.z, 0, null, matDrop(rollGem(r.game.rng), 1)); },
    step(r, dt) {
      const { game: g, run } = r;
      if ((run.wait += dt) < HUNT) return;
      run.wait = 0;
      const { player: p } = g, at = nearestFree(g.dungeon, p.x - Math.sin(p.yaw) * 7, p.z - Math.cos(p.yaw) * 7);
      const m = g.monsters.spawn('knight', at.x, at.z, run.band, r.level);
      m.rise();
      m.target = p;
      g.effects.shockwave(at.x, at.z, { radius: 4, color: 0xb060ff, duration: 0.6 });
      g.audio.play('roar', { ...at, volume: 0.6 });
    },
  },
  frenzy: {
    name: 'Cuồng Tang', bad: `Mỗi con chết khiến đồng bọn trong ${FRENZY.range} mét lao nhanh hơn, ra đòn dồn dập ${FRENZY.time} giây`, good: '+50% kinh nghiệm', xp: 1.5,
    kill({ game: g }, dead) {
      for (const m of g.monsters.active) if (m.alive && dist(m, dead) < FRENZY.range) { m.hastedUntil = g.time + FRENZY.time; m.coolUntil = 0; }
    },
  },
  brood: {
    name: 'Trong Xác Có Xác', bad: `${pct(BROOD)} quái chết nứt ra hai Xác Sống con không cho đồ, không cho tiến độ`, good: 'Thanh tiến độ đầy nhanh hơn 35%', fill: 1.35,
    kill(r, m) {
      const { game: g } = r;
      if (!m.room || m.elite || !g.rng.chance(BROOD)) return;
      g.combat.after(0.5, () => { for (const s of [-1, 1]) g.monsters.summon(m.x + s * 0.8, m.z, r.level * 0.6); });
    },
  },
  oath: {
    name: 'Huyết Thệ', bad: `Quái thường cách tinh anh dưới ${OATH.range} mét chỉ chịu ${pct(OATH.taken)} sát thương`, good: 'Thưởng cuối thêm 1 món Hiếm trở lên', items: 1,
    step(r, dt) {
      const { game: g, run } = r;
      if ((run.wait += dt) < 0.25) return;
      run.wait = 0;
      const show = g.time >= run.at, lords = g.monsters.active.filter((m) => m.alive && m.elite && m.awake);
      if (show) run.at = g.time + 1.2;
      for (const m of g.monsters.active) {
        if (!m.alive || m.elite || !m.awake) continue;
        const lord = lords.find((e) => dist(e, m) < OATH.range);
        m.vulnerable = lord ? OATH.taken : 1;
        if (lord && show && dist(m, g.player) < 16) g.effects.beam(lord, m, { color: 0xff2a3a, duration: 0.8 });
      }
    },
  },
  thirst: {
    name: 'Khát Hồn', bad: 'Năng lượng không tự hồi', good: `Mỗi quái hạ trả ${FEED} năng lượng, thưởng cuối thêm 3 ngọc`, gems: 3,
    kill({ game: { player: p } }) { p.energy = Math.min(p.maxEnergy, p.energy + FEED); },
    step({ game: { player: p } }, dt) { p.energy = Math.max(0, p.energy - (7 + p.stats.regen) * dt); }, // đúng bằng phần player.update vừa cộng
  },
  sky: {
    name: 'Trời Sập', bad: `Cứ ${SKY.every} giây một thiên thạch nhắm chỗ bạn đứng`, good: 'Thiên thạch nghiền cả quái, thưởng cuối gấp đôi vàng', gold: 2,
    step({ game: g, run, sting }, dt) {
      if ((run.wait += dt) < SKY.every) return;
      run.wait = 0;
      const { x, z } = g.player, shape = { type: 'circle', x, z, radius: SKY.radius };
      g.effects.meteor(x, z, { delay: 1.1, radius: SKY.radius, color: 0xff6a2a });
      g.combat.strike(shape, 1.1, 24 * sting, null, () => {
        g.combat.sweep(g.player, shape, SKY.mult, { knock: 1 });
        g.audio.play('explosion', { x, z, volume: 0.6 });
      });
    },
  },
  glass: {
    name: 'Giao Kèo Thủy Tinh', bad: `Quái đánh đau hơn ${pct(GLASS.take - 1)}`, good: `Quái ăn thêm ${pct(GLASS.deal - 1)} sát thương, +25% May Mắn`, luck: 0.25,
    temper(m) { m.vulnerable = GLASS.deal; m.damage *= GLASS.take; },
  },
  still: {
    name: 'Đất Đói', bad: `Đứng yên quá ${STILL.time} giây thì gai trồi lên dưới chân`, good: 'Thưởng cuối thêm 3 Hồn Thạch và 1 ngọc', soul: 3, gems: 1,
    step({ game: g, run, sting }, dt) {
      const p = g.player;
      if (Math.hypot(p.x - run.x, p.z - run.z) > 1.6) Object.assign(run, { x: p.x, z: p.z, wait: 0 });
      else if ((run.wait += dt) > STILL.time) {
        run.wait = 0.8;
        const { x, z } = p;
        g.combat.strike({ type: 'circle', x, z, radius: STILL.radius }, 0.8, 26 * sting, null, () => {
          g.effects.boneSpikes(x, z, { radius: STILL.radius, duration: 0.8 });
          g.audio.play('bone', { x, z });
        });
      }
    },
  },
};

/**
 * CHỖ NỐI BOSS GÁC KHE, nơi duy nhất cần đổi. Trả về (hoặc Promise của) một địch có `{name, hp, maxHp, alive, x, z}`; rift.js chỉ đợi `alive` tắt.
 * Trả null là chưa thả được, khung sau gọi lại; ném lỗi thì dùng `effigy`. Boss chung nối kiểu:
 * `g.bosses.summon(g.rng.pick(BOSS_IDS), { room: { cx: toCell(at.x), cz: toCell(at.z), radius: 14 }, depth: 1, tier: run.toll.level })`
 * rồi nhân `maxHp`, `hp` với `run.toll.hp` và `power` với `run.toll.damage`. `run.rite` chỉ có khi dùng `effigy`.
 */
export const guardian = (g, at, run) => effigy(g, at, run);

const WARDENS = ['Ulgrim, Kẻ Gác Khe', 'Neshka Không Đáy', 'Varoth Nuốt Đêm', 'Kẻ Đếm Giờ Azrakel'];
const EFFIGY = { hp: 8, scale: 1.75, every: 5, first: 2 };
// Bản tạm: hiệp sĩ khổng lồ, ba đòn vùng báo trước luân phiên, dưới nửa máu thì ra đòn dày hơn.
export function effigy(g, { x, z }, run) {
  const m = g.monsters.spawn('knight', x, z, null, run.toll.level);
  Object.assign(m, { name: g.rng.pick(WARDENS), titan: true, r: 0.95, target: g.player }); // rộng hơn 0,95 là kẹt ô chéo
  m.maxHp = m.hp = Math.round(m.maxHp * EFFIGY.hp);
  m.rig.group.scale.setScalar(EFFIGY.scale);
  m.rise();
  let next = g.time + EFFIGY.first, turn = 0, bled = 0;
  run.rite = () => {
    const bleed = Math.floor((1 - m.hp / m.maxHp) * 16);
    for (; bled < bleed; bled++) g.corpses?.add(m.x + Math.sin(bled * 2.4) * 2.4, m.z + Math.cos(bled * 2.4) * 2.4); // lối chơi dùng xác không bị đói
    m.target ??= g.player;
    if (m.act || g.time < next || !g.player.alive) return;
    next = g.time + (m.hp < m.maxHp / 2 ? EFFIGY.every * 0.65 : EFFIGY.every);
    RITES[turn++ % RITES.length](g, m, m.damage);
  };
  return m;
}
const RITES = [
  // Sóng: vành ngoài nổ trước rồi tới tâm, phải áp sát rồi chạy ra.
  (g, m, hurt) => {
    const { x, z } = m;
    m.perform('cast', 1.1, 1, null);
    g.combat.strike({ type: 'ring', x, z, inner: 3.6, outer: 10 }, 1.1, hurt, m, () => {
      g.effects.shockwave(x, z, { radius: 10, color: 0xb060ff, duration: 0.6 });
      g.camera.shake(0.5);
      g.audio.play('slam', { x, z });
      g.combat.strike({ type: 'circle', x, z, radius: 3.6 }, 0.8, hurt, m, () => g.effects.boneSpikes(x, z, { radius: 3.6, duration: 0.8 }));
    });
  },
  // Sao: sáu nan quanh thân, đứng vào khe giữa hai nan.
  (g, m, hurt) => {
    const { x, z } = m, base = m.yaw + TAU / 12;
    m.perform('cast', 1.2, 0.8, null);
    for (let i = 0; i < 6; i++) g.combat.strike({ type: 'line', x, z, yaw: base + (i / 6) * TAU, length: 12, width: 1.7 }, 1.2, hurt, m, i ? null : () => {
      g.effects.shockwave(x, z, { radius: 12, color: 0x8a3aff, duration: 0.5 });
      g.audio.play('explosion', { x, z, volume: 0.6 });
      g.camera.shake(0.4);
    }, i > 0);
  },
  // Mưa: năm vòng nối nhau theo bước chân.
  (g, m, hurt) => {
    m.perform('cast', 0.8, 1.6, null);
    for (let i = 0; i < 5; i++) g.combat.after(i * 0.35, () => {
      const { x, z } = g.player;
      g.combat.strike({ type: 'circle', x, z, radius: 2.2 }, 0.9, hurt * 0.7, m, () => {
        g.effects.shockwave(x, z, { radius: 2.6, color: 0xb060ff, duration: 0.4 });
        g.audio.play('explosion', { x, z, volume: 0.35 });
      }, i > 0);
    }, m);
  },
];

/** Phần thưởng cuối: `late` là quá giờ, chỉ còn một phần. */
export function spoils(k, mod = {}, late = false) {
  const { level } = toll(k);
  return {
    power: level + 0.6, xp: Math.round(170 * level * (late ? 0.35 : 1)), gold: Math.round(190 * level * (mod.gold ?? 1) * (late ? 0.35 : 1)),
    items: late ? 1 : 3, rares: late ? 0 : 1 + (mod.items ?? 0), legend: late ? 0 : Math.min(0.8, 0.12 + 0.04 * k),
    gems: late ? 0 : 1 + Math.floor(k / 5) + (mod.gems ?? 0), soul: late ? 1 : 1 + Math.floor(k / 4) + (mod.soul ?? 0),
  };
}

const newBand = () => ({ left: 0, casters: 0, rallyUntil: 0, hexAt: 0, pack: 'swarm', px: 0, pz: 0 });

/** Khe Nứt Hư Vô. `run` là lượt đang chơi (không lưu); còn lại là tiến trình. */
export class Rift {
  constructor(game) {
    this.game = game;
    this.run = null;
    this.top = 1; // bậc cao nhất được chọn
    this.best = 0; // bậc cao nhất đã khép kịp giờ
    this.wins = this.swift = 0; // số lượt kịp giờ, số lượt còn hơn nửa giờ
    this.left = []; // đồ hiếm chưa mang về được vì túi đầy
    this.last = null; // vẻ bản đồ lượt trước, để hai lượt liền không giống nhau
    this.deal();
  }

  /** Hạ Malgrath một lần là mở. Suy từ vòng nên bản lưu cũ cũng đúng. */
  get open() { return this.game.zones.depth > 1 || !this.game.boss.alive; }
  get inside() { return Boolean(this.run) && this.game.zones.id === 'rift'; }
  get mod() { return this.run ? MODS[this.run.mod] : null; }
  get luck() { return this.mod?.luck ?? 0; }
  get xp() { return this.mod?.xp ?? 1; }
  get level() { return this.run.toll.level + 0.5; }
  /** Hệ số sát thương quái của bậc, cho đòn của biến số. */
  get sting() { const { level, damage } = this.run.toll; return damage * (0.7 + 0.3 * level); }
  /** Boss đang đánh, cho thanh máu và nhạc. */
  get foe() { return this.run?.foe?.alive ? this.run.foe : null; }

  /** Rút ba thẻ mới; chỉ đổi khi vào một lượt để đóng mở bảng không thành cách chọn lại. */
  deal() {
    const left = Object.keys(MODS), { rng } = this.game;
    this.offer = Array.from({ length: 3 }, () => left.splice(rng.int(0, left.length - 1), 1)[0]);
  }

  start(tier, mod) {
    const g = this.game;
    if (!this.open) return { ok: false, reason: 'Vết nứt còn ngủ. Hạ Malgrath để đánh thức nó' };
    if (this.run || !g.zones.inTown || !g.player.alive) return { ok: false, reason: 'Chỉ bước vào được từ trong thành' };
    if (!(tier >= 1 && tier <= this.top)) return { ok: false, reason: `Bậc ${tier} chưa mở` };
    if (!this.offer.includes(mod)) return { ok: false, reason: 'Hãy chọn một thẻ' };
    const { rng, zones } = g, look = rng.pick(LOOKS.filter((l) => l !== this.last)), t = toll(tier);
    this.last = look;
    // `wait`, `at`, `fires`, `x`, `z`: chỗ ghi nhớ của biến số đang chọn.
    this.run = { tier, mod, look, toll: t, time: LIMIT, points: 0, goal: FILL, band: newBand(), foe: null, called: false, late: false, done: false, falls: 0, wait: 0, at: 0, fires: [], x: 0, z: 0, warned: 0 };
    zones.openRift({ seed: rng.int(1, 1e9), look, tier: t.level / (1 + (t.crowd - 1) * 0.3), depth: t.crowd });
    this.deal();
    g.player.refreshStats();
    g.actions.travel('rift', 'start');
    return { ok: true };
  }

  /** Quái vừa hiện ra, ở bất cứ vùng nào. Luôn xóa dấu cũ vì quái được dùng lại giữa các vùng. */
  temper(m) {
    m.vulnerable = 1;
    if (!this.run) return;
    m.maxHp = m.hp = Math.round(m.maxHp * this.run.toll.hp);
    m.damage *= this.run.toll.damage;
    this.mod.temper?.(m);
  }

  kill(m) {
    const { run } = this;
    if (!this.inside || run.done || m === run.foe) return;
    this.mod.kill?.(this, m);
    if (run.called || !m.room) return;
    run.points = Math.min(run.goal, run.points + (m.elite ? ELITE : 1) * (m.room === run.band ? 2 : 1) * (this.mod.fill ?? 1));
  }

  /** Gọi mỗi khung khi đứng ngoài thành. */
  update(dt) {
    const { run, game: g } = this;
    if (!this.inside || run.done) return;
    if (run.foe && !run.foe.alive) return this.win();
    if (!g.player.alive) return; // đang ở màn gục: đồng hồ chờ, cái giá đã tính một lần lúc đứng dậy
    this.clock(dt);
    this.mod.step?.(this, dt);
    run.rite?.();
    if (!run.called && run.points >= run.goal) this.call();
  }

  clock(dt) {
    const { run, game: g } = this;
    run.time -= dt;
    if (run.time <= 60 && !run.warned) { run.warned = 1; g.ui.toast('Còn một phút trước khi vết nứt khép lại', '#ffb04a'); }
    if (run.time > 0 || run.late) return;
    run.late = true;
    g.audio.play('roar', g.player);
    g.ui.banner('QUÁ GIỜ', 'Hạ boss gác khe vẫn được thưởng, nhưng ít hơn và không lên bậc.');
  }

  // Đầy thanh: quái thường tan hết, boss hiện ra gần người chơi.
  async call() {
    const { run, game: g } = this, { monsters, particles } = g;
    run.called = true;
    for (const m of monsters.active) if (m.alive && dist(m, g.player) < 26) particles.emit({ x: m.x, y: 1, z: m.z, count: 14, color: 0xb060ff, color2: 0x14042a, radius: 0.5, spread: 0.6, dir: [0, 1, 0], speed: 4, drag: 2, size: 0.28, life: 0.9 });
    monsters.dismiss((m) => m.alive);
    g.dungeon.respawn = Infinity;
    const at = g.events.spot(6, 9);
    g.camera.shake(0.9);
    g.audio.play('roar', at);
    let foe;
    try { foe = await guardian(g, at, run); } catch (error) { console.error(error); foe = effigy(g, at, run); }
    if (this.run !== run || !this.inside) return;
    if (!foe) { run.called = false; return; }
    run.foe = foe;
    g.effects.shockwave(foe.x, foe.z, { radius: 11, color: 0xb060ff, duration: 0.9 });
    g.lighting.flash(foe.x, 3, foe.z, 0xb060ff, 160, 0.9);
    g.audio.setMusic('boss');
    g.ui.banner(foe.name.toUpperCase(), 'Kẻ gác khe đã tới');
  }

  win() {
    const { run, game: g } = this, { tier, late, time, foe } = run, { rng, drops } = g, { x, z } = foe;
    run.done = true;
    run.up = late ? 0 : Math.max(0, tier + leap(time) - this.top);
    if (!late) {
      this.top += run.up;
      this.best = Math.max(this.best, tier);
      this.wins++;
      if (time >= LIMIT / 2) this.swift++;
    }
    g.combat.clear(); // lửa, thiên thạch đang hẹn không được giết người vừa thắng
    run.fires.length = 0;
    const s = spoils(tier, this.mod, late);
    for (let i = 0; i < s.items; i++) drops.spawn(x, z, 0, drops.loot(s.power, 1));
    for (let i = 0; i < s.rares; i++) drops.spawn(x, z, 0, drops.loot(s.power, 2));
    if (rng.chance(s.legend)) drops.spawn(x, z, 0, drops.loot(s.power, 3));
    for (let i = 0; i < s.gems; i++) drops.spawn(x, z, 0, null, matDrop(rollGem(rng), 1));
    drops.spawn(x, z, 0, null, matDrop('soul', s.soul));
    for (let i = 0; i < 6; i++) drops.spawn(x, z, Math.round(s.gold / 6), null);
    g.player.earn(Math.round(s.xp * this.xp));
    g.audio.play('legendary', foe);
    g.audio.setMusic('victory');
    g.ui.banner(late ? 'KHE NỨT ĐÃ KHÉP' : `KHÉP BẬC ${tier}`, late ? 'Quá giờ nên chỉ nhận một phần thưởng.' : run.up ? `Mở tới bậc ${this.top}. Nhặt đồ rồi bấm T để về thành.` : 'Nhặt đồ rồi bấm T để về thành.');
  }

  /** Vừa đổi vùng (`game.onZone`). Vào khe thì đo số quái để đặt mức đầy thanh, ra khỏi khe thì dọn sạch lượt. */
  moved() {
    const { run, game: g } = this;
    if (!run) return;
    if (g.zones.id === 'rift') {
      const crowd = g.monsters.active.reduce((n, m) => n + (m.elite ? ELITE : 1), 0);
      run.goal = Math.min(FILL, Math.round(crowd * SHARE));
      Object.assign(run, { x: g.player.x, z: g.player.z });
      return;
    }
    if (!run.done) g.ui.toast(`Bỏ dở Khe Nứt bậc ${run.tier}`, '#c9a86a');
    this.gather();
    this.run = null;
    g.player.refreshStats();
  }

  // Rời khe là bản đồ mất hẳn: vàng, nguyên liệu, đồ hiếm còn dưới đất theo người về; túi đầy thì gửi lại ở vết nứt.
  gather() {
    const { game: g } = this, { drops } = g.zones.records.rift, { player: p } = g;
    let kept = 0;
    const wait = this.left.length;
    for (const d of drops.active) {
      if (d.gold) p.gold += d.gold;
      else if (d.mat?.quest) g.onRelic(d.mat.quest);
      else if (d.mat) p.mats[d.mat.id] += d.mat.n;
      else if (isPrecious(d)) { if (p.inventory.add(d.item)) kept++; else this.left.push(d.item); }
    }
    drops.clear();
    if (kept) g.ui.toast(`Mang về ${kept} món hiếm còn dưới đất`, '#ffd84a');
    if (this.left.length > wait) g.ui.toast(`Túi đầy: ${this.left.length} món hiếm chờ ở Vết Nứt trong thành`, '#ff8a6a');
  }

  /** Nhận lại đồ gửi ở vết nứt, tới khi túi đầy. */
  reclaim() {
    const { inventory } = this.game.player, n = this.left.length;
    while (this.left.length && inventory.add(this.left[0])) this.left.shift();
    return n && this.left.length === n ? { ok: false, reason: 'Túi đồ đã đầy, hãy bán bớt' } : { ok: true, n: n - this.left.length };
  }

  /** Người chơi muốn rời khe: lượt chưa xong thì hỏi lại một lần. Trả về true là chưa cho đi. */
  holds() {
    const { run, game: g } = this;
    if (!this.inside || run.done || g.time < run.sure) return false;
    run.sure = g.time + 4;
    g.audio.play('deny');
    g.ui.toast('Rời đi là bỏ lượt này. Làm lại lần nữa để về thành.', '#ffb04a');
    return true;
  }

  /** Gục trong khe: đứng dậy tại chỗ, mất thời gian, được vài giây bất tử để thoát ra. */
  revive() {
    const { run, game: g } = this, p = g.player;
    if (!run.done) run.time -= TOLL;
    run.falls++;
    g.combat.clear();
    g.projectiles.clear();
    run.fires.length = 0;
    p.mistUntil = g.time + 2.5;
    g.effects.shockwave(p.x, p.z, { radius: 7, color: 0x9affe0, duration: 0.7 });
  }

  save() {
    // Tắt trang giữa lượt: đồ hiếm đang nằm dưới đất cũng gửi lại ở vết nứt.
    const ground = this.run ? this.game.zones.records.rift.drops.active.filter(isPrecious).map((d) => d.item) : [];
    return { top: this.top, best: this.best, wins: this.wins, swift: this.swift, offer: this.offer, left: [...this.left, ...ground] };
  }

  load({ top = 1, best = 0, wins = 0, swift = 0, offer = [], left = [] } = {}) {
    Object.assign(this, { top, best, wins, swift, left });
    if (offer.length === 3 && offer.every((id) => MODS[id])) this.offer = offer;
  }
}
