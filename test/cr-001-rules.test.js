// CR-001: luật nói rõ thêm ở lần duyệt lại: con bỏ cuộc quay lại gõ, thứ tự câu ở ổ trứng, động tác mở cổng, cổng mở lại ngay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath } from '../src/world/pathfinding.js';
import { alive, away, EGG, gap, gateOf, lieDown, makeGame, nextWave, press, props, run, settled, slay, startWatch, threeWaves } from './cr-001-world.js';

const KNOCK = 3 + 0.05;
const calm = (g) => alive(g).filter((m) => !m.target && gap(m, gateOf(g)) <= KNOCK).length;
/** Chỗ cách cổng `r` mà từ đó đi bộ tới cổng được. */
function outside(g, r) {
  const gate = gateOf(g);
  for (let k = r; k < r + 6; k += 0.5) { const at = away(g, gate, k); if (findPath(g.dungeon, at.x, at.z, gate.x, gate.z).length) return at; }
  return assert.fail(`không có chỗ nào cách cổng ${r} mà đi tới được`);
}

// Hai cách một con đang đánh trả bỏ cuộc: kẻ nó đuổi không còn, hoặc bị kéo quá xa chỗ của nó.
const GIVE_UP = {
  'kẻ nó đuổi đã chết': { bait: (g, m) => g.minions.summon('skeleton', m.x, m.z + 1, { life: 60 }), quit: (g, m, by) => by.die(m) },
  'bị kéo đi quá xa': { bait: (g) => g.player, quit: (g, m) => { const at = outside(g, 36); m.place(at.x, at.z); } },
};
test('AC-3: con đánh trả mà bỏ cuộc thì quay lại đi gõ, không đánh ai nữa, và tính vào ngưỡng như cũ', async () => {
  for (const [how, { bait, quit }] of Object.entries(GIVE_UP)) {
    const g = await makeGame({ soldiers: true, zone: 'wild' }), at = away(g, gateOf(g), 2.5);
    startWatch(g);
    g.player.place(at.x, at.z);
    let seen = 0;
    const known = new Set();
    assert.ok(run(g, 30, () => { for (const m of alive(g)) if (!known.has(m)) { known.add(m); if (++seen === 5) slay(g, m); } return seen === 5; }), how);
    const busy = alive(g).at(-1), by = bait(g, busy);
    assert.ok(by && alive(g).length === 4, how);
    Object.assign(busy, { hp: 1e6, maxHp: 1e6 });
    g.combat.hitEnemy(busy, by, 0.01);
    if (by !== g.player) Object.assign(by, { hp: 1e6, maxHp: 1e6 });
    assert.equal(run(g, 25, () => alive(g).length < 4), false, `${how}: ba con gõ thì chưa thua`);
    assert.deepEqual([calm(g), Boolean(busy.target)], [3, true], `${how}: con thứ tư đang đánh trả`);
    quit(g, busy, by);
    assert.ok(run(g, 2, () => !busy.target), `${how}: phải bỏ cuộc`);
    const hurts = g.hurts.length;
    assert.ok(run(g, 40, () => { assert.equal(busy.target, null, `${how}: bỏ cuộc rồi mà lại tự tìm người đánh`); return !alive(g).length; }), `${how}: quay lại gõ là đủ bốn con, phải thua đợt; còn cách cổng ${gap(busy, gateOf(g)).toFixed(1)}`);
    assert.equal(g.hurts.length, hurts, `${how}: không đánh ai nữa`);
    assert.equal(g.events.current?.kind, 'scene', `${how}: thua một đợt chưa phải hỏng cảnh`);
  }
});

const TOLD = [
  'Có một đứa ra đời mà không khóc. Ta vỗ ba cái, vẫn im.',
  'Đứa không khóc ấy, ta đợi. Tới lúc đặt xuống nó mới chịu cất tiếng.',
  'Mùa dịch, đứa không khóc được cái hòm cuối cùng. Ta vỗ ba cái nữa. Nó vẫn im.',
];
test('AC-9: ba câu của Mẹ Đầm Lầy ra theo thứ tự dập, dập ổ nào trước cũng vậy, kể cả đi rồi quay lại', async () => {
  const said = (g) => g.says.filter((s) => s.text).map((s) => s.text);
  for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    const g = await makeGame({ chapter: 'mire', zone: 'swamp' }), eggs = props(g, EGG);
    assert.equal(eggs.length, 3);
    for (const [n, i] of order.entries()) { press(g, eggs[i]); assert.deepEqual(said(g), TOLD.slice(0, n + 1), `dập theo thứ tự ${order}`); }
  }
  const g = await makeGame({ chapter: 'mire', zone: 'swamp' });
  press(g, props(g, EGG)[2]);
  g.zones.enter('wild', 'gate');
  run(g, 0.2);
  g.zones.enter('swamp', 'gate');
  await settled(g);
  for (const at of props(g, EGG).reverse()) press(g, at);
  assert.deepEqual(said(g), TOLD);
});

test('AC-37: bấm đèn canh thì động tác mở cổng về thành do tự đi gọi bị hủy; người chơi tự bấm T thì không', async () => {
  const errand = { id: 77, npc: 'seer', kind: 'hunt', goal: 1, have: 0, done: false, camp: { region: 'frost', cx: 30, cz: 30 } };
  const g = await makeGame({ zone: 'wild' });
  g.waypoints.open.add('abbey');
  g.quests.active = [errand];
  run(g, 1.2);
  g.guide.toggle(77);
  assert.ok(run(g, 2, () => Boolean(g.player.act)), 'tự đi phải đang niệm cổng');
  startWatch(g);
  assert.deepEqual([Boolean(g.player.act), g.guide.on, g.guide.job], [false, false, 'story'], 'bấm đèn là thôi ngay');
  run(g, 3);
  assert.deepEqual([g.zones.id, g.events.current?.kind], ['wild', 'scene']);
  const own = await makeGame({ zone: 'wild' });
  run(own, 1.2);
  own.actions.townPortal();
  assert.ok(own.player.act);
  startWatch(own);
  assert.ok(run(own, 2, () => own.zones.id === 'town'), 'người chơi tự mở cổng thì vẫn về thành');
});

test('AC-45: cảnh dừng hay xong là cổng thành dùng lại được ngay, không phải đợi khung nào', async () => {
  const ends = {
    'đi xa cổng': [{}, (g) => { nextWave(g); const at = away(g, gateOf(g), 21); g.player.place(at.x, at.z); assert.ok(run(g, 6, () => !g.events.current)); }],
    'bấm dừng chơi lại': [{ chapter: 'kiln' }, (g) => { nextWave(g); assert.equal(g.scenes.stop().ok, true); }],
    'mẹ Gorrim nằm xuống': [{}, (g) => { threeWaves(g); lieDown(g); }],
  };
  for (const [how, [more, end]] of Object.entries(ends)) {
    const g = await makeGame(more);
    if (more.chapter) assert.equal(g.scenes.replay('knock').ok, true);
    startWatch(g);
    run(g, 1.2);
    press(g, gateOf(g));
    assert.equal(g.zones.id, 'wild', `${how}: đang canh thì cổng chưa cho vào`);
    end(g);
    press(g, gateOf(g));
    assert.equal(g.zones.id, 'town', how);
  }
});
