import * as THREE from 'three';
import { Pool } from '../core/pool.js';
import { ball, box, cyl, Kit, makeMaterial, mat, rock, tube } from '../entities/models/kit.js';
import { fxMaterial } from './particles.js';

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const VS = /* glsl */`uniform vec2 uExt; varying vec2 vP; void main(){ vP=position.xz*uExt; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const VENOM = 0xd2c81e; // vàng độc: không lẫn với đỏ (sắp nổ) và xanh ngọc (được đánh)

const FS_POOL = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uGrow, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), R=uGrow*(.9+.12*(fbm(vec2(cos(a),sin(a))*1.8+uSeed)-.5)*2.);
    float inside=smoothstep(R,R-.07,r), rim=exp(-abs(r-R+.04)*26.);
    float slime=fbm(vP*3.2+vec2(uTime*.16,-uTime*.1)+uSeed);
    vec2 q=vP*5.+uSeed, c=floor(q); vec2 f=fract(q)-.5;
    float k=fract(uTime*(.45+.5*h21(c))+h21(c+7.)), b=length(f)-k*.34;
    float bubble=smoothstep(.05,0.,abs(b))*step(k,.92)*step(.45,h21(c+3.));
    vec3 col=uColor*(.03+.3*slime*slime*slime+bubble*.3)*inside+uColor*rim*.55;
    gl_FragColor=vec4(col*step(.01,uGrow), inside*.8*step(.01,uGrow));
  }`;
// Triều độc: cả bãi ngập, chừa ba mô đất khô.
const FS_FLOOD = /* glsl */`
  uniform vec3 uColor; uniform vec3 uIsle[3]; uniform float uTime, uRise, uR; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>uR) discard;
    float land=1e3; for(int i=0;i<3;i++) land=min(land,length(vP-uIsle[i].xy)-uIsle[i].z);
    float n=fbm(vP*.45+uTime*.12), m=fbm(vP*1.3-uTime*.2);
    float level=smoothstep(uR*(1.-uRise)-1.5,uR*(1.-uRise)+1.,r+(n-.5)*3.); // tràn từ ngoài vào
    float wet=smoothstep(-.12,.12,land)*max(level,uRise*.25);
    float web=pow(1.-abs(m*2.-1.),6.);
    float shore=exp(-abs(land)*3.2)*(.7+.3*sin(uTime*7.));
    vec3 col=uColor*(.08+.2*n*n+web*.3)*wet+vec3(.95,1.,.8)*shore*.9;
    gl_FragColor=vec4(col, wet*.66);
  }`;
// Vạch ngắm: hổ phách khi trống, xanh khi đang trỏ vào cột than.
const FS_AIM = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vP;
  void main(){
    float side=abs(vP.x), along=vP.y, chev=fract((along-side*.6)*.42-uTime*1.7);
    float edge=exp(-abs(side-1.6)*9.), arrow=smoothstep(.5,.62,chev)*smoothstep(.92,.8,chev)*smoothstep(1.6,.4,side);
    gl_FragColor=vec4(uColor*(edge*1.5+arrow*.8+.06)*smoothstep(1.9,1.7,side), .22*step(side,1.7));
  }`;

const SEGS = 9, TENTACLES = 12;
const build = (fn) => { const k = new Kit(); fn(k); return k.build(); };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3();
const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

// Vật thể trong bãi đấu của boss vùng. Chỉ là hình: luật nằm ở boss. Không thêm đèn, mọi thứ đều dùng lại.
export class BossFx {
  constructor(scene, particles) {
    Object.assign(this, { scene, particles, time: 0, kinds: [] });
    const kind = (make) => {
      const pool = new Pool(() => { const o = make(); o.obj.visible = false; scene.add(o.obj); return o; });
      this.kinds.push(pool);
      return pool;
    };
    const flat = (fs, u) => {
      const uniforms = { uTime: { value: 0 }, uExt: { value: new THREE.Vector2(1, 1) }, uColor: { value: new THREE.Color(VENOM) }, ...u };
      const obj = new THREE.Mesh(FLAT, fxMaterial(uniforms, VS, fs));
      obj.renderOrder = 1;
      obj.position.y = 0.04;
      return { obj, u: uniforms };
    };
    const solid = (geometry, glow) => {
      const obj = new THREE.Mesh(geometry, makeMaterial(glow));
      obj.castShadow = obj.receiveShadow = true;
      return { obj, u: obj.material.userData.u };
    };

    const SHELL = mat(0x8a7a5c, 0, 0.35, 0.35), VEIN = mat(0x2a1408, 0, 0.4, 0.95), MUD = mat(0x2a2417, 0, 0.45);
    const egg = build((k) => {
      k.add(ball(0.62, 14), SHELL, [0, 0.72, 0], [0.12, 0, 0.08], [1, 1.32, 1]);
      for (let i = 0; i < 6; i++) { const a = i * 1.047, c = Math.cos(a), s = Math.sin(a); k.add(tube([[c * 0.6, 0.1, s * 0.6], [c * 0.68, 0.65, s * 0.68], [c * 0.42, 1.28, s * 0.42], [0, 1.56, 0]], [0.09, 0.06, 0.045, 0.02], 5), i % 2 ? VEIN : MUD); }
      for (let i = 0; i < 9; i++) { const a = i * 0.7; k.add(ball(0.2, 7), MUD, [Math.cos(a) * 0.72, 0.05, Math.sin(a) * 0.72], [0, a, 0], [1.3, 0.6, 1]); }
    });
    const BASALT = mat(0x2c2a2e, 0.1, 0.8), HOT = mat(0x2a0c04, 0, 0.5, 1);
    const pillar = build((k) => {
      for (const [x, z, h, r] of [[0, 0, 2.7, 0.52], [0.62, 0.25, 1.9, 0.42], [-0.55, 0.35, 2.2, 0.4], [0.1, -0.62, 1.6, 0.42], [-0.5, -0.45, 1.2, 0.36], [0.55, -0.4, 1.0, 0.34], [0.05, 0.75, 1.1, 0.36]]) {
        k.add(cyl(r * 0.9, r, h, 6), BASALT, [x, h / 2, z], [x * 0.09, h, -z * 0.09], 1, true);
        k.add(cyl(r * 0.5, r * 0.55, 0.05, 6), HOT, [x, h + 0.01, z], [0, h, 0]);
      }
      for (const [x, z] of [[0.35, -0.12], [-0.28, -0.05], [0.05, 0.42]]) k.add(box(0.12, 1.5, 0.12), HOT, [x, 0.7, z], [0, x * 9, 0]);
      for (let i = 0; i < 8; i++) { const a = i * 0.79; k.add(rock(0.2 + 0.1 * (i % 3)), BASALT, [Math.cos(a) * 1.15, 0.08, Math.sin(a) * 1.15], [i, a, 0], 1, true); }
    });
    const boulder = build((k) => { k.add(rock(0.75, 1), BASALT, [0, 0, 0], [0, 0, 0], [1, 0.85, 1.1], true); for (let i = 0; i < 7; i++) k.add(rock(0.24), HOT, [Math.sin(i * 2.4) * 0.6, Math.cos(i * 1.7) * 0.5, Math.cos(i * 2.4) * 0.65]); });
    const blob = build((k) => { k.add(ball(0.42, 10), VEIN); k.add(ball(0.22, 7), VEIN, [0, -0.1, -0.45]); });

    this.pools = kind(() => flat(FS_POOL, { uGrow: { value: 0 }, uSeed: { value: 0 } }));
    this.eggs = kind(() => solid(egg, 0xc070ff));
    this.pillars = kind(() => solid(pillar, 0xff6a1a));
    this.rocks = kind(() => solid(boulder, 0xff6a1a));
    this.blobs = kind(() => solid(blob, VENOM));
    this.aims = kind(() => flat(FS_AIM));
    this.floods = kind(() => flat(FS_FLOOD, { uRise: { value: 0 }, uR: { value: 10 }, uIsle: { value: [0, 1, 2].map(() => new THREE.Vector3()) } }));

    const FLESH = mat(0x4a4436, 0, 0.32), PALE = mat(0x8f8260, 0, 0.4), HOOK = mat(0xb9ab86, 0, 0.5);
    const joint = build((k) => {
      k.add(cyl(0.86, 1, 1.12, 10), FLESH, [0, 0.5, 0]);
      k.add(ball(0.93, 10), FLESH, [0, 1, 0], [0, 0, 0], [1, 0.5, 1]);
      for (const s of [-1, 1]) for (const y of [0.25, 0.75]) k.add(cyl(0.2, 0.3, 0.2, 8), PALE, [s * 0.38, y, 0.88], [Math.PI / 2, 0, 0]);
      k.add(cyl(0, 0.2, 0.6, 5), HOOK, [0, 0.7, -1.05], [-1.9, 0, 0], 1, true);
    });
    this.limbMat = makeMaterial(VENOM);
    this.limbs = new THREE.InstancedMesh(joint, this.limbMat, TENTACLES * SEGS);
    this.limbs.castShadow = true;
    this.limbs.frustumCulled = false;
    this.limbs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.limbs.count = 0;
    this.limbs.visible = false;
    scene.add(this.limbs);
    this.tentacles = [];
  }

  #take(pool, x, z, extra) {
    const o = pool.acquire();
    o.obj.visible = true;
    o.obj.position.x = x;
    o.obj.position.z = z;
    return Object.assign(o, { born: this.time, until: Infinity, gone: false }, extra);
  }

  pool(x, z, radius, life) {
    const o = this.#take(this.pools, x, z, { until: this.time + life });
    o.obj.scale.set(radius * 1.1, 1, radius * 1.1);
    o.u.uSeed.value = Math.random() * 50;
    return o;
  }

  // `ripe`: 0..1, càng chín càng căng và sáng.
  egg(x, z) {
    const o = this.#take(this.eggs, x, z, { ripe: 0 });
    o.obj.rotation.y = Math.random() * 6;
    return o;
  }

  pillar(x, z) {
    const o = this.#take(this.pillars, x, z);
    o.obj.rotation.y = Math.random() * 6;
    return o;
  }

  // Ném theo hình cầu vồng, chạm đất đúng sau `seconds`.
  lob(kind, from, to, seconds) {
    return this.#take(kind === 'rock' ? this.rocks : this.blobs, from.x, from.z, { fx: from.x, fz: from.z, fy: from.y ?? 3, tx: to.x, tz: to.z, until: this.time + seconds, seconds });
  }

  aim() { return this.#take(this.aims, 0, 0); }

  point(o, x, z, yaw, length, hit) {
    o.obj.position.set(x + Math.sin(yaw) * length / 2, 0.05, z + Math.cos(yaw) * length / 2);
    o.obj.rotation.y = yaw;
    o.obj.scale.set(2, 1, length / 2);
    o.u.uExt.value.set(2, length / 2);
    o.u.uColor.value.set(hit ? 0x3dffb0 : 0xffa020);
  }

  flood(x, z, radius, isles, warn, life) {
    const o = this.#take(this.floods, x, z, { warn, until: this.time + life });
    o.obj.scale.set(radius, 1, radius);
    o.u.uExt.value.set(radius, radius);
    o.u.uR.value = radius;
    isles.forEach((i, n) => o.u.uIsle.value[n].set(i.x - x, i.z - z, i.r));
    return o;
  }

  tentacle(x, z, yaw, delay, hold, size = 1) {
    if (this.tentacles.length >= TENTACLES) this.tentacles.shift();
    this.tentacles.push({ x, z, yaw, size, from: this.time + delay - 0.12, until: this.time + delay + hold, seed: Math.random() * 6 });
  }

  // Trả lại ngay một vật do boss giữ (trứng vỡ, cột đổ, hết ngắm).
  drop(o) { if (o) o.gone = true; }

  clear() {
    for (const pool of this.kinds) while (pool.active.length) this.#release(pool, pool.active.at(-1));
    this.tentacles.length = 0;
    this.limbs.count = 0;
    this.limbs.visible = false;
  }

  #release(pool, o) {
    o.obj.visible = false;
    pool.release(o);
  }

  update(time) {
    this.time = time;
    for (const pool of this.kinds) for (let i = pool.active.length - 1; i >= 0; i--) {
      const o = pool.active[i], age = time - o.born, left = o.until - time;
      if (o.gone || left <= 0) { this.#release(pool, o); continue; }
      o.u.uTime.value = time;
      if (pool === this.pools) o.u.uGrow.value = ease(age / 0.35) * ease(left / 0.8);
      else if (pool === this.floods) o.u.uRise.value = ease(age / o.warn) * ease(left / 0.7);
      else if (pool === this.eggs) {
        const beat = 1 + Math.sin(time * (4 + o.ripe * 14)) * (0.02 + o.ripe * 0.05), k = ease(age / 0.5) * (0.8 + o.ripe * 0.4);
        o.obj.scale.set(k * beat, k * (2 - beat), k * beat);
        o.u.uGlow.value = 0.5 + o.ripe * 1.1;
      } else if (pool === this.pillars) {
        const k = 1 - (1 - Math.min(1, age / 0.25)) ** 3;
        o.obj.scale.set(1, k, 1);
        o.u.uGlow.value = 0.35 + 1.4 * Math.exp(-age * 0.7);
      } else if (pool === this.rocks || pool === this.blobs) {
        const t = Math.min(1, age / o.seconds), { position: p } = o.obj;
        p.set(o.fx + (o.tx - o.fx) * t, o.fy * (1 - t) + Math.sin(t * Math.PI) * 4.5, o.fz + (o.tz - o.fz) * t);
        o.obj.rotation.set(age * 5, age * 3, 0);
        const rocky = pool === this.rocks;
        this.particles.emit({ x: p.x, y: p.y, z: p.z, count: 1, color: rocky ? 0xff8a30 : VENOM, color2: rocky ? 0x2a0800 : 0x2a2600, radius: 0.25, spread: 1, speed: 0.6, gravity: 2, size: 0.3, life: 0.5 });
      }
    }
    this.#wave(time);
  }

  // Mỗi xúc tu là chuỗi đốt thuôn dần, cuộn theo sóng chạy từ gốc tới ngọn.
  #wave(time) {
    const list = this.tentacles, a = this.limbs.instanceMatrix.array;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) if (time > list[i].until) list.splice(i, 1);
    for (const t of list) {
      const up = Math.min(1, (time - t.from) / 0.16), out = ease((t.until - time) / 0.35), g = up * out;
      if (time < t.from) continue;
      P.set(t.x, -0.5 + 0.35 * out, t.z);
      let bend = -0.22;
      for (let s = 0; s < SEGS; s++) {
        const k = s / SEGS, w = (0.5 - 0.42 * k) * t.size, h = (0.62 - 0.2 * k) * t.size * g;
        bend += 0.05 + 0.15 * k + Math.sin(time * 5.5 - s * 0.75 + t.seed) * 0.1;
        Q.setFromEuler(E.set(bend, t.yaw, Math.sin(time * 3.1 - s * 0.6 + t.seed) * 0.2, 'YXZ'));
        M.compose(P, Q, S.set(w, Math.max(0.01, h), w)).toArray(a, n++ * 16);
        P.add(UP.set(0, h, 0).applyQuaternion(Q));
      }
    }
    this.limbs.count = n;
    this.limbs.visible = n > 0;
    this.limbs.instanceMatrix.needsUpdate = n > 0;
    this.limbMat.userData.u.uTime.value = time;
  }
}
