// CR-002: bản lưu tạo bằng bản trước việc này (cr-002-save.json) mở ra vẫn đủ món và món nào cũng có hình mới.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, codeIn, table, text } from './cr-002-kit.js';
// Nạp động: móc nạp trong cr-002-dom.js phải chạy trước mọi mã nguồn của game.
const { restore, SaveSlot } = await import('../src/core/save.js');
const { makeRng } = await import('../src/core/rng.js');
const { generateItem } = await import('../src/loot/items.js');
const { savedGame } = await import('./cr-002-save.js');

const FIELDS = ['id', 'slot', 'rarity', 'stats', 'plus', 'name', 'flavor', 'value', 'power', 'sockets', 'potential', 'grade'];

test('AC-11: bản lưu cũ còn đủ 20 món trong túi và 8 món đang mặc, tên và chỉ số như cũ, món nào cũng ra hình mới, lưu lại không thêm trường', async () => {
  const { artOf } = await boot(), raw = text('test/cr-002-save.json').trim(), kept = new Map([['ham-mo-malgrath', raw]]);
  const disk = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  const slot = new SaveSlot(disk), g = await table(), old = savedGame(slot.data, g.player);
  restore(old, slot.data);
  g.bag = g.player.inventory.bag;
  const was = JSON.parse(raw).player, bag = g.bag.filter(Boolean), worn = Object.values(g.worn);
  assert.deepEqual([bag.length, worn.length], [20, 8]);
  assert.deepEqual([JSON.parse(JSON.stringify(g.bag)), JSON.parse(JSON.stringify(g.worn))], [was.bag, was.equipment]);
  assert.deepEqual({ ...bag[0], id: 0 }, { ...bag[1], id: 0 }, 'có hai món trùng hệt nhau');
  g.show();
  g.bag.forEach((item, i) => { if (item) { assert.ok(artOf(item), item.name); assert.equal(codeIn(g.cell(i)), artOf(item), item.name); } });
  for (const key in g.worn) assert.equal(codeIn(g.gear(key)), artOf(g.worn[key]), g.worn[key].name);
  assert.equal(slot.write(old), null);
  assert.equal(kept.get('ham-mo-malgrath'), raw, 'xem túi xong lưu lại vẫn y nguyên');
  for (let rarity = 0; rarity < 5; rarity++) assert.deepEqual(Object.keys(generateItem(makeRng(rarity + 1), 1, 0, { rarity })), FIELDS);
});
