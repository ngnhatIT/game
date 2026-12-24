import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTown } from '../src/world/town.js';
import { cellAt, toWorld } from '../src/world/dungeon.js';
import { canStand, findPath } from '../src/world/pathfinding.js';

test('thành trì: từ chỗ xuất phát đi được tới cổng và mọi NPC', () => {
  const t = generateTown(), x = toWorld(t.start.cx), z = toWorld(t.start.cz);
  assert.ok(canStand(t, x, z, 0.5));
  assert.deepEqual(t.npcs.map((n) => n.id).sort(), ['merchant', 'seer', 'smith']);
  for (const p of [t.portal, ...t.npcs]) {
    // Ô của NPC có thể là vật cản; chỉ cần đứng được sát bên.
    const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => [p.x + i, p.z + j]).filter(([i, j]) => cellAt(t, i, j) === 1 && canStand(t, toWorld(i), toWorld(j), 0.5));
    assert.ok(near.some(([i, j]) => findPath(t, x, z, toWorld(i), toWorld(j), 0.5).length), JSON.stringify(p));
  }
});
