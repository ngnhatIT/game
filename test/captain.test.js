// Ysmay Vorr: tàu vào bến, sương mù và ba đèn hiệu, thủy thủ đoàn. Luồng trống luôn chạy kịp tới.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CREW, DOCK, MIST } from '../src/entities/captain.js';
import { REGIONS } from '../src/world/regions.js';
import { generateWild } from '../src/world/wild.js';
import { arena, leaves, RUN, STEP, tour } from './boss-arena.js';

const map = generateWild(7, { ...REGIONS.harbor, region: 'harbor' }), at = { map };

test('đi hết hai pha: không kẹt, đủ mọi đòn, động tác và tiếng đều có thật; gục thì đủ ba đèn sáng', async () => {
  assert.equal(map.arena.boss, 'captain');
  const g = await tour('captain', at, ['dock', 'fog', 'cut', 'lunge', 'anchors', 'boarding']);
  assert.ok(g.heard.has('shipHorn') && g.heard.has('shipBell') && g.b.lamps.every((l) => l.lit));
});

test('Tàu vào bến: đứng ở luồng trống thì tàu đi qua, đứng lì thì mỗi đợt dính đúng một lần', async () => {
  for (const phase of [1, 2]) for (const flee of [true, false]) for (let seed = 1; seed < 6; seed++) {
    const g = await arena('captain', { ...at, seed }), { b, player: p } = g;
    b.phase = phase;
    g.player.place(b.homeX + 5, b.homeZ + 3);
    g.cast('dock');
    let waves = 0, last = null;
    g.run(12, () => {
      const [w] = b.ships;
      if (w && w !== last) { waves++; last = w; if (!flee) assert.ok(b.peril(p) > 0, 'luồng đang đứng luôn có tàu'); }
      if (!w || !flee) return;
      // Đi ngang vào giữa luồng trống bằng tốc độ người chạy, sau 0,35 giây phản xạ.
      if (g.time < w.at - DOCK.warn + 0.35) return;
      const { across, wide } = b.laneOf(w, p), need = (w.free + 0.5) * wide - w.far - across, step = Math.sign(need) * Math.min(Math.abs(need), RUN * STEP);
      p.place(p.x + w.cos * step, p.z - w.sin * step);
    });
    assert.equal(waves, phase + 1);
    assert.equal(g.hits.length, flee ? 0 : waves, `pha ${phase} seed ${seed}`);
    assert.ok(!b.ships.length);
  }
});

test('Sương mù: thắp đủ ba đèn thì sương tan, bà khựng và chịu đòn nặng hơn; đèn nhạt dần nếu bỏ đi', async () => {
  const g = await arena('captain', at), { b } = g;
  g.cast('fog');
  g.run(1.2);
  assert.ok(b.mist && b.vulnerable === MIST.armor);
  const [first] = b.lamps;
  g.player.place(first.x, first.z);
  g.run(MIST.light * 0.6);
  const k = first.k;
  g.player.place(b.homeX, b.homeZ);
  g.run(0.3);
  assert.ok(first.k < k && !first.lit);
  let open = 0;
  g.run(MIST.life, () => {
    const l = b.errand(g.player);
    if (l) g.walk(l);
    if (b.vulnerable > 1.5) { open += STEP; assert.ok(!b.mist && g.time < b.tiredUntil + STEP && b.lamps.every((o) => o.lit)); }
  });
  assert.ok(open > MIST.reward - 0.5, `chỉ hở ${open} giây`);
  assert.ok(b.vulnerable === 1 && b.lamps.every((o) => !o.lit), 'hết khoảng hở thì đèn tắt lại');
});

test('Sương mù: không thắp thì hết giờ tự tan, mọi thứ về như cũ', async () => {
  const g = await arena('captain', at), { b } = g;
  g.cast('fog');
  g.run(MIST.life + 2);
  assert.ok(!b.mist && b.vulnerable === 1 && b.lamps.every((l) => !l.lit && !l.k) && !g.fx.mists.active.length);
});

test('đèn hiệu đứng ở chỗ tới được và cách nhau, với mọi bản đồ bến', async () => {
  for (const seed of [1, 2, 3, 4]) {
    const m = generateWild(seed, { ...REGIONS.harbor, region: 'harbor' }), { b } = await arena('captain', { map: m });
    for (const [i, l] of b.lamps.entries()) {
      assert.ok(Math.hypot(l.x - b.homeX, l.z - b.homeZ) < 13, `seed ${seed} đèn ${i} ngoài bãi`);
      assert.ok(b.lamps.every((o) => o === l || Math.hypot(o.x - l.x, o.z - l.z) > 10));
    }
  }
});

test('Thủy thủ đoàn: giữa hai người đủ chỗ đứng; hạ một người thì vệt của người đó tắt', async () => {
  assert.ok(CREW.apart - CREW.width > 1.6, 'khe hở rộng hơn thân người');
  const g = await arena('captain', at), { b } = g;
  g.cast('boarding');
  g.run(0.3);
  assert.deepEqual([b.brood.length, g.combat.strikes.length, g.enemyList.length], [5, 5, 6]);
  const s = b.crew[2];
  g.player.place(s.x + Math.sin(s.yaw) * 12, s.z + Math.cos(s.yaw) * 12);
  g.combat.hitEnemy(s, g.player, 50);
  assert.ok(!s.alive && g.combat.strikes.length === 4);
  g.run(4);
  assert.equal(g.hits.length, 0);
  assert.ok(b.crew.every((o) => !o.alive && !o.rig.group.visible));
});

test('bỏ trận giữa bất kỳ đòn nào cũng sạch bóng, đèn hiệu của bãi còn nguyên', () => leaves('captain', at, ['dock', 'fog', 'cut', 'lunge', 'anchors', 'boarding']));
