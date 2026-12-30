// CR-001: câu kể bị ngắt giữa chừng: gục đúng lúc vừa mở (AC-47, dùng Tale thật trên trang giả), hoặc gấp lại khi đã ở vùng khác (AC-49).
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { alive, CLUES, LEADER, leaders, makeGame, props, run, slayAll, STEP, touch } from './cr-001-world.js';

const left = (g) => CLUES.filter((name) => props(g, name).length);
const back = (g) => { if (g.zones.id !== 'wild') g.zones.enter('wild'); g.zones.enter('den', 'gate'); run(g, 0.5); };

// ---- Trang giả: chỉ đủ cho khung thoại dựng, tìm, bấm và gỡ.
class Node {
  constructor() { Object.assign(this, { children: [], parent: null, className: '', on: {}, style: {}, dataset: {}, classList: { toggle() {}, add() {}, remove() {} } }); }
  get lastChild() { return this.children.at(-1) ?? null; }
  get isConnected() { return Boolean(this.parent); }
  append(...list) { for (const n of list) { this.children.push(n); if (n instanceof Node) n.parent = this; } }
  replaceChildren(...list) { this.children.length = 0; this.append(...list); }
  remove() { this.parent?.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }
  setAttribute() {}
  addEventListener(type, fn) { (this.on[type] ??= []).push(fn); }
  fire(type, e) { for (const fn of this.on[type] ?? []) fn({ target: this, preventDefault() {}, stopPropagation() {}, ...e }); }
  querySelector(css) { return this.children.find((n) => n instanceof Node && n.className.split(' ').includes(css.slice(1))) ?? null; }
  querySelectorAll() { return []; }
  focus() {}
}
globalThis.document = { createElement: () => new Node(), activeElement: null };

/** Gắn Tale thật vào ván giả. Màn chết gọi `drop()` trước khi hiện; chỗ nối thật nằm ở main.js nên phải thử bằng UT. */
async function reader(g) {
  const css = registerHooks({ load: (url, context, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)) });
  const { Tale } = await import('../src/ui/story.js');
  css.deregister();
  const root = new Node(), tale = new Tale(g, root);
  assert.equal(typeof tale.drop, 'function', 'Tale phải có drop() để hộp thoại khác thế chỗ câu kể');
  g.ui.bannerNode = null;
  g.ui.tale = g.tale = tale;
  g.ui.showDeath = (revive) => { tale.drop(); g.revive = revive; };
  return { tale, open: () => root.querySelector('.modal'), shut: () => !root.querySelector('.modal') };
}
const runs = (g, seconds, what) => { const from = g.time; run(g, seconds); assert.ok(Math.abs(g.time - from - seconds) < STEP * 2, `${what}: game phải chạy tiếp`); };
/** Gục khi khung thoại vừa mở, nằm ba giây, rồi hồi sinh. */
function fall(g, { open, shut }, what) {
  assert.ok(open() && g.paused, `${what}: khung phải đang mở và game đang dừng`);
  g.player.die();
  assert.deepEqual([shut(), g.paused, g.player.alive], [true, false, false], `${what}: gục thì khung đóng, game chạy lại`);
  runs(g, 3, `${what}, lúc nằm`);
  g.revive();
  assert.deepEqual([g.zones.id, g.paused, g.player.alive], ['town', false, true], what);
  runs(g, 1, `${what}, hồi sinh xong`);
}

test('AC-47: gục đúng lúc câu kể của dấu vết vừa mở thì game chạy tiếp, dấu vết đã chạm, nhóm quái không trồi lên', async () => {
  for (const name of CLUES) {
    const g = await makeGame({ chapter: 'gate', zone: 'den' }), page = await reader(g), { open } = page;
    slayAll(g);
    run(g, 4);
    touch(g, name);
    const pack = () => g.monsters.active.filter((m) => m.alive).length;
    const rose = [];
    fall(g, page, name);
    rose.push(pack());
    back(g);
    rose.push(pack());
    assert.deepEqual([rose, left(g)], [[0, 0], CLUES.filter((o) => o !== name)], name);
    // Lần sau đọc trọn câu thì mọi thứ như thường.
    touch(g, left(g)[0]);
    assert.ok(open() && g.paused);
    open().fire('click');
    assert.deepEqual([page.shut(), g.paused], [true, false]);
    run(g, 0.5);
    assert.equal(alive(g).length, 4, 'đọc xong thì nhóm quái trồi lên');
  }
});

test('AC-47: gục lúc câu kể của dấu vết thứ ba thì quay lại hang gặp người dẫn đầu', async () => {
  const g = await makeGame({ chapter: 'gate', zone: 'den' }), page = await reader(g), { open } = page;
  slayAll(g);
  for (const name of CLUES.slice(0, 2)) { touch(g, name); open().fire('click'); run(g, 0.2); slayAll(g); }
  touch(g, CLUES[2]);
  fall(g, page, 'dấu vết thứ ba');
  back(g);
  assert.deepEqual([left(g), leaders(g).length, alive(g).filter((m) => m.name !== LEADER).length], [[], 1, 0]);
  assert.equal(leaders(g)[0].hp, leaders(g)[0].maxHp);
  slayAll(g);
  assert.equal(g.story.have, 1);
});

test('AC-47: gục lúc mảnh thư vừa mở thì mảnh thư đã nhặt, đủ bộ vẫn có thưởng, đúng một lần', async () => {
  const g = await makeGame({ chapter: 'kiln', zone: 'den' }), page = await reader(g), { open } = page, p = g.player;
  slayAll(g);
  g.story.pages = ['gate1'];
  run(g, 0.2);
  const purse = () => ({ gold: p.gold, bone: p.mats.bone ?? 0, soul: p.mats.soul ?? 0 }), letters = () => props(g, 'Mảnh thư').length;
  for (const [n, reward] of [[2, [0, 0, 0]], [3, [300, 14, 2]]]) {
    const had = purse(), what = `mảnh thứ ${n}`;
    touch(g, 'Mảnh thư');
    g.drops.clear(); // vàng quái rơi không được lẫn vào phần thưởng
    fall(g, page, what);
    const now = purse();
    assert.deepEqual([now.gold - had.gold, now.bone - had.bone, now.soul - had.soul], reward, what);
    assert.equal(g.story.pages.length, n, what);
    g.zones.enter('den');
    run(g, 0.2);
    assert.equal(letters(), 3 - n, `${what}: đã nhặt thì không còn trên cọc`);
  }
});

test('AC-47: gục lúc câu kể của huyệt vừa mở thì huyệt chưa lấp, quay lại bấm được lần nữa', async () => {
  const g = await makeGame({ chapter: 'sleep', zone: 'wild' }), page = await reader(g), { open } = page, dig = () => { run(g, 0.2); for (let i = 0; i < 9 && !open(); i++) { touch(g, 'Huyệt nhỏ'); run(g, 1.2); } };
  run(g, 0.2);
  touch(g, 'Huyệt nhỏ');
  run(g, 1.2);
  assert.ok(!open(), 'một xẻng chưa đầy một huyệt');
  dig();
  fall(g, page, 'huyệt');
  assert.deepEqual([g.story.buried, g.story.phase], [false, 'quest']);
  g.zones.enter('wild');
  dig();
  assert.ok(open(), 'bấm lại được');
  open().fire('keydown', { key: 'Escape' });
  assert.deepEqual([page.shut(), g.paused, g.story.buried], [true, false, true], 'đọc xong thì huyệt đã lấp');
});

test('AC-47: drop() trả game về đang chạy và không gọi phần sau câu kể; không có câu kể nào thì không đổi gì', async () => {
  const g = await makeGame({ chapter: 'gate', zone: 'den' }), { tale, open, shut } = await reader(g);
  let read = 0;
  tale.play(['Một câu.', 'Hai câu.'], () => { read++; });
  assert.ok(open() && g.paused);
  tale.drop();
  assert.deepEqual([shut(), g.paused, read], [true, false, 0]);
  g.paused = true; // người chơi đang ở bảng Tạm Dừng
  tale.drop();
  assert.deepEqual([g.paused, read], [true, 0], 'không có câu kể thì không được bỏ dừng');
  g.paused = false;
  tale.play(['Một câu.'], () => { read++; });
  open().fire('click');
  tale.drop();
  assert.deepEqual([shut(), g.paused, read], [true, false, 1], 'đọc xong thì phần sau chạy đúng một lần');
  g.zones.enter('town');
  tale.play(['Trong thành.'], () => { read++; });
  assert.equal(g.paused, false, 'trong thành thì không dừng game');
  tale.drop();
  assert.deepEqual([shut(), g.paused, read], [true, false, 1]);
});

test('AC-49: gấp câu kể khi đã ở vùng khác thì không có quái trồi lên, không lỗi, dấu vết vẫn tính là đã chạm', async () => {
  for (const to of ['town', 'wild', 'swamp']) for (const [i, name] of CLUES.entries()) {
    const g = await makeGame({ chapter: 'gate', zone: 'den' }), what = `${name}, sang ${to}`;
    slayAll(g);
    run(g, 4);
    touch(g, name);
    g.zones.enter(to, 'gate');
    const had = new Set(g.monsters.active);
    assert.doesNotThrow(() => { g.closeTale(); run(g, 1); }, what);
    assert.deepEqual([g.monsters.active.filter((m) => !had.has(m)).length, g.zones.id, g.paused], [0, to, false], what);
    back(g);
    assert.deepEqual([left(g), alive(g).length], [CLUES.filter((_, k) => k !== i), 0], what);
  }
});

test('AC-49: gấp câu kể của dấu vết thứ ba khi đã ra khỏi hang thì quay lại gặp người dẫn đầu', async () => {
  const g = await makeGame({ chapter: 'gate', zone: 'den' });
  for (const name of CLUES.slice(0, 2)) { touch(g, name); g.closeTale(); run(g, 0.2); }
  slayAll(g);
  touch(g, CLUES[2]);
  g.zones.enter('wild', 'gate');
  assert.doesNotThrow(() => { g.closeTale(); run(g, 1); });
  assert.equal(alive(g).length, 0);
  back(g);
  assert.deepEqual([left(g), leaders(g).length], [[], 1]);
});
