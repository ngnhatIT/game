import { makeRng } from '../core/rng.js';
import { raidOf } from '../entities/packs.js';
import { inShape } from '../combat/shapes.js';
import { levelAt, newBand } from '../rpg/events.js';
import { toWorld } from './dungeon.js';
import { bareDisc, gap, groundOf, hash } from './nooks.js';
import { canStand, moveCircle, nearestFree } from './pathfinding.js';

const NEAR = 26, SEEN = 9, CLEAR = 2.6, HOME = 13; // mét: quanh người chơi mới chạy luật; thấy dấu thì nghe lời dặn; chừa lối chính; chừa đầu vùng
const PALE = '#e6d3a4', TAU = Math.PI * 2;

/**
 * Mối nguy riêng của từng vùng ngoài trời, chạy chung một khung. Mỗi vùng một dòng:
 * `n`, `r`, `apart`: số chỗ, bán kính, khoảng cách; `len`: chỗ hình dải; `chain`: mỗi chỗ là một dãy ô nối nhau;
 * `text`: câu dặn lần đầu thấy; `step(h, dt)`: luật mỗi khung. Chỗ nào cũng né lối chính, nên chỉ đi ngang thì không dính.
 */
export const HAZARDS = {
  // Ngoài tầm đèn lâu thì bầy săn kéo tới. Chó sợ lửa: gần đèn chúng chậm hẳn.
  wild: {
    n: 0, text: 'Ngoài ánh đèn và đường mòn có thứ đang rình. Thấy mắt sáng thì về đường, hoặc đứng cạnh lửa: chó sợ lửa.', warn: 9, bite: 14, again: 80, pack: 3,
    step(h, dt) {
      const { game: g, def } = h, p = g.player, t = g.time;
      for (const m of h.hunters ?? []) if (m.alive && h.lit(m)) m.slowUntil = Math.max(m.slowUntil, t + 0.3);
      if (t < h.next || !h.calm || h.fighting) return void (h.dark = Math.max(0, h.dark - dt * 2));
      const was = h.dark;
      h.dark = h.lit(p) || h.careful ? Math.max(0, was - dt * 4) : was + dt;
      if (was < def.warn && h.dark >= def.warn) { g.audio.play('roar', { x: p.x + 9, z: p.z, volume: 0.5 }); h.teach(); }
      if (h.dark < def.bite) return;
      Object.assign(h, { dark: 0, next: t + def.again });
      const at = g.events.spot(9, 12), band = newBand(at.x, at.z, levelAt(g.dungeon, at.x, at.z, g.zones.depth));
      h.hunters = Array.from({ length: def.pack }, (_, i) => { const o = nearestFree(g.dungeon, at.x + (i - 1) * 1.6, at.z); return h.wake('hound', o, band); });
      g.audio.play('roar', at);
    },
  },
  // Bùn: chậm ngay, đứng lâu thì lún và đau. Quái lội vào cũng chậm.
  swamp: {
    n: 15, r: [2.5, 3.5], apart: 8, text: 'Cọc buộc giẻ vây quanh chỗ bùn lún. Lội nhanh thì qua, đứng lâu thì chìm. Quái lội vào cũng chậm chân.', hold: 2.2, full: 4.5,
    step(h, dt) {
      const { game: g, def } = h;
      let deep = 0;
      for (const s of h.close) {
        const inside = h.treads(s);
        s.load = Math.max(0, Math.min(def.full, s.load + (inside ? h.careful ? 0 : dt : -dt * 2.5)));
        s.state = s.load / def.full;
        if (inside) { h.drag(0.62); deep = Math.max(deep, s.state); if (s.load >= def.hold && !h.careful) h.sting(s, 0.045, 0.8); }
        for (const m of h.foes(s)) m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + 0.3);
      }
      h.sink = deep * 0.75;
    },
  },
  // Khe phun lửa: khe gần nhất rền lên, vệt đỏ hiện rồi mới phun.
  ash: {
    n: 16, r: [2.4, 2.8], apart: 8, text: 'Khe nứt nào rền lên là sắp phun. Lùi ra, và để lũ quái đứng lại đó.', every: [4.5, 7], warn: 1.5,
    step(h) {
      const { game: g, def } = h;
      if (g.time < h.next) return;
      h.next = g.time + g.rng.range(...def.every);
      const ready = h.close.filter((s) => gap(s, g.player) < 15 && !(h.careful && gap(s, g.player) < s.r + 3)).sort((a, b) => gap(a, g.player) - gap(b, g.player)).slice(0, 4);
      if (!ready.length) return;
      const s = g.rng.pick(ready);
      h.burst(s, def.warn, 0.16, 0.34, () => {
        g.effects.shockwave(s.x, s.z, { radius: s.r + 1, color: 0xff7a2a, duration: 0.5 });
        g.combat.during(0.55, (k, dt) => {
          g.particles.emit({ x: s.x, y: 0.2, z: s.z, count: Math.ceil(dt * 260), color: 0xffc060, color2: 0xc02a00, radius: 0.6, spread: 0.13, dir: [0, 1, 0], speed: 15 * (1 - k * 0.5), gravity: 12, drag: 0.7, size: 0.75, life: 0.7 });
          g.particles.emit({ x: s.x, y: 1.5, z: s.z, count: Math.ceil(dt * 40), color: 0x2a201c, color2: 0x0a0807, blend: 'normal', radius: 0.8, spread: 0.3, dir: [0, 1, 0], speed: 5, drag: 1, size: 1.3, life: 1.6 });
        });
        g.debris.burst(s.x, 0.3, s.z, { kind: 'stone', count: 12, up: 8, color: 0x5a4a44 });
        g.lighting.flash(s.x, 2, s.z, 0xff7a2a, 70, 0.6);
        g.audio.play('explosion', { x: s.x, z: s.z, volume: 0.6 });
      });
    },
  },
  // Chuông ba tiếng thì mộ mở. Đứng lên nấm mộ thì mộ ấy nằm yên.
  abbey: {
    n: 24, r: [1.1, 1.1], apart: 3.4, text: 'Chuông gõ ba tiếng thì mộ mở. Đứng lên nấm nào, người dưới nấm ấy ngủ tiếp.', first: 20, every: 70, beat: 1.6, most: 3,
    step(h) {
      const { game: g, def } = h, t = g.time, p = g.player;
      if (!h.toll) {
        if (!h.next) h.next = t + def.first;
        if (t < h.next || !h.calm || h.careful) return;
        const near = h.close.filter((s) => gap(s, p) < 15).sort((a, b) => gap(a, p) - gap(b, p)).slice(0, def.most);
        if (near.length < 1) return;
        h.toll = { spots: near, n: 0, at: t };
        h.teach();
      }
      const { toll } = h;
      for (const s of toll.spots) s.state = Math.min(1, (toll.n - 1 + (t - toll.at + def.beat) / def.beat) / 3);
      if (t < toll.at) return;
      if (toll.n < 3) { g.audio.play('bell', { x: p.x, z: p.z - 12, volume: 0.9 }); g.camera.shake(0.08); toll.n++; toll.at = t + def.beat; return; }
      for (const s of toll.spots) {
        s.state = 0;
        if (gap(s, p) < s.r + 0.8) { h.calmed(s); continue; }
        const types = raidOf(h.map.region);
        h.wake(types[0], s, newBand(s.x, s.z, levelAt(g.dungeon, s.x, s.z, g.zones.depth)));
        g.debris.burst(s.x, 0.3, s.z, { kind: 'stone', count: 8 });
      }
      Object.assign(h, { toll: null, next: t + def.every });
    },
  },
  // Băng mỏng: chạy qua thì được, dừng lại hay cả bầy xúm vào thì vỡ.
  frost: {
    n: 14, r: [2.6, 3.4], apart: 8, text: 'Băng trong là băng mỏng. Chạy qua được, đứng lại thì vỡ. Cả bầy xúm vào thì càng mau vỡ.', full: 1.7, mend: 12,
    step(h, dt) {
      const { game: g, def } = h;
      for (const s of h.close) {
        const p = h.treads(s), foes = h.foes(s);
        if (g.time < s.broken) { if (p) h.drag(0.7); for (const m of foes) m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + 0.3); continue; }
        const weight = (p && !h.careful ? 1 : 0) + (foes.length >= 2 ? 0.8 : 0), was = s.load;
        s.load = Math.max(0, s.load + (weight ? weight * dt : -dt * 0.8));
        s.state = Math.min(0.99, s.load / def.full);
        if (Math.floor((was / def.full) * 3) < Math.floor((s.load / def.full) * 3)) g.audio.play('shatter', { x: s.x, z: s.z, volume: 0.25 });
        if (s.load < def.full) continue;
        Object.assign(s, { load: 0, state: 1, broken: g.time + def.mend });
        if (p) { h.hurt(0.1); g.player.chill(1.6); }
        for (const m of foes) h.bite(m, 0.32, 1.8);
        g.debris.burst(s.x, 0.3, s.z, { kind: 'ice', count: 16 });
        g.audio.play('shatter', s);
        g.effects.shockwave(s.x, s.z, { radius: s.r, color: 0xa8e8ff, duration: 0.5 });
      }
    },
  },
  // Vỏ muối: giẫm một ô thì sụp lan theo dãy. Chạy ngang ra, đừng chạy dọc.
  salt: {
    n: 7, r: [1.9, 1.9], apart: 13, chain: 5, gapOf: 3.1, text: 'Vỏ muối rỗng, giẫm một ô thì cả dãy sụp theo nhau. Bước ngang ra, để lũ đuổi sau rơi xuống.', warn: 1, lag: 0.32, mend: 18,
    step(h, dt) {
      const { game: g, def } = h, t = g.time;
      for (const s of h.close) {
        if (t < s.broken) { if (h.treads(s)) h.drag(0.75); continue; }
        if (s.due) { s.state = Math.min(0.9, s.state + dt); continue; }
        s.state = 0;
        const p = h.treads(s) && !h.careful;
        s.load = p || h.foes(s).length >= 2 ? s.load + dt : 0;
        if (s.load < 0.2) continue;
        for (const o of h.spots) if (o.group === s.group && !o.due && t >= o.broken) {
          o.due = true;
          h.burst(o, def.warn + Math.abs(o.k - s.k) * def.lag, 0.12, 0.36, () => {
            Object.assign(o, { due: false, load: 0, state: 1, broken: g.time + def.mend });
            g.debris.burst(o.x, 0.2, o.z, { kind: 'stone', count: 7, color: 0xe8dcd4 });
            g.particles.emit({ x: o.x, y: 0.2, z: o.z, count: 22, color: 0xf0e6dc, color2: 0x8a7a70, blend: 'normal', radius: 1.2, spread: 0.7, up: 0.5, speed: 3, drag: 2, size: 0.4, life: 0.9 });
            g.audio.play('slam', { x: o.x, z: o.z, volume: 0.4 });
          }, 0.9);
        }
      }
    },
  },
  // Triều: vũng cạn lúc ròng, thành dòng kéo lúc lên. Nước rút để lại chút của.
  harbor: {
    n: 11, r: [3.4, 4.6], apart: 10, text: 'Triều lên thì vũng thành dòng kéo, chậm chân và rát. Triều rút thì đi thẳng qua được, có khi sóng còn bỏ lại vài đồng.', tide: 44,
    step(h) {
      const { game: g, def } = h, k = (g.time % def.tide) / def.tide, smooth = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
      const level = smooth(0.42, 0.55, k) * (1 - smooth(0.88, 1, k)), was = h.level;
      h.level = level;
      for (const s of h.close) {
        s.state = level;
        if (level < 0.5) continue;
        if (h.treads(s)) { h.drag(0.58); if (!h.careful && level > 0.9) h.sting(s, 0.035, 1.1); }
        for (const m of h.foes(s)) m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + 0.3);
      }
      if (was < 0.5 && level >= 0.5 && h.close.length) g.audio.play('mist', { x: h.close[0].x, z: h.close[0].z, volume: 0.6 });
      if (!(was >= 0.5 && level < 0.5)) return;
      const s = h.close.filter((o) => gap(o, g.player) > o.r).sort((a, b) => gap(a, g.player) - gap(b, g.player))[0];
      if (!s) return;
      for (let i = 0; i < 2; i++) g.drops.spawn(s.x, s.z, Math.round(g.rng.range(8, 14) * levelAt(g.dungeon, s.x, s.z, g.zones.depth)), null);
    },
  },
  // Đứng yên thì san hô mọc lên chân. Bước đi lúc sắp kín thì vỏ vỡ, mảnh văng trúng quái.
  coral: {
    n: 0, text: 'Đứng yên ở đây thì san hô mọc lên chân. Bước đi là vỡ. Vỡ lúc sắp kín thì mảnh văng trúng cả bầy.', from: 2.5, full: 8,
    step(h, dt) {
      const { game: g, def } = h, p = g.player, still = Math.hypot(p.x - h.x, p.z - h.z) < 0.7;
      if (!still || g.zones.settling) {
        const k = h.grown;
        Object.assign(h, { x: p.x, z: p.z, dark: 0, grown: 0, stone: false });
        if (k > 0.05) g.audio.play('shatter', { x: p.x, z: p.z, volume: 0.2 + k * 0.5 });
        if (k < 0.5) return;
        g.effects.shockwave(p.x, p.z, { radius: 4.2, color: 0x4fe6cc, duration: 0.45 });
        g.debris.burst(p.x, 0.5, p.z, { kind: 'stone', count: 12, color: 0xc06a8a });
        for (const m of g.enemies()) if (m.alive && gap(m, p) < 4.2 + m.r) h.bite(m, 0.1 + 0.25 * k, 0.6);
        return;
      }
      if (h.stone || h.careful || g.ui.inventory.isOpen || g.ui.tree.isOpen) return; // đang xem túi hay cây kỹ năng thì tha
      h.dark += dt * (p.act ? 0.5 : 1); // đang đánh thì mọc chậm bằng nửa
      if (h.dark > def.from) h.teach();
      h.grown = Math.min(1, Math.max(0, (h.dark - def.from) / (def.full - def.from)));
      if (h.grown < 1) return;
      h.stone = true; // bỏ máy đứng đó thì chỉ đau một lần
      h.hurt(0.12);
      h.drag(0.5, 2);
      g.audio.play('shatter', p);
    },
  },
  // Gió quét theo nhịp dọc những dải lúa rạp: đứng ngoài dải thì không sao, quái đứng trong thì bị hất đi.
  mill: {
    n: 12, r: [1.3, 1.3], len: 9, apart: 9.5, text: 'Lúa rạp ở đâu là gió quét ở đó. Nghe gió rít thì bước ra khỏi dải, cứ để quái đứng trong.', every: [7, 9], warn: 1.7,
    step(h) {
      const { game: g, def } = h;
      if (g.time < h.next) return;
      h.next = g.time + g.rng.range(...def.every);
      const near = h.close.filter((s) => !(h.careful && inShape(s.shape, g.player.x, g.player.z, 3))).sort((a, b) => gap(a, g.player) - gap(b, g.player)).slice(0, 3);
      if (near.length) g.audio.play('mist', { x: near[0].x, z: near[0].z, volume: 0.8 });
      for (const s of near) {
        const dx = Math.sin(s.yaw), dz = Math.cos(s.yaw);
        h.burst(s, def.warn, 0.09, 0.14, () => {
          for (let i = 0; i < 5; i++) g.particles.emit({ x: s.x + dx * i * 1.8, y: 0.7, z: s.z + dz * i * 1.8, count: 12, color: 0xe0c070, color2: 0x6a4a1a, blend: 'normal', radius: 1.1, dir: [dx, 0.18, dz], spread: 0.14, speed: 17, drag: 1.6, size: 0.17, life: 0.8 });
          if (h.treads(s)) h.push(g.player, dx, dz, 4.2);
          for (const m of h.foes(s)) if (!m.heavy) m.shove?.(dx * 3.2, dz * 3.2);
        }, 0.7);
      }
    },
  },
};

const cache = new WeakMap();
/** Chỗ nguy hiểm của vùng: suy từ bản đồ nên lần nào vào cũng đúng chỗ, né lối chính, né mọi vật và ngõ cụt đã đặt. */
export function spotsOfHazard(map, region, plan) {
  if (cache.has(map)) return cache.get(map);
  const def = HAZARDS[region], out = [];
  cache.set(map, out);
  if (!def?.n) return out;
  const { way, taken, start } = groundOf(map, region, plan), rng = makeRng(hash(region) + map.start.cx * 91 + map.start.cz * 7), lair = map.arena;
  const keep = [...taken, ...map.rooms.filter((r) => r.kind === 'lair').map((r) => ({ x: toWorld(r.cx), z: toWorld(r.cz) }))];
  const fits = (x, z, r) => gap(start, { x, z }) > HOME + r && way.every((p) => Math.hypot(p.x - x, p.z - z) > r + CLEAR) && keep.every((p) => Math.hypot(p.x - x, p.z - z) > r + 2)
    && !(lair && Math.hypot(lair.x - x, lair.z - z) < lair.radius + r + 2) && bareDisc(map, x, z, r);
  const beads = (x, z, yaw) => { // các vòng tròn phủ kín hình của một chỗ
    const n = def.chain ?? (def.len ? 7 : 1), pace = def.chain ? def.gapOf : def.len ? def.len / 6 : 0;
    return Array.from({ length: n }, (_, k) => ({ x: x + Math.sin(yaw) * pace * k, z: z + Math.cos(yaw) * pace * k, k }));
  };
  const pool = [];
  for (let z = 6; z < map.size * 2 - 6; z += 1.5) for (let x = 6; x < map.size * 2 - 6; x += 1.5) if (canStand(map, x, z, 0.5)) pool.push({ x, z, d: 0 });
  for (const p of pool) p.d = way.reduce((m, q) => Math.min(m, Math.hypot(q.x - p.x, q.z - p.z)), 99) + rng.range(0, 12); // gần đường trước: đi ngang phải thấy
  pool.sort((a, b) => a.d - b.d);
  let group = 0;
  for (const p of pool) {
    if (group >= def.n) break;
    const r = rng.range(...def.r), turn = rng.range(0, TAU);
    let yaw = turn, list = null;
    for (let i = 0; !list && i < (def.len ? 8 : 1); i++) { // dải thì xoay tới khi nằm lọt giữa hai hàng vật cản
      yaw = turn + (i * TAU) / 8;
      const row = beads(p.x, p.z, yaw);
      if (row.every((o) => fits(o.x, o.z, r) && out.every((s) => Math.hypot(s.x - o.x, s.z - o.z) > (def.chain || def.len ? def.apart * 0.6 : def.apart)))) list = row;
    }
    if (!list) continue;
    for (const o of def.chain ? list : [p]) {
      const s = { x: o.x, z: o.z, r, yaw, k: o.k ?? 0, group, load: 0, state: 0, broken: -1, due: false, stung: 0 };
      s.shape = def.len ? { type: 'line', x: s.x, z: s.z, yaw, length: def.len, width: r * 2 } : { type: 'circle', x: s.x, z: s.z, radius: r };
      out.push(s);
    }
    group++;
  }
  return out;
}

/** Luật mối nguy của vùng đang dựng. Không ghi gì vào bản lưu ngoài việc đã dặn hay chưa; hình ở town/hazardView.js chỉ đọc `spots`, `grown`, `dark`. */
export class Hazards {
  constructor(game, record) {
    Object.assign(this, { game, record, map: record.map, def: HAZARDS[record.map.region], spots: null, close: [], next: 0, dark: 0, sink: 0, grown: 0, level: 0, x: 0, z: 0, toll: null, stone: false, hunters: null });
  }

  /** Đang tự đi thì bước chân tự né: không dính, để V còn dùng được. */
  get careful() { return Boolean(this.game.guide?.on); }
  // Mấy luật gọi quái phải nhường truyện, boss và sự kiện.
  get calm() {
    const { game: g } = this;
    return Boolean(g.story?.at > 0) && !g.activeBoss && !g.events?.current && !g.events?.barred && !g.zones.settling;
  }
  get fighting() { const { enemyList, player: p } = this.game; return enemyList.some((m) => m.alive && m.target === p && gap(m, p) < 14); }

  /** Trong tầm đường mòn hoặc ánh lửa. */
  lit(o) { return this.map.trailAt(o.x, o.z) < 8.5 || this.map.lights.some((l) => gap(l, o) < 7); }
  /** Người chơi đang giẫm lên chỗ `s`; đang lướt hay nhảy qua thì không tính. */
  treads(s) { const { player: p } = this.game; return p.alive && !p.invulnerable && !(p.dash?.time > 0) && !(p.y > 0.3) && inShape(s.shape, p.x, p.z, 0); }
  foes(s) { return this.game.enemyList.filter((m) => m.alive && !m.boss && !m.invulnerable && inShape(s.shape, m.x, m.z, 0)); }

  drag(k, seconds = 0.15) { const { player: p, time } = this.game; Object.assign(p, { dragBy: k, dragUntil: time + seconds }); }
  sting(s, share, every) { if (this.game.time < s.stung) return; s.stung = this.game.time + every; this.hurt(share); }
  // Đất không giết người: cùng lắm chỉ còn thoi thóp.
  hurt(share) { const { game: g } = this, p = g.player, raw = Math.min(p.maxHp * share, (p.hp - 1) / 1.1); if (raw >= 1) g.combat.hurtHero(p, raw); }

  /** Đất cắn quái: `share` máu tối đa, tinh anh và kẻ to xác chỉ chịu một phần năm. Công tính cho người chơi. */
  bite(m, share, hold = 0) {
    const { game: g } = this;
    if (!m.alive || m.invulnerable || m.boss) return;
    const n = Math.max(1, Math.round(m.maxHp * share * (m.heavy ? 0.2 : 1)));
    m.hp -= n;
    m.lastHit = g.time;
    m.byPlayer = true;
    m.rig.flash(0.35);
    g.ui.damageNumber(m.x, m.rig.height, m.z, n, 'ally', m);
    if (m.hp <= 0) return m.die(g.player);
    if (hold) g.combat.hold(m, hold);
  }

  /** Vệt đỏ báo trước `delay` giây rồi mới trúng, trúng cả người lẫn quái. */
  burst(s, delay, share, foe, then, hold = 0) {
    const { game: g } = this;
    s.state = 0.01;
    s.from = g.time;
    s.to = g.time + delay;
    g.combat.strike(s.shape, delay, 0, null, () => {
      s.from = s.to = 0;
      s.state = 0;
      if (this.treads(s) && !this.careful) this.hurt(share);
      for (const m of this.foes(s)) this.bite(m, foe, hold);
      then();
    });
  }

  push(p, dx, dz, far) { const { game: g } = this; g.combat.during(0.3, (_, dt) => moveCircle(g.dungeon, p, (dx * far * dt) / 0.3, (dz * far * dt) / 0.3)); }

  wake(type, at, band) {
    const { game: g } = this, m = g.monsters.spawn(type, at.x, at.z, band, band.level, {});
    m.rise();
    m.target = g.player;
    return m;
  }

  calmed(s) {
    const { game: g } = this;
    g.effects.shockwave(s.x, s.z, { radius: 2.4, color: 0xffe2a0, duration: 0.6 });
    g.audio.play('reveal', { x: s.x, z: s.z, volume: 0.6 });
    g.player.earn(Math.round(12 * levelAt(g.dungeon, s.x, s.z, g.zones.depth)));
    g.ui.toast('Người dưới mộ ngủ tiếp.', PALE);
  }

  teach() {
    const { memo } = this.record, { ui } = this.game;
    if (memo.hazard) return;
    memo.hazard = true;
    ui.toast(this.def.text, PALE);
    ui.chat?.system?.(this.def.text);
  }

  update(dt) {
    const { game: g } = this, p = g.player;
    if (!this.spots) { // khung đầu: lúc vùng lên cảnh lần đầu thì bộ máy việc chưa có
      if (!g.deeds || !g.events) return;
      this.spots = spotsOfHazard(this.map, this.map.region, g.deeds.plan).map((s) => ({ ...s }));
    }
    if (!dt || !g.running || g.dungeon !== this.map || !p.alive) return;
    this.sink = 0;
    this.close = this.spots.filter((s) => gap(s, p) < NEAR);
    for (const s of this.spots) {
      if (s.to && g.time > s.to + 0.3) Object.assign(s, { from: 0, to: 0, state: 0, due: false }); // đổi vùng giữa chừng thì đòn đã bị xóa
      if (s.from && g.time < s.to) s.state = (g.time - s.from) / (s.to - s.from);
    }
    if (this.close.some((s) => gap(s, p) < s.r + SEEN)) this.teach();
    this.def.step(this, dt);
  }
}
