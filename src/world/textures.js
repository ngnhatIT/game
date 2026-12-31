import * as THREE from 'three';
import { makeRng } from '../core/rng.js';

// Nội suy sẵn theo cột để mỗi octave chỉ tốn vài phép nhân trên mỗi pixel.
function addNoise(out, size, period, amp, rng) {
  const grid = Float32Array.from({ length: period * period }, rng.next);
  const cell = new Int32Array(size), next = new Int32Array(size), frac = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const p = (i * period) / size, f = p % 1;
    cell[i] = Math.floor(p);
    next[i] = (cell[i] + 1) % period;
    frac[i] = f * f * (3 - 2 * f);
  }
  for (let y = 0, k = 0; y < size; y++) {
    const r0 = cell[y] * period, r1 = next[y] * period, fy = frac[y];
    for (let x = 0; x < size; x++, k++) {
      const a = cell[x], b = next[x], fx = frac[x];
      const top = grid[r0 + a] + (grid[r0 + b] - grid[r0 + a]) * fx;
      const bot = grid[r1 + a] + (grid[r1 + b] - grid[r1 + a]) * fx;
      out[k] += (top + (bot - top) * fy) * amp;
    }
  }
}

/** Nhiễu fbm lặp được, giá trị 0..1. */
export function fbm(size, period, octaves, rng) {
  const out = new Float32Array(size * size);
  let total = 0;
  for (let i = 0, amp = 1; i < octaves; i++, amp *= 0.5) total += amp;
  for (let i = 0, amp = 1; i < octaves; i++, amp *= 0.5) addNoise(out, size, period << i, amp / total, rng);
  return out;
}

/** 4 kênh nhiễu độc lập, dùng chung cho sương, lửa và biến thiên mặt sàn. */
export function makeNoiseTexture(rng, size = 256) {
  const data = new Uint8Array(size * size * 4);
  for (let c = 0; c < 4; c++) {
    const n = fbm(size, 4 << (c >> 1), 5, rng);
    for (let i = 0; i < n.length; i++) data[i * 4 + c] = Math.min(255, Math.max(0, (n[i] - 0.5) * 1.7 + 0.5) * 255);
  }
  return finish(data, size, THREE.NoColorSpace);
}

function finish(data, size, colorSpace) {
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.colorSpace = colorSpace;
  t.needsUpdate = true;
  return t;
}

/** Vân mặt đất nướng từ Blender (tools/blender/ground.py): `map` là màu kèm độ cao ở alpha, `detail` là pháp tuyến x, y và độ nhám. Dùng chung mọi vùng nên không được hủy theo vùng. */
export const GROUND = {};
/** Một lần lặp phủ bao nhiêu đơn vị world, theo `span` trong ground.py. */
export const GROUND_SPAN = { soil: 6, flag: 8, ash: 7, mud: 7, snow: 8, tile: 8, paver: 8, knuckle: 8, ice: 8, deck: 6, slate: 8, salt: 8, quay: 7, pier: 6, reef: 7, parish: 8, sluice: 8, marrow: 8, raft: 8, brine: 8, herring: 7, crag: 4 };
/** Hai chất của mỗi vùng: nền chính, và chất tràn lên theo mảng (màu lấy từ `dust`, không có thì `dirt` trong looks.js). */
export const SURFACES = {
  town: ['flag', 'soil'], wild: ['soil', 'mud'], swamp: ['mud', 'soil'], ash: ['ash', 'ash'], abbey: ['flag', 'snow'], frost: ['snow', 'snow'],
  salt: ['salt', 'salt'], harbor: ['quay', 'reef'], coral: ['reef', 'mud'], mill: ['soil', 'mud'],
  crypt1: ['flag', 'soil'], crypt2: ['flag', 'mud'], crypt3: ['flag', 'ash'], den: ['soil', 'mud'],
};

export async function loadGround() {
  const loader = new THREE.TextureLoader().setPath(`${import.meta.env.BASE_URL}textures/`);
  const load = async (file, colorSpace) => {
    const t = await loader.loadAsync(file);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.colorSpace = colorSpace;
    return t;
  };
  await Promise.all(Object.keys(GROUND_SPAN).map(async (id) => {
    const [map, detail] = await Promise.all([load(`${id}.webp`, THREE.SRGBColorSpace), load(`${id}-n.webp`, THREE.NoColorSpace)]);
    GROUND[id] = { map, detail };
  }));
}

/** Số đơn vị world mà một lần lặp texture phủ. */
export const TEXTURE_SPAN = { floor: 8, wall: 4, rock: 2.5 };

function floorBlocks(rng) {
  const n = 8, owner = new Array(n * n).fill(null), blocks = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (owner[y * n + x]) continue;
    const [w, h] = rng.pick([[2, 2], [2, 2], [2, 1], [1, 2], [1, 1]]);
    const cells = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells.push(((y + j) % n) * n + ((x + i) % n));
    const fits = cells.every((c) => !owner[c]);
    const b = { x, y, w: fits ? w : 1, h: fits ? h : 1 };
    for (const c of fits ? cells : [y * n + x]) owner[c] = b;
    blocks.push(b);
  }
  return { blocks, at: (x, y) => owner[Math.floor(y) * n + Math.floor(x)] };
}

function wallBlocks(rng) {
  const span = TEXTURE_SPAN.wall, rowH = 0.5, rows = [], blocks = [];
  for (let r = 0; r < span / rowH; r++) {
    const cuts = Array.from({ length: 5 }, () => rng.range(0.55, 1.1));
    const k = span / cuts.reduce((a, b) => a + b);
    let x = rng.range(0, 0.8);
    rows.push(cuts.map((c) => {
      const b = { x: x % span, y: r * rowH, w: c * k, h: rowH };
      x += c * k;
      blocks.push(b);
      return b;
    }));
  }
  return {
    blocks,
    at: (x, y) => rows[Math.floor(y / rowH)].find((b) => (x - b.x + span) % span < b.w) ?? rows[Math.floor(y / rowH)][0],
  };
}

/** pattern 'rock' là đá trơn không mạch, dùng cho cột, quan tài, gạch vụn. */
export function makeStoneTextures({ size, pattern, seed }) {
  const rng = makeRng(seed), span = TEXTURE_SPAN[pattern], unit = span / size;
  const coarse = fbm(size, 4, 4, rng), warp = fbm(size, 16, 3, rng), fine = fbm(size, size >> 3, 3, rng);
  const layout = pattern === 'floor' ? floorBlocks(rng) : pattern === 'wall' ? wallBlocks(rng) : null;
  for (const b of layout?.blocks ?? []) {
    b.tone = rng.range(0.78, 1.16);
    b.warm = rng.range(-0.05, 0.06);
    b.lift = rng.range(-0.02, 0.03);
    b.tx = rng.range(-0.022, 0.022);
    b.ty = rng.range(-0.022, 0.022);
    const a = rng.range(0, Math.PI);
    b.crack = rng.chance(pattern === 'floor' ? 0.4 : 0.16);
    b.cx = Math.cos(a); b.cy = Math.sin(a);
    b.fork = rng.range(0.6, 1.4);
  }
  const height = new Float32Array(size * size), map = new Uint8Array(size * size * 4), rough = new Uint8Array(size * size * 4);
  const joint = pattern === 'floor' ? 0.035 : 0.022;

  for (let py = 0, k = 0; py < size; py++) for (let px = 0; px < size; px++, k++) {
    const n = coarse[k] - 0.5, w = warp[k] - 0.5, f = fine[k] - 0.5;
    let solid = 1, edge = 0, crack = 0, tone = 1, warm = 0, h = n * 0.05 + w * 0.035 + f * 0.022;
    if (layout) {
      const x = px * unit, y = py * unit, b = layout.at(x, y);
      const lx = (x - b.x + span) % span, ly = (y - b.y + span) % span;
      const qx = Math.min(lx, b.w - lx), qy = Math.min(ly, b.h - ly), r = 0.06;
      let d = Math.min(qx, qy);
      if (qx < r && qy < r) d = r - Math.hypot(r - qx, r - qy);
      // Trừ nhiễu mạnh ở vài chỗ tạo mép sứt.
      d += w * 0.07 + f * 0.02 - Math.max(0, n - 0.15) * 0.3;
      const s = Math.min(1, Math.max(0, (d - joint * 0.4) / joint));
      solid = s * s * (3 - 2 * s);
      edge = Math.max(0, 1 - Math.abs(d - joint * 2.2) / 0.05) * solid;
      if (b.crack) {
        const ox = lx - b.w / 2, oy = ly - b.h / 2;
        const main = ox * b.cx + oy * b.cy + n * 0.75 + w * 0.3;
        const fork = ox * b.cy * b.fork - oy * b.cx + w * 0.7 + n * 0.4;
        crack = Math.max(0, 1 - Math.abs(main) / 0.017);
        if (main > 0) crack = Math.max(crack, 0.8 - Math.abs(fork) / 0.014);
      }
      tone = b.tone; warm = b.warm;
      h = h * solid + solid * (0.075 + b.lift + (lx - b.w / 2) * b.tx + (ly - b.h / 2) * b.ty) - crack * 0.04;
    }
    height[k] = h;
    const wear = 1 + n * 0.4 + w * 0.22 + f * 0.5 + edge * 0.13;
    const lum = (solid * tone * wear * 0.47 + (1 - solid) * (0.17 + f * 0.1)) * (1 - crack * 0.6);
    const hue = warm + n * 0.08;
    map[k * 4] = Math.min(1, Math.max(0, lum * (1.0 + hue))) * 255;
    map[k * 4 + 1] = Math.min(1, Math.max(0, lum * 0.975)) * 255;
    map[k * 4 + 2] = Math.min(1, Math.max(0, lum * (0.955 - hue))) * 255;
    map[k * 4 + 3] = Math.min(1, Math.max(0, layout ? h * 5 + 0.3 : h * 9 + 0.5)) * 255; // độ cao: nước và bụi đọng ở chỗ trũng
    rough[k * 4 + 3] = 255;
    rough[k * 4 + 1] = Math.min(1, Math.max(0.3, 0.95 - solid * 0.2 - edge * 0.12 + f * 0.3 + n * 0.25)) * 255;
  }

  const normal = new Uint8Array(size * size * 4), mask = size - 1, scale = 0.5 / unit;
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) {
    const dx = (height[y * size + ((x - 1) & mask)] - height[y * size + ((x + 1) & mask)]) * scale;
    const dy = (height[((y - 1) & mask) * size + x] - height[((y + 1) & mask) * size + x]) * scale;
    const inv = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
    normal[k * 4] = dx * inv + 127.5;
    normal[k * 4 + 1] = dy * inv + 127.5;
    normal[k * 4 + 2] = inv + 127.5;
    normal[k * 4 + 3] = 255;
  }
  return {
    map: finish(map, size, THREE.SRGBColorSpace),
    normalMap: finish(normal, size, THREE.NoColorSpace),
    roughnessMap: finish(rough, size, THREE.NoColorSpace),
  };
}
