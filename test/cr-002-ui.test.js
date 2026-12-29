// CR-002: hình riêng của món trong túi, ô đang mặc, cửa hàng, lò rèn và Sổ Nhiệm Vụ. Bảng thật trên trang giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { assertIcon, assertMesh, boot, codeIn, KINDS, make, MATS, rowOf, table } from './cr-002-kit.js';
import { Elem } from './cr-002-dom.js';
// Nạp động: móc nạp trong cr-002-dom.js phải chạy trước mọi mã nguồn của game.
const { Drops } = await import('../src/loot/drops.js');
const { SLOTS } = await import('../src/loot/items.js');
const { RECIPES } = await import('../src/rpg/sets.js');
const { C } = await import('./world.js');

/** Thứ vẽ ra trong ô, bỏ mã ghi kèm: hai món khác mã mà vẽ cùng một ô ảnh thì vẫn bị coi là giống nhau. */
const drawn = (node) => node.innerHTML.replace(/ data-art="[^"]*"/g, '');
const assertArt = (node, code, what) => {
  assert.ok(code, `${what}: tra không ra mã hình`);
  assert.equal(codeIn(node), code, what);
  assert.equal(node.querySelectorAll('svg').length, 0, `${what}: còn biểu tượng cũ`);
};
/** Chờ lá bài đang nhấc lật xong. */
const flipped = async (g) => { for (let i = 0; i < 100 && !g.rows('.card.shown').length; i++) await wait(30); };

test('AC-2: túi có 4 mũ, 4 giáp, 4 vũ khí thì 12 ô vẽ 12 hình khác nhau, đúng mã của từng món', async () => {
  const { artOf } = await boot(), g = await table('barbarian');
  const names = { helm: ['Mũ Trùm Tang', 'Mặt Nạ Sọ', 'Vương Miện Gai', 'Mũ Sắt Mộ Địa'], armor: ['Áo Choàng Tang', 'Giáp Xương Sườn', 'Pháp Bào Mộ Địa', 'Giáp Da Người Chết'], weapon: ['Rìu Chiến', 'Rìu Hai Lưỡi', 'Búa Phá Cổng', 'Đại Phủ'] };
  const items = Object.entries(names).flatMap(([slot, list]) => list.map((name) => make(slot, 0, { cls: 'barbarian', name })));
  items.forEach((item, i) => { g.bag[i] = item; });
  g.show();
  items.forEach((item, i) => assertArt(g.cell(i), artOf(item), item.name));
  assert.equal(new Set(items.map((_, i) => drawn(g.cell(i)))).size, 12, 'có hai ô vẽ y như nhau');
});

test('AC-8: một món rơi xuống, nhặt lên, mặc vào, tháo ra vẫn cùng một hình', async () => {
  const { artOf, prop } = await boot(), g = await table('sorceress'), drops = new Drops(g), item = make('weapon', 0, { cls: 'sorceress', name: 'Trượng Pha Lê' }), code = artOf(item);
  const d = drops.spawn(C, C, 0, item);
  for (let t = 0; t < 1; t += 0.1) d.visual.update(t);
  assertMesh(d.visual.group, code, prop, 'dưới đất');
  assert.ok(drops.pickUp(d));
  assertArt(g.cell(0), code, 'trong túi');
  g.cell(0).click();
  assert.equal(g.worn.weapon, item);
  assertArt(g.gear('weapon'), code, 'đang mặc');
  assert.equal(g.cell(0).innerHTML, '', 'ô túi vừa trống không vẽ gì');
  g.gear('weapon').click();
  assertArt(g.cell(0), code, 'tháo ra');
  await assertIcon(g.gear('weapon'), 'weapon', 'ô vũ khí vừa tháo');
});

test('AC-8: hàng Thợ Rèn, 16 công thức đồ bộ, khay trang sức và lá bài đã lật đều hiện hình riêng', async () => {
  const { artOf } = await boot(), g = await table('paladin'), { shop } = g.ui;
  shop.open('smith');
  const goods = g.rows('.rack .rack-row');
  assert.ok(goods.length === g.shop.stock.smith.length && goods.length > 8);
  g.shop.stock.smith.forEach((item, i) => assertArt(goods[i], artOf(item), `Thợ Rèn «${item.name}»`));
  g.tab('Chế đồ');
  assert.equal(g.rows('.rack-row').length, 16);
  for (const r of RECIPES) assertArt(rowOf(g, r.name), artOf(r), `công thức «${r.name}»`);
  shop.open('merchant');
  const tray = g.rows('.tray button');
  assert.ok(tray.length === g.shop.stock.merchant.length && tray.length > 3);
  g.shop.stock.merchant.forEach((item, i) => assertArt(tray[i], artOf(item), `khay «${item.name}»`));
  shop.open('seer');
  const had = g.bag.filter(Boolean).length;
  g.button('Lật bài Mũ').click();
  await flipped(g);
  const [item] = g.bag.filter(Boolean).slice(had), [card, ...more] = g.rows('.card.shown');
  assert.ok(item?.slot === 'helm' && card && !more.length, 'lật được đúng một lá mũ');
  assertArt(card.querySelector('.card-front'), artOf(item), `lá đã lật «${item.name}»`);
});

test('AC-8: tám ô trên đe hiện đúng món đang mặc, ở cả hai tab; mặc món khác lúc bảng đang mở thì ô đổi theo', async () => {
  const { artOf } = await boot(), g = await table('sorceress'), peg = (slot) => g.rows('.peg').find((b) => b.querySelector('.peg-name').textContent === SLOTS[slot]);
  for (const slot in SLOTS) g.worn[slot] = make(slot, 1, { cls: 'sorceress' });
  g.worn.weapon = make('weapon', 0, { cls: 'sorceress', name: 'Trượng Pha Lê' });
  g.ui.shop.open('smith');
  for (const tab of ['Cửa hàng', 'Khắc và khảm']) {
    g.tab(tab);
    assert.equal(g.rows('.peg').length, 8);
    for (const slot in SLOTS) assertArt(peg(slot), artOf(g.worn[slot]), `${tab}, ô ${SLOTS[slot]}`);
    const next = (g.bag[0] = make('weapon', 0, { cls: 'sorceress', name: g.worn.weapon.name.startsWith('Trượng Tro') ? 'Trượng Pha Lê' : 'Trượng Tro' }));
    g.show();
    g.cell(0).click();
    assert.equal(g.worn.weapon, next);
    assertArt(peg('weapon'), artOf(next), `${tab}: đổi sang «${next.name}»`);
    assert.equal(peg('weapon').querySelectorAll('.art').length, 1, 'hình cũ phải được gỡ');
  }
  g.gear('helm').click();
  await assertIcon(peg('helm'), 'helm', 'tháo mũ lúc bảng đang mở');
});

test('AC-9: ô đang mặc và ô trên đe chỉ có hình riêng khi có món, còn trống thì biểu tượng mờ của ô', async () => {
  const { artOf } = await boot(), g = await table(), helm = (g.worn.helm = make('helm', 0));
  g.show();
  g.ui.shop.open('smith');
  const pegs = Object.fromEntries(g.rows('.peg').map((b, i) => [Object.keys(SLOTS)[i], b]));
  assertArt(g.gear('helm'), artOf(helm), 'mũ đang mặc');
  assertArt(pegs.helm, artOf(helm), 'mũ trên đe');
  for (const slot in SLOTS) {
    if (slot === 'helm') continue;
    await assertIcon(g.gear(slot), slot, `ô ${SLOTS[slot]} trống`);
    await assertIcon(pegs[slot], slot, `ô ${SLOTS[slot]} trống trên đe`);
    assert.ok(g.gear(slot).classList.contains('empty') && pegs[slot].classList.contains('empty'), `${slot}: phải mờ`);
  }
  for (const i of [0, 39]) assert.equal(g.cell(i).innerHTML, '', 'ô túi trống không vẽ gì');
});

test('AC-9: lá bài úp không lộ món, kể cả khi lá bên cạnh đã lật ra hình riêng', async () => {
  const { artOf } = await boot(), g = await table();
  g.ui.shop.open('seer');
  g.button('Lật bài Nhẫn').click();
  await flipped(g);
  const cards = g.rows('.card'), ring = g.bag.find(Boolean);
  assert.equal(cards.length, 8);
  for (const [i, slot] of Object.keys(SLOTS).entries()) {
    const back = cards[i].querySelector('.card-back');
    await assertIcon(back, slot, `mặt sau lá ${slot}`);
    if (slot === 'ring') assertArt(cards[i].querySelector('.card-front'), artOf(ring), 'lá đã lật');
    else assert.equal(cards[i].querySelector('.card-front').innerHTML, '', `lá ${slot} chưa lật`);
  }
});

test('AC-9: lỗ khảm trống giữ biểu tượng ngọc chung, lỗ có ngọc thì hiện hình viên ngọc', async () => {
  const { matArt } = await boot(), g = await table();
  g.worn.armor = { ...make('armor', 2), sockets: [null, 'ruby1'] };
  g.ui.shop.open('smith');
  g.button('Rèn Giáp').click();
  g.tab('Khắc và khảm');
  await assertIcon(rowOf(g, 'Lỗ khảm trống'), 'gem', 'lỗ khảm trống');
  assertArt(rowOf(g, 'Hồng Ngọc Nứt'), matArt('ruby1'), 'lỗ có Hồng Ngọc');
});

test('AC-7: năm loại ngọc ở tab Khắc và khảm, bốn nguyên liệu ở Sổ Nhiệm Vụ, mỗi thứ một hình', async () => {
  const { matArt } = await boot(), g = await table(), looks = [];
  for (const k of KINDS) g.player.mats[`${k}1`] = 2;
  g.ui.shop.open('smith');
  g.tab('Khắc và khảm');
  const rows = g.rows('.rack-row');
  assert.equal(rows.length, 5);
  KINDS.forEach((k, i) => { assertArt(rows[i], matArt(`${k}1`), k); looks.push(drawn(rows[i].querySelector('.ware'))); });
  g.ui.quests.toggle();
  const cells = g.ui.quests.panel.querySelectorAll('.store .mat');
  assert.deepEqual(cells.map((c) => c.textContent), ['Xương Vụn0', 'Vải Nguyền0', 'Thép Sa Ngã0', 'Hồn Thạch0'], 'tên và số vẫn còn cạnh hình');
  MATS.forEach((id, i) => { assertArt(cells[i], matArt(id), id); looks.push(drawn(cells[i].querySelector('.art').parentNode)); });
  assert.equal(new Set(looks).size, 9, 'có hai thứ vẽ y như nhau');
});

test('AC-18: ba cấp Hồng Ngọc là ba dòng cùng một hình, phân biệt bằng tên', async () => {
  const { matArt } = await boot(), g = await table();
  for (const n of [1, 2, 3]) g.player.mats[`ruby${n}`] = 1;
  g.ui.shop.open('smith');
  g.tab('Khắc và khảm');
  for (const name of ['Hồng Ngọc Nứt', 'Hồng Ngọc Sáng', 'Hồng Ngọc Hoàn Mỹ']) assertArt(rowOf(g, name), matArt('ruby1'), name);
});

test('AC-15: món tên lạ, ngọc lạ và ô không có món vẽ biểu tượng cũ, vẽ lại món quen thì có hình ngay', async () => {
  const { artOf, matArt, paintItem, paintMat } = await boot(), n = new Elem('span'), helm = make('helm', 0);
  for (const odd of [{ ...helm, name: 'Mũ Của Người Lạ' }, null]) {
    paintItem(n, helm, 'helm');
    assertArt(n, artOf(helm), 'món quen');
    paintItem(n, odd, 'helm');
    await assertIcon(n, 'helm', odd?.name ?? 'không có món');
  }
  paintMat(n, 'ruby1');
  assertArt(n, matArt('ruby1'), 'ngọc quen');
  paintMat(n, 'ngoc-la');
  assert.ok(!n.querySelector('.art') && !n.innerHTML.includes('undefined'), 'ngọc lạ không có hình và không lòi chữ undefined');
});
