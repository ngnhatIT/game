import * as THREE from 'three';
import { fxMaterial } from './particles.js';

const SAMPLES = 20;
const SUB = 4; // chia nhỏ giữa 2 mẫu để vung nhanh vẫn cong mượt
const LIFE = 0.2;
const ROWS = (SAMPLES - 1) * SUB + 1;
const V = new THREE.Vector3();

export class WeaponTrail {
  constructor(scene, color) {
    this.n = 0;
    this.was = false;
    this.pts = new Float32Array(SAMPLES * 7); // base xyz, tip xyz, tuổi; mẫu 0 là mới nhất
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.uv = new THREE.BufferAttribute(new Float32Array(ROWS * 4), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('uv', this.uv);
    const idx = [];
    for (let i = 0; i < ROWS - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, fxMaterial({ uColor: { value: new THREE.Color(color) } },
      'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', /* glsl */`
      uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float age = clamp(vUv.x,0.,1.), v = vUv.y;
        float streak = vn(vec2(age*3., v*22.))*.6+vn(vec2(age*7.,v*55.))*.4;
        float body = smoothstep(0.,.75,v)*pow(max(1.-age,0.),1.6)*smoothstep(.15,.75,streak+(1.-age)*.35);
        float edge = smoothstep(.8,.96,v)*smoothstep(1.,.975,v)*pow(max(1.-age,0.),1.1);
        gl_FragColor = vec4(uColor*(body*1.2+edge*2.4)+edge*edge*(1.-age)*.3, body*.12);
      }`));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  tint(hex) { this.mesh.material.uniforms.uColor.value.set(hex); }

  update(dt, baseObj, tipObj, active) {
    const p = this.pts;
    if (active && !this.was) this.n = 0; // không nối với vệt của đòn trước
    this.was = active;
    for (let i = 0; i < this.n; i++) p[i * 7 + 6] += dt;
    while (this.n && p[(this.n - 1) * 7 + 6] > LIFE) this.n--;
    if (active && dt > 0) {
      p.copyWithin(7, 0, (SAMPLES - 1) * 7);
      baseObj.getWorldPosition(V).toArray(p, 0);
      tipObj.getWorldPosition(V).toArray(p, 3);
      p[6] = 0;
      this.n = Math.min(SAMPLES, this.n + 1);
    }
    this.mesh.visible = this.n > 1;
    if (this.n > 1) this.build();
  }

  build() {
    const { pts: p, n } = this, P = this.pos.array, U = this.uv.array;
    const rows = (n - 1) * SUB + 1;
    for (let r = 0; r < rows; r++) {
      const i = Math.min(n - 2, Math.floor(r / SUB)), t = r / SUB - i;
      const a = Math.max(0, i - 1) * 7, b = i * 7, c = (i + 1) * 7, d = Math.min(n - 1, i + 2) * 7;
      for (let k = 0; k < 6; k++) {
        const p0 = p[a + k], p1 = p[b + k], p2 = p[c + k], p3 = p[d + k];
        P[r * 6 + k] = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      }
      const age = Math.max((p[b + 6] + (p[c + 6] - p[b + 6]) * t) / LIFE, r / (rows - 1) * 0.6);
      U[r * 4] = U[r * 4 + 2] = age;
      U[r * 4 + 1] = 0; U[r * 4 + 3] = 1;
    }
    this.mesh.geometry.setDrawRange(0, (rows - 1) * 6);
    this.pos.needsUpdate = this.uv.needsUpdate = true;
  }
}
