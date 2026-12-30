import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CHIEF, CROWD, HUSH, MARK, PACK, fadeHush, hush } from './calm.js';
import { calm } from '../ui/settings.js';
import { lookOf } from './looks.js';
import { MOON_DIR } from '../world/lighting.js';
import { GROUND } from '../world/textures.js';

const LEVELS = 5;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
// Điểm hỏng (NaN) từ một shader chiêu mà lọt vào đây thì loang thành mảng trắng: bỏ nó đi.
vec3 tap(vec2 o) { vec3 c = texture2D(tSrc, vUv + o * uTexel).rgb; return c.r + c.g + c.b >= 0.0 ? min(c, vec3(24.0)) : vec3(0.0); }
void main() {
  vec3 c = tap(vec2(0.0)) * 0.5 + (tap(vec2(-1.0)) + tap(vec2(1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0))) * 0.125;
  if (uThreshold > 0.0) {
    float l = max(c.r, max(c.g, c.b));
    float k = clamp(l - uThreshold * 0.5, 0.0, uThreshold);
    c *= max(k * k / (2.0 * uThreshold), l - uThreshold) / max(l, 1e-4);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const UP = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
vec3 tap(float x, float y) { return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
  vec3 c = tap(0.0, 0.0) * 4.0 + (tap(1.0, 0.0) + tap(-1.0, 0.0) + tap(0.0, 1.0) + tap(0.0, -1.0)) * 2.0
    + tap(1.0, 1.0) + tap(-1.0, 1.0) + tap(1.0, -1.0) + tap(-1.0, -1.0);
  gl_FragColor = vec4(c * 0.058, 1.0);
}`;

const LINEAR = 'float eye(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }';

// Che khuất môi trường ở nửa độ phân giải: r = độ hở, g = khoảng cách tới mắt để lượt lọc giữ cạnh.
const AO = /* glsl */`
#define TAPS 11
uniform sampler2D tDepth; uniform vec2 uTexel, uTan; uniform float uNear, uFar; varying vec2 vUv;
${LINEAR}
// Tâm điểm ảnh nửa cỡ rơi đúng ranh giữa hai điểm của ảnh độ sâu: phải bắt về tâm, nếu không mặt phẳng hiện sọc.
vec3 at(vec2 uv) { uv = (floor(uv / uTexel) + 0.5) * uTexel; float z = eye(texture2D(tDepth, uv).r); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
void main() {
  vec2 o = vUv + uTexel * 0.25;
  vec3 p = at(o), l = p - at(o - vec2(uTexel.x, 0.0)), r = at(o + vec2(uTexel.x, 0.0)) - p;
  vec3 b = p - at(o - vec2(0.0, uTexel.y)), t = at(o + vec2(0.0, uTexel.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  const float R = 1.15;
  vec2 reach = R * 0.5 / (uTan * -p.z);
  float spin = 6.2832 * fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711, 0.00584)))), sum = 0.0;
  for (int i = 0; i < TAPS; i++) {
    float k = (float(i) + 0.5) / float(TAPS), a = spin + float(i) * 2.4;
    vec3 v = at(o + vec2(cos(a), sin(a)) * k * reach) - p;
    float d2 = dot(v, v), f = max(1.0 - d2 / (R * R), 0.0);
    sum += f * max(dot(v, n) / sqrt(d2 + 1e-4) - 0.12, 0.0);
  }
  gl_FragColor = vec4(max(1.0 - sum * 3.7 / float(TAPS), 0.0), -p.z, 0.0, 1.0);
}`;

const BLUR = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel, uAxis; varying vec2 vUv;
void main() {
  vec2 c = texture2D(tSrc, vUv).rg; float sum = c.r, w = 1.0;
  for (int i = -2; i <= 2; i++) {
    if (i == 0) continue;
    vec2 s = texture2D(tSrc, vUv + uAxis * uTexel * float(i)).rg;
    float k = max(1.0 - abs(s.g - c.g) * 2.5, 0.0);
    sum += s.r * k; w += k;
  }
  gl_FragColor = vec4(sum / w, c.g, 0.0, 1.0);
}`;

const GRADE = /* glsl */`
uniform sampler2D tScene, tBloom, tAo, tGlare; uniform float uTime, uHurt, uPulse, uAspect, uAo, uBloom, uSharp, uCrowd, uHush, uPack; uniform vec2 uTexel; uniform vec3 uShadow, uLight; uniform vec4 uTone; varying vec2 vUv;
vec3 aces(vec3 x) { return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
// Phần thân quái còn lộ qua các lớp chiêu: quái ghi alpha rất lớn, nền là 1, chiêu phủ dày thì nhỏ dần.
float seen(vec2 o) { return (texture2D(tScene, vUv + o).a - 1.0) / ${(MARK - 1).toFixed(1)}; }
float hero(vec2 o) { return max(-texture2D(tScene, vUv + o).a, 0.0) / ${MARK.toFixed(1)}; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 d = vUv - 0.5;
  float r2 = dot(d * vec2(mix(1.0, uAspect, 0.35), 1.0), d * vec2(mix(1.0, uAspect, 0.35), 1.0));
  vec2 ab = d * r2 * (0.0009 + uPulse * 0.05);
  vec3 c = vec3(texture2D(tScene, vUv - ab).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv + ab).b);
  if (uSharp > 0.0) {
    vec3 near = (texture2D(tScene, vUv + vec2(uTexel.x, 0.0)).rgb + texture2D(tScene, vUv - vec2(uTexel.x, 0.0)).rgb + texture2D(tScene, vUv + vec2(0.0, uTexel.y)).rgb + texture2D(tScene, vUv - vec2(0.0, uTexel.y)).rgb) * 0.25;
    // Chênh nhiều là viền hình, chênh ít là vân: chỉ gọt vân, viền gọt thêm sẽ có quầng.
    vec3 fine = (c - near) / (c + near + 0.02);
    c = max(c * (1.0 + fine * uSharp / (1.0 + 14.0 * dot(fine, fine))), 0.0);
  }
  if (uAo > 0.0) {
    // Chỗ tự sáng (lửa, phép, vùng cảnh báo) không bị bẩn vì vật bên dưới.
    float open = texture2D(tAo, vUv).r;
    c *= mix(1.0, open, uAo * (1.0 - smoothstep(0.35, 1.3, max(c.r, max(c.g, c.b)))));
  }
  c *= 1.0 - uHush * (1.0 - smoothstep(0.6, 1.4, max(c.r, max(c.g, c.b)))); // đòn vừa trúng: nền dịu xuống, chỗ tự sáng giữ nguyên
  // Nhiều chiêu chồng một chỗ thì hạ phơi sáng riêng chỗ đó, quầng cũng bớt: vẫn thấy ai đang đứng trong lửa.
  vec3 glare = texture2D(tGlare, vUv).rgb;
  float heat = 1.0 / (1.0 + 1.1 * max(max(glare.r, max(glare.g, glare.b)) - 0.12, 0.0));
  c = c * heat + texture2D(tBloom, vUv).rgb * uBloom * heat;
  c *= uTone.x * (1.0 + uPulse * 0.22);
  // Nén theo kênh sáng nhất cho phần cháy: lửa giữ màu cam và đá giữ vân thay vì ngả vàng trắng.
  float peak = max(c.r, max(c.g, c.b));
  c = mix(aces(c), c / max(peak, 1e-4) * aces(vec3(peak)).r, 0.62 * smoothstep(0.35, 1.6, peak) * (1.0 - 0.45 * smoothstep(2.0, 6.0, peak)));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(uShadow, uLight, smoothstep(0.0, 0.45, l));
  c = 0.2 * pow(max(c, vec3(0.0)) * 5.0, vec3(uTone.y));
  c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uTone.z), 0.0);
  c *= 1.0 - smoothstep(0.1, 0.62, r2) * uTone.w;
  float beat = 0.75 + 0.25 * sin(uTime * 6.0);
  c = mix(c, vec3(0.30, 0.0, 0.0) * (0.3 + l), smoothstep(0.05, 0.42, r2) * uHurt * beat * 0.85);
  if (uCrowd > 0.01) {
    // Bóng dáng quái lúc đông: ngoài mép là nét tối, trong mép là nét sáng, thân bị chiêu phủ thì trầm xuống cho tách khỏi lửa.
    vec2 w = uTexel * max(0.8, 0.0011 / uTexel.y);
    vec4 far = max(vec4(seen(w), seen(-w), seen(vec2(-w.x, w.y)), seen(vec2(w.x, -w.y))), 0.0);
    float raw = max(seen(vec2(0.0)), 0.0), most = max(raw, max(max(far.x, far.y), max(far.z, far.w))), least = min(min(far.x, far.y), min(far.z, far.w));
    // Chia cho chỗ lộ rõ nhất quanh đó: chiêu phủ dày hay mỏng thì mép vẫn mịn như nhau.
    float near = smoothstep(0.02, 0.06, most), here = raw / max(most, 0.02), rim = here * smoothstep(0.7, 0.0, least / max(most, 0.02));
    float chief = step(1.5, most), veil = 1.0 - smoothstep(0.35, 0.95, most / mix(1.0, ${CHIEF.toFixed(1)}, chief));
    c *= 1.0 - uCrowd * near * ((0.45 + 0.35 * veil) * (1.0 - here) + 0.35 * veil * here * (1.0 - rim));
    c += uCrowd * near * rim * (0.05 + 0.25 * veil) * mix(1.0, chief, uPack) * // quá đông thì chỉ tinh anh còn viền sáng
      vec3(0.95, 0.97, 1.0);
    // Người chơi ghi alpha âm: một đường viền ngà quanh thân, liền cả qua phần bị quái che.
    vec2 k = w * 1.5;
    float self = hero(vec2(0.0)), edge = max(max(hero(vec2(k.x, 0.0)), hero(vec2(-k.x, 0.0))), max(hero(vec2(0.0, k.y)), hero(vec2(0.0, -k.y))));
    c = mix(c, vec3(1.0, 0.88, 0.62), uCrowd * 0.85 * smoothstep(0.02, 0.2, edge) * (1.0 - smoothstep(0.02, 0.3, self)));
  }
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 971.0) - 0.5) * 0.022;
  gl_FragColor = vec4(c, 1.0);
}`;

const pass = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra,
});

const BLOOD = { shadow: new THREE.Vector3(1.24, 0.8, 0.9), light: new THREE.Vector3(1.05, 0.97, 0.95) }; // màu của Đêm Huyết Nguyệt
const MIN_RATIO = 0.7, ENV_W = 128;
/** Mức chất lượng: `ratio` trần độ phân giải, `samples` khử răng cưa, `ao` độ đậm bóng khuất, `sharp` độ làm nét, `shadow` cỡ bản đồ bóng trăng. */
export const QUALITY = {
  low: { ratio: 0.72, samples: 0, ao: 0, sharp: 0, shadow: 1024 },
  medium: { ratio: 1.5, samples: 2, ao: 0, sharp: 0.5, shadow: 2048 },
  high: { ratio: 1.5, samples: 4, ao: 1, sharp: 0.7, shadow: 2048 },
};

export class PostFX {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera });
    renderer.shadowMap.enabled = true;
    const rt = (samples) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: samples > 0, samples });
    this.sceneRT = rt(4);
    this.sceneRT.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.aoRT = [rt(0), rt(0)];
    this.mips = Array.from({ length: LEVELS }, () => rt(0));
    this.down = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });
    this.up = pass(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.ao = pass(AO, {
      tDepth: { value: this.sceneRT.depthTexture }, uTexel: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() },
      uNear: { value: camera.near }, uFar: { value: camera.far },
    });
    this.blur = pass(BLUR, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uAxis: { value: new THREE.Vector2() } });
    this.grade = pass(GRADE, {
      tAo: { value: this.aoRT[0].texture }, uAo: { value: 0 }, uBloom: { value: 0 },
      uShadow: { value: new THREE.Vector3() }, uLight: { value: new THREE.Vector3() }, uTone: { value: new THREE.Vector4() },
      tGlare: { value: this.mips[LEVELS - 1].texture }, uSharp: { value: 0 }, uTexel: { value: new THREE.Vector2() },
      tScene: { value: this.sceneRT.texture }, tBloom: { value: this.mips[0].texture },
      uTime: { value: 0 }, uHurt: { value: 0 }, uPulse: { value: 0 }, uAspect: { value: 1 }, uCrowd: CROWD, uHush: HUSH, uPack: PACK,
    });
    this.quad = new FullScreenQuad(this.down);
    this.hurt = 0;
    this.last = 0;
    this.skip = 60;
    this.sum = this.frames = this.calm = 0;
    this.raiseAfter = 8;
    this.before = 0; // thời gian khung trước khi bắt đầu hạ
    this.holdUntil = 0;
    this.sinceRaise = Infinity;
    const size = renderer.getSize(new THREE.Vector2());
    this.width = size.x; this.height = size.y;
    this.tint = { shadow: new THREE.Vector3(), light: new THREE.Vector3(), tone: new THREE.Vector4(), bloom: 0 };
    this.blood = 0;
    this.sky = scene.children.find((o) => o.isHemisphereLight);
    this.moon = scene.children.find((o) => o.isDirectionalLight);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.dome = new THREE.DataTexture(new Float32Array(ENV_W * ENV_W * 2), ENV_W, ENV_W / 2, THREE.RGBAFormat, THREE.FloatType);
    this.dome.mapping = THREE.EquirectangularReflectionMapping;
    scene.environmentIntensity = 0.55;
    this.setRegion('town', true);
    this.setQuality('high');
  }

  /** Đổi được lúc đang chơi: chỉ thay cỡ và số mẫu của bộ đệm, không đụng tới shader của cảnh. */
  setQuality(level) {
    if (!(level in QUALITY) || level === this.quality) return;
    const q = QUALITY[this.quality = level], { sceneRT } = this;
    if (sceneRT.samples !== q.samples) { sceneRT.samples = q.samples; sceneRT.dispose(); }
    sceneRT.resolveDepthBuffer = q.ao > 0;
    if (!q.ao) for (const t of this.aoRT) t.dispose();
    this.grade.uniforms.uAo.value = q.ao;
    this.grade.uniforms.uSharp.value = q.sharp;
    this.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) o.shadow.mapSize.set(q.shadow, q.shadow); });
    this.maxRatio = this.ratio = Math.min(window.devicePixelRatio || 1, q.ratio);
    this.skip = 60;
    this.sum = this.frames = this.calm = this.holdUntil = 0;
    this.raiseAfter = 8;
    this.setSize(this.width, this.height);
  }

  /** Trời đêm nhỏ của vùng cho kim loại soi: vòm trời, vầng trăng nhòe, ánh lửa thấp hai bên. Vẽ đè lên một texture duy nhất nên shader không đổi. */
  #reflect() {
    const { dome, sky, moon } = this, { data } = dome.image, a = sky.color, b = sky.groundColor, m = moon.color;
    for (let y = 0, k = 0; y < ENV_W / 2; y++) for (let x = 0; x < ENV_W; x++, k += 4) {
      const lat = ((y + 0.5) / (ENV_W / 2) - 0.5) * Math.PI, lon = ((x + 0.5) / ENV_W - 0.5) * 2 * Math.PI, up = Math.sin(lat), flat = Math.cos(lat);
      const dx = Math.cos(lon) * flat, dz = Math.sin(lon) * flat, near = Math.max(0, dx * MOON_DIR.x + up * MOON_DIR.y + dz * MOON_DIR.z);
      const dome01 = Math.min(1, Math.max(0, up * 4 + 0.5)), glow = 5 * near ** 24 + 0.5 * near ** 4, fire = 1.6 * Math.exp(-((up - 0.12) ** 2) * 30) * (0.5 + 0.5 * Math.sin(lon * 2 + 0.8)) ** 4;
      data[k] = b.r * 0.35 * (1 - dome01) + a.r * dome01 * (0.22 + 0.2 * up) + m.r * glow + fire;
      data[k + 1] = b.g * 0.35 * (1 - dome01) + a.g * dome01 * (0.22 + 0.2 * up) + m.g * glow + fire * 0.5;
      data[k + 2] = b.b * 0.35 * (1 - dome01) + a.b * dome01 * (0.22 + 0.2 * up) + m.b * glow + fire * 0.2;
    }
    dome.needsUpdate = true;
    this.env = this.pmrem.fromEquirectangular(dome, this.env);
    this.scene.environment = this.env.texture;
  }

  /** Màu của vùng; chuyển dần trong khoảng một giây, `now` thì đổi ngay. */
  setRegion(id, now = false) {
    const { grade: g } = lookOf(id), t = this.tint;
    if (this.region !== id) this.#reflect();
    this.region = id;
    t.shadow.set(...g.shadow).lerp(BLOOD.shadow, this.blood);
    t.light.set(...g.light).lerp(BLOOD.light, this.blood);
    t.tone.set(g.exposure, g.contrast, g.sat, g.vig);
    t.bloom = g.bloom;
    if (now) this.#tint(1);
  }

  /** Vẽ thử một lượt mọi thứ còn ẩn (hiệu ứng, quái chờ sẵn), để lần tung chiêu đầu không khựng. Chỉ dịch shader thì chưa đủ: card đồ họa còn dựng đường vẽ ở lần vẽ đầu tiên. */
  warm() {
    const { renderer: r, scene } = this;
    for (const { map, detail } of Object.values(GROUND)) { r.initTexture(map); r.initTexture(detail); } // vùng chưa tới cũng nạp sẵn lên card
    const undo = [], set = (o, key, v) => { if (o[key] !== v) { undo.push([o, key, o[key]]); o[key] = v; } };
    const show = (o, seen) => {
      seen &&= o.visible;
      if (o.isLight) return void (seen || set(o, 'visible', false)); // thêm bớt đèn là đổi shader của cả cảnh
      set(o, 'visible', true);
      set(o, 'frustumCulled', false);
      if (o.isInstancedMesh && !o.count) set(o, 'count', 1);
      for (const c of o.children) show(c, seen);
    };
    for (const o of scene.children) show(o, true);
    r.setRenderTarget(this.sceneRT);
    r.render(scene, this.camera);
    r.setRenderTarget(null);
    for (const [o, key, v] of undo) o[key] = v;
  }

  /** Trăng đỏ tới đâu, 0 tới 1. */
  stain(k) { this.blood = k; this.setRegion(this.region); }

  #tint(k) {
    const u = this.grade.uniforms, t = this.tint;
    u.uShadow.value.lerp(t.shadow, k);
    u.uLight.value.lerp(t.light, k);
    u.uTone.value.lerp(t.tone, k);
    u.uBloom.value += (t.bloom - u.uBloom.value) * k;
  }

  /** w, h theo CSS pixel; tự đặt luôn kích thước và pixelRatio của renderer. */
  setSize(w, h) {
    this.width = w; this.height = h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h);
    let x = Math.max(1, Math.floor(w * this.ratio)), y = Math.max(1, Math.floor(h * this.ratio));
    this.sceneRT.setSize(x, y);
    this.grade.uniforms.uTexel.value.set(1 / x, 1 / y);
    for (const t of this.aoRT) t.setSize(Math.max(1, x >> 1), Math.max(1, y >> 1));
    for (const m of this.mips) m.setSize(x = Math.max(1, x >> 1), y = Math.max(1, y >> 1));
    this.grade.uniforms.uAspect.value = w / Math.max(1, h);
  }

  setHealth(ratio) { this.hurt = Math.min(1, Math.max(0, 1 - ratio / 0.35)); }

  pulse(amount) { this.grade.uniforms.uPulse.value = Math.max(this.grade.uniforms.uPulse.value, amount); }

  /** Đòn của người chơi vừa trúng: nền dịu một nhịp ngắn. Máy đặt giảm chuyển động thì thôi. */
  hush() { if (!calm()) hush(); }

  #adapt() {
    // Đo đồng hồ thật: dt của game có thể bị chậm lại khi hit-stop.
    const now = performance.now(), ms = now - this.last;
    this.last = now;
    // Khung > 100ms là tab ẩn hoặc biên dịch shader, không phản ánh tải GPU.
    if (ms > 100 || document.hidden) { this.sum = this.frames = 0; this.skip = 20; return; }
    if (this.skip > 0) { this.skip--; return; }
    this.sum += ms;
    if (++this.frames < 45) return;
    const avg = this.sum / this.frames, seconds = this.sum / 1000;
    this.sum = this.frames = 0;
    this.sinceRaise += seconds;
    if (now < this.holdUntil) return;
    if (avg > 18) {
      this.calm = 0;
      if (this.ratio === this.maxRatio) this.before = avg;
      else if (this.ratio <= Math.min(MIN_RATIO, this.maxRatio) && avg > this.before * 0.93) {
        // Hạ hết cỡ mà không nhanh hơn: màn hình tần số thấp hoặc nghẽn CPU. Trả lại độ nét.
        this.holdUntil = now + 120000;
        return this.#setRatio(this.maxRatio);
      }
      // Vừa tăng đã tụt nghĩa là mức cao quá sức máy: chờ lâu gấp đôi trước khi thử lại.
      if (this.sinceRaise < 6) this.raiseAfter = Math.min(240, this.raiseAfter * 2);
      this.#setRatio(this.ratio * 0.86);
    } else if (avg < 17.2 && (this.calm += seconds) > this.raiseAfter && this.ratio < this.maxRatio) {
      this.calm = this.sinceRaise = 0;
      this.#setRatio(this.ratio * 1.12);
    }
  }

  #setRatio(r) {
    r = Math.min(this.maxRatio, Math.max(Math.min(MIN_RATIO, this.maxRatio), r));
    if (r === this.ratio) return;
    this.ratio = r;
    this.skip = 20;
    this.setSize(this.width, this.height);
  }

  #draw(material, src, dst) {
    material.uniforms.tSrc.value = src.texture;
    material.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
    this.quad.material = material;
    this.renderer.setRenderTarget(dst);
    this.quad.render(this.renderer);
  }

  #occlusion() {
    const { ao, blur, aoRT: [a, b], camera, sceneRT } = this, u = ao.uniforms, tan = 1 / camera.projectionMatrix.elements[5];
    u.uTexel.value.set(1 / sceneRT.width, 1 / sceneRT.height);
    u.uTan.value.set(1 / camera.projectionMatrix.elements[0], tan);
    this.quad.material = ao;
    this.renderer.setRenderTarget(a);
    this.quad.render(this.renderer);
    blur.uniforms.uAxis.value.set(1, 0);
    this.#draw(blur, a, b);
    blur.uniforms.uAxis.value.set(0, 1);
    this.#draw(blur, b, a);
  }

  render(dt) {
    this.#adapt();
    const { renderer, mips, grade } = this, u = grade.uniforms;
    u.uTime.value = (u.uTime.value + dt) % 1000;
    u.uHurt.value += (this.hurt - u.uHurt.value) * Math.min(1, dt * 5);
    u.uPulse.value *= Math.exp(-dt * 7);
    this.#tint(1 - Math.exp(-dt * 3));
    fadeHush(dt);

    renderer.setRenderTarget(this.sceneRT);
    renderer.render(this.scene, this.camera);

    const auto = renderer.autoClear;
    renderer.autoClear = false;
    if (u.uAo.value) this.#occlusion();
    for (let i = 0; i < LEVELS; i++) {
      this.down.uniforms.uThreshold.value = i ? 0 : 1.1;
      this.#draw(this.down, i ? mips[i - 1] : this.sceneRT, mips[i]);
    }
    for (let i = LEVELS - 1; i > 0; i--) this.#draw(this.up, mips[i], mips[i - 1]);
    this.quad.material = grade;
    renderer.setRenderTarget(null);
    this.quad.render(renderer);
    renderer.autoClear = auto;
  }
}
