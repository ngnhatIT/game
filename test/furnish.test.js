import test from 'node:test';
import assert from 'node:assert/strict';
import { cellAt, generateDungeon, toCell } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { furnish } from '../src/world/themes/halls.js';
import { riftMap } from '../src/world/zones.js';

const make = (id, seed) => (id === 'rift' ? riftMap({ seed, look: 'crypt', tier: 1, depth: 1 }) : generateDungeon(seed, { ...REGIONS[id], region: id }));
const walked = (d) => {
  const seen = new Set([d.start.cz * d.size + d.start.cx]);
  for (const i of seen) for (const n of [i + 1, i - 1, i + d.size, i - d.size]) if (!seen.has(n) && cellAt(d, n % d.size, (n / d.size) | 0) === 1) seen.add(n);
  return seen;
};

test('bày thêm vật cản: chỉ lấp ô trống, không cắt lối nào, cổng và rương vẫn thoáng, cùng seed ra cùng cảnh', () => {
  for (const id of ['wreck', 'icehall', 'rift']) for (let seed = 1; seed <= 25; seed++) {
    const old = make(id, seed), d = furnish(make(id, seed)), at = `${id} ${seed}`, before = walked(old), after = walked(d);
    const added = d.obstacles.length - old.obstacles.length;
    assert.ok(added > 6, `${at}: chỉ thêm ${added}`);
    assert.deepEqual(d.obstacles.slice(0, old.obstacles.length), old.obstacles, at);
    assert.equal(before.size - after.size, added, `${at}: có ô sàn bị nhốt`);
    d.cells.forEach((c, i) => assert.ok(c === old.cells[i] || (old.cells[i] === 1 && c === 2), at));
    for (const e of [...d.exits, d.chest].filter(Boolean)) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) assert.equal(cellAt(d, e.x + i, e.z + j), cellAt(old, e.x + i, e.z + j), at);
    for (const l of d.lights) assert.ok(cellAt(d, toCell(l.x), toCell(l.z)), at);
    assert.deepEqual(furnish(make(id, seed)), d, at);
  }
});

test('hầm khác và đất ngoài trời không bị bày thêm', () => {
  for (const id of ['crypt1', 'foundry', 'mine']) assert.deepEqual(furnish(make(id, 3)), make(id, 3), id);
});
