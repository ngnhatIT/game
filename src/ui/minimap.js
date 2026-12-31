import { CELL } from '../core/config.js';
import { cellAt, toCell, toWorld } from '../world/dungeon.js';
import { REGIONS } from '../world/regions.js';
import { nextStop, waysOf } from '../rpg/guide.js';
import { RARITIES } from '../loot/items.js';
import { SHRINES, cofferReady, shrineKinds, shrineReady } from '../rpg/shrines.js';
import { cssVar, el, flag, put, rimPoint } from './dom.js';

const PX = 8, SIGHT = 11, VIEW = 34; // px mỗi ô trên bản vẽ sẵn, tầm soi (ô), số ô hiện theo bề ngang
// Bản đồ phủ: px mỗi ô trên lớp địa hình, số đơn vị world theo bề cao màn hình, độ dẹt do camera nhìn chếch 45°.
const TILE = 20, SPAN = 105, TILT = Math.SQRT1_2;
const BEAT = 1 / 24; // nhịp vẽ (giây)
const GLYPHS = {
  page: 'M-5 -7H3L6 -4V7H-5Z',
  way: 'M-6 7V-1A6 6 0 0 1 6 -1V7Z', waypoint: 'M0 -8L3 -3 8 0 3 3 0 8 -3 3 -8 0 -3 -3Z', shrine: 'M-2.2 -8H2.2V-3.6H6.5V0.6H2.2V8H-2.2V0.6H-6.5V-3.6H-2.2Z',
  secret: 'M-6 7V-1A6 6 0 0 1 6 -1V7H3V-1A3 3 0 0 0 -3 -1V7Z', nook: 'M-6 -6H6V6H-6ZM-3 -3V3H3V-3Z',
  star: 'M0 -9L2.3 -3.2 8.6 -2.8 3.8 1.2 5.3 7.3 0 4 -5.3 7.3 -3.8 1.2 -8.6 -2.8 -2.3 -3.2Z',
  coffer: 'M-7 -1.2A5 5 0 0 1 -2 -6H2A5 5 0 0 1 7 -1.2ZM-7 0.4H7V6H-7Z', gem: 'M0 -6L6 0 0 6 -6 0Z', dot: 'M-5 0A5 5 0 0 1 5 0A5 5 0 0 1 -5 0Z', arrow: 'M8 0L-6 7 -2.5 0 -6 -7Z', pin: 'M0 9L-5.4 1A6.4 6.4 0 1 1 5.4 1Z',
};
const SITES = { waypoint: '#6fe0ff', npc: '#ffc46a', rift: '#c07aff', page: '#ffe2a8', deed: '#ffe2a8', nook: '#d8b070', secret: '#b8a8ff' }, COFFER = '#ffc04a', SPENT = '#5d574c';

/** Đồ từ Huyền Thoại còn nằm dưới đất: luôn có dấu, kể cả ngoài khung hay chỗ chưa khám phá. */
export const treasures = (game) => (game.zones.inTown ? [] : game.drops?.active ?? []).filter((d) => d.item?.rarity >= 3);

export { waysOf };

/** Mốc cần tới: chỗ kế tiếp của cốt truyện, của từng việc (kể cả người giao khi đã xong), rồi bãi boss và sự kiện. Việc đang theo dõi thì to hơn. */
export function goalsOf(game, ways) {
  const { quests, events, zones, bosses, rift, story, guide, deeds } = game, out = [];
  const add = (job, color, size) => {
    const stop = nextStop(game, job, ways);
    if (stop && !(stop.kind === 'boss' && zones.current.map.arena)) out.push({ at: stop.at, color, size: guide?.job === job ? size + 1.5 : size }); // bãi boss đã có dấu đỏ bên dưới
  };
  if (story) add('story', '#f1e7cf', 7);
  for (const j of deeds?.active ?? []) add(j, '#8fe8c8', 6);
  for (const q of quests?.active ?? []) add(q, '#ffd84a', 6);
  // Bãi boss vùng chưa hạ: chỉ hướng từ đầu, khỏi phải mò.
  const { arena } = zones.current?.map ?? {};
  if (arena && bosses?.here?.alive) out.push({ at: arena, color: '#ff2a1c', size: 6.5, name: arena.name });
  const prey = rift?.trail();
  if (prey) out.push({ at: prey, color: SITES.rift, size: 6 });
  // Bầy Tràn bám theo người chơi nên không cần mốc.
  if (events?.current && events.current.kind !== 'horde' && events.current.x !== undefined) out.push({ at: events.current, color: '#ff5a36', size: 7.5 });
  return out;
}

export class Minimap {
  constructor(game, root) {
    this.game = game;
    this.canvas = el('canvas', '', el('div', 'minimap iron', root));
    this.wide = el('div', 'automap');
    root.prepend(this.wide); // dưới thanh chiêu, bình máu, thanh boss và mọi bảng
    this.wideCanvas = el('canvas', '', this.wide);
    const title = el('div', 'automap-title', this.wide);
    this.place = el('b', '', title);
    this.foes = el('span', '', title);
    for (const [mark, name, color] of [['◆', 'lối đi', '#7fa4ff'], ['✦', 'trụ', SITES.waypoint], ['✝', 'bàn thờ', '#e8dcbe'], ['■', 'rương', COFFER], ['●', 'quái', '#e0402f'], ['★', 'đồ Huyền Thoại', '#ff8000'], ['◆', 'việc cần làm', '#ffd84a']]) {
      const row = el('span', 'automap-key', title, `${name} `);
      cssVar(el('i', '', row, mark), 'color', color);
    }
    this.isOpen = false;
    this.glyphs = {}; // Path2D dựng khi cần
    this.acc = 0;
    this.maps = new WeakMap(); // nhớ phần đã khám phá của từng vùng
  }

  /** Chuyển giữa bản đồ góc và bản đồ phủ màn hình. */
  toggle() {
    this.isOpen = !this.isOpen;
    flag(this.wide, 'on', this.isOpen);
    this.acc = BEAT; // vẽ ngay ở khung này
    this.drawn = null;
  }

  resize(dpr) {
    this.canvas.width = this.canvas.height = Math.round(this.canvas.clientWidth * dpr);
    const k = Math.min(dpr, 1.5); // phủ toàn màn hình nên giới hạn để đỡ tốn fill
    this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) * k;
    this.wideCanvas.width = Math.round(this.wide.clientWidth * k);
    this.wideCanvas.height = Math.round(this.wide.clientHeight * k);
    this.drawn = null;
  }

  // Vẽ trọn hầm ngục một lần; phần đã khám phá được chép dần sang canvas `explored`.
  prerender(d) {
    this.dungeon = d;
    this.last = -1;
    this.land = null;
    const known = this.maps.get(d);
    if (known) return Object.assign(this, known);
    this.explored = document.createElement('canvas');
    this.seen = new Uint8Array(d.size * d.size);
    this.depth = new Int16Array(d.size * d.size);
    this.queue = new Int32Array(d.size * d.size);
    this.full = document.createElement('canvas');
    for (const c of [this.full, this.explored]) c.width = c.height = d.size * PX;
    const g = this.full.getContext('2d');
    for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) {
      const c = cellAt(d, x, z), px = x * PX, pz = z * PX;
      if (c) {
        g.fillStyle = (x * 7 + z * 13) % 5 ? '#3d362c' : '#443c31';
        g.fillRect(px, pz, PX, PX);
        if (c === 2) { // liền nhau thì nối thành khối như bản phủ, để ruộng lúa không vụn thành chấm
          const l = cellAt(d, x - 1, z) === 2 ? 0 : 2, t = cellAt(d, x, z - 1) === 2 ? 0 : 2;
          g.fillStyle = '#8b7d64';
          g.fillRect(px + l, pz + t, PX - l - (cellAt(d, x + 1, z) === 2 ? 0 : 2), PX - t - (cellAt(d, x, z + 1) === 2 ? 0 : 2));
        }
        continue;
      }
      g.fillStyle = '#b3a27e';
      if (cellAt(d, x + 1, z)) g.fillRect(px + PX - 2, pz, 2, PX);
      if (cellAt(d, x - 1, z)) g.fillRect(px, pz, 2, PX);
      if (cellAt(d, x, z + 1)) g.fillRect(px, pz + PX - 2, PX, 2);
      if (cellAt(d, x, z - 1)) g.fillRect(px, pz, PX, 2);
    }
    const { seen, depth, queue, full, explored } = this;
    this.maps.set(d, { seen, depth, queue, full, explored });
  }

  // Địa hình của bản phủ: sàn chỉ sẫm nhẹ, nét tường sáng có viền tối để đọc được trên mọi nền. Chỉ giữ một lớp, dựng lại từ `seen` khi đổi vùng.
  survey() {
    this.land = document.createElement('canvas');
    this.land.width = this.land.height = this.dungeon.size * TILE;
    this.pen = this.land.getContext('2d');
    this.seen.forEach((on, i) => on && this.tile(i));
  }

  tile(i) {
    const { dungeon: d, pen: g } = this, x = i % d.size, z = (i / d.size) | 0, px = x * TILE, pz = z * TILE, c = cellAt(d, x, z);
    this.drawn = null;
    if (c) {
      g.fillStyle = 'rgba(10,8,6,.4)';
      g.fillRect(px, pz, TILE, TILE);
      if (c !== 2) return;
      // Ô chắn liền nhau nối thành một khối, để nhà cửa không vụn ra từng chấm.
      const l = cellAt(d, x - 1, z) === 2 ? 0 : 5, t = cellAt(d, x, z - 1) === 2 ? 0 : 5;
      g.fillStyle = 'rgba(214,196,156,.4)';
      g.fillRect(px + l, pz + t, TILE - l - (cellAt(d, x + 1, z) === 2 ? 0 : 5), TILE - t - (cellAt(d, x, z + 1) === 2 ? 0 : 5));
      return;
    }
    for (const [w, color] of [[8, 'rgba(8,6,4,.8)'], [4, '#e2d1a6']]) {
      g.fillStyle = color;
      if (cellAt(d, x + 1, z)) g.fillRect(px + TILE - w, pz, w, TILE);
      if (cellAt(d, x - 1, z)) g.fillRect(px, pz, w, TILE);
      if (cellAt(d, x, z + 1)) g.fillRect(px, pz + TILE - w, TILE, w);
      if (cellAt(d, x, z - 1)) g.fillRect(px, pz, TILE, w);
    }
  }

  // Loang theo sàn thay vì vẽ hình tròn: không lộ phòng ở bên kia bức tường.
  reveal(start) {
    const { dungeon: d, seen, depth, queue } = this, N = d.size, out = this.explored.getContext('2d');
    const show = (i) => {
      if (seen[i]) return;
      seen[i] = 1;
      const x = (i % N) * PX, z = ((i / N) | 0) * PX;
      out.drawImage(this.full, x, z, PX, PX, x, z, PX, PX);
      if (this.land) this.tile(i);
    };
    depth.fill(-1);
    depth[start] = 0;
    queue[0] = start;
    for (let head = 0, tail = 1; head < tail; head++) {
      const i = queue[head], x = i % N, z = (i / N) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (x + dx < 0 || z + dz < 0 || x + dx >= N || z + dz >= N) continue;
        const j = (z + dz) * N + x + dx;
        show(j);
        if (depth[j] >= 0 || !d.cells[j] || (dx && dz) || depth[i] >= SIGHT) continue;
        depth[j] = depth[i] + 1;
        queue[tail++] = j;
      }
    }
  }

  update(dt) {
    const { dungeon: d, player: p } = this.game;
    if (!d || !p || !this.canvas.width) return;
    if (d !== this.dungeon) this.prerender(d);
    const cx = toCell(p.x), cz = toCell(p.z), cell = cz * d.size + cx;
    if (cell !== this.last && cellAt(d, cx, cz)) { this.last = cell; this.reveal(cell); }
    if ((this.acc += dt) < BEAT) return;
    this.acc = 0;
    if (this.isOpen) return this.drawWide();

    const g = this.canvas.getContext('2d'), W = this.canvas.width, unit = W / VIEW / CELL; // px mỗi đơn vị world
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0a0807';
    g.fillRect(0, 0, W, W);
    // Quay 45° khớp camera: (-1,-1) trên đất là hướng lên màn hình.
    const k = Math.SQRT1_2 * unit;
    g.setTransform(k, k, -k, k, W / 2 - (p.x - p.z) * k, W / 2 - (p.x + p.z) * k);
    g.drawImage(this.explored, 0, 0, d.size * CELL, d.size * CELL);

    const r = W / 200 / unit;
    const visible = (o) => this.seen[toCell(o.z) * d.size + toCell(o.x)];
    const dot = (o, size, color) => {
      g.beginPath();
      g.arc(o.x, o.z, size * r, 0, 7);
      g.fillStyle = color;
      g.fill();
    };
    const gem = (o, size, color) => {
      const s = size * r;
      g.fillStyle = color;
      g.fillRect(o.x - s, o.z - s, s * 2, s * 2); // hình vuông world quay 45° thành hình thoi
    };
    g.lineWidth = r;
    g.strokeStyle = '#000';
    if (d.town) {
      const { npcs, portal, exit, tear, guests } = this.game.town;
      for (const n of [...npcs, ...guests.targets]) { gem(n, 4.4, '#000'); gem(n, 3.4, '#ffc46a'); }
      gem(portal, 6.4, '#000');
      gem(portal, 5, '#4a7dff');
      if (exit) { gem(exit, 6.4, '#000'); gem(exit, 5, '#8fbf5a'); }
      if (tear) { gem(tear, 6.4, '#000'); gem(tear, 5, SITES.rift); }
    } else {
      for (const o of this.game.drops?.active ?? []) if (visible(o)) o.item ? gem(o, 2.2, RARITIES[o.item.rarity].color) : dot(o, 1.2, o.mat ? o.mat.color : '#b8923a');
      for (const m of this.game.monsters?.active ?? []) if (m.alive && visible(m)) m.elite ? gem(m, 3.4, '#e0762c') : dot(m, 2.1, '#b3261a');
      const { gates, zones, deeds } = this.game;
      for (const n of zones.current.site?.folk?.targets ?? []) if (visible(n)) { gem(n, 4.4, '#000'); gem(n, 3.4, SITES.npc); }
      if (deeds?.held?.ward) { dot(deeds.held.ward, 3.8, '#000'); dot(deeds.held.ward, 3, '#8fe8c8'); }
      for (const o of gates) if (visible(o)) { gem(o, 6.4, '#000'); gem(o, 5, '#4a7dff'); }
      if (zones.name === 'dungeon') for (const b of this.game.bots ?? []) if (b.alive) { dot(b, 3.4, '#000'); dot(b, 2.6, b.color); }
      const boss = this.game.bosses?.here;
      if (boss?.alive && visible(boss)) { gem(boss, 6.5, '#000'); gem(boss, 5, '#c22318'); gem(boss, 1.8, '#e8d9b4'); }
    }

    this.drawPlayer(g, r);
    this.drawGoals(g, W, k, d.wild);
  }

  drawPlayer(g, r) {
    const p = this.game.player;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), tip = 7 * r, back = -4.5 * r, side = 4.5 * r;
    g.beginPath();
    g.moveTo(p.x + s * tip, p.z + c * tip);
    g.lineTo(p.x + s * back + c * side, p.z + c * back - s * side);
    g.lineTo(p.x - s * r, p.z - c * r);
    g.lineTo(p.x + s * back - c * side, p.z + c * back + s * side);
    g.closePath();
    g.fillStyle = '#f2e6c8';
    g.fill();
    g.stroke();
  }

  // Mốc cần tới hiện cả khi chưa khám phá; ngoài khung thì thành mũi chỉ hướng ở rìa.
  drawGoals(g, W, k, wild) {
    const { player: p, gates } = this.game, u = W / 200;
    g.setTransform(1, 0, 0, 1, W / 2, W / 2);
    g.lineWidth = 1.4 * u;
    const mark = (o, color, size, star) => {
      const dx = o.x - p.x, dz = o.z - p.z, at = rimPoint((dx - dz) * k, (dx + dz) * k, W / 2 - 9 * u);
      g.save();
      g.translate(at.x, at.y);
      g.rotate(at.out ? Math.atan2(at.y, at.x) : 0);
      g.beginPath();
      if (at.out) { g.moveTo(size * u, 0); g.lineTo(-size * u, size * u); g.lineTo(-size * 0.4 * u, 0); g.lineTo(-size * u, -size * u); }
      else if (star) { for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, l = (i % 2 ? 0.45 : 1) * size * u; g.lineTo(Math.sin(a) * l, -Math.cos(a) * l); } }
      else { g.moveTo(0, -size * u); g.lineTo(size * u, 0); g.lineTo(0, size * u); g.lineTo(-size * u, 0); }
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.stroke();
      g.restore();
    };
    if (wild && gates[0]) mark(gates[0], '#4a7dff', 6);
    for (const { at, color, size } of goalsOf(this.game, waysOf(this.game))) mark(at, color, size);
    for (const d of treasures(this.game)) mark(d, RARITIES[d.item.rarity].color, 8, true);
  }

  // Mọi ký hiệu của bản phủ, thứ tự vẽ từ dưới lên. Thứ chưa khám phá thì không có mặt.
  marks(ways) {
    const { game } = this, { zones, town } = game, d = this.dungeon, out = [];
    const visible = (o) => this.seen[toCell(o.z) * d.size + toCell(o.x)];
    const add = (o, glyph, color, scale = 1, name = '') => out.push({ x: o.x, z: o.z, glyph, color, scale, name });
    if (!zones.inTown) {
      for (const o of game.drops?.active ?? []) if (o.item?.rarity < 3 && visible(o)) add(o, 'gem', RARITIES[o.item.rarity].color, 0.6);
      for (const m of game.monsters?.active ?? []) if (m.alive && visible(m)) m.elite ? add(m, 'gem', '#ff8a34', 0.9) : add(m, 'dot', '#e0402f', 0.55);
    }
    for (const o of zones.inTown ? town.targets : zones.current.site?.targets ?? []) if (SITES[o.kind] && visible(o) && !(o.kind === 'secret' && !o.to)) add(o, ['npc', 'deed'].includes(o.kind) ? 'gem' : o.kind === 'rift' ? 'way' : o.kind, SITES[o.kind]);
    // Bàn thờ và rương đã dùng rời khỏi `targets`, nên đọc từ map để còn vẽ mờ.
    const relic = (c, glyph, color, ready) => { const o = { x: toWorld(c.x), z: toWorld(c.z) }; if (visible(o)) add(o, glyph, ready ? color : SPENT, ready ? 1 : 0.8); };
    shrineKinds(d).forEach((id, i) => relic(d.shrines[i], 'shrine', SHRINES[id].color, shrineReady(game, zones.current, i)));
    if (d.chest) relic(d.chest, 'coffer', COFFER, cofferReady(zones.current));
    for (const o of ways) if (visible(o)) add(o, 'way', '#7fa4ff', 1.15, o.name);
    if (zones.name === 'dungeon') for (const b of game.bots ?? []) if (b.alive) add(b, 'dot', b.color);
    for (const o of treasures(game)) add(o, 'star', RARITIES[o.item.rarity].color, 1.3);
    const boss = game.bosses?.here;
    if (boss?.alive && visible(boss)) add(boss, 'gem', '#ff2a1c', 1.7, boss.name);
    return out;
  }

  drawWide() {
    const { game, dungeon: d } = this, { player: p, zones } = game, W = this.wideCanvas.width, H = this.wideCanvas.height;
    if (!this.land) this.survey();
    put(this.place, REGIONS[zones.id].name);
    const levels = zones.inTown ? [] : (zones.current.monsters?.rooms ?? []).map((r) => Math.round(r.level));
    const low = Math.min(...levels), high = Math.max(...levels);
    put(this.foes, levels.length ? `Độ khó ${low}${high > low ? ` đến ${high}` : ''}` : '');

    const ways = waysOf(game), marks = this.marks(ways), goals = goalsOf(game, ways);
    // Ngoài trời rộng nên mọi lối đi đều được chỉ hướng từ đầu, kèm tên vùng.
    if (d.wild) goals.unshift(...ways.map((at) => ({ at, color: '#7fa4ff', home: true, name: at.name })));
    // Đứng yên mà không có gì đổi thì khỏi vẽ lại cả màn hình.
    const n = (v) => Math.round(v * 10), sign = [n(p.x), n(p.z), n(p.yaw), ...marks.flatMap((m) => [n(m.x), n(m.z), m.glyph, m.color]), ...goals.flatMap((o) => [n(o.at.x), n(o.at.z), o.color])].join();
    if (sign === this.drawn) return;
    this.drawn = sign;

    const g = this.wideCanvas.getContext('2d'), k = (H / SPAN) * Math.SQRT1_2, u = this.rem / 16; // u: cỡ ký hiệu và chữ
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.setTransform(k, k * TILT, -k, k * TILT, W / 2 - (p.x - p.z) * k, H / 2 - (p.x + p.z) * k * TILT);
    g.drawImage(this.land, 0, 0, d.size * CELL, d.size * CELL);

    const spot = (o) => { const dx = o.x - p.x, dz = o.z - p.z; return { x: (dx - dz) * k, y: (dx + dz) * k * TILT }; };
    const stamp = (glyph, x, y, color, scale, turn = 0) => {
      g.setTransform(1, 0, 0, 1, W / 2 + x, H / 2 + y);
      g.rotate(turn);
      g.scale(scale * u, scale * u);
      g.lineWidth = 3 / scale;
      g.stroke((this.glyphs[glyph] ??= new Path2D(GLYPHS[glyph])));
      g.fillStyle = color;
      g.fill(this.glyphs[glyph]);
    };
    const label = (name, x, y) => {
      g.setTransform(1, 0, 0, 1, W / 2 + x, H / 2 + y + 25 * u);
      g.lineWidth = 3.5 * u;
      g.strokeText(name, 0, 0);
      g.fillStyle = '#f3e8cb';
      g.fillText(name, 0, 0);
    };
    g.strokeStyle = 'rgba(6,4,3,.92)';
    g.lineJoin = 'round';
    g.textAlign = 'center';
    g.font = `600 ${15 * u}px Baskerville, Cambria, "Times New Roman", serif`;
    for (const m of marks) {
      const at = spot(m);
      if (Math.abs(at.x) > W / 2 + 90 * u || Math.abs(at.y) > H / 2 + 30 * u) continue;
      if (at.x > W / 2 - 17 * this.rem && at.y < 6 * this.rem - H / 2) continue; // chỗ của tên vùng
      stamp(m.glyph, at.x, at.y, m.color, m.scale);
      if (!m.name || Math.hypot(m.x - p.x, m.z - p.z) < 12) continue; // đứng sát thì tên đã hiện ngay trong cảnh
      label(m.name, at.x, at.y);
    }
    g.setTransform(k, k * TILT, -k, k * TILT, W / 2 - (p.x - p.z) * k, H / 2 - (p.x + p.z) * k * TILT);
    const r = (2.6 * u) / (k * Math.SQRT2);
    g.lineWidth = r * 1.6;
    this.drawPlayer(g, r);

    // Mốc ngoài khung thành mũi chỉ hướng, chừa chỗ cho thanh boss, thanh chiêu, khung tổ đội và khung nhiệm vụ.
    const hw = W / 2 - 17 * this.rem, hh = H / 2 - 9.5 * this.rem;
    for (const { at, color, size = 6, home, name } of goals) {
      const s = spot(at), known = home && this.seen[toCell(at.z) * d.size + toCell(at.x)];
      if (known && Math.abs(s.x) < W / 2 - 3 * this.rem && Math.abs(s.y) < hh) continue; // cổng về đã nằm trên bản đồ
      const rim = rimPoint(s.x / hw, s.y / hh, 1), x = rim.x * hw, y = rim.y * hh;
      if (rim.out) {
        stamp('arrow', x, y, color, size / 5, Math.atan2(s.y, s.x));
        if (name) label(name, x, y > 0 ? y - 42 * u : y); // mép dưới bị làm mờ nên chữ đứng trên mũi tên
      } else home ? stamp('way', x, y, color, 1.15) : stamp('pin', x, y - 18 * u, color, size / 5);
    }
  }
}
