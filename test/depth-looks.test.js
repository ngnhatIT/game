import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDungeon, cellAt, toCell } from '../src/world/dungeon.js';
import { makeRng } from '../src/core/rng.js';
import { ENTRANCES, TRAILS, guides } from '../src/world/entrance.js';
import { Builder } from '../src/world/props.js';
import { REGIONS } from '../src/world/regions.js';
import { beams, doorways, pits, ruins, tiers } from '../src/world/themes/hallDepth.js';
import { furnish } from '../src/world/themes/halls.js';
import { generateWild } from '../src/world/wild.js';
import { VEILS } from '../src/town/portal.js';

const SEEDS = [1, 7, 33, 512], h = Math.SQRT1_2;
/** Vật cao `top` ở (x, z) có che ô đi được nào phía sau không. */
const covers = (d, x, z, top) => { for (let k = 0; k * 0.8 < top; k += 0.25) if (cellAt(d, toCell(x - k * h), toCell(z - k * h))) return true; return false; };
const height = (d, x, z) => (cellAt(d, x, z) ? 0 : cellAt(d, x - 1, z) || cellAt(d, x, z - 1) || cellAt(d, x - 1, z - 1) ? 1 : [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => cellAt(d, x + i, z + j))) ? 3.4 : -1);

test('chiều sâu của hầm: không che ô đi được, lưới sắt nằm trọn trên sàn trống, không đụng bản đồ', () => {
  for (const id of Object.keys(REGIONS).filter((k) => REGIONS[k].gen === 'dungeon' && k !== 'rift')) for (const seed of SEEDS) {
    const d = furnish(generateDungeon(seed, { ...REGIONS[id], region: id })), before = d.cells.slice(), at = `${id}/${seed}`;
    for (const t of tiers(d, (x, z) => height(d, x, z))) assert.ok(!covers(d, t.x, t.z, 6.65), `${at}: tầng trên che sàn`);
    for (const o of ruins(d)) assert.ok(!cellAt(d, toCell(o.x), toCell(o.z)) && !covers(d, o.x, o.z, o.top - 0.4), `${at}: trụ gãy che sàn`);
    for (const [a, b, c, e] of pits(d)) for (let z = b; z <= e; z += 0.5) for (let x = a; x <= c; x += 0.5) assert.equal(cellAt(d, toCell(x), toCell(z)), 1, `${at}: lưới sắt`);
    if (!['ferry', 'den'].includes(id)) assert.ok(pits(d).length && ruins(d).length && beams(d).length, at);
    for (const w of doorways(d)) assert.ok(cellAt(d, toCell(w.x), toCell(w.z)), `${at}: vòm cửa`);
    assert.deepEqual(d.cells, before, at);
  }
});

test('lối vào: vùng ngoài trời nào cũng có cọc dẫn đường trên ô trống, và mỗi vùng một kiểu miệng cổng', () => {
  for (const id of Object.keys(REGIONS).filter((k) => REGIONS[k].gen === 'wild')) {
    assert.ok(ENTRANCES[id], id);
    const b = new Builder(), rng = makeRng(3);
    for (let k = 0; k < 40; k++) TRAILS[id].row(b.at(0, 0, 0), rng, k);
    assert.ok(b.p.length && Math.max(...b.p.filter((_, i) => i % 3 === 1)) < 0.055, `${id}: lối lát phải thấp hơn vùng báo đòn`);
    for (const seed of SEEDS) { const d = generateWild(seed, { ...REGIONS[id], region: id }), g = guides(d); assert.ok(g.length >= 5, `${id}/${seed}: ${g.length}`); for (const p of g) assert.equal(cellAt(d, toCell(p.x), toCell(p.z)), 1, id); }
  }
  const looks = Object.values(VEILS).map((v) => JSON.stringify(v));
  assert.equal(new Set(looks).size, looks.length);
});
