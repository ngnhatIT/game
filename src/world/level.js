import * as THREE from 'three';
import { CELL } from '../core/config.js';
import { makeRng } from '../core/rng.js';
import { cellAt, toCell, toWorld } from './dungeon.js';
import { lookOf } from '../fx/looks.js';
import { MOON_DIR } from './lighting.js';
import { Builder, DECOR, DARK, SHAPE, STONE, brazier, brickRing, pillar, sarcophagus, torch, wallDecor } from './props.js';
import { TOWN, paving, postern } from './townProps.js';
import { cragMaterial, cullProps, instanceProps } from './propModels.js';
import { WILD, buildBorder, landmarkSite, scatterWild, sigil } from './wildProps.js';
import { HALLS, abyss, chasm, dressHall, ferryFloor, hallCap, hallHalos, hallLitter, hallProp, hallRing, dryCells, pourHall } from './themes/halls.js';
import { beams, deepen } from './themes/hallDepth.js';
import { GROUND, GROUND_SPAN, SURFACES, TEXTURE_SPAN, makeNoiseTexture, makeStoneTextures } from './textures.js';
import { createEmbers, createFlames, createHalos, createSmoke, flameSources } from './torches.js';

const CHUNK = 12, LOW = 1.0, TALL = 3.4, ABYSS = -4;
const WHITE = [1, 1, 1];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Chiều cao khối tường tại ô; 0 là sàn, ABYSS là hư không ngoài hầm. */
function wallHeight(d, x, z) {
  if (cellAt(d, x, z)) return 0;
  if (cellAt(d, x - 1, z) || cellAt(d, x, z - 1) || cellAt(d, x - 1, z - 1)) return LOW;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (cellAt(d, x + i, z + j)) return d.wall ?? (HALLS[d.region]?.open ? LOW : TALL);
  return ABYSS;
}

/** Khoảng cách từ điểm tới ô gần nhất thỏa điều kiện trong vùng 3x3 (tối đa CELL). */
function nearest(d, x, z, wantFloor) {
  const cx = toCell(x), cz = toCell(z);
  let best = CELL;
  for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
    if ((cellAt(d, i, j) > 0) !== wantFloor) continue;
    const dx = Math.max(i * CELL - x, 0, x - (i + 1) * CELL), dz = Math.max(j * CELL - z, 0, z - (j + 1) * CELL);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/** Lightmap nhìn từ trên: rgb = ánh đuốc và vệt trăng gián tiếp, a = mặt nạ sàn cho sương. */
function bakeLight(d, sources, shafts, shaftColor) {
  const n = d.size * 2, unit = CELL / 2, rgba = new Float32Array(n * n * 4), pier = HALLS[d.region]?.pier;
  const splat = (x, z, radius, color, power, occlude) => {
    const lo = (v) => Math.max(0, Math.floor((v - radius) / unit)), hi = (v) => Math.min(n - 1, Math.floor((v + radius) / unit));
    for (let j = lo(z); j <= hi(z); j++) for (let i = lo(x); i <= hi(x); i++) {
      const px = (i + 0.5) * unit, pz = (j + 0.5) * unit, dx = px - x, dz = pz - z, r2 = dx * dx + dz * dz;
      if (r2 >= radius * radius) continue;
      if (occlude) {
        const steps = Math.ceil(Math.sqrt(r2) / 0.6), cx = toCell(px), cz = toCell(pz);
        let blocked = false;
        for (let s = 1; s < steps && !blocked; s++) {
          const qx = toCell(x + (dx * s) / steps), qz = toCell(z + (dz * s) / steps);
          blocked = !cellAt(d, qx, qz) && (qx !== cx || qz !== cz);
        }
        if (blocked) continue;
      }
      const w = (1 - r2 / (radius * radius)) ** 2 * power / (1 + r2 * 0.12), k = (j * n + i) * 4;
      for (let c = 0; c < 3; c++) rgba[k + c] += color[c] * w;
    }
  };
  const fire = [1, 0.42, 0.14];
  for (const s of sources) splat(s.x + s.nx * 0.4, s.z + s.nz * 0.4, 9, s.color ? new THREE.Color(s.color).toArray() : fire, 0.8 * Math.sqrt(s.scale), !pier);
  for (const s of shafts) splat(s.x, s.z, s.w * 1.5, shaftColor, 1.5, false);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) rgba[(j * n + i) * 4 + 3] = pier || cellAt(d, i >> 1, j >> 1) ? 1 : 0; // trên sông sương giăng cả ngoài sàn
  const t = new THREE.DataTexture(Uint16Array.from(rgba, THREE.DataUtils.toHalfFloat), n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Vật đứng giữa camera và người chơi thì thủng lỗ chỗ theo lưới để vẫn thấy người.
const CUTAWAY = /* glsl */`
  vec3 toCam = normalize(cameraPosition - uFocus), off = vWorld - uFocus; float ahead = dot(off, toCam);
  if (ahead > 0.9 && vWorld.y > 0.55) {
    float gap = length((viewMatrix * vec4(off - toCam * ahead, 0.0)).xy * vec2(1.0, 0.72));
    vec2 q = mod(floor(gl_FragCoord.xy), 4.0), h = mod(q, 2.0), w = floor(q * 0.5);
    float bayer = (4.0 * mod(h.x * 2.0 + h.y * 3.0, 4.0) + mod(w.x * 2.0 + w.y * 3.0, 4.0) + 0.5) / 16.0;
    if (bayer > 0.1 + smoothstep(0.55, 1.1, gap)) discard;
  }`;

/** Tường, cột, đá rời: vân sinh bằng code, thêm vệt nước, bùn ở chân và lớp phủ mặt ngửa. */
function stoneMaterial(maps, relief, uniforms) {
  const m = new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, metalness: 0 });
  m.normalScale.setScalar(relief);
  m.customProgramCacheKey = () => 'stone';
  m.onBeforeCompile = (s) => {
    for (const k of ['uBake', 'uNoise', 'uSpan', 'uFocus', 'uWater', 'uDirt', 'uDust']) s.uniforms[k] = uniforms[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying vec3 vFace;')
      // Hình học tĩnh đã ở tọa độ world.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = position; vFace = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; varying vec3 vFace; uniform sampler2D uBake, uNoise; uniform float uSpan; uniform vec3 uFocus, uWater; uniform vec4 uDirt, uDust;`)
      .replace('#include <color_fragment>', `float relief = diffuseColor.a; diffuseColor.a = 1.0;
        ${CUTAWAY}
        #include <color_fragment>
        float shade = min(dot(vColor.rgb, vec3(0.3333)), 1.0);
        vec4 macro = texture2D(uNoise, vWorld.xz * 0.021 + vWorld.y * 0.013);
        diffuseColor.rgb *= 0.7 + macro.r * 0.56;
        vec4 fine = texture2D(uNoise, vec2((vWorld.x + vWorld.z) * 0.23, vWorld.y * 0.05 + (vWorld.x - vWorld.z) * 0.02));
        // Vệt nước chảy dọc, chân bám đất.
        float side = 1.0 - smoothstep(0.3, 0.7, abs(vFace.y)), streak = smoothstep(0.4, 0.62, fine.a);
        diffuseColor.rgb *= 1.0 - side * (1.0 - streak) * 0.42;
        diffuseColor.rgb = mix(diffuseColor.rgb, uDirt.rgb * (0.6 + macro.g) * shade, side * uDirt.a * smoothstep(1.25, 0.1, vWorld.y + (macro.g - 0.5) * 1.8));
        // Tro hoặc tuyết phủ mặt ngửa lên trời.
        float dust = uDust.a * smoothstep(0.6, 0.92, vFace.y) * smoothstep(0.42, 0.7, macro.a * 0.5 + macro.g * 0.35 + (1.0 - relief) * 0.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDust.rgb * (0.7 + relief * 0.5) * shade, dust);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.5, side * (1.0 - streak) * uWater.y);')
      .replace('#include <lights_fragment_maps>', '') // không ăn môi trường phản chiếu: chỉ để cho giáp và vũ khí
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * texture2D(uBake, (vWorld.xz + vFace.xz * 0.55) / uSpan).rgb;');
  };
  return m;
}

/** Mặt đất: hai chất nướng sẵn trộn theo độ cao, vũng nước đọng ở chỗ trũng. Đổi vùng chỉ đổi texture và uniform, không biên dịch lại. */
function groundMaterial([a, b], soil, uniforms, gaps = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 });
  const layers = {
    uMapA: { value: GROUND[a]?.map }, uDetailA: { value: GROUND[a]?.detail }, uMapB: { value: GROUND[b]?.map }, uDetailB: { value: GROUND[b]?.detail },
    uTile: { value: new THREE.Vector2(1 / GROUND_SPAN[a], 1 / GROUND_SPAN[b]) },
    uSpread: { value: uniforms.uDust.value.w ? uniforms.uDust.value : uniforms.uDirt.value },
  };
  m.customProgramCacheKey = () => (gaps ? 'raft-floor' : soil ? 'soil' : 'stone-floor');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, layers);
    for (const k of ['uBake', 'uNoise', 'uSpan', 'uTime', 'uWater', 'uSky']) s.uniforms[k] = uniforms[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; uniform sampler2D uBake, uNoise, uMapA, uDetailA, uMapB, uDetailB; uniform float uSpan, uTime; uniform vec2 uTile; uniform vec3 uWater, uSky; uniform vec4 uSpread;
        // Gợn mưa: mỗi ô một giọt rơi lệch nhịp; trả về độ nghiêng mặt nước.
        vec2 ripple(vec2 p) {
          vec2 id = floor(p), f = fract(p) - 0.5; float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5), t = fract(uTime * 1.3 + h);
          f -= (vec2(fract(h * 17.0), fract(h * 91.0)) - 0.5) * 0.5;
          float r = length(f), ring = r - t * 0.45;
          return f / max(r, 0.01) * sin(ring * 60.0) * smoothstep(0.07, 0.0, abs(ring)) * (1.0 - t);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float shade = ${soil ? 'min(dot(vColor.rgb, vec3(0.45)), 1.0)' : 'min(dot(vColor.rgb, vec3(0.3333)), 1.0)'};
        vec4 macro = texture2D(uNoise, vWorld.xz * 0.021), fine = texture2D(uNoise, mat2(0.8, 0.6, -0.6, 0.8) * vWorld.xz * 0.137);
        vec2 at = vec2(vWorld.x, -vWorld.z), uvA = at * uTile.x, uvB = mat2(0.79, 0.61, -0.61, 0.79) * at * uTile.y;
        vec2 ax = dFdx(uvA), ay = dFdy(uvA), bx = dFdx(uvB), by = dFdy(uvB);
        ${soil ? `// Mỗi mảng đất lấy vân ở một chỗ khác nên không lộ ô lặp; chỉ dải giáp ranh mới phải đọc hai lần.
        float patchy = (macro.a * 0.7 + fine.a * 0.3) * 9.0, seam = smoothstep(0.38, 0.62, fract(patchy));
        vec2 o1 = sin(vec2(3.0, 7.0) * floor(patchy)), o2 = sin(vec2(3.0, 7.0) * (floor(patchy) + 1.0));
        vec4 colA = vec4(0.0), detA = vec4(0.0);
        if (seam < 1.0) { colA = textureGrad(uMapA, uvA + o1, ax, ay); detA = textureGrad(uDetailA, uvA + o1, ax, ay); }
        if (seam > 0.0) {
          vec4 c2 = textureGrad(uMapA, uvA + o2, ax, ay); float k = smoothstep(0.3, 0.7, seam + (c2.a - colA.a) * 0.6 * step(seam, 0.999));
          colA = mix(colA, c2, k); detA = mix(detA, textureGrad(uDetailA, uvA + o2, ax, ay), k);
        }` : 'vec4 colA = texture2D(uMapA, uvA), detA = texture2D(uDetailA, uvA);'}
        ${gaps ? 'if (colA.a < 0.4) discard; // khe và chỗ mất ván: nhìn xuống thấy sông' : ''}
        diffuseColor.rgb *= colA.rgb * (0.74 + macro.r * 0.52);
        float relief = colA.a;
        // Chất thứ hai dâng từ chỗ trũng lên: kẽ gạch, chân sỏi đầy trước.
        float rise = (macro.g * 0.6 + fine.r * 0.4 - 0.72) + uSpread.a * 0.42 + (0.5 - colA.a) * 0.3, over = 0.0;
        if (rise > -0.12) {
          vec4 colB = textureGrad(uMapB, uvB, bx, by);
          over = smoothstep(-0.03, 0.05, rise + (colB.a - 0.5) * 0.18);
          diffuseColor.rgb = mix(diffuseColor.rgb, colB.rgb * 5.3 * uSpread.rgb * (0.75 + macro.r * 0.5) * shade, over);
          relief = mix(relief, colB.a, over);
          vec4 detB = textureGrad(uDetailB, uvB, bx, by);
          detB.xy = (detB.xy - 0.5) * mat2(0.79, 0.61, -0.61, 0.79) + 0.5; // xoay ngược về hệ trục của chất nền
          detA = mix(detA, detB, over);
        }
        float basin = macro.b + (macro.g - 0.5) * 0.25 + (fine.b - 0.5) * 0.1, damp = smoothstep(0.5, 0.68, basin) * uWater.y;
        float depth = (basin - mix(0.92, 0.58, uWater.x) + (0.45 - relief) * 0.2) * step(0.01, uWater.x) - step(uWater.x, 0.01), pool = smoothstep(0.0, 0.03, depth);
        // Bờ vũng ngấm nước sẫm lại, lòng vũng gần đen: chỉ còn thấy ánh soi.
        diffuseColor.rgb *= (1.0 - damp * 0.42) * (1.0 - 0.45 * smoothstep(-0.1, 0.0, depth)) * (1.0 - pool * 0.55);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(max(detA.b, 0.3), 0.4, damp * 0.8), 0.14, pool);')
      .replace('#include <normal_fragment_maps>', `vec2 tilt = (detA.xy * 2.0 - 1.0) * (1.0 - max(damp * 0.3, pool * 0.97));
        // Gió lay nhẹ mặt vũng; mưa thì thêm vòng gợn.
        vec2 wave = pool > 0.0 ? (texture2D(uNoise, vWorld.xz * 0.31 + uTime * 0.021).rg - texture2D(uNoise, vWorld.xz * 0.27 - uTime * 0.017).gr) * 0.05 : vec2(0.0);
        if (uWater.z > 0.0 && pool > 0.0) wave += ripple(vWorld.xz * 1.7) * 0.32 + ripple(vWorld.xz * 2.3 + 7.3) * 0.26;
        vec3 lie = normalize(vec3(tilt.x + wave.x * pool, sqrt(max(1.0 - dot(tilt, tilt), 0.05)), -tilt.y + wave.y * pool));
        normal = normalize((viewMatrix * vec4(lie, 0.0)).xyz);`)
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <aomap_fragment>', `// Bóng đuốc soi trong vũng phải dịu, sáng quá thì trông như đồ rơi.
        reflectedLight.directSpecular /= 1.0 + pool * 1.6 * reflectedLight.directSpecular.r;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * texture2D(uBake, vWorld.xz / uSpan).rgb * (0.7 + 0.6 * relief);
        if (pool > 0.0) {
          vec3 eye = normalize(vWorld - cameraPosition), ray = reflect(eye, normalize(vec3(wave.x, 1.0, wave.y)));
          float cloud = texture2D(uNoise, vWorld.xz * 0.055 + ray.xz / max(ray.y, 0.2) * 0.3 + uTime * 0.004).r;
          // Lửa soi xuống nước: dò ngược theo tia phản chiếu ở vài độ cao.
          vec3 fire = texture2D(uBake, (vWorld.xz + ray.xz * 1.2) / uSpan).rgb + texture2D(uBake, (vWorld.xz + ray.xz * 2.6) / uSpan).rgb;
          totalEmissiveRadiance += (uSky * (0.05 + 0.5 * smoothstep(0.42, 0.85, cloud)) + fire * 0.14) * pool * (0.4 + 0.6 * shade);
        }`);
  };
  return m;
}

/** Vải: đung đưa theo gió, uv.y là độ tự do của đỉnh. */
function clothMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'cloth';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: uniforms.uTime, uBake: uniforms.uBake, uSpan: uniforms.uSpan });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWorld;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float gust = uTime * 1.5 + position.x * 0.8 + position.z * 1.1;
        transformed += vec3(sin(gust) + 0.5 * sin(gust * 2.3 + position.y * 2.0), 0.25 * sin(gust * 1.7), cos(gust * 0.9 + position.y * 1.5)) * uv.y * 0.16;
        vWorld = position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld; uniform sampler2D uBake; uniform float uSpan;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * texture2D(uBake, vWorld.xz / uSpan).rgb;');
  };
  return m;
}

function buildFloor(b, d, x, z, obstacles, stains) {
  const N = 4, first = b.p.length / 3, k = 1 / TEXTURE_SPAN.floor, pier = HALLS[d.region]?.pier; // cạnh sông không có tường nào đổ bóng
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const px = (x + i / N) * CELL, pz = (z + j / N) * CELL;
    let ao = pier ? 1 : 0.34 + 0.66 * smooth(-0.15, 1.35, nearest(d, px, pz, false));
    for (const o of obstacles) ao *= 0.45 + 0.55 * smooth(0.55, 1.6, Math.hypot(Math.max(Math.abs(o.wx - px) - o.ex, 0), Math.max(Math.abs(o.wz - pz) - o.ez, 0)));
    let blood = 0;
    for (const s of stains) blood = Math.max(blood, 1 - smooth(s.r * 0.3, s.r, Math.hypot(s.x - px, s.z - pz)));
    blood *= 0.75;
    const [r, g, bl] = d.paint?.(px, pz) ?? WHITE;
    b.vertex(px, 0, pz, 0, 1, 0, px * k, -pz * k, r * ao * (1 - blood * 0.45), g * ao * (1 - blood * 0.88), bl * ao * (1 - blood * 0.9));
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = first + j * (N + 1) + i, c = a + N + 1;
    b.i.push(a, c, a + 1, a + 1, c, c + 1);
  }
}

function buildWall(wall, trim, art, d, x, z, h, rng, torchCells) {
  const wx = toWorld(x), wz = toWorld(z), k = 1 / TEXTURE_SPAN.wall, half = CELL / 2;
  // Phần xa sàn tan dần vào bóng tối thay vì cắt ngang.
  const bare = d.town || HALLS[d.region]?.open, fade = (px, pz) => (d.town ? 0.9 : 1) - (bare ? 0 : 0.6) * smooth(0.4, 1.9, nearest(d, px, pz, true));

  for (const [nx, nz] of SIDES) {
    const base = wallHeight(d, x + nx, z + nz);
    if (base >= h) continue;
    const tx = -nz, tz = nx, onFloor = base === 0, flip = nx + nz > 0 ? 1 : -1;
    const solid = (side) => wallHeight(d, x + side * tx, z + side * tz) > 0;
    const corner = (side) => onFloor && wallHeight(d, x + nx + side * tx, z + nz + side * tz) > 0;
    const open = [solid(-1) ? 0 : 1, solid(1) ? 0 : 1], dark = [corner(-1), corner(1)];
    // [độ nhô ra, cao độ, AO]: chân tường nhô ra rồi vát vào.
    const profile = onFloor
      ? [[0.13, 0, 0.36], [0.13, 0.26, 0.62], [0, 0.4, 0.66], [0, 0.95, 0.95], ...(h > 2 ? [[0, 2.2, 1.05], [0, h - 0.18, 0.8]] : [])]
      : [[0, base, base < 0 ? 0.1 : 0.7], ...(base < 0 ? [[0, -1.6, 0.4]] : []), [0, h - 0.18, base < 0 ? 0.7 : 0.85]];
    for (let r = 0; r + 1 < profile.length; r++) {
      const lo = profile[r], hi = profile[r + 1], slope = Math.atan2(lo[0] - hi[0], hi[1] - lo[1]);
      const first = wall.p.length / 3, cs = Math.cos(slope), sn = Math.sin(slope);
      for (const [off, y, ao] of [lo, hi]) for (let i = 0; i <= 4; i++) {
        let t = (i / 4 - 0.5) * CELL;
        let shade = ao;
        if (dark[0]) shade *= 0.5 + 0.5 * smooth(0, 1.1, t + half);
        if (dark[1]) shade *= 0.5 + 0.5 * smooth(0, 1.1, half - t);
        if (i === 0) t -= off * open[0];
        if (i === 4) t += off * open[1];
        const px = wx + nx * (half + off) + tx * t, pz = wz + nz * (half + off) + tz * t;
        wall.vertex(px, y, pz, nx * cs, sn, nz * cs, (nx ? pz : px) * k * flip, y * k, shade, shade, shade);
      }
      for (let i = 0; i < 4; i++) wall.i.push(first + i, first + i + 5, first + i + 1, first + i + 1, first + i + 5, first + i + 6);
    }

    if (!onFloor || h < TALL || nx + nz < 0) continue;
    const along = nx ? z : x, yaw = Math.atan2(nx, nz);
    if (torchCells.has(`${x + nx},${z + nz}`)) continue;
    art.at(wx + nx * half, 0, wz + nz * half, yaw);
    if (along % 3 === 0) {
      art.add(SHAPE.box, [0, h / 2, 0.06], [0.56, h, 0.32], STONE)
        .add(SHAPE.box, [0, 0.24, 0.12], [0.8, 0.48, 0.44], DARK)
        .add(SHAPE.taper, [0, h - 0.42, 0.08], [0.78, 0.3, 0.5], STONE, [Math.PI, 0, 0]);
    } else if (rng.chance(0.16)) banner(art, rng, wx + nx * (half + 0.09), wz + nz * (half + 0.09), nx, nz);
  }

  const cover = (y) => {
    const first = trim.p.length / 3, s = 0.04;
    for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) trim.vertex(wx + i * half, y, wz + j * half, 0, 1, 0, i, j, s, s, s);
    trim.i.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  };
  cover(h - 0.2);
  // Phiến mũ tường: mỗi ô 4 viên lệch cao độ, thỉnh thoảng vỡ mất một viên.
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    if (rng.chance(0.06)) { hallCap(d, trim, wx + i * 0.5, h - 0.24, wz + j * 0.5, fade(wx + i * 0.5, wz + j * 0.5) * 0.8); continue; } // hầm có mẫu riêng: viên vỡ chỉ sụt thấp, không để lỗ đen
    const ox = wallHeight(d, x + i, z) < h ? 0.09 : 0, oz = wallHeight(d, x, z + j) < h ? 0.09 : 0;
    const px = wx + i * (0.5 + ox / 2), pz = wz + j * (0.5 + oz / 2), shade = rng.range(0.8, 1.1), light = fade(px, pz) * shade;
    // Phiến ở xa trước đây chìm hẳn trong tối nên bị bỏ: giờ hiện mờ, bốc số từ chuỗi riêng để mọi vật rải phía sau không đổi chỗ.
    const far = !bare && (1 - smooth(0.4, 1.9, nearest(d, px, pz, true))) * shade < 0.03, r = far ? makeRng(x * 7919 + z * 104729 + i + 3 * j) : rng, lift = r.range(0, 0.07);
    if (hallCap(d, trim, wx + i * 0.5, h - 0.12 + lift, wz + j * 0.5, light)) { for (let k = 0; k < 3; k++) r.next(); continue; } // giữ nhịp chuỗi của hang cũ
    trim.at(px, 0, pz).add(SHAPE.box, [0, h - 0.12 + lift, 0], [0.97 + ox, 0.24, 0.97 + oz], STONE.map((c) => c * light),
      [r.range(-0.02, 0.02), r.range(-0.02, 0.02), r.range(-0.02, 0.02)], false);
  }
  if (!d.town) return;
  // Răng tường thành ở mép ngoài; phía gần camera thấp hơn để không che.
  const tooth = h > LOW ? 0.75 : 0.34;
  for (const [i, j] of SIDES) {
    if (wallHeight(d, x + i, z + j) !== ABYSS) continue;
    trim.at(wx, 0, wz).add(SHAPE.box, [i * 0.72, h + tooth / 2, j * 0.72], [i ? 0.5 : 1.15, tooth, j ? 0.5 : 1.15], STONE, null, false)
      .add(SHAPE.taper, [i * 0.72, h + tooth + 0.06, j * 0.72], [i ? 0.62 : 1.27, 0.12, j ? 0.62 : 1.27], DARK, null, false);
  }
}

function banner(b, rng, x, z, nx, nz) {
  const first = b.p.length / 3, top = 2.85, len = rng.range(1.5, 2.1), hue = rng.pick([[1.5, 0.12, 0.1], [0.45, 0.2, 0.75]]);
  for (let j = 0; j <= 6; j++) for (let i = 0; i <= 4; i++) {
    const s = i / 4 - 0.5, t = j / 6, tear = j === 6 ? rng.range(-0.3, 0.05) : 0;
    const wave = 0.05 * Math.sin(i * 1.7 + j * 0.9) * t, gold = i === 0 || i === 4 || j === 0;
    const c = gold ? [1.5, 1.0, 0.4] : hue, shade = (0.75 + 0.35 * Math.cos(i * 1.7 + j * 0.9)) * (1 - t * 0.35);
    b.vertex(x + nz * s * 0.95 + nx * wave, top - t * len - tear, z - nx * s * 0.95 + nz * wave, nx, 0.1, nz, s, t, ...c.map((v) => v * shade));
  }
  for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) {
    const a = first + j * 5 + i;
    b.i.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
  }
  b.at(x, 0, z, Math.atan2(nx, nz)).add(SHAPE.stick, [0, top + 0.02, 0.02], [0.035, 1.2, 0.035], [0.3, 0.26, 0.2], [0, 0, Math.PI / 2], false);
}

function scatterDecor(d, rng, free) {
  const items = [], { litter = ['rubble', 'rubble', 'rubble', 'bones', 'bones', 'skeleton', 'candles', 'candles'], loose = 0.035 } = HALLS[d.region] ?? {};
  for (const cell of free) {
    const x = toWorld(cell.x), z = toWorld(cell.z);
    const side = SIDES.find(([i, j]) => !cellAt(d, cell.x + i, cell.z + j));
    if (side) {
      if (!rng.chance(0.24)) continue;
      const slide = rng.range(-0.6, 0.6);
      const kind = rng.pick(litter);
      const inset = kind === 'skeleton' ? 0.1 : 0.45;
      items.push({ kind, x: x + side[0] * inset + side[1] * slide, z: z + side[1] * inset + side[0] * slide });
    } else if (rng.chance(loose)) {
      items.push({ kind: rng.pick(HALLS[d.region]?.litter ?? ['rubble', 'bones', 'skeleton']), x: x + rng.range(-0.5, 0.5), z: z + rng.range(-0.5, 0.5) });
    }
  }
  for (let i = 0; d.boss && i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    items.push({ kind: 'candles', x: toWorld(d.boss.cx) + Math.cos(a) * 5.2, z: toWorld(d.boss.cz) + Math.sin(a) * 5.2 });
  }
  return items;
}

/** Cỏ dại và gạch vụn men theo chân nhà, chân tường của thành. */
function scatterTown(d, rng, free) {
  const items = [];
  for (const { x, z } of free) {
    const side = SIDES.find(([i, j]) => cellAt(d, x + i, z + j) !== 1);
    if (!side || !rng.chance(0.45)) continue;
    const slide = rng.range(-0.8, 0.8);
    items.push({ kind: rng.chance(0.85) ? 'tuft' : 'rubble', x: toWorld(x) + side[0] * 0.75 + side[1] * slide, z: toWorld(z) + side[1] * 0.75 + side[0] * slide });
  }
  return items;
}

function fogPlane(uniforms, { town, theme, region }) {
  // Màu là uniform nên mọi vùng dùng chung một chương trình shader.
  const [r, g, b, a] = town ? [0.105, 0.075, 0.075, 0.55] : theme?.mist ?? HALLS[region]?.mist ?? [0.05, 0.068, 0.1, 1];
  const m = new THREE.Mesh(new THREE.PlaneGeometry(76, 76).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uMist: { value: new THREE.Vector4(r, g, b, a) } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uBake; uniform float uTime, uSpan; uniform vec4 uMist; varying vec3 vWorld;
      void main() {
        vec4 bake = texture2D(uBake, vWorld.xz / uSpan);
        float n = texture2D(uNoise, vWorld.xz * 0.028 + vec2(uTime * 0.006, uTime * 0.004)).r
          * texture2D(uNoise, vWorld.xz * 0.061 - vec2(uTime * 0.009, -uTime * 0.005)).b;
        float a = smoothstep(0.13, 0.5, n) * smoothstep(0.35, 1.0, bake.a) * 0.42;
        gl_FragColor = vec4(uMist.rgb + bake.rgb * 0.16, a * uMist.a);
      }`,
  }));
  m.renderOrder = 11;
  m.frustumCulled = false;
  return m;
}

/** Biển sương dưới chân vách ngoài trời: đục hẳn nên không bao giờ thấy đáy hay mép bản đồ. */
function mistSea(uniforms, [low, high]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uLow: { value: new THREE.Vector3(...low) }, uHigh: { value: new THREE.Vector3(...high) } },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; uniform vec3 uLow, uHigh; varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz * 0.014;
        float n = texture2D(uNoise, p + vec2(uTime * 0.0022, uTime * 0.0013)).r * 0.65 + texture2D(uNoise, p * 2.7 - vec2(uTime * 0.003, 0.0)).g * 0.35;
        gl_FragColor = vec4(mix(uLow, uHigh, smoothstep(0.25, 0.8, n)), 1.0);
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

function moonShafts(shafts, uniforms, color) {
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('aShaft', new THREE.InstancedBufferAttribute(new Float32Array(shafts.flatMap((s) => [s.x, s.z, s.w, s.seed])), 4));
  g.instanceCount = shafts.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uDir: { value: MOON_DIR }, uShaft: { value: new THREE.Vector3(...color) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 aShaft; uniform vec3 uDir; varying vec2 vUv; varying float vSeed;
      void main() {
        vUv = vec2(position.x * 2.0, position.y); vSeed = aShaft.w;
        vec3 foot = vec3(aShaft.x, 0.03, aShaft.y);
        vec3 side = normalize(cross(uDir, cameraPosition - foot));
        gl_Position = projectionMatrix * viewMatrix * vec4(foot + uDir * position.y * 11.0 + side * position.x * aShaft.z * 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; uniform vec3 uShaft; varying vec2 vUv; varying float vSeed;
      void main() {
        float ray = texture2D(uNoise, vec2(vUv.x * 0.16 + vSeed, uTime * 0.004 + vUv.y * 0.03)).r;
        float dust = texture2D(uNoise, vec2(vUv.x * 0.25 + vSeed, vUv.y * 0.9 - uTime * 0.012)).g;
        float a = pow(max(1.0 - vUv.x * vUv.x, 0.0), 2.0) * smoothstep(0.0, 0.1, vUv.y) * pow(max(1.0 - vUv.y, 0.0), 1.4);
        gl_FragColor = vec4(uShaft * a * smoothstep(0.2, 0.8, ray) * (0.5 + dust) * 0.20, 1.0);
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = -0.5; // trước chiêu: cột sáng cộng thẳng vào khối chiêu tối màu thì bạc thành mảng lam
  return m;
}

export function buildLevel(scene, dungeon, rng) {
  const d = dungeon, hall = HALLS[d.region], sources = flameSources(d);
  const flames = sources.filter((s) => s.flame !== false).map((s) => ({ x: s.x, y: s.y + 0.02, z: s.z, scale: s.scale, phase: s.phase, witch: s.witch }));
  const shafts = [], stains = [], moonlight = d.theme?.shaft ?? hall?.shaft ?? [0.42, 0.59, 1]; // vệt trăng xanh lạnh, trừ khi chủ đề có màu riêng
  for (const r of d.town ? [] : d.rooms) {
    for (let i = r.kind === 'boss' ? 3 : rng.int(1, 2); i > 0; i--) {
      shafts.push({ x: toWorld(rng.int(r.x + 1, r.x + r.w - 2)), z: toWorld(rng.int(r.z + 1, r.z + r.h - 2)), w: rng.range(1.1, 1.9), seed: rng.next() });
    }
    for (let i = r.kind === 'boss' ? 6 : r.kind === 'start' ? 0 : rng.int(0, 2); i > 0; i--) {
      stains.push({ x: toWorld(rng.int(r.x, r.x + r.w - 1)), z: toWorld(rng.int(r.z, r.z + r.h - 1)), r: rng.range(0.8, 1.7) });
    }
  }
  const look = d.look ?? d.region ?? (d.town ? 'town' : d.wild ? 'wild' : 'crypt1'), { ground } = lookOf(look);
  const uniforms = {
    uTime: { value: 0 }, uSpan: { value: d.size * CELL }, uFocus: { value: new THREE.Vector3() },
    uWater: { value: new THREE.Vector3(ground.pool, ground.wet, ground.rain) }, uSky: { value: new THREE.Vector3(...ground.sky) },
    uDirt: { value: new THREE.Vector4(...ground.dirt[0], ground.dirt[1]) }, uDust: { value: new THREE.Vector4(...ground.dust[0], ground.dust[1]) }, uMoss: { value: new THREE.Vector4(...(d.theme?.moss ?? [0, 0, 0, 0])) },
    uNoise: { value: makeNoiseTexture(rng) }, uBake: { value: bakeLight(d, sources, shafts, moonlight) },
  };
  const soil = Boolean(d.wild && d.theme.ground === 'soil');
  rng.int(1, 1e6); // hạt giống của vân nền cũ: bỏ đi thì mọi vật rải phía sau đổi chỗ
  const stone = (pattern) => makeStoneTextures({ size: 512, pattern, seed: rng.int(1, 1e6) });
  const brick = d.wild ? null : stone('wall'), rock = stone('rock');
  const materials = {
    floor: groundMaterial(hall?.floor ?? SURFACES[look.replace('rift:', '')] ?? (soil ? SURFACES.wild : SURFACES.crypt1), soil, uniforms),
    wall: brick ? stoneMaterial(brick, 1, uniforms) : cragMaterial(uniforms),
    trim: stoneMaterial(rock, 0.55, uniforms),
  };
  if (hall?.deck) (materials.deck = groundMaterial([hall.deck, 'mud'], soil, uniforms)).color.setRGB(...hall.plank);
  if (hall?.raft) (materials.raft = groundMaterial([hall.raft, 'mud'], soil, uniforms, true)).color.setRGB(...hall.plank);
  if (hall) {
    materials.floor.color.setRGB(...hall.tint);
    materials.wall.color.setRGB(...hall.stone);
  }

  const span = Math.ceil(d.size / CHUNK);
  const chunks = Array.from({ length: span * span }, () => ({ floor: new Builder(), deck: new Builder(), raft: new Builder(), wall: new Builder(), trim: new Builder() }));
  const chunkAt = (cx, cz) => chunks[Math.floor(cz / CHUNK) * span + Math.floor(cx / CHUNK)];
  const obstacles = d.obstacles.map((o) => {
    const ex = ((o.w ?? 1) - 1) * CELL / 2, ez = ((o.h ?? 1) - 1) * CELL / 2; // phần dài hơn một ô
    return { ...o, ex, ez, wx: toWorld(o.x) + ex, wz: toWorld(o.z) + ez };
  });
  const torchCells = new Set(d.torches.map((t) => `${toCell(t.x)},${toCell(t.z)}`));

  const free = [], scrap = new Builder();
  for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) {
    const chunk = chunkAt(x, z), cell = cellAt(d, x, z);
    if (cell) {
      const wx = toWorld(x), wz = toWorld(z), near = (o, r) => Math.abs(o.x - wx) < r && Math.abs(o.z - wz) < r;
      buildFloor(chunk[hall?.pier ? ferryFloor(d, x, z) : 'floor'], d, x, z, obstacles.filter((o) => Math.abs(o.wx - wx) < 4 + o.ex && Math.abs(o.wz - wz) < 4 + o.ez), stains.filter((s) => near(s, 3)));
      if (cell === 1) free.push({ x, z });
      continue;
    }
    if (d.wild) continue;
    const h = wallHeight(d, x, z);
    // Chỗ mở của cổng phụ, và tường quanh sàn trên sông: vẫn dựng vào bộ gom bỏ đi để chuỗi ngẫu nhiên phía sau không đổi.
    const out = (d.exit && z > d.exit.z && Math.abs(x - d.exit.x) < 2) || hall?.pier ? { wall: new Builder(), trim: new Builder() } : chunk;
    if (h > 0) buildWall(out.wall, out.trim, hall ? scrap : out.trim, d, x, z, h, rng, torchCells);
  }
  if (d.wild) buildBorder(chunkAt, d, rng.int(1, 1e6));
  const make = { pillar, sarcophagus, brazier, canh_hang: sarcophagus, canh_bang: pillar, canh_vun: pillar, ...TOWN, ...WILD, ...d.theme?.make };
  // Vải và phần tự sáng của vùng ngoài trời, gộp một mesh mỗi loại.
  const extra = { cloth: new Builder(), glow: new Builder(), flames, smokes: [...(d.smokes ?? [])] };
  for (const o of obstacles) {
    const b = chunkAt(o.x, o.z).trim.at(o.wx, 0, o.wz, o.yaw);
    extra.cloth.frame.copy(b.frame);
    extra.glow.frame.copy(b.frame);
    // Cổng riêng của chủ đề có chuỗi ngẫu nhiên riêng; khung cũ vẫn chạy vào bộ gom bỏ đi để vật phía sau không đổi hình.
    if (o.kind === 'gatePost' && d.theme.gate?.post) {
      d.theme.gate.post(b, makeRng(o.x), extra, o);
      make.gatePost(new Builder(), rng, { cloth: new Builder(), glow: new Builder(), flames: [] }, o);
    } else make[o.kind](hallProp(d, b, o, flames) ? scrap : b, rng, extra, o);
  }
  // Mọi thứ chỉ để ngắm dùng chuỗi riêng, không đụng `rng`.
  const place = (x, z, yaw, seed, draw) => {
    const lim = d.size - 1, clamp = (v) => Math.min(lim, Math.max(0, toCell(v))), b = chunkAt(clamp(x), clamp(z)).trim.at(x, 0, z, yaw);
    extra.cloth.frame.copy(b.frame);
    extra.glow.frame.copy(b.frame);
    draw(b, makeRng(seed), extra);
  };
  const site = landmarkSite(d), ring = d.wild ? d.theme.gate?.ring : !d.town && ((b, r) => hallRing(d, b) || brickRing(b, r, hall?.arch));
  if (site) place(site.x, site.z, Math.PI / 4, toCell(site.x) * 97 + toCell(site.z), d.theme.landmark.draw);
  if (ring) for (const e of d.exits ?? []) {
    if (e === d.exits[0] && d.wild) continue; // cổng vào đã có hai trụ
    // Cùng cách quay với Portal trong town/wild.js.
    const x = toWorld(e.x), z = toWorld(e.z), yaw = Math.round(Math.atan2(toWorld(d.start.cx) - x, toWorld(d.start.cz) - z) / (Math.PI / 2)) * Math.PI / 2;
    place(x, z, yaw, e.x * 97 + e.z, ring);
  }
  for (const p of d.paving ?? []) paving(chunkAt(toCell(p.x), toCell(p.z)).trim, rng, p);
  for (const t of d.torches) {
    const cx = toCell(t.x), cz = toCell(t.z);
    torch(chunkAt(cx, cz).trim, t, wallHeight(d, cx - t.nx, cz - t.nz), hall && `hall_${d.region}_torch`);
  }
  if (d.wild) {
    for (const s of d.sigils) sigil(extra.glow, rng, s);
    scatterWild(d, rng, free, chunkAt, extra);
  } else for (const i of (d.town ? scatterTown : scatterDecor)(d, rng, hall ? dryCells(d, free) : free)) {
    const b = chunkAt(toCell(i.x), toCell(i.z)).trim.at(i.x, 0, i.z, rng.range(0, 6.28));
    if (hall) hallLitter(d, b, rng, flames, i.kind);
    else DECOR[i.kind](b, rng, flames);
  }

  if (d.exit) {
    const x = toWorld(d.exit.x), z = toWorld(d.exit.z), b = chunkAt(d.exit.x, d.exit.z).trim.at(x, 0, z);
    extra.cloth.frame.copy(b.frame);
    extra.glow.frame.copy(b.frame);
    postern(b, rng, extra);
  }

  for (const chunk of chunks) for (const key of ['floor', 'deck', 'raft', 'wall', 'trim']) {
    if (!chunk[key].i.length) continue;
    const m = new THREE.Mesh(chunk[key].build(), materials[key]);
    m.receiveShadow = true;
    m.castShadow = key === 'wall' || key === 'trim';
    m.matrixAutoUpdate = false;
    scene.add(m);
  }

  const panes = hall && dressHall(d, chunkAt, wallHeight, flames);
  if (!d.wild && !d.town && !hall?.pier) chasm(d, chunkAt, wallHeight);
  if (hall) deepen(scene, d, chunkAt, wallHeight, uniforms);
  if (!hall || d.region === 'den') wallDecor(d, chunkAt, flames);
  instanceProps(scene, chunks.flatMap(({ trim }) => trim.props), uniforms);

  const mist = fogPlane(uniforms, d), sea = d.wild ? mistSea(uniforms, d.theme.sea) : !d.town && !hall?.pier && mistSea(uniforms, abyss(d));
  scene.add(mist);
  if (sea) scene.add(sea);
  if (shafts.length) scene.add(moonShafts(hall ? [...shafts, ...beams(d)] : shafts, uniforms, moonlight));
  const river = hall && pourHall(scene, d, uniforms, panes);
  scene.add(createHalos([...sources.filter((s) => s.halo !== false), ...(hall ? hallHalos(d) : [])], uniforms), createFlames(flames, uniforms));
  if (d.town || d.wild) {
    const cloth = new THREE.Mesh(extra.cloth.build(), clothMaterial(uniforms));
    cloth.castShadow = cloth.receiveShadow = true;
    const glow = new THREE.Mesh(extra.glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    if (d.town) {
      materials.wall.color.setRGB(1.25, 1.06, 0.88);
      materials.trim.color.setRGB(1.12, 1.0, 0.88);
    }
    scene.add(cloth, glow, ...(extra.smokes.length ? [createSmoke(extra.smokes, uniforms)] : []), createEmbers(sources.filter((s) => s.scale > 1.2 && !s.witch), uniforms));
  }
  d.theme?.dress?.(scene, d, uniforms, extra);
  return {
    cull: (camera) => cullProps(uniforms, camera),
    update(dt, time, focus) {
      uniforms.uTime.value = time;
      const up = focus.y ? 6.5 : 0; // máy đang lướt ngắm vật mốc: dời điểm nhìn xuyên lên lưng chừng trời để tháp không bị khoét
      uniforms.uFocus.value.set(focus.x + up, 1.05 + up * 1.4, focus.z + up);
      mist.position.set(focus.x, 0.24, focus.z);
      river?.position.set(focus.x, river.position.y, focus.z);
      if (sea) sea.position.set(focus.x, -4.2, focus.z);
    },
  };
}
