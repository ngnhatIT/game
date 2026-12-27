import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS } from '../src/combat/skills.js';
import { GATES, NODES, SkillTree } from '../src/rpg/tree.js';
import { gateFill, gateLine, keySlot, nearest, nodeState, respecBlock, rowsOf, signOf, tipOf, tipSpot } from '../src/ui/tree.js';

const BRANCH_IDS = ['bone', 'blood', 'summon'];
const grown = (points, ...ids) => {
  const t = new SkillTree();
  t.points = points;
  for (const id of ids) assert.ok(t.add(id).ok, id);
  return t;
};

test('mọi nút của cây có đúng một chỗ trên bảng', () => {
  const seen = BRANCH_IDS.flatMap((b) => rowsOf(b).flatMap((r) => [...r.skills.flatMap((s) => [s.id, ...s.ups]), ...r.passives, ...r.keys]));
  assert.deepEqual(seen.sort(), Object.keys(NODES).filter((id) => NODES[id].cls === 'necromancer').sort());
  for (const b of BRANCH_IDS) {
    assert.equal(rowsOf(b).length, GATES.length);
    assert.ok(rowsOf(b).every((r) => r.skills.every((s) => s.ups.length === 2)));
  }
});

test('nút nào cũng có hình; hai nâng cấp của một chiêu phân biệt được', () => {
  for (const id in NODES) assert.ok(signOf(id), id);
  assert.notEqual(signOf('cleave_reap'), signOf('cleave_wide'));
  assert.match(signOf('cleave'), /^<svg/);
});

test('trạng thái nút: cộng được, đã học, còn khóa kèm lý do', () => {
  const t = new SkillTree();
  assert.deepEqual(nodeState(t, 'cleave'), { rank: 1, own: true, can: true, max: false, shut: false, why: '' });
  assert.equal(nodeState(t, 'nova').shut, true);
  assert.match(nodeState(t, 'nova').why, /2 điểm vào nhánh Hài Cốt/);
  assert.equal(nodeState(t, 'spear_echo').shut, true); // chưa học Thương Xương
  t.add('cleave_reap');
  assert.equal(nodeState(t, 'cleave_wide').shut, true); // đã chọn nâng cấp kia
  t.points = 0;
  const spear = nodeState(t, 'spear');
  assert.deepEqual([spear.can, spear.shut, spear.why], [false, false, 'Hết điểm kỹ năng']);
});

test('mốc mở tầng kế và độ đầy của đoạn nối', () => {
  const t = grown(20, 'spear');
  assert.equal(gateLine(t, 'bone'), 'Thêm 1 điểm mở tầng 2');
  assert.deepEqual([0, 1, 2].map((tier) => gateFill(t, 'bone', tier)), [1, 0.5, 0]);
  for (const id of ['spear', 'spear', 'spear', 'spear', 'cleave', 'cleave', 'cleave', 'cleave', 'nova', 'nova', 'nova', 'nova', 'nova', 'bone_edge', 'bone_edge']) assert.ok(t.add(id).ok, id);
  assert.equal(t.spent('bone'), 16);
  assert.equal(gateLine(t, 'bone'), 'Đã mở mọi tầng');
});

test('tooltip chiêu: bậc đang có và bậc kế lấy đúng số của nơi thi hành', () => {
  const cleave = SKILLS.find((s) => s.id === 'cleave'), t = new SkillTree(), tip = tipOf(t, 'cleave');
  assert.equal(tip.name, 'Quét Hái');
  assert.match(tip.sub, /bậc 1\/5/);
  assert.equal(tip.meta, '18 năng lượng, hồi chiêu 0,8 giây');
  assert.deepEqual([tip.now, tip.next], [cleave.desc(cleave.nums(1)), cleave.desc(cleave.nums(2))]);
  t.points = 9;
  for (let i = 0; i < 4; i++) t.add('cleave');
  assert.deepEqual([tipOf(t, 'cleave').next, tipOf(t, 'cleave').why], ['', 'Đã đạt bậc tối đa']);
});

test('chiêu chưa học chỉ có bậc 1; chiêu không tốn năng lượng không ghi số 0; hồi chiêu đọc từ sổ chiêu', () => {
  const drain = SKILLS.find((s) => s.id === 'drain'), t = new SkillTree();
  assert.deepEqual([tipOf(t, 'drain').now, tipOf(t, 'drain').next], ['', drain.desc(drain.nums(1))]);
  assert.equal(tipOf(t, 'mist').meta, 'hồi chiêu 16 giây');
  assert.equal(tipOf(t, 'meteor', { meteor: { cooldown: 18 } }).meta, '55 năng lượng, hồi chiêu 18 giây');
});

test('tooltip nâng cấp và nội tại dùng mô tả của cây', () => {
  const t = new SkillTree();
  assert.match(tipOf(t, 'cleave_wide').sub, /Quét Hái/);
  assert.equal(tipOf(t, 'cleave_wide').now, NODES.cleave_wide.desc);
  assert.match(tipOf(t, 'bone_edge').sub, /bậc 0\/3/);
});

test('phím gán ô: chữ chỉ dùng ở chế độ chuột, số dùng ở cả hai', () => {
  assert.deepEqual(['KeyQ', 'KeyW', 'KeyE', 'KeyR'].map((c) => keySlot(c, 'click')), [0, 1, 2, 3]);
  assert.deepEqual(['KeyW', 'Digit1', 'Digit4', 'Digit5'].map((c) => keySlot(c, 'wasd')), [-1, 0, 3, -1]);
  assert.equal(keySlot('Digit2', 'click'), 1);
  assert.deepEqual([keySlot('KeyA', 'click'), keySlot('KeyA', 'wasd'), keySlot('KeyE', 'wasd')], [5, -1, 5]);
});

test('tẩy điểm: ngoài thành, chưa cộng gì, thiếu vàng đều có lý do riêng', () => {
  const ok = { inTown: true, spent: 3, cost: 80, gold: 80 };
  assert.equal(respecBlock(ok), '');
  assert.match(respecBlock({ ...ok, inTown: false }), /trong thành/);
  assert.equal(respecBlock({ ...ok, spent: 0 }), 'Chưa cộng điểm nào');
  assert.equal(respecBlock({ ...ok, gold: 30 }), 'Thiếu 50 vàng');
});

test('phím mũi tên tới nút gần nhất đúng hướng, hết đường thì đứng yên', () => {
  const at = (x, y) => ({ x, y }), spots = [at(0, 0), at(50, 0), at(100, 0), at(5, 60)];
  assert.equal(nearest('ArrowRight', spots[0], spots), 1);
  assert.equal(nearest('ArrowDown', spots[1], spots), 3);
  assert.equal(nearest('ArrowUp', spots[0], spots), -1);
});

test('chú thích của nút không che nút, không che hàng ô chiêu', () => {
  const box = (left, top) => ({ left, top, right: left + 285, height: 200 });
  assert.deepEqual(tipSpot({ left: 400, right: 450 }, box(103, 100), 600), { x: 103, y: 100 });
  assert.deepEqual(tipSpot({ left: 400, right: 450 }, box(103, 560), 600), { x: 103, y: 392 });
  assert.equal(tipSpot({ left: 60, right: 110 }, box(8, 100), 600).x, 122);
  assert.equal(tipSpot({ left: 400, right: 450 }, box(103, 100), 150).y, 8);
});
