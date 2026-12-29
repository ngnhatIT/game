import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';
import { omens } from '../omens.js';
import { MOON_DIR } from '../lighting.js';
import { instanceProps } from '../propModels.js';
import { IRON, SHAPE } from '../props.js';
import { OAK, tone } from '../townProps.js';
import { baked, flakes, landmarkSite, limb, meadow } from '../wildProps.js';
import { SHORE_UV, coast, fieldMap, item, lineRoute, offshore, ribbon, routeOf, sea, veil } from './shore.js';

// Đồng Muối Trắng: đáy biển cạn lúc bình minh. Đất ngả lạnh để người và vùng báo đòn nổi lên; hồng cam dồn vào nước, sương và nắng.
const SALT = [1.7, 1.62, 1.66], BAND = [1.35, 1.12, 1.14], HULL = [0.74, 0.62, 0.54], RIB = [0.5, 0.42, 0.38], RUST = [0.5, 0.29, 0.2], BONE = [1.7, 1.55, 1.36], NIGHT = [0.42, 0.46, 0.58];
const TALL = 1.2, SINK = 1.25, LAMP = 4.72 * TALL - SINK; // cỡ hải đăng, phần chân ngập, cao độ buồng đèn trên salt_tower0: chóp dưới 5,7 mới lọt khung hình

const drift = (b, rng, rx, rz, h) => b.add(SHAPE.ball, [0, 0, 0], [rx, h, rz], tone(SALT, rng.range(0.8, 1)), null, false);
/** Sườn tàu cong lên từ sống tàu. */
const rib = (b, x, s, h, k = 1) => { limb(b, [x, 0, 0], [x, 0.2, s * 0.6 * k], 0.09, RIB); limb(b, [x, 0.18, s * 0.6 * k], [x, h, s * 0.8 * k], 0.075, RIB); };

function hulk(b, rng) {
  for (let i = 0; i < 6; i++) { rib(b, -1.5 + i * 0.6, 1, rng.range(1.2, 2.1)); rib(b, -1.5 + i * 0.6, -1, rng.range(0.5, 1.1)); }
  for (let i = 0; i < 5; i++) b.add(SHAPE.box, [0, 0.35 + i * 0.32, 0.86], [3.4 - i * 0.3, 0.28, 0.07], tone(HULL, rng.range(0.8, 1.2)), [0.1, 0, 0.03]);
  drift(b, rng, 2, 1.7, 0.4);
}
function boat(b, rng) {
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(SHAPE.box, [0, 0.16 + i * 0.18, s * (0.3 + i * 0.13)], [2.9 - i * 0.1, 0.2, 0.06], tone(HULL, rng.range(0.8, 1.2)), [s * 0.5, 0, 0]);
  drift(b, rng, 1.9, 0.9, 0.2);
}
function ribs(b, rng) { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) rib(b, -1.5 + i * 0.6, s, rng.range(1.1, 2.2)); drift(b, rng, 1.9, 0.9, 0.25); }
function whale(b, rng) {
  limb(b, [-1.7, 0.3, 0], [1.2, 0.5, 0], 0.13, BONE);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const x = -1.2 + i * 0.32; limb(b, [x, 0.5, 0], [x - 0.1, 1.6, s * 0.9], 0.06, BONE); limb(b, [x - 0.1, 1.6, s * 0.9], [x - 0.2, 0.1, s * 1.2], 0.05, BONE); }
  b.add(SHAPE.ball, [1.45, 0.38, 0], [0.55, 0.35, 0.42], BONE, null, false);
}
function gem(b, rng) { for (let i = 0; i < 6; i++) { const s = rng.range(0.35, 0.75), a = i * 2.4; b.add(SHAPE.box, [Math.cos(a) * 0.4, s * 0.4, Math.sin(a) * 0.4], [s, s, s], tone(BAND, rng.range(0.8, 1.2)), [rng.range(-0.4, 0.4), a, rng.range(-0.4, 0.4)]); } drift(b, rng, 1, 1, 0.2); }
function pillar(b, rng) { for (const [y, r, h] of [[0.3, 0.5, 0.6], [0.8, 0.32, 0.5], [1.25, 0.48, 0.5], [1.65, 0.4, 0.4]]) b.add(SHAPE.cone, [0, y, 0], [r, h, r], y % 0.5 ? SALT : BAND); drift(b, rng, 0.9, 0.9, 0.2); }
function heap(b) { b.add(SHAPE.cone, [-0.2, 0.3, 0.1], [0.75, 0.6, 0.75], SALT).add(SHAPE.cone, [-0.2, 0.75, 0.1], [0.42, 0.5, 0.42], SALT); limb(b, [0.5, 0, -0.2], [0.7, 1.7, -0.4], 0.03, OAK); }
function cart(b, rng) {
  b.add(SHAPE.box, [0, 0.62, 0], [2.3, 0.1, 1.05], HULL, [0.15, 0, 0]).add(SHAPE.box, [0, 0.82, 0.55], [2.3, 0.25, 0.06], HULL, [0.15, 0, 0]);
  for (const [x, y, z, r] of [[-0.2, 0.5, -0.7, 0], [0.4, 0.1, 0.9, 1.4]]) b.add(SHAPE.rib, [x, y, z], [0.5, 0.5, 0.5], RIB, [r, 0, 0], false).add(SHAPE.rib, [x, y, z], [0.5, 0.5, 0.5], RIB, [r, 0, 3.14], false);
  for (const x of [-0.6, 0, 0.6]) b.add(SHAPE.ball, [x, 0.85, 0], [0.34, 0.18, 0.24], tone(SALT, 0.6), null, false);
  drift(b, rng, 1.8, 0.95, 0.18);
}
function anchor(b, rng) {
  limb(b, [-0.3, 0, 0], [0.35, 2.0, 0.1], 0.08, RUST); limb(b, [-0.1, 1.75, 0.45], [0.6, 1.6, -0.4], 0.07, RIB);
  for (const s of [-1, 1]) limb(b, [-0.2, 0.25, 0], [-0.2 + s * 0.6, 0.7, 0], 0.08, RUST);
  drift(b, rng, 1, 0.95, 0.25);
}
function brazier(b) { for (let i = 0; i < 3; i++) limb(b, [Math.cos(i * 2.1) * 0.6, 0, Math.sin(i * 2.1) * 0.6], [Math.cos(i * 2.1) * 0.35, 1, Math.sin(i * 2.1) * 0.35], 0.05, RIB); b.add(SHAPE.bowl, [0, 0.76, 0], [0.4, 0.3, 0.4], IRON, null, false); }

/** Hải đăng: thân sọc phai, buồng đèn tối om cho tới khi có người thắp. */
function tower(b, rng) {
  if (b.prop('salt_tower0', [0, -SINK, 0], 0, TALL)) return;
  for (let i = 0; i < 5; i++) b.add(SHAPE.cone, [0, 0.7 + i * 1.16, 0], [1.25 - i * 0.12, 1.2, 1.25 - i * 0.12], i % 2 ? NIGHT : SALT, null, false);
  b.add(SHAPE.cyl, [0, 6.3, 0], [1.3, 0.2, 1.3], SALT, null, false).add(SHAPE.cyl, [0, 7.08, 0], [0.3, 0.8, 0.3], [0.1, 0.1, 0.12], null, false).add(SHAPE.cone, [0, 7.9, 0], [0.85, 0.6, 0.85], NIGHT, null, false);
  for (let i = 0; i < 8; i++) limb(b, [Math.cos(i * 0.785) * 0.7, 6.4, Math.sin(i * 0.785) * 0.7], [Math.cos(i * 0.785) * 0.7, 7.6, Math.sin(i * 0.785) * 0.7], 0.04, IRON);
  for (let i = 0; i < 6; i++) b.add(rng.pick(SHAPE.rocks), [Math.cos(i * 1.05) * 1.8, 0.2, Math.sin(i * 1.05) * 1.8], [0.9, 0.6, 0.8], BAND, [0, i, 0]);
}

/** Trụ cổng: ba thanh sườn tàu chụm lại cong vào lòng cổng, thắt dây chão, treo đèn. */
function ribGate(b, rng, extra, { side: s }) {
  const k = s < 0 ? 1 : 0.62; // trụ bên phải đứng trước miệng cổng khi nhìn từ camera
  for (const [x, z, h, r] of [[0.3, -0.3, 6.6, 0.3], [0.7, 0.25, 5.4, 0.24], [-0.1, 0.45, 4.2, 0.2]]) {
    let p = [s * (x + 0.3), -0.1, z];
    for (let i = 1; i <= 6; i++) { const t = i / 6, q = [s * (x + 0.3 + 0.75 * Math.sin(t * 2.2) - 1.9 * t ** 2.4), h * k * t, z * (1 - t * 0.5)]; limb(b, p, q, r * (1.15 - t * 0.75), tone(RIB, rng.range(0.9, 1.2)), i === 1); p = q; }
  }
  for (let i = 0; i < 4; i++) b.add(SHAPE.cyl, [s * 1.1, 1.5 + i * 0.1, 0.1], [0.72, 0.09, 0.62], [0.5, 0.42, 0.33], [0.06, i, 0.05], false);
  for (let i = 0; i < 5; i++) b.add(SHAPE.box, [s * rng.range(-0.8, 1.7), 0.2, rng.range(-0.9, 1.2)], [0.55, 0.5, 0.55], tone(BAND, rng.range(0.85, 1.15)), [i, i * 2, i], false);
  b.add(SHAPE.ball, [s * 0.5, 0, 0.2], [1.7, 0.45, 1.3], SALT, null, false);
  // Chậu lửa khớp với đuốc cổng khai trong wild.js.
  limb(b, [s * 0.5, 2.3, 0.4], [-s * 0.35, 2.25, 1.35], 0.07, RUST);
  b.add(SHAPE.bowl, [-s * 0.35, 2.36, 1.35], [0.26, 0.2, 0.26], tone(IRON, 1.5), null, false);
}
/** Lối phụ: hai xương hàm cá voi chụm đầu. */
function jawRing(b, rng) {
  for (const s of [-1, 1]) {
    let p = [s * 2.0, -0.1, 0];
    for (let i = 1; i <= 7; i++) { const t = i / 7, q = [s * (2.0 + 0.5 * Math.sin(t * 2.6) - 1.75 * t ** 3), 4.9 * t, 0]; limb(b, p, q, 0.3 - t * 0.17, tone(BONE, rng.range(0.85, 1))); p = q; }
    b.add(SHAPE.ball, [s * 2.1, 0, 0], [0.7, 0.4, 0.7], SALT, null, false);
  }
}

const scatter = {
  crumbs(b, rng) { for (let i = rng.int(3, 6); i > 0; i--) { const k = rng.range(0.08, 0.2); b.add(SHAPE.box, [rng.range(-0.7, 0.7), k * 0.35, rng.range(-0.7, 0.7)], [k, k, k], tone(BAND, rng.range(0.7, 1)), [i, i * 2, i], false); } },
  plank(b, rng) { for (let i = rng.int(1, 3); i > 0; i--) b.add(SHAPE.box, [rng.range(-0.4, 0.4), 0.04, rng.range(-0.4, 0.4)], [rng.range(0.6, 1.2), 0.05, 0.16], tone(HULL, rng.range(0.7, 1.1)), [0.04, i * 1.3, 0.03], false); },
  shells(b, rng) { flakes(b, rng, rng.int(4, 9), 0.8, [0.05, 0.1], [BONE, BAND]); },
  fish(b, rng) { limb(b, [-0.3, 0.03, 0], [0.3, 0.03, 0.05], 0.014, BONE); for (let i = 0; i < 6; i++) b.add(SHAPE.box, [-0.2 + i * 0.075, 0.03, 0.02], [0.012, 0.012, 0.24 - i * 0.022], BONE, [0, rng.range(-0.2, 0.2), 0], false); b.add(SHAPE.ball, [-0.37, 0.05, 0], [0.09, 0.05, 0.06], BONE, null, false); },
};

/** Lối chính có vết bánh xe chở muối, xe gãy nằm dọc đường. */
function finish(d) {
  d.route = routeOf(d);
  lineRoute(d, 'waymark', 17);
}

/** Bóng dài của bình minh: nắng thật đứng cao nên kéo thêm bóng tĩnh của vật cản, nướng một lần vào lưới nửa đơn vị. */
function longShade(d) {
  const S = d.size * 4, F = new Float32Array(S * S), l = Math.hypot(MOON_DIR.x, MOON_DIR.z), ux = -MOON_DIR.x / l, uz = -MOON_DIR.z / l;
  for (const o of d.obstacles) {
    if (o.top < 1) continue;
    const x = (o.x + o.w / 2) * 2, z = (o.z + o.h / 2) * 2, r = o.slim ? 0.45 : 0.42 * (o.w + o.h), len = Math.min(10, o.top * 2.4);
    for (let j = Math.floor((z - 13) * 2); j < (z + 13) * 2; j++) for (let i = Math.floor((x - 13) * 2); i < (x + 13) * 2; i++) {
      if (i < 0 || j < 0 || i >= S || j >= S) continue;
      const px = i / 2 + 0.25 - x, pz = j / 2 + 0.25 - z, t = px * ux + pz * uz, side = Math.abs(px * uz - pz * ux);
      if (t < 0 || t > len) continue;
      const k = Math.min(1, Math.max(0, (r * (1 - 0.45 * t / len) + 0.3 - side) / 0.6)) * (1 - (t / len) ** 2);
      F[j * S + i] = Math.max(F[j * S + i], k);
    }
  }
  return fieldMap(F, S);
}

/** Luồng sáng hải đăng: nón cộng sáng quay trong vertex shader, cùng góc với vệt quét trên đất. */
function beam(site, uniforms) {
  const g = new THREE.CylinderGeometry(1, 0.05, 1, 20, 12, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uNoise: uniforms.uNoise, uLit: omens.lit, uLamp: { value: new THREE.Vector3(site.x, LAMP, site.z) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime; uniform vec3 uLamp; varying vec3 vWorld; varying float vT, vEdge;
      void main() {
        float a = uTime * 0.5; vec2 dir = vec2(cos(a), sin(a)); vT = position.x;
        vec3 p = vec3(position.x * 62.0, position.y * 5.2 * (0.06 + position.x) - position.x * 7.0, position.z * 5.2 * (0.06 + position.x));
        vWorld = uLamp + vec3(p.x * dir.x - p.z * dir.y, p.y, p.x * dir.y + p.z * dir.x);
        vec3 n = vec3(-position.z * dir.y, position.y, position.z * dir.x), axis = vec3(dir.x, -0.11, dir.y), v = normalize(cameraPosition - vWorld);
        // Rìa nón tan dần: độ dày nhìn xuyên qua nón nhỏ nhất ở mép.
        vEdge = abs(dot(normalize(n), normalize(v - axis * dot(v, axis))));
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uLit; varying vec3 vWorld; varying float vT, vEdge;
      void main() {
        // max: khử răng cưa ngoại suy varying ra số âm, pow thành NaN và lóe thành chuỗi hạt trắng.
        float dust = texture2D(uNoise, vWorld.xz * 0.04 + vWorld.y * 0.03 - uTime * 0.01).g;
        gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * uLit * pow(max(vEdge, 0.0), 2.2) * pow(max(1.0 - vT, 0.0), 1.6) * (0.35 + dust) * 0.75, 1.0);
      }`,
  }));
  // Ngọn đèn và quầng của nó.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uLit: omens.lit, uTime: uniforms.uTime, uLamp: { value: new THREE.Vector3(site.x, LAMP, site.z) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform vec3 uLamp; varying vec2 vUv; void main() { vUv = position.xy; vec4 p = viewMatrix * vec4(uLamp + normalize(cameraPosition - uLamp) * 1.3, 1.0); p.xy += position.xy * 4.4; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uLit; varying vec2 vUv; void main() { float r = length(vUv), k = max(1.0 - r, 0.0); gl_FragColor = vec4(vec3(1.0, 0.76, 0.42) * uLit * (k * k * k * 0.32 + smoothstep(0.14, 0.05, r) * 5.0), 1.0); }',
  }));
  for (const o of [m, glow]) { o.frustumCulled = false; o.renderOrder = 14; }
  return [m, glow];
}

const RUTS = /* glsl */`
  // Hai rãnh bánh xe đứt quãng, bùn sẫm lòng rãnh, vụn muối đùn hai mép.
  vec4 rough = texture2D(uNoise, p * 0.11), bits = texture2D(uNoise, p * 0.43);
  float side = sign(vLay.x), wob = (texture2D(uNoise, vec2(vLay.y * 0.017, 0.3 + side * 0.07)).r - 0.5) * 0.7, x = abs(vLay.x * 1.5 + wob) - 0.58 + (bits.r - 0.5) * 0.12;
  float worn = smoothstep(0.3, 0.45, rough.g), rut = smoothstep(0.2, 0.04, abs(x)) * worn, lip = smoothstep(0.1, 0.0, abs(abs(x) - 0.24)) * worn * smoothstep(0.5, 0.62, bits.g), hoof = smoothstep(0.32, 0.1, abs(vLay.x * 1.5 + wob)) * smoothstep(0.52, 0.62, bits.b);
  color = vec3(0.13, 0.09, 0.11) * rut * 0.85 + vec3(0.5, 0.44, 0.47) * lip * 0.45 + vec3(0.13, 0.09, 0.11) * hoof * 0.35; cover = clamp(rut * 0.85 + lip * 0.45 + hoof * 0.35, 0.0, 0.8);`;

const GROUND = (d) => /* glsl */`
  float far = texture2D(uShore, ${SHORE_UV(d)}).r, shade = texture2D(uMask, p / uSpan).r;
  vec4 broad = texture2D(uNoise, p * 0.023), fine = texture2D(uNoise, p * 0.17);
  // Bóng dài tím; nắng xiên hồng trên khoảng trống.
  color = vec3(0.075, 0.05, 0.12) * shade + vec3(0.05, 0.018, 0.008) * (1.0 - shade) * smoothstep(0.4, 0.7, broad.r); cover = shade * 0.5;
  float glint = step(0.997, fract(sin(dot(floor(p * 20.0), vec2(12.9898, 78.233))) * 43758.5)) * pow(0.5 + 0.5 * sin(uTime * 1.5 + p.x * 9.0 + p.y * 7.0), 8.0);
  color += vec3(0.85, 0.6, 0.5) * glint * (1.0 - shade);
  // Hải đăng quét: vệt sáng trên đất chạy đúng hướng nón sáng.
  if (uLit > 0.0) {
    vec2 rel = p - uLamp; float r = length(rel), a = uTime * 0.5, on = dot(rel / max(r, 0.01), vec2(cos(a), sin(a)));
    color += vec3(0.44, 0.31, 0.16) * uLit * smoothstep(0.984, 0.998, on) * smoothstep(2.0, 9.0, r) * exp(-r * 0.014) * (0.7 + 0.5 * fine.g);
  }
  // Thủy triều trở lại ở rìa sau khi đò sang sông.
  if (uFate > 0.0) {
    float reach = far + 3.4 * uFate + (broad.g - 0.5) * 3.0 + 0.4 * sin(uTime * 0.6 + broad.r * 12.0) - 0.4, film = smoothstep(0.0, 0.5, reach) * uFate;
    vec2 wave = (texture2D(uNoise, p * 0.09 + uTime * 0.012).rg - 0.5) * 0.4; float cloud = texture2D(uNoise, p * 0.015 + wave * 0.3).r;
    vec3 water = mix(vec3(0.07, 0.19, 0.25), vec3(0.42, 0.34, 0.42), smoothstep(0.45, 0.85, cloud)) + vec3(0.6, 0.5, 0.48) * smoothstep(0.45, 0.0, abs(reach - 0.25)) * (0.4 + fine.r);
    color = mix(color, water, film * 0.8); cover = mix(cover, 0.8, film);
  }`;

const SAMPHIRE = [0.42, 0.22, 0.27], STRAW = [0.62, 0.5, 0.42], SAGE = [0.42, 0.42, 0.4];
const calm = { rimChance: 0, rim: () => {} }; // bốn bề là nước, không có vách cho cây mọc

export default {
  ground: 'stone', // vân lục giác phải liền mạch, không xoay từng mảng
  shelf: true,
  path: [1.55, 1.54, 1.64],
  mist: [0.5, 0.33, 0.31, 0.32],
  sea: [[0.3, 0.2, 0.22], [0.5, 0.34, 0.33]],
  shaft: [0.62, 0.36, 0.24],
  mood: { fog: 0x9a6a68, density: 0.0065, sky: 0xe6bcc0, ground: 0x6a5f7c, ambient: 1.0, moon: 0xffd4b8, moonPower: 2.15, lamp: 26 },
  props: {
    hulk: { w: 2, h: 2, top: 2.45 }, boat: { w: 2, top: 1.3 }, ribs: { w: 2, top: 2.45 }, whale: { w: 2, h: 2, top: 2.45 },
    gem: { top: 1.7 }, pillar: { top: 2.4 }, heap: { top: 1.9 }, cart: { w: 2, top: 1.4 }, anchor: { top: 2.6, slim: true }, waymark: { top: 1.9 },
    firepot: { top: 1.2, lights: [[0, 1.0, 0, 0.36]] },
  },
  gate: { post: ribGate, ring: jawRing, light: { color: 0xffc48c } },
  landmark: { r: 3.1, high: 9, draw: tower, lights: [] }, // không khai đèn: chưa ai thắp thì hải đăng tối om
  make: {
    hulk: baked(hulk, ['salt_hulk0'], { spin: 0.1, k: [1, 1] }), boat: baked(boat, ['salt_boat0', 'salt_boat1'], { spin: 0.1 }), ribs: baked(ribs, ['salt_ribs0'], { spin: 0.08 }),
    whale: baked(whale, ['salt_whale0'], { spin: 0.1, k: [1, 1] }), gem: baked(gem, ['salt_gem0', 'salt_gem1'], { spin: 3.14 }), pillar: baked(pillar, ['salt_pillar0', 'salt_pillar1'], { spin: 3.14 }),
    heap: baked(heap, ['salt_heap0'], { spin: 0.7 }), waymark: baked(heap, ['salt_heap0', 'salt_gem1', 'salt_anchor0'], { spin: 0.7 }), cart: baked(cart, ['salt_cart0'], { spin: 0.1 }), anchor: baked(anchor, ['salt_anchor0'], { spin: 0.5 }),
    firepot: baked(brazier, ['salt_fire0'], { k: [1, 1] }),
  },
  pebble: 'salt_pebble',
  scatter,
  finish,
  dress(scene, d, uniforms, extra) {
    const shore = coast(d), map = fieldMap(shore.F, shore.S), site = landmarkSite(d), rng = makeRng(d.start.cx * 31 + d.start.cz);
    const lamp = { value: new THREE.Vector2(site?.x ?? -99, site?.z ?? -99) }, own = { uShore: { value: map }, uMask: { value: longShade(d) }, uLamp: lamp, uLit: omens.lit, uFate: omens.fate, uCalm: omens.calm };
    scene.add(
      veil(d, uniforms, own, GROUND(d)), veil(d, uniforms, own, RUTS, ribbon(d.route, 1.5, 0.014)),
      sea(d, uniforms, map, { y: -0.75, shallow: [0.27, 0.19, 0.2], deep: [0.2, 0.15, 0.2], low: [1.05, 0.52, 0.32], high: [0.42, 0.33, 0.56], foam: [0.6, 0.5, 0.52], haze: [0.62, 0.36, 0.34], swell: 0.22, mirror: 0.95, crust: 1, tide: omens.fate }),
    );
    if (site) scene.add(...beam(site, uniforms));
    // Xác thuyền rải ngoài đồng muối, xa dần trong sương hồng.
    const kinds = [['salt_hulk0', 1.5], ['salt_ribs0', 1.5], ['salt_boat0', 1.1], ['salt_whale0', 1.6], ['salt_pillar0', 1.4], ['salt_gem0', 1.5], ['salt_anchor0', 1.2]];
    instanceProps(scene, offshore(d, shore, rng, 34, 3.6, 18, 6).filter((o) => !site || Math.hypot(o.x - site.x, o.z - site.z) > 7).map((o) => { const [name, k] = rng.pick(kinds); return item(name, o.x, -0.85, o.z, rng.range(-0.8, 0.8), k * rng.range(0.85, 1.15)); }), uniforms);
    meadow(scene, d, uniforms);
  },
  biomes: {
    pans: {
      names: ['Ruộng Không Người Cào', 'Bãi Muối Hồng', 'Vạt Muối Vỡ', 'Mắt Trời Cạn'], label: '#f0cdbf',
      big: ['whale'], fire: 'firepot', edge: ['heap', 'heap', 'cart', 'gem', 'heap'], stray: ['heap', 'heap', 'cart', 'gem', 'pillar', 'boat'], density: 0.05,
      soil: [1.5, 1.5, 1.66], cliff: [1.6, 1.45, 1.55], straw: STRAW,
      lush: 0.12, plants: [['mat', SAMPHIRE], ['tuft', STRAW], ['mat', SAGE]],
      litter: 0.2, small: ['crumbs', 'crumbs', 'shells', 'plank'], ...calm,
    },
    hulls: {
      names: ['Xóm Thuyền Khô', 'Hàng Sườn Gãy', 'Chỗ Neo Cũ', 'Bến Nằm Nghiêng'], label: '#d9c1ac',
      big: ['hulk'], fire: 'firepot', edge: ['boat', 'ribs', 'anchor', 'boat'], stray: ['boat', 'boat', 'ribs', 'ribs', 'anchor', 'hulk', 'gem'], density: 0.075,
      soil: [1.32, 1.33, 1.5], cliff: [1.45, 1.32, 1.42], straw: STRAW,
      lush: 0.2, plants: [['tuft', STRAW], ['mat', SAMPHIRE], ['thorn', SAGE]],
      litter: 0.26, small: ['plank', 'plank', 'shells', 'fish', 'crumbs'], ...calm,
    },
    bones: {
      names: ['Bụng Cá Ông', 'Rừng Cột Muối', 'Cồn Tinh Thể', 'Đáy Biển Cũ'], label: '#e9d4e2',
      big: ['whale'], fire: 'firepot', edge: ['pillar', 'gem', 'pillar', 'gem'], stray: ['pillar', 'pillar', 'gem', 'gem', 'whale', 'anchor'], density: 0.09,
      soil: [1.34, 1.34, 1.62], cliff: [1.5, 1.32, 1.5], straw: SAGE,
      lush: 0.12, plants: [['mat', SAMPHIRE], ['thorn', SAMPHIRE], ['mat', SAGE]],
      litter: 0.24, small: ['crumbs', 'crumbs', 'fish', 'fish', 'shells'], ...calm,
    },
  },
};
