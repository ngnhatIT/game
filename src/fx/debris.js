import * as THREE from 'three';
import { Kit, makeMaterial, mat, ball, box, cyl, rock, tube } from '../entities/models/kit.js';

const MAX = 400, GRAVITY = 19, FADE = 1.1;
const BONE = mat(0xe6d9b8, 0, 0.55), DARK = mat(0x15100c, 0, 0.95), STONE = mat(0x8a8078, 0, 0.92);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Đá vỡ: bóp méo theo vị trí (không theo chỉ số) để các mặt vẫn khít nhau.
function shard(seed, detail, sx, sy, sz) {
  const g = rock(1, detail), a = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i);
    const n = Math.sin(v.x * 3.7 + seed) * Math.sin(v.y * 4.3 + seed * 2.1) + Math.sin(v.z * 5.1 + seed * 3.7) * 0.6;
    v.multiplyScalar(1 + n * 0.24);
    a.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
  }
  return new Kit().add(g, STONE, [0, 0, 0], [0, 0, 0], 1, true);
}

// Dựng ở tư thế nằm bẹp: trục X dài nhất, trục Y mỏng nhất. Lúc nằm yên mảnh sẽ về đúng tư thế này.
const SHAPES = [
  { kind: 'bone', build() { // xương đùi
    const k = new Kit().add(tube([[-0.2, 0, 0], [0, 0.008, 0.014], [0.2, 0, 0]], [0.034, 0.021, 0.034], 6, 4), BONE);
    for (const s of [-1, 1]) for (const z of [-1, 1]) k.add(ball(0.038, 6, 4), BONE, [s * 0.21, 0, z * 0.026]);
    return k;
  } },
  { kind: 'bone', build: () => new Kit() // xương sườn
    .add(tube([[-0.19, 0, 0.09], [-0.12, 0, -0.03], [0.02, 0, -0.08], [0.15, 0, -0.03], [0.2, 0, 0.06]], [0.024, 0.026, 0.022, 0.017, 0.006], 5, 8), BONE) },
  { kind: 'bone', build() { // đốt sống
    const k = new Kit().add(cyl(0.05, 0.055, 0.05, 7), BONE, [0, 0, 0], [0, 0, 0], 1, true);
    k.add(rock(0.03), BONE, [0, 0, -0.075], [0, 0, 0], [0.7, 0.7, 1.7], true);
    for (const s of [-1, 1]) k.add(rock(0.026), BONE, [s * 0.07, 0, -0.02], [0, 0, 0], [1.6, 0.7, 0.8], true);
    return k;
  } },
  { kind: 'bone', skull: true, build() {
    const k = new Kit().add(ball(0.125, 10, 7), BONE, [0, 0.02, -0.02], [0, 0, 0], [0.9, 0.95, 1.12]);
    k.add(box(0.13, 0.07, 0.09), BONE, [0, -0.07, 0.075], [0.15, 0, 0], 1, true);
    for (const s of [-1, 1]) k.add(ball(0.035, 6, 5), DARK, [s * 0.048, 0.005, 0.098]);
    k.add(rock(0.017), DARK, [0, -0.035, 0.12]);
    // Khớp sọ và lỗ vỡ: nhìn từ gáy vẫn ra sọ, không thành quả cầu trơn.
    const on = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch) * 0.114, 0.02 + Math.sin(pitch) * 0.12, -0.02 + Math.cos(yaw) * Math.cos(pitch) * 0.142]; // điểm trên mặt hộp sọ
    k.add(tube([on(0, 1), on(0.4, 1.35), on(3.4, 1.3), on(2.95, 0.95), on(3.3, 0.6), on(3.1, 0.2)], [0.005, 0.01, 0.01, 0.01, 0.01, 0.005], 4, 14), DARK);
    for (const s of [-1, 1]) k.add(tube([on(3.14, 0.62), on(3.14 - s * 0.5, 0.45), on(3.14 - s * 0.8, 0.12), on(3.14 - s * 1.2, -0.1)], [0.01, 0.009, 0.009, 0.004], 4, 8), DARK);
    k.add(rock(0.045), DARK, on(2.2, 0.75), [0, 0.4, 0], [1, 0.8, 1.2], true);
    for (let i = -2; i <= 2; i++) k.add(box(0.017, 0.028, 0.012), i % 2 ? BONE : mat(0xcbb98e, 0, 0.5), [i * 0.022, -0.105, 0.118]);
    return k;
  } },
  { kind: 'stone', build: () => shard(1.3, 1, 0.13, 0.085, 0.105) },
  { kind: 'stone', build: () => shard(4.1, 0, 0.17, 0.05, 0.1) },
  { kind: 'stone', build: () => shard(7.7, 0, 0.1, 0.075, 0.09) },
  { kind: 'ice', build: () => shard(2.9, 0, 0.2, 0.04, 0.07) },
];
const PICK = { bone: [0, 0, 1, 1, 1, 2, 2], stone: [4, 4, 5, 6, 6], ice: [7] };
const SKULL = SHAPES.findIndex((s) => s.skull);
const BOUNCE = { bone: 0.46, stone: 0.3, ice: 0.4 };

// Tan theo từng mảnh: thay uniform dùng chung bằng giá trị riêng của instance.
function debrisMaterial(uNow) {
  const m = makeMaterial(0xffffff), base = m.onBeforeCompile;
  m.userData.u.uGlow.value = 0;
  m.userData.u.uNow = uNow;
  m.onBeforeCompile = function debris(shader) {
    base.call(this, shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFx; uniform float uNow; varying float vMelt, vDim; varying vec3 vEdge;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMelt = aFx.x; vDim = smoothstep(.45, 1.7, uNow-aFx.z); vEdge = mix(vec3(.12,.9,.6), vec3(1.,.34,.08), aFx.y) * .55;');
    shader.fragmentShader = shader.fragmentShader
      .replace('uTint, uDissolve; uniform vec3 uGlowColor;', 'uTint; varying float vMelt, vDim; varying vec3 vEdge;')
      .replaceAll('uDissolve', 'vMelt')
      .replaceAll('uGlowColor', 'vEdge')
      .replace('#include <opaque_fragment>', 'outgoingLight *= 1.-.72*vDim;\n#include <opaque_fragment>'); // vừa vỡ thì sáng, nằm xuống là sạm vào nền
  };
  return m;
}

const C = new THREE.Color();

export class Debris {
  constructor(scene) {
    this.head = 0;
    this.pos = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.rot = new Float32Array(MAX * 4);
    this.spin = new Float32Array(MAX * 3);
    this.tint = new Float32Array(MAX * 3);
    this.scale = new Float32Array(MAX);
    this.age = new Float32Array(MAX);
    this.life = new Float32Array(MAX); // 0 = ô trống
    this.shape = new Uint8Array(MAX);
    this.asleep = new Uint8Array(MAX);
    this.dirty = false;
    this.now = { value: 0 }; // đồng hồ riêng: shader tự tính tuổi nên mảnh nằm yên khỏi gửi lại
    this.born = new Float32Array(MAX);
    const material = debrisMaterial(this.now);
    this.half = [];
    this.meshes = SHAPES.map((s) => {
      const geo = s.build().build();
      geo.computeBoundingBox();
      const b = geo.boundingBox, c = b.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -c.y, -c.z);
      this.half.push([(b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2, (b.max.z - b.min.z) / 2]);
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aFx', fx);
      const mesh = new THREE.InstancedMesh(geo, material, MAX);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    });
  }

  burst(x, y, z, { kind = 'bone', count = 12, speed = 4, up = 4, color = 0xffffff } = {}) {
    const { pos, vel, rot, spin, tint } = this, pick = PICK[kind];
    C.set(color);
    count = Math.min(MAX, count);
    for (let n = 0; n < count; n++) {
      const i = this.head, j = i * 3, q = i * 4;
      this.head = (i + 1) % MAX;
      const a = Math.random() * 6.2832, out = Math.sqrt(Math.random()), v = speed * (0.25 + 0.75 * out);
      pos[j] = x + Math.cos(a) * out * 0.25; pos[j + 1] = y + (Math.random() - 0.3) * 0.4; pos[j + 2] = z + Math.sin(a) * out * 0.25;
      vel[j] = Math.cos(a) * v; vel[j + 1] = up * (0.45 + 0.75 * Math.random()); vel[j + 2] = Math.sin(a) * v;
      // Xoay ngẫu nhiên đều trên mặt cầu quaternion.
      const u = Math.random(), b = Math.random() * 6.2832, c = Math.random() * 6.2832, s0 = Math.sqrt(1 - u), s1 = Math.sqrt(u);
      rot[q] = s0 * Math.sin(b); rot[q + 1] = s0 * Math.cos(b); rot[q + 2] = s1 * Math.sin(c); rot[q + 3] = s1 * Math.cos(c);
      for (let k = 0; k < 3; k++) spin[j + k] = (Math.random() - 0.5) * (10 + speed * 4);
      const shade = 0.72 + Math.random() * 0.36;
      tint[j] = C.r * shade; tint[j + 1] = C.g * shade; tint[j + 2] = C.b * shade * (0.92 + Math.random() * 0.08);
      // Mỗi xác chỉ một hộp sọ; đá thì nhiều vụn, ít tảng.
      this.shape[i] = kind === 'bone' && n === 0 && count >= 8 ? SKULL : pick[(Math.random() * pick.length) | 0];
      this.scale[i] = kind === 'stone' ? 0.6 + 1.5 * Math.random() ** 2.2 : 1.15 + Math.random() * 0.45;
      this.age[i] = 0;
      this.born[i] = this.now.value;
      this.life[i] = 4.2 + Math.random() * 1.6;
      this.asleep[i] = 0;
      pos[j + 1] = Math.max(pos[j + 1], this.support(i));
    }
    if (count > 0) this.dirty = true;
  }

  // Khoảng từ tâm tới sàn khi mảnh vừa chạm đất, tính theo hộp bao đang nghiêng.
  support(i) {
    const r = this.rot, q = i * 4, x = r[q], y = r[q + 1], z = r[q + 2], w = r[q + 3], h = this.half[this.shape[i]];
    return this.scale[i] * (h[0] * Math.abs(2 * (x * y + w * z)) + h[1] * Math.abs(1 - 2 * (x * x + z * z)) + h[2] * Math.abs(2 * (y * z - w * x)));
  }

  flat(i) { return this.scale[i] * this.half[this.shape[i]][1]; }

  // Đổ về tư thế nằm bẹp gần nhất, giữ nguyên hướng quay trên mặt đất.
  settle(i, k) {
    const r = this.rot, q = i * 4, x = r[q], y = r[q + 1], z = r[q + 2], w = r[q + 3];
    const yaw = Math.atan2(-2 * (x * z - w * y), 1 - 2 * (y * y + z * z)) / 2, s = Math.sin(yaw), c = Math.cos(yaw);
    const over = 1 - 2 * (x * x + z * z) < 0 && this.shape[i] !== SKULL; // hộp sọ luôn ngửa mặt lên cho dễ nhận ra
    const tx = over ? c : 0, ty = over ? 0 : s, tz = over ? -s : 0, tw = over ? 0 : c;
    const side = x * tx + y * ty + z * tz + w * tw < 0 ? -k : k;
    r[q] += tx * side - x * k; r[q + 1] += ty * side - y * k; r[q + 2] += tz * side - z * k; r[q + 3] += tw * side - w * k;
    this.normalize(q);
  }

  normalize(q) {
    const r = this.rot, l = 1 / (Math.hypot(r[q], r[q + 1], r[q + 2], r[q + 3]) || 1);
    r[q] *= l; r[q + 1] *= l; r[q + 2] *= l; r[q + 3] *= l;
  }

  step(i, dt) {
    const { pos, vel, rot, spin } = this, j = i * 3, q = i * 4;
    vel[j + 1] -= GRAVITY * dt;
    pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
    const wx = spin[j] * dt / 2, wy = spin[j + 1] * dt / 2, wz = spin[j + 2] * dt / 2;
    const x = rot[q], y = rot[q + 1], z = rot[q + 2], w = rot[q + 3];
    rot[q] += wx * w + wy * z - wz * y;
    rot[q + 1] += wy * w + wz * x - wx * z;
    rot[q + 2] += wz * w + wx * y - wy * x;
    rot[q + 3] -= wx * x + wy * y + wz * z;
    this.normalize(q);

    let floor = this.support(i);
    if (pos[j + 1] > floor) return;
    const hit = -vel[j + 1];
    if (hit > 1.4) {
      const e = BOUNCE[SHAPES[this.shape[i]].kind] * (0.75 + Math.random() * 0.5);
      vel[j + 1] = hit * e;
      vel[j] *= 0.68; vel[j + 2] *= 0.68;
      // Ma sát biến đà trượt thành lăn theo hướng bay.
      spin[j] = spin[j] * 0.4 + vel[j + 2] * 4; spin[j + 1] *= 0.5; spin[j + 2] = spin[j + 2] * 0.4 - vel[j] * 4;
    } else {
      const drag = Math.exp(-dt * 7);
      vel[j + 1] = 0;
      vel[j] *= drag; vel[j + 2] *= drag;
      spin[j] *= drag * drag; spin[j + 1] *= drag; spin[j + 2] *= drag * drag;
      this.settle(i, 1 - Math.exp(-dt * 11));
      floor = this.support(i);
      if (Math.hypot(vel[j], vel[j + 2]) < 0.12 && floor < this.flat(i) + 0.008) this.asleep[i] = 1;
    }
    pos[j + 1] = floor;
  }

  update(dt) {
    this.now.value += dt;
    let moved = this.dirty;
    for (let i = 0; i < MAX; i++) {
      if (!this.life[i]) continue;
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.life[i] = 0; moved = true; continue; }
      if (!this.asleep[i] && dt > 0) { this.step(i, dt); moved = true; }
      if (this.age[i] > this.life[i] - FADE) moved = true;
    }
    this.dirty = false;
    if (moved) this.write();
  }

  write() {
    const { pos, rot, tint, meshes } = this;
    for (const m of meshes) m.count = 0;
    for (let i = 0; i < MAX; i++) {
      if (!this.life[i]) continue;
      const shape = this.shape[i], mesh = meshes[shape], n = mesh.count++, j = i * 3, q = i * 4, o = n * 16;
      const melt = clamp01((this.age[i] - this.life[i] + FADE) / FADE), s = this.scale[i];
      const x = rot[q], y = rot[q + 1], z = rot[q + 2], w = rot[q + 3], e = mesh.instanceMatrix.array;
      e[o] = (1 - 2 * (y * y + z * z)) * s; e[o + 1] = 2 * (x * y + w * z) * s; e[o + 2] = 2 * (x * z - w * y) * s;
      e[o + 4] = 2 * (x * y - w * z) * s; e[o + 5] = (1 - 2 * (x * x + z * z)) * s; e[o + 6] = 2 * (y * z + w * x) * s;
      e[o + 8] = 2 * (x * z + w * y) * s; e[o + 9] = 2 * (y * z - w * x) * s; e[o + 10] = (1 - 2 * (x * x + y * y)) * s;
      e[o + 12] = pos[j]; e[o + 13] = pos[j + 1] - melt * melt * 0.05; e[o + 14] = pos[j + 2]; e[o + 15] = 1;
      const c = mesh.instanceColor.array, f = mesh.geometry.attributes.aFx.array;
      c[n * 3] = tint[j]; c[n * 3 + 1] = tint[j + 1]; c[n * 3 + 2] = tint[j + 2];
      f[n * 3] = melt; f[n * 3 + 1] = SHAPES[shape].kind === 'stone' ? 1 : 0; f[n * 3 + 2] = this.born[i];
    }
    for (const m of meshes) {
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.aFx.needsUpdate = true;
    }
  }

  clear() {
    this.life.fill(0);
    this.dirty = false;
    for (const m of this.meshes) m.count = 0;
  }
}
