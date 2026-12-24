import test from 'node:test';
import assert from 'node:assert/strict';
import { RECIPES } from '../src/rpg/sets.js';
import { clock, itemColor, lackOf, questLine, rewardList, rimPoint, xpShare } from '../src/ui/dom.js';

test('dòng theo dõi: tiến độ khi đang làm, về gặp ai khi đã xong', () => {
  const q = { kind: 'kill', goal: 20, have: 7 };
  assert.equal(questLine(q, 'Thợ Rèn'), 'Đã diệt 7/20');
  assert.equal(questLine({ kind: 'hunt', goal: 1, have: 0, camp: { name: 'Đồi Treo Cổ' } }, 'Thợ Rèn'), 'Tìm ở Đồi Treo Cổ');
  assert.equal(questLine({ ...q, have: 25 }, 'Thợ Rèn'), 'Đã diệt 20/20');
  assert.equal(questLine({ ...q, done: true }, 'Thợ Rèn'), 'Về gặp Thợ Rèn');
});

test('phần thưởng bỏ qua thứ bằng 0 hoặc không có', () => {
  assert.deepEqual(rewardList({ gold: 1200, xp: 80, mats: { bone: 3, soul: 0 }, item: true }).map((r) => r.text),
    ['1.200 vàng', '80 kinh nghiệm', '3 Xương Vụn', '1 món Hiếm']);
  assert.deepEqual(rewardList(undefined), []);
});

test('chế đồ thiếu gì thì kể hết kèm số lượng, đủ thì im lặng', () => {
  const r = RECIPES.find((x) => x.id === 'grave_weapon');
  assert.equal(lackOf(r, { gold: 100, mats: { bone: 8, steel: 6, soul: 0 } }).replaceAll('\u00a0', ' '), 'Thiếu 6 Xương Vụn, 1 Hồn Thạch, 150 vàng');
  assert.equal(lackOf(r, { gold: 250, mats: { bone: 14, steel: 6, soul: 1 } }), '');
  assert.match(lackOf(r, { gold: 999 }), /^Thiếu 14\sXương\sVụn/);
});

test('đồng hồ đếm ngược không nhảy sang :60 và không âm', () => {
  assert.deepEqual([clock(75.2), clock(59.4), clock(9), clock(-3)], ['1:16', '1:00', '0:09', '0:00']);
});

test('mũi chỉ hướng: trong khung giữ nguyên, ngoài khung ép về rìa đúng hướng', () => {
  assert.deepEqual(rimPoint(10, -20, 50), { x: 10, y: -20, out: false });
  assert.deepEqual(rimPoint(200, -100, 50), { x: 50, y: -25, out: true });
  assert.deepEqual(rimPoint(0, 80, 50), { x: 0, y: 50, out: true });
});

test('thanh kinh nghiệm không ra NaN khi thiếu dữ liệu hoặc đã tối đa', () => {
  assert.equal(xpShare({ level: 3, xp: 50, xpNext: 200 }), 0.25);
  assert.equal(xpShare({ level: 30, xp: 0, xpNext: 0 }), 1);
  assert.equal(xpShare({ level: 30, xp: 5, xpNext: Infinity }), 1);
  assert.equal(xpShare({ level: 2 }), 1);
});

test('món thuộc bộ mang màu của bộ', () => {
  assert.equal(itemColor({ rarity: 2, set: 'grave' }), '#7fd66b');
  assert.equal(itemColor({ rarity: 2 }), '#ffd84a');
});
