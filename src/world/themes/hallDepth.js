import * as THREE from 'three';
import { CELL } from '../../core/config.js';
import { cellAt, toCell, toWorld } from '../dungeon.js';
import { instanceProps, prop } from '../propModels.js';
import { Builder } from '../props.js';
import { ceiling } from '../wildProps.js';
import { HALLS, channels, hallRing, hash, markSite, models } from './halls.js';

// Chiều sâu cho hầm: tầng tường thứ hai, vòm cửa, trụ gãy nhô từ vực làm tiền cảnh, lưới sắt nhìn xuống tầng dưới, luồng sáng ngoài vách.
// Tất cả chỉ để ngắm: không ghi vào bản đồ, không dùng chuỗi ngẫu nhiên chung.
const TIER = 3.25, WALL = 3.4;

/** Đoạn tường tầng trên: {x, z, nx, nz} trong world, lùi sau mép tường một ô. */
export function tiers(d, wallHeight) {
  const out = [];
  if (HALLS[d.region]?.open) return out;
  for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) for (const [nx, nz] of [[1, 0], [0, 1]]) {
    if (wallHeight(d, x, z) < 2 || !cellAt(d, x + nx, z + nz)) continue;
    const wx = toWorld(x) - nx * 0.6, wz = toWorld(z) - nz * 0.6;
    if ([-0.9, 0.9].every((k) => ceiling(d, wx + nz * k, wz + nx * k) > TIER + WALL + 0.4)) out.push({ x: wx, z: wz, nx, nz, cx: x, cz: z });
  }
  return out;
}

/** Cửa mở ở hai cạnh xa của phòng, rộng hai tới ba ô: chỗ dựng vòm. */
export function doorways(d) {
  const out = [], mark = markSite(d), runs = channels(d);
  for (const r of d.rooms) for (const nz of [0, 1]) {
    const from = nz ? r.x : r.z, len = nz ? r.w : r.h, open = (k) => cellAt(d, nz ? k : r.x - 1, nz ? r.z - 1 : k) > 0;
    for (let k = from; k < from + len; k++) {
      if (!open(k) || open(k - 1)) continue;
      let w = 1;
      while (open(k + w)) w++;
      const mid = (k + w / 2) * CELL, x = nz ? mid : r.x * CELL - 0.35, z = nz ? r.z * CELL - 0.35 : mid;
      if (w < 2 || w > 3 || d.exits.some((e) => Math.hypot(toWorld(e.x) - x, toWorld(e.z) - z) < 7) || (mark && Math.hypot(mark.x - x, mark.z - z) < 7) || runs.some((c) => Math.abs(toWorld(c.x) - x) < w + 1 && Math.abs(c.z * CELL - z) < 2)) continue;
      out.push({ x, z, w, yaw: nz ? 0 : Math.PI / 2 });
    }
  }
  return out;
}

/** Tiền cảnh mọc từ vực phía gần máy quay: đỉnh luôn dưới tia nhìn tới ô đi được gần nhất. */
export function ruins(d) {
  const out = [];
  if (HALLS[d.region]?.open) return out;
  for (let z = -4; z < d.size + 5; z++) for (let x = -4; x < d.size + 5; x++) {
    let gap = 9;
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (cellAt(d, x + i, z + j)) gap = Math.min(gap, Math.max(Math.abs(i), Math.abs(j)));
    const r = hash(x + 40, z + 40, 31);
    if (gap < 2 || gap > 4 || !r.chance(0.3)) continue;
    const wx = toWorld(x) + r.range(-0.5, 0.5), wz = toWorld(z) + r.range(-0.5, 0.5), tops = [[0, 0], [1.1, -1.1], [-1.1, 1.1], [-0.9, -0.9]].map(([u, v]) => ceiling(d, wx + u, wz + v)), top = Math.min(...tops);
    if (top > 9 || top < 0.8 || out.some((o) => Math.hypot(o.x - wx, o.z - wz) < 4.2)) continue;
    out.push({ x: wx, z: wz, top: Math.min(3.4, top - 0.3), yaw: r.range(-0.4, 0.4), pick: r.next(), k: r.range(1, 1.25) });
  }
  return out;
}

/** Ô sàn thay bằng lưới sắt, mỗi phòng vừa một ô 2x2: [x0, z0, x1, z1] world. */
export function pits(d) {
  const out = [], runs = channels(d), mark = markSite(d);
  if (d.wild || d.town || HALLS[d.region]?.open || d.region === 'den') return out;
  const keep = [...d.exits, d.waypoint, d.chest, d.shrine, ...(d.shrines ?? []), mark?.cells[1]].filter(Boolean);
  for (const r of d.rooms) {
    const rng = hash(r.x, r.z, 37);
    for (let want = r === d.start || r.w * r.h > 90 ? 2 : 1, tries = 0; want && tries < 40; tries++) {
      const long = rng.chance(0.5), w = long ? 3 : 2, h = long ? 2 : 3, x = rng.int(r.x + 1, r.x + r.w - 1 - w), z = rng.int(r.z + 1, r.z + r.h - 1 - h);
      let clear = true;
      for (let j = -1; clear && j <= h; j++) for (let i = -1; i <= w; i++) if (cellAt(d, x + i, z + j) !== 1) clear = false;
      if (!clear || keep.some((k) => Math.hypot(k.x - x - w / 2, k.z - z - h / 2) < 4) || runs.some((c) => c.x >= x - 1 && c.x <= x + w && c.z < z + h + 1 && c.z + c.len > z - 1) || d.track?.some((c) => c.x >= x - 1 && c.x <= x + w && c.z >= z - 1 && c.z <= z + h)) continue;
      if (d.obstacles.some((o) => o.x >= x - 1 && o.x <= x + w && o.z >= z - 1 && o.z <= z + h) || out.some((p) => Math.hypot(p[0] - x * CELL, p[1] - z * CELL) < 9)) continue;
      out.push([x * CELL + 0.25, z * CELL + 0.25, (x + w) * CELL - 0.25, (z + h) * CELL - 0.25]);
      want--;
    }
  }
  return out;
}

/** Chân các luồng sáng rọi vào khoảng không sau hai vách xa. */
export function beams(d) {
  const out = [];
  if (HALLS[d.region]?.open) return out;
  for (const r of d.rooms) for (const nz of [0, 1]) for (let i = 0; i < 2; i++) {
    const g = hash(r.x * 2 + nz, r.z + i, 41), along = g.range(0.1, 0.9), back = g.range(5, 9);
    out.push({ x: (nz ? r.x + r.w * along : r.x) * CELL - (nz ? 0 : back), z: (nz ? r.z : r.z + r.h * along) * CELL - (nz ? back : 0), w: g.range(1.6, 2.8), seed: g.next() });
  }
  return out;
}

const DEEP = { // đáy nhìn qua lưới: [màu tối, màu sáng, tốc độ trôi]
  foundry: [[0.25, 0.03, 0.005], [2.1, 0.62, 0.08], 0.05], sunken: [[0.004, 0.03, 0.03], [0.06, 0.42, 0.34], 0.03], icehall: [[0.01, 0.05, 0.1], [0.14, 0.5, 0.8], 0.004],
  ossuary: [[0.03, 0.02, 0.012], [0.62, 0.34, 0.12], 0.006], bridal: [[0.01, 0.02, 0.03], [0.34, 0.2, 0.22], 0.012], wreck: [[0.004, 0.025, 0.03], [0.05, 0.36, 0.4], 0.04], mine: [[0.03, 0.016, 0.014], [0.6, 0.3, 0.16], 0.004],
};
function grate(uniforms, list, [low, high, flow], stone, plank) {
  const p = [], r = [], ix = [];
  list.forEach(([a, b, c, e], n) => {
    p.push(a, 0.022, b, c, 0.022, b, a, 0.022, e, c, 0.022, e);
    for (let i = 0; i < 4; i++) r.push(a, b, c, e);
    ix.push(n * 4, n * 4 + 2, n * 4 + 1, n * 4 + 1, n * 4 + 2, n * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aRect', new THREE.Float32BufferAttribute(r, 4));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uNoise: uniforms.uNoise, uBake: uniforms.uBake, uSpan: uniforms.uSpan, uTime: uniforms.uTime, uLow: { value: new THREE.Vector3(...low) }, uHigh: { value: new THREE.Vector3(...high) }, uStone: { value: new THREE.Vector3(...stone) }, uFlow: { value: flow }, uPlank: { value: plank ? 1 : 0 } },
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 aRect; varying vec4 vRect; varying vec3 vWorld; void main() { vRect = aRect; vWorld = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uBake; uniform float uSpan, uTime, uFlow, uPlank; uniform vec3 uLow, uHigh, uStone; varying vec4 vRect; varying vec3 vWorld;
      void main() {
        vec3 eye = normalize(vWorld - cameraPosition), fire = texture2D(uBake, vWorld.xz / uSpan).rgb;
        // Tia nhìn đi tiếp xuống hố: chạm đáy hay vách trước thì lấy màu ở đó, nên hố có chiều sâu thật khi người chơi di chuyển.
        vec2 wall = (mix(vRect.xy, vRect.zw, step(vec2(0.0), eye.xz)) - vWorld.xz) / eye.xz;
        float deep = 3.4, t = min(deep / -eye.y, min(wall.x, wall.y)); vec3 hit = vWorld + eye * t;
        float down = -hit.y / deep; vec4 n = texture2D(uNoise, hit.xz * 0.13 + uTime * uFlow), f = texture2D(uNoise, hit.xz * 0.37 - uTime * uFlow * 1.3);
        vec3 c;
        if (down > 0.98) c = mix(uLow, uHigh, pow(smoothstep(0.3, 0.75, n.r * 0.6 + f.g * 0.4), 2.0));
        else {
          vec2 uv = vec2(wall.x < wall.y ? hit.z : hit.x, hit.y) * vec2(1.4, 2.4); float row = floor(uv.y); vec2 b = fract(vec2(uv.x + row * 0.5, uv.y));
          float joint = max(uPlank, smoothstep(0.0, 0.06, min(b.x, 1.0 - b.x))) * smoothstep(0.0, 0.1, min(b.y, 1.0 - b.y));
          c = uStone * (0.35 + 0.65 * joint) * (0.5 + n.g) * (fire * (1.0 - down) * 0.5 + vec3(0.05) * (1.0 - down) + uHigh * down * down * 0.55);
        }
        // Thanh sắt và khung viền nằm ở mặt sàn.
        vec2 e = min(vWorld.xz - vRect.xy, vRect.zw - vWorld.xz), q = abs(fract((vWorld.xz - vRect.xy) / 0.5) - 0.5) * 0.5; vec4 w = texture2D(uNoise, vWorld.xz * 0.6);
        float bar = max(smoothstep(0.052, 0.036, 0.25 - q.x), smoothstep(0.04, 0.026, 0.25 - q.y)), rim = smoothstep(0.17, 0.15, min(e.x, e.y));
        float lip = max(bar, rim); vec3 iron = mix(vec3(0.16, 0.15, 0.15), vec3(0.24, 0.13, 0.07), smoothstep(0.45, 0.65, w.r)) * (rim > 0.5 ? 1.5 : 1.0);
        c = mix(c * (1.0 - 0.35 * smoothstep(0.3, 0.12, min(e.x, e.y))), iron * (fire * 1.2 + vec3(0.12, 0.13, 0.15)) + uHigh * iron * 0.25, lip);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = -2; // dưới nước ngập, vết trên đất và vùng báo đòn
  m.matrixAutoUpdate = false;
  return m;
}

/** Đỉnh của đạo cụ, để thả từ trên xuống cho đúng cao độ. */
function topOf(name) {
  const { geometry: g } = prop(name);
  if (!g.boundingBox) g.computeBoundingBox();
  return g.boundingBox.max.y;
}

/** Dựng phần chiều sâu; gọi trước khi gom đạo cụ. */
export function deepen(scene, d, chunkAt, wallHeight, uniforms) {
  const id = d.region, hall = HALLS[id], clamp = (v) => Math.min(d.size - 1, Math.max(0, v)), at = (x, z) => chunkAt(clamp(toCell(x)), clamp(toCell(z))).trim;
  const wash = hall.wash ?? [1, 1, 1], dim = (k) => wash.map((v) => v * k), walls = models(id, 'wall'), slim = models(id, 'pillar').filter((n) => prop(n).geometry.index.count / 3 < 4500), tall = slim.length ? slim : ['hall_crypt1_pillar0', 'hall_crypt1_pillar1'].filter(prop); // đồ nền không đáng một trụ 7000 tam giác, thiếu mẫu nhẹ thì mượn trụ đá của hầm mộ
  if (walls.length && tall.length) {
    const back = new Builder(), list = tiers(d, wallHeight), has = new Set(list.map((t) => `${t.cx},${t.cz},${t.nx}`));
    for (const t of list) {
      const r = hash(t.cx * 2 + t.nx, t.cz * 2 + t.nz, 43), yaw = Math.atan2(t.nx, t.nz), next = (s) => has.has(`${t.cx + t.nz * s},${t.cz + t.nx * s},${t.nx}`);
      back.at(t.x, 0, t.z, yaw).prop(r.pick(walls), [0, TIER, 0], 0, [1.02, 1, 1], dim(0.62));
      // Trụ che đầu hồi và chia nhịp.
      if (!next(1) || (t.nx ? t.cz : t.cx) % 4 === 0) back.at(t.x + t.nz * 1, 0, t.z + t.nx * 1).prop(tall[0], [t.nx * 0.1, TIER - 0.2, t.nz * 0.1], 0, [0.8, 0.98, 0.8], dim(0.75));
      if (!next(-1)) back.at(t.x - t.nz * 1, 0, t.z - t.nx * 1).prop(tall[0], [t.nx * 0.1, TIER - 0.2, t.nz * 0.1], 0, [0.8, 0.98, 0.8], dim(0.75));
    }
    instanceProps(scene, back.props, uniforms, false); // bóng đổ ra ngoài vách, không ai thấy
  }
  for (const w of doorways(d)) {
    const k = (w.w * CELL / 2 + 0.45) / 2.5, b = at(w.x, w.z).at(w.x, 0, w.z, w.yaw);
    b.frame.scale(new THREE.Vector3(k, Math.min(1, k), 1));
    hallRing(d, b) || b.prop('arch', undefined, 0, 1, hall.arch);
  }
  for (const o of ruins(d)) {
    const name = tall[Math.floor(o.pick * tall.length)], b = at(o.x, o.z).at(o.x, 0, o.z, o.yaw);
    if (name) b.prop(name, [0, o.top - topOf(name) * 1.35 * o.k, 0], 0, [o.k, 1.35 * o.k, o.k], dim(0.7));
  }
  const holes = pits(d);
  if (holes.length) scene.add(grate(uniforms, holes, DEEP[id] ?? [[0.01, 0.012, 0.02], hall.shaft.map((v) => v * 0.45), 0.01], hall.stone, id === 'wreck')); // hố trong tàu ốp ván, không xây gạch
}
