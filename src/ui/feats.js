import { FEATS, SPANS } from '../rpg/feats.js';
import { el, num, put, rewardList } from './dom.js';
import { ICONS } from './icons.js';
import { Sheet } from './sheet.js';

/** Sổ Thử Thách: ba trang ngắn, vừa, dài. */
export class FeatBook extends Sheet {
  constructor(game, root) {
    super(game, root, { cls: 'feat-book', title: 'Sổ Thử Thách', icon: ICONS.journal, label: 'sổ thử thách' });
    this.span = 'short';
  }

  // Có thưởng chờ thì mở thẳng trang đó.
  open() {
    const { feats } = this.game, due = FEATS.find((f) => this.due(feats, f));
    if (due) this.span = due.span;
    super.open();
  }

  due(feats, f) { return feats.done.has(f.id) && !feats.paid.has(f.id); }
  stamp() { const { feats } = this.game; return `${this.span}|${feats.title}|${feats.paid.size}|${FEATS.map((f) => Math.floor(feats.have(f)))}`; }

  fill(body) {
    const { feats } = this.game;
    put(this.sub, `Đã đạt ${feats.done.size} trên ${FEATS.length}${feats.title ? `. Danh hiệu: ${feats.title}` : ''}`);
    const tabs = el('div', 'tabs', body);
    tabs.setAttribute('role', 'group');
    for (const id in SPANS) {
      const b = el('button', 'tab', tabs, SPANS[id]), n = FEATS.filter((f) => f.span === id && this.due(feats, f)).length;
      b.setAttribute('aria-selected', String(id === this.span));
      el('i', 'mark', b, n ? String(n) : '');
      b.addEventListener('click', () => { this.span = id; this.game.audio.play('ui'); this.refresh(); });
    }
    const list = el('div', 'feat-list', body);
    for (const f of FEATS) if (f.span === this.span) this.card(list, feats, f);
  }

  card(list, feats, f) {
    const have = feats.have(f), due = this.due(feats, f), paid = feats.paid.has(f.id), { title } = f.reward;
    const card = el('article', `errand${due ? ' done' : ''}${paid ? ' paid' : ''}`, list), info = el('div', 'info', card);
    el('h4', '', info, f.name);
    el('div', 'aim', info, `${f.text}${f.goal > 1 ? `: ${num(have)}/${num(f.goal)}` : ''}`);
    el('i', '', el('div', 'errand-bar', info)).style.setProperty('--v', have / f.goal);
    const chips = el('div', 'chips', info);
    for (const r of rewardList(f.reward)) el('span', '', chips, r.text).style.color = r.color;
    if (title) el('span', '', chips, `danh hiệu ${title}`).style.color = '#d3a2ff';
    if (due) {
      const b = el('button', 'deal', card, 'Nhận');
      b.setAttribute('aria-label', `Nhận thưởng ${f.name}`);
      b.addEventListener('click', () => { if (this.told(feats.claim(f.id), `Đã nhận thưởng: ${f.name}`, 'gold')) this.game.ui.inventory.refresh(); });
    } else if (paid && title) {
      const on = feats.title === title, b = el('button', 'deal drop', card, on ? 'Đang đeo' : 'Đeo');
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', `${on ? 'Gỡ' : 'Đeo'} danh hiệu ${title}`);
      b.addEventListener('click', () => { feats.wear(f.id); this.told({ ok: true }); });
    }
  }
}
