// CR-005: Bình Năng Lượng. Người chơi, cửa hàng, bản lưu thật; trang giả cho thanh chiêu, khay Thương Nhân và bảng kỹ năng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { hero } from './hero.js';
import { C } from './world.js';
import { restore, SaveSlot } from '../src/core/save.js';
import { makeRng } from '../src/core/rng.js';
import { MODS, Rift } from '../src/rpg/rift.js';
import { Quests } from '../src/rpg/quests.js';
import { Waypoints } from '../src/rpg/waypoints.js';
import { Shop, POTION_MAX } from '../src/town/shop.js';
import { generateWild } from '../src/world/wild.js';
import { Hud } from '../src/ui/hud.js';
import { ICONS } from '../src/ui/icons.js';
import { KEYS } from '../src/ui/settings.js';
import { TreePanel } from '../src/ui/tree.js';

// ---- Trang giả: chỉ đủ cho thanh chiêu, khay bình và dòng đầu bảng kỹ năng.
const pen = { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} };
class Node {
  constructor() {
    Object.assign(this, { children: [], parent: null, className: '', textContent: '', innerHTML: '', dataset: {}, attrs: {}, on: {}, classes: new Set(), style: { setProperty() {} } });
    this.classList = { toggle: (c, on) => (on ? this.classes.add(c) : this.classes.delete(c)), add: (c) => this.classes.add(c), remove: (c) => this.classes.delete(c) };
  }

  append(...list) { for (const n of list) { this.children.push(n); n.parent = this; } }
  replaceChildren(...list) { this.children = []; this.append(...list); }
  remove() { this.parent?.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }
  get childElementCount() { return this.children.length; }
  get lastChild() { return this.children.at(-1) ?? null; }
  get all() { return [this, ...this.children.flatMap((n) => n.all)]; }
  has(cls) { return this.classes.has(cls) || this.className.split(' ').includes(cls); }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(type, fn) { (this.on[type] ??= []).push(fn); }
  fire(type) { for (const fn of this.on[type] ?? []) fn({ target: this }); }
  querySelectorAll() { return []; }
  getContext() { return pen; }
}
globalThis.document = { createElement: () => new Node(), activeElement: null };

const PARCHED = 'Khát Hồn: không uống được bình năng lượng';
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what ?? 'giá trị'}: ${a} khác ${b}`);

/** Người chơi thật, ghi lại lời báo, tiếng và hạt. */
function setup({ energy = 20, max = 100, bottles, ...rank } = {}) {
  const h = hero(), said = [], sounds = [], sparks = [];
  h.g.ui.toast = (t) => said.push(t);
  h.g.audio = { play: (id) => sounds.push(id), setListener() {} };
  h.g.particles = { emit: (o) => sparks.push(o) };
  Object.assign(h.p, { energy, maxEnergy: max, ...rank });
  if (bottles !== undefined) h.p.energyPotions = bottles;
  const press = (...codes) => { for (const c of codes) h.g.input.pressed.add(c); h.p.readInput(); h.g.input.pressed.clear(); };
  return { ...h, said, sounds, sparks, press };
}

/** Đặt người chơi vào Khe Nứt thật (chỉ phần `inside` đọc tới). */
function inRift({ g }, mod = 'thirst', done = false, zone = 'rift') {
  g.zones = { id: zone, name: 'dungeon' };
  g.rift = Object.assign(Object.create(Rift.prototype), { game: g, run: { mod, done } });
}

/** Thanh chiêu thật trên trang giả; `ether` là ô đứng ngay sau ô bình máu. */
function bar({ g, p }) {
  g.zones ??= { name: 'dungeon' };
  const root = new Node(), shown = [];
  const tip = { show: (anchor, fill) => { const n = new Node(); fill(n); shown.push(n.all.map((x) => x.textContent).filter(Boolean)); }, hide() {} };
  const hud = new Hud(g, root, tip);
  const draw = () => hud.update(1 / 60);
  draw();
  const slots = root.all.find((n) => n.has('skillbar')).children;
  const elixir = slots.findIndex((n) => n.has('elixir')), ether = slots[elixir + 1];
  const part = (cls) => ether.children.find((n) => n.has(cls));
  const key = () => ether.children[3]; // thứ tự của addSlot: icon, sweep, cd, kbd, cost
  return { hud, draw, ether, elixir: slots[elixir], part, key, shown, p };
}
const assertSlot = (b) => assert.ok(b.ether?.has('skill'), 'ngay sau ô bình máu phải là ô bình năng lượng');

test('CR-005 AC_1: uống bình năng lượng cộng 45% tối đa của chính nhân vật, trừ một bình, chờ 6 giây, có tiếng và hạt xanh', () => {
  for (const [energy, max, after] of [[20, 100, 65], [20, 140, 83], [99, 100, 100], [99, 140, 140]]) {
    const h = setup({ energy, max, bottles: 2 });
    h.press('KeyC');
    near(h.p.energy, after, `${energy}/${max}`);
    assert.deepEqual([h.p.energyPotions, h.p.energyPotion?.cd], [1, 6]);
    assert.deepEqual(h.sounds, ['potion']);
    assert.ok(h.sparks.length > 0, 'phải có hạt');
    for (const { color } of h.sparks) assert.ok((color & 0xff) > (color >> 16), `hạt phải xanh: ${color.toString(16)}`);
    assert.deepEqual(h.said, []);
  }
});

test('CR-005 AC_2: đang chờ, hết bình hoặc năng lượng đầy thì không mất bình và báo đúng lý do', () => {
  for (const [fields, bottles, why] of [
    [{ energyPotion: { cooldown: 6, cd: 2 } }, 2, 'Bình năng lượng đang hồi'],
    [{}, 0, 'Hết bình năng lượng, hãy mua ở Thương Nhân'],
    [{ energy: 100 }, 2, 'Năng lượng đang đầy'],
  ]) {
    const h = setup({ bottles, ...fields }), before = h.p.energy;
    h.press('KeyC');
    assert.deepEqual(h.said, [why]);
    assert.deepEqual([h.p.energyPotions, h.p.energy], [bottles, before], why);
  }
});

test('CR-005 AC_2: chờ đủ 6 giây mới uống được bình kế; C và 6 cùng một khung hình chỉ uống một bình', () => {
  const h = setup({ bottles: 3 });
  h.press('KeyC', 'Digit6');
  assert.equal(h.p.energyPotions, 2, 'C và 6 cùng khung chỉ một bình');
  near(h.p.energy, 65);
  h.tick(5.9);
  h.p.energy = 20;
  h.press('KeyC');
  assert.equal(h.p.energyPotions, 2, 'chưa đủ 6 giây');
  h.tick(0.2);
  h.p.energy = 20;
  h.press('KeyC');
  assert.equal(h.p.energyPotions, 1, 'đủ 6 giây thì uống được');
});

test('CR-005 AC_2: bình máu và bình năng lượng chờ riêng, bấm G và C cùng lúc thì uống cả hai', () => {
  for (const order of [[['KeyG'], ['KeyC']], [['KeyC'], ['KeyG']], [['KeyG', 'KeyC']]]) {
    const h = setup({ bottles: 2, hp: 100 });
    for (const codes of order) h.press(...codes);
    assert.deepEqual([h.p.potions, h.p.energyPotions, h.p.potion.cd, h.p.energyPotion?.cd], [1, 1, 6, 6], order.join(' rồi '));
    near(h.p.hp, 550);
    near(h.p.energy, 65);
  }
});

test('CR-005 AC_3: phím C và phím 6 đều uống bình năng lượng, ở cả hai chế độ', () => {
  for (const mode of ['click', 'wasd']) for (const code of ['KeyC', 'Digit6']) {
    const h = setup({ bottles: 2 });
    h.g.controlMode = mode;
    h.press(code);
    assert.equal(h.p.energyPotions, 1, `${code} ${mode}`);
    near(h.p.energy, 65, code);
  }
});

test('CR-005 AC_3: bảng kỹ năng đang mở thì phím C lọt xuống game còn phím 6 bị chặn, giống G và 5', () => {
  const press = (code, controlMode) => {
    const muted = new Set();
    let stopped = false;
    TreePanel.prototype.key.call({ isOpen: true, panel: { contains: () => false }, game: { ui: {}, input: { muted }, controlMode }, assign() {} }, { code, key: code.at(-1).toLowerCase(), stopPropagation() { stopped = true; }, preventDefault() {} });
    return !stopped && !muted.has(code);
  };
  for (const mode of ['click', 'wasd']) assert.deepEqual(['KeyC', 'Digit6', 'KeyG', 'Digit5'].map((c) => press(c, mode)), [true, false, true, false], mode);
});

const open = (depth = 1) => {
  const shop = new Shop(makeRng(1));
  shop.restock(depth);
  return shop;
};
const buy = (shop, player) => {
  assert.equal(typeof shop.buyEnergyPotion, 'function', 'Shop chưa có buyEnergyPotion()');
  return shop.buyEnergyPotion(player);
};

test('CR-005 AC_4: mua bình năng lượng giá 40 + 10 × độ sâu, mỗi lần thêm một, vàng đúng bằng giá vẫn mua được, tối đa 5', () => {
  for (const [depth, price] of [[1, 50], [3, 70], [12, 160]]) {
    const shop = open(depth), p = { gold: price, potions: 1, energyPotions: 2 };
    assert.deepEqual(buy(shop, p), { ok: true });
    assert.deepEqual(p, { gold: 0, potions: 1, energyPotions: 3 }, `độ sâu ${depth}`);
  }
  const shop = open(), p = { gold: 1000, potions: 0, energyPotions: 4 };
  assert.equal(buy(shop, p).ok, true);
  assert.equal(p.energyPotions, POTION_MAX);
  const full = buy(shop, p);
  assert.equal(full.ok, false);
  assert.ok(full.reason.length > 5);
  assert.deepEqual(p, { gold: 950, potions: 0, energyPotions: 5 });
});

test('CR-005 AC_4: thiếu vàng thì vàng và số bình không đổi, có báo còn thiếu bao nhiêu', () => {
  const shop = open(), p = { gold: 49, potions: 0, energyPotions: 2 };
  const res = buy(shop, p);
  assert.equal(res.ok, false);
  assert.match(res.reason, /thiếu 1 vàng/i);
  assert.deepEqual(p, { gold: 49, potions: 0, energyPotions: 2 });
});

test('CR-005 AC_4: khay Thương Nhân có hàng «Bình năng lượng», nút Mua mua được và nói lý do khi không mua được', async () => {
  const css = registerHooks({ load: (url, context, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)) });
  globalThis.matchMedia = () => ({ matches: false });
  const { ShopPanel } = await import('../src/ui/shop.js');
  css.deregister();
  const shop = open();
  shop.stock.merchant = [];
  const player = { gold: 1000, potions: 1, energyPotions: 2 };
  const game = { shop, player, audio: { play() {} }, actions: { shop: { potion: () => shop.buyPotion(player), energyPotion: () => shop.buyEnergyPotion(player) } } };
  const panel = Object.assign(Object.create(ShopPanel.prototype), { game, isOpen: true, npc: 'merchant', purse: new Node(), mark: new Node(), note: new Node() });
  const body = new Node();
  panel.redraw = panel.merchant(body);
  panel.refresh();
  const texts = () => body.all.map((n) => n.textContent);
  assert.ok(texts().includes('Bình năng lượng'), 'thiếu hàng «Bình năng lượng»');
  const deal = body.all.find((n) => n.has('deal') && /bình năng lượng/i.test(n.attrs['aria-label'] ?? ''));
  assert.ok(deal, 'thiếu nút Mua của hàng bình năng lượng');
  assert.ok(texts().includes('Trên đai: 2 / 5') && texts().includes('50 vàng'));

  deal.fire('click');
  assert.deepEqual([player.gold, player.energyPotions, player.potions], [950, 3, 1]);
  assert.equal(panel.note.textContent, 'Thêm một bình năng lượng vào đai');
  assert.ok(texts().includes('Trên đai: 3 / 5'));

  for (const [fields, why] of [[{ gold: 1000, energyPotions: 5 }, 'Đai bình đã đầy'], [{ gold: 10, energyPotions: 2 }, 'Thiếu 40 vàng']]) {
    Object.assign(player, fields);
    panel.refresh();
    deal.fire('click');
    assert.equal(panel.note.textContent, why);
    assert.deepEqual([player.gold, player.energyPotions], [fields.gold, fields.energyPotions]);
  }
});

const disk = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

// Người chơi thật trong một ván đủ cho bản lưu.
function game(player = hero().p) {
  const rng = makeRng(4), records = {};
  const zones = { seed: 5, wildSeed: 5, depth: 1, records, record: (id) => (records[id] ??= { id, memo: {}, map: id === 'den' ? {} : generateWild(9, { region: id }) }) };
  const g = { time: 0, player, zones, shop: new Shop(rng), boss: { alive: true }, den: { rewarded: false } };
  g.shop.restock(1);
  g.waypoints = new Waypoints(g);
  g.quests = new Quests(rng, zones.record('wild').map.rooms.filter((r) => r.kind === 'normal'), 1);
  return g;
}

test('CR-005 AC_5: ván mới có 2 bình, lưu rồi mở lại giữ đúng số bình kể cả 0, số phiên bản lưu không đổi', () => {
  assert.equal(hero().p.energyPotions, 2);
  for (const n of [4, 0]) {
    const store = disk(), a = game();
    a.player.energyPotions = n;
    new SaveSlot(store).write(a);
    const { data } = new SaveSlot(store), b = game();
    restore(b, data);
    assert.equal(data.v, 1);
    assert.equal(data.player.energyPotions, n);
    assert.equal(b.player.energyPotions, n);
  }
});

test('CR-005 AC_5: bản lưu chưa có số bình năng lượng vẫn nạp được, có 2 bình, phần khác còn nguyên', () => {
  const store = disk(), a = game();
  Object.assign(a.player, { gold: 777, potions: 4, level: 7, energyPotions: 5 });
  new SaveSlot(store).write(a);
  const { data } = new SaveSlot(store), b = game();
  delete data.player.energyPotions;
  restore(b, data);
  assert.equal(b.player.energyPotions, 2);
  assert.deepEqual([b.player.gold, b.player.potions, b.player.level, data.v], [777, 4, 7, 1]);
});

test('CR-005 AC_6: thanh chiêu có ô bình năng lượng ngay sau ô bình máu, biểu tượng, nhãn C, số bình, vòng chờ, mờ khi hết', () => {
  const h = setup({ bottles: 2 }), b = bar(h);
  assertSlot(b);
  assert.match(ICONS.ether ?? '', /^<svg/);
  assert.notEqual(ICONS.ether, ICONS.potion);
  assert.equal(b.part('icon').innerHTML, ICONS.ether);
  for (const mode of ['wasd', 'click']) {
    b.hud.modeChanged(mode);
    assert.equal(b.key().textContent, 'C', mode);
  }
  assert.equal(b.part('cost').textContent, '2');
  assert.deepEqual([b.ether.has('poor'), b.ether.has('busy')], [false, false]);

  h.press('KeyC');
  b.draw();
  assert.deepEqual([b.part('cost').textContent, b.part('cd').textContent, b.ether.has('busy')], ['1', '6', true]);
  assert.deepEqual([b.elixir.has('busy'), b.elixir.has('poor')], [false, false], 'ô bình máu không đổi theo');

  h.p.energyPotions = 0;
  b.draw();
  assert.deepEqual([b.part('cost').textContent, b.ether.has('poor')], ['0', true]);
});

test('CR-005 AC-6: rê chuột lên ô bình năng lượng hiện tên và mô tả', () => {
  const b = bar(setup({ bottles: 2 }));
  assertSlot(b);
  b.ether.fire('mouseenter');
  const lines = b.shown.at(-1);
  assert.ok(lines.includes('Bình Năng Lượng'), lines.join(' | '));
  assert.ok(lines.includes('Hồi 45% năng lượng tối đa. Mua thêm ở Thương Nhân trong thành.'), lines.join(' | '));
});

test('CR-005 AC_7: trong Khe Nứt Khát Hồn đang chạy không uống được, luôn báo một câu dù hết bình, đầy hay đang chờ', () => {
  for (const [fields, bottles] of [[{}, 2], [{}, 0], [{ energy: 100 }, 2], [{ energyPotion: { cooldown: 6, cd: 2 } }, 2]]) for (const code of ['KeyC', 'Digit6']) {
    const h = setup({ bottles, ...fields }), before = h.p.energy;
    inRift(h);
    h.press(code);
    assert.deepEqual(h.said, [PARCHED]);
    assert.deepEqual([h.p.energyPotions, h.p.energy], [bottles, before]);
    assert.deepEqual([h.sounds.includes('potion'), h.sparks.length], [false, 0]);
  }
});

test('CR-005 AC_7: trong luật Khát Hồn ô bình năng lượng trên thanh chiêu mờ, ô bình máu thì không', () => {
  const h = setup({ bottles: 2 });
  inRift(h);
  const b = bar(h);
  assertSlot(b);
  assert.deepEqual([b.ether.has('poor'), b.elixir.has('poor')], [true, false]);
  assert.equal(h.p.parched, true);
});

test('CR-005 AC_8: Lục Xác nhánh Rượu Mạnh vẫn chỉ ra bình máu, số bình năng lượng không đổi', () => {
  for (const potions of [1, 5]) {
    const { g, p, tick } = hero([], [[0, 3]], { bar_find: 1, bar_find_potion: 1 }, ['bar_find'], 'barbarian');
    g.rng = { ...g.rng, chance: () => true };
    p.potions = potions;
    for (let i = 0; i < 3; i++) g.corpses.add(C, C + 4);
    p.tryCast(0, true);
    tick(3);
    assert.equal(p.potions, potions === 1 ? 4 : 5, 'ba xác, tỉ lệ chắc trúng');
    assert.equal(p.energyPotions, 2);
  }
});

test('CR-005 AC_9: bình máu giữ nguyên phím G và 5, hồi 45% máu, chờ 6 giây, mua ở Thương Nhân như cũ', () => {
  for (const code of ['KeyG', 'Digit5']) {
    const h = setup({ hp: 100 });
    h.press(code);
    assert.deepEqual([h.p.potions, h.p.potion.cd], [1, 6], code);
    near(h.p.hp, 550, code);
    assert.deepEqual([h.p.energyPotions, h.p.energy], [2, 20], 'không đụng tới bình năng lượng và năng lượng');
  }
  const shop = open(), p = { gold: 1000, potions: 2, energyPotions: 3 };
  assert.deepEqual(shop.buyPotion(p), { ok: true });
  assert.deepEqual(p, { gold: 950, potions: 3, energyPotions: 3 });
});

test('CR-005 AC_10: ô trên thanh chiêu rộng cao 3,5rem, ô ngoài thanh chiêu giữ 4rem', () => {
  const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');
  const rule = (selector) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, s]) => s.replace(/\/\*[\s\S]*?\*\//g, '').trim() === selector).map(([, , body]) => body).join(';');
  const size = (body) => ['width', 'height'].map((k) => body.match(new RegExp(`(?<![-\\w])${k}:\\s*([\\d.]+rem)`))?.[1]);
  assert.deepEqual(size(rule('.skillbar .skill')), ['3.5rem', '3.5rem']);
  assert.deepEqual(size(rule('.skill')), ['4rem', '4rem']);
});

test('CR-005 AC_11: bảng phím tắt trong game và README ghi C hoặc 6 là uống bình năng lượng', () => {
  assert.deepEqual(KEYS.filter(([, what]) => what === 'uống bình năng lượng'), [['C, 6', 'uống bình năng lượng']]);
  assert.ok(KEYS.some(([key, what]) => key === 'G' && what === 'uống bình máu'));
  assert.match(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /^\|\s*`C` hoặc `6`\s*\|\s*Uống bình năng lượng/m);
});

test('CR-005 AC_12: khe mang thẻ khác, khe Khát Hồn đã khép hoặc đã rời khe thì uống được và ô không mờ', () => {
  for (const [mod, done, zone] of [['embers', false, 'rift'], ['thirst', true, 'rift'], ['thirst', false, 'town']]) {
    const h = setup({ bottles: 2 }), what = `${mod} ${done} ${zone}`;
    inRift(h, mod, done, zone);
    const b = bar(h);
    assertSlot(b);
    assert.equal(b.ether.has('poor'), false, what);
    h.press('KeyC');
    assert.deepEqual([h.p.energyPotions, h.said], [1, []], what);
    near(h.p.energy, 65, what);
  }
});

test('CR-005 AC_13: thẻ Khát Hồn ghi rõ không uống được bình năng lượng', () => {
  assert.equal(MODS.thirst.bad, 'Năng lượng không tự hồi, không uống được bình năng lượng');
});

test('CR-005 AC_14: dòng đầu bảng kỹ năng ghi năng lượng cạnh máu và đổi ngay khi uống', () => {
  const h = setup({ bottles: 2, hp: 300 }), who = new Node();
  const line = () => { TreePanel.prototype.vitals.call({ game: h.g, who }); return who.textContent; };
  assert.match(line(), /máu 300 \/ 1000, năng lượng 20 \/ 100$/);
  h.press('KeyC');
  assert.match(line(), /máu 300 \/ 1000, năng lượng 65 \/ 100$/);
});
