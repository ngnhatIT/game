import { CELL } from '../core/config.js';
import { cellAt, toCell, toWorld } from '../world/dungeon.js';
import { nextRegion } from '../world/regions.js';
import { RARITIES } from '../loot/items.js';
import { el, rimPoint } from './dom.js';

const PX = 8, SIGHT = 11, VIEW = 34; // px mỗi ô trên bản vẽ sẵn, tầm soi (ô), số ô hiện theo bề ngang

export class Minimap {
  constructor(game, root) {
    this.game = game;
    this.canvas = el('canvas', '', el('div', 'minimap iron', root));
    this.acc = 0;
    this.maps = new WeakMap(); // nhớ phần đã khám phá của từng vùng
  }

  // Khung tạm: `M` chuyển góc và giữa, chờ bản đồ phủ màn hình.
  toggle() {}

  resize(dpr) {
    this.canvas.width = this.canvas.height = Math.round(this.canvas.clientWidth * dpr);
  }

  // Vẽ trọn hầm ngục một lần; phần đã khám phá được chép dần sang canvas `explored`.
  prerender(d) {
    this.dungeon = d;
    this.last = -1;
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
        if (c === 2) { g.fillStyle = '#8b7d64'; g.fillRect(px + 2, pz + 2, PX - 4, PX - 4); }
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

  // Loang theo sàn thay vì vẽ hình tròn: không lộ phòng ở bên kia bức tường.
  reveal(start) {
    const { dungeon: d, seen, depth, queue } = this, N = d.size, out = this.explored.getContext('2d');
    const show = (i) => {
      if (seen[i]) return;
      seen[i] = 1;
      const x = (i % N) * PX, z = ((i / N) | 0) * PX;
      out.drawImage(this.full, x, z, PX, PX, x, z, PX, PX);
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
    if ((this.acc += dt) < 1 / 24) return;
    this.acc = 0;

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
      const { npcs, portal, exit } = this.game.town;
      for (const n of npcs) { gem(n, 4.4, '#000'); gem(n, 3.4, '#ffc46a'); }
      gem(portal, 6.4, '#000');
      gem(portal, 5, '#4a7dff');
      if (exit) { gem(exit, 6.4, '#000'); gem(exit, 5, '#8fbf5a'); }
    } else {
      for (const o of this.game.drops?.active ?? []) if (visible(o)) o.item ? gem(o, 2.2, RARITIES[o.item.rarity].color) : dot(o, 1.2, o.mat ? o.mat.color : '#b8923a');
      for (const m of this.game.monsters?.active ?? []) if (m.alive && visible(m)) m.elite ? gem(m, 3.4, '#e0762c') : dot(m, 2.1, '#b3261a');
      const { gates, zones } = this.game;
      for (const o of gates) if (visible(o)) { gem(o, 6.4, '#000'); gem(o, 5, '#4a7dff'); }
      if (zones.name === 'dungeon') for (const b of this.game.bots ?? []) if (b.alive) { dot(b, 3.4, '#000'); dot(b, 2.6, b.color); }
      const boss = this.game.boss;
      if (zones.bossHere && boss?.alive && visible(boss)) { gem(boss, 6.5, '#000'); gem(boss, 5, '#c22318'); gem(boss, 1.8, '#e8d9b4'); }
    }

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
    if (d.wild) this.drawGoals(g, W, k);
  }

  // Mốc cần tới hiện cả khi chưa khám phá; ngoài khung thì thành mũi chỉ hướng ở rìa.
  drawGoals(g, W, k) {
    const { player: p, gates, quests, events, zones } = this.game, u = W / 200;
    g.setTransform(1, 0, 0, 1, W / 2, W / 2);
    g.lineWidth = 1.4 * u;
    const mark = (o, color, size) => {
      const dx = o.x - p.x, dz = o.z - p.z, at = rimPoint((dx - dz) * k, (dx + dz) * k, W / 2 - 9 * u);
      g.save();
      g.translate(at.x, at.y);
      g.rotate(at.out ? Math.atan2(at.y, at.x) : 0);
      g.beginPath();
      if (at.out) { g.moveTo(size * u, 0); g.lineTo(-size * u, size * u); g.lineTo(-size * 0.4 * u, 0); g.lineTo(-size * u, -size * u); }
      else { g.moveTo(0, -size * u); g.lineTo(size * u, 0); g.lineTo(0, size * u); g.lineTo(-size * u, 0); }
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.stroke();
      g.restore();
    };
    if (gates[0]) mark(gates[0], '#4a7dff', 6);
    for (const q of quests?.active ?? []) {
      if (q.done) continue;
      // Bãi ở vùng khác thì chỉ lối đi về phía vùng đó.
      const away = q.camp && q.camp.region !== zones.id;
      const at = away ? gates.find((o) => o.to === nextRegion(zones.id, q.camp.region)) : q.target ?? (q.camp && { x: toWorld(q.camp.cx), z: toWorld(q.camp.cz) });
      if (at) mark(at, '#ffd84a', 6);
    }
    // Bầy Tràn bám theo người chơi nên không cần mốc.
    if (events?.current && events.current.kind !== 'horde') mark(events.current, '#ff5a36', 7.5);
  }
}
