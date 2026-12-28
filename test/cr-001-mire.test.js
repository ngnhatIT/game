// CR-001, chương III: ba ổ trứng ở Đầm Lầy Sương Độc, và chuyện khác không chen vào lúc đang có cảnh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Projectiles } from '../src/combat/projectiles.js';
import { nextStop, waysOf } from '../src/rpg/guide.js';
import { toWorld } from '../src/world/dungeon.js';
import { findPath, nearestFree } from '../src/world/pathfinding.js';
import { goalsOf } from '../src/ui/minimap.js';
import { alive, bossUp, EGG, gap, is, killBoss, lieDown, makeGame, nextWave, perish, press, props, run, settled, slay, smash, startWatch, STEP, touch, winWave } from './cr-001-world.js';

const mire = async (more) => { const g = await makeGame({ chapter: 'mire', zone: 'swamp', ...more }); await settled(g); return g; };
const center = (r) => ({ x: toWorld(r.cx), z: toWorld(r.cz) });
const eggs = (g) => props(g, EGG);
const redMark = (g) => goalsOf(g, waysOf(g)).some((o) => o.name === g.dungeon.arena.name);
const leave = { chết: perish, 'rời vùng': (g) => { g.zones.enter('wild', 'gate'); run(g, 0.2); } };
const back = async (g) => { if (g.zones.id !== 'wild') g.zones.enter('wild'); g.zones.enter('swamp', 'gate'); await settled(g); };

test('AC-9: chương III đang làm thì Đầm Lầy có ba ổ trứng ngoài bãi đấu, tới được; dập thì tắt và hiện một câu', async () => {
  for (const seed of [7, 26, 88, 1234, 90210]) {
    const g = await mire({ seed }), { arena } = g.dungeon, what = `hạt ${seed}`;
    assert.equal(eggs(g).length, 3, what);
    for (const at of eggs(g)) {
      assert.ok(gap(at, arena) > arena.radius, `${what}: nằm trong bãi đấu`);
      const end = findPath(g.dungeon, g.player.x, g.player.z, at.x, at.z).at(-1);
      assert.ok(end && gap(end, at) < 2, `${what}: không tới được`);
    }
  }
  const g = await mire(), told = new Set();
  for (let n = 1; n <= 3; n++) {
    const [at] = eggs(g), before = g.says.filter((s) => s.text).length;
    press(g, at);
    const said = g.says.filter((s) => s.text).slice(before);
    assert.deepEqual(said.map((s) => s.name), ['Mẹ Đầm Lầy']);
    told.add(said[0].text);
    assert.equal(eggs(g).length, 3 - n);
    assert.ok(!eggs(g).includes(at), 'ổ đã dập phải tắt');
  }
  assert.equal(told.size, 3, 'ba câu khác nhau');
});

test('AC-10: chưa đủ ba ổ thì bãi trống và bản đồ không có dấu đỏ; dập ổ thứ ba thì boss có mặt ngay, hạ bà là xong', async () => {
  const g = await mire();
  for (let n = 0; n < 3; n++) {
    assert.deepEqual([Boolean(bossUp(g)), redMark(g)], [false, false], `mới dập ${n} ổ`);
    g.player.place(g.dungeon.arena.x, g.dungeon.arena.z);
    run(g, 1);
    is(g.activeBoss, null, 'bước vào bãi cũng không có trận');
    await smash(g);
  }
  const b = bossUp(g), { arena } = g.dungeon;
  assert.equal(b?.type, 'matron');
  assert.ok(gap(b, arena) < 2 && redMark(g));
  assert.equal(g.story.have, 0);
  killBoss(g);
  assert.equal(g.story.have, 1);
  assert.equal(g.zones.current.memo.boss, true);
});

test('AC-12: chết hay rời Đầm Lầy thì giữ các ổ đã dập; đủ ba thì quay lại gặp Mẹ Đầm Lầy đầy máu', async () => {
  for (const [how, go] of Object.entries(leave)) {
    const g = await mire();
    await smash(g, 2);
    go(g);
    await back(g);
    assert.deepEqual([eggs(g).length, Boolean(bossUp(g))], [1, false], how);
    await smash(g);
    const b = bossUp(g);
    g.player.place(b.homeX + 5, b.homeZ);
    run(g, 1);
    g.combat.hitEnemy(b, g.player, 3);
    assert.ok(b.hp < b.maxHp);
    go(g);
    await back(g);
    assert.equal(eggs(g).length, 0, how);
    assert.ok(bossUp(g), how);
    assert.equal(bossUp(g).hp, bossUp(g).maxHp, how);
    killBoss(g);
    assert.equal(g.story.have, 1, how);
  }
});

test('AC-12: không tải được hình boss thì các ổ đã dập vẫn giữ, quay lại là thử thả lại', async () => {
  const g = await mire(), { load } = g.bosses, { error } = console;
  let broken = true;
  g.bosses.load = async (...a) => { if (broken) throw new Error('mất mạng'); return load(...a); };
  console.error = () => {}; // lời báo lỗi có sẵn của boss vùng
  try { await smash(g, 3); } finally { console.error = error; }
  is(bossUp(g), null);
  broken = false;
  leave['rời vùng'](g);
  await back(g);
  assert.equal(eggs(g).length, 0);
  assert.ok(bossUp(g));
});

test('giữ như cũ: chưa nghe Morwen kể, hoặc đang ở chương khác, thì boss có mặt ngay và không có ổ trứng nào', async () => {
  for (const more of [{ met: false }, { chapter: 'gate' }, { chapter: 'kiln' }, { chapter: 'end' }, { chapter: 'knock' }]) {
    const g = await mire({ need: false, ...more }), what = JSON.stringify(more);
    assert.equal(eggs(g).length, 0, what);
    assert.equal(bossUp(g)?.type, 'matron', what);
    assert.ok(redMark(g), what);
  }
});

test('AC-13: từ lúc bấm đèn canh tới khi mẹ Gorrim nằm xuống không chuyện nào chen vào, xong thì chạy lại', async () => {
  const g = await makeGame({ level: 9 });
  startWatch(g);
  const watch = g.events.current;
  const still = () => { is(g.events.current, watch, 'chuyện khác chen vào'); is(g.moon.run, null); assert.equal(g.patrol.team.length, 0, 'toán tuần tra mới kéo tới'); };
  const due = () => { g.events.clock = g.moon.clock = 0; g.patrol.rest = 0; };
  due();
  nextWave(g); still(); winWave(g, 9); still();
  due();
  assert.ok(run(g, 10, () => { still(); return alive(g).length > 0; }));
  winWave(g, 9);
  nextWave(g); winWave(g, 9);
  due();
  run(g, 3, still);
  lieDown(g);
  is(g.moon.run, null);
  due();
  run(g, 1);
  assert.ok(g.events.current && g.events.current !== watch, 'xong cảnh thì sự kiện chạy lại');
  assert.ok(g.patrol.team.length > 0, 'xong cảnh thì toán tuần tra chạy lại');
});

/** Cho một toán ra quân, dời tới sát người chơi và chờ tới lúc chúng đang đánh thật. */
function skirmish(g) {
  const { player: p } = g;
  g.patrol.rest = 0;
  assert.ok(run(g, 1, () => g.patrol.team.length > 0), 'toán phải ra quân');
  const team = [...g.patrol.team], band = team[0].room;
  assert.equal(team.length, 6);
  team.forEach((m, i) => {
    const at = nearestFree(g.dungeon, p.x + Math.sin(i) * 3, p.z + Math.cos(i) * 3);
    m.place(at.x, at.z);
    Object.assign(m, { homeX: at.x, homeZ: at.z, target: p, awake: true });
  });
  assert.ok(run(g, 10, () => g.hurts.some(({ foe }) => team.includes(foe))), 'toán phải đang đánh người chơi');
  return { team, left: () => alive(g).filter((m) => m.room === band).length };
}
/** Chờ đúng khung mà đòn của toán đã ra nhưng chưa tới, và chắc chắn sẽ trúng nếu không bị hủy. */
const MIDAIR = {
  'đang vung đòn': (g, team) => team.some((m) => m.act?.state === 'attack' && !m.act.fired),
  'bẫy đã đặt mà không còn động tác nào': (g, team) => g.combat.tasks.some((t) => team.includes(t.owner) && !t.owner.act),
  'đạn đang bay': (g, team) => g.projectiles.pool.active.some((o) => team.includes(o.owner)),
};
function midair(g, team, moment) {
  g.projectiles = new Projectiles(g);
  const knight = team.find((m) => m.type === 'knight');
  Object.assign(knight, { elite: true, affixes: ['ember'], emberAt: 0 }); // tinh anh đặt bẫy lửa dưới chân người chơi, không cần động tác
  assert.ok(run(g, 20, () => { g.projectiles.update(STEP); return MIDAIR[moment](g, team); }), `không tới được lúc ${moment}`);
}
/** Số đòn trúng người chơi hay lính trong `seconds` giây tới. */
function hits(g, seconds) {
  const from = g.hurts.length;
  run(g, seconds, () => { g.projectiles.update(STEP); });
  return g.hurts.length - from;
}
/** Mọi thứ một con quái chết có thể cho. */
const gains = (g) => ({ xp: g.xp, gold: g.player.gold, mats: { ...g.player.mats }, bag: g.player.inventory.bag.filter(Boolean).length, looted: g.looted.length, drops: g.drops.active.length, deaths: g.deaths.length, kills: g.feats.n.kills ?? 0, elites: g.feats.n.elites ?? 0 });
/** Xong cảnh: toán mới ra theo nhịp của nó, không đợi quãng lặng 90 giây, từ một bãi đủ xa người chơi. */
function musters(g) {
  const { patrol, player: p } = g, camps = g.dungeon.rooms.filter((r) => r.kind === 'normal');
  assert.ok(run(g, 85, () => patrol.team.length > 0), 'xong cảnh thì toán phải ra quân lại');
  // Bãi được bốc ngẫu nhiên, nên cho ra quân thêm nhiều lượt lúc người chơi đứng ngay ở một bãi.
  for (let n = 0; n < 40; n++) {
    const { team } = patrol, camp = camps.find((r) => team.every((m) => gap(m, center(r)) < 8));
    assert.ok(team.length === 6 && camp, 'đủ sáu con, cùng ra từ một bãi');
    assert.ok(gap(center(camp), p) > 38, `bãi ra quân cách người chơi ${gap(center(camp), p)}`);
    g.monsters.dismiss((m) => team.includes(m));
    const at = nearestFree(g.dungeon, center(camps[0]).x, center(camps[0]).z);
    p.place(at.x, at.z);
    patrol.team = [];
    patrol.rest = 0;
    run(g, STEP);
  }
}

test('AC-13: toán tuần tra đang đánh sát người chơi tan ngay khi bấm đèn canh, không cho gì; đang canh không có toán mới, xong cảnh thì ra lại từ bãi xa', async () => {
  const g = await makeGame({ zone: 'wild' }), [lamp] = props(g, 'Canh cổng');
  assert.ok(lamp, 'phải có đèn canh');
  g.player.place(lamp.x, lamp.z);
  const { team, left } = skirmish(g);
  midair(g, team, 'bẫy đã đặt mà không còn động tác nào');
  const before = gains(g);
  startWatch(g);
  assert.equal(hits(g, STEP), 0);
  assert.equal(left(), 0, 'bấm đèn là toán phải tan, kể cả đang đánh nhau');
  assert.deepEqual(gains(g), before, 'toán tan không cho kinh nghiệm, đồ, vàng hay số quái đã diệt');
  // Con vừa tan được dùng lại làm quái giữ cổng ngay khung ấy: không được dẹp nhầm, cũng không được mang theo mục tiêu cũ.
  g.patrol.rest = 0;
  assert.equal(hits(g, 6.5), 0, 'toán đã tan thì không còn đòn nào, kể cả đòn đã ra; con dùng lại chưa bị đánh thì chỉ đi gõ cổng');
  assert.ok(alive(g).some((m) => team.includes(m)), 'phải thử được con dùng lại');
  assert.deepEqual([alive(g).length, alive(g).filter((m) => m.type === 'ghoul').length], [5, 5], 'đợt một vẫn đủ năm con, không có ai của toán mới');
  winWave(g);
  for (let wave = 2; wave <= 3; wave++) { nextWave(g); winWave(g); assert.equal(g.patrol.team.length, 0); }
  lieDown(g);
  musters(g);
});

test('AC-13: vào Đầm Lầy lúc cảnh chương III đang chờ thì toán có sẵn ở đó tan ngay, kể cả đang đánh nhau', async () => {
  const g = await mire({ met: false }), { left } = skirmish(g);
  g.zones.enter('town');
  run(g, 0.2);
  assert.equal(g.story.hear(), null, 'nghe Morwen kể chương III');
  g.zones.enter('swamp', 'back');
  assert.ok(left() > 0, 'toán phải còn ở Đầm Lầy lúc quay lại');
  const before = gains(g), hurts = g.hurts.length;
  run(g, STEP);
  assert.equal(left(), 0, 'cảnh đang chờ thì vào vùng là toán tan');
  await settled(g);
  g.patrol.rest = 0;
  run(g, 3);
  assert.deepEqual([gains(g), alive(g).length, eggs(g).length], [before, 0, 3]);
  assert.equal(g.hurts.length, hurts, 'toán đã tan thì không còn đòn nào');
  await smash(g, 3);
  killBoss(g);
  musters(g);
});

test('AC-13: bấm chơi lại chương III lúc đang đứng ở Đầm Lầy với toán đang đánh thì toán tan ngay, không cho gì', async () => {
  for (const moment of Object.keys(MIDAIR)) {
    const g = await mire({ chapter: 'end' }), { team, left } = skirmish(g);
    midair(g, team, moment);
    const before = gains(g);
    assert.equal(g.scenes.replay('mire').ok, true);
    const hurt = hits(g, STEP);
    assert.equal(left(), 0, `${moment}: cảnh bắt đầu là toán tan`);
    await settled(g);
    assert.equal(hurt + hits(g, 3), 0, `${moment}: toán đã tan thì không còn đòn nào, kể cả đòn đã ra`);
    assert.deepEqual([gains(g), alive(g).length, eggs(g).length], [before, 0, 3], moment);
  }
});

test('AC-13: con của toán đã chết rồi được dùng lại ở bãi khác thì không tan theo toán', async () => {
  const g = await mire({ chapter: 'end' }), { team, left } = skirmish(g), b = bossUp(g);
  // Đang đấu boss thì hệ tuần tra nghỉ, nên con đã chết còn nằm trong toán cho tới lúc bấm chơi lại.
  g.player.place(b.homeX + 5, b.homeZ);
  run(g, 1);
  is(g.activeBoss, b);
  const dead = team.find((m) => m.type === 'ghoul' && m.alive);
  slay(g, dead);
  run(g, 4);
  const camp = g.dungeon.rooms.filter((r) => r.kind === 'normal').reduce((x, y) => (gap(center(y), g.player) > gap(center(x), g.player) ? y : x)), at = nearestFree(g.dungeon, center(camp).x, center(camp).z);
  const fresh = Array.from({ length: 8 }, () => g.monsters.spawn('ghoul', at.x, at.z, camp, 1)), many = camp.left;
  assert.ok(fresh.includes(dead) && g.patrol.team.includes(dead), 'con đã chết phải được dùng lại lúc còn tên trong toán');
  b.hp = 1;
  assert.ok(run(g, 10, () => { if (b.alive && !b.invulnerable) g.combat.hitEnemy(b, g.player, 1000); return !b.alive; }), 'boss không gục');
  assert.ok(left() > 0, 'toán còn sống lúc bấm chơi lại');
  assert.equal(g.scenes.replay('mire').ok, true);
  run(g, STEP);
  assert.equal(left(), 0, 'phần còn lại của toán phải tan');
  assert.ok(fresh.every((m) => m.alive && m.room === camp && g.monsters.active.includes(m)), 'quái ở bãi khác phải còn nguyên');
  assert.equal(camp.left, many, 'sổ đếm của bãi kia không đổi');
});

test('AC-13: suốt lúc ở Đầm Lầy mà cảnh chương III chưa xong thì không chuyện nào chen vào, hạ boss rồi thì chạy lại', async () => {
  const g = await mire({ level: 9 });
  const due = () => { g.events.clock = g.moon.clock = 0; g.patrol.rest = 0; };
  const still = () => { is(g.events.current, null); is(g.moon.run, null); assert.equal(g.patrol.team.length, 0); };
  due();
  run(g, 5, still);
  await smash(g, 3);
  due();
  run(g, 5, still);
  killBoss(g);
  due();
  run(g, 1);
  assert.ok(g.events.current || g.moon.run, 'xong cảnh thì sự kiện chạy lại');
  assert.ok(g.patrol.team.length > 0);
  const free = await mire({ chapter: 'kiln' });
  free.events.clock = 0;
  run(free, 0.5);
  assert.ok(free.events.current, 'không có cảnh thì sự kiện vẫn tới như cũ');
});

test('AC-18: chương III chỉ ổ gần nhất chưa dập, rồi bãi boss', async () => {
  const g = await makeGame({ chapter: 'mire' }), stop = () => nextStop(g, 'story'), lines = new Set();
  assert.deepEqual([stop().to, stop().region], ['wild', 'swamp']);
  g.zones.enter('swamp');
  await settled(g);
  for (let n = 0; n < 3; n++) {
    assert.match(g.story.line, /\d/);
    lines.add(g.story.line);
    for (const at of eggs(g)) { g.player.place(at.x, at.z); assert.ok(gap(stop().at, at) < 0.1, 'phải chỉ ổ gần nhất'); }
    await smash(g);
  }
  assert.equal(lines.size, 3);
  assert.equal(stop().kind, 'boss');
  assert.ok(gap(stop().at, bossUp(g)) < 0.1);
});

test('AC-37: tự đi dừng cạnh ổ trứng và nhắc bấm F, không bấm hộ', async () => {
  const g = await mire();
  run(g, 1.2);
  g.guide.toggle('story');
  assert.ok(g.guide.on);
  assert.ok(run(g, 120, () => !g.guide.on), 'tự đi không dừng');
  assert.equal(g.nearest?.name, EGG);
  assert.match(g.notes.at(-1), /\bF\b/);
  assert.deepEqual([eggs(g).length, g.says.length], [3, 0], 'không bấm hộ');
});

const keep = (text) => 1.5 + 0.24 * text.split(' ').length;
test('AC-38: câu ở ổ trứng tự tắt đúng giờ, câu sau thay câu trước thì tính giờ theo câu sau', async () => {
  const g = await mire();
  touch(g, EGG);
  run(g, 2);
  touch(g, EGG);
  const { text, at } = g.says.at(-1);
  run(g, at + keep(text) - 0.15 - g.time);
  assert.equal(g.shown?.text, text, 'chưa hết giờ mà đã tắt');
  run(g, 0.15 + STEP * 3);
  assert.equal(g.shown, null, 'hết giờ phải tắt');
});

test('AC-38: hết giờ của câu ở ổ trứng thì không xóa lời boss đang hiện', async () => {
  const g = await mire();
  await smash(g, 3);
  const { text, at } = g.says.filter((s) => s.text).at(-1), b = bossUp(g);
  run(g, at + keep(text) - 0.8 - g.time);
  g.player.place(b.homeX + 5, b.homeZ);
  run(g, 0.3);
  const { shown } = g;
  assert.ok(shown?.text && shown.text !== text, 'boss vào trận phải lên tiếng');
  run(g, 1);
  assert.equal(g.shown, shown, 'lời boss bị xóa giữa chừng');
});
