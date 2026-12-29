import test from 'node:test';
import assert from 'node:assert/strict';
import { Settings, labelFloor } from '../src/ui/settings.js';
import { HINTS, Hints, deathReport } from '../src/ui/hints.js';
import { TYPES } from '../src/entities/types.js';
import { Overlay } from '../src/ui/overlay.js';
import { bossOf, phasesOf } from '../src/ui/hud.js';

const box = (raw = null) => ({ raw, getItem() { return this.raw; }, setItem(_, v) { this.raw = v; } });

test('cài đặt nhớ được; hỏng, thiếu trường, sai kiểu hay bị chặn thì về mặc định', () => {
  const store = box(), a = new Settings(store);
  a.set('music', 0.3);
  a.set('quality', 'low');
  a.set('mode', 'wasd');
  const b = new Settings(store);
  assert.deepEqual([b.music, b.quality, b.sfx, b.mode], [0.3, 'low', 1, 'wasd']);
  const odd = new Settings(box(JSON.stringify({ master: 'to', sfx: 7, shake: null, quality: 'siêu', labels: 'rare', seen: [1] })));
  assert.deepEqual([odd.master, odd.sfx, odd.shake, odd.quality, odd.labels, odd.seen], [1, 1, 1, 'high', 'rare', []]);
  for (const s of [box('{hỏng'), box('null'), null, { getItem() { throw new Error('chặn'); }, setItem() { throw new Error('chặn'); } }]) {
    const c = new Settings(s);
    c.set('sfx', 0.5);
    assert.deepEqual([c.master, c.sfx], [1, 0.5]);
  }
});

test('nhãn đồ Thường chỉ tự ẩn từ cấp 8', () => {
  assert.deepEqual([labelFloor('auto', 7), labelFloor('auto', 8), labelFloor('all', 30), labelFloor('rare', 1)], [0, 1, 0, 2]);
});

const hero = (more) => ({ x: 0, z: 0, alive: true, energy: 100, act: null, dash: { time: 0 }, skills: [{ cost: 10, cd: 0 }], tree: { points: 0 }, potions: 0, potion: { cd: 0 }, inventory: { bag: [], equipment: { ring: null } }, ...more });
const world = (player) => ({ player, time: 0, controlMode: 'click', enemyList: [] });

test('mỗi lời nhắc hiện một lần đời và tắt khi đã làm', () => {
  const settings = new Settings(box()), h = new Hints(settings), g = world(hero()), p = g.player;
  h.update(0.1, g);
  assert.equal(h.now.id, 'move');
  p.x = 3;
  h.update(0.1, g);
  assert.equal(h.now, null);
  h.update(0.1, g);
  assert.equal(h.now, null, 'không có quái, điểm hay đồ thì im');
  p.tree.points = 1;
  h.update(0.1, g);
  assert.equal(h.now.id, 'point');
  p.tree.points = 3; // lên cấp khi lời nhắc đang hiện
  h.update(0.1, g);
  p.tree.points = 2;
  h.update(0.1, g);
  assert.equal(h.now, null);
  p.inventory.bag.push({ id: 5, slot: 'ring', rarity: 0 });
  h.update(0.1, g);
  assert.equal(h.now.id, 'gear');
  h.update(60, g);
  assert.equal(h.now, null, 'không làm theo thì tự tắt');
  const again = new Hints(settings);
  again.update(0.1, g);
  assert.equal(again.now, null);
});

test('cộng điểm xong mà còn trong thành thì chỉ đường ra, ra rồi thì thôi', () => {
  const h = new Hints(new Settings(box())), g = { ...world(hero({ level: 1 })), zones: { inTown: true } };
  h.learn(['move']);
  h.update(0.1, g);
  assert.equal(h.now.id, 'leave');
  g.zones.inTown = false;
  h.update(0.1, g);
  assert.equal(h.now, null);
});

test('đã tự làm thì khỏi nhắc; bản lưu cấp cao không bị nhắc', () => {
  const settings = new Settings(box()), h = new Hints(settings), g = world(hero({ act: { state: 'attack' } }));
  g.enemyList = [{ alive: true, x: 1, z: 0 }];
  h.learn(['move']);
  h.update(0.1, g);
  h.update(0.1, g);
  assert.ok(settings.seen.includes('attack'));
  assert.equal(h.now.id, 'skill');
  const old = new Settings(box()), veteran = new Hints(old);
  veteran.welcome({ level: 2 });
  assert.equal(old.seen.length, 0);
  veteran.welcome({ level: 10 });
  assert.equal(old.seen.length, HINTS.length);
});

test('màn chết nêu kẻ giết và chọn gợi ý làm được ngay', () => {
  const p = hero(), foe = { name: 'Xác Sống', type: 'ghoul' };
  assert.match(deathReport({ player: p }, foe).cause, /^Xác Sống đã hạ bạn/);
  assert.match(deathReport({ player: p }, foe).tip, /Xác Sống yếu/);
  assert.match(deathReport({ player: hero({ potions: 2 }) }, foe).tip, /2 bình máu/);
  assert.match(deathReport({ player: p }, { name: 'Lạ', type: 'loai-moi', elite: true }).cause, /tinh anh/);
  assert.match(deathReport({ player: p }, null).tip, /hết bình máu/);
  for (const type in TYPES) assert.doesNotMatch(deathReport({ player: p }, { name: 'x', type }).tip, /hết bình máu/, `${type} chưa có gợi ý`);
});

test('số dồn dập gộp theo mục tiêu, chí mạng đứng riêng, tắt được', () => {
  const o = Object.assign(Object.create(Overlay.prototype), { game: { time: 0, settings: { numbers: true }, ui: {} }, numbers: Array.from({ length: 90 }, () => ({ life: 0 })), cursor: 0 });
  const seen = () => o.numbers.filter((n) => n.life > 0).map((n) => n.text), a = {}, b = {};
  for (let i = 0; i < 4; i++) { o.number(0, 2, 0, 10, 'normal', a); o.game.time += 0.1; }
  o.number(0, 2, 0, 7, 'normal', b);
  o.number(0, 2, 0, 50, 'crit', a);
  assert.deepEqual(seen(), ['40', '7', '50']);
  o.game.time += 0.5;
  o.number(0, 2, 0, 3, 'normal', a);
  o.number(0, 2, 0, 5, 'gold');
  o.number(0, 2, 0, 5, 'gold');
  assert.deepEqual(seen(), ['40', '7', '50', '3', '+10']);
  o.game.settings.numbers = false;
  o.number(0, 2, 0, 9, 'normal', b);
  o.number(0, 2, 0, 9, 'xp');
  assert.deepEqual(seen().slice(5), ['+9 KN']);
});

test('thanh boss theo activeBoss, chưa có thì lùi về game.boss rồi boss sự kiện', () => {
  const boss = { engaged: true, alive: true }, foe = { hp: 5 }, wild = { phases: [0.7, 0.35] };
  assert.equal(bossOf({ boss }), boss);
  assert.equal(bossOf({ boss: { engaged: false }, events: { current: { foe } } }), foe);
  assert.equal(bossOf({ boss, activeBoss: null }), null);
  assert.equal(bossOf({ boss, activeBoss: wild }), wild);
  assert.deepEqual([phasesOf({ boss }, boss), phasesOf({ boss }, wild), phasesOf({ boss }, foe)], [[0.5], [0.7, 0.35], []]);
});
