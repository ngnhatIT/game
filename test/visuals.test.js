import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makeRng } from '../src/core/rng.js';
import { cellAt, generateDungeon, toCell, toWorld } from '../src/world/dungeon.js';
import { Builder, brickRing } from '../src/world/props.js';
import { REGIONS } from '../src/world/regions.js';
import { generateTown } from '../src/world/town.js';
import { generateWild } from '../src/world/wild.js';
import { landmarkSite } from '../src/world/wildProps.js';
import { riftMap } from '../src/world/zones.js';

const OUTDOOR = ['wild', 'swamp', 'ash', 'abbey'];
const make = (id, seed) => (REGIONS[id].gen === 'wild' ? generateWild : generateDungeon)(seed, { ...REGIONS[id], region: id });

// Chỉ băm phần bản lưu và lối chơi dựa vào; hình vẽ và chủ đề được phép đổi.
const layout = (d) => createHash('sha1').update(JSON.stringify([
  [...d.cells], d.rooms.map(({ x, z, w, h, cx, cz, kind, biome, name }) => [x, z, w, h, cx, cz, kind, biome, name]),
  d.exits?.map(({ x, z, to, kind }) => [x, z, to, kind]), d.obstacles.map((o) => [o.kind, o.x, o.z, o.w, o.h]), d.torches,
  [d.start.cx, d.start.cz], d.waypoint, d.shrines, d.chest, d.arena,
])).digest('hex').slice(0, 12);

// Đầm, tro, tu viện đổi ở Hồi Hai vì có thêm miệng hầm phụ, Hoang Dã và tro đổi lần nữa vì có thêm lối lên Đồi Cối Xay; map-guard.test.js canh bãi, cổng, trụ, bàn thờ vẫn nguyên chỗ.
const GOLDEN = {
  'abbey/33': 'dd5b9b4e2ad6', 'abbey/7': 'e01959ee5b35', 'abbey/99991': 'f7816da30c99',
  'ash/33': '24c6aab3f524', 'ash/7': '5e3cd2841a0e', 'ash/99991': 'b8fd96593b96',
  'crypt1/33': 'f1c7b98f963c', 'crypt1/7': '6fb3f2584212', 'crypt1/99991': 'c8f2bb92f705',
  'crypt2/33': 'a8ac3399d98b', 'crypt2/7': '61dae4ce3060', 'crypt2/99991': '2c1d7228ec4d',
  'crypt3/33': '0633d5c9d7dc', 'crypt3/7': '1312e02de812', 'crypt3/99991': '3baa04fc7dd0',
  'den/33': '14f439fb02c1', 'den/7': 'cf9c27fcda1d', 'den/99991': 'a7c704e1976f',
  'rift:abbey': '2351a6e3118b', 'rift:ash': '9610d6298761', 'rift:crypt': '47b96d5b6407',
  'rift:swamp': '3cb9f275861e', 'rift:wild': '0c741c812cda', 'swamp/33': 'dea6db8ca469',
  'swamp/7': '0c7d90000471', 'swamp/99991': '209d928d0b7a', 'wild/33': 'ab4a8e1edeb7',
  'wild/7': '308c51a390b8', 'wild/99991': 'b3ae21bac9b3', town: '1923d5be5b64',
};

test('lưới bản đồ của mọi vùng y nguyên với cùng seed: bản lưu dựa vào đó', () => {
  const found = { town: layout(generateTown()) };
  for (const id of [...OUTDOOR, 'crypt1', 'crypt2', 'crypt3', 'den']) for (const seed of [7, 33, 99991]) found[`${id}/${seed}`] = layout(make(id, seed));
  for (const look of [...OUTDOOR, 'crypt']) found[`rift:${look}`] = layout(riftMap({ seed: 512, look, tier: 1, depth: 1 }));
  assert.deepEqual(found, GOLDEN);
});

/** Đỉnh của mọi bộ gom sau khi vẽ tại (x, z). */
const draw = (fn, x, z, yaw, o) => {
  const extra = { cloth: new Builder(), glow: new Builder(), flames: [], smokes: [] }, b = new Builder();
  for (const k of [b, extra.cloth, extra.glow]) k.at(x, 0, z, yaw);
  fn(b, makeRng(5), extra, o);
  return [b, extra.cloth, extra.glow].flatMap(({ p }) => Array.from({ length: p.length / 3 }, (_, i) => p.slice(i * 3, i * 3 + 3)));
};

test('Đèo Băng Khóc: phần lớn hạt giống đi trên đường mòn là thấy tượng trong khung hình', () => {
  const h = Math.SQRT1_2;
  let seen = 0;
  for (let k = 1; k <= 30; k++) {
    const d = make('frost', k * 7919), s = landmarkSite(d);
    let cells = 0;
    for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) if (cellAt(d, x, z) === 1 && d.trailAt(toWorld(x), toWorld(z)) < 1.5) {
      const u = s.x - toWorld(x), v = s.z - toWorld(z), ahead = -(u + v) * h;
      cells += Math.abs(u - v) * h < 12 && ahead > 0 && ahead < 10;
    }
    seen += cells >= 3;
  }
  assert.ok(seen >= 20, `chỉ ${seen}/30`);
});

test('vật mốc: vùng nào cũng có, đứng ngoài ô đi được, không chắn lối và không che người chơi', () => {
  for (const id of [...OUTDOOR, 'frost']) for (const seed of [1, 7, 12, 33, 512, 99991, 2147480000]) {
    const d = make(id, seed), site = landmarkSite(d), at = `${id}/${seed}`, h = Math.SQRT1_2;
    assert.ok(site, at);
    assert.equal(site, landmarkSite(d), at);
    const points = draw(d.theme.landmark.draw, site.x, site.z, Math.PI / 4), share = (test) => points.filter(test).length / points.length;
    assert.ok(points.flat().every(Number.isFinite), at);
    // Chừa 1% cho vạt vải, dây treo và ngọn lau lấn mép; thân vật thì không được.
    assert.ok(share(([x, y, z]) => y > 0.6 && y < 1.9 && cellAt(d, toCell(x), toCell(z))) < 0.01, `${at}: đứng giữa đường`);
    assert.ok(share(([x, y, z]) => y > 1.9 && cellAt(d, toCell(x - (y - 1.9) * h), toCell(z - (y - 1.9) * h))) < 0.01, `${at}: che người đứng sau`);
  }
});

test('khung cổng: trụ nằm trong ô chắn, lòng cổng và lối phụ luôn thông', () => {
  for (const id of OUTDOOR) {
    const { gate } = REGIONS[id].theme;
    for (const side of [-1, 1]) for (const [x, y, z] of draw(gate.post, 0, 0, 0, { side })) {
      const at = `${id}/${side} (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`;
      assert.ok(y < 7.2, at);
      if (y > 0.6 && y < 1.9) assert.ok(Math.abs(x) < 2.35 && Math.abs(z) < 1.75, at);
    }
  }
  for (const [name, ring] of [['gạch', brickRing], ...OUTDOOR.map((id) => [id, REGIONS[id].theme.gate.ring])]) for (const [x, y] of draw(ring, 0, 0, 0)) {
    assert.ok(y < 0.4 || y > 4 || Math.hypot(x, (y - 2.15) * 0.72) > 1.38, `${name}: (${x.toFixed(2)}, ${y.toFixed(2)}) lấn miệng cổng`);
  }
});
