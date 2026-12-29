import { stopText, nextStop, waysOf } from '../rpg/guide.js';
import { MATERIALS } from '../rpg/materials.js';
import { clock, el, flag, num, panelKey, put, questLine, rebuild, rewardList } from './dom.js';
import { ICONS } from './icons.js';
import { paintMat } from './itemArt.js';

const TICK = 0.2, ROWS = 3;

// Thẻ việc dùng chung cho NPC và sổ nhiệm vụ; nơi gọi tự gắn nút.
export function questCard(parent, q, giver, offer = false) {
  const card = el('article', q.done ? 'errand done' : 'errand', parent), info = el('div', 'info', card);
  el('h4', '', info, q.title);
  if (q.desc) el('p', '', info, q.desc);
  if (!offer) {
    el('div', 'aim', info, questLine(q, giver));
    const track = el('div', 'errand-bar', info);
    track.setAttribute('aria-hidden', 'true');
    el('i', '', track).style.setProperty('--v', Math.min(1, q.have / q.goal));
  } else if (q.goal > 1) el('div', 'aim', info, `Mục tiêu: ${q.goal}`);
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
    this.rows = Array.from({ length: ROWS }, () => {
      const row = el('div', 'track', box);
      return { row, title: el('b', '', row), aim: el('div', 'track-aim', row) };
    });
    // Bấm một việc là theo dõi và đi luôn. Dòng cốt truyện do story.js gắn vào sau nên bắt bấm ở khung.
    box.addEventListener('mousedown', (e) => e.preventDefault()); // không giữ focus, để Space vẫn là lướt
    box.addEventListener('click', (e) => {
      const row = e.target.closest('.track'), i = this.rows.findIndex((r) => r.row === row);
      if (row?.classList.contains('tale-track')) game.guide.toggle('story');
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
    const { quests, events, town, player } = this.game, active = quests?.active ?? [];
    for (const n of town?.npcs ?? []) this.marks[n.id] = quests?.state?.(n.id) ?? null;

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
    if (this.game.guide) this.lead(active);

    if (!this.isOpen) return;
    for (const [id, n] of this.mats) put(n, num(player.mats?.[id] ?? 0));
    put(this.count, `Đang giữ ${active.length}/${quests?.MAX_ACTIVE ?? ROWS} việc`);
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
      put(this.ways.get(row), on && guide.fighting ? 'Dọn bãi xong sẽ đi tiếp' : stopText(game, mine && guide.here === zones.id ? guide.stop : nextStop(game, job, here)));
    };
    show(tale, (game.story?.chapter || game.scenes?.replaying) && 'story');
    this.rows.forEach(({ row }, i) => show(row, active[i]));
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
