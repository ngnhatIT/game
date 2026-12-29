import './inventory.css';
import { GEMS } from '../loot/gems.js';
import { BAG_SIZE, GROUPS, itemScore, MYTHIC, potentialOf, RARITIES, SLOTS, STAT_LABELS, formatStat } from '../loot/items.js';
import { POWERS } from '../loot/powers.js';
import { giftLines } from '../rpg/gifts.js';
import { RECIPES, SETS, setCounts } from '../rpg/sets.js';
import { compareStats, el, flag, fullName, itemColor, num, put } from './dom.js';
import { paintItem } from './itemArt.js';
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
  el('span', 'meta', box, `đang mặc ${worn}/${RECIPES.filter((r) => r.set === id).length} món`);
  for (const n in set.bonus) el('p', worn >= n ? 'on' : '', box, `${n} món: ${set.bonus[n]}`);
}

export const gemEffect = (id, slot) => { const [stat, v] = GEMS[id].fit[GROUPS[slot]]; return `+${formatStat(stat, v)} ${STAT_LABELS[stat].toLowerCase()}`; };

export function gemNote(parent, item) {
  for (const id of item.sockets ?? []) {
    const gem = GEMS[id], line = el('div', gem ? 'gem-line' : 'gem-line bare', parent, gem ? `${gem.name}: ${gemEffect(id, item.slot)}` : 'Lỗ khảm trống');
    if (gem) line.style.setProperty('--g', gem.color);
  }
}

// Điểm hơn kém so với món đang mặc: 1 hơn, -1 kém, 0 ngang nhau.
const versus = (item, worn) => { const a = itemScore(item), b = itemScore(worn); return a > b * 1.03 ? 1 : a < b * 0.97 ? -1 : 0; };
const VERDICT = { 1: ['up', '▲ Hơn món đang mặc'], '-1': ['down', '▼ Kém món đang mặc'], 0: ['meta', 'Ngang món đang mặc'] };
const LEFT = ['helm', 'armor', 'gloves', 'boots'], RIGHT = ['amulet', 'ring', 'weapon', 'offhand'];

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
    el('button', '', el('div', 'bag-tools to-wardrobe', head), 'Trang phục (U)').addEventListener('click', () => game.ui.wardrobe.open());
    const close = el('button', 'close', head, '×');
    close.setAttribute('aria-label', 'Đóng túi đồ');
    close.addEventListener('click', () => this.toggle());

    const top = el('div', 'worn', panel);
    this.buttons = [];
    this.hot = null; // ô đang trỏ hoặc đang focus, phím L và X tác động lên nó
    const column = (slots) => { const box = el('div', 'equip', top); for (const slot of slots) this.addSlot(box, { slot }); };
    column(LEFT);
    this.portrait = new Portrait(top);
    column(RIGHT);
    const stats = el('dl', 'stats', top);
    this.stats = Object.entries(STAT_LABELS).map(([key, label]) => {
      el('dt', '', stats, label);
      return [key, el('dd', '', stats)];
    });
    this.gifts = el('p', 'gifts', panel);
    const tools = el('div', 'bag-tools', panel), tool = (run) => { const b = el('button', '', tools); b.addEventListener('click', run); return b; };
    put(tool(() => game.actions.sortBag()), 'Sắp xếp');
    this.sellJunk = tool(() => game.actions.sellJunk());
    this.meltJunk = tool(() => game.actions.salvageJunk());
    const bag = el('div', 'bag', panel);
    for (let i = 0; i < BAG_SIZE; i++) this.addSlot(bag, { index: i });
    const foot = el('footer', '', panel);
    this.count = el('span', '', foot);
    const keys = el('span', '', foot);
    for (const [key, what] of [['Trái', 'mặc'], ['Phải', 'bán'], ['L', 'khóa'], ['X', 'phân giải']]) { el('kbd', '', keys, key); keys.append(` ${what}  `); }

    // Chuột không chiếm focus, để Space vẫn là lướt chứ không bấm lại ô vừa click.
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); this.toggle(); }
      const onButton = e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ');
      if (e.key === 'Tab' || onButton) e.stopPropagation();
    });
    // Bấm ra ngoài làm túi mất focus, Esc vẫn phải đóng được.
    addEventListener('keydown', (e) => {
      if (!this.isOpen || e.repeat) return;
      if (e.key === 'Escape') return this.toggle();
      if (!this.hot?.item || game.ui.isTyping || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyL') game.actions.lock(this.hot.ref);
      if (e.code === 'KeyX' && !this.hot.ref.slot) game.actions.salvage(this.hot.ref.index);
    });
  }

  addSlot(parent, ref) {
    const b = el('button', 'slot', parent);
    const entry = { b, ref, item: undefined, look: '' };
    b.addEventListener('click', () => {
      if (!entry.item) return;
      if (ref.slot) this.game.actions.unequip(ref.slot);
      else this.game.actions.equip(ref.index);
    });
    const sell = () => { if (entry.item && !ref.slot) this.game.actions.sell(ref.index); };
    b.addEventListener('contextmenu', sell);
    b.addEventListener('keydown', (e) => { if (e.key === 'Delete' || e.key === 'Backspace') sell(); });
    for (const t of ['mouseenter', 'focus']) b.addEventListener(t, () => { this.hot = entry; this.showTip(entry); });
    for (const t of ['mouseleave', 'blur']) b.addEventListener(t, () => { this.hot = null; this.tip.hide(); });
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
    const { bag, equipment, junk } = p.inventory, atSmith = this.game.ui?.shop?.isOpen && this.game.ui.shop.npc === 'smith';
    for (const entry of this.buttons) {
      const { b, ref } = entry, item = (ref.slot ? equipment[ref.slot] : bag[ref.index]) ?? null;
      const plus = item?.plus ?? 0, rank = !item || ref.slot ? 0 : versus(item, equipment[item.slot]);
      const look = item ? `${plus} ${rank} ${item.locked} ${item.sockets} ${item.power} ${item.potential} ${Object.entries(item.stats)}` : ''; // rèn, khảm, tôi đổi ngay trên cùng một món
      if (entry.item === item && entry.look === look) continue;
      entry.item = item;
      entry.look = look;
      if (plus) b.dataset.plus = `+${plus}`;
      else delete b.dataset.plus;
      if (item || ref.slot) paintItem(b, item, item?.slot ?? ref.slot);
      else b.replaceChildren();
      flag(b, 'empty', !item);
      if (item?.locked) el('i', 'lock', b);
      if (item?.sockets) { const holes = el('span', 'holes', b); for (const id of item.sockets) el('i', '', holes).style.setProperty('--g', GEMS[id]?.color ?? ''); }
      flag(b, 'legend', item?.rarity >= 3);
      flag(b, 'mythic', item?.rarity === MYTHIC);
      flag(b, 'better', rank > 0);
      flag(b, 'worse', rank < 0);
      b.style.setProperty('--r', item ? itemColor(item) : '');
      b.setAttribute('aria-label', item ? `${fullName(item)}, ${SLOTS[item.slot]} ${RARITIES[item.rarity].name}${item.locked ? ', đã khóa' : ''}${rank > 0 ? ', hơn món đang mặc' : ''}` : ref.slot ? `${SLOTS[ref.slot]}: trống` : 'Ô trống');
      if (this.tip.anchor === b) this.showTip(entry);
    }
    for (const [key, node] of this.stats) { put(node, formatStat(key, p.stats[key] ?? 0)); flag(node, 'none', !p.stats[key]); }
    const lasting = giftLines(p.gifts);
    put(this.gifts, lasting.length ? `Phúc phần vĩnh viễn: ${lasting.join(', ')}` : '');
    put(this.count, `${bag.filter(Boolean).length} / ${bag.length} ô`);
    put(this.sellJunk, junk.length ? `Bán ${junk.length} món rác` : 'Không có đồ rác');
    put(this.meltJunk, atSmith ? 'Phân giải đồ rác' : 'Phân giải: gặp Thợ Rèn');
    this.sellJunk.setAttribute('aria-disabled', String(!junk.length));
    this.meltJunk.setAttribute('aria-disabled', String(!atSmith || !junk.length));
    // Bán hay đổi đồ lúc đang ở cửa hàng: vàng và phần so sánh bên đó cũng đổi.
    const shop = this.game.ui?.shop;
    if (shop?.isOpen) shop.refresh();
  }

  showTip({ b, item, ref }) {
    if (!item) return ref.slot ? this.tip.show(b, (n) => { el('h3', '', n, SLOTS[ref.slot]); el('div', 'meta', n, 'Chưa mang món nào'); }) : this.tip.hide();
    const worn = ref.slot ? null : this.game.player.inventory.equipment[item.slot];
    this.tip.show(b, (n) => {
      const rarity = RARITIES[item.rarity];
      n.style.setProperty('--r', itemColor(item));
      el('h3', 'rare', n, fullName(item));
      el('div', 'meta', n, `${SLOTS[item.slot]} ${rarity.name}`);
      if (worn) el('div', `verdict ${VERDICT[versus(item, worn)][0]}`, n, VERDICT[versus(item, worn)][1]);
      statTable(n, item, ref.slot ? undefined : worn);
      gemNote(n, item);
      powerNote(n, item, Object.values(this.game.player.book));
      setNote(n, item.set, this.game.player.inventory.equipment);
      if (!ref.slot) el('div', 'meta', n, worn ? `So với: ${fullName(worn)}` : `Chưa mang ${SLOTS[item.slot].toLowerCase()}`);
      if (item.flavor) el('p', 'flavor', n, item.flavor);
      if (item.rarity) el('div', 'meta', n, `Tiềm Lực còn ${potentialOf(item)}`);
      el('div', 'price', n, item.locked ? 'Đã khóa: không bán, không phân giải' : `Giá bán ${num(item.value)} vàng`);
    });
  }
}
