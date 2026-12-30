import test from 'node:test';
import assert from 'node:assert/strict';
import { press } from './cr-002-dom.js';

const { REGIONS } = await import('../src/world/regions.js');
const { CHAPTERS } = await import('../src/rpg/story.js');
const { BOSS_IDS } = await import('../src/entities/worldBoss.js');
const { Waypoints } = await import('../src/rpg/waypoints.js');
const { chartArt, fogArt, H, labelBox, picture, pictureBox, PLACES, W } = await import('../src/ui/worldChart.js');
const { atlasOf, beside, byStone, cardOf, flagsOf, seenOf, WorldMap } = await import('../src/ui/worldMap.js');
const { toWorld } = await import('../src/world/dungeon.js');
const { actCard, ActWatch, placeSign } = await import('../src/ui/actCard.js');
const { ACT2, FATES } = await import('../src/rpg/story2.js');
const { plate, PLATE_IDS, setBeat } = await import('../src/ui/plates.js');

const IDS = Object.keys(REGIONS), NORTH = CHAPTERS.findIndex((c) => c.id === 'sleep') + 1;
function makeGame({ at = 'town', been = [], stones = [], story = {}, ...more } = {}) {
  const log = [], g = {
    log, running: true, paused: false, been: new Set(been), player: { alive: true, x: 0, z: 0 }, boss: { alive: true, engaged: false },
    zones: { id: at, depth: 1, records: { town: { memo: {} }, wild: { memo: {} }, crypt1: { memo: {} }, crypt3: { memo: {} } }, get inTown() { return this.id === 'town'; }, current: { map: { waypoint: null } } },
    actions: { travel: (...a) => log.push(a), renew: () => log.push('renew') }, audio: { play() {} }, input: { reset() {} },
    quests: { camps: [{ region: 'wild' }], active: [], board: {}, state: () => null }, story: { at: 0, chapter: null, pages: [], ...story }, feats: { n: {} }, rift: { best: 0 }, den: {}, ...more,
  };
  g.waypoints = new Waypoints(g);
  for (const id of stones) g.waypoints.unlock(id);
  g.ui = { panels: [] };
  return g;
}
const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

test('hải đồ: vùng nào cũng có chỗ và tranh, tranh không đè tranh, nhãn không đè nhãn hay tranh', () => {
  assert.deepEqual(Object.keys(PLACES).sort(), [...IDS].sort());
  for (const id of IDS) {
    for (const [what, box] of [['tranh', pictureBox(id)], ['nhãn', labelBox(id)]]) {
      assert.ok(box.x >= 26 && box.y >= 20 && box.x + box.w <= W - 26 && box.y + box.h <= H - 26, `${what} ${id} ra ngoài khung`);
      for (const o of IDS) if (o !== id) {
        assert.ok(apart(box, labelBox(o)), `${what} ${id} đè nhãn ${o}`);
        if (what === 'tranh') assert.ok(apart(box, pictureBox(o)), `tranh ${id} đè tranh ${o}`);
      }
    }
    assert.ok(picture(id).length > 4000, id);
  }
  for (const art of [chartArt(), fogArt(new Set(['town']), new Set(['wild'])), ...IDS.map(picture)]) {
    const svg = decodeURIComponent(art);
    assert.doesNotMatch(svg, /NaN|undefined|\[object/);
    // Ảnh SVG hỏng một thuộc tính là trắng cả tấm.
    for (const [tag] of svg.matchAll(/<\w[^>]*>/g)) { const names = [...tag.matchAll(/\s([\w:-]+)="/g)].map((m) => m[1]); assert.equal(new Set(names).size, names.length, tag.slice(0, 200)); }
  }
});

test('đã tới đâu: ván mới chỉ có thành, Hoang Dã và tầng 1 dựng sẵn không tính; bản lưu cũ suy ra đủ đường đi', () => {
  assert.deepEqual([...seenOf(makeGame())], ['town']);
  assert.deepEqual([...seenOf(makeGame({ stones: ['abbey'] }))], ['town', 'wild', 'swamp', 'ash', 'abbey']);
  assert.deepEqual([...seenOf(makeGame({ stones: ['crypt2'] }))], ['town', 'crypt1', 'crypt2']);
  assert.deepEqual([...seenOf(makeGame({ story: { pages: ['gate2'] } }))], ['town', 'wild', 'den']);
  assert.ok(seenOf(makeGame({ feats: { n: { 'boss:matron': 1 } } })).has('swamp'));
  assert.ok(!seenOf(makeGame({ feats: { n: { 'boss:matron': 1, 'rift:matron': 1 } } })).has('swamp')); // bóng trong Khe Nứt không tính
});

test('sương: kế bên thì loãng, xa thì kín, Hồi Hai đóng tới khi khép chương cuối hồi một', () => {
  const { state, seen, near } = atlasOf(makeGame({ been: ['wild', 'swamp', 'ash', 'abbey', 'frost'] }));
  assert.deepEqual([state.frost, state.icehall, state.salt, state.ferry], ['seen', 'near', 'shut', 'shut']);
  assert.equal(seen.length + near.length, IDS.filter((id) => ['seen', 'near'].includes(state[id])).length);
  assert.deepEqual([atlasOf(makeGame()).state.wild, atlasOf(makeGame()).state.swamp], ['near', 'far']);
  const open = atlasOf(makeGame({ been: ['frost'], story: { at: NORTH } })).state;
  assert.deepEqual([open.salt, open.harbor], ['near', 'far']);
  const thrown = atlasOf(makeGame({ at: 'coral' })).state; // vào thẳng bằng ?zone vẫn thấy chỗ đang đứng
  assert.deepEqual([thrown.coral, thrown.harbor, thrown.salt], ['seen', 'near', 'far']);
});

test('đường ngầm: chỉ hiện khi đã xuống một trong hai hầm nó nối, còn lại không vẽ đường nổi', () => {
  const lines = (...ids) => decodeURIComponent(fogArt(new Set(['town', ...ids]), new Set())).split('stroke-dasharray="9 8"').length - 1;
  assert.deepEqual([lines(), lines('mine'), lines('mine', 'bridal'), lines('icehall'), lines('sunken', 'foundry', 'bridal')], [0, 1, 1, 1, 3]);
});

test('thẻ vùng: đủ độ khó, quái, boss, hầm phụ, mảnh thư; nơi trong sương không lộ tên', () => {
  const g = makeGame({ at: 'swamp', been: ['wild', 'swamp'], story: { pages: ['births2'] }, feats: { n: { 'boss:matron': 1 } } });
  g.deeds = { defs: [{ id: 'x', name: 'Việc thử', region: 'swamp' }, { id: 'y', name: 'Việc khác', region: 'swamp' }], state: (id) => (id === 'x' ? 'offer' : 'locked'), active: [] };
  const rows = (id) => Object.fromEntries(cardOf(g, id).rows);
  assert.match(rows('swamp')['Độ khó'], /^\d+ đến \d+$/);
  assert.match(rows('swamp')['Kẻ giữ đất'], /Mẹ Đầm Lầy, đã từng hạ/);
  assert.match(rows('swamp')['Hầm phụ'], /Nhà Thờ Chìm \(chưa vào\)/);
  assert.equal(rows('swamp')['Mảnh thư'], '1 trên 2');
  const marks = () => cardOf(g, 'swamp').marks.map((m) => `${m.key} ${m.have}/${m.all}`);
  assert.deepEqual(marks(), ['stone 0/1', 'cave 0/1', 'boss 1/1', 'page 1/2']);
  g.waypoints.unlock('swamp');
  g.been.add('sunken');
  assert.equal(rows('sunken')['Kẻ giữ hầm'], 'chưa gặp');
  assert.doesNotMatch(rows('swamp')['Hầm phụ'], /Osmund/);
  g.feats.n['met:sunken'] = 1;
  assert.match(rows('swamp')['Hầm phụ'], /Osmund còn giữ/);
  g.feats.n['warden:sunken'] = 1;
  assert.match(rows('sunken')['Kẻ giữ hầm'], /Osmund.*đã từng hạ/);
  assert.deepEqual(marks(), ['stone 1/1', 'cave 1/1', 'boss 1/1', 'page 1/2']);
  assert.deepEqual(cardOf(g, 'ash').marks, []);
  assert.deepEqual(cardOf(g, 'swamp').jobs.map((j) => j.name), ['Việc thử']);
  assert.equal(rows('ash')['Lối tới'], 'từ Đầm Lầy Sương Độc');
  assert.equal(cardOf(g, 'frost').name, 'Chưa rõ');
  for (const id of IDS) cardOf(makeGame({ been: IDS }), id); // vùng nào cũng dựng được thẻ
  for (const id of IDS) if (REGIONS[id].lair && BOSS_IDS.includes(REGIONS[id].lair.boss)) assert.ok(cardOf(makeGame({ been: IDS }), id).rows.some(([k, v]) => k === 'Kẻ giữ đất' && !v.startsWith('undefined')), id);
});

test('phím mũi tên: tới được mọi vùng từ thành', () => {
  const seen = new Set(['town']);
  for (const id of seen) for (const d of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const to = beside(id, d); if (to) seen.add(to); }
  assert.deepEqual([...seen].sort(), [...IDS].sort());
  assert.equal(beside('town', [0, 1]), 'crypt1');
});

test('mở, chọn, đi, đóng: trụ đúng trạng thái, ngoài bãi thì dừng game, Esc trả lại', () => {
  const g = makeGame({ at: 'wild', been: ['wild', 'swamp'], stones: ['wild', 'swamp'] }), map = new WorldMap(g, document.body), { places, node } = map;
  map.open();
  assert.deepEqual([g.paused, node.classList.contains('on'), node.getAttribute('aria-modal')], [true, true, 'true']);
  assert.equal(places.wild.b.getAttribute('aria-current'), 'location');
  assert.deepEqual(IDS.filter((id) => places[id].b.classList.contains('open')), ['town', 'wild', 'swamp']);
  assert.ok(IDS.every((id) => places[id].b.hidden === (REGIONS[id].act === 2)));
  places.swamp.b.click(); // xa trụ: chỉ xem
  assert.deepEqual([g.log, map.isOpen, places.swamp.b.getAttribute('aria-disabled')], [[], true, 'true']);
  node.fire('keydown', { key: 'Escape', code: 'Escape' });
  assert.deepEqual([g.paused, map.isOpen, node.inert], [false, false, true]);

  g.zones.id = 'town';
  map.open();
  assert.equal(g.paused, false);
  assert.equal(places.swamp.b.getAttribute('aria-disabled'), 'false');
  places.ash.b.click();
  assert.equal(map.isOpen, true);
  places.swamp.b.click();
  assert.deepEqual([g.log, map.isOpen], [[['swamp', 'waypoint']], false]);
  press('KeyO'); // đang đóng thì phím này là việc của main.js
  assert.equal(map.isOpen, false);
});

test('cờ việc: lấy vùng cuối cùng phải tới, bỏ việc chưa rõ đi đâu', () => {
  const g = makeGame();
  g.deeds = { active: [{ id: 'a', def: { name: 'Việc A' } }, { id: 'b' }], def: (id) => ({ name: `Việc ${id.toUpperCase()}` }), line: () => 'dòng', stop: (id) => (id === 'a' ? { region: 'ash' } : null) };
  assert.deepEqual(flagsOf(g), [{ kind: 'deed', name: 'Việc A', line: 'dòng', region: 'ash' }]);
});

test('màn chuyển hồi khép đúng một lần; biển tên có tranh của vùng', () => {
  let n = 0;
  const m = actCard(document.body, 2, () => n++), { now } = performance;
  assert.match(m.textContent, /Hồi Hai.*Người Đưa Đò/s);
  m.click(); // phím dồn từ cảnh thoại chưa được khép
  assert.equal(n, 0);
  performance.now = () => now.call(performance) + 2000;
  m.click();
  m.click();
  performance.now = now;
  assert.deepEqual([n, m.isConnected], [1, false]);
  assert.match(placeSign(document.body, 'salt').textContent, /Đồng Muối Trắng/);
});

test('tranh ký ức Hồi Hai: đủ bảy chương, câu nào cũng có hình riêng, Sang Sông theo đúng kết cục', () => {
  for (const id of ['coins', 'lamp', 'hope', 'vorr', 'shoe', 'seat', 'crossing', 'coda-father', 'coda-ferry']) {
    assert.ok(PLATE_IDS.includes(id), id);
    const box = document.createElement('div');
    box.innerHTML = plate(id);
    const look = (beat, choice) => { setBeat(box, beat, choice); return box.querySelectorAll('[data-b], [data-x], [data-w]').map((n) => Number(n.classList.contains('off'))).join(''); };
    const lines = id.startsWith('coda-') ? FATES[id.slice(5)].coda.length : id === 'seat' ? 4 : ACT2.find((c) => c.id === id).memory.length;
    for (let beat = 1; beat < lines; beat++) assert.notEqual(look(beat), look(beat - 1), `${id}: câu ${beat} không đổi gì`);
    if (id === 'crossing') assert.notEqual(look(3, ['keeper', 'father']), look(3, ['keeper', 'ferry']));
  }
});

test('ngoài bãi chỉ đi được khi đứng cạnh trụ đã thức', () => {
  const g = makeGame({ at: 'wild', stones: ['swamp'] });
  g.zones.current.map.waypoint = { x: 21, z: 9 };
  assert.equal(byStone(g), false);
  Object.assign(g.player, { x: toWorld(21), z: toWorld(9) + 2 });
  assert.equal(byStone(g), false); // trụ ở đây chưa thức
  g.waypoints.unlock('wild');
  assert.equal(byStone(g), true);
  g.player.x += 30;
  assert.equal(byStone(g), false);
});

test('màn Hồi Hai mở một lần khi chương coins tới lượt, chờ hết bảng đang mở, rồi mở hải đồ', () => {
  const opened = [], g = makeGame({ story: { chapter: { id: 'coins' }, phase: 'open' } }), acts = new ActWatch(g, document.body), cards = () => document.body.querySelectorAll('.act').length;
  g.ui = { hasModal: true, waypoints: { open: (lift) => opened.push(lift) } };
  const before = cards();
  acts.update(10);
  assert.equal(cards(), before);
  g.ui.hasModal = false;
  acts.update(10);
  acts.update(10);
  assert.equal(cards(), before + 1);
  const { now } = performance;
  performance.now = () => now.call(performance) + 2000;
  document.body.querySelectorAll('.act').at(-1).click();
  performance.now = now;
  assert.deepEqual(opened, [true]);
});
