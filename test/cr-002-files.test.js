// CR-002: tệp do Blender dựng ra (bóng, dung lượng, số tam giác) và cách lệnh dựng dùng máy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, cpus, getPriority, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apart, art, bytes, catalog, masks, meshes, PACKS } from './cr-002-kit.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('AC-3: hai món bất kỳ cùng ô đồ có bóng lệch nhau từ 8% trở lên', async () => {
  const { artOf } = await art(), mask = masks(), groups = Map.groupBy(catalog(), (o) => o.slot), close = [];
  for (const { name } of catalog()) {
    const hex = mask[artOf({ name })];
    assert.match(hex ?? '', /^[0-9a-f]{256}$/i, `bóng của «${name}»`);
    // Bóng phải vừa khung và nằm giữa, không thì phép so chỉ đo món to món nhỏ.
    const on = Array.from({ length: 1024 }, (_, i) => i).filter((i) => (parseInt(hex[i >> 2], 16) >> (3 - (i & 3))) & 1), xs = on.map((i) => i % 32), ys = on.map((i) => i >> 5);
    const [l, r, t, b] = [Math.min(...xs), 31 - Math.max(...xs), Math.min(...ys), 31 - Math.max(...ys)];
    assert.ok(Math.min(l + r, t + b) <= 3, `bóng của «${name}» chưa phóng cho vừa khung: lề ${[l, r, t, b]}`);
    assert.ok(Math.abs(l - r) <= 2 && Math.abs(t - b) <= 2, `bóng của «${name}» lệch tâm: lề ${[l, r, t, b]}`);
  }
  assert.equal(groups.size, 8);
  for (const [slot, list] of groups) list.forEach((a, i) => {
    for (const b of list.slice(i + 1)) {
      const k = apart(mask[artOf(a)], mask[artOf(b)]);
      if (!(k >= 0.08)) close.push(`${slot}: «${a.name}» và «${b.name}» ${(k * 100).toFixed(1)}%`);
    }
  });
  assert.deepEqual(close, [], `${close.length} cặp còn giống nhau`);
});

test('AC-14: bốn ảnh cộng bốn gói lưới dưới 10.000.000 byte; mỗi lưới tối đa 700 tam giác, trung bình không quá 450', () => {
  const tris = [];
  let size = 0;
  for (const pack in PACKS) {
    size += bytes(`public/items/${pack}.webp`).length + bytes(`public/models/props/${pack}.glb`).length;
    tris.push(...Object.entries(meshes(pack)));
  }
  assert.ok(size < 1e7, `${size} byte`);
  assert.equal(tris.length, 213);
  assert.deepEqual(tris.filter(([, n]) => !(n > 0 && n <= 700)), []);
  const mean = tris.reduce((sum, [, n]) => sum + n, 0) / tris.length;
  assert.ok(mean <= 450, `trung bình ${mean.toFixed(0)} tam giác`);
});

test('AC-12: lệnh dựng gọi Blender với nửa số nhân, ưu tiên thấp, tuần tự từng gói', () => {
  // Chạy build.sh thật trong một bản chép, với «blender» giả chỉ ghi lại mình được gọi thế nào.
  const box = mkdtempSync(join(tmpdir(), 'cr-002-'));
  try {
    cpSync(join(ROOT, 'tools/blender'), join(box, 'tools/blender'), { recursive: true });
    for (const dir of ['bin', 'public/models/props', 'public/items', 'tools/blender/masks']) mkdirSync(join(box, dir), { recursive: true });
    writeFileSync(join(box, 'bin/blender'), `#!/bin/sh\necho "vào|$(ps -o nice= -p $$ | tr -d ' ')|$*" >> "$SO"\nsleep 0.15\necho ra >> "$SO"\n`);
    chmodSync(join(box, 'bin/blender'), 0o755);
    const packs = ['props/town', 'props/crypt', 'knight'], log = join(box, 'so.txt');
    const run = spawnSync('sh', [join(box, 'tools/blender/build.sh'), ...packs], { env: { ...process.env, PATH: `${join(box, 'bin')}${delimiter}${process.env.PATH}`, SO: log }, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const lines = readFileSync(log, 'utf8').trim().split('\n'), calls = lines.filter((l) => l !== 'ra').map((l) => l.split('|'));
    assert.deepEqual(lines.map((l) => (l === 'ra' ? 'ra' : 'vào')), packs.flatMap(() => ['vào', 'ra']), 'mỗi lúc chỉ một Blender');
    const half = [cpus().length, availableParallelism()].flatMap((n) => [Math.max(1, Math.floor(n / 2)), Math.ceil(n / 2)]), base = getPriority();
    calls.forEach(([, nice, args], i) => {
      assert.ok(args.includes(`${packs[i]}.glb`), args);
      const [, before, n] = /^(.*?)(?:--threads|-t) (\d+) /.exec(`${args} `) ?? [];
      assert.ok(n, `${packs[i]}: Blender không bị giới hạn luồng: ${args}`);
      assert.ok(half.includes(Number(n)), `${packs[i]}: ${n} luồng, máy có ${cpus().length} nhân`);
      assert.ok(!/ --python | -- /.test(` ${before} `), 'Blender đọc tham số theo thứ tự: --threads phải đứng trước --python');
      assert.ok(Number(nice) > base || base >= 19, `${packs[i]}: mức ưu tiên ${nice}, chưa thấp hơn mức thường ${base}`);
    });
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('AC-12: không script nào bật card đồ họa, hàm chuẩn bị chung đặt Cycles chạy bằng CPU', () => {
  const dir = join(ROOT, 'tools/blender'), code = (f) => readFileSync(join(dir, f), 'utf8').replace(/#.*$/gm, '');
  const gpu = readdirSync(dir, { recursive: true }).filter((f) => /\.(py|sh)$/.test(f)).filter((f) => /compute_device_type|['"](GPU|METAL|CUDA|OPTIX|HIP|ONEAPI)['"]|--cycles-device/.test(code(f)));
  assert.deepEqual(gpu, []);
  assert.match(code('lib.py'), /cycles\.device\s*=\s*['"]CPU['"]/);
});
