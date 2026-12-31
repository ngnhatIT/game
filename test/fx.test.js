import test from 'node:test';
import assert from 'node:assert/strict';
import { Decals, bakeMarks, bakeWays } from '../src/fx/decals.js';
import { Debris } from '../src/fx/debris.js';
import { createDropVisual } from '../src/fx/visuals.js';
import { fxMaterial } from '../src/fx/particles.js';

const scene = () => ({ children: [], add(...o) { this.children.push(...o); } });
const run = (d, seconds, dt = 1 / 60, each = () => {}) => {
  for (let t = 0; t < seconds; t += dt) { d.update(dt); each(); }
};
const drawn = (d) => d.meshes.reduce((sum, m) => sum + m.count, 0);

test('vết trên đất: một InstancedMesh, đầy 96 thì ghi đè cái cũ nhất', () => {
  const s = scene(), d = new Decals(s);
  assert.equal(s.children.length, 1);
  const { mesh } = d, x = (i) => mesh.instanceMatrix.array[i * 16 + 12];
  assert.equal(mesh.count, 96);
  for (let i = 0; i < 97; i++) d.add(i + 1, -i, { kind: 'crack', radius: 2 });
  assert.equal(x(0), 97);
  assert.equal(x(1), 2);
  assert.equal(x(95), 96);
});

test('vết trên đất: yaw và bán kính đúng quy ước thế giới, gọi thiếu tham số vẫn hợp lệ', () => {
  const d = new Decals(scene()), m = d.mesh.instanceMatrix.array, info = d.info.array;
  d.update(5);
  d.add(3, 4, { kind: 'scorch', radius: 2, yaw: Math.PI / 2, life: 6, color: 0xff0000 });
  // Trục Z cục bộ quay về hướng (sin yaw, cos yaw).
  assert.ok(Math.abs(m[8] - 2) < 1e-6 && Math.abs(m[10]) < 1e-6);
  assert.ok(m[13] > 0 && m[13] < 0.05, 'phải nằm dưới vòng cảnh báo và hiệu ứng đất');
  assert.deepEqual([...info.slice(0, 3)], [1, 5, 6]);
  assert.deepEqual([...d.color.array.slice(0, 3)], [1, 0, 0]);
  d.add(0, 0);
  assert.ok([...m.slice(16, 32), ...info.slice(4, 8)].every(Number.isFinite));
});

test('vết trên đất: clear xóa hết, đồng hồ lùi về 0 cũng vậy', () => {
  const d = new Decals(scene()), alive = () => { let n = 0; for (let i = 0; i < 96; i++) n += d.info.array[i * 4 + 2] > 0; return n; };
  d.update(30);
  d.add(0, 0, { kind: 'blood' });
  d.add(1, 0, { kind: 'rune' });
  assert.equal(alive(), 2);
  d.clear();
  assert.equal(alive(), 0);
  d.add(0, 0, { kind: 'blood' });
  d.update(0.1);
  assert.equal(alive(), 0);
});

test('hoa văn nướng sẵn: có nứt, máu, cháy và không chạm mép ô vuông', () => {
  const n = 128;
  for (const px of [bakeMarks(n), bakeWays(n)]) for (let c = 0; c < 3; c++) {
    let on = 0, rim = 0;
    for (let i = 0; i < n * n; i++) {
      const x = i % n, y = (i / n) | 0, v = px[i * 4 + c] > 127;
      on += v;
      if (v && (x === 0 || y === 0 || x === n - 1 || y === n - 1)) rim++;
    }
    assert.ok(on > n * n * 0.01 && on < n * n * 0.7, `kênh ${c}: ${on}`);
    assert.equal(rim, 0, `kênh ${c} bị cắt ở mép`);
  }
});

test('mảnh vỡ: nảy khỏi đất, không lún, rồi nằm yên', () => {
  for (const kind of ['bone', 'stone']) for (const dt of [1 / 144, 1 / 60, 0.05]) {
    const d = new Debris(scene());
    d.burst(0, 1, 0, { kind, count: 60, speed: 6, up: 5 });
    let bounced = false;
    const before = new Float32Array(60);
    run(d, 4, dt, () => {
      for (let i = 0; i < 60; i++) {
        assert.ok(d.pos[i * 3 + 1] >= d.support(i) - 1e-5, `${kind} lún xuống sàn`);
        if (before[i] < -1 && d.vel[i * 3 + 1] > 0.3) bounced = true;
        before[i] = d.vel[i * 3 + 1];
      }
    });
    assert.ok(bounced, 'phải nảy');
    assert.ok(d.pos.every(Number.isFinite) && d.rot.every(Number.isFinite));
    for (let i = 0; i < 60; i++) {
      assert.equal(d.asleep[i], 1, `${kind} dt=${dt} mảnh ${i} chưa nằm yên`);
      // Nằm bẹp xuống chứ không đứng chổng ngược.
      assert.ok(d.support(i) < d.flat(i) + 0.02, 'mảnh phải nằm bẹp');
    }
  }
});

test('mảnh vỡ: xoay khi bay, quaternion luôn chuẩn hóa', () => {
  const d = new Debris(scene());
  d.burst(0, 3, 0, { kind: 'bone', count: 10 });
  const from = d.rot.slice(0, 4);
  run(d, 0.2);
  assert.ok(Math.abs(from[0] * d.rot[0] + from[1] * d.rot[1] + from[2] * d.rot[2] + from[3] * d.rot[3]) < 0.999);
  for (let i = 0; i < 10; i++) assert.ok(Math.abs(Math.hypot(...d.rot.slice(i * 4, i * 4 + 4)) - 1) < 1e-3);
});

test('mảnh vỡ: tối đa 400, ghi đè cũ nhất, tan hết rồi thôi vẽ', () => {
  const d = new Debris(scene());
  d.burst(5, 1, 5, { kind: 'stone', count: 400 });
  d.update(0);
  assert.equal(drawn(d), 400);
  d.burst(-50, 1, -50, { kind: 'bone', count: 1 });
  d.update(0);
  assert.equal(drawn(d), 400);
  assert.ok(d.pos[0] < -40 && d.pos[3] > 0);
  d.burst(0, 1, 0, { count: 5000 });
  d.update(0);
  assert.equal(drawn(d), 400);
  run(d, 12, 0.05);
  assert.equal(drawn(d), 0);
});

test('mảnh vỡ: nằm yên thì không gửi lại dữ liệu lên GPU, clear thì sạch', () => {
  const d = new Debris(scene());
  d.burst(0, 0.5, 0, { kind: 'stone', count: 20, speed: 2, up: 2 });
  run(d, 3);
  const version = d.meshes.map((m) => m.instanceMatrix.version);
  d.update(1 / 60);
  assert.deepEqual(d.meshes.map((m) => m.instanceMatrix.version), version);
  d.clear();
  assert.equal(drawn(d), 0);
});

test('món rơi: chỉ Huyền Thoại có ấn dưới đất, lấy lại từ pool không dính trạng thái cũ', () => {
  const v = createDropVisual();
  const seal = () => v.group.getObjectByName('seal').visible;
  v.set('ring', '#ff8000', 3);
  for (let t = 100; t < 102; t += 0.05) v.update(t);
  assert.ok(seal());
  const beam = v.group.getObjectByName('beam');
  const tall = beam.material.uniforms.uH.value;
  v.set('weapon', '#5b8cff', 1);
  v.update(200);
  assert.ok(!seal());
  assert.ok(beam.material.uniforms.uH.value < tall / 2);
  assert.equal(beam.material.uniforms.uAge.value, 0);
  v.set('gold', '#ffcf4a', 0);
  v.update(201);
  assert.ok(!beam.visible && !seal());
});

test('shader viết gọn trên một dòng vẫn nhận #include ở đầu dòng', () => {
  const { fragmentShader } = fxMaterial({}, '', 'void main(){ gl_FragColor=vec4(1.); }');
  for (const line of fragmentShader.split('\n')) if (line.includes('#include')) assert.match(line, /^\s*#include/);
});

test('vết trên đất: chiêu xin ngắn vẫn để lại dấu 6 giây, vòng phép và vệt chớp thì không', () => {
  const d = new Decals(scene());
  d.add(0, 0, { kind: 'crack', life: 2.4 });
  d.add(0, 0, { kind: 'rune', life: 2.6 });
  d.add(0, 0, { kind: 'scorch', life: 1.6 });
  assert.deepEqual([2, 6, 10].map((i) => +d.info.array[i].toFixed(2)), [6, 2.6, 1.6]);
});

test('vết trên đất: đông quá thì dấu cũ mờ dần nhường chỗ, dấu còn đậm không bị đè', () => {
  const d = new Decals(scene()), a = d.info.array, left = (i) => a[i * 4 + 1] + a[i * 4 + 2] - d.time;
  for (let t = 0; t < 40; t += 0.1) { // mười dấu mỗi giây, mỗi dấu xin 99 giây
    d.update(t);
    const before = Array.from({ length: 96 }, (_, i) => [a[i * 4 + 1], a[i * 4 + 2] ? left(i) : 0]);
    d.add(0, 0, { life: 99 });
    for (let i = 0; i < 96; i++) if (a[i * 4 + 1] !== before[i][0]) assert.ok(before[i][1] < 0.3, `đè lên dấu còn ${before[i][1]} giây`);
  }
  assert.ok(Array.from({ length: 96 }, (_, i) => a[i * 4 + 2]).every((v) => v <= 15.001));
});

test('vết nứt: dáng theo hệ của màu, màu lạ là đá, `way` thì đè', () => {
  const d = new Decals(scene()), ways = [0xff6a1a, 0x12a070, 0x4ab4ff, 0xffa632].map((color, i) => (d.add(0, 0, { kind: 'crack', color }), d.color.array[i * 4 + 3]));
  assert.deepEqual(ways, [0, 1, 2, 3]);
  d.add(0, 0, { kind: 'crack', color: 0xff6a1a, way: 'stone' });
  assert.equal(d.color.array[19], 1);
});
