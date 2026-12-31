import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLIP, DEFS } from '../src/entities/defs/index.js';

// Hạn mức tam giác khi hiện một bộ trang phục, và dung lượng file (byte).
const LIMITS = {
  necromancer: [26000, 6e6], barbarian: [26000, 4.5e6], sorceress: [26000, 4.5e6], paladin: [26000, 4.5e6], amazon: [26000, 4.5e6], // năm lớp người chơi
  ghoul: [6000, 1.2e6], cultist: [7000, 1.2e6], knight: [10000, 1.3e6], boss: [24000, 2.3e6],
  skeleton: [5000, 5e5], skelmage: [5000, 5e5], golem: [9000, 6e5],
  archer: [6000, 5.2e5], hound: [7000, 5.2e5], brute: [9000, 6.2e5], wraith: [6000, 5.4e5],
  revenant: [6500, 4.8e5], shard: [2500, 1.8e5],
  drowned: [7000, 5.6e5], salter: [5000, 4.6e5], siren: [9000, 7.4e5],
  matron: [25000, 2.6e6], colossus: [21000, 2.6e6], abbess: [25000, 2.6e6],
  captain: [25000, 2.6e6], ferryman: [25000, 2.6e6],
};
let total = 0;

for (const [type, def] of Object.entries(DEFS)) {
  test(`GLB ${type}: đủ clip, đủ lưới, đúng hạn mức`, () => {
    const file = readFileSync(new URL(`../public/models/${type}.glb`, import.meta.url));
    const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
    const tris = (name) => {
      const node = gltf.nodes.find((n) => n.name === name);
      if (!node) return 0;
      assert.ok(node.skin !== undefined, `${name} thiếu skin`);
      return gltf.meshes[node.mesh].primitives.reduce((sum, p) => sum + gltf.accessors[p.indices].count / 3, 0);
    };
    const clips = Object.fromEntries(gltf.animations.map((a) => [a.name, a]));
    for (const name of [...Object.values({ ...CLIP, ...def.clips }), ...(type === 'necromancer' ? ['attack2', 'attack3', 'dash', 'drain', 'meteor'] : type === 'golem' ? ['slam'] : type === 'matron' ? ['lash'] : type === 'colossus' ? ['ram'] : type === 'abbess' ? ['hymn', 'candles', 'tears'] : type === 'captain' ? ['back', 'cleave', 'lunge', 'toll'] : type === 'ferryman' ? ['slam', 'haul'] : [])]) {
      assert.ok(clips[name]?.channels.length > 10, `clip ${name} thiếu hoặc gần như trống`);
    }
    assert.ok(tris('body') > 0);
    for (const tier of Object.keys(def.blades)) {
      const sum = tris('body') + tris(`armor${tier}`) + tris(`weapon${tier}`);
      assert.ok(sum < LIMITS[type][0], `bậc ${tier}: ${sum} tam giác`);
    }
    for (const [id, bits] of Object.entries(def.bits ?? {})) {
      const n = def.suits[id], of = (slot) => bits.filter((x) => tris(`${slot}bit_${x}`)).reduce((sum, x) => sum + tris(`${slot}bit_${x}`), 0);
      for (const x of bits) assert.ok(tris(`armorbit_${x}`) + tris(`weaponbit_${x}`) > 0, `bộ ${id} thiếu mảnh ${x}`);
      const sum = tris('body') + tris(`armor${n}`) + tris(`weapon${n}`) + of('armor') + of('weapon');
      assert.ok(sum < LIMITS[type][0], `bộ ${id}: ${sum} tam giác`);
    }
    assert.equal(gltf.materials.length, 1);
    assert.ok(file.length < LIMITS[type][1], `${file.length} byte`);
    if (!def.lazy) total += file.length; // boss vùng chỉ nạp khi tới vùng của nó
  });
}

test('tổng dung lượng model nạp lúc mở game dưới 32 MB', () => assert.ok(total < 32e6, `${total} byte`));
