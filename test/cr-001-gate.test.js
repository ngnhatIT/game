// CR-001, chương II: ba dấu vết và người dẫn đầu trong Hang Quỷ Đói.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spotsOf } from '../src/rpg/pages.js';
import { nextStop } from '../src/rpg/guide.js';
import { xpOf } from '../src/rpg/level.js';
import { generateDungeon, toCell, toWorld } from '../src/world/dungeon.js';
import { findPath } from '../src/world/pathfinding.js';
import { REGIONS } from '../src/world/regions.js';
import { generateWild } from '../src/world/wild.js';
import { alive, chapterAt, cleared, CLUES, gap, is, LEADER, leaders, makeGame, perish, props, readClue, run, slay, slayAll, touch } from './cr-001-world.js';

const den = (more) => makeGame({ chapter: 'gate', zone: 'den', ...more });
const left = (g) => CLUES.filter((name) => props(g, name).length);
const leave = { chết: perish, 'rời hang': (g) => { g.zones.enter('wild', 'gate'); run(g, 0.2); } };
const back = (g) => { if (g.zones.id !== 'wild') g.zones.enter('wild'); g.zones.enter('den', 'gate'); run(g, 0.2); };

test('AC-6: chương II đang làm thì hang có ba dấu vết ở ba phòng khác nhau, đi tới được, chạm rồi thì tắt', async () => {
  for (const seed of [7, 26, 88, 1234, 90210]) {
    const g = await den({ seed }), { dungeon: d, player: p } = g, rooms = new Set();
    for (const name of CLUES) {
      const [at, ...more] = props(g, name), what = `hạt ${seed}, ${name}`;
      assert.ok(at && !more.length, `${what}: phải có đúng một`);
      const room = d.rooms.find((r) => toCell(at.x) >= r.x && toCell(at.x) < r.x + r.w && toCell(at.z) >= r.z && toCell(at.z) < r.z + r.h);
      assert.ok(room, `${what}: phải nằm trong phòng`);
      rooms.add(room);
      const end = findPath(d, p.x, p.z, at.x, at.z).at(-1);
      assert.ok(end && gap(end, at) < 2, `${what}: không tới được`);
    }
    assert.equal(rooms.size, 3, `hạt ${seed}: ba phòng khác nhau`);
    readClue(g, CLUES[1]);
    assert.deepEqual(left(g), [CLUES[0], CLUES[2]]);
  }
  const early = await den({ met: false });
  assert.deepEqual(left(early), [], 'chưa nghe Selvane kể thì chưa có dấu vết');
});

test('AC-7: chạm thì hiện một câu kể riêng, gấp lại thì một nhóm quái trồi lên quanh đó và nhắm người chơi', async () => {
  const g = await den(), told = new Set();
  slayAll(g);
  for (const name of CLUES) {
    const [at] = props(g, name), n = g.tales.length;
    assert.ok(at, `hang không có «${name}»`);
    const spot = { x: at.x, z: at.z };
    touch(g, name);
    assert.equal(g.tales.length, n + 1);
    assert.equal(g.tales.at(-1).length, 1, 'đúng một câu');
    told.add(g.tales.at(-1)[0]);
    assert.equal(alive(g).length, 0, 'chưa gấp lại thì chưa có quái');
    g.closeTale();
    run(g, 0.1);
    const pack = alive(g).filter((m) => m.name !== LEADER);
    assert.ok(pack.length > 0, name);
    for (const m of pack) { assert.ok(gap(m, spot) <= 12, `${name}: trồi lên cách ${gap(m, spot)}`); is(m.target, g.player, name); }
    slayAll(g);
  }
  assert.equal(told.size, 3);
});

test('AC-8: đủ ba dấu vết thì Kẻ Gõ Cuối Cùng xuất hiện, đúng một con, chạm theo thứ tự nào cũng vậy', async () => {
  for (const order of [[0, 1, 2], [2, 0, 1], [1, 2, 0]]) {
    const g = await den();
    for (const i of order.slice(0, 2)) readClue(g, CLUES[i]);
    run(g, 3);
    assert.equal(leaders(g).length, 0, 'mới hai dấu vết');
    readClue(g, CLUES[order[2]]);
    run(g, 3);
    assert.equal(leaders(g).length, 1);
  }
});

test('AC-27: nhóm quái 4 con dưới cấp 5, 6 con từ cấp 5; người dẫn đầu là hiệp sĩ tinh anh, gục thì nói một câu', async () => {
  for (const [level, size] of [[1, 4], [4, 4], [5, 6], [12, 6]]) {
    const g = await den({ level });
    slayAll(g);
    for (const name of CLUES) { assert.equal(readClue(g, name).filter((m) => m.name !== LEADER).length, size, `cấp ${level}, ${name}`); }
    const [boss] = leaders(g);
    assert.deepEqual([boss.type, boss.elite], ['knight', true]);
    const n = g.says.filter((s) => s.text).length;
    slay(g, boss);
    run(g, 0.2);
    const said = g.says.filter((s) => s.text).slice(n);
    assert.deepEqual(said.map((s) => s.name), [LEADER]);
  }
});

test('AC-29: chưa đủ dấu vết hoặc chưa hạ người dẫn đầu thì hang chưa sạch dù không còn con nào', async () => {
  const g = await den(), { points } = g.player.tree;
  slayAll(g);
  assert.deepEqual([alive(g).length, cleared(g), g.den.rewarded, g.story.have], [0, false, false, 0]);
  readClue(g, CLUES[0]);
  slayAll(g);
  readClue(g, CLUES[1]);
  slayAll(g);
  assert.deepEqual([cleared(g), g.story.have], [false, 0], 'mới hai dấu vết');
  readClue(g, CLUES[2]);
  slayAll(g, (m) => m.name !== LEADER);
  assert.deepEqual([cleared(g), g.story.have], [false, 0], 'người dẫn đầu còn đứng');
  slayAll(g);
  assert.deepEqual([cleared(g), g.den.rewarded, g.story.have, g.player.tree.points], [true, true, 1, points + 1]);
  run(g, 1);
  assert.equal(g.story.phase, 'close');
});

test('AC-29: người dẫn đầu chết trước thì phải dọn nốt hang mới xong; điểm kỹ năng chỉ thưởng một lần mỗi ván', async () => {
  const g = await den(), { points } = g.player.tree;
  for (const name of CLUES) readClue(g, name);
  slay(g, leaders(g)[0]);
  run(g, 0.5);
  assert.ok(alive(g).length > 1);
  slayAll(g, (m) => m !== alive(g).at(-1));
  assert.deepEqual([alive(g).length, cleared(g), g.story.have], [1, false, 0]);
  slayAll(g);
  assert.deepEqual([cleared(g), g.story.have, g.player.tree.points], [true, 1, points + 1]);
  // Vòng sau hang đầy lại: dọn lần nữa không thêm điểm.
  g.zones.enter('wild');
  g.zones.record('den').map.cleared = false;
  g.zones.depth++;
  g.zones.enter('den');
  assert.ok(alive(g).length > 0);
  g.story.at = chapterAt('mire');
  slayAll(g);
  assert.deepEqual([cleared(g), g.player.tree.points], [true, points + 1]);
});

test('AC-12: chết hay rời hang thì giữ dấu vết đã chạm; đủ ba thì quay lại gặp người dẫn đầu đầy máu', async () => {
  for (const [how, go] of Object.entries(leave)) {
    const g = await den();
    readClue(g, CLUES[0]);
    readClue(g, CLUES[2]);
    go(g);
    back(g);
    assert.deepEqual(left(g), [CLUES[1]], how);
    assert.equal(leaders(g).length, 0, how);
    readClue(g, CLUES[1]);
    const [boss] = leaders(g);
    g.combat.hitEnemy(boss, g.player, 1);
    assert.ok(boss.alive && boss.hp < boss.maxHp);
    go(g);
    back(g);
    run(g, 2);
    assert.deepEqual(left(g), [], how);
    const again = leaders(g);
    assert.equal(again.length, 1, how);
    assert.equal(again[0].hp, again[0].maxHp, `${how}: phải đầy máu`);
    slayAll(g);
    assert.deepEqual([cleared(g), g.story.have], [true, 1], how);
  }
});

test('AC-40: hạ người dẫn đầu rồi mới chết hay rời hang thì không phải hạ lại', async () => {
  for (const [how, go] of Object.entries(leave)) {
    const g = await den();
    for (const name of CLUES) readClue(g, name);
    slay(g, leaders(g)[0]);
    run(g, 0.2);
    go(g);
    back(g);
    run(g, 2);
    assert.equal(leaders(g).length, 0, how);
    assert.ok(alive(g).length > 0 && !cleared(g), `${how}: bầy của hang còn đó`);
    slayAll(g);
    assert.deepEqual([cleared(g), g.story.have], [true, 1], how);
  }
});

test('AC-40: quay lại mà hang không còn con nào thì chốt sạch ngay', async () => {
  for (const [how, go] of Object.entries(leave)) {
    const g = await den();
    slayAll(g);
    run(g, 0.5);
    for (const name of CLUES) readClue(g, name);
    slay(g, leaders(g)[0]);
    run(g, 0.2);
    assert.ok(alive(g).length > 0 && !cleared(g), 'nhóm quái của dấu vết còn sống');
    go(g);
    back(g);
    run(g, 0.5);
    assert.equal(alive(g).length, 0, how);
    assert.deepEqual([cleared(g), g.story.have], [true, 1], how);
  }
});

test('AC-43: ở lần làm chính, người dẫn đầu cho kinh nghiệm và đồ như tinh anh thường', async () => {
  const g = await den();
  for (const name of CLUES) readClue(g, name);
  const [boss] = leaders(g), { xp } = g, n = g.looted.length;
  slay(g, boss);
  assert.deepEqual([g.xp - xp, g.looted.length - n, g.looted.at(-1) === boss], [xpOf(boss), 1, true]);
});

test('AC-18: chương II chỉ dấu vết gần nhất chưa chạm, rồi người dẫn đầu, rồi con còn lại gần nhất', async () => {
  const g = await makeGame({ chapter: 'gate' }), stop = () => nextStop(g, 'story'), p = g.player, lines = new Set();
  assert.deepEqual([stop().to, stop().region], ['wild', 'den']);
  g.zones.enter('wild');
  assert.equal(stop().to, 'den');
  g.zones.enter('den', 'gate');
  for (let n = 0; n < 3; n++) {
    const line = g.story.line;
    assert.match(line, /\d/, 'dòng việc chính phải có con số');
    lines.add(line);
    const open = left(g).map((name) => props(g, name)[0]);
    for (const at of open) {
      p.place(at.x, at.z);
      assert.ok(gap(stop().at, at) < 0.1, 'phải chỉ dấu vết gần nhất');
    }
    readClue(g, left(g)[0]);
  }
  assert.equal(lines.size, 3, 'mỗi lần chạm dòng tiến độ phải đổi');
  const [boss] = leaders(g);
  is(stop().at, boss);
  slay(g, boss);
  run(g, 0.2);
  const near = alive(g).reduce((a, b) => (gap(b, p) < gap(a, p) ? b : a));
  is(stop().at, near);
});

test('AC-37: tự đi dừng cạnh dấu vết và nhắc bấm F, không bấm hộ', async () => {
  const g = await den();
  slayAll(g);
  run(g, 1.2);
  g.guide.toggle('story');
  assert.ok(g.guide.on);
  assert.ok(run(g, 90, () => !g.guide.on), 'tự đi không dừng');
  assert.ok(CLUES.includes(g.nearest?.name), 'phải dừng trong tầm bấm F');
  assert.match(g.notes.at(-1), /\bF\b/);
  assert.deepEqual([left(g).length, g.tales.length], [3, 0], 'không bấm hộ');
});

test('AC-38: phụ đề của người dẫn đầu tự tắt sau 1,5 giây cộng 0,24 giây mỗi chữ', async () => {
  const g = await den();
  for (const name of CLUES) readClue(g, name);
  slay(g, leaders(g)[0]);
  run(g, 0.2);
  const line = g.says.at(-1), keep = 1.5 + 0.24 * line.text.split(' ').length;
  assert.ok(line.text);
  run(g, line.at + keep - 0.15 - g.time);
  assert.equal(g.shown?.text, line.text, 'chưa hết giờ mà đã tắt');
  run(g, 0.3);
  assert.equal(g.shown, null, 'hết giờ phải tắt');
});

test('AC-41: vật của cảnh có đủ ở mọi bản đồ, cách vật khác từ 3 ô, và không dời mảnh thư hay huyệt', () => {
  // Chỗ của huyệt và mảnh thư trước CR-001, tính bằng ô.
  const OLD = { 'wild 7': [[11, 7], [22, 25], [52, 13], [8, 61]], 'wild 88': [[14, 7], [33, 9], [57, 13], [15, 60]], 'den 7': [[20, 13], [31, 8]], 'den 88': [[28, 29], [30, 18]], 'swamp 7': [[34, 7], [38, 53]], 'swamp 88': [[40, 27], [51, 45]] };
  for (const [id, n] of [['wild', 1], ['den', 3], ['swamp', 3]]) for (const seed of [7, 88, 1234, 90210]) {
    const def = REGIONS[id], opts = { ...def, region: id }, map = def.gen === 'wild' ? generateWild(seed, opts) : generateDungeon(seed, opts);
    const { grave, pages, stage } = spotsOf(map), what = `${id} ${seed}`, old = [grave, ...pages].filter(Boolean);
    assert.ok(Array.isArray(stage), 'spotsOf(map).stage phải là danh sách chỗ đặt vật của cảnh');
    assert.equal(stage.length, n, what);
    const others = [...map.exits, map.waypoint, map.chest, ...map.shrines].filter(Boolean).map((o) => ({ x: toWorld(o.x), z: toWorld(o.z) }));
    for (const s of stage) for (const o of [...others, ...old, ...stage]) if (o !== s) assert.ok(gap(s, o) >= 6, `${what}: cách vật khác ${gap(s, o)}`);
    if (OLD[`${id} ${seed}`]) assert.deepEqual(old.map((o) => [toCell(o.x), toCell(o.z)]), OLD[`${id} ${seed}`], what);
  }
});

test('AC-41: bản đồ hết ô cách vật khác 3 ô thì nới khoảng cách, vẫn đủ vật, không ném lỗi', () => {
  for (const [id, n] of [['wild', 1], ['den', 3], ['swamp', 3]]) for (const seed of [7, 88]) {
    const def = REGIONS[id], opts = { ...def, region: id }, make = () => (def.gen === 'wild' ? generateWild(seed, opts) : generateDungeon(seed, opts));
    const { grave, pages } = spotsOf(make()), kept = [grave, ...pages].filter(Boolean).map((o) => ({ x: toCell(o.x), z: toCell(o.z) }));
    // Chật vừa đủ cho huyệt và mảnh thư: ô nào cách chúng từ 3 ô đều đã có vật khác.
    const map = make(), what = `${id} ${seed}`;
    for (let z = 0; z < map.size; z++) for (let x = 0; x < map.size; x++) if (kept.every((k) => Math.hypot(k.x - x, k.z - z) >= 3)) map.shrines.push({ x, z });
    const { stage } = spotsOf(map);
    assert.equal(stage?.length, n, what);
    const cells = stage.map((s) => `${toCell(s.x)},${toCell(s.z)}`);
    assert.equal(new Set(cells).size, n, `${what}: hai vật chồng lên nhau`);
    for (const s of stage) {
      const end = findPath(map, toWorld(map.start.cx), toWorld(map.start.cz), s.x, s.z).at(-1);
      assert.ok(end && gap(end, s) < 2, `${what}: không tới được`);
    }
  }
});
