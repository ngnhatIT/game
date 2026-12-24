import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const LEVELS = 5;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
vec3 tap(vec2 o) { return min(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(24.0)); }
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

const GRADE = /* glsl */`
uniform sampler2D tScene, tBloom; uniform float uTime, uHurt, uPulse, uAspect; varying vec2 vUv;
vec3 aces(vec3 x) { return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 d = vUv - 0.5;
  float r2 = dot(d * vec2(mix(1.0, uAspect, 0.35), 1.0), d * vec2(mix(1.0, uAspect, 0.35), 1.0));
  vec2 ab = d * r2 * (0.002 + uPulse * 0.05);
  vec3 c = vec3(texture2D(tScene, vUv - ab).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv + ab).b);
  c += texture2D(tBloom, vUv).rgb * 0.55;
  c = aces(c * (1.15 + uPulse * 0.25));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Bóng ngả lam, vùng sáng ngả hổ phách.
  c *= mix(vec3(0.96, 0.99, 1.07), vec3(1.05, 1.0, 0.93), smoothstep(0.0, 0.5, l));
  c = mix(vec3(l), c, 1.1);
  float vig = smoothstep(0.12, 0.62, r2);
  c *= 1.0 - vig * 0.72;
  float beat = 0.75 + 0.25 * sin(uTime * 6.0);
  c = mix(c, vec3(0.30, 0.0, 0.0) * (0.3 + l), smoothstep(0.05, 0.42, r2) * uHurt * beat * 0.85);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 971.0) - 0.5) * 0.028;
  gl_FragColor = vec4(c, 1.0);
}`;

const pass = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra,
});

const MIN_RATIO = 0.7;

export class PostFX {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera });
    renderer.shadowMap.enabled = true;
    const rt = (samples) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: samples > 0, samples });
    this.sceneRT = rt(4);
    this.mips = Array.from({ length: LEVELS }, () => rt(0));
    this.down = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });
    this.up = pass(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.grade = pass(GRADE, {
      tScene: { value: this.sceneRT.texture }, tBloom: { value: this.mips[0].texture },
      uTime: { value: 0 }, uHurt: { value: 0 }, uPulse: { value: 0 }, uAspect: { value: 1 },
    });
    this.quad = new FullScreenQuad(this.down);
    this.hurt = 0;
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.ratio = this.maxRatio;
    this.last = 0;
    this.skip = 60;
    this.sum = this.frames = this.calm = 0;
    this.raiseAfter = 8;
    this.before = 0; // thời gian khung trước khi bắt đầu hạ
    this.holdUntil = 0;
    this.sinceRaise = Infinity;
    const size = renderer.getSize(new THREE.Vector2());
    this.setSize(size.x, size.y);
  }

  /** w, h theo CSS pixel; tự đặt luôn kích thước và pixelRatio của renderer. */
  setSize(w, h) {
    this.width = w; this.height = h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h);
    let x = Math.max(1, Math.floor(w * this.ratio)), y = Math.max(1, Math.floor(h * this.ratio));
    this.sceneRT.setSize(x, y);
    for (const m of this.mips) m.setSize(x = Math.max(1, x >> 1), y = Math.max(1, y >> 1));
    this.grade.uniforms.uAspect.value = w / Math.max(1, h);
  }

  setHealth(ratio) { this.hurt = Math.min(1, Math.max(0, 1 - ratio / 0.35)); }

  pulse(amount) { this.grade.uniforms.uPulse.value = Math.max(this.grade.uniforms.uPulse.value, amount); }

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

  render(dt) {
    this.#adapt();
    const { renderer, mips, grade } = this, u = grade.uniforms;
    u.uTime.value = (u.uTime.value + dt) % 1000;
    u.uHurt.value += (this.hurt - u.uHurt.value) * Math.min(1, dt * 5);
    u.uPulse.value *= Math.exp(-dt * 7);

    renderer.setRenderTarget(this.sceneRT);
    renderer.render(this.scene, this.camera);

    const auto = renderer.autoClear;
    renderer.autoClear = false;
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
