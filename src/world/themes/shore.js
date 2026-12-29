import * as THREE from 'three';
import { CELL } from '../../core/config.js';
import { cellAt, toCell, toWorld } from '../dungeon.js';
import { GROUND } from '../textures.js';

// Đồ chung của ba vùng ven biển: khoảng cách tới bờ, mặt nước, đường dẫn từ cổng tới lối ra, tấm phủ sát đất.
const PAD = 28, H = Math.SQRT1_2;
const noise = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export { noise as dice };

/** Khoảng cách tới bờ trên lưới 1 đơn vị, chừa `PAD` quanh bản đồ: dương là ngoài nước, âm là trong đất. */
export function coast(d) {
  const S = d.size * CELL + PAD * 2, land = new Uint8Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) land[j * S + i] = cellAt(d, toCell(i + 0.5 - PAD), toCell(j + 0.5 - PAD)) > 0;
  const spread = (seed) => {
    const F = Float32Array.from(land, (l) => (Boolean(l) === seed ? 0 : 99));
    const pull = (k, n, w) => { if (F[n] + w < F[k]) F[k] = F[n] + w; };
    for (let j = 1; j < S - 1; j++) for (let i = 1; i < S - 1; i++) { const k = j * S + i; pull(k, k - 1, 1); pull(k, k - S, 1); pull(k, k - S - 1, 1.414); pull(k, k - S + 1, 1.414); }
    for (let j = S - 2; j > 0; j--) for (let i = S - 2; i > 0; i--) { const k = j * S + i; pull(k, k + 1, 1); pull(k, k + S, 1); pull(k, k + S + 1, 1.414); pull(k, k + S - 1, 1.414); }
    return F;
  };
  const out = spread(true), inn = spread(false), F = out.map((v, k) => (land[k] ? 0.5 - inn[k] : v - 0.5));
  return { S, F, at: (x, z) => F[Math.min(S - 1, Math.max(0, Math.floor(z + PAD))) * S + Math.min(S - 1, Math.max(0, Math.floor(x + PAD)))] };
}

/** Lưới số thành ảnh một kênh, lọc mượt. */
export function fieldMap(F, S) {
  const t = new THREE.DataTexture(Uint16Array.from(F, THREE.DataUtils.toHalfFloat), S, S, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Lối chính từ cổng vào tới lối ra, bám đường mòn, chia khúc nửa đơn vị: [{x, z, nx, nz}] với n là pháp tuyến ngang. */
export function routeOf(d) {
  const n = d.size, to = d.exits[1] ?? d.chest, from = d.start.cz * n + d.start.cx, goal = to.z * n + to.x;
  const cost = new Float32Array(n * n).fill(Infinity), back = new Int32Array(n * n).fill(-1), queue = [goal];
  cost[goal] = 0;
  for (const i of queue) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = (i % n) + u, z = ((i / n) | 0) + v, k = z * n + x;
    if (cellAt(d, x, z) !== 1 || cellAt(d, x, z - v) !== 1 || cellAt(d, x - u, z) !== 1) continue;
    const c = cost[i] + Math.hypot(u, v) * (1 + 2 * Math.min(6, d.trailAt(toWorld(x), toWorld(z))));
    if (c < cost[k] - 1e-4) { cost[k] = c; back[k] = i; queue.push(k); }
  }
  let pts = [];
  for (let i = from; i >= 0; i = back[i]) pts.push([toWorld(i % n), toWorld((i / n) | 0)]);
  for (let r = 0; r < 5; r++) pts = pts.map((p, i) => (i && i + 1 < pts.length ? p.map((v, k) => (pts[i - 1][k] + 2 * v + pts[i + 1][k]) / 4) : p));
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), count = Math.ceil(curve.getLength() * 2);
  return curve.getSpacedPoints(count).map((p, i, all) => {
    const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: p.x, z: p.z, nx: -(b.z - a.z) / l, nz: (b.x - a.x) / l };
  });
}

/** Đặt thêm vật cản một ô: thay một vật nhỏ có sẵn, hoặc vào chỗ trống hẳn. Vành quanh chỗ trống luôn hở nên không bao giờ chia cắt đất. */
export function settle(d, kind, x, z, more) {
  const old = d.obstacles.find((o) => o.x === x && o.z === z);
  if (old && old.w === 1 && old.h === 1 && d.theme.props[old.kind] && !d.theme.props[old.kind].lights && old.kind !== kind) {
    for (const k of ['top', 'slim', 'yaw']) delete old[k];
    Object.assign(old, { kind, ...d.theme.props[kind], ...more });
    return true;
  }
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (cellAt(d, x + i, z + j) !== 1) return false;
  if (d.trailAt(toWorld(x), toWorld(z)) < 1.9 || [...d.exits, ...d.shrines, d.waypoint, d.chest].some((k) => k && Math.max(Math.abs(k.x - x), Math.abs(k.z - z)) < 3)) return false;
  if (d.rooms.some((r) => x > r.x && z > r.z && x < r.x + r.w - 1 && z < r.z + r.h - 1) || (d.arena && Math.hypot(d.arena.cx - x, d.arena.cz - z) * CELL < d.arena.radius + 2)) return false;
  d.cells[z * d.size + x] = 2;
  d.obstacles.push({ kind, x, z, w: 1, h: 1, ...d.theme.props[kind], ...more });
  return true;
}

/** Rải vật dọc hai bên lối chính, cách nhau chừng `every` đơn vị; `more(p, side)` thêm thuộc tính cho từng vật. */
export function lineRoute(d, kind, every, more, both = false) {
  let side = 1;
  for (let i = Math.ceil(every); i < d.route.length - 8; i += Math.ceil(every * 2)) {
    for (const s of both ? [1, -1] : [side, -side]) {
      // Chỗ đã định vướng thì nhích dọc đường vài bước.
      const spot = [0, 2, -2, 4, -4].some((step) => { const p = d.route[Math.max(0, i + step)]; return [2.4, 3, 3.6, 4.2].some((off) => settle(d, kind, toCell(p.x + p.nx * s * off), toCell(p.z + p.nz * s * off), more?.(p, s))); });
      if (spot && !both) { side = -s; break; }
    }
  }
}

/** Dải bám lối chính, uv là [ngang -1..1, dọc theo đơn vị world]. */
export function ribbon(route, half, y) {
  const g = new THREE.BufferGeometry(), p = [], n = [], uv = [], index = [];
  let run = 0;
  route.forEach((q, i) => {
    if (i) run += Math.hypot(q.x - route[i - 1].x, q.z - route[i - 1].z);
    for (const s of [-1, 1]) { p.push(q.x + q.nx * half * s, y, q.z + q.nz * half * s); n.push(0, 1, 0); uv.push(s, run); }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  });
  // Mặt phải ngửa lên trời dù lối chạy hướng nào.
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g.setIndex(index);
}

/** Ván cầu tàu lát theo lối chính: phẳng sát đất để vết đòn vẫn nằm trên, đầu ván so le, mất vài tấm. */
export function boardwalk(d, uniforms, half) {
  const { map, detail } = GROUND.pier ?? {}, m = new THREE.MeshStandardMaterial({ map, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.customProgramCacheKey = () => 'boardwalk';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uDetail: { value: detail }, uBake: uniforms.uBake, uSpan: uniforms.uSpan, uNoise: uniforms.uNoise, uHalf: { value: half } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying vec2 vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = position; vLay = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; varying vec2 vLay; uniform sampler2D uDetail, uBake, uNoise; uniform float uSpan, uHalf;`)
      .replace('#include <map_fragment>', `
        float pitch = 6.0 / 14.0, plank = floor(vLay.y / pitch), h = fract(sin(plank * 91.17) * 43758.5), end = 1.0 - 0.16 * fract(h * 17.0) - abs(vLay.x + (h - 0.5) * 0.06);
        if (end < 0.0 || h > 0.965) discard;
        vec2 at = vec2(vLay.x * uHalf / 6.0 + floor(vLay.y / 6.0) * 0.37, vLay.y / 6.0);
        vec4 wood = texture2D(map, at), macro = texture2D(uNoise, vWorld.xz * 0.05), lie = texture2D(uDetail, at);
        diffuseColor.rgb *= wood.rgb * vec3(0.78, 0.8, 0.8) * (0.7 + macro.r * 0.6) * (0.45 + 0.55 * smoothstep(0.0, 0.05, end));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(lie.b, 0.3, smoothstep(0.45, 0.7, macro.g));')
      .replace('#include <normal_fragment_maps>', `vec2 tilt = lie.xy * 2.0 - 1.0; vec3 along = normalize(dFdx(vWorld) * dFdy(vLay.x) - dFdy(vWorld) * dFdx(vLay.x) + 1e-6);
        normal = normalize((viewMatrix * vec4(normalize(vec3(0.0, 1.0, 0.0) + along * tilt.y * 0.8 + cross(along, vec3(0.0, 1.0, 0.0)) * tilt.x * 0.8), 0.0)).xyz);`)
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * texture2D(uBake, vWorld.xz / uSpan).rgb;');
  };
  const mesh = new THREE.Mesh(ribbon(d.route, half, 0.012), m);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

const LAID = 'varying vec3 vWorld; varying vec2 vLay; void main() { vWorld = position; vLay = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
/** Tấm phủ sát đất, nằm dưới mọi vết và vòng báo đòn. `main` viết vào `color` (cộng thêm) và `cover` (che nền). */
export function veil(d, uniforms, own, main, geometry) {
  const n = d.size * CELL, m = new THREE.Mesh(geometry ?? new THREE.PlaneGeometry(n, n).rotateX(-Math.PI / 2).translate(n / 2, 0.016, n / 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: LAID,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uBake, uShore, uMask; uniform float uTime, uSpan, uLit, uFate, uCalm; uniform vec2 uLamp; uniform vec3 uFocus; varying vec3 vWorld; varying vec2 vLay;
      void main() {
        vec2 p = vWorld.xz; vec3 color = vec3(0.0); float cover = 0.0;
        if (texture2D(uBake, p / uSpan).a < 0.5) discard;
        ${main}
        gl_FragColor = vec4(color, cover);
      }`,
  }));
  m.renderOrder = -1;
  m.matrixAutoUpdate = false;
  return m;
}
/** Tọa độ đọc `uShore`, chép vào shader. */
export const SHORE_UV = (d) => `((p + ${PAD.toFixed(1)}) / ${(d.size * CELL + PAD * 2).toFixed(1)})`;

/**
 * Mặt nước quanh đất. `shallow`, `deep` màu nước; `low`, `high` màu trời soi ở chân trời và trên đỉnh; `foam` màu bọt;
 * `swell` độ động, `mirror` độ soi trời, `crust` là mảng muối nổi, `glow` là nước phát sáng, `storm` là uniform 0..1 tắt bớt sóng khi trời yên, `tide` là uniform nước lên.
 */
export function sea(d, uniforms, shore, { y, shallow, deep, low, high, foam, haze, swell = 0.5, mirror = 0.6, crust = 0, glow = 0, calm = { value: 0 }, tide = { value: 0 } }) {
  const vec = (c) => ({ value: new THREE.Vector3(...c) }), n = d.size * CELL;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2).translate(n / 2, y, n / 2), new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms, uShore: { value: shore }, uShallow: vec(shallow), uDeep: vec(deep), uLow: vec(low), uHigh: vec(high), uFoam: vec(foam), uHaze: vec(haze),
      uSwell: { value: swell }, uMirror: { value: mirror }, uCrust: { value: crust }, uGlow: { value: glow }, uCalm: calm, uTide: tide,
    },
    vertexShader: 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uShore, uBake; uniform float uTime, uSpan, uSwell, uMirror, uCrust, uGlow, uCalm, uTide; uniform vec3 uShallow, uDeep, uLow, uHigh, uFoam, uHaze; varying vec3 vWorld;
      // Khoảng cách tới ranh mảng muối sáu cạnh.
      float comb(vec2 p) { p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(mod(p, 1.0) - 0.5); return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0); }
      void main() {
        vec2 p = vWorld.xz; vec3 toEye = vWorld - cameraPosition, eye = normalize(toEye);
        float far = texture2D(uShore, ${SHORE_UV(d)}).r, rough = uSwell * (1.0 - 0.55 * uCalm);
        vec4 a = texture2D(uNoise, p * 0.021 + vec2(uTime * 0.0045, uTime * 0.0027)), b = texture2D(uNoise, p * 0.083 - vec2(uTime * 0.013, uTime * 0.006)), c = texture2D(uNoise, p * 0.21 + vec2(-uTime * 0.019, uTime * 0.024));
        vec2 slope = ((a.rg - 0.5) * 0.7 + (b.gb - 0.5) * 0.6 + (c.rg - 0.5) * 0.4) * rough;
        float roll = dot(p, vec2(0.52, 0.31)) + a.b * 5.0 - uTime * 0.9; slope += vec2(0.52, 0.31) * cos(roll) * 0.3 * rough;
        vec3 n = normalize(vec3(slope.x, 1.0, slope.y)), ray = reflect(eye, n);
        // Trời soi: chân trời một màu, đỉnh trời một màu, mây trôi ở giữa.
        float cloud = texture2D(uNoise, p * 0.0065 + ray.xz * 0.42 + uTime * 0.0012).r * 0.65 + texture2D(uNoise, p * 0.017 + ray.xz * 0.9).g * 0.35;
        vec3 sky = mix(uLow, uHigh, smoothstep(0.32, 0.8, ray.y + (cloud - 0.5) * 0.9)) * (0.65 + 0.8 * smoothstep(0.35, 0.72, cloud) * (1.0 - 0.6 * min(rough, 1.0)));
        float grazing = 0.25 + 0.75 * pow(1.0 - max(dot(-eye, n), 0.0), 2.0), deepness = smoothstep(0.8, 9.0, far + (a.g - 0.5) * 5.0);
        vec3 color = mix(uShallow, uDeep, deepness) * (0.75 + 0.5 * b.r) + sky * uMirror * grazing;
        color *= 1.0 + 0.45 * min(rough, 1.0) * (sin(roll) * 0.6 + sin(dot(p, vec2(-0.35, 0.8)) + a.g * 7.0 - uTime * 1.2) * 0.4 + (c.g - 0.5) * 1.6); // lưng sóng sáng, lòng sóng tối
        float spark = pow(max(dot(ray, normalize(vec3(0.42, 1.0, -0.5))), 0.0), 60.0) * smoothstep(0.55, 0.8, c.b);
        color += uLow * spark * 0.8;
        // Bọt: viền ôm bờ thở theo nhịp sóng, vài vòng sóng lăn vào, ngọn bạc đầu khi biển động.
        float breath = 0.35 * sin(uTime * 0.8 + a.r * 9.0), lap = smoothstep(1.75 + breath, 1.0, far + (c.r - 0.5) * 1.5) * (0.35 + 0.65 * smoothstep(0.35, 0.65, c.g));
        float ring = pow(0.5 + 0.5 * sin(far * 1.7 + uTime * 0.95 + a.g * 7.0), 9.0) * smoothstep(6.5, 1.2, far) * smoothstep(0.34, 0.6, b.g + (c.b - 0.5) * 0.4);
        float crest = smoothstep(0.62, 0.86, sin(roll) * 0.35 + b.r * 0.75) * smoothstep(0.4, 0.62, c.r) * smoothstep(0.35, 0.7, rough);
        // Biển động: gân sóng nhỏ xiên theo gió, thay cho mặt gương loang mây.
        vec2 w = vec2(dot(p, vec2(0.86, 0.51)), dot(p, vec2(-0.51, 0.86))) * vec2(0.17, 0.06) + (b.rg - 0.5) * 0.25;
        float fold = 1.0 - abs(2.0 * texture2D(uNoise, w - vec2(uTime * 0.03, 0.0)).r - 1.0), vein = pow(max(fold, 0.0), 7.0) * smoothstep(0.4, 1.0, rough);
        color *= 1.0 + 0.35 * vein; crest += vein * smoothstep(0.52, 0.72, c.b) * 0.5;
        float white = lap * 0.75 + ring * 0.6 + crest * 0.5, wet = mix(1.0, uTide, uCrust);
        color = mix(color, uFoam, clamp(white, 0.0, 1.0) * wet);
        if (uCrust > 0.0) {
          // Đáy biển cạn: mảng muối nổi giữa những vệt nước soi trời; thủy triều lên thì chìm dần.
          float line = smoothstep(0.05 + 0.22 * c.g, 0.0, comb(p * 0.4 + (a.rg - 0.5) * 1.6 + (c.rg - 0.5) * 0.35)) * smoothstep(0.3, 0.55, b.r + (a.b - 0.5) * 0.6), island = smoothstep(0.5, 0.58, a.r * 0.6 + b.g * 0.4 + smoothstep(3.0, 0.5, far) * 0.12 - uTide * 0.3);
          vec3 pan = uFoam * (0.52 + 0.34 * line + 0.22 * (b.b - 0.5)) * mix(vec3(0.82, 0.78, 0.95), vec3(1.0), b.r);
          color = mix(color + uFoam * line * 0.2 * (1.0 - uTide), pan, island);
          color *= 1.0 - 0.45 * smoothstep(1.9, 0.6, far); // chân thềm
        }
        if (uGlow > 0.0) color += uFoam * uGlow * (white * 0.6 + pow(b.g, 4.0) * smoothstep(9.0, 1.0, far) * 1.3) * (0.6 + 0.4 * sin(uTime * 0.7 + a.b * 14.0));
        color += texture2D(uBake, p / uSpan).rgb * 0.1 * step(0.0, p.x) * step(0.0, p.y) * step(p.x, uSpan) * step(p.y, uSpan);
        gl_FragColor = vec4(mix(color, uHaze, smoothstep(24.0, 62.0, length(toEye)) * 0.85), 1.0);
      }`,
  }));
  m.matrixAutoUpdate = false;
  m.frustumCulled = false;
  return m;
}

/** Chỗ ngoài nước cách bờ `min` tới `max`, chỉ phía xa camera hoặc hai bên để không che người chơi: [{x, z, far}]. */
export function offshore(d, shore, rng, count, min, max, apart) {
  const out = [], n = d.size * CELL;
  for (let t = 0; t < count * 60 && out.length < count; t++) {
    const x = rng.range(-12, n + 12), z = rng.range(-12, n + 12), far = shore.at(x, z);
    if (far < min || far > max || out.some((o) => Math.hypot(o.x - x, o.z - z) < apart)) continue;
    let hides = false;
    for (let k = 0; k < 9 && !hides; k += 1) hides = shore.at(x - k * H, z - k * H) < 0;
    if (!hides) out.push({ x, z, far });
  }
  return out;
}

const Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
/** Một món cho instanceProps. */
export const item = (name, x, y, z, yaw, k = 1, lean = 0) => ({ name, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(lean, yaw, 0)), S.setScalar(k)) });
