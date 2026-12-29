// Đồ nghề chung của test CR-002: danh sách món có thật, tệp hình, mạng giả, khung túi đồ và cửa hàng thật trên trang giả.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Box3, Scene } from 'three';
import { Elem, net } from './cr-002-dom.js';
// Nạp động: móc nạp trong cr-002-dom.js phải chạy trước mọi mã nguồn của game.
const { CLASSES, hero } = await import('../src/classes/index.js');
const { makeRng } = await import('../src/core/rng.js');
const { generateItem, Inventory: Bag, itemPower, SLOTS } = await import('../src/loot/items.js');
const { UNIQUES } = await import('../src/loot/uniques.js');
const { gearActions } = await import('../src/rpg/gearActions.js');
const { noMaterials } = await import('../src/rpg/materials.js');
const { craft, RECIPES } = await import('../src/rpg/sets.js');
const { Shop } = await import('../src/town/shop.js');
const { C, openMap } = await import('./world.js');

export const PACKS = { gear: 60, trinkets: 54, arms: 75, relics: 28 };
export const KINDS = ['ruby', 'sapphire', 'emerald', 'topaz', 'onyx'], MATS = ['bone', 'cloth', 'steel', 'soul'];
export const TIERS = ['Gỉ Sét', 'của Bóng Đêm', 'của Kẻ Bất Tử'];
const at = (path) => new URL(`../${path}`, import.meta.url);

// ---- Tệp và hàm sẽ có ở bước code: chưa có thì đỏ ở assert, không sập lúc nạp.
export const has = (path) => existsSync(at(path));
export const bytes = (path) => { assert.ok(has(path), `chưa có tệp ${path}`); return readFileSync(at(path)); };
export const text = (path) => bytes(path).toString('utf8');
export async function load(path, ...names) {
  assert.ok(has(path), `chưa có ${path}`);
  const module = await import(at(path));
  for (const name of names) assert.notEqual(module[name], undefined, `${path} chưa có ${name}`);
  return module;
}
export const art = () => load('src/loot/art.js', 'artOf', 'matArt', 'ART');

// ---- Món có thật: tên lấy từ chính bộ sinh đồ, không chép tay.
/** Một món thật của ô và bậc đó; `name` thì tìm đúng món tên ấy. */
export function make(slot, rarity, { cls = 'necromancer', name, seed = 1 } = {}) {
  const was = hero.id;
  hero.id = cls;
  try {
    for (let s = seed; s < seed + 400; s++) {
      const item = generateItem(makeRng(s), 1.5, 0, { slot, rarity });
      if (!name || item.name === name || item.name.startsWith(`${name} `)) return item;
    }
  } finally { hero.id = was; }
  return assert.fail(`bộ sinh đồ không ra «${name}»`);
}

let all;
/** 208 món mà game sinh ra được: {name, slot, rarity, cls, from}. */
export function catalog() {
  if (all) return all;
  const found = new Map(), was = hero.id;
  const put = (o) => { if (!found.has(o.name)) found.set(o.name, o); };
  for (const cls in CLASSES) {
    hero.id = cls;
    for (const slot in SLOTS) for (let rarity = 0; rarity < 5; rarity++) for (let seed = 1; seed < 90; seed++) {
      put({ name: generateItem(makeRng(seed), 1, 0, { slot, rarity }).name, slot, rarity, cls: slot === 'weapon' ? cls : null, from: ['base', 'base', 'base', 'legend', 'myth'][rarity] });
    }
  }
  hero.id = was;
  for (const { name, slot, set } of RECIPES) put({ name, slot, set, rarity: 2, from: 'set' });
  for (const { name, slot } of Object.values(UNIQUES).flat()) put({ name, slot, rarity: 3, from: 'boss' });
  all = [...found.values()];
  assert.deepEqual(Object.entries(Object.groupBy(all, (o) => o.from)).map(([k, list]) => [k, list.length]), [['base', 144], ['legend', 24], ['myth', 12], ['set', 16], ['boss', 12]]);
  return all;
}

// ---- Bóng 32×32 do script dựng ghi ra.
export const masks = () => Object.assign({}, ...Object.keys(PACKS).map((pack) => JSON.parse(text(`tools/blender/masks/${pack}.json`))));
const NIBBLE = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
/** Số điểm khác nhau chia số điểm của phần hợp. */
export function apart(a, b) {
  let diff = 0, union = 0;
  for (let i = 0; i < 256; i++) {
    const x = parseInt(a[i], 16), y = parseInt(b[i], 16);
    diff += NIBBLE[x ^ y];
    union += NIBBLE[x | y];
  }
  return diff / union;
}

/** {tên lưới: số tam giác} trong một gói. */
export function meshes(pack) {
  const file = bytes(`public/models/props/${pack}.glb`), gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
  return Object.fromEntries(gltf.nodes.filter((n) => n.mesh !== undefined).map((n) => [n.name, gltf.meshes[n.mesh].primitives.reduce((sum, p) => sum + gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0)]));
}

// ---- Nạp ảnh và lưới thật qua mạng giả.
export const warned = [];
/** `images`, `models`: các gói có tệp hỏng. Gói đạo cụ của các vùng bỏ qua cho nhanh. */
export function wire({ images = [], models = [] } = {}) {
  net.read = (path) => {
    const [, kind, pack] = /^(items|models\/props)\/(\w+)\.(?:webp|glb)$/.exec(path) ?? [];
    return PACKS[pack] && !(kind === 'items' ? images : models).includes(pack) && has(`public/${path}`) ? readFileSync(at(`public/${path}`)) : null;
  };
  console.warn = (...args) => warned.push(args.map((a) => a?.message ?? a).join(' '));
}
let meshed, booted; // mỗi file test là một tiến trình và chỉ có một cảnh mạng, nên nạp một lần
/** Nạp lưới thật: {prop, artOf, matArt, ART}. */
export const loadMeshes = (broken) => (meshed ??= (async () => {
  const table = await art();
  wire(broken);
  const { loadProps, prop } = await import('../src/world/propModels.js');
  await loadProps();
  return { ...table, prop };
})());
/** Nạp cả lưới lẫn ảnh, như màn «Đang nhóm lửa». */
export const boot = (broken) => (booted ??= (async () => {
  const ui = await load('src/ui/itemArt.js', 'loadItemArt', 'paintItem', 'paintMat'), meshes = await loadMeshes(broken);
  await ui.loadItemArt();
  return { ...ui, ...meshes };
})());

// ---- Hình 3D: lưới đang hiện của đồ rơi và món bay cạnh vai.
export const solids = (group) => {
  const out = [], walk = (o) => { if (!o.visible) return; if (o.isMesh && !o.material.isShaderMaterial) out.push(o); o.children.forEach(walk); };
  walk(group);
  return out;
};
/** Dấu của một lưới: theo UV nếu có, vì UV không đổi khi lưới bị dời hay phóng; hình dựng bằng code thì theo số đỉnh và khung bao. */
export function print(geometry) {
  const { uv, position } = geometry.attributes;
  if (uv) return createHash('sha1').update(JSON.stringify(Array.from({ length: uv.count }, (_, i) => [uv.getX(i).toFixed(4), uv.getY(i).toFixed(4)]))).digest('hex').slice(0, 12);
  const { min, max } = new Box3().setFromBufferAttribute(position);
  return `${position.count}|${[...min.toArray(), ...max.toArray()].map((v) => (Math.round(v * 100) / 100 || 0).toFixed(2))}`;
}
export function assertMesh(group, code, prop, what) {
  assert.ok(prop(`item_${code}`), `${what}: gói lưới chưa có item_${code}`);
  const [mesh, ...more] = solids(group);
  assert.ok(mesh && !more.length, `${what}: phải hiện đúng một lưới, đang có ${more.length + Number(Boolean(mesh))}`);
  assert.equal(print(mesh.geometry), print(prop(`item_${code}`).geometry), `${what}: không phải hình của ${code}`);
  assert.ok(mesh.material.map, `${what}: lưới mới phải có vân đã nướng`);
}
// Hình dựng bằng code, ghi từ bản trước CR-002: '+' là Huyền Thoại trở lên.
export const OLD = JSON.parse(readFileSync(at('test/cr-002-old-shapes.json')));
export function assertOld(group, key, what) {
  const list = solids(group);
  assert.deepEqual(list.map((m) => print(m.geometry)), [OLD[key]], `${what}: phải là hình cũ «${key}»`);
  assert.ok(!list[0].material.map && list[0].material.vertexColors, `${what}: hình cũ tô bằng màu đỉnh`);
}

// ---- Hình 2D trong một ô.
export const codeIn = (node) => node.querySelector('.art')?.dataset.art ?? null;
const plain = new Map();
/** Biểu tượng cũ của ô, viết lại đúng cách trang giả in ra. */
export async function icon(slot) {
  const { ICONS } = await import('../src/ui/icons.js');
  if (!plain.has(slot)) { const box = new Elem('div'); box.innerHTML = ICONS[slot]; plain.set(slot, box.innerHTML); }
  return plain.get(slot);
}
export async function assertIcon(node, slot, what) {
  assert.ok(!node.querySelector('.art'), `${what}: không được có hình riêng`);
  assert.ok(node.innerHTML.includes(await icon(slot)), `${what}: phải là biểu tượng chung «${slot}»`);
}

// ---- Ván giả: luật, túi đồ, cửa hàng và Sổ Nhiệm Vụ thật; hình, tiếng, vùng thì giả.
export const quiet = () => new Proxy({}, { get: () => () => {} });
export async function table(cls = 'necromancer', seed = 4) {
  hero.id = cls;
  const rng = makeRng(seed), root = new Elem('div'), said = [];
  document.body.append(root);
  const g = {
    time: 0, scene: new Scene(), dungeon: openMap(), rng, audio: quiet(), camera: { shake() {} }, lighting: quiet(), combat: { after: (_, fn) => fn() },
    zones: { depth: 1, inTown: true }, quests: { active: [], MAX_ACTIVE: 3, state: () => null, offers: () => [] }, said,
  };
  g.player = { x: C, z: C, alive: true, gold: 1e6, potions: 0, level: 10, stats: {}, book: {}, aspects: [], mats: noMaterials(), inventory: new Bag(), refreshStats() {} };
  g.shop = new Shop(rng);
  g.shop.restock(1);
  const traded = (r) => { if (r.ok) g.ui.inventory.refresh(); return r; }; // như main.js
  const { inventory } = g.player;
  g.actions = {
    equip(i) { if (inventory.equip(i)) g.ui.inventory.refresh(); },
    unequip(slot) { if (inventory.unequip(slot)) g.ui.inventory.refresh(); else g.ui.toast('Túi đồ đã đầy'); },
    ...gearActions(g, traded),
    craft: (id) => traded(craft(rng, g.player, id, itemPower(1))),
    shop: {
      buy: (npc, i) => traded(g.shop.buy(g.player, npc, i)), upgrade: (slot) => traded(g.shop.upgrade(g.player, slot)),
      gamble: (slot) => traded(g.shop.gamble(g.player, slot, 1)), potion: () => traded(g.shop.buyPotion(g.player)),
    },
  };
  const [{ Inventory }, { ShopPanel }, { QuestBook }, { Tooltip }] = await Promise.all(['inventory', 'shop', 'quests', 'dom'].map((f) => import(`../src/ui/${f}.js`)));
  g.ui = { tree: { close() {} }, wardrobe: {}, isTyping: false, chat: { event() {} }, toast: (t) => said.push(t), gained: (t) => said.push(t), damageNumber() {} };
  g.ui.quests = new QuestBook(g, root);
  g.ui.shop = new ShopPanel(g, root);
  g.ui.inventory = new Inventory(g, root, new Tooltip(root));
  g.ui.inventory.portrait.wear = () => {}; // nhân vật trong khung cần model GLB
  g.ui.inventory.toggle();
  const slots = g.ui.inventory.buttons;
  return Object.assign(g, {
    root, bag: inventory.bag, worn: inventory.equipment,
    cell: (i) => slots.find((s) => s.ref.index === i).b, gear: (slot) => slots.find((s) => s.ref.slot === slot).b,
    show: () => g.ui.inventory.refresh(),
    /** Nút của tab đang mở, theo chữ đầu của nhãn. */
    button: (label) => { const b = g.ui.shop.panel.querySelectorAll('button').find((x) => (x.getAttribute('aria-label') ?? x.textContent).startsWith(label)); assert.ok(b, `không thấy nút «${label}»`); return b; },
    tab: (name) => g.ui.shop.panel.querySelectorAll('.tab').find((b) => b.textContent.startsWith(name)).click(),
    rows: (sel) => g.ui.shop.panel.querySelectorAll(sel),
  });
}
/** Hàng trong bảng có tiêu đề bắt đầu bằng `title`. */
export const rowOf = (g, title) => { const r = g.rows('.rack-row').find((x) => x.querySelector('h4')?.textContent.startsWith(title)); assert.ok(r, `không thấy hàng «${title}»`); return r; };
