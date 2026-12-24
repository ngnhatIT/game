import { Vector3 } from 'three';
import { RARITIES } from '../loot/items.js';

const FONT = 'Baskerville, Cambria, "Times New Roman", serif';
// [màu, cỡ chữ, thời gian sống, vận tốc bay lên, tiền tố]
const KINDS = {
  normal: ['#efe6d2', 21, 0.8, 62, ''], crit: ['#ffa12b', 36, 1.15, 78, ''], hurt: ['#e8402c', 25, 0.95, 55, '-'],
  heal: ['#79c46a', 21, 1, 48, '+'], ally: ['#9b968c', 14, 0.65, 44, ''], gold: ['#e3bb4b', 18, 1.1, 40, '+'],
};
const MAX = 90, LABEL_RANGE = 30, NAME_RANGE = 28;
const v = new Vector3();

export class Overlay {
  constructor(game) {
    this.game = game;
    this.canvas = document.getElementById('overlay');
    this.g = this.canvas.getContext('2d');
    this.numbers = Array.from({ length: MAX }, () => ({ life: 0 }));
    this.cursor = 0;
    this.labels = [];
    this.labelCount = 0;
    this.hover = null;
    this.widths = new Map();
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(devicePixelRatio || 1, 1.5); // phủ toàn màn hình nên giới hạn để đỡ tốn fill
    this.k = Math.max(1, Math.min(1.5, h / 820)); // cỡ chữ theo chiều cao màn hình
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.widths.clear();
  }

  number(x, y, z, amount, kind) {
    const n = this.numbers[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    const def = KINDS[kind] ?? KINDS.normal;
    n.def = def;
    n.crit = kind === 'crit';
    n.text = def[4] + Math.max(1, Math.round(amount));
    n.x = x; n.y = y; n.z = z;
    n.life = n.max = def[2];
    n.ox = (Math.random() - 0.5) * 26;
    n.vx = (Math.random() - 0.5) * 46;
  }

  // Đổi world sang pixel CSS, trả false nếu ngoài màn hình.
  project(x, y, z) {
    v.set(x, y, z).project(this.game.camera);
    v.x = (v.x + 1) * 0.5 * this.w;
    v.y = (1 - v.y) * 0.5 * this.h;
    return v.z < 1 && v.x > -80 && v.x < this.w + 80 && v.y > -40 && v.y < this.h + 60;
  }

  text(str, x, y, color, width = 3) {
    const g = this.g;
    g.lineWidth = width;
    g.strokeText(str, x, y);
    g.fillStyle = color;
    g.fillText(str, x, y);
  }

  bar(x, y, w, h, ratio, color) {
    const g = this.g;
    g.fillStyle = 'rgba(6,4,3,.88)';
    g.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, h + 3);
    g.fillStyle = color;
    g.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, ratio)), h);
  }

  update(dt) {
    const { g, game, k } = this, p = game.player;
    if (!this.w || !game.camera || !p) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(5,3,2,.92)';
    const near = (o, r) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < r * r;

    g.font = `600 ${14 * k}px ${FONT}`;
    const { inTown } = game.zones;
    if (inTown) this.drawTown();
    else for (const m of game.monsters?.active ?? []) {
      if (!m.alive) continue;
      const hot = m === game.hovered || game.time - m.lastHit < 3;
      if (!hot && !(m.elite && near(m, NAME_RANGE))) continue;
      if (!this.project(m.x, (m.rig?.height ?? 2) + 0.35, m.z)) continue;
      const w = (m.elite ? 84 : 48) * k;
      this.bar(v.x, v.y, w, (m.elite ? 6 : 4) * k, m.hp / m.maxHp, m.elite ? '#c8641f' : '#a3211a');
      if (m.elite || m === game.hovered) this.text(m.name, v.x, v.y - 6 * k, m.elite ? '#f0a45c' : '#ddd0b4');
    }
    if (!inTown) for (const b of game.bots ?? []) {
      if (!b.alive || !this.project(b.x, 2.45, b.z)) continue;
      this.bar(v.x, v.y, 44 * k, 3 * k, b.hp / b.maxHp, '#6f9a58');
      this.text(b.name, v.x, v.y - 5 * k, b.color);
    }

    this.labelCount = 0;
    if (!inTown) this.drawLabels(near);

    for (const n of this.numbers) {
      if (n.life <= 0) continue;
      n.life -= dt;
      if (n.life <= 0 || !this.project(n.x, n.y, n.z)) continue;
      const age = n.max - n.life, [color, size, , rise] = n.def;
      const pop = n.crit ? 1 + 0.9 * Math.exp(-age * 9) * Math.cos(age * 22) : 1 + 0.25 * Math.exp(-age * 14);
      const s = size * k * pop / 20; // đổi tỉ lệ thay vì đổi font: đổi font mỗi số rất chậm
      g.setTransform(this.dpr * s, 0, 0, this.dpr * s, this.dpr * (v.x + n.ox + n.vx * age), this.dpr * (v.y - rise * age * (1.5 - age * 0.5)));
      g.globalAlpha = Math.min(1, (n.life / n.max) * 2.5);
      if (g.font !== this.numFont) { g.font = `bold 20px ${FONT}`; this.numFont = g.font; }
      this.text(n.text, 0, 0, color, 4);
    }
    g.globalAlpha = 1;
  }

  drawTown() {
    const { town } = this.game, { k } = this, { nearest } = town;
    for (const n of town.npcs) {
      if (!this.project(n.x, 0, n.z)) continue;
      v.y += 30 * k; // dưới chân: trên đầu đã có dấu hiệu nghề
      this.text(n.name, v.x, v.y, '#f0cf8a');
      this.text(n === nearest ? 'F: Nói chuyện' : n.title, v.x, v.y + 15 * k, n === nearest ? '#fff2d0' : '#b9ab8c');
    }
    const { portal } = town;
    if (!this.project(portal.x, 0.4, portal.z)) return;
    this.text(portal.name, v.x, v.y, '#9fbcff');
    if (portal === nearest) this.text('F: Vào hầm mộ', v.x, v.y + 15 * k, '#fff2d0');
  }

  drawLabels(near) {
    const { g, k, labels } = this, H = 20 * k;
    g.font = `600 ${14.5 * k}px ${FONT}`;
    if (this.widths.size > 400) this.widths.clear();
    for (const d of this.game.drops?.active ?? []) {
      if (!near(d, LABEL_RANGE) || !this.project(d.x, 0.7, d.z)) continue;
      const text = d.item ? d.item.name : `${d.gold} vàng`;
      let w = this.widths.get(text);
      if (!w) this.widths.set(text, (w = Math.ceil(g.measureText(text).width) + 14 * k));
      const r = (labels[this.labelCount] ??= {});
      r.x = v.x - w / 2; r.y = v.y - H; r.w = w; r.drop = d;
      // Đẩy lên trên nhãn bị đè cho tới khi trống; mỗi vòng y giảm nên chắc chắn dừng.
      for (let i = 0; i < this.labelCount; i++) {
        const o = labels[i];
        if (r.x < o.x + o.w + 3 && o.x < r.x + r.w + 3 && r.y < o.y + H + 2 && o.y < r.y + H + 2) { r.y = o.y - H - 2.5; i = -1; }
      }
      this.labelCount++;
      const color = d.item ? RARITIES[d.item.rarity].color : '#cfa94a', hot = d === this.hover;
      g.fillStyle = hot ? 'rgba(52,42,30,.95)' : 'rgba(9,7,6,.8)';
      g.fillRect(r.x, r.y, w, H);
      if (hot || d.item?.rarity > 1) {
        g.strokeStyle = color;
        g.lineWidth = 1;
        g.strokeRect(r.x + 0.5, r.y + 0.5, w - 1, H - 1);
        g.strokeStyle = 'rgba(5,3,2,.92)';
      }
      g.fillStyle = color;
      g.fillText(text, r.x + w / 2, r.y + H * 0.72);
    }
  }

  dropAt(mx, my) {
    const H = 20 * this.k;
    this.hover = null;
    for (let i = this.labelCount - 1; i >= 0; i--) {
      const r = this.labels[i];
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + H) { this.hover = r.drop; break; }
    }
    return this.hover;
  }
}
