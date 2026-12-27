import * as THREE from 'three';
import { findPath } from '../world/pathfinding.js';
import { fxMaterial } from './particles.js';

const STEP = 0.45, ROWS = 84, WIDTH = 0.46; // chỉ dựng chừng 38 đơn vị đường đầu: xa hơn đã ra khỏi màn hình
const EVERY = 0.6, STRAY = 1.6;
const TALE = 0xe8dcff, WORK = 0xffc04a, DONE = 0x9dff8a;

/** Vệt sáng dưới đất từ chân người chơi tới chỗ kế tiếp của việc đang theo dõi (`game.guide.stop`). */
export class GuideTrail {
  constructor(scene) {
    Object.assign(this, { n: 0, at: 0, wait: 0, map: null, gx: 0, gz: 0, long: 0 });
    this.xs = new Float32Array(ROWS);
    this.zs = new Float32Array(ROWS);
    const g = new THREE.BufferGeometry(), index = [];
    this.pos = new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.uv = new THREE.BufferAttribute(new Float32Array(ROWS * 4), 2).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < ROWS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', this.pos);
    g.setAttribute('uv', this.uv);
    g.setIndex(index);
    this.u = { uTime: { value: 0 }, uHead: { value: 0 }, uPower: { value: 0 }, uColor: { value: new THREE.Color(WORK) } };
    // vUv.x là quãng đường còn lại tới đích nên hoa văn đứng yên khi đường được tính lại.
    // Kéo độ sâu về phía camera như bóng chân, để vệt không bị cắt theo từng viên đá.
    this.mesh = new THREE.Mesh(g, fxMaterial(this.u, /* glsl */`
      varying vec2 vUv;
      void main(){
        vUv = uv; vec4 w = vec4(position, 1.); gl_Position = projectionMatrix*viewMatrix*w;
        w.xyz += normalize(cameraPosition-w.xyz)*.2; vec4 n = projectionMatrix*viewMatrix*w; gl_Position.z = n.z/n.w*gl_Position.w;
      }`, /* glsl */`
      uniform float uTime, uHead, uPower; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float v = abs(vUv.y), ahead = uHead-vUv.x;
        float fade = smoothstep(.7, 2.6, ahead)*smoothstep(22., 6., ahead)*smoothstep(.5, 2., vUv.x);
        float haze = vn(vec2(vUv.x*2.1+uTime*1.6, vUv.y*2.4+3.)), sway = vUv.y+(vn(vec2(vUv.x*.9+uTime*.7, 7.))-.5)*.5;
        // Mũi tên mảnh trôi về đích, trên một sợi sáng lay nhẹ như khói.
        float k = fract((vUv.x-v*.42+uTime*1.3)/2.1);
        float mark = smoothstep(0., .03, k)*exp(-k*13.)*smoothstep(.95, .35, v)*(.6+.6*haze);
        float thread = exp(-sway*sway*60.)*(.25+.75*haze), glow = exp(-v*v*6.)*smoothstep(1., .5, v)*.12;
        float a = (mark*1.5+thread*.6+glow)*fade*uPower;
        gl_FragColor = vec4(uColor*a, a*.12);
      }`));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(dt, game) {
    const { guide, player: p, settings } = game, { stop } = guide, u = this.u, d = game.dungeon;
    // `stop` chỉ tính lại mỗi nhịp nên việc có thể vừa mất trước nó. Sát đích thì không cần chỉ nữa; đang đánh nhau thì nhường chỗ cho vùng cảnh báo.
    const want = game.running && settings.trail && p.alive && guide.job && stop && guide.here === game.zones.id && !guide.fighting && Math.hypot(stop.at.x - p.x, stop.at.z - p.z) > 4 && game.time - p.lastHit > 2;
    if (this.map !== d) this.n = u.uPower.value = this.wait = 0;
    this.wait -= dt;
    if (want && this.wait <= 0 && (!this.n || this.map !== d || Math.hypot(stop.at.x - this.gx, stop.at.z - this.gz) > 1.5 || this.stray > STRAY || (this.at > 12 && this.cut))) this.build(d, p, stop.at);
    u.uPower.value += ((want && this.n ? 1 : 0) - u.uPower.value) * (1 - Math.exp(-dt * 5));
    this.mesh.visible = this.n > 1 && u.uPower.value > 0.01;
    if (!this.mesh.visible) return;
    this.follow(p);
    u.uTime.value = game.time;
    if (want) u.uColor.value.set(guide.job === 'story' ? TALE : guide.job.done ? DONE : WORK);
  }

  // Người chơi đang ở đâu trên vệt; đi lệch quá thì lượt sau tính lại đường.
  follow(p) {
    const { xs, zs, n } = this, off = (i) => (xs[i] - p.x) ** 2 + (zs[i] - p.z) ** 2;
    let best = off(this.at);
    for (let i = Math.max(0, this.at - 3); i < Math.min(n, this.at + 8); i++) {
      const l = off(i);
      if (l < best) { best = l; this.at = i; }
    }
    this.stray = Math.sqrt(best);
    const head = this.long - this.at * STEP;
    this.u.uHead.value += (head - this.u.uHead.value) * 0.2;
  }

  build(d, p, goal) {
    this.wait = EVERY;
    this.map = d;
    this.gx = goal.x;
    this.gz = goal.z;
    this.n = this.at = this.stray = 0;
    const path = findPath(d, p.x, p.z, goal.x, goal.z, p.r), { xs, zs } = this;
    let x = p.x, z = p.z, left = 0, long = 0, n = 0;
    for (const q of path) {
      const l = Math.hypot(q.x - x, q.z - z);
      for (; left <= l && n < ROWS; left += STEP) {
        const k = l ? left / l : 0;
        xs[n] = x + (q.x - x) * k;
        zs[n++] = z + (q.z - z) * k;
      }
      left -= l;
      long += l;
      x = q.x;
      z = q.z;
    }
    if (n < 3) return;
    this.n = n;
    this.cut = n === ROWS;
    this.long = this.u.uHead.value = long;
    // Bo tròn góc cua: đường A* chỉ có đoạn thẳng.
    for (let pass = 0; pass < 6; pass++) for (let i = 1; i < n - 1; i++) {
      xs[i] = (xs[i - 1] + xs[i] * 2 + xs[i + 1]) / 4;
      zs[i] = (zs[i - 1] + zs[i] * 2 + zs[i + 1]) / 4;
    }
    const P = this.pos.array, U = this.uv.array;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = xs[b] - xs[a], dz = zs[b] - zs[a], w = WIDTH / (Math.hypot(dx, dz) || 1), o = i * 6;
      P[o] = xs[i] - dz * w; P[o + 1] = 0.05; P[o + 2] = zs[i] + dx * w;
      P[o + 3] = xs[i] + dz * w; P[o + 4] = 0.05; P[o + 5] = zs[i] - dx * w;
      U[i * 4] = U[i * 4 + 2] = long - i * STEP;
      U[i * 4 + 1] = -1; U[i * 4 + 3] = 1;
    }
    this.mesh.geometry.setDrawRange(0, (n - 1) * 6);
    this.pos.needsUpdate = this.uv.needsUpdate = true;
  }
}
