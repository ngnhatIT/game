import { STAT_LABELS, formatStat } from '../loot/items.js';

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

export const num = (v) => Math.max(0, Math.round(v)).toLocaleString('vi-VN');
export const shortBy = (cost, gold) => (cost > gold ? `Thiếu ${num(Math.ceil(cost - gold))} vàng` : '');
export const fullName = (item) => (item.plus ? `${item.name} +${item.plus}` : item.name);

// Một dòng cho mỗi chỉ số có ở món này hoặc ở món đang mặc.
export function compareStats(item, worn) {
  const rows = [];
  for (const key in STAT_LABELS) {
    const mine = item.stats[key] ?? 0, theirs = worn?.stats[key] ?? 0;
    if (!mine && !theirs) continue;
    const diff = mine - theirs, size = formatStat(key, Math.abs(diff));
    // So theo số đã làm tròn, để không hiện mũi tên kèm số 0.
    const delta = parseFloat(size) ? `${diff > 0 ? '▲ +' : '▼ -'}${size}` : '';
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
