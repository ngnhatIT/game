import * as THREE from 'three';
import { TEXTURE_SPAN } from './textures.js';
import { cellAt, toWorld } from './dungeon.js';
import { makeRng } from '../core/rng.js';
import { prop } from './propModels.js';

const smooth = (g) => (g.index ? g.toNonIndexed() : g);
export const flat = (g) => { const n = smooth(g); n.computeVertexNormals(); return n; };

function rock(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.82 + 0.22 * Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 2) + 0.16 * Math.sin(z * 4.3 + seed * 3);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return flat(g);
}

function fluted() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 48, 5, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i);
    const k = (1 - 0.15 * Math.abs(Math.sin(a * 4)) ** 0.7) * (1 + 0.05 * Math.cos(y * 3));
    p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return smooth(g);
}

// Khối nguyên thủy đơn vị, chỉ tạo một lần rồi biến đổi theo ma trận.
const SHAPE = {
  box: flat(new THREE.BoxGeometry(1, 1, 1)),
  taper: flat(new THREE.CylinderGeometry(0.5, 0.7071, 1, 4).rotateY(Math.PI / 4)),
  cyl: smooth(new THREE.CylinderGeometry(1, 1, 1, 14)),
  cone: smooth(new THREE.CylinderGeometry(0.72, 1, 1, 14)),
  bowl: smooth(new THREE.CylinderGeometry(1, 0.5, 1, 14)),
  stick: smooth(new THREE.CylinderGeometry(1, 1, 1, 6)),
  ball: smooth(new THREE.IcosahedronGeometry(1, 1)),
  rib: smooth(new THREE.TorusGeometry(1, 0.09, 4, 8, Math.PI * 0.8)),
  fluted: fluted(),
  rocks: [rock(1), rock(4), rock(8)],
};

const M = new THREE.Matrix4(), L = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const P = new THREE.Vector3(), S = new THREE.Vector3(), V = [0, 1, 2].map(() => new THREE.Vector3()), W = [0, 1, 2].map(() => new THREE.Vector3());
const F = new THREE.Vector3(), G = new THREE.Vector3();

/** Gom hình học thành một BufferGeometry; màu đỉnh mang AO, UV chiếu theo mặt lấy từ tọa độ world. */
export class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.props = []; this.frame = new THREE.Matrix4(); }

  vertex(x, y, z, nx, ny, nz, u, v, r, g, b) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, v); this.c.push(r, g, b);
    return this.p.length / 3 - 1;
  }

  /** Đặt gốc tọa độ cho các lệnh add() sau đó. */
  at(x, y, z, yaw = 0) { this.frame.makeRotationY(yaw).setPosition(x, y, z); return this; }

  add(shape, [x, y, z], [sx, sy, sz], color, rot, ao = true) {
    const pos = shape.attributes.position, nor = shape.attributes.normal, k = 1 / TEXTURE_SPAN.rock;
    M.multiplyMatrices(this.frame, L.compose(P.set(x, y, z), Q.setFromEuler(rot ? E.set(...rot) : E.set(0, 0, 0)), S.set(sx, sy, sz)));
    N.getNormalMatrix(M);
    const floor = this.frame.elements[13];
    for (let i = 0; i < pos.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        V[j].fromBufferAttribute(pos, i + j).applyMatrix4(M);
        W[j].fromBufferAttribute(nor, i + j).applyMatrix3(N).normalize();
      }
      F.subVectors(V[1], V[0]).cross(G.subVectors(V[2], V[0]));
      const ax = Math.abs(F.x), ay = Math.abs(F.y), az = Math.abs(F.z);
      for (let j = 0; j < 3; j++) {
        const v = V[j], shade = ao ? 0.42 + 0.58 * Math.min(1, Math.max(0, v.y - floor) / 0.7) : 1;
        const u = ay >= ax && ay >= az ? v.x : ax > az ? v.z : v.x, t = ay >= ax && ay >= az ? v.z : v.y;
        this.i.push(this.vertex(v.x, v.y, v.z, W[j].x, W[j].y, W[j].z, u * k, t * k, color[0] * shade, color[1] * shade, color[2] * shade));
      }
    }
    return this;
  }

  /** Đặt đạo cụ nướng sẵn trong khung đang dùng; false khi chưa có lưới, nơi gọi tự dựng hình thay. */
  prop(name, [x, y, z] = [0, 0, 0], yaw = 0, scale = 1, tint) {
    if (!prop(name)) return false;
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    this.props.push({ name, tint, matrix: new THREE.Matrix4().multiplyMatrices(this.frame, L.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(...s))) });
    return true;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

const STONE = [1.05, 1.05, 1.08], DARK = [0.7, 0.7, 0.74], IRON = [0.2, 0.19, 0.2], WOOD = [0.42, 0.26, 0.15];
const BONE = [2.7, 2.4, 1.85], SOCKET = [0.12, 0.1, 0.08], WAX = [3, 2.5, 1.7], WAX_LIT = [6, 3.4, 1.3], EMBER = [5, 1.1, 0.2];

export function pillar(b, rng) {
  const broken = rng.chance(0.28), h = broken ? rng.range(1.1, 2.1) : 2.75;
  if (b.prop(broken ? 'pillar_broken' : 'pillar', undefined, rng.int(0, 3) * Math.PI / 2, broken ? [1, h / 1.7, 1] : 1)) return;
  b.add(SHAPE.box, [0, 0.14, 0], [1.75, 0.28, 1.75], DARK)
    .add(SHAPE.taper, [0, 0.4, 0], [1.42, 0.26, 1.42], STONE)
    .add(SHAPE.cyl, [0, 0.58, 0], [0.62, 0.14, 0.62], STONE)
    .add(SHAPE.fluted, [0, 0.62 + h / 2, 0], [0.54, h, 0.54], STONE);
  if (broken) {
    b.add(SHAPE.rocks[0], [0, 0.6 + h, 0], [0.47, 0.24, 0.47], STONE, [0.2, rng.range(0, 6), 0.15]);
    for (let i = 0; i < 4; i++) {
      const a = rng.range(0, 6.28), r = rng.range(0.8, 1.15), s = rng.range(0.12, 0.3);
      b.add(rng.pick(SHAPE.rocks), [Math.cos(a) * r, s * 0.6, Math.sin(a) * r], [s, s * 0.8, s], STONE, [a, a * 2, 0]);
    }
    return;
  }
  b.add(SHAPE.cyl, [0, 1.25, 0], [0.55, 0.09, 0.55], DARK)
    .add(SHAPE.cyl, [0, 3.2, 0], [0.57, 0.1, 0.57], DARK)
    .add(SHAPE.taper, [0, 3.5, 0], [1.4, 0.36, 1.4], STONE, [Math.PI, 0, 0])
    .add(SHAPE.box, [0, 3.77, 0], [1.55, 0.2, 1.55], STONE);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    b.add(SHAPE.ball, [x * 0.56, 3.42, z * 0.56], [0.16, 0.2, 0.16], DARK);
  }
}

export function sarcophagus(b, rng) {
  b.at(b.frame.elements[12], 0, b.frame.elements[14], rng.chance(0.5) ? Math.PI / 2 : 0);
  const open = rng.chance(0.35);
  if (b.prop(open ? 'sarc_open' : 'sarc')) return;
  const slide = open ? 0.32 : 0, tilt = open ? 0.13 : 0;
  b.add(SHAPE.box, [0, 0.09, 0], [1.96, 0.18, 1.3], DARK)
    .add(SHAPE.box, [0, 0.5, 0], [1.72, 0.66, 0.96], STONE);
  for (const x of [-0.78, -0.26, 0.26, 0.78]) for (const z of [-1, 1]) {
    b.add(SHAPE.box, [x, 0.48, z * 0.5], [0.13, 0.6, 0.1], DARK);
  }
  if (open) b.add(SHAPE.box, [0, 0.835, 0], [1.5, 0.01, 0.72], SOCKET, null, false);
  const lid = [0, tilt, 0], y = open ? 0.9 : 0.88;
  b.add(SHAPE.box, [0, y, slide], [1.88, 0.12, 1.1], STONE, lid)
    .add(SHAPE.taper, [0, y + 0.15, slide], [1.75, 0.2, 0.98], STONE, lid)
    // Tượng nằm: thân, đầu và thanh kiếm đặt dọc.
    .add(SHAPE.ball, [-0.05, y + 0.27, slide], [0.46, 0.13, 0.2], STONE, lid)
    .add(SHAPE.ball, [-0.58, y + 0.3, slide], [0.13, 0.12, 0.12], STONE, lid)
    .add(SHAPE.box, [0.08, y + 0.39, slide], [0.85, 0.04, 0.05], DARK, lid)
    .add(SHAPE.box, [-0.2, y + 0.39, slide], [0.05, 0.05, 0.26], DARK, lid);
}

/** Vòm gạch hầm mộ ôm miệng cổng: chân gạch, cuốn vòm sứt một quãng, sọ ở đỉnh. Không chặn đường nên phải mảnh. */
export function brickRing(b, rng, hue) {
  if (b.prop('arch', undefined, 0, 1, hue)) return;
  const CLAY = [0.78, 0.62, 0.55], R = 1.86, spring = 2.25, tint = () => { const k = rng.range(0.7, 1.15); return CLAY.map((c) => c * k); };
  for (const s of [-1, 1]) {
    b.add(SHAPE.box, [s * R, 0.09, 0], [0.62, 0.18, 0.74], DARK);
    for (let y = 0.3; y < spring; y += 0.25) b.add(SHAPE.box, [s * R + rng.range(-0.02, 0.02), y, 0], [0.4, 0.23, 0.5], tint(), [0, rng.range(-0.05, 0.05), 0]);
    b.add(SHAPE.box, [s * R, spring + 0.02, 0], [0.56, 0.14, 0.66], DARK, null, false);
  }
  for (let i = 0; i < 19; i++) {
    const a = ((i + 0.5) / 19) * Math.PI, k = i > 3 && i < 7 ? rng.range(0.12, 0.3) : 0; // quãng sứt: gạch bật khỏi vòm mà không rơi
    b.add(SHAPE.box, [Math.cos(a) * (R + k), spring + 0.1 + Math.sin(a) * (R + 0.28 + k), 0], [0.44, 0.27, 0.5], tint(), [k * 2, k, a], false);
  }
  b.add(SHAPE.taper, [0, spring + R + 0.48, 0], [0.62, 0.5, 0.66], STONE, [Math.PI, 0, 0], false)
    .add(SHAPE.ball, [0, spring + R + 0.52, 0.34], [0.18, 0.2, 0.16], BONE, null, false).add(SHAPE.box, [0, spring + R + 0.36, 0.4], [0.17, 0.13, 0.12], BONE, null, false);
  for (const s of [-1, 1]) b.add(SHAPE.ball, [s * 0.07, spring + R + 0.52, 0.48], [0.045, 0.05, 0.03], SOCKET, null, false);
  for (let i = 0; i < 7; i++) b.add(SHAPE.box, [rng.pick([-1, 1]) * rng.range(1.7, 2.5), 0.09, rng.range(-0.7, 0.7)], [0.38, 0.18, 0.24], tint(), [0, rng.range(0, 6.28), rng.range(-0.3, 0.3)]);
}

export function brazier(b) {
  if (b.prop('brazier')) return;
  b.add(SHAPE.cyl, [0, 0.07, 0], [0.62, 0.14, 0.62], DARK);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.4;
    b.add(SHAPE.stick, [Math.cos(a) * 0.33, 0.45, Math.sin(a) * 0.33], [0.045, 0.75, 0.045], IRON, [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]);
  }
  b.add(SHAPE.bowl, [0, 0.88, 0], [0.62, 0.34, 0.62], IRON)
    .add(SHAPE.cyl, [0, 1.05, 0], [0.67, 0.07, 0.67], IRON);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.13 * Math.sqrt(i) + 0.06;
    b.add(SHAPE.rocks[i % 3], [Math.cos(a) * r, 1.1, Math.sin(a) * r], [0.13, 0.09, 0.13], i % 3 ? EMBER : IRON, [a, a, 0], false);
  }
}

export function torch(b, t, wallHeight, own) {
  b.at(t.x, t.y, t.z, Math.atan2(t.nx, t.nz));
  if (own && b.prop(own)) return;
  b.at(t.x, 0, t.z, Math.atan2(t.nx, t.nz));
  // Tường phía gần camera thấp hơn đuốc nên cần trụ đá để đuốc không lơ lửng.
  if (wallHeight < t.y && !b.prop('torchpost')) b.add(SHAPE.box, [0, t.y * 0.56, -0.42], [0.5, t.y * 1.12, 0.36], STONE);
  b.at(t.x, t.y, t.z, Math.atan2(t.nx, t.nz));
  if (b.prop('torch')) return;
  b.add(SHAPE.box, [0, -0.42, -0.2], [0.2, 0.5, 0.06], IRON, null, false)
    .add(SHAPE.box, [0, -0.46, -0.08], [0.06, 0.06, 0.26], IRON, null, false)
    .add(SHAPE.stick, [0, -0.36, 0.02], [0.045, 0.72, 0.045], WOOD, [0.16, 0, 0], false)
    .add(SHAPE.bowl, [0, -0.06, 0.06], [0.13, 0.2, 0.13], IRON, null, false)
    .add(SHAPE.ball, [0, 0.05, 0.06], [0.1, 0.08, 0.1], EMBER, null, false);
}

function bone(b, rng, x, z, len, y = 0.05) {
  const a = rng.range(0, 6.28), dx = Math.sin(a) * len / 2, dz = Math.cos(a) * len / 2;
  b.add(SHAPE.stick, [x, y, z], [0.028, len, 0.028], BONE, [Math.PI / 2, 0, -a], false);
  for (const s of [-1, 1]) b.add(SHAPE.ball, [x + dx * s, y, z + dz * s], [0.05, 0.042, 0.05], BONE, null, false);
}

export function skull(b, rng, x, z) {
  const base = b.frame.clone();
  b.frame.multiply(new THREE.Matrix4().makeRotationY(rng.range(-0.6, 2.2)).setPosition(x, 0, z));
  const baked = b.prop('skull');
  if (!baked) b.add(SHAPE.ball, [0, 0.17, 0], [0.14, 0.14, 0.17], BONE, null, false)
    .add(SHAPE.box, [0, 0.08, 0.1], [0.13, 0.1, 0.1], BONE, null, false);
  if (!baked) for (const s of [-1, 1]) b.add(SHAPE.ball, [s * 0.055, 0.17, 0.145], [0.036, 0.04, 0.03], SOCKET, null, false);
  b.frame.copy(base);
}

export const DECOR = {
  rubble(b, rng) {
    if (b.prop(rng.pick(['rubble_0', 'rubble_1']), undefined, 0, rng.range(0.7, 1.15))) return;
    for (let i = rng.int(4, 9); i > 0; i--) {
      const s = rng.range(0.05, 0.24), r = rng.range(0, 0.7), a = rng.range(0, 6.28);
      const shape = rng.chance(0.3) ? SHAPE.box : rng.pick(SHAPE.rocks), k = shape === SHAPE.box ? 1.5 : 1;
      b.add(shape, [Math.cos(a) * r, s * 0.45, Math.sin(a) * r], [s * k, s * 0.7 * k, s * k * 0.8], STONE, [rng.range(-0.4, 0.4), a, rng.range(-0.4, 0.4)], false);
    }
  },
  bones(b, rng) {
    if (b.prop(rng.pick(['bones_0', 'bones_1']), undefined, 0, rng.range(0.85, 1.1))) return;
    for (let i = rng.int(2, 5); i > 0; i--) bone(b, rng, rng.range(-0.5, 0.5), rng.range(-0.5, 0.5), rng.range(0.28, 0.55));
    if (rng.chance(0.6)) skull(b, rng, rng.range(-0.3, 0.3), rng.range(-0.3, 0.3));
  },
  skeleton(b, rng) {
    if (b.prop('skeleton')) return;
    skull(b, rng, 0, -0.62);
    b.add(SHAPE.stick, [0, 0.06, 0], [0.035, 0.95, 0.035], BONE, [Math.PI / 2, 0, 0], false);
    for (let i = 0; i < 5; i++) {
      const s = 0.2 - Math.abs(i - 1.5) * 0.02;
      b.add(SHAPE.rib, [0, 0.03, -0.34 + i * 0.11], [s, s, s], BONE, [rng.range(-0.15, 0.15), 0, 0.3], false);
    }
    b.add(SHAPE.ball, [0, 0.07, 0.42], [0.17, 0.06, 0.09], BONE, null, false);
    for (const s of [-1, 1]) {
      b.add(SHAPE.stick, [s * 0.14, 0.05, 0.72], [0.03, 0.5, 0.03], BONE, [Math.PI / 2, 0, s * 0.25], false);
      b.add(SHAPE.stick, [s * 0.34, 0.05, -0.12], [0.025, 0.5, 0.025], BONE, [Math.PI / 2, 0, -s * 0.5], false);
    }
  },
  tuft(b, rng) {
    if (b.prop('tuft', undefined, 0, rng.range(0.7, 1.25))) return;
    for (let i = rng.int(5, 9); i > 0; i--) {
      const h = rng.range(0.14, 0.42), k = rng.range(0.7, 1.2);
      b.add(SHAPE.taper, [rng.range(-0.3, 0.3), h * 0.45, rng.range(-0.3, 0.3)], [0.05, h, 0.03], [0.5 * k, 0.52 * k, 0.22 * k],
        [rng.range(-0.5, 0.5), rng.range(0, 6.28), rng.range(-0.5, 0.5)], false);
    }
  },
  candles(b, rng, flames) {
    for (let i = rng.int(3, 6), k = 0; k < i; k++) {
      const a = k * 2.4 + rng.range(0, 1), r = 0.11 * Math.sqrt(k) + 0.02 * k, h = rng.range(0.1, 0.42);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!b.prop('candle', [x, 0, z], a, [1, h / 0.3, 1])) b.add(SHAPE.cyl, [x, 0.015, z], [0.1, 0.03, 0.1], WAX, null, false)
        .add(SHAPE.cone, [x, h / 2, z], [0.055, h, 0.055], WAX_LIT, null, false);
      P.set(x, h + 0.02, z).applyMatrix4(b.frame);
      flames.push({ x: P.x, y: P.y, z: P.z, scale: 0.2, phase: rng.range(0, 6.28) });
    }
  },
};

// Ngọn nến của giá nến, khớp candelabra() trong tools/blender/props/crypt.py.
const WICKS = [[0, 1.62, 0], [0.34, 1.44, 0], [-0.34, 1.44, 0], [0, 1.44, 0.3]];
const WALL_ART = ['relief', 'niche', 'relief', 'cage', 'niche', 'bonepile', 'candelabra'];

/** Phù điêu, tượng trong hốc, lồng treo, giá nến dọc vách xa của hầm. Chỉ ở mặt tường quay về máy quay và mỏng hơn tầm với của người đi sát tường nên không đụng lưới va chạm. */
export function wallDecor(d, chunkAt, flames) {
  if (d.town || d.wild) return;
  const rng = makeRng(d.start.cx * 131 + d.start.cz * 17 + d.rooms.length), torches = new Set(d.torches.map((t) => `${Math.floor(t.x / 2)},${Math.floor(t.z / 2)}`));
  const art = d.region === 'den' ? ['cage', 'bonepile', 'bonepile'] : WALL_ART;
  let bag = [];
  for (let z = 1; z < d.size; z++) for (let x = 1; x < d.size; x++) {
    // Tường cao: ba ô phía sau đều đặc, giống wallHeight trong level.js.
    if (cellAt(d, x, z) || cellAt(d, x - 1, z) || cellAt(d, x, z - 1) || cellAt(d, x - 1, z - 1)) continue;
    for (const [nx, nz] of [[1, 0], [0, 1]]) {
      const along = nx ? z : x;
      // Cột ốp đứng ở mỗi ô thứ ba; góc phòng và ô có đuốc để trống.
      if (cellAt(d, x + nx, z + nz) !== 1 || along % 3 === 0 || torches.has(`${x + nx},${z + nz}`) || cellAt(d, x + nx + nz, z + nz + nx) !== 1 || cellAt(d, x + nx - nz, z + nz - nx) !== 1 || !rng.chance(0.3)) continue;
      if (d.exits?.some((e) => Math.abs(e.x - x) + Math.abs(e.z - z) < 4)) continue;
      if (!bag.length) bag = [...art];
      const kind = bag.splice(rng.int(0, bag.length - 1), 1)[0], b = chunkAt(x + nx, z + nz).trim;
      b.at(toWorld(x) + nx, 0, toWorld(z) + nz, Math.atan2(nx, nz));
      if (!b.prop(kind) || kind !== 'candelabra') continue;
      for (const [i, w] of WICKS.entries()) {
        P.set(w[0], w[1] + 0.02, w[2] + 0.45).applyMatrix4(b.frame);
        flames.push({ x: P.x, y: P.y, z: P.z, scale: 0.24, phase: i * 1.7 + x });
      }
    }
  }
}

export { SHAPE, STONE, DARK, IRON, WOOD, EMBER, BONE, SOCKET };
