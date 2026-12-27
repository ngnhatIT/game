import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES } from '../src/classes/index.js';
import { SaveSlot } from '../src/core/save.js';
import { outfitOf, readCards, statsOf } from '../src/ui/select.js';

const KEY = 'ham-mo-malgrath';
const disk = (data) => ({ data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } });
const old = JSON.stringify({ v: 1, depth: 2, player: { level: 10, equipment: { weapon: null, armor: { rarity: 0, slot: 'armor' }, ring: { rarity: 1, slot: 'ring' } } } });
const card = (cards, id) => cards.find((c) => c.id === id);

test('bản lưu trước khi có lớp hiện là Tử Linh Sư đúng cấp, các lớp khác chưa chơi', () => {
  const store = disk({ [KEY]: old }), cards = readCards(store);
  assert.deepEqual(cards.map((c) => c.id), Object.keys(CLASSES));
  assert.deepEqual(card(cards, 'necromancer').saved, { level: 10, depth: 2 });
  assert.ok(cards.every((c) => !c.broken && (c.id === 'necromancer' || !c.saved)));
  assert.equal(store.data[KEY], old);
});

test('bản hỏng chỉ báo ở lớp đó và được cất đi; xóa một lớp không động tới lớp khác', () => {
  const store = disk({ [KEY]: old, [`${KEY}:paladin`]: '{hỏng', [`${KEY}:barbarian`]: old }), cards = readCards(store);
  assert.deepEqual(cards.filter((c) => c.broken).map((c) => c.id), ['paladin']);
  assert.equal(store.data[`${KEY}:paladin-hong`], '{hỏng');
  new SaveSlot(store, 'barbarian').clear();
  assert.deepEqual(Object.keys(store.data).sort(), [KEY, `${KEY}:paladin-hong`]);
  assert.ok(card(readCards(store, 'sorceress'), 'sorceress').broken, 'nạp hỏng ở lần trước cũng báo đúng lớp');
});

test('bản lưu lạ vẫn hiện được, trình duyệt cấm lưu thì coi như chưa chơi', () => {
  assert.deepEqual(card(readCards(disk({ [KEY]: '{"v":1}' })), 'necromancer').saved, { level: '?', depth: 1 });
  assert.ok(readCards(null).every((c) => !c.saved && !c.broken));
});

test('mặc đúng hình trong bản lưu, kể cả hình chọn ở tủ', () => {
  assert.deepEqual(outfitOf(JSON.parse(old)), { armor: 'tang', weapon: 'tang', dye: null, ring: 1 });
  const data = { player: { equipment: { armor: { rarity: 3, slot: 'armor' } } }, wardrobe: { owned: ['frost'], weapon: 'frost' } };
  assert.deepEqual(outfitOf(data), { armor: 'king', weapon: 'frost', dye: null, ring: null });
  assert.equal(outfitOf(null).armor, 'tang');
});

test('chỉ số gốc của mọi lớp là số thật và vạch không quá đầy', () => {
  for (const cls of Object.values(CLASSES)) for (const s of statsOf(cls)) assert.ok(s.share > 0 && s.share <= 1 && /\d/.test(s.text), `${cls.id} ${s.label}`);
});
