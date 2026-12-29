// CR-002: những thứ việc này không được đổi. Xanh từ trước khi có code; đỏ là làm hỏng hành vi cũ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { boot, has, make, rowOf, table, text } from './cr-002-kit.js';
import { press } from './cr-002-dom.js';
// Nạp động: móc nạp trong cr-002-dom.js phải chạy trước mọi mã nguồn của game.
const { CLASSES, hero } = await import('../src/classes/index.js');
const { makeRng } = await import('../src/core/rng.js');
const { generateItem, SLOTS } = await import('../src/loot/items.js');
const { rollUnique } = await import('../src/loot/uniques.js');
const { makeSetItem, RECIPES } = await import('../src/rpg/sets.js');
const { Shop } = await import('../src/town/shop.js');

/** Khi đã có hình mới thì thử trên hình mới. */
const ready = async () => { if (has('src/ui/itemArt.js')) await boot(); };

// ---- AC-13: ghi từ bản trước CR-002, `id` bỏ ra vì nó đếm chung cho cả tiến trình.
const GOLDEN = {
  necromancer: ['Lời Nguyền Của Malgrath 1345', 'Quyền Trượng Sọ của Bóng Đêm 205', 'edca70ad09d8'],
  barbarian: ['Răng Hàm Của Núi 1345', 'Búa Phá Cổng của Bóng Đêm 205', 'e3435acf0c16'],
  sorceress: ['Kẻ Đếm Mùa Đông 1345', 'Quyền Trượng Bão của Bóng Đêm 205', '512514ed8340'],
  paladin: ['Lời Thề Của Aldric 1345', 'Kiếm Hành Lễ của Bóng Đêm 205', 'c53b8ee36ff8'],
  amazon: ['Tiếng Khóc Của Rừng 1345', 'Trường Cung của Bóng Đêm 205', '609c4451d49e'],
};
function chain(cls) {
  hero.id = cls;
  const rng = makeRng(2027), shop = new Shop(rng), items = [];
  for (let i = 0; i < 60; i++) items.push(generateItem(rng, 1 + i / 10, i % 4));
  for (const slot in SLOTS) for (let rarity = 0; rarity < 5; rarity++) items.push(generateItem(rng, 2, 0, { slot, rarity }));
  for (const type of ['boss', 'matron', 'colossus', 'abbess']) for (let i = 0; i < 8; i++) items.push(rollUnique(rng, type, 2));
  for (const r of RECIPES) items.push(makeSetItem(rng, r, 2));
  shop.restock(3);
  items.push(...shop.stock.smith, ...shop.stock.merchant);
  for (const slot in SLOTS) items.push(shop.gamble({ gold: 1e6, inventory: { bag: [null], add: () => true } }, slot).item);
  return items.filter(Boolean).map((item) => {
    const rest = { ...item };
    delete rest.id;
    return { ...rest, sockets: item.sockets ?? null, power: item.power ?? null, price: shop.price(item) };
  });
}
const digest = (list) => createHash('sha1').update(JSON.stringify(list.map((o) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))))).digest('hex').slice(0, 12);

for (const cls of Object.keys(CLASSES)) {
  test(`AC-13: ${cls}: chuỗi món cùng hạt giống giữ nguyên tên, ô, bậc, chỉ số, giá, quyền năng, lỗ khảm và không thêm trường`, () => {
    const was = hero.id;
    try {
      const list = chain(cls), first = list.filter((o) => o.slot === 'weapon').slice(0, 2).map((o) => `${o.name} ${o.price}`);
      assert.ok(list.length > 150);
      assert.deepEqual([...first, digest(list)], GOLDEN[cls]);
    } finally { hero.id = was; }
  });
}

// ---- AC-4: năm bậc trên ô, chép từ inventory.css trước CR-002.
const COLORS = {
  '.slot': { border: '1px solid #000', background: 'radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--r) 30%, #14110e), #0c0a08 85%)', 'box-shadow': '0 0 0 1px color-mix(in srgb, var(--r) 65%, #2a2520), inset 0 0 .6rem #000' },
  '#ui .slot': { color: 'var(--r)' },
  '.slot.legend': { 'box-shadow': '0 0 0 2px var(--r), inset 0 0 .7rem color-mix(in srgb, var(--r) 45%, #000)' },
  '.slot.mythic': { background: 'radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--r) 60%, #14110e), #1a0a22 90%)', 'box-shadow': '0 0 0 2px var(--r), 0 0 .7rem color-mix(in srgb, var(--r) 70%, transparent), inset 0 0 .7rem #000' },
  '.slot.empty': { background: '#0b0908', 'box-shadow': '0 0 0 1px #332c24, inset 0 0 .6rem #000' },
};

test('AC-4: năm bậc giữ nguyên màu nền và màu viền của ô: trắng, xanh, vàng, cam, tím', async () => {
  await ready();
  const g = await table();
  for (let rarity = 0; rarity < 5; rarity++) g.bag[rarity] = make('helm', rarity);
  g.worn.helm = make('helm', 3);
  g.show();
  const look = (b) => [b.style.getPropertyValue('--r'), b.classList.contains('empty'), b.classList.contains('legend'), b.classList.contains('mythic')];
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => look(g.cell(i))), [
    ['#d8d8d8', false, false, false], ['#5b8cff', false, false, false], ['#ffd84a', false, false, false], ['#ff8000', false, true, false], ['#d14dff', false, true, true],
  ]);
  assert.deepEqual(look(g.gear('helm')), ['#ff8000', false, true, false]);
  assert.deepEqual(look(g.cell(5)), ['', true, false, false]);
  // Nền và viền trong CSS vẫn pha từ --r như trước.
  const css = text('src/ui/inventory.css').replace(/\/\*.*?\*\//gs, ''), rule = (sel) => {
    const out = {};
    for (const [, who, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (who.split(',').some((s) => s.trim() === sel)) for (const [, k, v] of body.matchAll(/([\w-]+)\s*:\s*([^;]+)/g)) if (/^(background|border|box-shadow|color)/.test(k)) out[k] = v.trim().replace(/\s+/g, ' ');
    return out;
  };
  assert.deepEqual(Object.fromEntries(['.slot', '#ui .slot', '.slot.legend', '.slot.mythic', '.slot.empty'].map((s) => [s, rule(s)])), COLORS);
});

test('AC-17: mặc, tháo, túi đầy thì báo và không mất món', async () => {
  await ready();
  const g = await table(), a = make('weapon', 0), b = make('weapon', 1);
  g.bag[0] = a;
  g.bag[1] = b;
  g.show();
  g.cell(0).click();
  assert.deepEqual([g.worn.weapon, g.bag[0]], [a, null]);
  g.cell(1).click();
  assert.deepEqual([g.worn.weapon, g.bag[1]], [b, a], 'mặc món khác thì món cũ vào đúng ô đó');
  g.gear('weapon').click();
  assert.deepEqual([g.worn.weapon, g.bag[0]], [null, b]);
  assert.match(g.gear('weapon').getAttribute('aria-label'), /trống/);
  g.cell(20).click(); // ô trống: không có gì xảy ra
  assert.equal(g.bag.filter(Boolean).length, 2);
  g.cell(0).click();
  g.bag.forEach((x, i) => { g.bag[i] = x ?? make('ring', 0, { seed: i + 1 }); });
  g.show();
  g.gear('weapon').click();
  assert.equal(g.worn.weapon, b);
  assert.match(g.said.at(-1), /Túi đồ đã đầy/);
});

test('AC-17: khóa, mở khóa bằng phím L thì ổ khóa hiện rồi mất, hình món còn nguyên; bán bằng chuột phải, món khóa không bán được', async () => {
  await ready();
  const g = await table(), item = make('helm', 0);
  g.bag[0] = item;
  g.show();
  const cell = g.cell(0), picture = cell.innerHTML;
  assert.ok(picture.length > 20, 'ô phải có hình');
  cell.fire('mouseenter');
  press('KeyL');
  assert.ok(item.locked && cell.querySelector('.lock'));
  assert.ok(cell.innerHTML.startsWith(picture), 'ổ khóa đè lên hình, không thay hình');
  assert.match(cell.getAttribute('aria-label'), /đã khóa/);
  cell.fire('contextmenu');
  assert.deepEqual([g.bag[0], g.player.gold], [item, 1e6]);
  press('KeyL');
  assert.deepEqual([item.locked, cell.querySelector('.lock'), cell.innerHTML], [false, null, picture]);
  cell.fire('contextmenu');
  assert.deepEqual([g.bag[0], g.player.gold, cell.innerHTML], [null, 1e6 + item.value, '']);
});

test('AC-17: dấu cấp rèn, lỗ khảm, hơn, kém nằm đúng ô và đè lên hình', async () => {
  await ready();
  const g = await table(), of = (damage, extra) => ({ ...make('weapon', 2), stats: { damage }, sockets: undefined, power: undefined, ...extra });
  g.worn.weapon = of(10);
  [of(10, { plus: 3 }), of(10, { sockets: ['ruby1', null] }), of(50), of(1)].forEach((item, i) => { g.bag[i] = item; });
  g.show();
  const marks = (i) => { const c = g.cell(i); return [c.dataset.plus ?? '', c.querySelectorAll('.holes i').map((n) => n.style.getPropertyValue('--g')).join(), c.classList.contains('better'), c.classList.contains('worse')]; };
  assert.deepEqual([0, 1, 2, 3].map(marks), [['+3', '', false, false], ['', '#ff4a4a,', true, false], ['', '', true, false], ['', '', false, true]]);
  assert.ok(g.cell(1).firstElementChild !== g.cell(1).querySelector('.holes'), 'hình nằm dưới, lỗ khảm vẽ sau');
  g.bag[2].plus = 1;
  g.show();
  assert.equal(g.cell(2).dataset.plus, '+1', 'rèn ngay trên món đang hiện thì dấu đổi theo');
});

test('AC-17: mua, rèn, phân giải, chế đồ, khảm, tháo và ghép ngọc qua nút trên bảng', async () => {
  await ready();
  const g = await table(), { player: p } = g, junk = make('boots', 1);
  for (const id in p.mats) p.mats[id] = 50;
  g.worn.armor = { ...make('armor', 2), sockets: [null] };
  g.bag[0] = junk;
  g.ui.shop.open('smith');
  const [good] = g.shop.stock.smith, price = g.shop.price(good);
  g.rows('.rack .rack-row')[0].querySelector('.deal').click();
  assert.ok(g.bag.includes(good) && !g.shop.stock.smith.includes(good));
  assert.equal(p.gold, 1e6 - price);

  g.button('Rèn Giáp').click();
  g.button('Rèn lên +1').click();
  assert.equal(g.worn.armor.plus, 1);
  assert.equal(g.gear('armor').dataset.plus, '+1');

  g.cell(0).fire('mouseenter');
  press('KeyX');
  assert.deepEqual([g.bag[0], p.mats.cloth], [null, 52]);

  g.tab('Chế đồ');
  rowOf(g, 'Nhẫn Canh Mộ').querySelector('.deal').click();
  assert.equal(g.bag.find((x) => x?.set)?.name, 'Nhẫn Canh Mộ');
  assert.deepEqual([p.mats.bone, p.mats.steel, p.mats.soul], [40, 46, 49]);

  g.tab('Khắc và khảm');
  g.button('Khảm Hồng Ngọc Nứt').click();
  assert.deepEqual([g.worn.armor.sockets, p.mats.ruby1], [['ruby1'], 49]);
  g.button('Tháo Hồng Ngọc Nứt').click();
  assert.deepEqual([g.worn.armor.sockets, p.mats.ruby1], [[null], 50]);
  g.button('Ghép 3 Hồng Ngọc Nứt').click();
  assert.deepEqual([p.mats.ruby1, p.mats.ruby2], [47, 51]);
});
