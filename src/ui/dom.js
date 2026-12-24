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
