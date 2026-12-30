import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { REGIONS } from '../world/regions.js';

// Dấu vùng trên mình quái thường: rêu, vỏ than, nhũ băng, muối, hà... mọc thẳng từ da, gộp luôn vào lưới thân nên không thêm lần vẽ nào.
// Mỗi dòng: [hình, số cụm, cỡ (m), chỗ mọc, các màu]. Kênh màu vượt 1 là phần tự sáng. Chỗ mọc: up vai và lưng, any khắp thân, low từ gối trở xuống.
const SHAPES = {
  spike: (a) => ({ g: cone(0.24, 5), n: 3, lean: 0.5, ...a }),
  cube: (a) => ({ g: new THREE.BoxGeometry(0.6, 0.6, 0.6).translate(0, 0.2, 0), n: 3, lean: 0.9, ...a }),
  tuft: (a) => ({ g: cone(0.13, 3), n: 5, lean: 0.75, ...a }),
  lump: (a) => ({ g: new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.55, 1), n: 2, lean: 0.35, ...a }),
  plate: (a) => ({ g: new THREE.IcosahedronGeometry(0.6, 0).scale(1, 0.4, 0.8), n: 2, lean: 0.5, ...a }),
  cup: (a) => ({ g: new THREE.CylinderGeometry(0.2, 0.42, 0.45, 6, 1, true).translate(0, 0.2, 0), n: 4, lean: 0.4, ...a }), // hà bám
  strand: (a) => ({ g: frond(), n: 3, lean: 0.12, hang: true, ...a }), // rong, dải vải: rủ thẳng xuống
  cap: (a) => ({ g: cone(0.5, 7).scale(1, 0.55, 1).translate(0, 0.35, 0), n: 3, lean: 0.4, ...a }), // mũ nấm
};
const cone = (r, sides) => new THREE.ConeGeometry(r, 1, sides, 1, true).translate(0, 0.42, 0);
// Dải nhọn đuôi, uốn lượn; tấm phẳng đều nhìn như que cứng.
function frond() {
  const g = new THREE.PlaneGeometry(0.34, 1.5, 1, 4).translate(0, -0.75, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = -p.getY(i) / 1.5;
    p.setX(i, p.getX(i) * (1 - 0.85 * t * t) + Math.sin(t * 5) * 0.09);
    p.setZ(i, Math.sin(t * 4) * 0.12);
  }
  g.computeVertexNormals();
  return g;
}
export const BITS = {
  wild: [['lump', 6, 0.2, 'up', [0.1, 0.17, 0.04], [0.15, 0.2, 0.06]], ['tuft', 5, 0.24, 'up', [0.17, 0.12, 0.06]]],
  swamp: [['strand', 11, 0.3, 'any', [0.05, 0.13, 0.03], [0.1, 0.17, 0.04]], ['cap', 5, 0.13, 'up', [0.3, 0.42, 0.12]]],
  ash: [['plate', 8, 0.22, 'up', [0.05, 0.045, 0.05], [0.09, 0.085, 0.09]], ['spike', 4, 0.13, 'up', [2.2, 0.55, 0.08]]],
  abbey: [['lump', 7, 0.13, 'up', [0.72, 0.62, 0.42]], ['strand', 7, 0.2, 'any', [0.6, 0.5, 0.34]], ['spike', 3, 0.12, 'up', [2, 1.15, 0.4]]],
  frost: [['spike', 9, 0.24, 'up', [0.42, 0.66, 0.85], [0.6, 0.8, 0.95]], ['lump', 7, 0.18, 'up', [0.75, 0.82, 0.95]]],
  salt: [['cube', 13, 0.13, 'up', [0.8, 0.66, 0.64], [0.9, 0.84, 0.82]], ['cube', 6, 0.1, 'low', [0.85, 0.75, 0.72]]],
  harbor: [['cup', 11, 0.12, 'any', [0.5, 0.48, 0.4], [0.36, 0.38, 0.34]], ['strand', 7, 0.3, 'up', [0.07, 0.12, 0.07]]],
  mill: [['tuft', 13, 0.34, 'any', [0.62, 0.42, 0.12], [0.48, 0.31, 0.1]]],
  coral: [['spike', 10, 0.27, 'up', [0.75, 0.2, 0.34], [0.85, 0.42, 0.3]], ['cap', 5, 0.12, 'any', [0.12, 0.9, 0.95]]],
  den: [['cap', 8, 0.17, 'up', [0.5, 0.2, 0.09], [0.62, 0.42, 0.24]], ['tuft', 6, 0.22, 'any', [0.12, 0.08, 0.05]]],
  sunken: [['strand', 10, 0.28, 'any', [0.06, 0.2, 0.14]], ['cup', 7, 0.11, 'up', [0.52, 0.6, 0.5]]],
  foundry: [['plate', 7, 0.2, 'up', [0.12, 0.1, 0.1]], ['lump', 6, 0.1, 'any', [2.4, 0.8, 0.12]]],
  ossuary: [['spike', 11, 0.26, 'up', [0.72, 0.64, 0.46], [0.55, 0.47, 0.33]]],
  icehall: [['spike', 14, 0.3, 'up', [0.25, 0.6, 0.95], [0.45, 0.8, 1.1]]],
  wreck: [['cup', 14, 0.13, 'any', [0.5, 0.46, 0.36], [0.4, 0.34, 0.26]], ['strand', 5, 0.3, 'up', [0.16, 0.12, 0.05]]],
  ferry: [['strand', 9, 0.24, 'any', [0.6, 0.48, 0.24], [0.5, 0.16, 0.08]]],
  mine: [['cube', 9, 0.15, 'up', [0.85, 0.5, 0.42], [0.92, 0.74, 0.68]], ['spike', 5, 0.2, 'up', [0.95, 0.6, 0.5]]],
  bridal: [['strand', 12, 0.3, 'any', [0.72, 0.62, 0.62], [0.5, 0.42, 0.44]], ['lump', 5, 0.1, 'up', [0.6, 0.08, 0.14]]],
  crypt1: [['lump', 7, 0.12, 'up', [0.7, 0.56, 0.32]], ['spike', 3, 0.1, 'up', [2, 1, 0.3]]],
  crypt2: [['strand', 9, 0.26, 'any', [0.06, 0.16, 0.12]], ['cap', 5, 0.12, 'up', [0.2, 0.8, 0.85]]],
  crypt3: [['spike', 10, 0.24, 'up', [0.12, 0.07, 0.15], [0.55, 0.2, 1.7]]],
  rift: [['spike', 12, 0.27, 'up', [0.1, 0.06, 0.16], [0.7, 0.25, 1.9]]],
};
// Chỉ lính có mặt ở nhiều vùng; quái bản địa (băng, muối, chết đuối...) đã có hình riêng.
const COMMON = new Set(['ghoul', 'cultist', 'knight', 'skeleton', 'skelmage', 'golem', 'archer', 'hound', 'brute']);

const UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), P = new THREE.Vector3(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Vector3();

/** Chép lưới thân rồi mọc thêm cụm của vùng. Mỗi cụm theo đúng các xương của đỉnh da nó bám vào. */
export function overgrow(source, rows, seed) {
  const rng = makeRng(seed), { position: pos, normal: nor } = source.attributes, more = { position: [], normal: [], aBit: [] }, roots = [], faces = [];
  source.computeBoundingBox();
  const { min, max } = source.boundingBox, tall = max.y - min.y, long = Math.max(tall, max.z - min.z), size = Math.min(1.25, long / 1.75);
  for (const [shape, count, reach, where, ...colors] of rows) {
    const { g, n, lean, hang } = SHAPES[shape](), spots = [];
    for (let tries = 0; tries < 900 && spots.length < count; tries++) {
      const i = rng.int(0, pos.count - 1), h = (pos.getY(i) - min.y) / tall, up = nor.getY(i);
      if (where === 'low' ? h > 0.38 : where === 'up' ? h < 0.5 || up < 0.15 : h < 0.2 || up < -0.4) continue;
      P.fromBufferAttribute(pos, i);
      if (nor.getZ(i) > 0.5 && h > 0.84) continue; // chừa mặt
      if (spots.some((s) => s.at.distanceTo(P) < reach * size * 0.75)) continue;
      spots.push({ i, at: P.clone() });
    }
    for (const { i, at } of spots) for (let k = 0; k < n; k++) {
      N.fromBufferAttribute(nor, i).addScaledVector(UP, hang ? 0 : 0.35);
      const room = hang ? (at.y - min.y) * 0.3 : 9, s = Math.min(room, reach * size * rng.range(0.6, 1.25) * (k ? 0.72 : 1)), tint = rng.pick(colors), shade = rng.range(0.75, 1.2), base = roots.length;
      N.x += rng.range(-lean, lean); N.y += rng.range(-lean, lean) * 0.5; N.z += rng.range(-lean, lean);
      N.normalize();
      if (hang) Q.setFromAxisAngle(UP, Math.atan2(N.x, N.z) + rng.range(-0.3, 0.3)); else Q.setFromUnitVectors(UP, N);
      T.copy(at).addScaledVector(N, hang ? 0.012 : -0.02);
      T.x += rng.range(-0.3, 0.3) * s * (k ? 1 : 0); T.z += rng.range(-0.3, 0.3) * s * (k ? 1 : 0);
      for (let j = 0; j < g.attributes.position.count; j++) {
        V.fromBufferAttribute(g.attributes.position, j);
        const tip = Math.min(1, Math.abs(V.y));
        V.multiplyScalar(s).applyQuaternion(Q).add(T);
        more.position.push(V.x, V.y, V.z);
        V.fromBufferAttribute(g.attributes.normal, j).applyQuaternion(Q);
        more.normal.push(V.x, V.y, V.z);
        const c = shade * (hang ? 1.15 - 0.35 * tip : 0.7 + 0.45 * tip); // chân cụm sẫm cho dính vào thân
        more.aBit.push(...tint.map((v) => (v > 1 ? v : Math.max(0.004, v * c))));
        roots.push(i);
      }
      const ix = g.index;
      for (let j = 0; j < (ix ? ix.count : g.attributes.position.count); j++) faces.push(pos.count + base + (ix ? ix.getX(j) : j));
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry(), all = pos.count + roots.length;
  for (const [name, a] of Object.entries(source.attributes)) {
    const w = a.itemSize, b = new THREE.BufferAttribute(new a.array.constructor(all * w), w, a.normalized);
    for (let i = 0; i < all; i++) for (let c = 0; c < w; c++) b.setComponent(i, c, a.getComponent(i < pos.count ? i : roots[i - pos.count], c));
    if (more[name]) b.array.set(more[name], pos.count * w);
    out.setAttribute(name, b);
  }
  const bit = new Float32Array(all * 3);
  bit.set(more.aBit, pos.count * 3);
  out.setAttribute('aBit', new THREE.BufferAttribute(bit, 3));
  out.setIndex([...source.index.array, ...faces]);
  return out;
}

const kept = new Map(); // ngăn vùng -> {region, grown}: mỗi ngăn chỉ dựng một vùng một lúc, nên lưới sống đúng bằng bầy quái của ngăn đó

/** Khoác dấu vùng cho một con vừa sinh ra. Rig dựng bằng code không có lưới xương thì thôi. */
export function wearRegion({ parts }, type, region) {
  if (!parts?.body?.isSkinnedMesh || !COMMON.has(type)) return;
  const slot = REGIONS[region]?.slot;
  if (kept.get(slot)?.region !== region) {
    for (const g of kept.get(slot)?.grown.values() ?? []) g.dispose();
    kept.set(slot, { region, grown: new Map() });
  }
  const { grown } = kept.get(slot);
  for (const name of ['body', 'armor0']) {
    const part = parts[name];
    if (!part) continue;
    const source = (part.userData.bare ??= part.geometry), rows = BITS[region], key = `${type}:${name}`;
    if (rows && !grown.has(key)) grown.set(key, overgrow(source, name === 'body' ? rows : rows.map(([s, n, ...r]) => [s, Math.ceil(n * 0.5), ...r]), key.length * 977 + type.charCodeAt(0)));
    part.geometry = rows ? grown.get(key) : source;
    // Mảnh nhỏ không cần bóng riêng: lượt bóng chỉ vẽ thân gốc, bớt được ba lần vẽ lại.
    part.onBeforeShadow = () => part.geometry.setDrawRange(0, source.index.count);
    part.onAfterShadow = () => part.geometry.setDrawRange(0, Infinity);
  }
}
