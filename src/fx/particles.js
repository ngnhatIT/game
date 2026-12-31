import * as THREE from 'three';
import { CALM } from './calm.js';

// Noise 2D dùng chung cho mọi shader hiệu ứng.
export const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.3; a*=.5; } return s/.9375; }`;

// `uCalm` trong uniforms: chiêu phe mình, tự trong bớt khi nhiều chiêu chồng nhau (calm.js).
// Mọi shader xuất màu premultiplied: alpha 0 = cộng sáng, alpha > 0 = che nền, nên chỉ cần 1 kiểu blend.
export function fxMaterial(uniforms, vertexShader, fragmentShader, side = THREE.DoubleSide) {
  const calm = uniforms.uCalm && !fragmentShader.includes('uCalm');
  return new THREE.ShaderMaterial({
    uniforms, vertexShader, side,
    fragmentShader: `${calm ? 'uniform float uCalm;' : ''}${NOISE}\n${fragmentShader.replace(/}\s*$/, `\n${calm ? 'gl_FragColor *= uCalm;' : ''}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`)}`,
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

const MAX = 8192;
const STRIDE = 19;
const C1 = new THREE.Color();
const C2 = new THREE.Color();
const UP = [0, 1, 0];

export class Particles {
  constructor(scene) {
    this.time = 0;
    this.head = 0;
    this.dirty = 0;
    this.data = new Float32Array(MAX * STRIDE);
    for (let i = 0; i < MAX; i++) this.data[i * STRIDE + 12] = -1e3; // sinh từ lâu = đã chết
    const buf = (this.buffer = new THREE.InterleavedBuffer(this.data, STRIDE).setUsage(THREE.DynamicDrawUsage));
    this.ranges = [{ start: 0, count: 0 }, { start: 0, count: 0 }];
    this.pending = false;
    buf.onUpload(() => { buf.updateRanges.length = 0; this.pending = false; });

    const g = new THREE.BufferGeometry();
    const attr = (name, n, off) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, n, off));
    attr('position', 3, 0); attr('aVel', 3, 3); attr('aCol', 3, 6); attr('aCol2', 3, 9); attr('aLife', 4, 12); attr('aMisc', 3, 16);
    this.uniforms = { uTime: { value: 0 }, uScale: { value: 900 }, uCalm: CALM };
    const m = fxMaterial(this.uniforms, /* glsl */`
      attribute vec3 aVel, aCol, aCol2, aMisc; attribute vec4 aLife;
      uniform float uTime, uScale;
      varying vec3 vCol; varying vec4 vK;
      void main(){
        float t = uTime-aLife.x, k = t/aLife.y;
        vK = vec4(k, aMisc.y, aMisc.z, 1.-smoothstep(.2, .7, aLife.z));
        if (k < 0. || k >= 1.) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; }
        float d = max(aLife.w, .02), e = (1.-exp(-d*t))/d;
        vec3 p = position + aVel*e;
        p.y = max(.03, p.y - aMisc.x*(t-e)/d);
        vCol = mix(aCol, aCol2, smoothstep(.1,.9,k));
        vec4 mv = viewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*mv;
        float grow = aMisc.y > .5 ? mix(1.,.25,k*k) : mix(.6,1.7,sqrt(k));
        gl_PointSize = aLife.z*grow*uScale*projectionMatrix[1][1]*.5/-mv.z;
      }`, /* glsl */`
      varying vec3 vCol; varying vec4 vK; uniform float uCalm;
      void main(){
        vec2 q = gl_PointCoord*2.-1.; float r = length(q);
        if (r > 1.) discard;
        float fade = 1.-vK.x;
        if (vK.y > .5) {
          float core = exp(-r*r*9.), halo = (1.-r)*(1.-r)*.55;
          // Lõi trắng chỉ dành cho tia nhỏ (vK.w); quầng to giữ nguyên màu, nếu không sẽ cháy trắng.
          gl_FragColor = vec4((vCol*(core*mix(1.3,3.,vK.w)+halo)+core*core*.9*vK.w)*min(1.,fade*2.5)*mix(.5,1.,uCalm), 0.);
        } else {
          float n = fbm(q*1.8+vK.z*91.+vK.x*.7);
          float a = smoothstep(1.,.25,r+(n-.5)*.9)*smoothstep(0.,.5,fade)*.62*mix(.3,1.,uCalm);
          gl_FragColor = vec4(vCol*(.55+.8*n)*a, a);
        }
      }`);
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }

  // gravity dương = rơi xuống. up = vận tốc cộng thêm hướng lên.
  emit(o) {
    const { x, y, z, count = 1, spread = 1, dir = UP, speed = 1, up = 0, gravity = 0, drag = 1, size = 0.2, life = 1, radius = 0 } = o;
    C1.set(o.color ?? 0xffffff);
    C2.set(o.color2 ?? o.color ?? 0xffffff);
    const D = this.data, add = o.blend === 'normal' ? 0 : 1;
    for (let n = 0; n < count; n++) {
      let i = this.head * STRIDE;
      this.head = (this.head + 1) % MAX;
      const h = Math.random() * 2 - 1, a = Math.random() * 6.2832, q = Math.sqrt(1 - h * h);
      let vx = dir[0] * (1 - spread) + Math.cos(a) * q * spread;
      let vy = dir[1] * (1 - spread) + h * spread;
      let vz = dir[2] * (1 - spread) + Math.sin(a) * q * spread;
      const s = (speed * (0.35 + 0.65 * Math.random())) / (Math.hypot(vx, vy, vz) || 1);
      const ra = Math.random() * 6.2832, rr = radius * Math.sqrt(Math.random());
      D[i++] = x + Math.cos(ra) * rr; D[i++] = y; D[i++] = z + Math.sin(ra) * rr;
      D[i++] = vx * s; D[i++] = vy * s + up * (0.6 + 0.4 * Math.random()); D[i++] = vz * s;
      D[i++] = C1.r; D[i++] = C1.g; D[i++] = C1.b;
      D[i++] = C2.r; D[i++] = C2.g; D[i++] = C2.b;
      D[i++] = this.time; D[i++] = life * (0.55 + 0.45 * Math.random()); D[i++] = size * (0.6 + 0.8 * Math.random()); D[i++] = drag;
      D[i++] = gravity; D[i++] = add; D[i] = Math.random();
    }
    this.dirty = Math.min(MAX, this.dirty + count);
  }

  update(time) {
    this.time = this.uniforms.uTime.value = time;
    // Chờ GPU nhận xong lượt trước mới gửi tiếp, để 2 range dựng sẵn không bị ghi đè.
    if (!this.dirty || this.pending) return;
    const buf = this.buffer, [a, b] = this.ranges;
    const start = (this.head - this.dirty + MAX) % MAX, first = Math.min(this.dirty, MAX - start);
    a.start = start * STRIDE; a.count = first * STRIDE;
    buf.updateRanges.push(a);
    if (first < this.dirty) {
      b.start = 0; b.count = (this.dirty - first) * STRIDE;
      buf.updateRanges.push(b);
    }
    buf.needsUpdate = true;
    this.pending = true;
    this.dirty = 0;
  }

  setPixelScale(h) { this.uniforms.uScale.value = h; }
}
