import './wardrobe.css';
import { DYES, lookOf, OUTFITS } from '../loot/outfits.js';
import { DYE_COST } from '../rpg/wardrobe.js';
import { el, lackOf, put, rewardList } from './dom.js';
import { Portrait } from './portrait.js';
import { Sheet } from './sheet.js';

const HANGER = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M27 15a5 5 0 1 1 6 5l-1 5" fill="none" stroke="#c9a86a" stroke-width="3" stroke-linecap="round"/><path d="M32 24 10 38h44Z" fill="none" stroke="#c9a86a" stroke-width="3" stroke-linejoin="round"/><path d="M20 34h24l5 24-7-4-5 5-5-5-5 5-5-5-7 4Z" fill="#4a2140" stroke="#120d0a" stroke-width="1.5"/><path d="M32 35v19" stroke="#d9b8ff" stroke-width="2"/></svg>';
const PIECES = { armor: 'Giáp', weapon: 'Vũ khí' };

/** Tủ Trang Phục: chọn hình cho giáp và vũ khí, mở và dùng thuốc nhuộm. Thứ chưa mở thì chỉ mặc thử trên chân dung. */
export class WardrobePanel extends Sheet {
  constructor(game, root) {
    super(game, root, { cls: 'wardrobe', title: 'Tủ Trang Phục', icon: HANGER });
    this.trial = {}; // thứ chưa mở đang ướm, giữ tới khi chọn thứ khác
    const room = el('div', 'fitting'), stage = el('div', 'stage', room);
    this.body.before(room);
    this.portrait = new Portrait(stage); // ngoài `body` vì body bị dựng lại mỗi lần dữ liệu đổi
    this.caption = el('p', 'caption', stage);
    this.pots = el('div', 'pots', stage);
    room.append(this.body);
  }

  open() {
    this.trial = {};
    super.open();
    this.say('Rê vào để ướm thử, bấm để mặc. Giáp và vũ khí chọn riêng được.');
  }

  stamp() {
    const { player: p } = this.game, { owned, dyes, armor, weapon } = p.wardrobe;
    return `${Object.values(p.outfit)}|${armor}|${weapon}|${owned.size}|${dyes.size}|${p.gold}|${Object.values(p.mats)}|${Object.entries(this.trial)}`;
  }

  // Chân dung: đồ đang mặc, đè bằng thứ đang ướm, rồi tới thứ đang rê.
  show(over) {
    const look = { ...this.game.player.outfit, ...this.trial, ...over }, { armor, weapon, dye } = look, name = (id) => OUTFITS[id].name;
    this.portrait.wear(look);
    put(this.caption, `${armor === weapon ? name(armor) : `${name(armor)}, vũ khí ${name(weapon)}`}${dye ? `, ${DYES[dye].name}` : ''}`);
  }

  hover(node, over) {
    for (const t of ['mouseenter', 'focus']) node.addEventListener(t, () => this.show(over));
    for (const t of ['mouseleave', 'blur']) node.addEventListener(t, () => this.isOpen && this.show());
  }

  fill(body) {
    const { wardrobe: w } = this.game.player, total = Object.keys(OUTFITS).length;
    put(this.sub, `Đã mở ${w.owned.size} trên ${total} bộ, ${w.dyes.size} trên ${Object.keys(DYES).length} màu nhuộm. Chỉ đổi hình, chỉ số giữ nguyên.`);
    const list = el('div', 'garbs', body);
    this.row(list, null);
    for (const id in OUTFITS) this.row(list, id);
    this.pots.replaceChildren();
    this.dyes(this.pots);
    this.show();
  }

  refresh() {
    const pot = this.pots.contains(document.activeElement) ? [...this.pots.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    super.refresh();
    if (pot >= 0) (this.pots.querySelectorAll('button')[pot] ?? this.pots.querySelector('button')).focus({ preventScroll: true });
  }

  // Một bộ một hàng: bấm tên thì mặc cả bộ, bấm nút bên phải thì chỉ đổi một mảnh.
  row(list, id) {
    const { player: p } = this.game, { wardrobe: w } = p, def = OUTFITS[id], open = !def || w.owned.has(id);
    const box = el('div', `garb-row${open ? '' : ' shut'}`, list), { equipment } = p.inventory;
    const own = { armor: lookOf(equipment.armor, p.sets), weapon: lookOf(equipment.weapon, p.sets) };
    const garb = (piece) => ({ [piece]: id ?? own[piece] }), add = (cls, pieces) => {
      const b = el('button', cls, box), over = Object.assign({}, ...pieces.map(garb));
      b.setAttribute('aria-pressed', String(pieces.every((x) => (this.trial[x] ?? w[x]) === id)));
      b.setAttribute('aria-disabled', String(!open));
      this.hover(b, over);
      b.addEventListener('click', () => this.choose(id, pieces, over));
      return b;
    };
    if (def?.glow) box.style.setProperty('--g', `#${def.glow.toString(16).padStart(6, '0')}`);
    const whole = add('garb-name', ['armor', 'weapon']);
    el('b', '', whole, def?.name ?? 'Theo món đang mặc');
    el('small', '', whole, open ? (def ? 'Đã mở' : `Giáp: ${OUTFITS[own.armor].name}. Vũ khí: ${OUTFITS[own.weapon].name}`) : def.from);
    for (const piece in PIECES) {
      const b = add('garb-piece', [piece]);
      b.textContent = PIECES[piece];
      b.setAttribute('aria-label', `${PIECES[piece]}: ${def?.name ?? 'theo món đang mặc'}${open ? '' : `, chưa mở, ${def.from}`}`);
    }
  }

  choose(id, pieces, over) {
    const { player: p } = this.game;
    if (id && !p.wardrobe.owned.has(id)) {
      Object.assign(this.trial, over);
      return this.told({ ok: true }, `Đang ướm thử ${OUTFITS[id].name}. Cách mở: ${OUTFITS[id].from}`);
    }
    for (const x of pieces) { p.wardrobe.wear(x, id); delete this.trial[x]; }
    this.dress(id ? `Đã mặc ${OUTFITS[id].name}` : 'Hình theo món đang mặc');
  }

  dress(text) {
    this.game.player.refreshStats();
    this.told({ ok: true }, text, 'equip');
  }

  dyes(box) {
    const { player: p } = this.game, { wardrobe: w } = p, now = 'dye' in this.trial ? this.trial.dye : w.dye, line = el('div', 'pot-line', box);
    line.setAttribute('role', 'group');
    line.setAttribute('aria-label', 'Thuốc nhuộm');
    for (const id of [null, ...Object.keys(DYES)]) {
      const open = !id || w.dyes.has(id), b = el('button', `pot${id ? '' : ' bare'}${open ? '' : ' shut'}`, line);
      if (id) b.style.setProperty('--d', DYES[id].color);
      b.title = id ? DYES[id].name : 'Không nhuộm';
      b.setAttribute('aria-label', `${b.title}${open ? '' : ', chưa mở'}`);
      b.setAttribute('aria-pressed', String(now === id));
      this.hover(b, { dye: id });
      b.addEventListener('click', () => {
        if (open) return this.tint(id);
        this.trial.dye = id;
        this.told({ ok: true }, `Đang ướm thử màu ${DYES[id].name}`);
      });
    }
    const foot = el('div', 'pot-foot', box);
    el('span', '', foot, now ? DYES[now].name : 'Không nhuộm');
    if (!now || w.dyes.has(now)) return;
    const cost = DYE_COST[now], lack = lackOf(cost, p), b = el('button', 'deal', foot);
    el('span', '', b, 'Mở màu này');
    const [price] = rewardList(cost);
    el('small', '', b, lack || price.text).style.color = lack ? '' : price.color;
    b.setAttribute('aria-disabled', String(Boolean(lack)));
    b.addEventListener('click', () => { if (this.told(w.buyDye(p, now), '', 'gold')) this.tint(now); });
  }

  tint(id) {
    this.game.player.wardrobe.paint(id);
    delete this.trial.dye;
    this.dress(id ? `Đã nhuộm ${DYES[id].name}` : 'Đã bỏ màu nhuộm');
  }
}
