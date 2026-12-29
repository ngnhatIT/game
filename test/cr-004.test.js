// CR-004: thanh chiêu 6 ô, cộng điểm cho chiêu nằm ngoài thanh thì dòng báo nói rõ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NODES, SkillTree } from '../src/rpg/tree.js';
import { TreePanel } from '../src/ui/tree.js';

const HINT = ' Chiêu này chưa được gắn lên thanh 6 ô, bấm một ô để gắn vào.';
const BAR = ['ama_shot', 'ama_multi', 'ama_fend', 'ama_venom', 'ama_vault', 'ama_slow'];
// Đủ 6 chiêu trên thanh, nhánh Lao Sấm đã cộng 5 điểm nên học được Kích Điện.
const FULL = ['ama_shot', 'ama_shot', 'ama_multi', 'ama_fend', 'ama_fend', 'ama_venom', 'ama_venom', 'ama_venom', 'ama_vault', 'ama_vault', 'ama_slow'];

const grow = (tree, ids) => { for (const id of ids) assert.ok(tree.add(id).ok, id); };

// Bảng thật, chỉ thiếu DOM: đọc lại chữ mà bảng ghi vào dòng báo.
function panel(ids = FULL) {
  const tree = new SkillTree('amazon');
  tree.points = 60;
  grow(tree, ids);
  const dom = () => ({ classList: { add() {}, remove() {}, toggle() {} } });
  const ui = Object.assign(Object.create(TreePanel.prototype), {
    game: {
      controlMode: 'click', player: { tree },
      actions: { tree: { add: (id) => tree.add(id), assign: (slot, id) => ({ ok: tree.assign(slot, id) }) } },
    },
    note: dom(), nodes: Object.fromEntries(Object.keys(NODES).map((id) => [id, { b: dom() }])),
    picked: null, armed: -1, unsure: false,
  });
  const press = (id) => { ui.press(id); return ui.note.textContent; };
  const slot = (i) => { ui.pressSlot(i); return ui.note.textContent; };
  return { tree, press, slot };
}

test('AC-1: học chiêu thứ 7 khi thanh đủ 6 ô thì nhắc chưa gắn, bấm một ô ngay sau đó là vào đúng ô', () => {
  const { tree, press, slot } = panel();
  assert.deepEqual(tree.slots, BAR);
  const got = [press('ama_charged'), slot(1), [...tree.slots]];
  assert.deepEqual(got, [`Kích Điện: lên bậc 1.${HINT}`, 'Kích Điện ở ô W.', ['ama_shot', 'ama_charged', 'ama_fend', 'ama_venom', 'ama_vault', 'ama_slow']]);
});

test('AC-1: chiêu thứ 8 học ở bậc 1 cũng được nhắc', () => {
  const { press } = panel([...FULL, 'ama_charged', 'ama_dodge', 'ama_dodge']);
  assert.equal(press('ama_decoy'), `Hình Nhân: lên bậc 1.${HINT}`);
});

test('AC-4: cộng bậc 2 trở lên cho chiêu không nằm trên thanh thì nhắc', () => {
  const { press } = panel([...FULL, 'ama_charged']);
  assert.deepEqual([press('ama_charged'), press('ama_charged')], [`Kích Điện: lên bậc 2.${HINT}`, `Kích Điện: lên bậc 3.${HINT}`]);
});

test('AC-4: đổi chỗ xong, chiêu bị đẩy khỏi thanh được nhắc khi cộng bậc, chiêu vừa gắn thì không', () => {
  const { tree, press, slot } = panel([...FULL, 'ama_charged']);
  slot(1); // chọn ô W
  press('ama_charged'); // đặt Kích Điện vào ô W, đẩy Loạt Tên Quạt ra
  assert.deepEqual(tree.slots, ['ama_shot', 'ama_charged', 'ama_fend', 'ama_venom', 'ama_vault', 'ama_slow']);
  assert.deepEqual([press('ama_multi'), press('ama_charged')], [`Loạt Tên Quạt: lên bậc 2.${HINT}`, 'Kích Điện: lên bậc 2.']);
});

test('AC-4: thanh còn ô trống mà chiêu nằm ngoài thanh (bản lưu thời 4 ô) vẫn nhắc', () => {
  const { tree, press } = panel([...FULL, 'ama_charged']);
  tree.slots[5] = null;
  assert.equal(press('ama_charged'), `Kích Điện: lên bậc 2.${HINT}`);
});

test('AC-2: học chiêu thứ 7 không đổi 6 ô', () => {
  const { tree, press } = panel();
  press('ama_charged');
  assert.equal(tree.rank('ama_charged'), 1);
  assert.deepEqual(tree.slots, BAR);
});

test('AC-3: Cung thủ cộng được cả ba nhánh Cung, Lao Sấm, Bản Năng trong một ván', () => {
  const { tree, press } = panel([]);
  tree.points = 3;
  const spent = () => ['bow', 'javelin', 'instinct'].map((b) => tree.spent(b));
  assert.deepEqual(spent(), [0, 0, 0]);
  for (const id of ['ama_shot', 'ama_fend', 'ama_vault']) press(id);
  assert.deepEqual([spent(), tree.points], [[1, 1, 1], 0]);
});

test('AC-5: chiêu vừa học lấp ô trống cuối thì không nhắc', () => {
  const { tree, press } = panel(FULL.filter((id) => id !== 'ama_slow'));
  assert.equal(tree.slots[5], null);
  assert.equal(press('ama_slow'), 'Gió Đứng: lên bậc 1.');
  assert.equal(tree.slots[5], 'ama_slow');
});

test('AC-5: cộng bậc chiêu đang trên thanh, nội tại, nâng cấp, chủ chốt thì câu báo như cũ', () => {
  // Kích Điện đã học mà chưa gắn; nhánh Cung đủ 16 điểm cho chủ chốt.
  const { press } = panel([...FULL, 'ama_charged', 'ama_draw', 'ama_draw', 'ama_multi', 'ama_multi', 'ama_multi', 'ama_multi', 'ama_shot', 'ama_shot', 'ama_frost', 'ama_frost', 'ama_frost', 'ama_frost', 'ama_draw']);
  assert.deepEqual(['ama_fend', 'ama_volt', 'ama_fend_more', 'ama_charged_more', 'bow_key'].map(press), [
    'Liên Đâm: lên bậc 3.', 'Dẫn Điện: lên bậc 1.', 'Thêm Hai Nhát: đã học.', 'Tích Đầy: đã học.', 'Mắt Ưng: đã học.',
  ]);
});

test('AC-5: cộng không được thì chỉ có lý do như cũ, không kèm lời nhắc', () => {
  const { tree, press } = panel([...FULL, 'ama_charged']);
  assert.equal(press('ama_strafe'), 'Cần cộng thêm 10 điểm vào nhánh Cung');
  tree.points = 0;
  assert.equal(press('ama_charged'), 'Hết điểm kỹ năng. Bấm một ô để gán Kích Điện.');
  tree.points = 4;
  grow(tree, ['ama_charged', 'ama_charged', 'ama_charged', 'ama_charged']);
  assert.equal(press('ama_charged'), 'Đã đạt bậc tối đa. Bấm một ô để gán Kích Điện.');
});
