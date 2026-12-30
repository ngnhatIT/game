// Chỗ nào ăn thuốc nhuộm. Tính theo từng mảnh lưới liền nhau chứ không theo từng điểm ảnh: độ nhám nướng loang từ 1 xuống 0,75 lần
// nên vải và da chồng lên nhau ở từng điểm, còn trung bình cả mảnh thì tách bạch, và màu không bao giờ loang thành đốm trên một tấm vải.
import { BufferAttribute } from 'three';

const SIZE = 1024; // đọc lại ảnh ở cỡ này là đủ để lấy trung bình
const linear = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4));

/** Độ ăn màu của một mảnh theo màu (tuyến tính), nhám, kim loại, phần tự sáng trung bình: 0 không ăn, 0,5 vải sáng, 1 vải sẫm. */
export function takes(r, g, b, rough, metal, glow) {
  const top = Math.max(r, g, b), sat = top && (top - Math.min(r, g, b)) / top, brown = r >= g && g >= b && r > b && (g - b) / (r - b) > 0.17 && sat > 0.45;
  if (metal > 0.25 || glow > 0.12) return 0;
  const cloth = rough > (brown ? 0.74 : 0.7) || (rough > 0.58 && sat > 0.6 && !brown); // da thuộc nâu nằm giữa vải và xương; vải bóng thì phải có màu
  const enamel = rough < 0.5 && sat > 0.8 && top > 0.06 && !brown; // mặt khiên sơn men: bóng nhưng màu rất đậm, băng và ngọc nhạt hơn nhiều
  return !cloth && !enamel ? 0 : 0.3 * r + 0.59 * g + 0.11 * b > 0.1 ? 0.5 : 1;
}

/** Gom tam giác thành mảnh liền (đỉnh trùng chỗ coi là một), trả `each(mảnh)` cho mọi đỉnh. */
export function byPiece(geometry, color, orm, glow, size, each) {
  const { position: P, uv: U } = geometry.attributes, I = geometry.index, root = new Int32Array(P.count), seen = new Map();
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < P.count; i++) {
    const key = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`, first = seen.get(key);
    if (first === undefined) seen.set(key, i);
    root[i] = first ?? i;
  }
  for (let t = 0; t < I.count; t += 3) { const a = find(I.getX(t)); root[find(I.getX(t + 1))] = a; root[find(I.getX(t + 2))] = a; }
  const sums = new Map();
  for (let t = 0; t < I.count; t += 3) {
    const [a, b, c] = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], ux = P.getX(b) - P.getX(a), uy = P.getY(b) - P.getY(a), uz = P.getZ(b) - P.getZ(a), vx = P.getX(c) - P.getX(a), vy = P.getY(c) - P.getY(a), vz = P.getZ(c) - P.getZ(a);
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) + 1e-12, id = find(a);
    const at = (v) => Math.min(size - 1, Math.max(0, Math.floor((v - Math.floor(v)) * size))), o = 4 * (at((U.getY(a) + U.getY(b) + U.getY(c)) / 3) * size + at((U.getX(a) + U.getX(b) + U.getX(c)) / 3));
    let s = sums.get(id);
    if (!s) sums.set(id, (s = [0, 0, 0, 0, 0, 0, 0]));
    s[0] += area * linear[color[o]]; s[1] += area * linear[color[o + 1]]; s[2] += area * linear[color[o + 2]];
    s[3] += (area * orm[o + 1]) / 255; s[4] += (area * orm[o + 2]) / 255; s[5] += (area * Math.max(glow[o], glow[o + 1], glow[o + 2])) / 255; s[6] += area;
  }
  const got = new Map();
  for (const [id, s] of sums) got.set(id, each(...s.slice(0, 6).map((v) => v / s[6]), s[6]));
  return (i) => got.get(find(i)) ?? 0;
}

const read = new WeakMap();
function pixels(image) {
  if (!read.has(image)) {
    const ctx = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, SIZE, SIZE);
    read.set(image, ctx.getImageData(0, 0, SIZE, SIZE).data);
  }
  return read.get(image);
}

/** Ghi thuộc tính `aDye` lên lưới, một lần cho mỗi lưới; mọi người mặc cùng bộ dùng chung. */
export function markDye(geometry, { map, roughnessMap, emissiveMap }) {
  if (geometry.attributes.aDye || !map?.image || typeof document === 'undefined') return;
  const of = byPiece(geometry, pixels(map.image), pixels(roughnessMap.image), pixels(emissiveMap.image), SIZE, takes), n = geometry.attributes.position.count;
  geometry.setAttribute('aDye', new BufferAttribute(Uint8Array.from({ length: n }, (_, i) => of(i) * 255), 1, true));
}
