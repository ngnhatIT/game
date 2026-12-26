import { el, panelKey, rebuild } from './dom.js';
import { ICONS } from './icons.js';

/** Khung chung của ba bảng sau cốt truyện: tấm sắt, tiêu đề, nút đóng, bàn phím. Lớp con viết `fill(body)` và `stamp()`. */
export class Sheet {
  constructor(game, root, { cls, title, icon, label = title.toLowerCase() }) {
    this.game = game;
    this.isOpen = false;
    const panel = (this.panel = el('section', `shop endgame iron ${cls}`, root));
    panel.tabIndex = -1;
    panel.inert = true;
    panel.setAttribute('aria-label', title);
    const head = el('header', '', panel);
    el('span', 'emblem', head).innerHTML = icon ?? ICONS.journal;
    const who = el('div', 'who', head);
    el('h2', '', who, title);
    this.sub = el('p', '', who);
    const close = el('button', 'close', head, '×');
    close.setAttribute('aria-label', `Đóng ${label}`);
    close.addEventListener('click', () => this.close());
    this.body = el('div', 'shop-body', panel);
    this.note = el('div', 'shop-note', panel);
    this.note.setAttribute('role', 'status');
    // Chuột không chiếm focus, để Space vẫn là lướt (cùng cách với túi đồ).
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('keydown', (e) => panelKey(e, panel, this.body));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
  }

  toggle() { if (this.isOpen) this.close(); else this.open(); }

  open() {
    if (this.isOpen) return;
    for (const p of this.game.ui.panels) if (p.isOpen) (p.close ?? p.toggle).call(p);
    this.isOpen = true;
    this.say('');
    this.refresh();
    this.panel.classList.add('on');
    this.panel.inert = false;
    this.game.audio?.play('ui');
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

  // Gọi mỗi khung: gục hoặc mở bảng khác thì đóng, dữ liệu đổi mới dựng lại.
  update() {
    if (!this.isOpen) return;
    const { player, ui } = this.game;
    if (!player.alive || ui.panels.some((p) => p !== this && p.isOpen)) return this.close();
    if (this.stamp() !== this.seen) this.refresh();
  }

  refresh() {
    this.seen = this.stamp();
    rebuild(this.body, (body) => this.fill(body));
  }

  say(text, bad = false) {
    this.note.textContent = text;
    this.note.classList.toggle('bad', bad);
  }

  /** Báo kết quả `{ok, reason}` của một lệnh. Trả về `ok`. */
  told({ ok, reason }, text = '', sound = 'ui') {
    this.say(ok ? text : reason, !ok);
    this.game.audio?.play(ok ? sound : 'deny');
    if (ok) this.refresh();
    return ok;
  }
}
