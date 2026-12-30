import test from 'node:test';
import assert from 'node:assert/strict';
import { Overlay } from '../src/ui/overlay.js';
import { crowdedOut } from '../src/ui/dom.js';

const node = (offsetLeft, offsetTop, offsetWidth, offsetHeight, more) => ({ offsetLeft, offsetTop, offsetWidth, offsetHeight, ...more });
const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// Tọa độ world của món đồ chính là pixel, để đặt nhãn thẳng vào chỗ cần thử.
function build(drops = [], typing = false) {
  const drawn = [], chat = { box: node(16, 250, 330, 190), log: node(0, 0, 330, 150), isTyping: typing };
  const ui = { chat, hud: { party: node(16, 16, 180, 200), bossOn: false }, quests: { box: node(780, 260, 210, 120) }, toasts: node(500, 440, 260, 60) };
  const g = { measureText: (s) => ({ width: s.length * 8 }), fillRect() {}, strokeRect() {}, strokeText() {}, fillText: (s, x, y) => drawn.push({ s, x, y }) };
  const o = Object.assign(Object.create(Overlay.prototype), {
    game: { ui, drops: { active: drops }, nearest: null }, g, k: 1, w: 1000, h: 600, rem: 15, labels: [], labelCount: 0, widths: new Map(), walls: [{}, { aside: 1 }, { aside: -1 }, {}, {}, {}], plates: [], plateCount: 0,
  });
  return { o, ui, drawn };
}

// project() thật cần camera; ở đây chỉ chiếu thẳng x, z ra màn hình qua một camera giả.
const flat = { matrixWorldInverse: { elements: [2 / 1000, 0, 0, 0, 0, 0, 0, 0, 0, -2 / 600, 0, 0, -1, 1, 0, 1] }, projectionMatrix: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
const item = (x, z) => ({ x, z, item: { name: 'Liềm Xương Cổ', rarity: 1 } });

test('nhãn trang bị né khung chat và khung tổ đội mà vẫn nhấp được', () => {
  const drops = [item(100, 300), item(110, 330), item(200, 390), item(600, 300), { x: 250, z: 350, gold: 9 }];
  for (const typing of [false, true]) {
    const { o } = build(drops, typing);
    o.game.camera = flat;
    o.drawLabels(() => true);
    const seen = o.labels.slice(0, o.labelCount);
    assert.deepEqual(seen.map((r) => r.drop), drops.slice(0, 4), 'vàng nằm sau chat thì không hiện nhãn');
    for (const r of seen) {
      for (const wall of o.walls) assert.ok(!hits(r, wall));
      assert.equal(o.dropAt(r.x + r.w / 2, r.y + r.h / 2), r.drop);
    }
    assert.equal(seen[3].x + seen[3].w / 2, 600, 'nhãn ở chỗ trống đứng yên');
  }
});

test('nhãn đồ và tên tinh anh không chui dưới bản đồ góc và bảng việc', () => {
  const drops = [item(800, 100), item(900, 300), item(850, 500)], { o } = build(drops);
  o.game.camera = flat;
  o.dpr = 1;
  o.g.setTransform = () => {};
  o.drawLabels(() => true);
  const [a, b, c] = o.labels;
  assert.ok(a.x + a.w < 780 && b.x + b.w < 780);
  assert.equal(c.x + c.w / 2, 850, 'dưới bảng việc còn trống thì đứng yên');
  o.plate('Drazhul Xiềng Xích', 860, 320);
  o.drawPlates();
  assert.ok(o.plates[0].x + o.plates[0].w < 780);
});

test('tên tinh anh né người chơi', () => {
  const { o } = build();
  o.g.setTransform = () => {};
  o.body = { x: 480, y: 200, w: 52, h: 90 };
  o.plate('Ông Mổ Lợn', 500, 230);
  o.drawPlates();
  assert.ok(o.plates[0].y + o.plates[0].h <= 200);
});

test('ô nhập chat chỉ chiếm chỗ khi đang gõ', () => {
  for (const [typing, y] of [[false, 430], [true, 250 - 22.5 + 20]]) {
    const { o } = build([item(100, 430)], typing);
    o.game.camera = flat;
    o.drawLabels(() => true);
    assert.ok(Math.abs(o.labels[0].y + 20 - y) < 0.01);
  }
});

test('tên cổng xuống dưới biểu ngữ, hết biểu ngữ thì về chỗ cũ', () => {
  const { o, ui, drawn } = build(), gate = { x: 500, z: 200, name: 'Về Thành', kind: 'gate' };
  o.game.camera = flat;
  o.game.nearest = gate;
  ui.bannerNode = node(0, 132, 1000, 105, { isConnected: true });
  o.place(gate, '#fff');
  ui.bannerNode.isConnected = false;
  o.place(gate, '#fff');
  assert.deepEqual(drawn.map((d) => Math.round(d.y)), [253, 268, 200, 215]);
});

test('chồng lời báo: dòng trùng và dòng tự đi thay chỗ nhau, chật thì tự đi nhường trước', () => {
  const row = (said, slot) => ({ said, slot }), stop = row('Đã dừng tự đi', 'guide'), boss = row('Triều độc dâng!'), old = row('Đã bật tiếng');
  assert.deepEqual(crowdedOut([stop, boss], 'Tự đi', 'guide', 3), [stop]);
  assert.deepEqual(crowdedOut([boss, old], 'Triều độc dâng!', undefined, 3), [boss], 'trùng lời thì làm mới dù không nằm cuối');
  assert.deepEqual(crowdedOut([old, boss, stop], 'Đi xa quá', undefined, 3), [stop]);
  assert.deepEqual(crowdedOut([old, boss, row('Còn 3 con')], 'Đi xa quá', undefined, 3), [old]);
  assert.deepEqual(crowdedOut([row(undefined), row(undefined)], undefined, undefined, 2).length, 1, 'biển mừng không có lời thì chỉ tính theo số dòng');
});

test('nhãn đồ né lời thoại, chỉ khi nó đang hiện', () => {
  const label = (saying) => {
    const { o, ui } = build([item(500, 300)]);
    ui.tale = { saying };
    o.game.camera = flat;
    o.drawLabels(() => true);
    return { ...o.labels[0] };
  };
  const free = label(null), line = (on) => node(500, free.y, 300, 40, { classList: { contains: () => on } }), box = { x: 350, y: free.y, w: 300, h: 40 };
  assert.ok(!hits(label(line(true)), box));
  assert.equal(label(line(false)).y, free.y);
});

test('đang đánh chỉ giữ tên tinh anh gần nhất, bỏ con đã chết và quái thường', () => {
  const { o } = build(), at = (x, more) => ({ x, z: 0, elite: true, alive: true, ...more }), near = at(3);
  o.game.camera = flat;
  o.game.monsters = { active: [at(9), at(1, { alive: false }), at(2, { elite: false }), near, at(5)] };
  assert.equal(o.chief({ x: 0, z: 0 }), near);
});
