import { GRID } from '../core/config.js';

// Bản đồ thành trì: cùng cấu trúc với generateDungeon, thêm `portal` và `npcs` (ô).
export function generateTown() {
  const size = GRID, cells = new Uint8Array(size * size), w = 26, h = 26, x = (size - w) >> 1, z = (size - h) >> 1;
  for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) cells[j * size + i] = 1;
  const cx = x + (w >> 1), cz = z + (h >> 1);
  const start = { x, z, w, h, cx, cz, kind: 'town' };
  return {
    size, cells, rooms: [start], obstacles: [], torches: [], start, boss: null, town: true,
    portal: { x: cx, z: cz - 6 },
    npcs: [{ id: 'smith', x: cx - 7, z: cz }, { id: 'merchant', x: cx + 7, z: cz }, { id: 'seer', x: cx, z: cz + 7 }],
  };
}
