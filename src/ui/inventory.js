import { RARITIES, SLOTS, STAT_LABELS, formatStat } from '../loot/items.js';
import { el, put, flag } from './dom.js';
import { ICONS } from './icons.js';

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

    const top = el('div', 'worn', panel), equip = el('div', 'equip', top);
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
  }

  addSlot(parent, ref) {
    const b = el('button', 'slot', parent);
    const entry = { b, ref, item: undefined };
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
    const { bag, equipment } = p.inventory;
    for (const entry of this.buttons) {
      const { b, ref } = entry, item = (ref.slot ? equipment[ref.slot] : bag[ref.index]) ?? null;
      if (entry.item === item) continue;
      entry.item = item;
      b.innerHTML = item ? ICONS[item.slot] : ref.slot ? ICONS[ref.slot] : '';
      flag(b, 'empty', !item);
      flag(b, 'legend', item?.rarity === 3);
      b.style.setProperty('--r', item ? RARITIES[item.rarity].color : '');
      b.setAttribute('aria-label', item ? `${item.name}, ${RARITIES[item.rarity].name}` : ref.slot ? `${SLOTS[ref.slot]}: trống` : 'Ô trống');
      if (this.tip.anchor === b) this.showTip(entry);
    }
    for (const [key, node] of this.stats) put(node, formatStat(key, p.stats[key] ?? 0));
    put(this.count, `${bag.filter(Boolean).length} / 24 ô`);
  }

  showTip({ b, item, ref }) {
    if (!item) return this.tip.hide();
    const worn = ref.slot ? null : this.game.player.inventory.equipment[item.slot];
    this.tip.show(b, (n) => {
      const rarity = RARITIES[item.rarity];
      n.style.setProperty('--r', rarity.color);
      el('h3', 'rare', n, item.name);
      el('div', 'meta', n, `${SLOTS[item.slot]} ${rarity.name}`);
      const table = el('div', 'rows', n);
      for (const key in STAT_LABELS) {
        const mine = item.stats[key] ?? 0, theirs = worn?.stats[key] ?? 0, diff = mine - theirs;
        if (!mine && !theirs) continue;
        el('span', mine ? '' : 'lost', table, STAT_LABELS[key]);
        el('b', mine ? '' : 'lost', table, formatStat(key, mine));
        const same = ref.slot || Math.abs(diff) < 0.0005;
        el('em', same ? '' : diff > 0 ? 'up' : 'down', table, same ? '' : `${diff > 0 ? '▲ +' : '▼ -'}${formatStat(key, Math.abs(diff))}`);
      }
      if (!ref.slot) el('div', 'meta', n, worn ? `So với: ${worn.name}` : `Chưa mang ${SLOTS[item.slot].toLowerCase()}`);
      if (item.flavor) el('p', 'flavor', n, item.flavor);
      el('div', 'price', n, `Giá bán ${item.value} vàng`);
    });
  }
}
