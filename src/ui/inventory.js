import { RARITIES, SLOTS, STAT_LABELS, formatStat } from '../loot/items.js';
import { POWERS } from '../loot/powers.js';
import { SETS, setCounts } from '../rpg/sets.js';
import { compareStats, el, flag, fullName, itemColor, num, put } from './dom.js';
import { ICONS } from './icons.js';
import { Portrait } from './portrait.js';

// Bảng chỉ số; `worn` là undefined thì không so sánh.
export function statTable(parent, item, worn) {
  const table = el('div', 'rows', parent);
  for (const r of compareStats(item, worn)) {
    el('span', r.lost ? 'lost' : '', table, r.label);
    el('b', r.lost ? 'lost' : '', table, r.value);
    el('em', r.up ? 'up' : 'down', table, worn === undefined ? '' : r.delta);
  }
}

export function powerNote(parent, item, skills) {
  const power = POWERS.find((x) => x.id === item.power);
  if (!power) return;
  const box = el('div', 'power', parent), skill = skills.find((s) => s.id === power.skill);
  el('strong', '', box, power.name);
  el('span', 'meta', box, `Biến đổi chiêu ${skill?.name ?? ''}`);
  el('p', '', box, power.desc);
}

// Hiệu ứng đã đủ món thì sáng lên.
export function setNote(parent, id, equipment) {
  const set = SETS[id], worn = setCounts(equipment)[id] ?? 0;
  if (!set) return;
  const box = el('div', 'power set-note', parent);
  box.style.setProperty('--set', set.color);
  el('strong', '', box, `Bộ ${set.name}`);
  el('span', 'meta', box, `đang mặc ${worn}/3 món`);
  for (const n in set.bonus) el('p', worn >= n ? 'on' : '', box, `${n} món: ${set.bonus[n]}`);
}

export class Inventory {
  constructor(game, root, tip) {
    this.game = game;
    this.tip = tip;
    this.isOpen = false;
    const panel = (this.panel = el('section', 'inventory iron', root));
    panel.tabIndex = -1;
    panel.inert = true;
    panel.setAttribute('aria-label', 'Túi đồ');
    const head = el('header', '', panel);
    el('h2', '', head, 'Túi Đồ');
    const close = el('button', 'close', head, '×');
    close.setAttribute('aria-label', 'Đóng túi đồ');
    close.addEventListener('click', () => this.toggle());

    const top = el('div', 'worn', panel);
    this.portrait = new Portrait(top);
    const equip = el('div', 'equip', top);
    this.buttons = [];
    for (const slot of Object.keys(SLOTS)) {
      const box = el('div', 'equip-slot', equip);
      this.addSlot(box, { slot });
      el('span', '', box, SLOTS[slot]);
    }
    const stats = el('dl', 'stats', top);
    this.stats = Object.entries(STAT_LABELS).map(([key, label]) => {
      el('dt', '', stats, label);
      return [key, el('dd', '', stats)];
    });
    const bag = el('div', 'bag', panel);
    for (let i = 0; i < 24; i++) this.addSlot(bag, { index: i });
    const foot = el('footer', '', panel);
    this.count = el('span', '', foot);
    el('span', '', foot, 'Chuột trái: mặc, chuột phải: bán');

    // Chuột không chiếm focus, để Space vẫn là lướt chứ không bấm lại ô vừa click.
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); this.toggle(); }
      const onButton = e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ');
      if (e.key === 'Tab' || onButton) e.stopPropagation();
    });
    // Bấm ra ngoài làm túi mất focus, Esc vẫn phải đóng được.
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen) this.toggle(); });
  }

  addSlot(parent, ref) {
    const b = el('button', 'slot', parent);
    const entry = { b, ref, item: undefined, plus: 0 };
    b.addEventListener('click', () => {
      if (!entry.item) return;
      if (ref.slot) this.game.actions.unequip(ref.slot);
      else this.game.actions.equip(ref.index);
    });
    const sell = () => { if (entry.item && !ref.slot) this.game.actions.sell(ref.index); };
    b.addEventListener('contextmenu', sell);
    b.addEventListener('keydown', (e) => { if (e.key === 'Delete' || e.key === 'Backspace') sell(); });
    for (const t of ['mouseenter', 'focus']) b.addEventListener(t, () => this.showTip(entry));
    for (const t of ['mouseleave', 'blur']) b.addEventListener(t, () => this.tip.hide());
    this.buttons.push(entry);
  }

  toggle() {
    this.isOpen = !this.isOpen;
    if (this.isOpen) this.game.ui.tree.close();
    this.panel.classList.toggle('on', this.isOpen);
    this.panel.inert = !this.isOpen;
    this.game.audio?.play('ui');
    if (this.isOpen) {
      this.refresh();
      this.panel.focus({ preventScroll: true });
    } else {
      this.tip.hide();
      this.panel.contains(document.activeElement) && document.activeElement.blur();
    }
  }

  refresh() {
    const p = this.game.player;
    if (!p) return;
    if (this.isOpen) this.portrait.wear(p.outfit);
    const { bag, equipment } = p.inventory;
    for (const entry of this.buttons) {
      const { b, ref } = entry, item = (ref.slot ? equipment[ref.slot] : bag[ref.index]) ?? null;
      const plus = item?.plus ?? 0; // rèn đổi chỉ số ngay trên cùng một món
      if (entry.item === item && entry.plus === plus) continue;
      entry.item = item;
      entry.plus = plus;
      if (plus) b.dataset.plus = `+${plus}`;
      else delete b.dataset.plus;
      b.innerHTML = item ? ICONS[item.slot] : ref.slot ? ICONS[ref.slot] : '';
      flag(b, 'empty', !item);
      flag(b, 'legend', item?.rarity === 3);
      b.style.setProperty('--r', item ? itemColor(item) : '');
      b.setAttribute('aria-label', item ? `${fullName(item)}, ${RARITIES[item.rarity].name}` : ref.slot ? `${SLOTS[ref.slot]}: trống` : 'Ô trống');
      if (this.tip.anchor === b) this.showTip(entry);
    }
    for (const [key, node] of this.stats) put(node, formatStat(key, p.stats[key] ?? 0));
    put(this.count, `${bag.filter(Boolean).length} / 24 ô`);
    // Bán hay đổi đồ lúc đang ở cửa hàng: vàng và phần so sánh bên đó cũng đổi.
    const shop = this.game.ui?.shop;
    if (shop?.isOpen) shop.refresh();
  }

  showTip({ b, item, ref }) {
    if (!item) return this.tip.hide();
    const worn = ref.slot ? null : this.game.player.inventory.equipment[item.slot];
    this.tip.show(b, (n) => {
      const rarity = RARITIES[item.rarity];
      n.style.setProperty('--r', itemColor(item));
      el('h3', 'rare', n, fullName(item));
      el('div', 'meta', n, `${SLOTS[item.slot]} ${rarity.name}`);
      statTable(n, item, ref.slot ? undefined : worn);
      powerNote(n, item, Object.values(this.game.player.book));
      setNote(n, item.set, this.game.player.inventory.equipment);
      if (!ref.slot) el('div', 'meta', n, worn ? `So với: ${fullName(worn)}` : `Chưa mang ${SLOTS[item.slot].toLowerCase()}`);
      if (item.flavor) el('p', 'flavor', n, item.flavor);
      el('div', 'price', n, `Giá bán ${num(item.value)} vàng`);
    });
  }
}
