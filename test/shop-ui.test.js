import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/core/rng.js';
import { generateItem, SLOTS } from '../src/loot/items.js';
import { Shop } from '../src/town/shop.js';
import { compareStats, fullName, previewUpgrade, shortBy } from '../src/ui/dom.js';

const row = (rows, key) => rows.find((r) => r.key === key);

test('so sánh với món đang mặc: tăng, giảm, mất hẳn', () => {
  const rows = compareStats({ stats: { damage: 14, crit: 0.05 } }, { stats: { damage: 11, crit: 0.08, armor: 6 } });
  assert.deepEqual(rows.map((r) => r.key), ['damage', 'armor', 'crit']);
  assert.equal(row(rows, 'damage').delta, '▲ +3');
  assert.equal(row(rows, 'crit').delta, '▼ -3%');
  assert.deepEqual([row(rows, 'armor').delta, row(rows, 'armor').lost], ['▼ -6', true]);
});

test('chênh lệch bị làm tròn về 0 thì không hiện mũi tên', () => {
  const [damage] = compareStats({ stats: { damage: 10.3 } }, { stats: { damage: 10.1 } });
  assert.equal(damage.delta, '');
});

test('chưa mặc gì thì mọi chỉ số là phần tăng thêm', () => {
  assert.equal(compareStats({ stats: { armor: 20 } }, null)[0].delta, '▲ +20');
  assert.equal(compareStats({ stats: { crit: 0.004 } }, null)[0].delta, '▲ +0,4%', 'số lẻ dùng dấu phẩy và không bị coi là 0');
});

test('thiếu vàng nói đúng số còn thiếu, đủ thì im lặng', () => {
  assert.equal(shortBy(1500, 265), 'Thiếu 1.235 vàng');
  assert.equal(shortBy(100, 99.7), 'Thiếu 1 vàng');
  assert.equal(shortBy(100, 100), '');
});

test('tên món kèm cấp rèn', () => {
  assert.equal(fullName({ name: 'Đại Hái', plus: 3 }), 'Đại Hái +3');
  assert.equal(fullName({ name: 'Đại Hái', plus: 0 }), 'Đại Hái');
  assert.equal(fullName({ name: 'Đại Hái' }), 'Đại Hái');
});

test('xem trước nâng cấp khớp kết quả rèn thật và không động vào món gốc', () => {
  const shop = new Shop(makeRng(7));
  for (const slot of Object.keys(SLOTS)) {
    const item = generateItem(makeRng(3), 1.5, 0, { slot, rarity: 2 });
    const player = { gold: 1e9, inventory: { equipment: { [slot]: item } } };
    for (let i = 0; i < 10; i++) {
      const before = structuredClone(item), next = previewUpgrade(shop, item);
      assert.deepEqual(item, before);
      assert.ok(shop.upgrade(player, slot).ok);
      assert.deepEqual([next.plus, next.stats], [item.plus, item.stats]);
    }
    assert.equal(previewUpgrade(shop, item), null, 'cấp tối đa thì không còn gì để xem');
  }
});
