// Chơi thật từng việc phụ, từng ngả, trong ván giả: mỗi động tác mới đi đúng luật của nó, bản lưu cũ đi tiếp được tới lúc trả việc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { gap, is, makeGame, perish, run, settled, slay, STEP, wire } from './cr-001-world.js';
import { DEEDS } from '../src/rpg/deedsData.js';
import { nextStop, stopText } from '../src/rpg/guide.js';
import { canStand, findPath } from '../src/world/pathfinding.js';

const def = (id) => DEEDS.find((d) => d.id === id);
const picksOf = (d) => d.steps.find((s) => s.do === 'choose')?.options.map((o) => o.id) ?? [undefined];
const job = (g) => g.deeds.active[0];
const step = (g) => job(g)?.steps[job(g).at];
const cull = (g) => { for (const m of g.deeds.foes()) if (m !== job(g)?.run.foe) slay(g, m); };
const close = (g) => { for (let i = 0; i < 9 && g.closeTale; i++) { g.closeTale(); run(g, 0.1); } };
const tick = (g, s = STEP, each) => { close(g); return run(g, s, each); };
const thing = (g, spot) => g.zones.current.site.targets.filter((o) => o.kind === 'deed' && !o.used).sort((a, b) => gap(a, spot) - gap(b, spot))[0];
/** Đứng sát vật rồi bấm F như main.js, qua đúng luật `ready`. */
const poke = (g, spot) => { close(g); g.player.place(spot.x, spot.z); run(g, 0.1); const o = thing(g, spot); assert.ok(o && gap(o, spot) < 3, `${job(g).id}.${job(g).at}: không có vật để bấm`); g.actions.interact(o); };
/** Đi bộ tới đích theo đường đi thật. */
function walk(g, to, speed = 5, stop = () => false) {
  for (const n of findPath(g.dungeon, g.player.x, g.player.z, to.x, to.z)) {
    for (let i = 0; i < 4000 && gap(g.player, n) > 0.05; i++) {
      if (stop()) return true;
      const { player: p } = g, d = gap(p, n), k = Math.min(1, (speed * STEP) / d);
      p.place(p.x + (n.x - p.x) * k, p.z + (n.z - p.z) * k);
      tick(g);
    }
  }
  return stop();
}
const beats = (g) => { const { run: r } = job(g); return () => { cull(g); if (r.hold?.open) g.deeds.use(job(g), r.hold.i); return !r.hold; }; };

const PLAY = {
  gather(g, j) { g.deeds.collect(`deed:${j.key}`); },
  use(g, j, s) {
    const spots = g.deeds.spots(j), i = s.items ? s.items[j.run.hit.size].to : [...spots.keys()].find((k) => !j.run.hit.has(k));
    poke(g, spots[i]);
    if (s.beat) return tick(g, 60, beats(g));
    if (s.noise) { for (let k = 0; k < 40 && j.run.hold; k++) { g.player.place(spots[i].x, spots[i].z); tick(g, 60, () => !j.run.hold || j.run.hold.noise > 0.7); if (j.run.hold) { g.player.place(spots[i].x + 5, spots[i].z); tick(g, 1.6); } } return; }
    if (s.hold) tick(g, 30, () => { if (!s.still) cull(g); return !j.run.hold; });
  },
  slay(g, j, s) {
    const [at] = g.deeds.spots(j);
    g.player.place(at.x + 1, at.z);
    tick(g, 0.3);
    if (s.weak) assert.ok(tick(g, 40, () => j.run.hot), 'dụ không về được cạnh lò');
    slay(g, j.run.foe);
  },
  chase(g, j) {
    if (!j.run.foe?.alive) { const at = g.deeds.spots(j)[j.run.have]; g.player.place(at.x + 1, at.z); return tick(g, 0.3); }
    const { foe } = j.run;
    if (!j.run.flee) { g.player.place(foe.x + 1, foe.z); foe.hp -= foe.maxHp * 0.1; if (foe.hp <= 0) slay(g, foe); }
    tick(g, 0.5);
  },
  bear(g, j) {
    if (!g.deeds.held) poke(g, g.deeds.spots(j)[j.run.have]);
    walk(g, g.deeds.spots(j)[j.run.have + 1], 3.4, () => { cull(g); return j.done || g.deeds.held?.job !== j; });
    tick(g, 1);
  },
  trail(g, j) {
    poke(g, g.deeds.spots(j)[j.run.hit.size]);
    const { held } = g.deeds;
    for (const p of held.trace.pts) walk(g, p, 4, () => { cull(g); return g.deeds.held !== held; });
    is(g.deeds.held, null, 'đi đúng nét mà không xong');
  },
  moor(g, j) { return PLAY.guard(g, j); },
  guard(g, j) {
    const spots = g.deeds.spots(j);
    if (!g.deeds.held) poke(g, spots[0]);
    tick(g, 200, () => {
      cull(g);
      const h = g.deeds.held, i = h?.ropes?.findIndex((r) => !(r > 0.4));
      if (i >= 0 && j.run.hold == null && g.deeds.ready(j, i)) { g.player.place(spots[i].x, spots[i].z); g.deeds.use(j, i); }
      return !h;
    });
  },
  escort(g, j, s) {
    if (!g.deeds.held) { const at = g.deeds.stand(s.npc); g.player.place(at.x + 1, at.z); assert.ok(g.deeds.speak(s.npc), s.npc); }
    tick(g, 240, () => { cull(g); const w = g.deeds.held?.ward; if (w) g.player.place(w.x + 1, w.z); return !g.deeds.held; });
  },
  talk(g, j, s) { const at = g.deeds.stand(s.npc); g.player.place(at.x + 1, at.z); assert.ok(g.deeds.speak(s.npc)); },
  reach(g, j) { const [at] = g.deeds.spots(j); g.player.place(at.x, at.z); tick(g, 0.3); },
};
/** Chơi tới lúc trả được việc; `pick` là ngả sẽ chọn. */
function finish(g, id, pick) {
  g.tale.ask = (lines, options, npc, then) => then(pick);
  for (let turn = 0; g.deeds.state(id) !== 'ready'; turn++) {
    const j = job(g), s = step(g);
    assert.ok(turn < 160, `${id} kẹt ở bước ${j.at} ${s.do}`);
    if (g.zones.id !== s.region) g.zones.enter(s.region);
    tick(g, 0.2);
    if (!step(g) || step(g) !== s) continue;
    const stop = nextStop(g, id);
    assert.ok(stop && stopText(g, stop), `${id}.${j.at} ${s.do}: dẫn đường câm`);
    assert.ok(g.deeds.line(id).length < 100);
    if (s.do === 'choose') { const at = g.deeds.stand(s.npc); g.player.place(at.x + 1, at.z); assert.ok(g.deeds.speak(s.npc)); } else PLAY[s.do](g, j, s);
    close(g);
  }
}
const begin = async (id, opts = {}) => { const d = def(id), g = await makeGame({ chapter: 'end', zone: d.region, level: 20, deeds: {}, ...opts }); assert.ok(g.deeds.accept(id).ok); run(g, 0.2); return g; };
/** Nhảy tới bước đầu tiên hợp `test`. */
async function jump(id, test, pick) {
  const g = await begin(id), j = job(g);
  if (pick) g.deeds.choice[id] = pick;
  const w = wire(g);
  w.deeds.jobs = [[id, j.steps.findIndex(test)]];
  const o = await makeGame({ saved: w, deeds: {} });
  o.player.level = 20;
  o.zones.enter(step(o).region);
  run(o, 0.2);
  return o;
}

for (const d of DEEDS) for (const pick of picksOf(d)) test(`chơi hết việc «${d.name}»${pick ? `, ngả ${pick}` : ''}`, async () => {
  const g = await begin(d.id);
  finish(g, d.id, pick);
  assert.equal(g.deeds.held, null);
  assert.equal(g.deeds.choice[d.id], pick);
  const said = g.deeds.heard(d);
  assert.ok(said.length && said.every((l) => typeof (Array.isArray(l) ? l[1] : l) === 'string'), d.id);
});

// Số bước và nửa bước của từng việc trước lần xếp lại này.
const OLD = { latehome: 3, rings: 3, fifteenth: 3, stakes: 3, mould: 3, waterline: 3, emptyslot: 3, readnames: 3, rope: 3, relief: 3, boat: 3, letters: 3, lastround: 4, teacher: 3, nobody: 4 };
for (const d of DEEDS) test(`bản lưu cũ đang giữa việc «${d.name}» chơi tiếp tới lúc trả`, async () => {
  const base = await begin(d.id), picks = picksOf(d);
  for (let i = 0; i <= OLD[d.id]; i++) for (const pick of i < OLD[d.id] ? [picks[i % picks.length]] : picks) for (const half of i < OLD[d.id] ? [undefined, { hit: [0, 1], have: 2, wave: 2 }] : [undefined]) {
    const w = wire(base);
    delete w.deeds.cut;
    w.deeds.jobs = [[d.id, i, ...(half ? [half] : [])]];
    if (i === OLD[d.id] && pick) w.deeds.choice = { [d.id]: pick };
    const g = await makeGame({ saved: w, deeds: {} });
    if (i === OLD[d.id]) { assert.equal(g.deeds.state(d.id), 'ready', `${d.id} đã xong thì vẫn là xong`); continue; }
    const again = wire(g);
    assert.equal(again.deeds.cut, 2);
    assert.equal((await makeGame({ saved: again, deeds: {} })).deeds.active[0].at, job(g).at, 'lưu lại rồi mở nữa thì không dời thêm');
    finish(g, d.id, pick);
  }
});

test('thưởng của ngả đã chọn chỉ tới khi làm xong phần việc của ngả ấy, và chỉ một lần', async () => {
  const g = await jump('stakes', (s) => s.do === 'choose'), { gold } = g.player;
  finish(g, 'stakes', 'stay');
  assert.equal(g.player.gold - gold, 320);
  const o = await makeGame({ saved: wire(g), deeds: {} });
  run(o, 0.5);
  assert.deepEqual([o.deeds.state('stakes'), o.player.gold], ['ready', g.player.gold]);
});

test('đèn sống: trúng đòn thì tắt, chạy không thắp lại được, đứng yên một nhịp thì cháy; tắt thì không qua cọc', async () => {
  const g = await jump('latehome', (s) => s.do === 'bear'), j = job(g), { player: p } = g, spots = g.deeds.spots(j);
  poke(g, spots[0]);
  const h = g.deeds.held;
  p.lastHit = g.time;
  run(g, 0.1);
  assert.ok(h.out && /tắt/.test(g.deeds.line('latehome')));
  p.place(spots[1].x, spots[1].z);
  run(g, 0.1);
  assert.equal(j.run.have, 0);
  assert.ok(run(g, 4, () => !h.out), 'đứng yên phải cháy lại');
  tick(g, 0.2);
  assert.equal(j.run.have, 1);
});

test('bao bột: mỗi đòn đổ một phần, đổ hết thì về lấy bao khác', async () => {
  const g = await jump('rings', (s) => s.load, 'give'), j = job(g), { player: p } = g;
  poke(g, g.deeds.spots(j)[0]);
  for (let left = 6; left >= 0; left--) { run(g, 1.2); p.lastHit = g.time; run(g, 0.1); if (left) assert.equal(g.deeds.held.rest, left); }
  assert.deepEqual([g.deeds.held, j.run.have], [null, 0]);
});

test('kéo thuyền: đi chậm, trúng đòn tuột dây, bấm F ở thuyền thì kéo tiếp', async () => {
  const g = await jump('boat', (s) => s.heavy), j = job(g), { player: p } = g, fast = p.pace;
  poke(g, g.deeds.spots(j)[0]);
  run(g, 0.2);
  assert.ok(p.pace < fast * 0.75);
  p.lastHit = g.time;
  run(g, 0.2);
  const { down } = g.deeds.held;
  assert.ok(down);
  poke(g, down);
  assert.equal(g.deeds.held.down, null);
});

test('lần theo sáp: bước lệch thì lún rồi bị kéo về giọt gần nhất; đi đúng thì không sao', async () => {
  const g = await jump('stakes', (s) => s.do === 'trail'), j = job(g), { player: p } = g;
  poke(g, g.deeds.spots(j)[0]);
  const { pts } = g.deeds.held.trace;
  for (const q of pts.slice(0, 4)) walk(g, q, 4);
  const { at } = g.deeds.held.trace, a = pts[at], b = pts[at + 1], l = gap(a, b);
  p.place(a.x - ((b.z - a.z) / l) * 3, a.z + ((b.x - a.x) / l) * 3);
  assert.ok(run(g, 2, () => gap(p, a) < 0.5), 'phải bị kéo về');
  assert.ok(g.notes.some((n) => /Bùn kéo/.test(n)));
});

test('tự đi theo giọt sáp: tới sát từng giọt nên hết nét, không đứng chôn chân ở giọt đầu', async () => {
  const g = await jump('stakes', (s) => s.do === 'trail'), j = job(g);
  poke(g, g.deeds.spots(j)[0]);
  const { held } = g.deeds;
  g.guide.id = 'stakes';
  g.guide.start();
  assert.ok(run(g, 60, () => { cull(g); if (!g.guide.on && g.deeds.held === held) g.guide.start(); return g.deeds.held !== held; }), `kẹt ở giọt ${held.trace.at}/${held.trace.pts.length}`);
  assert.ok(!g.notes.some((n) => /Không đi tiếp được/.test(n)));
});

test('ba lửa: ngọn thắp sớm quá thì tắt, đủ ba ngọn cùng cháy mới qua', async () => {
  const g = await jump('relief', (s) => s.last), j = job(g), spots = g.deeds.spots(j);
  const light = (i) => { poke(g, spots[i]); run(g, 4, () => { cull(g); return !j.run.hold; }); close(g); };
  light(0);
  assert.equal(j.run.hit.size, 1);
  g.player.place(spots[2].x, spots[2].z);
  assert.ok(run(g, 30, () => { cull(g); return !j.run.hit.size; }), 'tuyết phải dập được');
  for (const i of [0, 1, 2]) light(i);
  run(g, 0.2);
  assert.notEqual(j.at, 0);
  assert.ok(gap(spots[0], spots[1]) / 5 + gap(spots[1], spots[2]) / 5 < 12, 'ba đống phải chạy kịp');
});

test('chôn trộm: đào liền một mạch thì mộ dậy, bước ra cho đất lặng thì không', async () => {
  const g = await jump('rings', (s) => s.noise, 'bury'), j = job(g), [at] = g.deeds.spots(j);
  poke(g, at);
  assert.ok(run(g, 4, () => g.deeds.foes().length > 0));
  const o = await jump('rings', (s) => s.noise, 'bury');
  PLAY.use(o, job(o), step(o));
  assert.ok(job(o).run.hit.size === 1 && !o.notes.some((n) => /Mộ nghe thấy/.test(n)));
});

test('giả bù nhìn: đứng im thì bầy chỉ đi quanh, nhúc nhích thì chúng nhào tới và phải gõ lại', async () => {
  const g = await jump('nobody', (s) => s.still), j = job(g), [at] = g.deeds.spots(j);
  poke(g, at);
  const passer = g.monsters.spawn('ghoul', at.x + 5, at.z, { scene: true, level: 1 }, 1);
  passer.target = g.player;
  run(g, 1); // nhát đã vung trước lúc gõ kẻng thì vẫn rơi xuống
  g.hurts.length = 0;
  run(g, 3);
  assert.deepEqual([Boolean(passer.target), g.hurts.length], [false, 0], 'kẻ qua đường không được đánh người đang đứng im');
  assert.ok(g.deeds.foes().length === 9 && g.deeds.foes().every((m) => m.target !== g.player));
  walk(g, { x: at.x + 1.5, z: at.z });
  assert.equal(j.run.hold, null);
  run(g, 0.3);
  assert.ok(g.deeds.foes().some((m) => m.target === g.player));
});

test('bấm nhịp: bấm sớm thì lùi một nhịp, rót tràn cũng lùi, bấm đúng thì tiến', async () => {
  const g = await jump('lastround', (s) => s.beat), j = job(g), { run: r } = j;
  poke(g, g.deeds.spots(j)[0]);
  const hit = () => { run(g, 5, () => r.hold.open); g.deeds.use(j, 0); };
  hit(); hit();
  assert.equal(r.have, 2);
  run(g, 0.4);
  g.deeds.use(j, 0);
  assert.equal(r.have, 1);
  run(g, 3, () => r.have === 0);
  assert.equal(r.have, 0, 'để quá là tràn');
});

test('ghép vần: đặt sai ngăn thì không tính, sai lần nữa thì có kẻ tới', async () => {
  const g = await begin('emptyslot'), o = await jump('emptyslot', (s) => s.items), j = job(o), spots = o.deeds.spots(j);
  assert.ok(g);
  for (const n of [0, 5]) { poke(o, spots[2]); assert.deepEqual([j.run.hit.size, o.deeds.foes().length], [0, n]); }
});

test('Brask: xa lò thì chém không thủng, sát lò thì thủng', async () => {
  const g = await jump('mould', (s) => s.weak), j = job(g), [at] = g.deeds.spots(j);
  assert.deepEqual(g.deeds.places.steps['mould:2'], [at], 'lò dụ Brask và lò phải giữ là một');
  g.player.place(at.x, at.z);
  run(g, 0.3);
  const { foe } = j.run;
  foe.target = g.player;
  run(g, 0.2);
  assert.ok(!j.run.hot && foe.invulnerable && g.combat.hitEnemy(foe, g.player, 50) === 0);
  assert.ok(run(g, 30, () => j.run.hot) && !foe.invulnerable);
});

test('hệ quả đổi cách chơi: đuổi Mosk thì giá lên, giữ Mosk thì có lối cọc, Wulf còn gác thì tỉnh dậy trên đèo', async () => {
  const at = async (id, pick, zone) => { const g = await makeGame({ chapter: 'end', zone, deeds: {} }); g.deeds.closed.push(id); g.deeds.choice[id] = pick; g.deeds.rev++; run(g, 0.5); return g; };
  const plain = await makeGame({ chapter: 'end', zone: 'swamp', deeds: {} }), dear = await at('stakes', 'exile', 'swamp');
  run(plain, 0.3);
  assert.ok(dear.shop.potionCost > plain.shop.potionCost);
  const g = await at('stakes', 'stay', 'swamp'), ends = g.zones.current.site.targets.filter((o) => /Lối cọc/.test(o.name));
  assert.equal(ends.length, 2);
  g.player.place(ends[0].x + 1.5, ends[0].z);
  ends[0].use();
  assert.ok(gap(g.player, ends[1]) < 5);
  const w = await at('relief', 'none', 'frost');
  w.player.die();
  run(w, 0.5);
  w.revive();
  assert.equal(w.zones.id, 'frost');
  assert.ok(gap(w.player, w.deeds.stand('wulf')) < 6);
  perish(await at('relief', 'came', 'frost'));
});

test('quầy lậu của Pell bán nửa giá, thiếu tiền thì không mất đồng nào', async () => {
  const g = await makeGame({ chapter: 'end', zone: 'wild', deeds: {} }), { player: p } = g;
  g.deeds.closed.push('rings');
  g.deeds.choice.rings = 'give';
  g.deeds.rev++;
  run(g, 0.3);
  g.tale.ask = (lines, options, npc, then) => then('ring');
  const stall = g.zones.current.site.targets.find((o) => o.name === 'Quầy lậu của Pell'), cost = Math.ceil(g.shop.gambleCost('ring', g.zones.depth) / 2);
  p.gold = 0;
  stall.use();
  assert.equal(p.gold, 0);
  p.gold = cost;
  const n = p.inventory.bag.filter(Boolean).length;
  stall.use();
  assert.deepEqual([p.gold, p.inventory.bag.filter(Boolean).length], [0, n + 1]);
});

test('đổi vùng giữa lúc mang hay đang viết thì buông, quay lại làm tiếp', async () => {
  for (const [id, like, pick] of [['boat', 'bear'], ['teacher', 'trail'], ['relief', 'bear', 'came']]) {
    const g = await jump(id, (s) => s.do === like, pick), { id: zone } = g.zones;
    poke(g, g.deeds.spots(job(g))[0]);
    assert.ok(g.deeds.held);
    g.zones.enter('town');
    run(g, 0.3);
    assert.equal(g.deeds.held, null);
    g.zones.enter(zone);
    finish(g, id, pick ?? picksOf(def(id))[0]);
  }
});

test('chữ viết và cụm lửa luôn nằm trên bãi trống: nét nào cũng đứng được, chạy vòng kịp giờ', async () => {
  for (const seed of [5, 7, 21, 99]) {
    const g = await makeGame({ chapter: 'end', zone: 'coral', seed, deeds: {} });
    g.deeds.accept('teacher');
    const j = job(g);
    g.deeds.choice.teacher = 'silent';
    for (const i of [1, 4]) for (const k of def('teacher').steps[i].glyphs.keys()) {
      j.at = i;
      run(g, 0.1);
      const at = g.deeds.spots(j)[k];
      g.player.place(at.x, at.z);
      g.deeds.use(j, k);
      const { pts } = g.deeds.held.trace;
      assert.ok(pts.every((p, i) => canStand(g.dungeon, p.x, p.z, 0.5) && (!i || gap(p, pts[i - 1]) < 1.6)), `hạt ${seed}, chữ ${k}`);
      g.deeds.drop();
    }
    for (const [id, i] of [['relief', 0], ['nobody', 4]]) {
      const s = def(id).steps[i];
      g.zones.enter(s.region);
      const [a, b, c] = g.deeds.places.steps[`${id}:${i}`], [short, long] = [gap(a, b), gap(b, c), gap(a, c)].sort((x, y) => x - y);
      assert.ok((short + long) / 4.5 + 2 * s.hold < s.last, `hạt ${seed}: ${id} chạy không kịp`);
    }
  }
});

test('áp giải tới đầu vùng đi trọn được cả khi boss của vùng còn đứng đó', async () => {
  for (const seed of [5, 99]) for (const [id, pick] of [['stakes', 'exile'], ['letters', 'tell']]) {
    const g = await begin(id, { seed }), j = job(g);
    g.deeds.choice[id] = pick;
    j.at = j.steps.findIndex((s) => s.do === 'escort');
    g.deeds.rev++;
    g.zones.enter(j.steps[j.at].region);
    await settled(g);
    assert.ok(g.bosses.here?.alive, `${id}: ca này cần có boss`);
    finish(g, id, pick);
    assert.equal(g.deeds.state(id), 'ready');
  }
});
