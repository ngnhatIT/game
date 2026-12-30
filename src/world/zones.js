import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { activeBoss } from '../entities/boss.js';
import { Drops, isPrecious } from '../loot/drops.js';
import { generateDungeon, toWorld } from './dungeon.js';
import { buildLevel } from './level.js';
import { doorOf } from './nooks.js';
import { findPath } from './pathfinding.js';
import { CRYPTS, REGIONS } from './regions.js';
import { furnish } from './themes/halls.js';
import { generateTown } from './town.js';
import { generateWild } from './wild.js';

const ORDER = Object.keys(REGIONS), LANDING = 3.2, SETTLE = 1;

// Ba ô cảnh `town`, `dungeon`, `wild`; mỗi ô chỉ dựng một vùng một lúc. Dữ liệu map, đồ rơi và `memo` của mọi vùng đã sinh thì giữ lại.
// Ô đánh nhau có `monsters` dùng chung cho các vùng thay nhau ở đó; `drops` riêng từng vùng.
export class Zones {
  constructor(game, seed, { wildSeed = seed, depth = 1 } = {}) {
    this.game = game;
    this.seed = seed;
    this.wildSeed = wildSeed;
    this.name = null;
    this.packs = {};
    this.records = {};
    this.trash = [];
    this.riftPlan = { seed, look: 'crypt', tier: 1, depth: 1 };
    this.depth = depth; // Vòng: số lần đã xuống Hầm Mộ, dùng để tăng độ khó
    for (const id of ['town', 'crypt1', 'wild']) this.#mount(id);
    this.use('dungeon');
  }

  // Bản ghi của một vùng; dữ liệu map chỉ sinh khi có người hỏi tới.
  record(id) {
    const r = (this.records[id] ??= { id, back: null, memo: {}, drops: id === 'town' ? null : new Drops(this.game) });
    r.map ??= this.#generate(id);
    return r;
  }

  #generate(id) {
    if (id === 'rift') return furnish(riftMap(this.riftPlan));
    const def = REGIONS[id], opts = { ...def, region: id, caves: def.links.filter((to) => REGIONS[to].side) };
    if (def.gen === 'town') return generateTown();
    return def.gen === 'wild' ? generateWild(this.#seedOf(id), opts) : furnish(generateDungeon(this.#seedOf(id), opts));
  }

  // Tầng hầm đổi theo vòng, vùng ngoài trời và hang giữ nguyên cả ván.
  #seedOf(id) {
    if (id === 'town') return 1;
    if (id === 'rift') return this.riftPlan.seed;
    return REGIONS[id].slot === 'dungeon' ? this.seed + CRYPTS.indexOf(id) * 101 : this.wildSeed + 5 + (ORDER.indexOf(id) - 1) * 101;
  }

  #mount(id) {
    const { slot } = REGIONS[id], old = this[slot], r = this.record(id), group = new THREE.Group();
    if (old) { // ghi lại trước: sang vòng mới thì tầng 1 thế chỗ chính nó
      old.group.visible = false;
      this.trash.push(old.group);
      old.group = old.level = old.monsters = old.site = null;
    }
    group.visible = false;
    this.game.scene.add(group);
    Object.assign(r, { group, level: buildLevel(group, r.map, makeRng(this.#seedOf(id) + (slot === 'dungeon' ? 2 : 1))), monsters: this.packs[slot] ?? null });
    this[slot] = r;
    r.monsters?.load(r.map, r.map.depth ?? this.depth);
    this.game.onMount?.(r);
  }

  /** Định bản đồ cho lượt Khe Nứt kế tiếp: `{seed, look, tier, depth}`. Bản ghi mới nên lần `enter` tới chắc chắn dựng lại. */
  openRift(plan) {
    const drops = this.records.rift?.drops ?? new Drops(this.game);
    drops.clear();
    this.riftPlan = plan;
    this.records.rift = { id: 'rift', back: null, memo: {}, drops };
  }

  // Hủy cảnh cũ sau khi cảnh mới đã lên hình một lần: three.js bỏ shader không còn ai dùng, hủy sớm thì phải biên dịch lại.
  flush() {
    for (const group of this.trash) this.#dispose(group);
    this.trash.length = 0;
  }

  // Bầy quái của hai ô, gắn sau khi mọi hệ thống khác đã sẵn sàng.
  arm(packs) {
    this.packs = packs;
    for (const slot in packs) this[slot].monsters = packs[slot];
  }

  get current() { return this[this.name]; }
  get id() { return this.current.id; }
  get inTown() { return this.name === 'town'; }
  /** Đang ở ngoài trời; Hang Quỷ Đói và Khe Nứt nằm chung ô cảnh nhưng không tính. */
  get inWild() { return Boolean(this.current.map.wild) && this.id !== 'rift'; }
  /** Sắc thái đang dùng; Khe Nứt là `rift:<vùng cho mượn chủ đề>`. */
  get look() { return this.current.map.look ?? this.id; }
  /** Vùng ngoài trời ghé gần nhất, nơi cổng ở thành dẫn ra. */
  get outside() { return REGIONS[this.wild.id].gen === 'wild' ? this.wild.id : 'wild'; }
  get bossHere() { return Boolean(this.current.map.boss); }

  use(slot) {
    if (this.name) this.current.group.visible = false;
    this.name = slot;
    this.current.group.visible = true;
    const g = this.game, { map, monsters, drops } = this.current;
    g.dungeon = map;
    g.lighting?.setMap(map);
    if (monsters) Object.assign(g, { monsters, drops });
    this.rally();
  }

  // Phe người ở vùng đang đứng. Đồng đội chỉ đi Hầm Mộ; ra ô ngoài trời mà còn trong danh sách thì quái sẽ đuổi bóng của họ.
  rally() {
    const g = this.game;
    if (g.bots) g.heroes = [g.player, ...(this.name === 'wild' ? [] : g.bots), ...(g.minions?.active ?? [])];
  }

  /** Vừa đặt chân tới: cú bấm dồn từ vùng trước không được đưa người chơi quay ngược lại. */
  get settling() { return this.game.time - this.arrivedAt < SETTLE; }

  /** Vùng này đã có cảnh sẵn, vào là tới ngay. */
  mounted(id) { return this[REGIONS[id].slot] === this.records[id]; }

  // `arrive`: 'start' điểm xuất phát, 'back' đúng chỗ đã rời, 'gate' lối nối với vùng vừa rời, 'waypoint' cạnh trụ, 'secret' cửa giấu.
  enter(id, arrive = 'start') {
    const g = this.game, p = g.player, from = this.id, fresh = !this.mounted(id);
    if (!this.inTown) this.current.back = { x: p.x, z: p.z };
    activeBoss(g)?.disengage();
    if (this.inWild) g.events.clear();
    g.combat.clear();
    g.projectiles.clear();
    this.#sweep();
    this.#hideActors();
    p.mistUntil = p.guardUntil = 0;
    p.shield = 0; // combat.clear() vừa xóa lịch hết hạn của lá chắn
    if (fresh) this.#mount(id);
    this.use(REGIONS[id].slot);
    this.arrivedAt = g.time;
    const at = this.#arrival(arrive, from);
    p.dest = p.target = p.loot = p.visit = p.act = null;
    p.place(at.x, at.z);
    // Cầu thang nằm giữa bãi quái, mà vùng dựng lại là quái đầy lại: chừa chỗ đặt chân. Hang thì không: dọn mất con cuối là hết cách hoàn thành.
    if (fresh && ['gate', 'secret'].includes(arrive) && !REGIONS[id].side) g.monsters?.dismiss((m) => !m.quest && Math.hypot(m.x - at.x, m.z - at.z) < 12);
    if (fresh && this.name === 'dungeon') for (const b of g.bots) if (b.alive) { b.act = null; b.warp(); }
    g.minions?.regroup();
    g.audio.setMusic(this.inTown ? 'town' : 'explore');
    g.onZone?.(id);
  }

  #arrival(arrive, from) {
    const { map, back } = this.current;
    const cell = arrive === 'gate' ? map.exits.find((e) => e.to === from) : arrive === 'waypoint' ? map.waypoint : arrive === 'secret' ? doorOf(map, this.id, this.game.deeds.plan)?.cell : null;
    if (cell) return landing(map, cell);
    return (arrive === 'back' && back) || { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };
  }

  // Hình gắn thẳng vào scene; vùng mới tự bật lại hình của mình ở lượt cập nhật kế.
  #hideActors() {
    const { monsters, drops } = this.current;
    this.game.bosses?.hide();
    monsters?.hide();
    this.game.minions?.hide();
    drops?.hide();
    for (const o of [this.game.boss, ...this.game.bots]) o.rig.group.visible = false;
  }

  // Hiệu ứng gắn thẳng vào scene mà các vùng chung hệ tọa độ: không dọn thì vết ở hầm hiện giữa thành.
  #sweep() {
    const { effects, decals, debris, corpses, boneFx, bloodFx, huntFx } = this.game;
    corpses?.clear();
    boneFx?.clear();
    bloodFx?.clear();
    huntFx?.clear();
    effects.clear();
    decals.clear();
    debris.clear();
  }

  /** Còn đồ hiếm dưới đất ở tầng nào đó của Hầm Mộ. */
  get treasureLeft() { return CRYPTS.some((id) => this.records[id]?.drops.active.some(isPrecious)); }

  // Sang vòng mới: sinh lại cả ba tầng; vùng khác giữ địa hình, chỉ quên những gì đã dùng.
  newDungeon() {
    const g = this.game;
    this.depth++;
    this.seed = (this.seed * 48271 + 11) % 2147483647;
    for (const r of Object.values(this.records)) r.memo = {};
    for (const id of CRYPTS) {
      const r = this.records[id];
      if (!r) continue;
      r.drops.clear();
      r.map = r.back = null;
    }
    g.combat.clear();
    g.projectiles.clear(); // trước #sweep: đạn còn giữ hình của huntFx
    this.#sweep();
    this.#mount('crypt1');
    if (this.name === 'dungeon') this.use('dungeon');
    g.boss.load(this.record('crypt3').map, this.depth);
    for (const b of g.bots) b.load(this.dungeon.map);
  }

  #dispose(group) {
    group.removeFromParent();
    const seen = new Set();
    group.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        if (!m || seen.has(m)) continue;
        seen.add(m);
        for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
        for (const u of Object.values(m.uniforms ?? {})) if (u.value?.isTexture) u.value.dispose();
        m.dispose();
      }
    });
  }
}

/** Bản đồ một lượt Khe Nứt: hầm, hoặc đất ngoài trời mặc chủ đề của vùng `look`. Chỉ có một lối về thành, không trụ, không rương. */
export function riftMap({ seed, look, tier, depth, story }) {
  const { rooms, size, links, respawn } = REGIONS.rift, opts = { region: 'rift', tier, links };
  const map = REGIONS[look]?.gen === 'wild' ? generateWild(seed, { ...opts, theme: REGIONS[look].theme }) : generateDungeon(seed, { ...opts, rooms, size });
  return Object.assign(map, { depth, respawn, waypoint: null, chest: null, look: `rift:${look === 'crypt' ? 'crypt2' : look}`, ...(story && { story, cleared: true, respawn: Infinity, shrines: [] }) }); // `story`: nghĩa địa của chương Món Nợ, không có bầy săn
}

/** Chỗ đặt chân cách cổng hoặc trụ vài bước, về phía trong vùng. */
export function landing(map, cell) {
  const from = { x: toWorld(cell.x), z: toWorld(cell.z) };
  let left = LANDING, at = from;
  for (const q of findPath(map, from.x, from.z, toWorld(map.start.cx), toWorld(map.start.cz), 0.5)) {
    const l = Math.hypot(q.x - at.x, q.z - at.z);
    if (l >= left) return { x: at.x + ((q.x - at.x) / l) * left, z: at.z + ((q.z - at.z) / l) * left };
    left -= l;
    at = q;
  }
  return at;
}
