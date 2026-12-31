import { Vector3 } from 'three';
import { itemColor, XP } from './dom.js';
import { calm, labelFloor } from './settings.js';
import { toWorld } from '../world/dungeon.js';
import { SETTLERS } from '../town/settlers.js';

const FONT = 'Baskerville, Cambria, "Times New Roman", serif';
// [màu, cỡ chữ, thời gian sống, vận tốc bay lên, tiền tố, hậu tố]
const KINDS = {
  normal: ['#efe6d2', 21, 0.8, 62, ''], crit: ['#ffa12b', 36, 1.15, 78, ''], hurt: ['#e8402c', 25, 0.95, 55, '-'],
  heal: ['#79c46a', 21, 1, 48, '+'], ally: ['#9b968c', 14, 0.65, 44, ''], gold: ['#e3bb4b', 18, 1.1, 40, '+'],
  xp: [XP, 16, 1.2, 34, '+', ' KN'],
};
const DAMAGE = new Set(['normal', 'crit', 'hurt', 'ally']);
// Số của người chơi không có mục tiêu đi kèm: gộp theo loại.
const SELF = new Set(['hurt', 'heal', 'gold', 'xp']);
const CROWD = 2.4; // mét: lúc đánh đông, số thường của mấy con đứng sát nhau gộp làm một
const JOIN = 0.3, JOIN_MAX = 1.2, LINGER = 2; // giây: hai số cách nhau chừng này thì gộp; một số nhận thêm tối đa chừng này; đánh đông thì chờ lâu gấp LINGER
const MAX = 90, LABEL_RANGE = 30, NAME_RANGE = 28;
const USE = { npc: 'Nói chuyện', portal: 'Vào hầm mộ', exit: 'Bước vào cổng', gate: 'Bước vào cổng', stairs: 'Đi cầu thang', cave: 'Vào hang', chest: 'Mở rương', waypoint: 'Chạm vào trụ', shrine: 'Cầu nguyện', coffer: 'Mở rương lớn', rift: 'Chạm vào vết nứt', moon: 'Mở Rương Máu', page: 'Đọc', grave: 'Lấp lại', lamp: 'Thắp đèn, bắt đầu canh', clue: 'Xem kỹ', egg: 'Dập vỡ' };
const v = new Vector3();

/** Đang đánh thì tinh anh chỉ còn tên; từ khóa hiện khi trỏ chuột hoặc lúc yên. */
export const plateName = (m, hovered, fighting) => (fighting && !hovered ? m.name.split(',')[0] : m.name);

export class Overlay {
  constructor(game) {
    this.game = game;
    this.canvas = document.getElementById('overlay');
    this.g = this.canvas.getContext('2d');
    this.numbers = Array.from({ length: MAX }, () => ({ life: 0 }));
    this.cursor = 0;
    this.labels = [];
    this.labelCount = 0;
    this.walls = [{}, { aside: 1 }, { aside: -1 }, {}, {}, {}]; // khung chat, khung tổ đội, cột bản đồ và việc bên phải, chồng lời báo, lời thoại, lời nhắc phím: nhãn đồ phải tránh
    this.hover = null;
    this.widths = new Map();
    this.plates = []; // tên tinh anh của khung này, để tấm sau né tấm trước
    this.plateCount = 0;
    this.still = calm();
    // Giữ Alt hiện mọi nhãn. preventDefault để Windows không nhảy lên thanh trình đơn.
    this.showAll = false;
    const alt = (e) => { if (e.key !== 'Alt') return; e.preventDefault(); this.showAll = e.type === 'keydown'; };
    addEventListener('keydown', alt);
    addEventListener('keyup', alt);
    addEventListener('blur', () => { this.showAll = false; });
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(devicePixelRatio || 1, 1.5); // phủ toàn màn hình nên giới hạn để đỡ tốn fill
    this.k = Math.max(1, Math.min(1.5, h / 820)); // cỡ chữ theo chiều cao màn hình
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    this.widths.clear();
  }

  number(x, y, z, amount, kind, target = SELF.has(kind) ? kind : null) {
    const busy = this.game.ui.hud?.fighting;
    if (this.game.settings?.numbers === false && DAMAGE.has(kind) || busy && kind === 'ally') return; // đánh đông: số của lính và đồng đội chỉ là nhiễu
    const def = KINDS[kind] ?? KINDS.normal, { time } = this.game;
    // Đòn dồn dập lên cùng một mục tiêu: cộng vào số đang hiện. Chí mạng chỉ gộp với chí mạng để luôn nổi bật.
    const same = target && this.numbers.find((o) => o.life > 0 && o.def === def && (o.target === target || busy && kind === 'normal' && Math.abs(o.x - x) < CROWD && Math.abs(o.z - z) < CROWD) && time - o.last < JOIN * (busy ? LINGER : 1) && time - o.born < JOIN_MAX * (busy ? LINGER : 1));
    if (same) {
      same.amount += amount;
      same.text = this.write(same);
      same.last = time;
      same.life = Math.max(same.life, same.max * 0.85); // nảy lại và ở thêm, không quay về chỗ cũ hẳn
      return;
    }
    const n = this.numbers[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    n.def = def;
    n.amount = amount;
    n.target = target;
    n.born = n.last = time;
    n.lift = (target?.elite ? 34 : 0) + (kind === 'crit' ? 20 : 0); // từ phía trên bảng tên; chí mạng không che số thường của cùng con quái
    n.crit = kind === 'crit';
    n.text = this.write(n);
    n.x = x; n.y = y; n.z = z;
    n.life = n.max = def[2];
    n.ox = (Math.random() - 0.5) * 26;
    n.vx = (Math.random() - 0.5) * 46;
  }

  write({ def, amount }) { return def[4] + Math.max(1, Math.round(amount)) + (def[5] ?? ''); }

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
    if (!game.running) return; // màn mở đầu chỉ có cảnh
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(5,3,2,.92)';
    const near = (o, r) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < r * r;

    g.font = `600 ${14 * k}px ${FONT}`;
    const { inTown } = game.zones;
    this.plateCount = 0;
    const busy = !inTown && (game.ui.hud.fighting || game.ui.hud.chased), chief = busy ? this.chief(p) : null;
    if (inTown) this.drawTown();
    else for (const m of game.monsters?.active ?? []) {
      if (!m.alive || m === game.ui.hud.foe) continue; // máu boss đã nằm ở thanh trên cùng
      const hot = m === game.hovered || game.time - m.lastHit < 3;
      if (!hot && !(m.elite && near(m, NAME_RANGE))) continue;
      if (!this.project(m.x, (m.rig?.height ?? 2) + 0.35, m.z) || this.underBoss(v.x, v.y - 20 * k, 40 * k)) continue;
      const w = (m.elite ? 84 : 48) * k;
      this.bar(v.x, v.y, w, (m.elite ? 6 : 4) * k, m.hp / m.maxHp, m.elite ? '#c8641f' : '#a3211a');
      if (m.elite && (m === game.hovered || !busy || m === chief)) this.plate(plateName(m, m === game.hovered, busy), v.x, v.y - 6 * k); // đang đánh chỉ giữ tên con gần nhất, chỉ chuột vào con nào thì thấy tên con đó
      else if (m === game.hovered) this.text(m.name, v.x, v.y - 6 * k, '#ddd0b4');
    }
    const { nearest } = this;
    if (game.zones.name === 'dungeon') for (const b of game.bots ?? []) {
      if (nearest && Math.hypot(b.x - nearest.x, b.z - nearest.z) < 4) continue; // đứng ngay cổng thì nhường chỗ cho tên cổng và lời nhắc phím
      if (!b.alive || !this.project(b.x, 2.45, b.z)) continue;
      this.bar(v.x, v.y, 44 * k, 3 * k, b.hp / b.maxHp, '#6f9a58');
      this.text(b.name, v.x, v.y - 5 * k, b.color);
    }

    if (game.zones.inWild) this.drawCamps();
    if (!inTown) this.drawSites();
    this.drawCharge();

    this.labelCount = 0;
    if (!inTown && !this.game.ui.hasModal) this.drawLabels(near);

    for (const n of this.numbers) {
      if (n.life <= 0) continue;
      n.life -= dt;
      if (n.life <= 0) { n.target = null; continue; }
      if (!this.project(n.x, n.y, n.z)) continue;
      if (this.underBoss(v.x, v.y - 60 * k)) v.y = 7.6 * this.rem + 60 * k; // số bay lên không được chui vào tên boss
      const age = n.max - n.life, [color, size, , rise] = n.def;
      const pop = this.still ? 1 : n.crit ? 1 + 0.9 * Math.exp(-age * 9) * Math.cos(age * 22) : 1 + 0.25 * Math.exp(-age * 14);
      const s = size * k * pop / 20; // đổi tỉ lệ thay vì đổi font: đổi font mỗi số rất chậm
      g.setTransform(this.dpr * s, 0, 0, this.dpr * s, this.dpr * (v.x + n.ox + n.vx * age), this.dpr * (v.y - n.lift * k - rise * age * (1.5 - age * 0.5)));
      g.globalAlpha = Math.min(1, (n.life / n.max) * 2.5);
      if (g.font !== this.numFont) { g.font = `bold 20px ${FONT}`; this.numFont = g.font; }
      this.text(n.text, 0, 0, color, n.crit ? 5 : 4);
    }
    g.globalAlpha = 1;
    // Người chơi cũng là vật phải né: tên tinh anh đè lên mặt mình lúc cận chiến thì không thấy mình đang làm gì.
    this.body = null;
    if (!inTown && this.project(p.x, 0, p.z)) {
      const { x, y } = v;
      if (this.project(p.x, 2.3, p.z)) this.body = { x: x - 26 * k, y: v.y, w: 52 * k, h: y - v.y };
    }
    this.drawPlates(); // sau cùng: số bay ngang thì chui ra sau tên
  }

  // Tinh anh gần người chơi nhất còn trên màn hình.
  chief(p) {
    let best = null, d = NAME_RANGE ** 2;
    for (const m of this.game.monsters?.active ?? []) {
      const q = (m.x - p.x) ** 2 + (m.z - p.z) ** 2;
      if (m.elite && m.alive && m !== this.game.ui.hud.foe && q < d && this.project(m.x, 2, m.z)) { d = q; best = m; }
    }
    return best;
  }

  // Ghi nhận bảng tên; xếp chỗ và vẽ ở drawPlates().
  plate(name, x, y) {
    const { plates, k } = this, H = 18 * k, id = `^${name}`; // cỡ chữ khác nhãn đồ nên khóa riêng
    let w = this.widths.get(id);
    if (!w) this.widths.set(id, (w = Math.ceil(this.g.measureText(name).width) + 12 * k));
    const r = (plates[this.plateCount] ??= {});
    Object.assign(r, { name, x: x - w / 2, y: y - H + 4 * k, w, h: H });
    this.plateCount++;
  }

  drawPlates() {
    const { g, k, labels, labelCount } = this;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (!this.plateCount) return;
    g.font = `600 ${14 * k}px ${FONT}`;
    for (let i = 0; i < this.plateCount; i++) {
      const r = this.plates[i], right = this.walls[2];
      if (r.x + r.w > right.x && r.y < right.h) r.x = right.x - r.w - 3; // chui dưới bảng việc thì mất nửa tên
      for (const o of this.walls.slice(3)) if (o.h && r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h) r.y = o.y - r.h - 3;
      // Tên nhường nhãn đồ chứ không ngược lại: quái đi lại, nhãn mà chạy theo thì không bấm trúng được.
      for (let j = -1; j < labelCount + i; j++) {
        const o = j < 0 ? this.body : j < labelCount ? labels[j] : this.plates[j - labelCount];
        if (!o || r.x >= o.x + o.w || o.x >= r.x + r.w || r.y >= o.y + o.h || o.y >= r.y + r.h) continue;
        r.y = o.y - r.h - 3; // chỉ đi lên nên chắc chắn dừng
        j = -2;
      }
      g.fillStyle = 'rgba(12,7,4,.78)';
      g.fillRect(r.x, r.y, r.w, r.h);
      this.text(r.name, r.x + r.w / 2, r.y + r.h - 5 * k, '#f0a45c', 2);
    }
  }

  get nearest() { return this.game.nearest ?? (this.game.zones.inTown ? this.game.town.nearest : null); }

  // Tên một chỗ bấm F được; đứng gần thì thêm lời nhắc phím.
  place(o, color) {
    if (!o || !this.project(o.x, 0.4, o.z)) return;
    const b = this.game.ui.bannerNode, { k } = this;
    // Biểu ngữ nằm trên canvas: tên rơi vào đó thì xuống ngay dưới mép, kèm cả dòng nhắc phím.
    if (b?.isConnected && v.y + 19 * k > b.offsetTop && v.y - 14 * k < b.offsetTop + b.offsetHeight) v.y = b.offsetTop + b.offsetHeight + 16 * k;
    this.text(o.name, v.x, v.y, color);
    if (o === this.nearest) this.text(`F: ${o.verb ?? USE[o.kind] ?? 'Dùng'}`, v.x, v.y + 15 * k, '#fff2d0');
  }

  drawTown() {
    const { town } = this.game;
    this.drawFolk([...town.npcs, ...town.guests.targets]);
    this.place(town.portal, '#9fbcff');
    this.place(town.exit, '#b9d79a');
    this.place(town.tear, '#d3a2ff');
    this.place(town.stone.targets[0], '#8fe4ff');
    for (const o of town.streets.targets) this.place(o, '#ffdca8');
    if (this.nearest?.kind === 'deed') this.place(this.nearest, '#ffd84a');
  }

  // Tên và dấu của người nói chuyện được, trong thành lẫn ngoài bãi.
  drawFolk(list) {
    const { ui } = this.game, { g, k, nearest } = this;
    for (const n of list) {
      if (!this.project(n.x, 0, n.z)) continue;
      v.y += 30 * k; // dưới chân: trên đầu đã có dấu hiệu nghề
      this.text(n.name, v.x, v.y, '#f0cf8a');
      this.text(n === nearest ? 'F: Nói chuyện' : n.title, v.x, v.y + 15 * k, n === nearest ? '#fff2d0' : '#b9ab8c');
      const mark = ui.quests.marks[n.id];
      if (!mark || !this.project(n.x, 1.9, n.z)) continue;
      const { font } = g;
      g.font = `bold ${34 * k}px ${FONT}`;
      if (mark === 'tale') this.text('✦', v.x + 38 * k, Math.max(32 * k, v.y + 10 * k), '#f1e7cf', 5);
      else this.text(mark === 'ready' ? '?' : '!', v.x + 38 * k, Math.max(32 * k, v.y + 10 * k), mark === 'ready' ? '#ffd84a' : '#ffb04a', 5);
      g.font = font;
    }
  }

  // Máu của người đang đi cùng, hoặc của vật đang giữ.
  drawCharge() {
    const h = this.game.deeds?.held, { nail } = this.game, { k } = this;
    if (nail?.live && nail.pulling && this.project(nail.at.x, 2.6, nail.at.z)) {
      this.bar(v.x, v.y, 120 * k, 9 * k, nail.k, '#ffb060');
      this.text('Chiếc đinh', v.x, v.y - 8 * k, '#ffe2b8');
    }
    if (!h) return;
    if (h.ropes) { // ba dây buộc đò: dây nào sắp chùng thì đỏ lên trước
      for (const { x, z, t } of h.ropes) {
        if (!this.project(x, 2.5, z)) continue;
        this.bar(v.x, v.y, 78 * k, 7 * k, t, t < 0.35 ? '#ff6a50' : '#8fd0a0');
        this.text(t ? h.word ?? 'Dây' : h.lost ?? 'Tuột dây', v.x, v.y - 7 * k, t < 0.35 ? '#ffb0a0' : '#dff2e2');
      }
      return;
    }
    const o = h.ward ?? h, [hp, most, name] = h.ward ? [o.hp, o.maxHp, o.name] : [h.hp, 100, h.job.steps[h.job.at]?.name];
    if (!this.project(o.x, h.ward ? 1.9 * (SETTLERS[h.npc]?.look?.scale ?? 1) + 0.4 : 3.1, o.z)) return;
    this.bar(v.x, v.y, 92 * k, 7 * k, hp / most, hp / most < 0.35 ? '#ff6a50' : '#8fd0a0');
    this.text(name, v.x, v.y - 7 * k, '#dff2e2');
  }

  drawCamps() {
    const { game, g } = this, p = game.player, { biomes } = game.dungeon.theme;
    // Tên bãi như biển chỉ đường: rõ khi nhìn từ xa, tắt dần khi đã vào giữa bãi.
    for (const r of game.dungeon.rooms) {
      if (!r.name || r.kind === 'start') continue;
      const x = toWorld(r.cx), z = toWorld(r.cz), d = Math.hypot(x - p.x, z - p.z);
      if (d < 5 || d > 30 || !this.project(x, 0, z)) continue;
      g.globalAlpha = Math.min(1, (d - 5) / 6);
      this.text(r.name, v.x, v.y, biomes[r.biome].label);
    }
    g.globalAlpha = 1;
  }

  drawSites() {
    const { gates, player, zones } = this.game, { nearest } = this, folk = zones.current.site?.folk?.targets ?? [];
    this.drawFolk(folk.filter((o) => Math.hypot(o.x - player.x, o.z - player.z) < NAME_RANGE));
    for (const o of gates) if (Math.hypot(o.x - player.x, o.z - player.z) < NAME_RANGE) this.place(o, '#ffdca8');
    if (nearest && !gates.includes(nearest) && !folk.includes(nearest)) this.place(nearest, '#ffd84a');
  }

  // Vùng thanh máu boss ở mép trên: nhãn rơi vào đây thì bỏ, không để chui bên dưới.
  underBoss(x, y, half = 0) {
    return this.game.ui.hud.bossOn && y < 7.6 * this.rem && Math.abs(x - this.w / 2) < Math.min(28 * this.rem, this.w / 2 - 17 * this.rem) + half;
  }

  // Trang bị giành chỗ trước và xếp chồng lên nhau; vàng, nguyên liệu nhỏ hơn và chỉ hiện khi còn chỗ trống.
  drawLabels(near) {
    if (this.widths.size > 400) this.widths.clear();
    const { chat, hud, hints, quests, tale, toasts } = this.game.ui;
    this.wall(0, chat.box, chat.isTyping ? chat.box.offsetHeight : chat.log.offsetHeight); // ô nhập đang ẩn thì không chiếm chỗ
    this.wall(1, hud.party, hud.party.offsetHeight);
    const right = this.wall(2, quests.box, quests.box.offsetHeight || 1);
    right.h += right.y; // liền một cột từ mép trên: bản đồ góc, số vàng, bảng việc
    right.y = 0;
    const news = this.wall(3, toasts, toasts.offsetHeight);
    news.x -= news.w / 2; // canh giữa bằng transform nên offsetLeft là tâm
    for (const [i, n] of [[4, tale?.saying], [5, hints?.node]]) { // lời thoại và lời nhắc phím, chỉ khi đang hiện
      const r = this.wall(i, n ?? toasts, n?.classList.contains('on') ? n.offsetHeight : 0);
      r.x -= r.w / 2;
    }
    // Huyền Thoại trở lên giành chỗ đầu tiên và luôn hiện.
    this.labelPass(near, (i) => i?.rarity >= 3, true, 16 * this.k, 24 * this.k);
    const busy = !this.showAll && hud.fighting; // đang đánh chỉ gọi tên món từ Hiếm trở lên, giữ Alt thì hiện hết như cũ
    const floor = this.showAll ? 0 : Math.max(busy ? 2 : 0, labelFloor(this.game.settings?.labels ?? 'all', this.game.player?.level));
    this.labelPass(near, (i) => i && i.rarity < 3 && i.rarity >= floor, true, 14.5 * this.k, 20 * this.k);
    if (!busy) this.labelPass(near, (i) => !i, false, 12 * this.k, 16 * this.k);
  }

  wall(i, n, h) {
    const r = this.walls[i];
    r.x = n.offsetLeft; r.y = h ? n.offsetTop : -1e6; r.w = h && n.offsetWidth; r.h = h;
    return r;
  }

  labelPass(near, wanted, gear, size, H) {
    const { g, k, labels, walls } = this;
    g.font = `600 ${size}px ${FONT}`;
    for (const d of this.game.drops?.active ?? []) {
      if (!wanted(d.item) || !near(d, LABEL_RANGE) || !this.project(d.x, 0.7, d.z)) continue;
      const text = gear ? d.item.name : d.mat ? `${d.mat.n} ${d.mat.name}` : `${d.gold} vàng`;
      const grand = d.item?.rarity >= 3, id = grand ? `*${text}` : text;
      let w = this.widths.get(id);
      if (!w) this.widths.set(id, (w = Math.ceil(g.measureText(text).width) + (grand ? 26 : gear ? 14 : 9) * k));
      const r = (labels[this.labelCount] ??= {});
      r.x = v.x - w / 2; r.y = v.y - H; r.w = w; r.h = H; r.drop = d;
      let clear = true;
      // Đẩy lên trên thứ bị đè, riêng hai cột bên thì sang ngang vào giữa, cho tới khi trống; y chỉ giảm, hai cột cách xa nhau nên chắc chắn dừng.
      for (let i = 0; i < walls.length + this.labelCount && clear; i++) {
        const o = walls[i] ?? labels[i - walls.length];
        if (r.x >= o.x + o.w + 3 || o.x >= r.x + r.w + 3 || r.y >= o.y + o.h + 2 || o.y >= r.y + H + 2) continue;
        if (!gear) clear = false;
        else {
          if (o.aside) r.x = o.aside > 0 ? o.x + o.w + 3 : o.x - w - 3;
          else r.y = o.y - H - 2.5;
          i = -1;
        }
      }
      if (!clear || this.underBoss(r.x + w / 2, r.y, w / 2)) continue;
      this.labelCount++;
      const color = gear ? itemColor(d.item) : d.mat ? d.mat.color : '#cfa94a', hot = d === this.hover;
      g.fillStyle = hot ? 'rgba(52,42,30,.95)' : gear ? 'rgba(9,7,6,.8)' : 'rgba(9,7,6,.5)';
      g.fillRect(r.x, r.y, w, H);
      if (hot || d.item?.rarity > 1) {
        g.strokeStyle = color;
        g.lineWidth = 1;
        g.strokeRect(r.x + 0.5, r.y + 0.5, w - 1, H - 1);
        g.strokeStyle = 'rgba(5,3,2,.92)';
      }
      g.fillStyle = color;
      g.fillText(text, r.x + w / 2, r.y + H * 0.72);
      if (!grand) continue;
      // Viền đôi và hai dải màu hai đầu: nhận ra từ khóe mắt.
      g.fillRect(r.x, r.y, 4 * k, H);
      g.fillRect(r.x + w - 4 * k, r.y, 4 * k, H);
      g.strokeStyle = color;
      g.lineWidth = 1;
      g.strokeRect(r.x - 2.5, r.y - 2.5, w + 5, H + 5);
      g.strokeStyle = 'rgba(5,3,2,.92)';
    }
  }

  dropAt(mx, my) {
    this.hover = null;
    for (let i = this.labelCount - 1; i >= 0; i--) {
      const r = this.labels[i];
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) { this.hover = r.drop; break; }
    }
    return this.hover;
  }
}
