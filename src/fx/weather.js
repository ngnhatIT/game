import * as THREE from 'three';
import { lookOf } from './looks.js';

// Mỗi lớp là một InstancedBufferGeometry vẽ một lần. Hạt nằm trong hộp lặp quanh người chơi, vị trí tính trọn trong vertex shader.
// shape: 0 đốm mềm, 1 vệt kéo theo hướng rơi, 2 vòng nước nằm trên đất. cover 0 là cộng sáng, 1 là che nền.
export const LAYERS = {
  rain: { count: 900, box: [30, 15, 30], vel: [-2.6, -21, 1.2], size: [0.011, 0.42], shape: 1, color: [0.5, 0.62, 0.62], alpha: 0.3 },
  splash: { count: 260, box: [26, 1, 26], vel: [0, 0, 0], size: [0.17, 0.17], shape: 2, color: [0.5, 0.62, 0.58], alpha: 0.34 },
  firefly: { count: 46, box: [28, 2.4, 28], vel: [0.1, 0, 0.05], size: [0.075, 0.075], sway: 1.3, blink: 1, color: [1.5, 2.6, 0.55], alpha: 1, base: 0.35 },
  ash: { count: 620, box: [30, 13, 30], vel: [-0.9, -0.85, 0.5], size: [0.062, 0.044], sway: 0.55, color: [0.34, 0.32, 0.32], alpha: 0.75, cover: 1 },
  ember: { count: 110, box: [30, 8, 30], vel: [-0.7, 0.8, 0.3], size: [0.045, 0.045], sway: 0.8, blink: 0.6, color: [3.4, 1.15, 0.2], alpha: 1 },
  snow: { count: 640, box: [30, 14, 30], vel: [-0.7, -1.5, 0.35], size: [0.042, 0.042], sway: 0.5, color: [0.72, 0.84, 1.05], alpha: 0.7, cover: 0.4 },
  // Gió đèo: tuyết bay ngang thành vệt và khói tuyết là đà. `gust` là phần còn lại lúc lặng gió, xem `gale`.
  blizzard: { count: 520, box: [32, 11, 32], vel: [-9.5, -2.4, 4.2], size: [0.021, 0.34], sway: 0.35, shape: 1, color: [0.72, 0.86, 1.05], alpha: 0.72, cover: 0.4, gust: 0.3 },
  spindrift: { count: 90, box: [32, 0.9, 32], vel: [-6.5, 0, 2.9], size: [1.1, 0.28], sway: 0.5, color: [0.5, 0.62, 0.8], alpha: 0.26, cover: 0.5, gust: 0.15 },
  // Đồng muối: bụi muối là đà theo gió, thỉnh thoảng lóe một hạt.
  saltdust: { count: 90, box: [32, 1.1, 32], vel: [-3.4, 0, 1.7], size: [1.2, 0.3], sway: 0.6, color: [0.74, 0.55, 0.54], alpha: 0.15, cover: 0.5, gust: 0.3 },
  glint: { count: 170, box: [28, 5, 28], vel: [-0.9, -0.12, 0.45], size: [0.024, 0.024], sway: 0.6, blink: 0.9, color: [1.5, 1.05, 0.85], alpha: 0.75 },
  // Đồi cối: trấu và rơm vụn bay ngang theo gió.
  chaff: { count: 150, box: [30, 4.5, 30], vel: [-2.6, -0.15, 1.2], size: [0.05, 0.022], sway: 0.9, color: [1.25, 0.82, 0.32], alpha: 0.8, gust: 0.25 },
  // Cảng: gió tạt mưa gần nằm ngang theo đợt, bụi sóng bay thấp.
  squall: { count: 520, box: [32, 11, 32], vel: [-15, -15, 6.5], size: [0.013, 0.6], shape: 1, color: [0.55, 0.68, 0.7], alpha: 0.42, gust: 0.1 },
  spray: { count: 70, box: [32, 1.2, 32], vel: [-5.2, 0, 2.3], size: [1.2, 0.34], sway: 0.6, color: [0.4, 0.52, 0.55], alpha: 0.16, cover: 0.4, gust: 0.2 },
  // Rừng san hô: bào tử to thở sáng trôi lên, lẫn hạt li ti màu tím.
  spores: { count: 95, box: [28, 5.5, 28], vel: [0.16, 0.24, -0.1], size: [0.07, 0.07], sway: 1.1, blink: 0.7, color: [0.35, 2.1, 1.75], alpha: 0.85 },
  motelets: { count: 190, box: [26, 7, 26], vel: [-0.1, 0.14, 0.12], size: [0.03, 0.03], sway: 0.9, blink: 0.5, color: [1.3, 0.75, 2.4], alpha: 0.7 },
  cinder: { count: 130, box: [30, 13, 30], vel: [-0.5, -0.6, 0.3], size: [0.055, 0.04], sway: 0.6, color: [0.36, 0.34, 0.33], alpha: 0.55, cover: 1 },
  dust: { count: 120, box: [18, 5, 18], vel: [0.07, 0.05, 0.04], size: [0.022, 0.022], sway: 0.7, blink: 0.4, color: [0.95, 0.85, 0.7], alpha: 0.55 },
  motes: { count: 110, box: [26, 6, 26], vel: [0.1, 0.09, 0.05], size: [0.026, 0.026], sway: 0.8, blink: 0.5, color: [1.4, 0.95, 0.5], alpha: 0.6 },
};
/** Sức gió 0..1: phần lớn thời gian hiu hiu, chừng 20 giây có một đợt mạnh kéo dài vài giây. */
export const gale = (t) => { const k = Math.max(0, Math.sin(t * 0.31) + 0.35 * Math.sin(t * 0.83 + 1)); return Math.min(1, k * k); };
const SHARE = { low: 0.4, medium: 0.7, high: 1 };

const VERT = /* glsl */`
attribute vec4 aSeed; uniform float uTime, uShape, uSway, uBase, uBlink; uniform vec3 uBox, uVel, uFocus; uniform vec2 uSize;
varying vec2 vUv; varying float vA, vAge;
void main() {
  vUv = position.xy; vA = 1.0; vAge = 0.0;
  float s = aSeed.w * 6.283, k = 0.75 + 0.5 * aSeed.w;
  vec3 p = aSeed.xyz * uBox + uVel * k * uTime;
  if (uShape > 1.5) {
    float cycle = uTime * 1.9 + aSeed.w, n = floor(cycle);
    vAge = fract(cycle);
    p = fract(aSeed.xyz + n * vec3(0.618, 0.0, 0.7549)) * uBox * vec3(1.0, 0.0, 1.0); // vòng nước nằm sát đất
  }
  p.xz = mod(p.xz - uFocus.xz + uBox.xz * 0.5, uBox.xz) - uBox.xz * 0.5;
  vec2 q = abs(p.xz) / (uBox.xz * 0.5);
  vA *= 1.0 - smoothstep(0.75, 1.0, max(q.x, q.y));
  p.y = mod(p.y, uBox.y);
  // Tan dần ở trần và sát đất để hạt không hiện ra đột ngột.
  if (uShape < 0.5) vA *= smoothstep(0.0, 0.12, p.y / uBox.y) * smoothstep(1.0, 0.85, p.y / uBox.y);
  p.xz += uFocus.xz;
  p += uSway * vec3(sin(uTime * 0.9 * k + s), 0.4 * sin(uTime * 1.3 + s * 2.0), cos(uTime * 0.7 * k + s * 1.7));
  p.y = max(p.y + uBase, 0.05);
  vA *= mix(1.0, pow(0.5 + 0.5 * sin(uTime * (0.8 + aSeed.w) + s * 3.0), 2.0), uBlink);
  vec2 size = uSize * (0.7 + 0.6 * fract(aSeed.w * 7.13));
  vec4 mv;
  if (uShape > 1.5) mv = viewMatrix * vec4(p + vec3(position.x, 0.0, position.y) * size.x * (0.2 + vAge), 1.0);
  else {
    mv = viewMatrix * vec4(p, 1.0);
    vec2 up = uShape > 0.5 ? normalize((viewMatrix * vec4(uVel, 0.0)).xy) : vec2(0.0, 1.0);
    mv.xy += vec2(up.y, -up.x) * position.x * size.x + up * position.y * size.y;
  }
  vA *= smoothstep(5.0, 13.0, -mv.z); // hạt sát ống kính thành thanh trắng to
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform vec3 uColor; uniform float uAlpha, uCover, uShape; varying vec2 vUv; varying float vA, vAge;
void main() {
  float r = length(vUv), a;
  if (uShape > 1.5) a = smoothstep(0.35, 0.0, abs(r - 0.62)) * (1.0 - vAge) * (1.0 - vAge);
  else if (uShape > 0.5) a = (1.0 - vUv.x * vUv.x) * smoothstep(-1.0, 0.2, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
  else { a = max(1.0 - r * r, 0.0); a *= a; }
  a *= vA * uAlpha;
  gl_FragColor = vec4(uColor * a, a * uCover);
}`;

export class Weather {
  constructor(scene, postfx) {
    this.postfx = postfx;
    this.time = { value: 0 };
    this.focus = { value: new THREE.Vector3() };
    const quad = new THREE.PlaneGeometry(2, 2), most = Math.max(...Object.values(LAYERS).map((l) => l.count));
    const seeds = new THREE.InstancedBufferAttribute(Float32Array.from({ length: most * 4 }, Math.random), 4);
    this.layers = Object.entries(LAYERS).map(([name, l]) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position', quad.attributes.position);
      g.setAttribute('aSeed', seeds);
      const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: {
          uTime: this.time, uFocus: this.focus, uShape: { value: l.shape ?? 0 }, uSway: { value: l.sway ?? 0 }, uBase: { value: l.base ?? 0 },
          uBlink: { value: l.blink ?? 0 }, uCover: { value: l.cover ?? 0 }, uAlpha: { value: 0 },
          uBox: { value: new THREE.Vector3(...l.box) }, uVel: { value: new THREE.Vector3(...l.vel) }, uSize: { value: new THREE.Vector2(...l.size) }, uColor: { value: new THREE.Vector3(...l.color) },
        },
      }));
      mesh.frustumCulled = false;
      mesh.renderOrder = 17;
      mesh.visible = false;
      scene.add(mesh);
      return { name, mesh, count: l.count, alpha: l.alpha, gust: l.gust ?? 1, level: 0, on: false };
    });
    this.ash = this.layers.find((l) => l.name === 'ash');
  }

  set(regionId) {
    const { weather } = lookOf(regionId);
    // Đổi vùng là dịch chuyển: mưa vùng cũ không được rơi tiếp trong hầm; lớp mới hiện dần.
    for (const l of this.layers) { l.on = weather.includes(l.name); if (!l.on) l.level = 0; }
  }

  /** Đêm Huyết Nguyệt, 0 tới 1: mượn lớp tro cho vùng không có sẵn tro. Không dùng hạt đỏ, đỏ là màu cảnh báo. */
  stain(k) {
    if (!this.ash.on) this.ash.level = k;
  }

  update(dt, focus) {
    this.time.value += dt;
    this.focus.value.copy(focus);
    const wind = gale(this.time.value), share = SHARE[this.postfx.quality];
    for (const l of this.layers) {
      l.level = Math.min(1, l.level + (l.on ? dt * 0.8 : 0));
      l.mesh.visible = l.level > 0;
      l.mesh.geometry.instanceCount = Math.round(l.count * share);
      l.mesh.material.uniforms.uAlpha.value = l.alpha * l.level * (l.gust + (1 - l.gust) * wind);
    }
  }
}
