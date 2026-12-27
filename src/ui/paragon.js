import { KEY_AT, PARAGON, lineOf } from '../rpg/paragon.js';
import { MAX_LEVEL } from '../rpg/level.js';
import { el, num, put } from './dom.js';
import { Sheet } from './sheet.js';

const STAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4 38 26 60 32 38 38 32 60 26 38 4 32 26 26Z" fill="#c78bff" stroke="#120d0a" stroke-width="2"/><circle cx="32" cy="32" r="6" fill="#f3e4ff"/></svg>';

/** Bảng Tinh Hoa: bốn nhóm, mỗi nhóm vài chỉ số có trần và một mốc lớn. */
export class ParagonPanel extends Sheet {
  constructor(game, root) {
    super(game, root, { cls: 'paragon', title: 'Tinh Hoa', icon: STAR, label: 'bảng Tinh Hoa' });
  }

  open() {
    super.open();
    this.say('Giữ Shift khi bấm để cộng 10 điểm. Đặt lại lúc nào cũng được.');
  }

  stamp() { const { level, paragon: p } = this.game.player; return `${level}|${p.level}|${p.points}|${Math.floor((p.xp / p.xpNext) * 100)}`; }

  fill(body) {
    const { player } = this.game, { paragon: p } = player, peak = player.level >= MAX_LEVEL;
    put(this.sub, peak || p.level ? `Đã nhận ${num(p.level)} điểm. Điểm kế tiếp: ${num(p.xp)} / ${num(p.xpNext)} kinh nghiệm` : `Mở ở cấp ${MAX_LEVEL}: từ đó kinh nghiệm thành điểm Tinh Hoa, không giới hạn.`);
    const top = el('div', 'essence-top', body);
    el('b', '', top, num(p.points));
    el('span', '', top, 'điểm chưa cộng');
    const again = el('button', 'deal drop', top, 'Đặt lại');
    again.setAttribute('aria-disabled', String(p.points === p.level));
    again.addEventListener('click', () => this.change(() => { if (p.points === p.level) return { ok: false, reason: 'Chưa cộng điểm nào' }; p.reset(); return { ok: true }; }));
    const grid = el('div', 'essence', body);
    // Lớp không có lính thì ẩn nhóm Quân Đoàn: cộng vào đó chẳng được gì.
    for (const id in PARAGON) if (id !== 'legion' || player.cls.minions) this.group(grid, id, p);
  }

  group(grid, id, p) {
    const { name, color, stats, key } = PARAGON[id], box = el('section', 'essence-group', grid), spent = p.spent(id);
    box.style.setProperty('--g', color);
    const head = el('h3', '', box, name);
    el('small', '', head, `${spent} điểm`);
    for (const stat in stats) {
      const rank = p.rank(stat), { label, value, cap } = lineOf(stat, rank), row = el('div', 'essence-row', box);
      el('span', '', row, label);
      el('b', '', row, value);
      el('small', '', row, `${rank}/${cap}`);
      const b = el('button', 'deal', row, '+');
      b.setAttribute('aria-label', `Cộng điểm vào ${label}, đang ${value}`);
      b.setAttribute('aria-disabled', String(!p.points || rank >= cap));
      b.addEventListener('click', (e) => this.change(() => p.add(stat, e.shiftKey ? 10 : 1)));
    }
    const mile = el('div', p.has(id) ? 'power essence-key on' : 'power essence-key', box);
    el('strong', '', mile, p.has(id) ? key.name : `${key.name} (${Math.min(spent, KEY_AT)}/${KEY_AT} điểm)`);
    el('p', '', mile, key.desc);
  }

  change(act) {
    const r = act();
    if (r.ok) { this.game.player.refreshStats(); this.game.ui.inventory.refresh(); }
    this.told(r);
  }
}
