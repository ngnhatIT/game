// CR-001, chương I: đêm giữ cổng ở Hoang Dã.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES } from '../src/entities/types.js';
import { nextStop } from '../src/rpg/guide.js';
import { xpOf } from '../src/rpg/level.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { alive, away, births, gap, gateOf, guardAll, is, lampOn, lieDown, makeGame, nextWave, perish, press, props, run, slay, startWatch, STEP, threeWaves, touch, winWave } from './cr-001-world.js';

const SEEDS = [7, 26, 88, 1234];
const KNOCK = 3 + 0.05; // sát cổng tới mức này là đang gõ
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, cần ${b}`);
const calmAt = (g) => alive(g).filter((m) => !m.target && gap(m, gateOf(g)) <= KNOCK);
const beside = (g, r = 6) => { const at = away(g, gateOf(g), r); g.player.place(at.x, at.z); };
/** Giữ lại `keep` con của đợt đang ra, hạ những con còn lại lúc vừa trồi lên. */
function thin(g, size, keep) {
  let seen = 0;
  const fresh = births(g), count = () => { for (const m of fresh()) if (++seen > keep) slay(g, m); return seen === size; };
  assert.ok(count() || run(g, 30, count), `đợt chỉ ra ${seen} trên ${size} con`);
  return alive(g);
}

test('AC-1: diệt 20 quái hay lên cấp 4 không làm xong chương I, giữ cổng xong mới xong', async () => {
  const g = await makeGame();
  g.feats.n.kills = 20;
  g.player.level = 4;
  run(g, 1);
  assert.deepEqual([g.story.have, g.story.phase], [0, 'quest']);
  g.player.level = 1;
  guardAll(g);
  assert.equal(g.story.have, 1);
  run(g, 1);
  assert.equal(g.story.phase, 'close');
});

test('AC-2: nghe Gorrim kể xong thì có đèn canh trong 5 ô quanh cổng, bấm F là đợt một bắt đầu', async () => {
  for (const seed of SEEDS) {
    const g = await makeGame({ seed, met: false, zone: 'wild' });
    assert.equal(props(g, 'Canh cổng').length, 0, `hạt ${seed}: chưa nghe kể`);
    assert.equal(g.story.hear(), null);
    const [lamp, ...more] = props(g, 'Canh cổng'), gate = gateOf(g);
    assert.ok(lamp && !more.length, `hạt ${seed}: phải có đúng một đèn canh`);
    assert.ok(gap(lamp, gate) <= 10, `hạt ${seed}: đèn cách cổng ${gap(lamp, gate)}`);
    const end = findPath(g.dungeon, g.player.x, g.player.z, lamp.x, lamp.z).at(-1);
    assert.ok(end && gap(end, lamp) < 2, `hạt ${seed}: không tới được đèn`);
    startWatch(g);
    assert.equal(lampOn(g), false, 'đang canh thì đèn không bấm được nữa');
    nextWave(g, 1);
  }
});

test('AC-3: đúng ba đợt, dọn hết đợt này mới sang đợt sau', async () => {
  const g = await makeGame();
  startWatch(g);
  for (let wave = 1; wave <= 3; wave++) {
    nextWave(g);
    const [last] = thin(g, 5, 1);
    run(g, 12);
    assert.deepEqual([alive(g).length, alive(g)[0] === last], [1, true], `đợt ${wave}: còn một con thì đợt sau chưa ra`);
    slay(g, last);
  }
  assert.equal(run(g, 90, () => alive(g).length > 0), false, 'không có đợt thứ tư');
  assert.equal(g.story.have, 1);
});

test('AC-3: đi thẳng tới cổng và gõ, không ra đòn dù người chơi đứng cạnh hay đứng tận mép tầm canh', async () => {
  for (const [seed, r] of [[7, 4], [26, 2], [7, 19], [88, 19]]) {
    const g = await makeGame({ seed });
    startWatch(g);
    beside(g, r);
    const three = thin(g, 5, 3);
    assert.ok(run(g, 25, () => three.every((m) => gap(m, gateOf(g)) <= KNOCK)), `hạt ${seed}, đứng cách ${r}: có con chưa tới cổng, còn cách ${three.map((m) => gap(m, gateOf(g)).toFixed(1))}`);
    run(g, 6);
    assert.deepEqual([g.hurts.length, three.filter((m) => m.target).length], [0, 0], `hạt ${seed}: chưa bị đánh mà đã đánh`);
    assert.equal(calmAt(g).length, 3, 'tới rồi thì ở lại gõ');
  }
});

test('AC-3: con quái ở xa người chơi vẫn đi tới cổng', async () => {
  let far = 0;
  for (const seed of SEEDS) {
    const g = await makeGame({ seed });
    startWatch(g);
    nextWave(g);
    const [m] = alive(g), gate = gateOf(g);
    // Người chơi trong tầm canh, con quái ở chỗ nó có thể trồi lên: chọn cặp chỗ xa nhau nhất của bản đồ.
    const ring = (r) => Array.from({ length: 72 }, (_, i) => ({ x: gate.x + Math.sin((i * Math.PI) / 36) * r, z: gate.z + Math.cos((i * Math.PI) / 36) * r }))
      .filter((o) => canStand(g.dungeon, o.x, o.z, 0.8) && findPath(g.dungeon, o.x, o.z, gate.x, gate.z).length);
    const rise = ring(17), [at, from] = ring(19).flatMap((a) => rise.map((b) => [a, b])).reduce((a, b) => (gap(...b) > gap(...a) ? b : a));
    g.player.place(at.x, at.z);
    m.place(from.x, from.z);
    if (gap(at, from) > 25) far++;
    assert.ok(run(g, 25, () => { for (const o of alive(g)) if (o !== m) slay(g, o); return gap(m, gate) <= KNOCK; }), `hạt ${seed}: còn cách cổng ${gap(m, gate).toFixed(1)}`);
  }
  assert.ok(far > 0, 'phải thử được ít nhất một ca con quái ở xa hẳn');
});

test('AC-3: đánh một con thì chỉ con đó đánh trả, người chơi đánh hay lính đánh đều vậy', async () => {
  for (const who of ['người chơi', 'lính']) {
    const g = await makeGame({ soldiers: true }), hit = new Set();
    startWatch(g);
    beside(g, 5);
    const three = thin(g, 5, 3);
    assert.ok(run(g, 25, () => calmAt(g).length === 3));
    const foe = three[0];
    for (const m of three) m.hp = m.maxHp = 1e6;
    const { hitEnemy } = g.combat;
    g.combat.hitEnemy = function spied(m, ...rest) { hit.add(m); return hitEnemy.call(this, m, ...rest); };
    let by = g.player;
    if (who === 'lính') {
      by = g.minions.summon('skeleton', foe.x, foe.z + 1, { life: 60 });
      assert.ok(by, 'phải có lính để thử');
    }
    g.combat.hitEnemy(foe, by, 0.01);
    is(foe.target, by, `${who}: con bị đánh phải quay lại`);
    run(g, 6, () => { for (const m of three) assert.ok(!m.target || hit.has(m), `${who}: con chưa bị đánh cũng quay sang đánh`); });
    assert.ok(g.hurts.some(({ foe: m }) => m === foe), `${who}: con bị đánh phải ra đòn`);
    if (who === 'người chơi') assert.equal(calmAt(g).length, 2, 'hai con kia vẫn gõ cổng');
  }
});

test('AC-4: thua một đợt thì quái bị dẹp, có lời báo, chơi lại đúng đợt ấy', async () => {
  const g = await makeGame();
  startWatch(g);
  nextWave(g);
  winWave(g);
  nextWave(g);
  const told = g.notes.length;
  beside(g);
  assert.ok(run(g, 40, () => !alive(g).length), 'đợt hai không ai cản mà không thua');
  assert.ok(g.notes.length > told, 'thua đợt phải có lời báo');
  assert.equal(g.events.current?.kind, 'scene', 'thua một đợt chưa phải hỏng cảnh');
  for (const wave of [2, 3]) { nextWave(g); assert.match(g.story.line, new RegExp(`\\b${wave}\\b`), 'dòng việc chính phải ghi đúng đợt'); winWave(g); }
  lieDown(g);
  assert.equal(g.story.have, 1, 'đợt một đã thắng thì không phải đánh lại');
});

test('AC-5: sạch đợt ba thì mẹ Gorrim tới gõ cửa, nói một câu rồi nằm xuống, không ai đánh được bà', async () => {
  const g = await makeGame();
  startWatch(g);
  threeWaves(g);
  const from = g.time, hits = [];
  g.combat.sweep(g.player, { type: 'circle', x: g.player.x, z: g.player.z, radius: 99 }, 1);
  assert.ok(run(g, 90, () => {
    assert.equal(alive(g).length + g.enemyList.length, 0, 'bà không nằm trong danh sách địch');
    hits.push(g.combat.sweep(g.player, { type: 'circle', x: gateOf(g).x, z: gateOf(g).z, radius: 30 }, 1));
    if (!g.says.length) assert.equal(g.story.have, 0, 'chưa nói xong thì chưa xong');
    return !g.events.current;
  }), 'cảnh không kết thúc');
  assert.ok(hits.every((n) => n === 0));
  const lines = g.says.filter((s) => s.text);
  assert.equal(lines.length, 1);
  assert.ok(lines[0].at - from > 1, 'bà phải đi tới cổng rồi mới nói');
  assert.deepEqual([g.story.have, g.hurts.length], [1, 0]);
});

test('AC-11: chết hoặc rời Hoang Dã lúc nào cũng canh lại từ đợt một, kể cả khi chỉ còn chờ mẹ Gorrim', async () => {
  const stages = {
    'giữa đợt một': (g) => nextWave(g),
    'nghỉ sau đợt một': (g) => { nextWave(g); winWave(g); run(g, 1); },
    'giữa đợt hai': (g) => { nextWave(g); winWave(g); nextWave(g); },
    'chờ mẹ Gorrim': (g) => { threeWaves(g); run(g, 2); },
  };
  const leave = { chết: (g) => perish(g), 'chết, lâu mới hồi sinh': (g) => perish(g, 40), 'về thành': (g) => { g.zones.enter('town'); run(g, 0.2); }, 'sang Đầm Lầy': (g) => { g.zones.enter('swamp', 'gate'); run(g, 0.2); } };
  for (const [stage, reach] of Object.entries(stages)) for (const [how, go] of Object.entries(leave)) {
    const g = await makeGame(), what = `${how}, ${stage}`;
    startWatch(g);
    reach(g);
    const old = alive(g);
    go(g);
    is(g.events.current, null, what);
    assert.ok(old.every((m) => !m.alive || !g.monsters.active.includes(m)), `${what}: quái của cảnh phải biến mất`);
    run(g, 20);
    assert.equal(g.story.have, 0, `${what}: cảnh bỏ dở mà vẫn xong`);
    g.zones.enter('wild');
    assert.equal(alive(g).length, 0, what);
    assert.ok(lampOn(g), `${what}: đèn canh phải bấm lại được`);
    startWatch(g);
    threeWaves(g);
    assert.equal(g.story.have, 0, what);
    lieDown(g);
    assert.equal(g.story.have, 1, what);
  }
});

test('AC-11: dẹp quái của cảnh thì chừa bầy quái thường của Hoang Dã', async () => {
  const g = await makeGame({ keepPacks: true });
  g.zones.enter('wild');
  const pack = alive(g).filter((m) => gap(m, gateOf(g)) > 40);
  assert.ok(pack.length > 20);
  startWatch(g);
  run(g, 4);
  g.zones.enter('town');
  run(g, 0.2);
  assert.ok(pack.every((m) => m.alive && g.monsters.active.includes(m)));
});

test('AC-23: dưới cấp 5 mỗi đợt đúng 5 con, từ cấp 5 đúng 9 con, tính theo cấp lúc đợt bắt đầu; toàn Xác Sống cấp thấp nhất', async () => {
  for (const depth of [1, 3]) {
    const g = await makeGame({ level: 4, depth });
    startWatch(g);
    const lowest = Math.min(...g.dungeon.rooms.filter((r) => r.kind === 'normal').map((r) => r.level)), sizes = [];
    // Đợt một bắt đầu ở cấp 4, lên cấp 5 giữa đợt; hai đợt sau tính theo cấp mới.
    for (let wave = 1; wave <= 3; wave++) {
      nextWave(g);
      let n = 0, quiet = 0;
      const fresh = births(g), count = () => {
        for (const m of fresh()) {
          n++;
          quiet = 0;
          assert.deepEqual([m.type, m.elite], ['ghoul', false]);
          assert.ok(m.level > 0 && m.level <= lowest + 1e-6, `cấp quái ${m.level}, thấp nhất của vùng ${lowest}`);
          slay(g, m);
        }
        g.player.level = 5;
        return (quiet += STEP) > 2.5; // quái ra cách nhau 1,5 giây, lặng lâu hơn thế là hết đợt
      };
      count();
      run(g, 40, count);
      sizes.push(n);
    }
    assert.deepEqual(sizes, [5, 9, 9], `vòng ${depth}`);
  }
});

test('AC-26: thua khi 4 trong 5 con hay 6 trong 9 con cùng gõ, thiếu một con thì chưa', async () => {
  for (const [level, size, limit] of [[1, 5, 4], [4, 5, 4], [5, 9, 6]]) for (const [keep, lost] of [[limit - 1, false], [limit, true]]) {
    const g = await makeGame({ level });
    startWatch(g);
    beside(g, 8);
    let most = 0;
    const kept = thin(g, size, keep), wiped = run(g, 25, () => { most = Math.max(most, calmAt(g).length); return !alive(g).length; });
    assert.equal(wiped, lost, `cấp ${level}: ${keep} trên ${size} con cùng gõ`);
    if (!lost) assert.deepEqual([most, kept.every((m) => m.alive)], [keep, true], `cấp ${level}`);
  }
});

test('AC-26: con đang đánh nhau không tính là đang gõ', async () => {
  const g = await makeGame();
  startWatch(g);
  beside(g, 2.5);
  const four = thin(g, 5, 4), busy = four.at(-1);
  Object.assign(busy, { hp: 1e6, maxHp: 1e6 });
  g.combat.hitEnemy(busy, g.player, 0.01);
  assert.equal(run(g, 25, () => alive(g).length < 4), false, 'ba con gõ, một con đánh nhau thì chưa thua');
  assert.equal(calmAt(g).length, 3);
  assert.ok(busy.target);
});

test('AC-32: nghỉ đúng 4 giây rồi mới vào đợt kế, thua hay thắng cũng vậy', async () => {
  const g = await makeGame();
  startWatch(g);
  for (const wave of [1, 2]) {
    nextWave(g);
    winWave(g);
    near(nextWave(g), 4, STEP * 3, `thắng đợt ${wave}`);
  }
  beside(g);
  assert.ok(run(g, 40, () => !alive(g).length), 'phải thua đợt ba');
  near(nextWave(g), 4, STEP * 3, 'thua đợt ba');
});

test('AC-33: đang có sự kiện hay Đêm Huyết Nguyệt thì đèn canh báo đợi, sự kiện kia giữ nguyên', async () => {
  for (const kind of ['chest', 'horde', 'moon']) {
    const g = await makeGame({ level: 6, zone: 'wild' });
    if (kind === 'moon') g.moon.start();
    else g.events.start(kind);
    const event = g.events.current, told = g.notes.length;
    assert.equal(event.kind, kind);
    touch(g, 'Canh cổng');
    run(g, 1);
    is(g.events.current, event, kind);
    assert.ok(g.notes.length > told, `${kind}: phải có lời báo đợi`);
    assert.ok(lampOn(g), `${kind}: xong sự kiện thì vẫn bấm lại được`);
    g.events.clear();
    run(g, 0.2);
    startWatch(g);
  }
});

test('AC-36: đi quá 20 đơn vị thì được gọi về, đủ 5 giây liền thì bỏ canh', async () => {
  const reach = { 'giữa đợt': (g) => nextWave(g), 'lúc nghỉ': (g) => { nextWave(g); winWave(g); } };
  for (const [stage, go] of Object.entries(reach)) {
    const g = await makeGame();
    startWatch(g);
    go(g);
    const told = g.notes.length;
    beside(g, 21);
    run(g, 0.3);
    assert.ok(g.notes.length > told, `${stage}: phải có lời gọi về`);
    run(g, 4.4);
    assert.equal(g.events.current?.kind, 'scene', `${stage}: chưa đủ 5 giây`);
    run(g, 0.5);
    is(g.events.current, null, `${stage}: đủ 5 giây`);
    assert.equal(alive(g).length, 0, stage);
    assert.ok(lampOn(g), stage);
    g.player.level = 4; // dưới cấp 4 ở chương I thì chưa có chuyện bất ngờ
    g.events.clock = 0.5;
    run(g, 1);
    assert.ok(g.events.current && g.events.current.kind !== 'scene', `${stage}: sự kiện ngoài trời phải chạy lại`);
    g.events.clear();
    startWatch(g);
    threeWaves(g);
    lieDown(g);
    assert.equal(g.story.have, 1, stage);
  }
});

test('AC-36: về kịp thì đánh tiếp, đồng hồ đếm lại từ đầu; trong tầm 20 thì không sao', async () => {
  const g = await makeGame();
  startWatch(g);
  nextWave(g);
  winWave(g);
  nextWave(g);
  for (let i = 0; i < 3; i++) {
    beside(g, 21);
    run(g, 4);
    beside(g, 19);
    for (const m of alive(g).slice(1)) slay(g, m); // khỏi thua đợt trong lúc thử
    run(g, 1);
    assert.equal(g.events.current?.kind, 'scene', `lần ${i + 1}`);
  }
  const far = await makeGame();
  startWatch(far);
  nextWave(far);
  beside(far, 19.5);
  thin(far, 5, 1);
  run(far, 12);
  assert.equal(far.events.current?.kind, 'scene');
});

test('AC-36: sạch đợt ba rồi thì đi xa không làm hỏng cảnh', async () => {
  const g = await makeGame();
  startWatch(g);
  threeWaves(g);
  beside(g, 30);
  lieDown(g);
  assert.equal(g.story.have, 1);
});

test('AC-39: chiêu khiêu khích của Man Tộc và Amazon làm quái gõ cổng đánh trả và thôi gõ', async () => {
  for (const cls of ['barbarian', 'amazon']) {
    const g = await makeGame({ cls, soldiers: true }), p = g.player;
    startWatch(g);
    beside(g, 5);
    const three = thin(g, 5, 3);
    assert.ok(run(g, 25, () => calmAt(g).length === 3));
    for (const m of three) m.hp = m.maxHp = 1e6;
    let bait = p;
    if (cls === 'amazon') bait = g.minions.summon('decoy', p.x, p.z, { life: 60 });
    assert.ok(bait, cls);
    // Hai chiêu không gây đòn lên con quái mà trỏ thẳng mục tiêu của nó sang người khiêu khích.
    const taunted = three[0];
    taunted.target = bait;
    assert.equal(calmAt(g).length, 2, `${cls}: con bị khiêu khích thôi gõ`);
    assert.ok(run(g, 8, () => g.hurts.some(({ foe }) => foe === taunted)), `${cls}: con bị khiêu khích phải ra đòn`);
    assert.ok(three.slice(1).every((m) => !m.target), `${cls}: con khác vẫn gõ cổng`);
  }
});

test('AC-39: con bị khiêu khích không được cộng vào ngưỡng thua', async () => {
  const g = await makeGame();
  startWatch(g);
  beside(g, 2.5);
  const four = thin(g, 5, 4);
  assert.equal(run(g, 25, () => { four[3].target = g.player; return alive(g).length < 4; }), false);
  assert.equal(calmAt(g).length, 3);
});

test('AC-42: quái trồi lên từng con, cách nhau 1,5 giây, cách cổng 14 đến 18 đơn vị', async () => {
  for (const [seed, level, size] of [[7, 1, 5], [26, 9, 9], [1234, 9, 9]]) {
    const g = await makeGame({ seed, level }), at = [], fresh = births(g);
    startWatch(g);
    run(g, 30, () => {
      const list = fresh();
      assert.ok(list.length <= 1, 'mỗi lần một con');
      for (const m of list) {
        const l = gap(m, gateOf(g));
        assert.ok(l >= 13.7 && l <= 18.3, `trồi lên cách cổng ${l}`);
        at.push(g.time);
        slay(g, m);
      }
      return at.length === size;
    });
    assert.equal(at.length, size);
    for (let i = 1; i < size; i++) near(at[i] - at[i - 1], 1.5, STEP * 2, `con thứ ${i + 1}`);
  }
});

test('AC-44: quái giữ cổng cho kinh nghiệm và đồ như quái thường, kể cả đợt đánh lại; con bị dẹp thì không cho gì', async () => {
  const g = await makeGame();
  const kill = (m) => { const xp = g.xp, n = g.looted.length; slay(g, m); assert.deepEqual([g.xp - xp, g.looted.length - n], [xpOf(m), 1]); assert.ok(xpOf(m) >= TYPES.ghoul.xp); };
  startWatch(g);
  nextWave(g);
  kill(alive(g)[0]);
  beside(g);
  const { xp } = g, n = g.looted.length, dead = g.deaths.length;
  assert.ok(run(g, 40, () => !alive(g).length), 'phải thua đợt');
  assert.deepEqual([g.xp, g.looted.length, g.deaths.length], [xp, n, dead], 'con bị dẹp không cho gì');
  nextWave(g);
  kill(alive(g)[0]);
});

test('AC-45: đang canh thì cổng thành chỉ báo, cảnh xong hoặc cảnh dừng thì vào được như thường', async () => {
  const stages = { 'giữa đợt': (g) => nextWave(g), 'lúc nghỉ': (g) => { nextWave(g); winWave(g); }, 'chờ mẹ Gorrim': (g) => { threeWaves(g); run(g, 1); } };
  for (const [stage, reach] of Object.entries(stages)) {
    const g = await makeGame();
    startWatch(g);
    reach(g);
    run(g, 1);
    const told = g.notes.length;
    press(g, gateOf(g));
    assert.equal(g.zones.id, 'wild', stage);
    assert.ok(g.notes.length > told, `${stage}: phải có lời báo`);
    assert.equal(g.events.current?.kind, 'scene', stage);
  }
  const done = await makeGame();
  guardAll(done);
  press(done, gateOf(done));
  assert.equal(done.zones.id, 'town', 'mẹ Gorrim nằm xuống rồi thì vào được');
  const quit = await makeGame();
  startWatch(quit);
  beside(quit, 21);
  run(quit, 6);
  press(quit, gateOf(quit));
  assert.equal(quit.zones.id, 'town', 'cảnh đã dừng thì vào được');
});

test('AC-45: tự mở cổng về thành hoặc tự bước qua lối khác thì vẫn rời vùng được', async () => {
  const home = await makeGame();
  startWatch(home);
  run(home, 1);
  home.actions.townPortal();
  assert.ok(run(home, 3, () => home.zones.id === 'town'));
  const other = await makeGame();
  startWatch(other);
  run(other, 1);
  press(other, other.gates.find((o) => o.to === 'den'));
  assert.equal(other.zones.id, 'den');
});

test('AC-45: đang canh thì tự đi không đưa ra khỏi Hoang Dã, dù đang theo dõi việc nào', async () => {
  const camp = { region: 'swamp', cx: 30, cz: 30 };
  const jobs = {
    'việc ở vùng khác': { id: 77, npc: 'seer', kind: 'hunt', goal: 1, have: 0, done: false, camp },
    'việc đã xong, về thành': { id: 77, npc: 'seer', kind: 'kill', goal: 1, have: 1, done: true },
  };
  for (const [what, job] of Object.entries(jobs)) {
    const g = await makeGame();
    g.quests.active = [job];
    startWatch(g);
    run(g, 1.2);
    g.guide.toggle(77);
    for (let i = 0; i < 4; i++) { run(g, 10); if (!g.guide.on) g.guide.toggle(77); }
    assert.equal(g.zones.id, 'wild', what);
  }
  // Tự đi vừa bắt đầu niệm cổng về thành thì người chơi bấm đèn: động tác ấy cũng phải thôi.
  const g = await makeGame({ zone: 'wild' });
  g.waypoints.open.add('abbey');
  g.quests.active = [{ ...jobs['việc ở vùng khác'], camp: { ...camp, region: 'frost' } }];
  run(g, 1.2);
  g.guide.toggle(77);
  assert.ok(run(g, 2, () => Boolean(g.player.act)), 'tự đi phải đang niệm cổng');
  startWatch(g);
  run(g, 3);
  assert.equal(g.zones.id, 'wild', 'động tác mở cổng do tự đi gọi cũng phải thôi');
});

test('AC-18: chương I chỉ đèn canh, con đang gõ rồi con gần nhất, cổng thành khi không còn con nào', async () => {
  const g = await makeGame(), stop = () => nextStop(g, 'story'), p = g.player;
  assert.deepEqual([stop().to, stop().region], ['wild', 'wild'], 'từ thành phải chỉ lối ra Hoang Dã');
  g.zones.enter('swamp');
  assert.equal(stop().to, 'wild', 'từ Đầm Lầy phải chỉ lối về Hoang Dã');
  g.zones.enter('wild');
  const [lamp] = props(g, 'Canh cổng'), idle = g.story.line;
  assert.ok(lamp, 'phải có đèn canh');
  assert.ok(gap(stop().at, lamp) < 0.1, 'chưa canh thì chỉ đèn canh');
  startWatch(g);
  nextWave(g);
  assert.notEqual(g.story.line, idle);
  assert.match(g.story.line, /\b1\b/);
  slay(g, alive(g)[0]);
  assert.ok(gap(stop().at, gateOf(g)) < 0.1, 'đợt chưa ra đủ mà không còn con nào thì chỉ cổng');
  winWave(g, 4);
  run(g, 0.2);
  assert.ok(gap(stop().at, gateOf(g)) < 0.1, 'đang nghỉ thì chỉ cổng');
  nextWave(g);
  assert.match(g.story.line, /\b2\b/);
  const [first, late] = thin(g, 5, 2);
  // Con tới trước đang gõ, con sau còn ở ngoài và gần người chơi hơn.
  assert.ok(run(g, 25, () => gap(first, gateOf(g)) <= 3));
  const out = away(g, gateOf(g), 12);
  late.place(out.x, out.z);
  p.place(out.x, out.z);
  is(stop().at, first, 'con đang gõ cổng trước');
  slay(g, first);
  is(stop().at, late, 'rồi con gần nhất');
  slay(g, late);
  nextWave(g);
  winWave(g);
  run(g, 1);
  assert.ok(gap(stop().at, gateOf(g)) < 0.1, 'chờ mẹ Gorrim thì chỉ cổng');
});

test('AC-37: tự đi dừng cạnh đèn canh và nhắc bấm F, không bấm hộ; bấm đèn thì theo dõi cảnh, tự đi tắt', async () => {
  const g = await makeGame({ zone: 'wild' }), camp = { region: 'swamp', cx: 30, cz: 30 }, [lamp] = props(g, 'Canh cổng');
  assert.ok(lamp, 'phải có đèn canh');
  run(g, 1.2);
  const far = away(g, lamp, 18);
  g.player.place(far.x, far.z);
  g.guide.toggle('story');
  assert.ok(g.guide.on);
  assert.ok(run(g, 30, () => !g.guide.on), 'tự đi không dừng');
  is(g.nearest, lamp, 'phải dừng trong tầm bấm F');
  is(g.events.current, null, 'không bấm hộ');
  assert.match(g.notes.at(-1), /\bF\b/);
  g.quests.active = [{ id: 77, npc: 'seer', kind: 'hunt', goal: 1, have: 0, done: false, camp }];
  g.guide.toggle(77);
  assert.deepEqual([g.guide.on, g.guide.job.id], [true, 77]);
  startWatch(g);
  assert.deepEqual([g.guide.on, g.guide.job], [false, 'story']);
});
