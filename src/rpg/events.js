import { canStand, findPath, nearestFree } from '../world/pathfinding.js';
import { toCell, toWorld } from '../world/dungeon.js';
import { raidOf } from '../entities/packs.js';
import { roomLevel } from '../entities/monsters.js';
import { generateItem, itemPower } from '../loot/items.js';
import { matDrop } from '../loot/drops.js';
import { EncounterView } from '../town/encounterView.js';
import { ENCOUNTERS, lineOf } from './encounters.js';
import { RECIPES, makeSetItem } from './sets.js';

const FIRST = 35, GAP = [75, 120], TAU = Math.PI * 2;
const HORDE = { waves: 3, size: 9, few: 5, grown: 5, // dưới cấp `grown` chỉ kéo tới `few` con mỗi đợt
  warn: 3, every: 14, time: 75 };
const CHEST = { find: 90, guard: 50, foes: 13, reach: 2.6 };
const TITAN = { warn: 7, time: 150, hp: 5, scale: 1.55 };
const TITANS = ['Gorvak, Kẻ Gác Nghĩa Địa', 'Ulmar Nghìn Xiềng', 'Thống Soái Bất Tử Varn'];
const FRESH = 4; // dưới cấp này mà chương đầu chưa khép thì chưa có chuyện bất ngờ: người mới đã đủ việc để hiểu
const KINDS = ['horde', 'chest', ...Object.keys(ENCOUNTERS)], MEMORY = 4; // bốn chuyện gần nhất không lặp lại
export const CALM = 30; // tới giờ mà đang bị giữ lại thì hẹn thêm chừng này giây, kẻo vừa xong chuyện lớn đã nổ vào mặt
const FINALE = { sleep: ['wild'], crossing: ['wild', 'coral', 'ferry'] }; // đoạn kết của hai hồi: suốt chặng này không chuyện gì khác chen vào
const FAR = 30; // ngoài khoảng này người chơi không thấy

export const newBand = (x, z, level) => ({ left: 0, casters: 0, rallyUntil: 0, hexAt: 0, pack: 'swarm', px: x, pz: z, level });
export const levelAt = (map, x, z, depth) => roomLevel(Math.hypot(toCell(x) - map.start.cx, toCell(z) - map.start.cz), depth, map.tier);

// Chuyện bất ngờ ngoài hoang dã. `current` là thứ duy nhất giao diện đọc.
export class WildEvents {
  constructor(game) {
    this.game = game;
    this.current = null;
    this.clock = FIRST;
    this.recent = [];
    this.quiet = 0; // số sự kiện liền trước không phải boss
    this.view = null; // hình của gặp gỡ gần nhất, xong chuyện vẫn nằm lại cho tới chuyện sau hoặc đổi vùng
  }

  /** Cảnh truyện đang diễn hoặc sắp diễn ở vùng này, hay đứng cạnh boss còn sống: sự kiện, gặp gỡ và Đêm Huyết Nguyệt đều đợi. */
  get barred() {
    const { scenes, deeds, story, zones, bosses, player: p } = this.game, boss = bosses?.here;
    return Boolean(scenes?.quiet || deeds?.quiet || deeds?.looming || (story?.met && FINALE[story.chapter?.id]?.includes(zones.id)) || (boss?.alive && Math.hypot(boss.x - p.x, boss.z - p.z) < 36));
  }

  clear() {
    const { current } = this;
    this.view?.drop();
    this.view = null;
    if (!current) return;
    this.current = null;
    this.clock = this.game.rng.range(...GAP);
    this.game.zones.wild.monsters.dismiss((m) => m.room === current.band);
  }

  // Điểm đứng được quanh người chơi, hoặc quanh `p`; vùng hoang thông nhau nên đứng được là tới được.
  spot(min, max, p = this.game.player) {
    const { rng, dungeon } = this.game;
    for (let i = 0; i < 120; i++) { // nửa sau nhận chỗ hẹp: ngõ lúa ở Đồi Cối Xay chỉ rộng một ô
      const a = rng.range(0, TAU), r = rng.range(min, max), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (canStand(dungeon, x, z, i < 60 ? 1 : 0.6)) return { x, z };
    }
    return nearestFree(dungeon, p.x, p.z);
  }

  foe(type, at, opts) {
    const { band } = this.current, m = this.game.monsters.spawn(type, at.x, at.z, band, band.level, opts);
    m.rise();
    m.target = this.game.player;
    return m;
  }

  near(x, z) { return nearestFree(this.game.dungeon, x, z); }

  start(kind) {
    const g = this.game, { player: p } = g;
    kind ??= this.quiet >= 3 ? 'boss' : g.rng.pick(KINDS.filter((k) => !this.recent.includes(k)));
    this.recent = [...this.recent, kind].slice(-MEMORY);
    this.quiet = kind === 'boss' ? 0 : this.quiet + 1;
    if (ENCOUNTERS[kind]) return this.meet(kind);
    const at = kind === 'horde' ? { x: p.x, z: p.z } : this.spot(14, 22);
    const e = (this.current = { kind, x: at.x, z: at.z, have: 0, goal: 0, wait: 0, wave: 0, band: newBand(at.x, at.z, levelAt(g.dungeon, at.x, at.z, g.zones.depth)) });
    if (kind === 'horde') Object.assign(e, { title: 'Bầy Tràn', text: 'Mặt đất rung lên. Trụ vững qua ba đợt!', left: HORDE.time, wait: HORDE.warn, size: p.level < HORDE.grown ? HORDE.few : HORDE.size });
    if (kind === 'horde') e.goal = HORDE.waves * e.size;
    if (kind === 'chest') Object.assign(e, { title: 'Rương Nguyền Rủa', name: 'Rương Nguyền Rủa', text: 'Có thứ gì đó thì thầm gần đây. Tìm rương trước khi nó biến mất.', left: CHEST.find, goal: 1, phase: 'find' });
    if (kind === 'boss') Object.assign(e, { title: g.rng.pick(TITANS), text: 'Một thủ lĩnh cổ đại đang trồi lên.', left: TITAN.time, wait: TITAN.warn, goal: 1 });
    g.audio.play('roar', p);
    g.camera.shake(0.4);
    g.ui.banner(e.title.toUpperCase(), e.text);
  }

  // Gặp gỡ nhỏ: không rung màn hình, không biểu ngữ; chỉ một dòng trong nhật ký và một dấu trên bản đồ.
  meet(kind) {
    const g = this.game, def = ENCOUNTERS[kind], at = this.spot(def.far ? 15 : 12, 20), text = lineOf(kind, g.dungeon.region);
    this.view?.drop();
    const e = (this.current = {
      kind, name: def.name, title: def.title, text, left: def.left, x: at.x, z: at.z, have: 0, goal: 0, phase: 'find',
      band: newBand(at.x, at.z, levelAt(g.dungeon, at.x, at.z, g.zones.depth)), use: () => this.current === e && def.use?.(this, e),
    });
    const { group } = g.zones.current ?? {};
    this.view = group?.isObject3D ? new EncounterView(g, group, kind, at) : null;
    def.open?.(this, e);
    g.audio.play('gamble', e);
    g.ui.toast(text, '#e6d3a4');
    g.ui.chat?.system?.(text);
  }

  // Hạ hết quái của gặp gỡ đang diễn.
  won() { ENCOUNTERS[this.current.kind].won(this, this.current); }

  /** Khép gặp gỡ; `text` là câu cuối. */
  end(text) {
    const g = this.game;
    g.audio.play('reveal', this.current);
    g.ui.toast(text, '#e6d3a4');
    g.ui.chat?.system?.(text);
    this.current = null;
    this.clock = g.rng.range(...GAP);
  }

  // Người chơi mở rương: canh gác tỉnh dậy, hạ hết thì rương mới bật nắp.
  open() {
    const e = this.current;
    if (e?.kind !== 'chest' || e.phase !== 'find') return;
    Object.assign(e, { phase: 'guard', left: CHEST.guard, have: 0, goal: CHEST.foes, text: 'Lời nguyền bung ra! Hạ hết kẻ canh rương.' });
    for (let i = 0; i < CHEST.foes; i++) {
      const a = (i / CHEST.foes) * TAU, r = i % 2 ? 7 : 5.5;
      const at = nearestFree(this.game.dungeon, e.x + Math.sin(a) * r, e.z + Math.cos(a) * r);
      this.foe(i % 4 === 3 ? 'cultist' : 'ghoul', at, { elite: i === 0 });
    }
    this.game.audio.play('gamble', e);
  }

  kill(m) {
    const e = this.current;
    if (!e || e.kind === 'moon' || m.room !== e.band) return;
    e.have++;
    if (ENCOUNTERS[e.kind]) { if (e.have >= e.goal) this.won(); return; }
    if (e.have >= e.goal) this.win();
  }

  win() {
    const g = this.game, e = this.current, { rng, drops } = g, power = itemPower(g.zones.depth) + (g.dungeon.tier ?? 1) - 1;
    const loot = (min, rarity) => drops.spawn(e.x, e.z, 0, generateItem(rng, power, min, rarity ? { rarity } : {}));
    if (e.kind === 'horde') Object.assign(e, { x: g.player.x, z: g.player.z });
    const gold = { horde: 5, chest: 6, boss: 9 }[e.kind];
    for (let i = 0; i < gold; i++) drops.spawn(e.x, e.z, Math.round(rng.range(14, 26) * e.band.level), null);
    if (e.kind === 'horde') { loot(1); drops.spawn(e.x, e.z, 0, null, matDrop('bone', 5)); }
    if (e.kind === 'chest') { loot(2); loot(1); drops.spawn(e.x, e.z, 0, null, matDrop('soul', 1)); }
    if (e.kind === 'boss') {
      loot(2);
      if (rng.chance(0.15)) loot(3, 3);
      drops.spawn(e.x, e.z, 0, makeSetItem(rng, rng.pick(RECIPES), power));
      drops.spawn(e.x, e.z, 0, null, matDrop('soul', 3));
    }
    g.player.earn(Math.round({ horde: 60, chest: 70, boss: 160 }[e.kind] * e.band.level));
    g.audio.play('legendary', e);
    g.ui.banner('CHIẾN THẮNG', { horde: 'Bầy tràn đã tan.', chest: 'Lời nguyền vỡ, rương đã mở.', boss: `${e.title} đã gục.` }[e.kind]);
    this.current = null;
    this.clock = rng.range(...GAP);
  }

  lose() {
    const g = this.game, meet = ENCOUNTERS[this.current.kind];
    if (meet) { g.ui.toast(meet.gone, '#c9a86a'); return this.clear(); }
    g.ui.toast({ horde: 'Bầy tràn rút vào bóng tối', chest: 'Rương nguyền rủa đã tan biến', boss: `${this.current.title} chìm lại xuống đất` }[this.current.kind], '#c9a86a');
    this.clear();
  }

  update(dt) {
    const g = this.game, e = this.current;
    this.view?.update(dt);
    if (!g.player.alive) return;
    if (!e) {
      if (g.moon?.run || (g.story?.at === 0 && g.player.level < FRESH)) return;
      if ((this.clock -= dt) > 0) return;
      if (this.barred) this.clock = CALM;
      else this.start();
      return;
    }
    if (e.kind === 'moon' || e.kind === 'scene') return; // tự lo ở bloodMoon.js và scenes.js
    if ((e.left -= dt) <= 0) return this.lose();
    if (ENCOUNTERS[e.kind]) return ENCOUNTERS[e.kind].step?.(this, e, dt);
    if (e.kind === 'chest') return;
    e.wait -= dt;
    if (e.kind === 'boss') {
      if (e.foe || e.wait > 0) return;
      const m = (e.foe = this.foe('knight', e));
      m.name = e.title;
      m.titan = true;
      m.maxHp = m.hp = Math.round(m.maxHp * TITAN.hp);
      m.damage *= 1.25;
      m.r = 0.95; // rộng hơn nữa thì không lọt ô chéo cạnh cây, đứng chạy tại chỗ
      m.rig.group.scale.setScalar(TITAN.scale);
      g.camera.shake(0.8);
      return;
    }
    Object.assign(e, { x: g.player.x, z: g.player.z });
    // Đợt sau tới sớm nếu đợt trước đã sạch.
    if (e.wave < HORDE.waves && (e.wait <= 0 || (e.wave && e.have >= e.wave * e.size))) {
      e.wave++;
      e.wait = HORDE.every;
      const [many, some] = raidOf(g.dungeon.region);
      for (let i = 0; i < e.size; i++) {
        const m = this.foe(i % 5 === 4 ? some : many, this.spot(11, 16), { elite: e.wave === HORDE.waves && i === 0 });
        m.homeX = g.player.x;
        m.homeZ = g.player.z;
      }
    }
  }
}

// Toán tinh anh đi tuần từ bãi này sang bãi khác. Quái tự về `home`, nên chỉ cần dời `home`.
const MARCH = 2, PATROL_REST = 50;
export class Patrol {
  constructor(game, map) {
    this.game = game;
    this.reset(map);
  }

  reset(map = this.map) {
    this.map = map;
    this.camps = map.rooms.filter((r) => r.kind === 'normal');
    this.team = [];
    this.rest = 0;
  }

  muster() {
    const { game: g, map } = this, { player: p } = g;
    const camp = g.rng.pick(this.camps.filter((c) => Math.hypot(toWorld(c.cx) - p.x, toWorld(c.cz) - p.z) > FAR + 8));
    if (!camp) return;
    this.x = toWorld(camp.cx);
    this.z = toWorld(camp.cz);
    this.path = [];
    const band = newBand(this.x, this.z, levelAt(map, this.x, this.z, g.zones.depth) * 1.15);
    this.team = [['knight', 0, 1.5], ['ghoul', -2, 0], ['ghoul', 2, 0], ['ghoul', -1, -2], ['ghoul', 1, -2], ['cultist', 0, -3.4]].map(([type, dx, dz]) => {
      const at = nearestFree(map, this.x + dx, this.z + dz);
      return Object.assign(g.monsters.spawn(type, at.x, at.z, band, band.level), { dx, dz });
    });
  }

  update(dt) {
    // Con đã chết có thể được tái sử dụng ở bãi khác; spawn() xóa `dx` nên nhận ra được.
    const team = (this.team = this.team.filter((m) => m.alive && m.dx !== undefined)), { game: g, map } = this, { player: p } = g;
    if (g.scenes?.quiet) { // đang có cảnh: tan ngay, kể cả đang đánh nhau, không cho gì
      if (!team.length) return;
      this.team = [];
      g.monsters.dismiss((m) => team.includes(m));
      for (const m of team) g.combat.cancelOwner(m); // dismiss() bỏ sót bẫy đặt lúc không ra đòn
      for (const o of [...g.projectiles.pool.active]) if (team.includes(o.owner)) g.projectiles.remove(o);
      return;
    }
    if (!team.length) {
      if ((this.rest -= dt) > 0) return;
      this.rest = PATROL_REST;
      return this.muster();
    }
    if (team.some((m) => m.target && m.awake)) return; // con ngủ giữ mục tiêu cũ mãi
    if (!this.path.length) {
      const next = g.rng.pick(this.camps);
      this.path = findPath(map, this.x, this.z, toWorld(next.cx), toWorld(next.cz), 0.8);
      if (!this.path.length) return;
    }
    const [q] = this.path, dx = q.x - this.x, dz = q.z - this.z, l = Math.hypot(dx, dz), v = Math.min(l, MARCH * dt);
    if (l < 0.3) this.path.shift();
    else { this.x += (dx / l) * v; this.z += (dz / l) * v; }
    const hidden = Math.hypot(this.x - p.x, this.z - p.z) > FAR + 6;
    for (const m of team) {
      const x = this.x + m.dx, z = this.z + m.dz;
      if (!canStand(map, x, z, m.r)) continue;
      m.homeX = x;
      m.homeZ = z;
      if (hidden && !m.awake) m.place(x, z); // con đang ngủ không tự đi, dời hộ lúc không ai thấy
    }
  }
}
