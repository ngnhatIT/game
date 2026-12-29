// Người Lái Đò: đếm chỗ, ba đồng xu, nước dâng nửa bãi, kéo đò, và cái kết không nổ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNT, FARE, HAUL } from '../src/entities/ferryman.js';
import { generateDungeon } from '../src/world/dungeon.js';
import { canStand } from '../src/world/pathfinding.js';
import { REGIONS } from '../src/world/regions.js';
import { arena, leaves, RUN, STEP, tour } from './boss-arena.js';

const ferry = (seed) => generateDungeon(seed, { ...REGIONS.ferry, region: 'ferry' }), map = ferry(7), at = { map };

test('đi hết hai pha rồi ông ngồi xuống: không gầm, không nổ, đồ của trận cất hết', async () => {
  assert.equal(map.arena.boss, 'ferryman');
  const g = await tour('ferryman', at, ['count', 'tide', 'lanterns', 'slam', 'sweep', 'haul']);
  assert.ok(g.heard.has('poleKnock') && !g.heard.has('bossDie'));
  assert.deepEqual(g.music.slice(-2), ['victory', 'explore']);
});

test('Đếm: đúng một chỗ trống, tới kịp bằng tốc độ người chạy ở mọi lượt; đứng ngoài thì mỗi lượt đau một lần', async () => {
  for (const phase of [1, 2]) for (const sit of [true, false]) for (let seed = 1; seed < 9; seed++) {
    const g = await arena('ferryman', { map: ferry(seed), seed }), { b } = g;
    b.phase = phase;
    g.cast('count');
    let rounds = 0, last = null, seen = 0;
    g.run(14, () => {
      const c = b.tally;
      if (!c) return;
      if (c.seat !== last) {
        rounds++; last = c.seat; seen = g.time;
        assert.equal(c.seats.filter((s) => Math.hypot(s.x - c.seat.x, s.z - c.seat.z) < COUNT.r * 2).length, 1, 'chỗ trống không dính chỗ có người');
        assert.ok(c.seats.every((s) => canStand(g.dungeon, s.x, s.z, 0.5) && b.contains(s)));
      }
      if (sit && g.time > seen + 0.35) g.walk(c.seat);
      if (!sit) g.player.place(2 * b.homeX - c.seat.x + 2, 2 * b.homeZ - c.seat.z + 2); // luôn đứng phía bên kia
    });
    assert.equal(rounds, phase === 2 ? 5 : 4);
    assert.equal(g.hits.length, sit ? 0 : rounds, `pha ${phase} seed ${seed}`);
  }
  assert.ok(COUNT.stride < RUN);
});

test('nhặt đủ ba đồng là trả đò: ngừng đếm ngay, ông quỵ và chịu đòn nặng hơn', async () => {
  const g = await arena('ferryman', at), { b } = g;
  g.cast('count');
  assert.equal(b.coins.length, FARE.coins);
  const coins = b.coins.map(({ x, z }) => ({ x, z }));
  for (const [i, c] of coins.entries()) {
    assert.ok(b.tally, `đồng ${i} chưa đủ mà đã ngừng`);
    g.player.place(c.x, c.z);
    g.run(STEP);
  }
  assert.ok(!b.tally && !b.coins.length && b.vulnerable > 1.5 && g.time < b.tiredUntil);
  g.hits.length = 0;
  g.run(4);
  assert.equal(g.hits.length, 0);
});

test('vừa nhặt đủ xu vừa kịp ngồi: người chơi chạy thật làm được trong một lượt đếm', async () => {
  let paid = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const g = await arena('ferryman', { map: ferry(seed), seed }), { b } = g;
    g.cast('count');
    g.run(12, () => { if (b.tally) g.walk(b.errand(g.player) ?? b.tally.seat); });
    assert.equal(g.hits.length, 0, `seed ${seed}`);
    if (b.vulnerable > 1.5 || g.heard.has('coin')) paid++;
  }
  assert.ok(paid >= 6, `chỉ ${paid}/8 trận nhặt được xu`);
});

test('Nước dâng: chạy sang nửa kia thì khô, đứng lì thì dính', async () => {
  for (const flee of [true, false]) {
    const g = await arena('ferryman', at), { b, player: p } = g;
    p.place(b.homeX + 1.5, b.homeZ);
    g.cast('tide');
    g.run(4, () => {
      const [s] = g.combat.strikes;
      if (!flee || !s) return;
      const { yaw } = s.shape, side = (p.x - b.homeX) * Math.sin(yaw) + (p.z - b.homeZ) * Math.cos(yaw);
      if (side > -1.6) p.place(p.x - Math.sin(yaw) * RUN * STEP, p.z - Math.cos(yaw) * RUN * STEP);
    });
    assert.equal(g.hits.length > 0, !flee);
  }
});

test('Kéo đò: đứng yên thì trôi tới cạnh đò và dính, chạy ngược dòng thì thoát dễ', async () => {
  assert.ok(HAUL.pull < RUN * 0.6);
  for (const run of [true, false]) {
    const g = await arena('ferryman', at), { b, player: p } = g;
    p.place(b.dock.x + 9, b.dock.z + 5);
    g.cast('haul');
    g.run(5, () => { if (run && b.pull) { const l = Math.hypot(p.x - b.dock.x, p.z - b.dock.z); if (l < 15) p.place(p.x + ((p.x - b.dock.x) / l) * RUN * STEP, p.z + ((p.z - b.dock.z) / l) * RUN * STEP); } });
    assert.equal(g.hits.length, run ? 0 : 1);
    assert.equal(b.pull, null);
  }
});

test('bỏ trận giữa bất kỳ đòn nào cũng sạch bóng, con đò vẫn đậu', () => leaves('ferryman', at, ['count', 'tide', 'lanterns', 'slam', 'sweep', 'haul']));
