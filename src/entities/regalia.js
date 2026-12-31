// Đồ của lính Tử Linh Sư, khoác thêm lên khung xương lúc chơi: Đô Đốc cũng gọi lính bằng model `skeleton` nên không nướng vào GLB.
// Dựng ngay trong tư thế nghỉ của khung xương, tọa độ [ngang, cao, trước]; bên trái nhân vật là x dương.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, ball, blade, makeMaterial, mat, robe, surf, tube } from './models/kit.js';

const TAU = Math.PI * 2, JADE = 0x2ff0a4;
const PLATE = mat(0xb9ae94, 0.1, 0.62), IRON = mat(0x34333a, 0.7, 0.45), TRIM = mat(0x4a4038, 0.5, 0.5), HIDE = mat(0x241d1c, 0, 0.9), CLOTH = mat(0x9c927c, 0, 0.9), HEM = mat(0x4b3f36, 0, 0.85), FANG = mat(0xece2c6, 0, 0.5), SOUL = mat(0x1c6a50, 0, 0.4, 0.95); // giáp ghép bằng xương ngà để khác hẳn quái, chỉ SOUL mới lục

const dome = (r, reach) => new THREE.SphereGeometry(r, 14, 6, 0, TAU, 0, reach);

function helm(k) {
  k.add(dome(0.185, 1.5), PLATE, [0, 1.765, 0.01], [-0.12, 0, 0], [0.95, 1, 1.12]);
  k.add(tube([[-0.17, 1.79, 0.09], [0, 1.8, 0.215], [0.17, 1.79, 0.09]], [0.026, 0.04, 0.026], 6, 10), IRON);
  for (const s of [-1, 1]) k.add(ball(0.034, 8, 6), SOUL, [s * 0.062, 1.735, 0.175]); // mắt hồn, thấy được từ trên cao
  k.add(blade([[1.86, 0.22], [2.05, 0.1], [2.03, -0.12], [1.74, -0.3]], [[1.86, 0.16], [1.93, 0.05], [1.9, -0.1], [1.7, -0.22]], 0.05, 14), IRON); // sống mũ sắt
  for (const s of [-1, 1]) {
    k.add(tube([[s * 0.165, 1.8, 0.09], [s * 0.15, 1.69, 0.14], [s * 0.1, 1.6, 0.17]], [0.045, 0.05, 0.012], 5, 6), PLATE);
    k.add(tube([[s * 0.16, 1.86, 0.02], [s * 0.3, 1.94, 0], [s * 0.36, 2.1, 0.06]], [0.05, 0.036, 0.003], 6, 8), FANG);
  }
}

function pauldrons(k) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.add(dome(0.19 - i * 0.018, 1.45), i % 2 ? HIDE : PLATE, [s * (0.25 + i * 0.055), 1.5 - i * 0.065, -0.005], [0, 0, -s * (0.35 + i * 0.3)], [1, 0.85, 1.1]);
    k.add(tube([[s * 0.27, 1.63, -0.01], [s * 0.36, 1.78, -0.03], [s * 0.38, 1.94, -0.02]], [0.055, 0.036, 0.003], 6, 8), FANG);
    k.add(tube([[s * 0.36, 1.57, -0.01], [s * 0.5, 1.66, -0.02], [s * 0.56, 1.78, -0.01]], [0.045, 0.03, 0.003], 6, 8), FANG);
  }
  k.add(surf(10, 5, (u, v) => { const a = (u - 0.5) * 2.5; return [Math.sin(a) * (0.215 - v * 0.03), 1.5 - v * 0.27, Math.cos(a) * (0.2 - v * 0.02)]; }, true), PLATE);
  k.add(ball(0.045, 8, 6), SOUL, [0, 1.38, 0.2]);
}

// Khiên đuôi nhọn, dựng thẳng trước mặt rồi mới xoay vào mu bàn tay trái.
function shield() {
  const k = new Kit(), half = (v) => 0.33 * (v < 0.4 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.4) / 0.6) ** 2)));
  const at = (x, v, lift = 0) => [x, 0.42 - 0.98 * v + (v === 0 ? 0.07 * (1 - (x / 0.33) ** 2) : 0), 0.09 * (1 - (x / 0.33) ** 2) + lift];
  k.add(surf(10, 12, (u, v) => at((u * 2 - 1) * half(v), v), true), IRON);
  for (const s of [-1, 1]) k.add(tube([0, 0.2, 0.4, 0.6, 0.8, 0.93, 1].map((v) => at(s * half(v), v)), [0.036, 0.036], 5, 18), PLATE);
  k.add(tube([-1, -0.5, 0, 0.5, 1].map((x) => at(x * 0.33, 0)), [0.036, 0.036], 5, 10), PLATE);
  // Sọ nổi giữa khiên, hai mắt và vệt hàm cháy hồn.
  k.add(ball(0.13, 12, 8), FANG, [0, 0.12, 0.1], [0, 0, 0], [1, 1, 0.55]);
  k.add(ball(0.085, 10, 6), FANG, [0, -0.02, 0.1], [0, 0, 0], [0.9, 0.9, 0.55]);
  for (const s of [-1, 1]) {
    k.add(ball(0.038, 8, 6), SOUL, [s * 0.05, 0.1, 0.165]);
    k.add(tube([[s * 0.1, 0.2, 0.1], [s * 0.22, 0.28, 0.1], [s * 0.24, 0.4, 0.09]], [0.035, 0.028, 0.004], 5, 6), FANG);
  }
  k.add(tube([[0, -0.12, 0.11], [0, -0.3, 0.1], [0, -0.48, 0.05]], [0.012, 0.03, 0.004], 5, 6), SOUL);
  const turn = new THREE.Matrix4().makeBasis(new THREE.Vector3(-0.707, 0.707, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.707, 0.707, 0));
  return k.build().applyMatrix4(turn.setPosition(0.69, 1.15, 0.01));
}

function hood(k) {
  //       trước  ngang  lên   xuống  tâm: vành mở trước mặt, gáy vuốt nhọn ra sau
  const R = [[0.13, 0.135, 0.17, 0.2, 1.74], [0.19, 0.17, 0.215, 0.23, 1.745], [0.13, 0.195, 0.24, 0.24, 1.75], [0, 0.215, 0.25, 0.24, 1.75], [-0.13, 0.19, 0.24, 0.22, 1.76], [-0.25, 0.125, 0.18, 0.15, 1.8], [-0.37, 0.06, 0.09, 0.08, 1.83], [-0.5, 0.003, 0.003, 0.003, 1.8]];
  k.add(surf(18, R.length - 1, (u, v) => {
    const [z, rx, top, low, y] = R[Math.round(v * (R.length - 1))], a = u * TAU, c = Math.cos(a);
    return [Math.sin(a) * rx, y + c * (c > 0 ? top : low), z + (v < 0.4 ? 0.05 * c : 0)];
  }, true), CLOTH);
  k.add(tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU, c = Math.cos(a); return [Math.sin(a) * 0.172, 1.745 + c * (c > 0 ? 0.217 : 0.232), 0.195 + 0.05 * c]; }), [0.017, 0.017], 5, 24), HEM);
}

function mantle(k) {
  k.add(robe([[1.6, 0.13, 0.12], [1.52, 0.27, 0.2], [1.38, 0.39, 0.28], [1.18, 0.43, 0.33]], { seg: 26, rows: 6, folds: 7, depth: 0.07, tatter: 0.2, sway: 0.3 }), CLOTH);
  k.add(ball(0.05, 8, 6), SOUL, [0, 1.5, 0.21]);
}

// Cầu hồn lớn trên đầu trượng, năm vuốt xương giữ.
function orb(k) {
  const [x, y, z] = [-0.625, 2.5, 0.015];
  k.add(ball(0.15, 16, 12), SOUL, [x, y, z]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, c = Math.cos(a), s = Math.sin(a), at = (r, h) => [x + c * r, y + h, z + s * r];
    k.add(tube([at(0.04, -0.32), at(0.17, -0.17), at(0.21, 0.02), at(0.12, 0.2)], [0.03, 0.03, 0.022, 0.002], 5, 9), FANG);
  }
}

const one = (fill) => () => { const k = new Kit(); fill(k); return k.build(); };
const WEAR = {
  skeleton: { head: one(helm), chest: one(pauldrons), hand_L: shield },
  skelmage: { head: one(hood), chest: one(mantle), weapon: one(orb) },
};
const cache = {};
let material;

// Gộp mọi món thành một lưới, mỗi món theo trọn một xương: mỗi lính chỉ tốn thêm một lưới để vẽ.
function outfit(type, bones) {
  return mergeGeometries(Object.entries(WEAR[type]).map(([bone, make]) => {
    const geo = make(), n = geo.attributes.position.count, at = bones.findIndex((b) => b.name === bone);
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(at), 4));
    return geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  }));
}

/** Khoác đồ riêng cho lính `type`. Mỗi khung xương chỉ gọi một lần; rig giả trong test thì bỏ qua. */
export function dress(rig, type) {
  if (!rig.skeleton || !WEAR[type]) return;
  if (!material) material = makeMaterial(JADE);
  const mesh = new THREE.SkinnedMesh(cache[type] ??= outfit(type, rig.skeleton.bones), material);
  mesh.bind(rig.skeleton, new THREE.Matrix4()); // đỉnh đã nằm sẵn trong tư thế nghỉ
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false; // khung bao tính ở tư thế nghỉ
  rig.parts.body.parent.add(mesh);
}

/** Dấu phe mình: xương ngà sáng, mắt cháy hồn, viền ngọc mảnh. Thân mà cũng ngả ngọc thì cả toán dính thành một cụm. */
export function pledge(rig) {
  rig.setTint?.(0x1f9e6e);
  rig.dye?.(0xfff0d2);
  rig.material?.userData.edge?.value.set(JADE).multiplyScalar(0.3);
}
