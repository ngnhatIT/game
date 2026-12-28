import { itemPower } from '../loot/items.js';
import { matDrop } from '../loot/drops.js';
import { rollGem } from '../loot/gems.js';
import { raidOf } from '../entities/packs.js';
import { nearestFree } from '../world/pathfinding.js';
import { levelAt, newBand } from './events.js';
import { makeSetItem, RECIPES } from './sets.js';

const TAU = Math.PI * 2, RED = 0xff1f3d;
export const MIN_LEVEL = 5;
// Giây chơi ngoài trời: lần đầu, các lần sau, và lần thử lại khi bỏ dở giữa chừng.
export const FIRST = [600, 960], AGAIN = [1500, 2100], RETRY = 480;
export const NIGHT = { omen: 12, time: 120, dusk: 5, call: 5, herald: 100 };
const WAVE = { every: [9, 5], size: [4, 9], cap: 22, elite: 3, young: 0.7, grown: 8 }; // [đầu đêm, cuối đêm]; dưới cấp `grown` thì mọi con số nhân `young`
const GOALS = [18, 42, 75], SHARDS = 5; // mốc Huyết Tinh ba bậc; số viên một tinh anh để lại
const PULL = 8, LAND = 0.5; // Huyết Tinh tự bay về người trong khoảng này sau khi chạm đất
const HERALD = { name: 'Sứ Giả Huyết Nguyệt', hp: 4.6, damage: 1.15, scale: 1.7, rain: 5.5, drops: 3, radius: 2.3, escort: 5 };
const SHARD = { id: 'shard', name: 'Huyết Tinh', color: '#ff9aa4', n: 1, quest: 'moon' };
const BLOOD = RECIPES.filter((r) => r.set === 'blood');

/** Rương máu ở từng bậc. `set`: xác suất thêm một món bộ Huyết Nguyệt, `legend`: xác suất thêm một Huyền Thoại. */
export const CHEST = [
  { rares: 1, set: 0, legend: 0, gold: 5, gems: 0, mats: { cloth: 6, steel: 4, soul: 1 } },
  { rares: 2, set: 0.5, legend: 0.1, gold: 8, gems: 1, mats: { cloth: 9, steel: 6, soul: 2 } },
  { rares: 2, set: 1, legend: 0.4, gold: 12, gems: 2, mats: { cloth: 14, steel: 9, bone: 10, soul: 4 } },
];
/** Hết giờ mà chưa mở: rương sập nắp, chỉ trả bậc thấp hơn một nấc. Đó là cái giá của việc cố thêm. */
export const lateTier = (tier) => Math.max(0, tier - 1);
export const goalsFor = (level) => GOALS.map((n) => Math.round(n * (level < WAVE.grown ? WAVE.young : 1)));

const mix = ([a, b], k) => a + (b - a) * k;

/**
 * Đêm Huyết Nguyệt. Lượt đang diễn ra nằm ở `game.events.current` (kind 'moon') nên không chồng với sự kiện khác,
 * và đổi vùng, vào trận boss, sang vòng mới đều tự dẹp nó qua `events.clear()`.
 * `phase`: 'omen' chuông báo, 'find' gom Huyết Tinh (wild.js cho bấm F vào rương ở đúng phase này), 'herald' Sứ Giả.
 */
export class BloodMoon {
  constructor(game, altar = null) {
    this.game = game;
    this.altar = altar; // hình của rương
    this.run = null;
    this.clock = game.rng.range(...FIRST);
    this.k = 0; // trời đỏ tới đâu, 0 tới 1
  }

  start() {
    const g = this.game, { player: p, dungeon: d } = g, at = g.events.spot(6, 9), goals = goalsFor(p.level);
    this.where = g.zones.id;
    this.run = g.events.current = {
      kind: 'moon', phase: 'omen', title: 'Đêm Huyết Nguyệt', name: 'Rương Máu', text: 'Trăng đang đổi màu', x: at.x, z: at.z, left: NIGHT.omen, tolls: 0,
      have: 0, goals, goal: goals[0], tier: 0, wave: 0, wait: 0, foe: null, band: newBand(p.x, p.z, levelAt(d, p.x, p.z, g.zones.depth)), use: () => this.open(),
    };
    g.ui.banner('ĐÊM HUYẾT NGUYỆT', 'Chuông rung dưới đất. Người chết tới đòi chỗ nằm.');
  }

  // Quái nào ngã trong đêm cũng để lại Huyết Tinh, kể cả quái của bãi.
  kill(m) {
    if (this.run?.phase !== 'find' || !m.room) return;
    for (let i = m.elite ? SHARDS : 1; i > 0; i--) this.game.drops.spawn(m.x, m.z, 0, null, SHARD);
  }

  gather() {
    const { run: e, game: g } = this;
    if (e?.phase !== 'find') return;
    e.have++;
    const tier = e.goals.filter((n) => e.have >= n).length;
    if (tier === e.tier) return;
    e.tier = tier;
    e.goal = e.goals[Math.min(tier, 2)];
    g.audio.play('upgradeMax', g.player);
    g.effects.shockwave(e.x, e.z, { radius: 5, color: RED, duration: 0.8 });
    g.ui.toast(tier < 3 ? `Rương Máu mở được bậc ${tier}. Mở ngay, hay gom tiếp?` : 'Rương Máu đã no. Mở đi!', SHARD.color);
  }

  /** Người chơi bấm F ở rương. */
  open() {
    const { run: e, game: g } = this;
    if (e?.phase !== 'find') return;
    if (!e.tier) return void g.player.deny(`Rương còn đói: thiếu ${e.goals[0] - e.have} Huyết Tinh`);
    this.pay(e.tier);
    this.herald();
  }

  pay(tier) {
    const { run: e, game: g } = this, { rng, drops } = g, c = CHEST[tier - 1], power = this.power;
    const drop = (item, mat = null) => drops.spawn(e.x, e.z, 0, item, mat);
    for (let i = 0; i < c.rares; i++) drop(drops.loot(power, 2));
    if (rng.chance(c.set)) drop(makeSetItem(rng, rng.pick(BLOOD), power));
    if (rng.chance(c.legend)) drop(drops.loot(power, 3));
    for (const id in c.mats) drop(null, matDrop(id, c.mats[id]));
    for (let i = 0; i < c.gems; i++) drop(null, matDrop(rollGem(rng), 1));
    for (let i = 0; i < c.gold; i++) drops.spawn(e.x, e.z, Math.round(rng.range(14, 26) * e.band.level), null);
    e.opened = tier;
    g.audio.play('legendary', e);
    g.camera.shake(0.5);
    g.lighting.flash(e.x, 2.5, e.z, RED, 140, 1);
    g.effects.shockwave(e.x, e.z, { radius: 9, color: RED, duration: 0.9 });
  }

  get power() { const { zones, dungeon } = this.game; return itemPower(zones.depth) + (dungeon.tier ?? 1) - 1; }

  herald() {
    const { run: e, game: g } = this;
    this.sweep();
    Object.assign(e, { phase: 'herald', left: NIGHT.herald, wait: NIGHT.call, text: 'Kẻ đòi nợ đang tới', goal: 1, have: 0 });
    g.audio.play('bell', g.player);
    g.audio.setMusic('boss');
    g.ui.banner('SỨ GIẢ HUYẾT NGUYỆT', e.opened ? 'Rương đã mở. Giờ nó tới lấy lại.' : 'Rương vẫn khóa. Nó tới lấy phần của ngươi.');
  }

  /** Gọi mỗi khung khi đứng ngoài thành. */
  update(dt) {
    const { game: g } = this;
    if (this.run && g.events.current !== this.run) this.drop();
    this.stain(dt);
    if (this.run) this.altar?.update(dt, this.run);
    if (!g.zones.inWild || !g.player.alive || g.activeBoss) return;
    if (this.run) this.step(dt);
    else if (this.clock > 0) this.clock -= dt;
    else if (this.clear) this.start();
  }

  // Người mới, đang có chuyện khác, hoặc đứng cạnh bãi boss thì trăng đợi.
  get clear() {
    const { player: p, events, bosses, scenes } = this.game, boss = bosses?.here;
    return p.level >= MIN_LEVEL && !events.current && !scenes?.quiet && !(boss?.alive && Math.hypot(boss.x - p.x, boss.z - p.z) < 36);
  }

  step(dt) {
    const { run: e, game: g } = this;
    e.left -= dt;
    if (e.phase === 'omen') {
      if (e.tolls < 3 && NIGHT.omen - e.left > e.tolls * 3.6) { e.tolls++; g.audio.play('bell', { volume: 0.7 + e.tolls * 0.1 }); g.camera.shake(0.12 * e.tolls); }
      if (e.left > 0) return;
      Object.assign(e, { phase: 'find', left: NIGHT.time, text: 'Hạ quái lấy Huyết Tinh, nuôi Rương Máu' });
      g.audio.play('roar', g.player);
    } else if (e.phase === 'find') {
      this.magnet(dt);
      if (e.left > 0) return this.swarm(dt);
      const tier = lateTier(e.tier);
      if (tier) this.pay(tier);
      g.ui.toast(tier ? `Trăng lên đỉnh, rương sập nắp: chỉ còn bậc ${tier}` : 'Rương Máu chìm lại xuống đất, vẫn đói', '#c9a86a');
      this.herald();
    } else this.duel(dt);
  }

  swarm(dt) {
    const { run: e, game: g } = this, { player: p, monsters } = g, k = 1 - e.left / NIGHT.time;
    if ((e.wait -= dt) > 0 || e.band.left >= WAVE.cap) return;
    e.wait = mix(WAVE.every, k);
    e.wave++;
    for (const m of monsters.active) if (m.room === e.band) { m.homeX = p.x; m.homeZ = p.z; } // đêm dài, người chơi đi đâu bầy theo đó
    const size = Math.round(mix(WAVE.size, k) * (p.level < WAVE.grown ? WAVE.young : 1));
    this.raise(size, e.wave % WAVE.elite === 0);
  }

  raise(size, elite = false) {
    const { game: g } = this, [many, some] = raidOf(g.dungeon.region);
    for (let i = 0; i < size; i++) {
      const m = g.events.foe(i % 4 === 3 ? some : many, g.events.spot(10, 15), { elite: elite && i === 0 });
      m.homeX = g.player.x;
      m.homeZ = g.player.z;
      g.particles.emit({ x: m.x, y: 0.1, z: m.z, count: 10, color: RED, color2: 0x2a0008, radius: 0.5, spread: 0.3, dir: [0, 1, 0], speed: 3, drag: 1, size: 0.24, life: 0.8 });
    }
  }

  magnet(dt) {
    const { drops, player: p, time } = this.game;
    for (const d of drops.active) {
      if (d.mat?.quest !== 'moon' || time - d.born < LAND) continue;
      const dx = p.x - d.x, dz = p.z - d.z, l = Math.hypot(dx, dz);
      if (l > PULL || l < 0.1) continue;
      const v = Math.min(l, 11 * dt) / l;
      d.x += dx * v;
      d.z += dz * v;
    }
  }

  duel(dt) {
    const { run: e, game: g } = this, { player: p } = g;
    e.wait -= dt;
    if (!e.foe) { if (e.wait <= 0) this.summon(); return; }
    if (!e.foe.alive) return this.win();
    e.foe.homeX = p.x; // không có chuyện dụ nó đi xa cho hồi đầy máu
    e.foe.homeZ = p.z;
    if (e.left <= 0) {
      g.ui.toast('Trăng lặn. Sứ Giả tan theo, món nợ còn đó.', '#c9a86a');
      return this.finish();
    }
    if (!e.called && e.foe.hp < e.foe.maxHp / 2) { e.called = true; this.raise(HERALD.escort); }
    if (e.wait > 0) return;
    // Mưa máu: một giọt vào chân người chơi, các giọt còn lại chặn hai bên.
    e.wait = HERALD.rain;
    const turn = g.rng.range(0, TAU);
    for (let i = 0; i < HERALD.drops; i++) {
      const a = turn + i * Math.PI, r = i ? 3.8 : 0, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      g.combat.strike({ type: 'circle', x, z, radius: HERALD.radius }, 1.15 + i * 0.18, e.foe.damage * 0.7, e.foe, () => {
        g.particles.emit({ x, y: 0.2, z, count: 34, color: RED, color2: 0x3a0008, radius: 1.2, spread: 0.4, dir: [0, 1, 0], speed: 7, gravity: 12, drag: 1.2, size: 0.26, life: 0.8 });
        g.decals?.add(x, z, { kind: 'blood', radius: HERALD.radius, color: 0x7a0c14, life: 8 });
        g.audio.play('explosion', { x, z, volume: 0.35 });
      });
    }
  }

  summon() {
    const { run: e, game: g } = this, m = (e.foe = g.events.foe('knight', nearestFree(g.dungeon, e.x, e.z)));
    m.name = HERALD.name;
    m.maxHp = m.hp = Math.round(m.maxHp * HERALD.hp);
    m.damage *= HERALD.damage;
    m.r = 0.95; // rộng hơn nữa thì không lọt ô chéo cạnh cây
    m.rig.group.scale.setScalar(HERALD.scale);
    m.rig.dye?.(0x8a1220);
    m.rig.setTint(RED);
    e.wait = HERALD.rain;
    e.text = 'Hạ Sứ Giả trước khi trăng lặn';
    g.camera.shake(0.9);
    g.audio.play('roar', m);
    g.lighting.flash(m.x, 3, m.z, RED, 160, 1);
    g.effects.shockwave(m.x, m.z, { radius: 10, color: RED, duration: 0.9 });
  }

  win() {
    const g = this.game, { rng, drops, player: p } = g, { foe, band } = this.run, { x, z } = foe, power = this.power;
    drops.spawn(x, z, 0, drops.loot(power, 2));
    if (rng.chance(0.35)) drops.spawn(x, z, 0, makeSetItem(rng, rng.pick(BLOOD), power));
    drops.spawn(x, z, 0, null, matDrop('soul', 2));
    drops.spawn(x, z, 0, null, matDrop('cloth', 6));
    for (let i = 0; i < 8; i++) drops.spawn(x, z, Math.round(rng.range(14, 26) * band.level), null);
    p.earn(Math.round(160 * band.level));
    g.audio.play('legendary', foe);
    const look = p.wardrobe?.unlock('blood');
    g.ui.banner('TRĂNG ĐÃ LẶN', look ? 'Mở trang phục Huyết Nguyệt. Mặc ở Tủ Trang Phục.' : 'Đất uống hết máu, rồi im.');
    this.finish();
  }

  /** Trọn đêm, dù thắng hay để Sứ Giả đi. Quái còn lại tan theo trăng. */
  finish() {
    const g = this.game, { band } = this.run;
    for (const m of g.monsters.active) if (m.alive && m.room === band) g.particles.emit({ x: m.x, y: 1, z: m.z, count: 14, color: RED, color2: 0x2a0008, radius: 0.5, spread: 0.6, dir: [0, 1, 0], speed: 4, drag: 2, size: 0.28, life: 0.9 });
    g.monsters.dismiss((m) => m.alive && m.room === band); // chừa xác Sứ Giả nằm lại
    g.events.current = null;
    g.events.clock = Math.max(g.events.clock, 90); // vừa xong chuyện lớn thì cho nghỉ
    this.drop();
    this.clock = g.rng.range(...AGAIN);
  }

  // Lượt không còn là sự kiện đang chạy: rời vùng, boss tỉnh, hoặc vừa xong.
  drop() {
    const g = this.game;
    this.run = null;
    this.clock = RETRY;
    this.sweep();
    this.altar?.hide();
    if (g.zones.inWild && !g.activeBoss) g.audio.setMusic('explore');
  }

  sweep() {
    const { drops } = this.game;
    for (let i = drops.active.length - 1; i >= 0; i--) if (drops.active[i].mat?.quest === 'moon') drops.remove(drops.active[i]);
  }

  // Trời đỏ dần theo tiếng chuông, nhạt dần khi xong; sang vùng khác thì tắt ngay.
  stain(dt) {
    const g = this.game, { k } = this;
    if (this.run) this.k = Math.min(1, k + dt / NIGHT.omen);
    else this.k = g.zones.id === this.where ? Math.max(0, k - dt / NIGHT.dusk) : 0;
    if (this.k === k) return;
    g.lighting.stain(this.k);
    g.postfx.stain(this.k);
    g.weather.stain(this.k);
  }

  save() { return { clock: Math.round(this.clock) }; }
  load({ clock } = {}) { if (Number.isFinite(clock)) this.clock = clock; }
}
