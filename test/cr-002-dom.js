// Trang giả cho test CR-002: đủ để túi đồ, cửa hàng và Sổ Nhiệm Vụ thật dựng, vẽ lại và nhận bấm trong Node.
// Đọc được cả hình gắn bằng innerHTML lẫn bằng createElement, nên test không ép cách dựng thẻ.
import { registerHooks } from 'node:module';

/** Địa chỉ gốc giả: khác '/' để đường dẫn quên ghép BASE_URL bị lộ. */
export const BASE = 'http://game.test/con/';

// Vite cho mã nguồn `import.meta.env` và nuốt file CSS; Node không có nên ghép vào lúc nạp.
registerHooks({
  load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    const loaded = next(url, context);
    return /^file:.*\/src\/.*\.js$/.test(url) ? { ...loaded, source: `import.meta.env = { BASE_URL: '${BASE}', DEV: false, PROD: true };${loaded.source}` } : loaded;
  },
});

const kebab = (k) => (k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
const camel = (k) => k.replace(/-(\w)/g, (_, c) => c.toUpperCase());

function makeStyle() {
  const map = new Map();
  const api = {
    setProperty(k, v) { if (v === '' || v == null) map.delete(k); else map.set(k, String(v)); },
    removeProperty(k) { map.delete(k); },
    getPropertyValue: (k) => map.get(k) ?? '',
    get cssText() { return [...map].map(([k, v]) => `${k}: ${v}`).join('; '); },
    set cssText(text) {
      map.clear();
      for (const [, k, v] of text.matchAll(/([\w-]+)\s*:\s*((?:url\([^)]*\)|[^;])+)/g)) map.set(k, v.trim());
    },
  };
  return new Proxy(api, {
    get: (o, k) => (k in o || typeof k === 'symbol' ? o[k] : map.get(kebab(k)) ?? ''),
    set: (o, k, v) => { if (k === 'cssText') o.cssText = v; else o.setProperty(kebab(k), v); return true; },
  });
}

class Text {
  constructor(data) { this.data = String(data); this.parentNode = null; }
  get textContent() { return this.data; }
  remove() { this.parentNode?.removeChild(this); }
}

export class Elem {
  constructor(tag) {
    Object.assign(this, { localName: tag, tagName: tag.toUpperCase(), attrs: new Map(), childNodes: [], parentNode: null, on: {}, style: makeStyle() });
    this.classList = {
      list: () => this.className.split(/\s+/).filter(Boolean),
      contains: (c) => this.classList.list().includes(c),
      add: (...cs) => { this.className = [...new Set([...this.classList.list(), ...cs])].join(' '); },
      remove: (...cs) => { this.className = this.classList.list().filter((c) => !cs.includes(c)).join(' '); },
      toggle: (c, on = !this.classList.contains(c)) => { this.classList[on ? 'add' : 'remove'](c); return on; },
    };
    this.dataset = new Proxy({}, {
      get: (_, k) => this.attrs.get(`data-${kebab(k)}`),
      set: (_, k, v) => { this.attrs.set(`data-${kebab(k)}`, String(v)); return true; },
      deleteProperty: (_, k) => { this.attrs.delete(`data-${kebab(k)}`); return true; },
      has: (_, k) => this.attrs.has(`data-${kebab(k)}`),
      ownKeys: () => [...this.attrs.keys()].filter((k) => k.startsWith('data-')).map((k) => camel(k.slice(5))),
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    });
  }

  get className() { return this.attrs.get('class') ?? ''; }
  set className(v) { this.attrs.set('class', String(v)); }
  get hidden() { return this.attrs.has('hidden'); }
  set hidden(v) { if (v) this.attrs.set('hidden', ''); else this.attrs.delete('hidden'); }
  setAttribute(k, v) { if (k === 'style') this.style.cssText = String(v); else this.attrs.set(k, String(v)); }
  getAttribute(k) { return k === 'style' ? this.style.cssText : this.attrs.get(k) ?? null; }
  hasAttribute(k) { return this.attrs.has(k); }
  removeAttribute(k) { this.attrs.delete(k); }

  get children() { return this.childNodes.filter((n) => n instanceof Elem); }
  get childElementCount() { return this.children.length; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes.at(-1) ?? null; }
  get firstElementChild() { return this.children[0] ?? null; }
  get lastElementChild() { return this.children.at(-1) ?? null; }
  get parentElement() { return this.parentNode; }
  get isConnected() { return this === document.body || Boolean(this.parentNode?.isConnected); }

  insertBefore(node, before) {
    const n = node instanceof Elem || node instanceof Text ? node : new Text(node);
    n.remove();
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, n);
    n.parentNode = this;
    return n;
  }
  appendChild(n) { return this.insertBefore(n, null); }
  append(...list) { for (const n of list) this.insertBefore(n, null); }
  prepend(...list) { const at = this.firstChild; for (const n of list) this.insertBefore(n, at); }
  removeChild(n) { this.childNodes.splice(this.childNodes.indexOf(n), 1); n.parentNode = null; return n; }
  remove() { this.parentNode?.removeChild(this); }
  replaceChildren(...list) { for (const n of [...this.childNodes]) this.removeChild(n); this.append(...list); }
  replaceWith(...list) { const p = this.parentNode; for (const n of list) p.insertBefore(n, this); this.remove(); }
  cloneNode(deep) { const box = new Elem('div'); box.innerHTML = this.outerHTML; const [copy] = box.childNodes; if (!deep) copy.replaceChildren(); copy.remove(); return copy; }

  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(v) { this.replaceChildren(...(v == null || v === '' ? [] : [String(v)])); }
  get innerHTML() { return this.childNodes.map((n) => (n instanceof Elem ? n.outerHTML : n.data)).join(''); }
  set innerHTML(html) { this.replaceChildren(); parse(this, String(html)); }
  insertAdjacentHTML(where, html) {
    const box = new Elem('div'), first = this.firstChild;
    box.innerHTML = html;
    for (const n of [...box.childNodes]) this.insertBefore(n, where === 'afterbegin' ? first : null);
  }
  get outerHTML() {
    const css = this.style.cssText, attrs = [...this.attrs].map(([k, v]) => ` ${k}="${v}"`).join('');
    return `<${this.localName}${attrs}${css && ` style="${css}"`}>${this.innerHTML}</${this.localName}>`;
  }

  matches(css) { return css.split(',').some((one) => matches(this, one.trim().split(/\s+/))); }
  closest(css) { for (let n = this; n; n = n.parentNode) if (n.matches(css)) return n; return null; }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  querySelectorAll(css) { return this.children.flatMap((n) => [...(n.matches(css) ? [n] : []), ...n.querySelectorAll(css)]); }
  querySelector(css) { return this.querySelectorAll(css)[0] ?? null; }

  addEventListener(type, fn) { (this.on[type] ??= []).push(fn); }
  removeEventListener(type, fn) { this.on[type] = this.on[type]?.filter((f) => f !== fn); }
  fire(type, more) {
    let going = true;
    const e = { type, target: this, preventDefault() {}, stopPropagation() { going = false; }, ...more };
    for (let n = this; n && going; n = n.parentNode) for (const fn of n.on[type] ?? []) fn(e);
  }
  click() { this.fire('click'); }
  focus() { document.activeElement = this; }
  blur() { if (document.activeElement === this) document.activeElement = document.body; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }
  scrollIntoView() {}
  animate() {}
  // Vẽ bằng canvas cũng để lại dấu, để so hai ô có cùng hình không.
  getContext() {
    this.ctx ??= new Proxy({}, { get: (_, k) => (...args) => { this.attrs.set('data-drawn', `${this.attrs.get('data-drawn') ?? ''}${String(k)}(${args.map((a) => a?.src ?? a)})`); } });
    return this.ctx;
  }
}

function matches(node, parts) {
  const last = parts.at(-1), bits = [...last.matchAll(/^([\w-]+|\*)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g)];
  if (bits.map((b) => b[0]).join('') !== last) throw new Error(`trang giả chưa hiểu bộ chọn «${last}»`);
  const fits = bits.every(([, tag, cls, id, attr, value]) => (tag ? tag === '*' || tag === node.localName : cls ? node.classList.contains(cls)
    : id ? node.attrs.get('id') === id : value === undefined ? node.attrs.has(attr) : node.attrs.get(attr) === value));
  if (!fits || parts.length === 1) return fits;
  for (let up = node.parentNode; up; up = up.parentNode) if (matches(up, parts.slice(0, -1))) return true;
  return false;
}

function parse(root, html) {
  let at = root;
  for (const [, shut, tag, attrs, self, text] of html.matchAll(/<(\/?)([\w:-]+)((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+)/g)) {
    if (text !== undefined) { at.append(text); continue; }
    if (shut) { at = at.parentNode; continue; }
    const n = make(tag);
    for (const [, k, a, b, c] of attrs.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) n.setAttribute(k, a ?? b ?? c ?? '');
    at.append(n);
    if (!self && !['img', 'br', 'input'].includes(tag)) at = n;
  }
}

// ---- Mạng giả: đọc tệp thật trong public/, gói nào nằm trong `net.broken` hoặc chưa có tệp thì hỏng.
export const net = { asked: [], broken: new Set(), read: null };
const arrive = async (url) => {
  net.asked.push(url);
  await null;
  return url.startsWith(BASE) ? net.read(url.slice(BASE.length)) : null;
};

class Picture extends Elem {
  constructor() { super('img'); this.complete = false; }
  get src() { return this.url ?? ''; }
  set src(url) {
    this.url = url;
    this.ready = arrive(url).then((bytes) => {
      this.complete = true;
      this.naturalWidth = this.naturalHeight = this.width = this.height = bytes ? 1024 : 0;
      const type = bytes ? 'load' : 'error';
      this[`on${type}`]?.({ type, target: this });
      this.fire(type);
      if (!bytes) throw new Error(`không giải mã được ${url}`);
    });
    this.ready.catch(() => {});
  }
  setAttribute(k, v) { if (k === 'src') this.src = v; else super.setAttribute(k, v); }
  decode() { return this.ready ?? Promise.reject(new Error('chưa có src')); }
}
const make = (tag) => (tag === 'img' ? new Picture() : new Elem(tag));

const calls = {};
Object.assign(globalThis, {
  self: globalThis, window: globalThis, Image: Picture, ProgressEvent: class extends Event {}, innerWidth: 1280, innerHeight: 720,
  matchMedia: () => ({ matches: true, addEventListener() {} }), // máy bật giảm chuyển động: bài lật sau 250 mili giây
  addEventListener: (type, fn) => (calls[type] ??= []).push(fn),
  createImageBitmap: async () => ({ width: 4, height: 4, close() {} }),
  fetch: async (what) => {
    const url = what.url ?? String(what);
    if (url.startsWith('blob:')) return new Response(new Uint8Array(4)); // vân nằm trong GLB, Node không giải mã
    const bytes = await arrive(url);
    if (!bytes) throw new TypeError('Failed to fetch');
    return new Response(bytes);
  },
  document: { createElement: make, createElementNS: (_, tag) => make(tag), createTextNode: (t) => new Text(t), addEventListener() {}, body: new Elem('body'), documentElement: new Elem('html'), activeElement: null },
});
/** Bấm một phím khi không ô nhập nào giữ focus. */
export const press = (code) => { for (const fn of calls.keydown ?? []) fn({ code, key: code.replace('Key', '').toLowerCase(), target: document.body, preventDefault() {}, stopPropagation() {} }); };
