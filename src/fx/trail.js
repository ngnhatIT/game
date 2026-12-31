import * as THREE from 'three';
import { fxMaterial } from './particles.js';

const SAMPLES = 20;
const COLS = 5; // chia ngang lưỡi: quãng xoắn không hiện nếp gấp
const SLOW = 5, FAST = 14; // mũi vũ khí chậm hơn SLOW m/s thì không để vệt, từ FAST thì đậm hết
const REACH = 0.05; // xê dịch dưới chừng này thì chỉ dời mẫu mới nhất: dừng hình không được ăn hết chỗ chứa
const SUB = 6; // chia nhỏ giữa 2 mẫu để vung nhanh vẫn cong mượt
const LIFE = 0.16;
const ROWS = (SAMPLES - 1) * SUB + 1;
const V = new THREE.Vector3(), A = new THREE.Vector3();

export class WeaponTrail {
  constructor(scene, color) {
    this.n = 0;
    this.was = false;
    this.at = new Float32Array(6); this.m1 = new Float32Array(6); this.m2 = new Float32Array(6);
    this.last = new THREE.Vector3(); // mũi vũ khí ở khung trước
    this.pts = new Float32Array(SAMPLES * 8); // base xyz, tip xyz, tuổi, độ đậm theo tốc độ; mẫu 0 là mới nhất
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(ROWS * COLS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.uv = new THREE.BufferAttribute(new Float32Array(ROWS * COLS * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('uv', this.uv);
    const idx = [];
    for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < COLS - 1; j++) { const a = i * COLS + j, b = a + COLS; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, fxMaterial({ uColor: { value: new THREE.Color(color) }, uSeed: { value: 0 } },
      'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', /* glsl */`
      uniform vec3 uColor; uniform float uSeed; varying vec2 vUv;
      void main(){
        float age = clamp(vUv.x,0.,1.), v = vUv.y, left = 1.-age;
        // Dải mỏng dần về đuôi, luôn dồn sát mũi; chậm thì coi như già (build) nên cũng mảnh theo tốc độ.
        float thick = pow(left,1.25)*.92, inner = 1.-thick, t = (v-inner)/max(thick,.001);
        float grain = vn(vec2(age*5.+uSeed, v*30.))*.6+vn(vec2(age*13.-uSeed, v*74.))*.4;
        float torn = smoothstep(age*.85-.12, age*.85+.22, grain+t*.4); // đuôi tưa theo thớ
        float body = smoothstep(0.,.55,t)*smoothstep(1.,.93,v)*torn*smoothstep(0.,.05,left);
        float edge = exp(-pow((v-.955)*mix(60.,24.,left),2.))*pow(left,1.6)*smoothstep(.12,.55,left)*smoothstep(age*.9-.1,age*.9+.2,grain+.12)*(.5+.7*grain); // mép tắt cùng thớ, không để lại sợi chỉ sau vệt
        vec3 c = uColor*body*(.12+.85*t*t*grain+.35*left*t)+mix(uColor,vec3(1.),.3*left)*edge*1.7;
        gl_FragColor = vec4(c, body*(.42-.2*t));
      }`));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  tint(hex) { this.mesh.material.uniforms.uColor.value.set(hex); }

  update(dt, baseObj, tipObj, active) {
    const p = this.pts;
    if (active && !this.was) { this.n = 0; this.mesh.material.uniforms.uSeed.value = Math.random() * 40; } // không nối với vệt của đòn trước, mỗi đòn một thớ
    this.was = active;
    for (let i = 0; i < this.n; i++) p[i * 8 + 6] += dt;
    while (this.n && p[(this.n - 1) * 8 + 6] > LIFE) this.n--;
    if (active && dt > 0) {
      baseObj.getWorldPosition(A);
      tipObj.getWorldPosition(V);
      const speed = this.n ? this.last.distanceTo(V) / dt : 0;
      this.last.copy(V);
      const merge = this.n > 1 && Math.hypot(V.x - p[11], V.y - p[12], V.z - p[13]) < REACH;
      if (!merge) {
        p.copyWithin(8, 0, (SAMPLES - 1) * 8);
        this.n = Math.min(SAMPLES, this.n + 1);
      }
      A.toArray(p, 0);
      V.toArray(p, 3);
      p[6] = 0;
      p[7] = merge ? p[15] : Math.min(1, Math.max(0, (speed - SLOW) / (FAST - SLOW)));
    }
    this.mesh.visible = this.n > 1;
    if (this.n > 1) this.build();
  }

  // Hướng đi ở hai đầu quãng `i` (`k`: 0 chân lưỡi, 3 mũi). Không dài quá quãng ngắn hơn hai bên, kẻo lúc vung khựng lại vệt tự gấp vòng; ở đầu và cuối vệt thì cong tiếp theo đà.
  lean(i, k) {
    const { pts: p, n, m1, m2 } = this, o = i * 8 + k, on = (m, q) => {
      let l0 = 0, l1 = 0, l = 0;
      for (let j = 0; j < 3; j++) {
        const u = p[q + j] - p[q - 8 + j], v = p[q + 8 + j] - p[q + j];
        m[k + j] = (u + v) / 2;
        l0 += u * u; l1 += v * v; l += m[k + j] ** 2;
      }
      const f = Math.min(1, 1.2 * Math.sqrt(Math.min(l0, l1) / (l || 1)));
      for (let j = 0; j < 3; j++) m[k + j] *= f;
    }, end = (m, other) => { for (let j = 0; j < 3; j++) m[k + j] = 1.5 * (p[o + 8 + j] - p[o + j]) - (other ? other[k + j] / 2 : (p[o + 8 + j] - p[o + j]) / 2); };
    const inner = i > 0, outer = i < n - 2;
    if (inner) on(m1, o);
    if (outer) on(m2, o + 8);
    if (!inner) end(m1, outer && m2);
    if (!outer) end(m2, inner && m1);
  }

  build() {
    const { pts: p, n } = this, P = this.pos.array, U = this.uv.array;
    const rows = (n - 1) * SUB + 1, at = this.at;
    for (let r = 0; r < rows; r++) {
      const i = Math.min(n - 2, Math.floor(r / SUB)), t = r / SUB - i, b = i * 8, c = b + 8;
      this.lean(i, 0); this.lean(i, 3);
      const t2 = t * t, t3 = t2 * t;
      for (let k = 0; k < 6; k++) at[k] = (2 * t3 - 3 * t2 + 1) * p[b + k] + (t3 - 2 * t2 + t) * this.m1[k] + (3 * t2 - 2 * t3) * p[c + k] + (t3 - t2) * this.m2[k];
      const strong = p[b + 7] + (p[c + 7] - p[b + 7]) * t; // chậm thì coi như già, tan êm chứ không đứt
      const age = Math.max((p[b + 6] + (p[c + 6] - p[b + 6]) * t) / LIFE, r / (rows - 1), 1 - strong);
      for (let j = 0, o = r * COLS; j < COLS; j++, o++) {
        const v = j / (COLS - 1);
        for (let k = 0; k < 3; k++) P[o * 3 + k] = at[k] + (at[k + 3] - at[k]) * v;
        U[o * 2] = age; U[o * 2 + 1] = v;
      }
    }
    this.mesh.geometry.setDrawRange(0, (rows - 1) * (COLS - 1) * 6);
    this.pos.needsUpdate = this.uv.needsUpdate = true;
  }
}
