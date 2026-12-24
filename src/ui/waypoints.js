import { REGIONS } from '../world/regions.js';
import { el, flag, panelKey, put } from './dom.js';

const LEAVE_DISTANCE = 3.2;
const GUIDE = 'Phím mũi tên để chọn, Enter để đi, Esc để đóng.';

/** Chữ của một dòng: nơi chưa đi được thì nói lý do thay cho lời tả. */
export function rowOf(ways, id) {
  const { ok, reason = '' } = ways.check(id);
  return { ok, line: ok ? REGIONS[id].sub : reason, tag: ok ? 'Đi' : '' };
}

export class WaypointPanel {
  constructor(game, root) {
    this.game = game;
    this.isOpen = false;
    this.from = { x: 0, z: 0 };
    this.rows = {};
    const panel = (this.panel = el('section', 'shop ways iron', root));
    panel.tabIndex = -1;
    panel.inert = true;
    panel.setAttribute('aria-label', 'Trụ dịch chuyển');
    const head = el('header', '', panel), who = el('div', 'who', head);
    el('h2', '', who, 'Trụ Dịch Chuyển');
    this.count = el('p', '', who);
    const close = el('button', 'close', head, '×');
    close.setAttribute('aria-label', 'Đóng bảng trụ dịch chuyển');
    close.addEventListener('click', () => this.close());
    this.body = el('div', 'shop-body', panel);
    this.note = el('div', 'shop-note', panel);
    this.note.setAttribute('role', 'status');

    // Chuột không chiếm focus, để Space vẫn là lướt (cùng cách với túi đồ).
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('keydown', (e) => panelKey(e, panel, this.body));
    // Bấm ra ngoài làm bảng mất focus, Esc vẫn phải đóng được.
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
  }

  open() {
    if (this.isOpen) return;
    const { player, ui, audio } = this.game;
    ui.shop.close();
    ui.quests.close();
    ui.tree.close();
    if (ui.inventory.isOpen) ui.inventory.toggle();
    this.from.x = player.x;
    this.from.z = player.z;
    this.isOpen = true;
    this.say('');
    this.refresh();
    this.panel.classList.add('on');
    this.panel.inert = false;
    audio?.play('ui');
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

  // Gọi mỗi khung hình: đi xa, gục hoặc mở bảng khác thì đóng.
  update() {
    if (!this.isOpen) return;
    const { player: p, ui } = this.game;
    if (!p.alive || ui.shop.isOpen || ui.quests.isOpen || ui.tree.isOpen || ui.inventory.isOpen || Math.hypot(p.x - this.from.x, p.z - this.from.z) > LEAVE_DISTANCE) return this.close();
    this.refresh();
  }

  addRow({ id, name }) {
    const b = el('button', 'way', this.body);
    el('i', 'way-mark', b).setAttribute('aria-hidden', 'true');
    const text = el('span', 'way-text', b);
    el('b', '', text, name);
    const row = { b, line: el('small', '', text), tag: el('span', 'way-tag', b) };
    b.addEventListener('click', () => this.go(id));
    return row;
  }

  refresh() {
    const { waypoints } = this.game, list = waypoints.list();
    put(this.count, `Đã mở ${list.filter((w) => w.open).length} trên ${list.length} trụ`);
    for (const w of list) {
      const row = (this.rows[w.id] ??= this.addRow(w)), { ok, line, tag } = rowOf(waypoints, w.id);
      put(row.line, line);
      put(row.tag, tag);
      flag(row.b, 'open', w.open);
      flag(row.b, 'here', w.here);
      // Vẫn focus được để đọc ra lý do, nên không dùng `disabled`.
      if (row.ok !== ok) row.b.setAttribute('aria-disabled', String(!(row.ok = ok)));
    }
  }

  say(text) {
    put(this.note, text || GUIDE);
    flag(this.note, 'bad', Boolean(text));
  }

  go(id) {
    const r = this.game.waypoints.travel(id);
    if (r.ok) return this.close();
    this.say(`${REGIONS[id].name}: ${r.reason[0].toLowerCase()}${r.reason.slice(1)}`);
    this.game.audio?.play('deny');
  }
}
