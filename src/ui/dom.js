import { RARITIES, STAT_LABELS, formatStat, itemStats } from '../loot/items.js';
import { GEMS } from '../loot/gems.js';
import { MATERIALS } from '../rpg/materials.js';
import { UNIQUES } from '../loot/uniques.js';
import { giftLines } from '../rpg/gifts.js';
import { SETS } from '../rpg/sets.js';
import { REGIONS } from '../world/regions.js';

export function el(tag, cls, parent, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  parent?.append(n);
  return n;
}

// Chỉ ghi DOM khi giá trị đổi: các hàm này được gọi mỗi frame.
export function put(n, text) {
  if (n._text !== text) n.textContent = n._text = text;
}
export function flag(n, cls, on) {
  const cache = (n._flags ??= {});
  if (cache[cls] !== on) n.classList.toggle(cls, (cache[cls] = on));
}
export function cssVar(n, name, value) {
  const cache = (n._vars ??= {});
  if (cache[name] !== value) n.style.setProperty(name, (cache[name] = value));
}

export const XP = '#9fc4e8';
export const num = (v) => Math.max(0, Math.round(v)).toLocaleString('vi-VN');
export const shortBy = (cost, gold) => (cost > gold ? `Thiếu ${num(Math.ceil(cost - gold))} vàng` : '');
export const fullName = (item) => (item.plus ? `${item.name} +${item.plus}` : item.name);

export const itemColor = (item) => SETS[item.set]?.color ?? RARITIES[item.rarity].color;

const DEEDS = { kill: 'Đã diệt', hunt: 'Đã hạ', collect: 'Đã thu', elite: 'Đã hạ tinh anh' };
// Săn tinh anh chỉ có một con nên nói chỗ tìm, không đếm 0/1.
export const questLine = (q, who) => (q.done ? `Về gặp ${who}` : ['hunt', 'clear'].includes(q.kind) && q.camp ? `${q.kind === 'clear' ? 'Không chừa con nào ở' : 'Tìm ở'} ${q.camp.name}${q.camp.region ? `, ${REGIONS[q.camp.region].name}` : ''}` : `${DEEDS[q.kind]} ${Math.min(q.have, q.goal)}/${q.goal}${q.camp ? `, quanh ${q.camp.name}` : ''}`);

export function rewardList(reward = {}) {
  const out = [];
  if (reward.gold) out.push({ text: `${num(reward.gold)} vàng`, color: '#dcb75a' });
  if (reward.xp) out.push({ text: `${num(reward.xp)} kinh nghiệm`, color: XP });
  for (const id in reward.mats) if (reward.mats[id]) { const { name, color } = MATERIALS[id] ?? GEMS[id]; out.push({ text: `${reward.mats[id]} ${name}`, color }); }
  if (reward.item) { const r = RARITIES[Math.max(2, Number(reward.item) || 0)]; out.push({ text: `1 món ${r.name}`, color: r.color }); }
  if (reward.unique) { const name = Object.values(UNIQUES).flat().find((u) => [u.id, u.name].includes(reward.unique))?.name; out.push({ text: name ?? `1 món ${RARITIES[3].name}`, color: RARITIES[3].color }); }
  for (const text of giftLines(reward.gift)) out.push({ text: `${text} vĩnh viễn`, color: '#8fe8c8' });
  return out;
}

// Dấu cách cứng để số không rời khỏi tên khi xuống dòng.
export function lackOf(recipe, player) {
  const lack = [];
  for (const id in recipe.mats) {
    const n = recipe.mats[id] - (player.mats?.[id] ?? 0);
    if (n > 0) lack.push(`${n} ${MATERIALS[id].name}`.replaceAll(' ', '\u00a0'));
  }
  if (player.gold < recipe.gold) lack.push(`${num(Math.ceil(recipe.gold - player.gold))}\u00a0vàng`);
  return lack.length ? `Thiếu ${lack.join(', ')}` : '';
}

export function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`;
}

// Điểm tính từ tâm khung vuông; ra ngoài thì ép về rìa theo đúng hướng.
export function rimPoint(x, y, half) {
  const far = Math.max(Math.abs(x), Math.abs(y)) / half;
  return far > 1 ? { x: x / far, y: y / far, out: true } : { x, y, out: false };
}

// Cấp tối đa không còn mốc kế tiếp: thanh đầy.
export const xpShare = ({ xp, xpNext }) => (xpNext > 0 && xpNext < Infinity ? Math.min(1, xp / xpNext) : 1);

// Dựng lại danh sách mà người dùng bàn phím không bị mất chỗ đang đứng.
export function rebuild(box, build) {
  const at = [...box.querySelectorAll('button')].indexOf(document.activeElement);
  box.replaceChildren();
  build(box);
  if (at < 0) return;
  const buttons = box.querySelectorAll('button');
  (buttons[Math.min(at, buttons.length - 1)] ?? box.closest('.shop')).focus({ preventScroll: true });
}

// Phím mũi tên đi qua các nút của bảng; phím bấm nút không lọt xuống game.
export function panelKey(e, panel, body) {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (step) {
    e.preventDefault();
    const all = [...panel.querySelectorAll('button')].filter((b) => !b.closest('[hidden]')), at = all.indexOf(document.activeElement);
    // Chưa đứng ở nút nào thì vào thẳng món đầu tiên, bỏ qua nút đóng và hàng tab.
    all[at < 0 ? Math.max(0, all.findIndex((b) => body.contains(b))) : (at + step + all.length) % all.length].focus();
  }
  const press = e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ');
  if (press && e.repeat) e.preventDefault(); // giữ phím không được mua liên tục
  if (e.key === 'Tab' || press) e.stopPropagation();
}

// Một dòng cho mỗi chỉ số có ở món này hoặc ở món đang mặc.
export function compareStats(item, worn) {
  const rows = [], my = itemStats(item), their = worn ? itemStats(worn) : {};
  for (const key in STAT_LABELS) {
    const mine = my[key] ?? 0, theirs = their[key] ?? 0;
    if (!mine && !theirs) continue;
    const diff = mine - theirs, size = formatStat(key, Math.abs(diff));
    // So theo số đã làm tròn, để không hiện mũi tên kèm số 0.
    const delta = /[1-9]/.test(size) ? `${diff > 0 ? '▲ +' : '▼ -'}${size}` : '';
    rows.push({ key, label: STAT_LABELS[key], value: formatStat(key, mine), delta, up: diff > 0, lost: !mine });
  }
  return rows;
}

// Rèn thử bản sao bằng chính luật của cửa hàng, để số xem trước không bao giờ lệch.
export function previewUpgrade(shop, item) {
  const copy = { ...item, stats: { ...item.stats } };
  const { ok } = shop.upgrade({ gold: Infinity, inventory: { equipment: { [item.slot]: copy } } }, item.slot);
  return ok ? copy : null;
}

export class Tooltip {
  constructor(root) {
    this.node = el('div', 'tip iron', root);
    this.node.setAttribute('role', 'tooltip');
    this.anchor = null;
  }

  show(anchor, fill) {
    this.anchor = anchor;
    this.node.replaceChildren();
    fill(this.node);
    this.node.classList.add('on');
    const a = anchor.getBoundingClientRect(), t = this.node.getBoundingClientRect();
    const clamp = (v, max) => Math.max(8, Math.min(max - 8, v));
    let x = a.left - t.width - 12, y = a.top;
    if (anchor.dataset.tip === 'above') { x = a.left + a.width / 2 - t.width / 2; y = a.top - t.height - 12; }
    this.node.style.transform = `translate(${Math.round(clamp(x, innerWidth - t.width))}px,${Math.round(clamp(y, innerHeight - t.height))}px)`;
  }

  hide() {
    this.anchor = null;
    this.node.classList.remove('on');
  }
}

/** Những dòng phải nhường khi thêm `text` vào chồng nhiều nhất `max` dòng: dòng trùng lời hoặc cùng `slot`, rồi tới dòng có `slot`, rồi dòng cũ nhất. */
export function crowdedOut(rows, text, slot, max) {
  const twin = (r) => (text !== undefined && r.said === text) || (slot !== undefined && r.slot === slot), out = rows.filter(twin), rest = rows.filter((r) => !twin(r));
  while (rest.length >= max) out.push(...rest.splice(Math.max(0, rest.findIndex((r) => r.slot !== undefined)), 1));
  return out;
}
