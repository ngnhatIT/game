import { stopText, nextStop, waysOf } from '../rpg/guide.js';
import { FOLK } from '../rpg/errands.js';
import { MATERIALS } from '../rpg/materials.js';
import { REGIONS } from '../world/regions.js';
import { clock, el, flag, num, panelKey, put, questLine, rebuild, rewardList } from './dom.js';
import { nameOf, whereIs } from '../rpg/story.js';
import { ICONS } from './icons.js';
import { paintMat } from './itemArt.js';

const TICK = 0.2, ROWS = 3, TALES = 2; // TALES: số chuyện dọc đường hiện cùng lúc ở góc màn hình

// Thẻ việc dùng chung cho NPC và sổ nhiệm vụ; nơi gọi tự gắn nút.
export function questCard(parent, q, giver, offer = false) {
  const card = el('article', q.done ? 'errand done' : 'errand', parent), info = el('div', 'info', card);
  el('h4', '', info, q.title);
  const who = FOLK[q.by];
  if (who) el('small', 'asker', info, `${who.name}, ${who.trade}, ${who.place}`);
  if (q.desc) el('p', '', info, q.desc);
  if (!offer) {
    el('div', 'aim', info, questLine(q, giver));
    const track = el('div', 'errand-bar', info);
    track.setAttribute('aria-hidden', 'true');
    el('i', '', track).style.setProperty('--v', Math.min(1, q.have / q.goal));
  } else if (q.goal > 1) el('div', 'aim', info, `Mục tiêu: ${q.goal}${q.camp ? `, quanh ${q.camp.name}, ${REGIONS[q.camp.region].name}` : ''}`);
  const chips = el('div', 'chips', info);
  for (const r of rewardList(q.reward)) el('span', '', chips, r.text).style.color = r.color;
  return card;
}

export class QuestBook {
  constructor(game, root) {
    this.game = game;
    this.isOpen = false;
    this.marks = {}; // npc -> 'offer' | 'ready', overlay đọc mỗi khung
    this.acc = TICK;
    this.unsure = null;

    // Bảng theo dõi luôn hiện: số dòng cố định, chỉ đổi chữ.
    const box = (this.box = el('div', 'tracker', root));
    this.event = el('div', 'track event', box);
    const head = el('div', 'track-head', this.event);
    this.eventTitle = el('b', '', head);
    this.eventLeft = el('span', 'left', head);
    this.eventText = el('div', 'track-text', this.event);
    this.eventAim = el('div', 'track-aim', this.event);
    const rows = (n, cls) => Array.from({ length: n }, () => {
      const row = el('div', cls, box);
      return { row, title: el('b', '', row), aim: el('div', 'track-aim', row) };
    });
    this.taleRows = rows(TALES, 'track side-track');
    this.rows = rows(ROWS, 'track');
    // Bấm một việc là theo dõi và đi luôn. Dòng cốt truyện do story.js gắn vào sau nên bắt bấm ở khung.
    box.addEventListener('mousedown', (e) => e.preventDefault()); // không giữ focus, để Space vẫn là lướt
    box.addEventListener('click', (e) => {
      const row = e.target.closest('.track'), i = this.rows.findIndex((r) => r.row === row), t = this.taleRows.findIndex((r) => r.row === row);
      if (row?.classList.contains('tale-track')) game.guide.toggle('story');
      else if (t >= 0) game.guide.toggle(this.shown[t].id);
      else if (i >= 0) game.guide.toggle(game.quests.active[i].id);
    });
    this.ways = new Map(); // dòng việc -> dòng chỉ đường gắn thêm ở cuối

    const panel = (this.panel = el('section', 'shop journal iron', root));
    panel.tabIndex = -1;
    panel.inert = true;
    panel.setAttribute('aria-label', 'Sổ nhiệm vụ');
    const top = el('header', '', panel);
    el('span', 'emblem', top).innerHTML = ICONS.journal;
    const who = el('div', 'who', top);
    el('h2', '', who, 'Sổ Nhiệm Vụ');
    this.count = el('p', '', who);
    const close = el('button', 'close', top, '×');
    close.setAttribute('aria-label', 'Đóng sổ nhiệm vụ');
    close.addEventListener('click', () => this.close());
    const body = el('div', 'shop-body', panel);
    this.head = el('h3', 'shelf-title', body, 'Truyện');
    el('h3', 'shelf-title', body, 'Chuyện dọc đường');
    this.tales = el('div', '', body);
    el('h3', 'shelf-title', body, 'Việc vặt');
    this.list = el('div', '', body);
    el('h3', 'shelf-title', body, 'Kho nguyên liệu');
    const store = el('div', 'store', body);
    this.mats = Object.entries(MATERIALS).map(([id, m]) => {
      const cell = el('div', 'mat', store);
      cell.style.setProperty('--m', m.color);
      paintMat(el('span', '', cell), id);
      el('span', '', cell, m.name);
      return [id, el('b', '', cell)];
    });

    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('keydown', (e) => panelKey(e, panel, body));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
  }

  giver(q) { return this.game.town?.npcs.find((n) => n.id === q.npc)?.title ?? 'người giao việc'; }

  toggle() {
    if (this.isOpen) return this.close();
    this.game.ui.shop.close(); // hai bảng đứng cùng chỗ
    this.game.ui.tree.close();
    this.isOpen = true;
    this.unsure = null;
    this.panel.classList.add('on');
    this.panel.inert = false;
    this.game.audio?.play('ui');
    this.refresh();
    this.panel.focus({ preventScroll: true });
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.panel.classList.remove('on');
    if (this.panel.contains(document.activeElement)) document.activeElement.blur();
    this.panel.inert = true;
    this.game.audio?.play('ui');
  }

  refresh() {
    this.acc = TICK;
    this.seen = null;
    this.update(0);
  }

  update(dt) {
    if ((this.acc += dt) < TICK) return;
    this.acc = 0;
    const { quests, events, town, player, deeds } = this.game, active = quests?.active ?? [];
    for (const n of town?.npcs ?? []) this.marks[n.id] = deeds?.mark(n.id) ?? quests?.state?.(n.id) ?? null;
    for (const id of deeds?.folk() ?? []) this.marks[id] = deeds.mark(id);

    const ev = events?.current;
    flag(this.event, 'on', Boolean(ev));
    if (ev) {
      put(this.eventTitle, ev.title);
      put(this.eventLeft, ev.left == null ? '' : clock(ev.left)); // giữ cổng không có giờ
      flag(this.eventLeft, 'soon', ev.left < 10);
      put(this.eventText, ev.text ?? '');
      put(this.eventAim, ev.goal > 1 ? `${ev.have ?? 0}/${ev.goal}` : '');
    }
    this.rows.forEach(({ row, title, aim }, i) => {
      const q = active[i];
      flag(row, 'on', Boolean(q));
      if (!q) return;
      flag(row, 'done', Boolean(q.done));
      put(title, q.title);
      put(aim, questLine(q, this.giver(q)));
    });
    // Việc đang theo dõi luôn có mặt, rồi tới việc mới nhận gần nhất.
    const mine = this.game.guide?.job, jobs = deeds?.active ?? [];
    this.shown = [...jobs.filter((j) => j === mine), ...jobs.filter((j) => j !== mine).reverse()].slice(0, TALES);
    this.taleRows.forEach(({ row, title, aim }, i) => {
      const j = this.shown[i];
      flag(row, 'on', Boolean(j));
      if (!j) return;
      flag(row, 'done', deeds.state(j.id) === 'ready');
      put(title, j.def.name);
      put(aim, deeds.line(j.id));
    });
    if (this.game.guide) this.lead(active);

    if (!this.isOpen) return;
    for (const [id, n] of this.mats) put(n, num(player.mats?.[id] ?? 0));
    put(this.count, [jobs.length && `${jobs.length} chuyện dọc đường`, `${active.length}/${quests?.MAX_ACTIVE ?? ROWS} việc vặt`].filter(Boolean).join(', '));
    const told = deeds && `${jobs.map((j) => `${j.id}:${deeds.line(j.id)}`)}|${deeds.closed}|${mine?.id}`;
    if (deeds && told !== this.told) { this.told = told; rebuild(this.tales, () => this.fillTales()); }
    const seen = `${this.unsure}|${active.map((q) => `${q.id}:${q.have}:${q.done}`)}`;
    if (seen === this.seen) return;
    this.seen = seen;
    rebuild(this.list, () => this.fill(active));
  }

  // Dòng chỉ đường của từng việc: khoảng cách, vùng kế tiếp, và việc nào đang được dẫn.
  lead(active) {
    const { game } = this, { guide, zones } = game, here = waysOf(game), tale = this.box.querySelector('.tale-track');
    const show = (row, job) => {
      if (!row || !job) return;
      if (!this.ways.has(row)) {
        this.ways.set(row, el('div', 'track-way', row));
        row.setAttribute('role', 'button');
        row.title = 'Bấm để tự đi (V)';
      }
      const mine = guide.job === job, on = mine && guide.on;
      flag(row, 'tracked', mine);
      flag(row, 'going', on);
      row.setAttribute('aria-pressed', String(on));
      put(this.ways.get(row), on && guide.fighting && !game.nail?.live ? 'Dọn bãi xong sẽ đi tiếp' : stopText(game, mine && guide.here === zones.id ? guide.stop : nextStop(game, job, here)));
    };
    show(tale, (game.story?.chapter || game.scenes?.replaying) && 'story');
    this.taleRows.forEach(({ row }, i) => show(row, this.shown[i]));
    this.rows.forEach(({ row }, i) => show(row, active[i]));
  }

  // Chuyện đang làm hiện đủ bước; chuyện đã khép gấp lại, mở ra thì đọc lại được lời đã nghe.
  fillTales() {
    const { deeds, guide } = this.game, { active, closed } = deeds;
    if (!active.length && !closed.length) el('p', 'sold-out', this.tales, 'Chưa nhận chuyện nào. Ngoài bãi có người đứng cạnh đống lửa, tìm dấu !.');
    const tell = (parent, d) => {
      const lines = deeds.heard(d);
      if (!lines.length) return;
      const box = el('details', 'heard', parent);
      el('summary', '', box, 'Lời đã nghe');
      for (const line of lines) {
        const [who, text] = Array.isArray(line) ? line : [null, line], p = el('p', who ? '' : 'told', box);
        if (who) el('b', '', p, `${nameOf(who)}. `);
        p.append(text);
      }
    };
    for (const j of active) {
      const d = j.def, ready = deeds.state(d.id) === 'ready', card = el('article', ready ? 'errand done' : 'errand', this.tales), info = el('div', 'info', card);
      el('h4', '', info, d.name);
      el('p', '', info, d.why ?? `Việc của ${nameOf(d.giver)}`);
      const list = el('ol', 'steps', info);
      j.steps.slice(0, j.at).forEach((s) => el('li', 'past', list, s.text));
      el('li', 'now', list, ready ? `Về gặp ${whereIs(d.giver)}` : deeds.line(d.id));
      const chips = el('div', 'chips', info);
      for (const r of rewardList(d.reward)) el('span', '', chips, r.text).style.color = r.color;
      tell(info, d);
      const on = guide?.job === j, b = el('button', 'deal', card, on ? 'Đang theo dõi' : 'Theo dõi');
      b.disabled = on;
      b.addEventListener('click', () => { guide.id = d.id; this.game.audio?.play('ui'); this.refresh(); });
    }
    if (!closed.length) return;
    const past = el('details', 'closed', this.tales);
    el('summary', '', past, `Đã khép: ${closed.length}`);
    for (const id of closed) { const d = deeds.def(id), row = el('div', 'closed-tale', past); el('h4', '', row, d.name); el('p', '', row, d.why ?? ''); tell(row, d); }
  }

  fill(active) {
    if (!active.length) el('p', 'sold-out', this.list, 'Chưa nhận việc nào. Người có dấu ! ở thành Valdrak đang cần giúp.');
    for (const q of active) {
      const sure = this.unsure === q.id, b = el('button', 'deal drop', questCard(this.list, q, this.giver(q)));
      el('span', '', b, sure ? 'Bấm lần nữa để bỏ' : 'Bỏ');
      b.setAttribute('aria-label', sure ? `Xác nhận bỏ việc ${q.title}, mất tiến độ` : `Bỏ việc ${q.title}`);
      b.addEventListener('click', () => {
        if (sure) this.game.actions.quest.abandon(q.id);
        this.unsure = sure ? null : q.id; // bỏ việc là mất tiến độ nên hỏi lại một lần
        this.game.audio?.play('ui');
        this.refresh();
      });
    }
  }
}
