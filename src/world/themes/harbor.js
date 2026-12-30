import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';
import { omens } from '../omens.js';
import { toWorld } from '../dungeon.js';
import { instanceProps } from '../propModels.js';
import { IRON, SHAPE, WOOD } from '../props.js';
import { OAK, ROPE, sheet, tone } from '../townProps.js';
import { baked, flakes, landmarkSite, limb, meadow } from '../wildProps.js';
import { SHORE_UV, boardwalk, coast, dice, fieldMap, item, lineRoute, offshore, routeOf, sea, veil } from './shore.js';

// Cảng Chuông Chìm: hoàng hôn bão, lam lục. Cầu tàu gỗ chạy dọc lối chính; bão tan (omens.calm) thì đèn dọc cầu tàu sáng lên.
const DARK = [0.3, 0.25, 0.21], PAINT = [0.26, 0.42, 0.45], BRONZE = [0.85, 0.62, 0.32], STONE = [0.5, 0.56, 0.6], SAIL = [0.85, 0.82, 0.72], WEED = [0.16, 0.24, 0.13];
const AMBER = { color: 0xff9c42 }, LAMP = [0.44, 2.12]; // chỗ treo chao đèn trên harbor_lamp0: lệch phải, cao

const crate = (b, x, y, z, s, yaw, c = WOOD) => { b.add(SHAPE.box, [x, y + s / 2, z], [s, s, s], c, [0, yaw, 0]); for (const k of [0.08, 0.92]) b.add(SHAPE.box, [x, y + s * k, z], [s * 1.05, s * 0.12, s * 1.05], DARK, [0, yaw, 0], false); };
const barrel = (b, x, y, z, r, h) => { b.add(SHAPE.cyl, [x, y + h / 2, z], [r, h, r], WOOD); for (const k of [0.15, 0.5, 0.85]) b.add(SHAPE.cyl, [x, y + h * k, z], [r * 1.05, 0.06, r * 1.05], IRON, null, false); };
const crates = (b, rng) => { crate(b, -0.35, 0, 0.1, 0.85, 0.1); crate(b, 0.5, 0, -0.3, 0.6, 0.4, PAINT); crate(b, -0.3, 0.85, 0.1, 0.6, rng.range(0, 1)); };
const barrels = (b) => { barrel(b, -0.35, 0, -0.3, 0.35, 0.95); barrel(b, 0.42, 0, -0.35, 0.33, 0.9); barrel(b, 0, 0, 0.5, 0.33, 0.9); };
function net(b) {
  for (const s of [-1, 1]) limb(b, [s * 1.65, -0.1, 0], [s * 1.6, 2.15, 0], 0.06, OAK, true);
  limb(b, [-1.75, 2.0, 0], [1.75, 2.05, 0], 0.05, OAK);
  for (let i = 0; i < 12; i++) limb(b, [-1.5 + i * 0.27, 2, 0], [-1.35 + i * 0.25, 0.4, 0.4], 0.012, ROPE);
}
function mast(b, rng, extra) {
  limb(b, [0, -0.2, 0], [0.3, 5.4, 0.1], 0.15, OAK, true);
  limb(b, [-0.9, 4.3, 0.1], [1.2, 4.55, -0.1], 0.05, OAK);
  sheet(extra.cloth, 6, 6, (u, v) => [-0.8 + u * 1.9, 4.35 + u * 0.2 - v * 1.7 * (0.6 + 0.4 * Math.sin(u * 17) ** 2), 0.15 + 0.25 * Math.sin(v * 3), v * 0.6, SAIL]);
  for (let i = 0; i < 4; i++) b.add(SHAPE.rocks[i % 3], [Math.cos(i * 1.6) * 0.35, 0.1, Math.sin(i * 1.6) * 0.35], [0.3, 0.25, 0.3], STONE, [0, i, 0]);
}
function crane(b) {
  b.add(SHAPE.box, [0, 0.12, 0], [1.9, 0.24, 1.9], DARK);
  for (const s of [-1, 1]) for (const q of [-1, 1]) limb(b, [s * 0.7, 0.2, q * 0.7], [0, 2.5, 0], 0.08, OAK);
  limb(b, [0, 0.2, 0], [0, 3.2, 0], 0.12, OAK); limb(b, [-0.9, 2.2, -0.45], [1.4, 4.2, 0.7], 0.09, OAK); limb(b, [1.4, 4.2, 0.7], [1.4, 1.8, 0.7], 0.02, ROPE);
}
function skiff(b, rng) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(SHAPE.box, [0, 1.1 - i * 0.17, s * (0.15 + i * 0.17)], [2.9, 0.06, 0.24], tone(PAINT, rng.range(0.8, 1.2)), [s * 0.7, 0, 0]); for (const x of [-0.8, 0.8]) for (const s of [-1, 1]) limb(b, [x, 0, s * 0.6], [x, 0.75, -s * 0.1], 0.05, OAK); }
function bell(b, x, y, z, k, tilt) { b.add(SHAPE.cone, [x, y, z], [0.52 * k, 0.75 * k, 0.52 * k], BRONZE, tilt, false).add(SHAPE.cyl, [x, y - 0.36 * k, z], [0.58 * k, 0.09 * k, 0.58 * k], tone(BRONZE, 0.7), tilt, false).add(SHAPE.ball, [x, y + 0.36 * k, z], [0.37 * k, 0.22 * k, 0.37 * k], BRONZE, tilt, false); }
const fallen = (b) => { bell(b, 0.1, 0.62, 0, 1.05, [0.9, 0, 0.4]); limb(b, [-0.8, 0, -0.5], [-0.7, 1.5, -0.4], 0.08, OAK); limb(b, [-0.75, 1.4, -0.4], [0.8, 0.6, -0.7], 0.07, OAK); };
const bollard = (b) => { b.add(SHAPE.cone, [0, 0.3, 0], [0.28, 0.6, 0.28], IRON).add(SHAPE.cyl, [0, 0.68, 0], [0.34, 0.16, 0.34], IRON); for (let i = 0; i < 3; i++) b.add(SHAPE.cyl, [0, 0.25 + i * 0.09, 0], [0.3, 0.08, 0.3], ROPE, null, false); };
const pierLamp = (b) => { limb(b, [0, -0.1, 0], [0, 2.6, 0], 0.07, OAK, true); limb(b, [0, 2.5, 0], [0.5, 2.52, 0], 0.035, OAK); b.add(SHAPE.cyl, [LAMP[0], LAMP[1], 0], [0.14, 0.3, 0.14], [0.35, 0.35, 0.28], null, false).add(SHAPE.cone, [LAMP[0], LAMP[1] + 0.22, 0], [0.2, 0.14, 0.2], IRON, null, false); };
const stormLamp = (b, rng, extra) => { for (let i = 0; i < 3; i++) limb(b, [Math.cos(i * 2.1) * 0.6, 0, Math.sin(i * 2.1) * 0.6], [0, 1.7, 0], 0.045, OAK); extra.glow.add(SHAPE.cyl, [0, 1.12, 0], [0.17, 0.36, 0.17], [2.4, 1.1, 0.25], null, false); b.add(SHAPE.cone, [0, 1.42, 0], [0.26, 0.18, 0.26], IRON, null, false); };
function shed(b, rng) {
  b.add(SHAPE.box, [0, 0.9, 0], [3.1, 1.8, 1.9], tone(WOOD, 0.8)).add(SHAPE.box, [0.5, 0.8, 0.96], [0.7, 1.5, 0.06], [0.05, 0.05, 0.06]);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.add(SHAPE.box, [-1.5 + i * 0.6, 2.05, s * 0.55], [0.58, 0.06, 1.3], tone(DARK, rng.range(0.9, 1.4)), [s * 0.36, 0, 0]);
}

/** Con tàu ba buồm nằm nghiêng bên bến, vật mốc của cảng. Nằm trong hõm nước, nên thân chìm một phần. */
function ship(b, rng, extra) {
  if (b.prop('harbor_ship0', [0, -0.7, 0], 0, 2.1)) return;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(SHAPE.box, [0, -0.6 + i * 0.6, s * (0.7 + i * 0.25)], [8 - i * 0.1, 0.56, 0.14], tone(DARK, rng.range(0.9, 1.4)), [s * 0.4, 0, 0], false);
  b.add(SHAPE.box, [0, 1.2, 0], [7.6, 0.1, 2.6], WOOD, null, false).add(SHAPE.box, [-3.2, 1.9, 0], [1.8, 1.4, 2.4], DARK, null, false);
  for (const [x, h] of [[-2.6, 5.6], [-0.2, 7.2], [2.3, 6.2]]) {
    limb(b, [x, 0.5, 0], [x - 0.2, h, 0], 0.13, OAK);
    for (const f of [0.6, 0.88]) {
      const y = h * f, w = 1.5 * (1.4 - f);
      limb(b, [x - w, y, 0.1], [x + w, y, 0.1], 0.06, OAK);
      sheet(extra.cloth, 6, 5, (u, v) => [x + (u - 0.5) * 1.9 * w, y - v * 1.5 * (0.55 + 0.45 * Math.sin(u * 19) ** 2), 0.15 + 0.35 * Math.sin(v * 2.8), v * 0.6, SAIL]);
    }
  }
}

/** Trụ cổng: chùm cọc bến bó chão, xà ngang treo quả chuông nhỏ và đèn bão. */
function pileGate(b, rng, extra, { side: s }) {
  const k = s < 0 ? 1 : 0.6;
  for (const [x, z, h, r] of [[0.1, 0.1, 6.4, 0.34], [0.85, -0.25, 5.2, 0.3], [0.7, 0.6, 3.6, 0.28], [-0.5, -0.55, 4.4, 0.24]]) {
    limb(b, [s * x, -0.2, z], [s * (x - 0.12), h * k, z * 0.8], r, tone(DARK, rng.range(1, 1.5)), true);
    b.add(SHAPE.cyl, [s * (x - 0.12), h * k, z * 0.8], [r * 0.95, 0.05, r * 0.95], tone(WOOD, 1.2), null, false);
  }
  for (let i = 0; i < 5; i++) b.add(SHAPE.cyl, [s * 0.4, 1.7 * k + 0.3 + i * 0.13, 0.05], [0.86, 0.12, 0.78], ROPE, [0.05, i, 0.04], false);
  if (s < 0) { limb(b, [s * 0.9, 5.4, 0.1], [-s * 2.5, 5.7, 0.1], 0.14, OAK); limb(b, [s * 0.1, 4.2, 0.1], [-s * 1.2, 5.5, 0.1], 0.08, OAK); limb(b, [-s * 2.1, 5.65, 0.1], [-s * 2.1, 5.35, 0.1], 0.03, ROPE); bell(b, -s * 2.1, 4.95, 0.1, 0.75, [0.1, 0, 0.12]); }
  for (let i = 0; i < 6; i++) flakes(b, rng, 2, 1.4, [0.1, 0.25], [WEED]);
  // Đèn khớp với đuốc cổng khai trong wild.js.
  limb(b, [-s * 0.1, 2.75, 0.4], [-s * 0.35, 2.85, 1.35], 0.05, OAK);
  b.add(SHAPE.cone, [-s * 0.35, 2.72, 1.35], [0.24, 0.16, 0.24], IRON, null, false).add(SHAPE.cyl, [-s * 0.35, 2.28, 1.35], [0.2, 0.06, 0.2], IRON, null, false);
  extra.glow.add(SHAPE.cyl, [-s * 0.35, 2.48, 1.35], [0.13, 0.34, 0.13], [2.2, 1.0, 0.22], null, false);
}
/** Lối phụ: khung cọc gỗ, chão vắt ngang. */
function pileRing(b, rng) {
  for (const s of [-1, 1]) { limb(b, [s * 2.1, -0.1, 0], [s * 1.95, 5.1, 0], 0.26, tone(DARK, 1.4), true); limb(b, [s * 2.55, -0.1, 0.15], [s * 2.45, 3.0, 0.1], 0.2, tone(DARK, 1.2), true); for (let i = 0; i < 3; i++) b.add(SHAPE.cyl, [s * 2.25, 1.4 + i * 0.13, 0.05], [0.6, 0.12, 0.4], ROPE, null, false); }
  limb(b, [-2.6, 4.75, 0], [2.6, 4.9, 0], 0.2, tone(DARK, 1.5));
  for (let i = 0; i < 8; i++) { const u = i / 8, y = (t) => 4.75 - 0.35 * Math.sin(t * 3.14); limb(b, [-1.9 + 3.8 * u, y(u), 0.2], [-1.9 + 3.8 * Math.min(1, u + 0.125), y(Math.min(1, u + 0.125)), 0.2], 0.05, ROPE); }
}

const scatter = {
  coil(b, rng) { const r = rng.range(0.2, 0.32); for (let i = 0; i < 3; i++) b.add(SHAPE.cyl, [0, 0.03 + i * 0.05, 0], [r * (1 - i * 0.12), 0.05, r * (1 - i * 0.12)], tone(ROPE, 1 - i * 0.15), null, false); },
  weed(b, rng) { flakes(b, rng, rng.int(6, 12), 0.7, [0.08, 0.2], [WEED, tone(WEED, 0.7)]); },
  plank(b, rng) { for (let i = rng.int(1, 3); i > 0; i--) b.add(SHAPE.box, [rng.range(-0.4, 0.4), 0.04, rng.range(-0.4, 0.4)], [rng.range(0.6, 1.2), 0.05, 0.17], tone(WOOD, rng.range(0.5, 0.9)), [0.04, i * 1.3, 0.03], false); },
  float(b, rng) { for (let i = rng.int(1, 3); i > 0; i--) b.add(SHAPE.ball, [rng.range(-0.5, 0.5), 0.09, rng.range(-0.5, 0.5)], [0.12, 0.11, 0.12], tone(PAINT, rng.range(0.7, 1.1)), null, false); },
  fish(b, rng) { for (let i = rng.int(2, 4); i > 0; i--) { const x = rng.range(-0.5, 0.5), z = rng.range(-0.5, 0.5), a = rng.range(0, 6); b.add(SHAPE.ball, [x, 0.04, z], [0.16, 0.04, 0.055], [0.42, 0.5, 0.54], [0, a, 0], false).add(SHAPE.box, [x - Math.cos(a) * 0.18, 0.04, z + Math.sin(a) * 0.18], [0.06, 0.02, 0.1], [0.3, 0.37, 0.4], [0, a, 0], false); } },
};

/** Cầu tàu có đèn và cọc buộc tàu hai bên; đèn đặt chừa cọc cho lối phụ vẫn thoáng. */
function finish(d) {
  d.route = routeOf(d);
  lineRoute(d, 'bollard', 7);
  lineRoute(d, 'pierLamp', 9, (p, s) => ({ yaw: Math.atan2(p.nz * s, -p.nx * s) })); // chao đèn chìa ra giữa cầu
}

const DECKSIDE = (d) => /* glsl */`
  float far = texture2D(uShore, ${SHORE_UV(d)}).r, pool = texture2D(uMask, p / uSpan).r;
  vec4 fine = texture2D(uNoise, p * 0.17);
  // Mép bến ướt sẫm, sóng tạt lên từng đợt khi còn bão.
  float surge = (0.5 + 0.5 * sin(uTime * 0.8 + texture2D(uNoise, p * 0.03).r * 11.0)) * (1.0 - uCalm * 0.8), wash = smoothstep(-1.5, -0.1, far + (fine.r - 0.5) * 1.4 - 0.9 + surge);
  color = vec3(0.2, 0.3, 0.31) * wash * smoothstep(0.4, 0.62, fine.g) * 0.5; cover = wash * 0.45;
  // Quầng đèn cầu tàu chỉ có khi trời đã yên.
  color += vec3(0.36, 0.2, 0.075) * pool * uCalm * (0.8 + 0.4 * fine.b) * (0.96 + 0.04 * sin(uTime * 3.0 + p.x));`;

/** Chao đèn cầu tàu: cộng sáng theo `calm`, không phải đèn thật. */
function lampGlow(lamps, uniforms) {
  const quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap((l) => [l.x, LAMP[1], l.z])), 3));
  g.instanceCount = lamps.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uCalm: omens.calm }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aPos; varying vec2 vUv; varying float vS; void main() { vUv = position.xy; vS = aPos.x + aPos.z; vec4 p = viewMatrix * vec4(aPos + normalize(cameraPosition - aPos) * 0.35, 1.0); p.xy += position.xy * 1.9; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uTime, uCalm; varying vec2 vUv; varying float vS; void main() { float r = length(vUv), k = max(1.0 - r, 0.0); gl_FragColor = vec4(vec3(1.0, 0.56, 0.2) * uCalm * (0.94 + 0.06 * sin(uTime * 5.0 + vS)) * (k * k * k * 0.5 + smoothstep(0.1, 0.04, r) * 4.0), 1.0); }',
  }));
  m.frustumCulled = false;
  m.renderOrder = 14;
  return m;
}

/** Quầng đèn trên đất, nướng vào lưới 1 đơn vị. */
function poolMap(d, lamps) {
  const S = d.size * 2, F = new Float32Array(S * S), R = 5.5;
  for (const l of lamps) for (let j = Math.max(0, Math.floor(l.z - R)); j < Math.min(S, l.z + R); j++) for (let i = Math.max(0, Math.floor(l.x - R)); i < Math.min(S, l.x + R); i++) F[j * S + i] += Math.max(0, 1 - ((i + 0.5 - l.x) ** 2 + (j + 0.5 - l.z) ** 2) / (R * R)) ** 2;
  return fieldMap(F, S);
}

/** Cọc bến ôm bờ: mỗi cạnh ô giáp nước một hai cọc. */
function piling(d, shore) {
  const out = [], n = d.size;
  for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) if (d.cells[z * n + x]) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (d.cells[(z + v) * n + x + u]) continue;
    for (const t of [-0.55, 0.45]) {
      const px = toWorld(x) + u * 1.25 + v * t, pz = toWorld(z) + v * 1.25 + u * t, r = dice(px, pz);
      if (r < 0.72 && d.exits.every((e) => Math.hypot(toWorld(e.x) - px, toWorld(e.z) - pz) > 3.5)) out.push(item(r < 0.24 ? 'harbor_pile1' : 'harbor_pile0', px, 0.3 - r * 0.5, pz, r * 40, 0.85 + r * 0.4));
    }
  }
  return out;
}

/** Phao chuông dập dềnh theo sóng. */
function bob(scene, uniforms) {
  scene.traverse((o) => {
    if (o.name !== 'harbor_buoy0') return;
    const home = Array.from({ length: o.count }, (_, i) => { const m = new THREE.Matrix4(); o.getMatrixAt(i, m); return m; }), m = new THREE.Matrix4(), e = new THREE.Euler();
    o.onBeforeRender = () => {
      const t = uniforms.uTime.value, k = 1 - 0.55 * omens.calm.value;
      home.forEach((h, i) => {
        m.makeRotationFromEuler(e.set(Math.sin(t * 1.1 + i * 2) * 0.2 * k, 0, Math.sin(t * 0.9 + i) * 0.24 * k)).premultiply(h);
        m.elements[13] += Math.sin(t * 0.8 + i * 1.7) * 0.22 * k;
        o.setMatrixAt(i, m);
      });
      o.instanceMatrix.needsUpdate = true;
    };
  });
}

const REED = [0.34, 0.38, 0.24], KELP = [0.17, 0.25, 0.15], calm = { rimChance: 0, rim: () => {} };

export default {
  ground: 'stone',
  shelf: true,
  path: [0.78, 0.82, 0.84],
  mist: [0.1, 0.16, 0.175, 0.75],
  sea: [[0.02, 0.045, 0.055], [0.07, 0.13, 0.14]],
  shaft: [0.5, 0.42, 0.26],
  mood: { fog: 0x1a2c33, density: 0.0125, sky: 0x8fb4bd, ground: 0x3a4440, ambient: 0.95, moon: 0xd8c8a0, moonPower: 1.75, lamp: 200 },
  // Bão tan: mây hé một dải nắng cuối ngày.
  after: { fog: 0x2c3a40, density: 0.0075, sky: 0xb4c4cc, ground: 0x4e4a42, ambient: 1.05, moon: 0xffcf96, moonPower: 2.35, lamp: 170 },
  props: {
    crates: { top: 1.9 }, barrels: { top: 1.7 }, net: { w: 2, top: 2.3, slim: true }, mast: { top: 6, slim: true }, crane: { w: 2, h: 2, top: 4.7, slim: true }, skiff: { w: 2, top: 1.45 },
    fallen: { top: 1.8 }, bollard: { top: 0.95 }, shed: { w: 2, h: 2, top: 2.6 }, pierLamp: { top: 2.8, slim: true },
    stormLamp: { top: 1.85, slim: true, lights: [[0, 1.2, 0, 1.35, { flame: false, ...AMBER }]] },
  },
  gate: { post: pileGate, ring: pileRing, light: { flame: false, ...AMBER } },
  landmark: { r: 4.2, high: 6, floor: -2.6, draw: ship, lights: [[-3.7, 2.7, 0.35, 0.9, { flame: false, ...AMBER }]] },
  make: {
    crates: baked(crates, ['harbor_crate0', 'harbor_crate1'], { spin: 0.4 }), barrels: baked(barrels, ['harbor_barrel0', 'harbor_barrel1'], { spin: 0.6 }), net: baked(net, ['harbor_net0'], { spin: 0.1 }),
    mast: baked(mast, ['harbor_mast0'], { spin: 0.5 }), crane: baked(crane, ['harbor_crane0'], { spin: 0.12, k: [1, 1] }), skiff: baked(skiff, ['harbor_skiff0'], { spin: 0.08 }),
    fallen: baked(fallen, ['harbor_bell0'], { spin: 0.4 }), bollard: baked(bollard, ['harbor_bollard0'], { spin: 3.14 }), shed: baked(shed, ['harbor_shed0'], { spin: 0.04, k: [1, 1] }),
    pierLamp: baked(pierLamp, ['harbor_lamp0'], { spin: 0, k: [1, 1] }), stormLamp: baked(stormLamp, ['harbor_storm0'], { spin: 0.5, k: [1, 1] }),
  },
  moss: [0.05, 0.085, 0.05, 0.75],
  pebble: 'harbor_pebble',
  scatter,
  finish,
  dress(scene, d, uniforms, extra) {
    const shore = coast(d), map = fieldMap(shore.F, shore.S), site = landmarkSite(d), rng = makeRng(d.start.cx * 31 + d.start.cz);
    const lamps = d.obstacles.filter((o) => o.kind === 'pierLamp').map((o) => ({ x: toWorld(o.x) + Math.cos(o.yaw) * LAMP[0], z: toWorld(o.z) - Math.sin(o.yaw) * LAMP[0] }));
    const water = sea(d, uniforms, map, { y: -0.95, shallow: [0.05, 0.13, 0.135], deep: [0.012, 0.045, 0.058], low: [0.2, 0.18, 0.125], high: [0.05, 0.115, 0.13], foam: [0.42, 0.52, 0.52], haze: [0.045, 0.085, 0.1], swell: 1.3, mirror: 0.6, calm: omens.calm });
    // Mưa tạnh thì vũng nước cũng hết gợn.
    water.onBeforeRender = () => { uniforms.uWater.value.z = 1 - omens.calm.value; };
    scene.add(water, boardwalk(d, uniforms, 1.55), veil(d, uniforms, { uShore: { value: map }, uMask: { value: poolMap(d, lamps) }, uLamp: { value: new THREE.Vector2() }, uLit: omens.lit, uFate: omens.fate, uCalm: omens.calm }, DECKSIDE(d)), lampGlow(lamps, uniforms));
    const clear = (o) => !site || Math.hypot(o.x - site.x, o.z - site.z) > 8.5;
    instanceProps(scene, [
      ...piling(d, shore),
      ...offshore(d, shore, rng, 16, 5, 17, 9).filter(clear).map((o) => item('harbor_sunk0', o.x, -0.95, o.z, rng.range(-0.9, 0.9), rng.range(0.9, 1.3), rng.range(-0.12, 0.12))),
      ...offshore(d, shore, rng, 12, 3.4, 12, 13).filter(clear).map((o) => item('harbor_buoy0', o.x, -0.95, o.z, rng.range(0, 6), 1.05)),
    ], uniforms);
    bob(scene, uniforms);
    meadow(scene, d, uniforms);
  },
  biomes: {
    docks: {
      names: ['Bãi Thùng Ướt', 'Dãy Cần Trục', 'Kho Không Khóa', 'Bến Dỡ Hàng'], label: '#a9c4c2',
      big: ['crane'], fire: 'stormLamp', edge: ['crates', 'barrels', 'crates', 'bollard'], stray: ['crates', 'crates', 'barrels', 'barrels', 'shed', 'crane', 'net'], density: 0.09,
      soil: [0.86, 0.96, 1.02], cliff: [0.4, 0.46, 0.48], straw: REED,
      lush: 0.12, plants: [['mat', KELP], ['tuft', REED]],
      litter: 0.26, small: ['coil', 'weed', 'plank', 'fish'], ...calm,
    },
    rigging: {
      names: ['Rừng Cột Buồm', 'Xưởng Vá Buồm', 'Ụ Tàu Nghiêng', 'Giàn Phơi Lưới'], label: '#c8c0a4',
      big: ['shed'], fire: 'stormLamp', edge: ['mast', 'net', 'skiff', 'mast'], stray: ['mast', 'mast', 'mast', 'skiff', 'skiff', 'net', 'net', 'barrels'], density: 0.11,
      soil: [0.92, 0.94, 0.92], cliff: [0.42, 0.45, 0.45], straw: REED,
      lush: 0.18, plants: [['tuft', REED], ['mat', KELP], ['tall', REED, 0.8]],
      litter: 0.28, small: ['float', 'coil', 'plank', 'plank', 'weed', 'fish'], ...calm,
    },
    tolling: {
      names: ['Chuông Rơi', 'Xóm Đèn Bão', 'Nhà Kéo Chuông', 'Bãi Phao Cũ'], label: '#d8b987',
      big: ['shed'], fire: 'stormLamp', edge: ['fallen', 'barrels', 'fallen', 'bollard'], stray: ['fallen', 'fallen', 'mast', 'crates', 'shed', 'skiff'], density: 0.08,
      soil: [0.78, 0.92, 0.9], cliff: [0.38, 0.46, 0.44], straw: KELP,
      lush: 0.24, plants: [['mat', KELP], ['tall', REED, 0.9], ['tuft', KELP]],
      litter: 0.28, small: ['weed', 'weed', 'float', 'coil', 'plank', 'bones'], ...calm,
    },
  },
};
