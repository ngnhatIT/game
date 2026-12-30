// Hiệu ứng của Nữ Chiến Binh: tên và lao bay, tia sét, vệt độc, vòng báo, cánh Nữ Thần. Chỉ hình ảnh, có pool.
// Mọi thứ sống theo `flow.on` của phép sinh ra nó (combat.during) nên chết là tự tắt; đổi vùng thì phải clear(), kẻo vệt đang tàn hiện ở vùng mới.
import * as THREE from 'three';
import { Pool } from '../../core/pool.js';
import { Effects } from '../../fx/effects.js';
import { fxMaterial } from '../../fx/particles.js';
import { CALM } from '../../fx/calm.js';
import { Kit, box, cyl, makeMaterial, mat } from '../../entities/models/kit.js';

const BOLTS = 96, STREAKS = 192, CORNERS = new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);
const WOOD = mat(0x8a6238, 0, 0.7), STEEL = mat(0xe6ecf2, 0.6, 0.25, 0.5), QUILL = mat(0xe9e2c8, 0, 0.8, 0.25), BRASS = mat(0xd09a3c, 0.9, 0.3), LIT = mat(0xfff0b8, 0.2, 0.3, 1);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const TRAIL = 0, SPARK = 1, BEAM = 2;
const UP = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), size = new THREE.Vector3(), mtx = new THREE.Matrix4(), tint = new THREE.Color();

const cone = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n);
const LIE = [Math.PI / 2, 0, 0]; // trục Y của hình trụ nằm xuống thành +Z, hướng bay

function arrowGeo() {
  const k = new Kit().add(cyl(0.016, 0.016, 0.95, 5), WOOD, [0, 0, -0.47], LIE).add(cone(0.055, 0.2), STEEL, [0, 0, 0.08], LIE, [1, 1, 0.45], true);
  for (const a of [0, 2.09, 4.19]) k.add(box(0.1, 0.006, 0.24), QUILL, [Math.cos(a) * 0.055, Math.sin(a) * 0.055, -0.82], [0, 0, a]);
  return k.build();
}

function lanceGeo() {
  const k = new Kit().add(cyl(0.022, 0.026, 1.7, 6), WOOD, [0, 0, -0.95], LIE).add(cone(0.085, 0.46), LIT, [0, 0, 0.13], LIE, [1, 1, 0.4], true).add(cone(0.085, 0.14), STEEL, [0, 0, -0.16], [-Math.PI / 2, 0, 0], [1, 1, 0.4], true);
  for (const z of [-0.24, -0.9, -1.1, -1.75]) k.add(cyl(0.04, 0.04, 0.05, 8), BRASS, [0, 0, z], LIE);
  return k.build();
}

// Dải sáng luôn quay mặt về camera giữa hai điểm: vệt tên, tia sét, cột sáng dùng chung một lượt vẽ.
const VS_STREAK = /* glsl */`
  attribute vec3 aHead, aTail, aCol; attribute vec4 aMisc; varying vec2 vP; varying vec3 vCol; varying vec4 vM; varying float vLen;
  void main(){
    vec3 a=(viewMatrix*vec4(aTail,1.)).xyz, b=(viewMatrix*vec4(aHead,1.)).xyz, d=b-a;
    vLen=length(d); vec3 c=mix(a,b,position.y), s=cross(d,c); float l=length(s);
    vP=vec2(position.x,position.y); vCol=aCol; vM=aMisc;
    gl_Position=projectionMatrix*vec4(c+(l>1e-4?s/l:vec3(1.,0.,0.))*position.x*aMisc.x,1.);
  }`;
// v phải kẹp: khử răng cưa nội suy lố mép nên v có lúc âm, pow ra NaN và bloom nở thành viên trắng ở đuôi vệt.
const FS_STREAK = /* glsl */`
  uniform float uTime; varying vec2 vP; varying vec3 vCol; varying vec4 vM; varying float vLen;
  void main(){
    float u=vP.x, v=clamp(vP.y,0.,1.), a=vM.y, kind=vM.z, seed=vM.w, s=v*vLen; vec3 c; float k;
    if (kind<.5) {
      float n=fbm(vec2(u*1.5+seed,s*1.4-uTime*7.)), w=mix(.12,.62,v);
      float body=exp(-u*u/(w*w)*2.6)*pow(v,1.5), core=exp(-u*u*90.)*pow(v,2.5);
      k=body*(.35+.75*n)*smoothstep(1.,.96,v); c=vCol*k*1.5+(vCol*.5+.5)*core*.9;
    } else if (kind<1.5) {
      float f=floor(uTime*22.)+seed, env=smoothstep(0.,.12,v)*smoothstep(1.,.88,v);
      float o1=(fbm(vec2(s*.9,f*7.3))-.5)*2.2*env+(vn(vec2(s*5.,f*3.1))-.5)*.35*env, o2=(fbm(vec2(s*1.6+9.,f*4.7))-.5)*3.*env;
      float d=abs(u-o1), e=abs(u-o2), main=exp(-d*d*420.)*1.5+exp(-d*7.)*.5, fork=(exp(-e*e*500.)*.8+exp(-e*9.)*.15)*smoothstep(.45,.7,vn(vec2(s*.8,f)));
      k=(main+fork)*smoothstep(1.,.75,abs(u)); c=vCol*k+(vCol*.4+.6)*exp(-d*d*700.);
    } else {
      float n=fbm(vec2(u*2.+seed,v*5.-uTime*2.5)), fall=smoothstep(1.,.35,v);
      k=(exp(-u*u*5.)*(.35+.7*n)+exp(-u*u*60.)*.8)*fall*smoothstep(1.,.7,abs(u)); c=vCol*k*1.3;
    }
    gl_FragColor=vec4(c*a,k*a*.15);
  }`;

// Vũng và vệt độc: hình viên thuốc, mép ăn loang, bọt nổi.
const FS_VENOM = /* glsl */`
  uniform float uTime, uT, uFade, uHalf, uLen, uSeed; uniform vec3 uColor; varying vec2 vP;
  void main(){
    float y=vP.y+uLen*.5, reach=min(uLen,uT*26.); vec2 q=vec2(vP.x,y-clamp(y,0.,reach)); float d=length(q)/uHalf;
    vec2 w=vec2(vP.x,y); float n=fbm(w*1.5+uSeed), m=fbm(w*3.2+vec2(uTime*.35,-uTime*.25)+n*2.);
    float edge=d+(n-.5)*.55, body=smoothstep(1.,.78,edge), rim=exp(-(edge-.9)*(edge-.9)*81.);
    vec2 g=w*2.4+uSeed, id=floor(g), f=fract(g)-.5; float r=h21(id), life=fract(uTime*(.5+r*.6)+r*7.);
    float bub=smoothstep(.05,.0,abs(length(f-(vec2(r,fract(r*17.))-.5)*.4)-.24*life))*(1.-life)*step(.45,r);
    float veins=smoothstep(.52,.72,m);
    gl_FragColor=vec4(uColor*(body*(.12+.5*veins)+rim*.5+bub*body*.9)*uFade, body*.62*uFade);
  }`;

// Vòng săn: viền mảnh, mười hai mũi tên nhỏ chỉ vào tâm.
const FS_RING = /* glsl */`
  uniform float uTime, uFade, uR; uniform vec3 uColor; varying vec2 vP;
  void main(){
    float r=length(vP), px=uR, a=atan(vP.y,vP.x)+uTime*.25, line=smoothstep(.06,.0,abs(r-.97)*px)+.4*smoothstep(.05,.0,abs(r-.9)*px);
    float n=clamp(floor(px*3.),6.,28.), c=(fract(a*n/6.28318)-.5)*6.28318/n*r*px, y=(.88-r)*px-.05;
    float tick=step(0.,y)*step(y,.5)*smoothstep(.03,-.03,abs(c)-.17*(1.-y/.5));
    float mist=fbm(vP*px*.7+vec2(uTime*.4,-uTime*.3)), wash=smoothstep(.5,1.,r)*step(r,.98)*mist;
    gl_FragColor=vec4(uColor*(line*.9+tick*.75+wash*.35)*uFade, (line+tick)*.3*uFade+step(r,.98)*.1*uFade);
  }`;

// Cánh ánh sáng: lông xếp quạt, sống lông sáng, mút nhọn.
const FS_WING = /* glsl */`
  uniform float uTime, uFade; uniform vec3 uColor; varying vec2 vP;
  void main(){
    vec2 q=vec2(vP.x*.5+.5,vP.y*.5+.5)-vec2(.02,.22); float r=length(q), a=atan(q.y,q.x), out1=0., rib=0.;
    for (int i=0;i<9;i++) {
      float f=float(i)/8., c=mix(-.42,1.25,f), L=mix(.42,.98,sin(f*2.5+.35))*.98, w=.062*(1.-.35*f);
      vec2 d=vec2(cos(c),sin(c)); float s=dot(q,d), t=abs(dot(q,vec2(-d.y,d.x))-.05*s*s);
      float body=smoothstep(w,w*.55,t+max(0.,s-L*.72)*.2/L)*step(.03,s)*step(s,L);
      out1=max(out1,body*mix(.45,1.,s/L)); rib=max(rib,smoothstep(.012,.0,t)*step(.05,s)*step(s,L*.95));
    }
    float n=fbm(q*7.-vec2(0.,uTime*.6)), k=(out1*(.25+.55*n)+rib*.55)*uFade;
    gl_FragColor=vec4(uColor*k*1.4, out1*.25*uFade);
  }`;

export class HuntFx {
  constructor(scene, particles) {
    Object.assign(this, { scene, particles, uTime: { value: 0 }, kinds: [], bolts: [], streaks: [] });
    const swarm = (geo) => {
      const mesh = new THREE.InstancedMesh(geo, makeMaterial(0xe8ffb0), BOLTS);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.bodies = { arrow: swarm(arrowGeo()), lance: swarm(lanceGeo()) };
    for (let i = 0; i < BOLTS; i++) this.bolts.push({ on: false, flow: null, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, sx: 0, sy: 0, sz: 0 });
    for (let i = 0; i < STREAKS; i++) this.streaks.push({ until: -1 });
    this.nextStreak = 0;

    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(CORNERS, 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array((BOLTS + STREAKS) * n), n).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
    this.attrs = [attr('aHead', 3), attr('aTail', 3), attr('aCol', 3), attr('aMisc', 4)];
    this.ribbon = new THREE.Mesh(geo, fxMaterial({ uTime: this.uTime, uCalm: CALM }, VS_STREAK, FS_STREAK));
    this.ribbon.frustumCulled = false;
    this.ribbon.renderOrder = 4;
    geo.instanceCount = 1;
    scene.add(this.ribbon);

    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make.call(this); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = step;
      for (let i = 0; i < n; i++) pool.acquire(); // tạo sẵn để postfx.warm() biên dịch trước trận
      while (pool.active.length) pool.release(pool.active[0]);
      this.kinds.push(pool);
      return pool;
    };
    this.pools = kind(6, this.makePool, this.stepPool);
    this.rings = kind(4, this.makeRing, this.stepRing);
    this.wings = kind(2, this.makeWings, this.stepWings);
  }

  spawn(pool, duration) { return Effects.prototype.spawn.call(this, pool, duration); }
  flat(fs, extra) { return Effects.prototype.flat.call(this, fs, extra); }

  /**
   * Một mũi tên ('arrow'), ngọn lao ('lance') hoặc tia điện bò ('spark'). Nơi gọi tự dời x, y, z và hướng dx, dy, dz;
   * `flow.on` tắt thì vật dừng, cắm lại `stick` giây. Trả về null khi hết chỗ.
   */
  bolt({ kind = 'arrow', color = 0xc8ff7a, len = 2.6, size = 1, stick = 0, flow = { on: true } } = {}) {
    const b = this.bolts.find((o) => !o.on);
    if (!b) return null;
    return Object.assign(b, { on: true, kind, color, len, size, stick, flow, fresh: true, fall: 0, fade: 0, keep: null, planted: false, seed: Math.random() * 50, phase: Math.random() * 7 });
  }

  /** Vật rơi từ trời, tự bay tới (x, z) rồi cắm lại `stick` giây, hoặc đứng đó cho tới khi flow `keep` tắt. */
  drop(x, z, { kind = 'arrow', color, len = 5, size = 1, stick = 0.9, from = 13, speed = 40, lean = 0.25, delay = 0, keep = null } = {}) {
    const b = this.bolt({ kind, color, len, size, stick });
    if (!b) return null;
    const a = Math.random() * 6.28, l = Math.hypot(lean, 1), far = from + delay * speed;
    b.dx = (Math.cos(a) * lean) / l; b.dz = (Math.sin(a) * lean) / l; b.dy = -1 / l;
    b.x = x + (b.dx / b.dy) * far; b.z = z + (b.dz / b.dy) * far; b.y = far;
    Object.assign(b, { fall: speed, keep });
    return b;
  }

  streak(x, y, z, x2, y2, z2, color, width, life, kind) {
    const s = this.streaks[this.nextStreak++ % STREAKS];
    return Object.assign(s, { x, y, z, x2, y2, z2, color, width, life, kind, born: this.uTime.value, until: this.uTime.value + life, seed: Math.random() * 50 });
  }

  /** Tia sét giữa hai điểm. */
  arc(x, y, z, x2, y2, z2, { color = 0xffd45a, width = 0.55, life = 0.22 } = {}) { this.streak(x2, y2, z2, x, y, z, color, width, life, SPARK); }

  /** Cột sáng từ trời xuống. */
  beam(x, z, { color = 0xffd45a, width = 1.6, height = 12, life = 0.8 } = {}) { this.streak(x, height, z, x, 0, z, color, width, life, BEAM); }

  /** Vệt lướt ngắn của nhát đâm. */
  thrust(x, y, z, yaw, length, color) {
    this.streak(x + Math.sin(yaw) * length, y, z + Math.cos(yaw) * length, x, y, z, color, 0.34, 0.14, TRAIL);
  }

  update(dt, time) {
    Effects.prototype.update.call(this, dt, time);
    this.uTime.value = time;
    let arrows = 0, lances = 0, n = 0;
    const [head, tail, col, misc] = this.attrs;
    const put = (x, y, z, x2, y2, z2, color, width, alpha, kind, seed) => {
      tint.set(color);
      head.setXYZ(n, x, y, z); tail.setXYZ(n, x2, y2, z2); col.setXYZ(n, tint.r, tint.g, tint.b); misc.setXYZW(n, width, alpha, kind, seed);
      n++;
    };
    for (const b of this.bolts) {
      if (!b.on) continue;
      if (b.fresh) { b.fresh = false; b.sx = b.x; b.sy = b.y; b.sz = b.z; }
      if (b.fall) {
        const go = Math.min(b.fall * dt, (b.y - 0.12) / -b.dy);
        b.x += b.dx * go; b.y += b.dy * go; b.z += b.dz * go;
        if (b.y <= 0.13) { b.fall = 0; if (b.keep) { b.flow = b.keep; b.planted = true; } else b.flow.on = false; }
      }
      const live = b.flow.on;
      if (!live) b.fade += dt;
      if (b.fade > Math.max(0.16, b.stick)) { b.on = false; b.flow = null; continue; }
      const bright = b.planted ? 0 : live ? 1 : clamp01(1 - b.fade / 0.16);
      if (b.kind !== 'spark' && (live || b.stick)) {
        const lance = b.kind === 'lance', shrink = b.size * clamp01((Math.max(0.16, b.stick) - b.fade) * 6);
        pos.set(b.x, b.y, b.z);
        quat.setFromUnitVectors(UP, dir.set(b.dx, b.dy, b.dz));
        mtx.compose(pos, quat, size.setScalar(shrink));
        this.bodies[lance ? 'lance' : 'arrow'].setMatrixAt(lance ? lances++ : arrows++, mtx);
      }
      if (!bright) continue;
      const l = Math.min(b.len, Math.hypot(b.x - b.sx, b.y - b.sy, b.z - b.sz));
      if (l > 0.1) put(b.x + b.dx * 0.15, b.y + b.dy * 0.15, b.z + b.dz * 0.15, b.x - b.dx * l, b.y - b.dy * l, b.z - b.dz * l, b.color, (b.kind === 'arrow' ? 0.17 : 0.34) * b.size, bright, b.kind === 'spark' ? SPARK : TRAIL, b.seed);
    }
    for (const s of this.streaks) if (s.until > time) put(s.x, s.y, s.z, s.x2, s.y2, s.z2, s.color, s.width, Math.min(1, (s.until - time) / s.life * 1.6), s.kind, s.seed);
    this.bodies.arrow.count = arrows;
    this.bodies.lance.count = lances;
    this.ribbon.geometry.instanceCount = n;
    this.ribbon.visible = n > 0;
    if (arrows) this.bodies.arrow.instanceMatrix.needsUpdate = true;
    if (lances) this.bodies.lance.instanceMatrix.needsUpdate = true;
    if (n) for (const a of this.attrs) a.needsUpdate = true;
  }

  clear() {
    for (const pool of this.kinds) {
      while (pool.active.length) {
        const o = pool.active[pool.active.length - 1];
        o.obj.visible = false;
        o.target = o.flow = null;
        pool.release(o);
      }
    }
    for (const b of this.bolts) { b.on = false; b.flow = b.keep = null; }
    for (const s of this.streaks) s.until = -1;
  }

  // ---- Độc
  makePool() {
    const { mesh, u } = this.flat(FS_VENOM, { uT: { value: 0 }, uFade: { value: 1 }, uHalf: { value: 1 }, uLen: { value: 0 }, uSeed: { value: 0 } });
    const obj = new THREE.Group();
    obj.add(mesh);
    return { obj, mesh, u, flow: null };
  }

  /** Vệt độc dài `length` từ (x, z) theo `yaw`; length = 0 là vũng tròn. */
  venom(x, z, { yaw = 0, length = 0, half = 1, duration = 4, color = 0x8fd62a, flow }) {
    const o = this.spawn(this.pools, duration), { u } = o, w = half * 1.25, l = length / 2 + half * 1.25;
    o.obj.position.set(x + (Math.sin(yaw) * length) / 2, 0, z + (Math.cos(yaw) * length) / 2);
    o.obj.rotation.y = yaw;
    o.mesh.scale.set(w, 1, l);
    u.uExt.value.set(w, l);
    u.uHalf.value = half; u.uLen.value = length; u.uSeed.value = Math.random() * 40;
    u.uColor.value.set(color);
    Object.assign(o, { flow, x, z, yaw, length, half, puff: 0 });
  }

  stepPool(o, dt) {
    o.u.uT.value = o.t;
    o.u.uFade.value = clamp01(o.t * 6) * clamp01((o.dur - o.t) * 2);
    if ((o.puff -= dt) <= 0) {
      o.puff = 0.12;
      const s = Math.random() * o.length, r = (Math.random() - 0.5) * o.half * 1.4, sin = Math.sin(o.yaw), cos = Math.cos(o.yaw);
      this.particles.emit({ x: o.x + sin * s + cos * r, y: 0.15, z: o.z + cos * s - sin * r, count: 2, color: 0x7ab82a, color2: 0x14240a, radius: 0.4, spread: 0.4, speed: 0.4, up: 0.9, gravity: -0.3, drag: 0.8, size: 0.75, life: 1.2, blend: 'normal' });
    }
    return o.t >= o.dur || (o.flow && !o.flow.on);
  }

  // ---- Vòng săn
  makeRing() {
    const { mesh, u } = this.flat(FS_RING, { uFade: { value: 1 }, uR: { value: 1 } });
    const obj = new THREE.Group();
    obj.add(mesh);
    return { obj, mesh, u, target: null, flow: null };
  }

  /** Vòng dưới chân `target` ({x, z}, đi theo được) tới khi `flow` tắt. */
  ring(target, { radius, color = 0xc8ff7a, duration = Infinity, flow = null }) {
    const o = this.spawn(this.rings, duration);
    Object.assign(o, { target, flow });
    o.mesh.scale.set(radius, 1, radius);
    o.u.uR.value = radius;
    o.u.uColor.value.set(color);
    this.stepRing(o);
  }

  stepRing(o) {
    o.obj.position.set(o.target.x, 0.02, o.target.z);
    o.u.uFade.value = clamp01(o.t * 5) * clamp01((o.dur - o.t) * 3);
    return o.t >= o.dur || Boolean(o.flow && !o.flow.on);
  }

  // ---- Cánh Nữ Thần
  makeWings() {
    const u = { uTime: this.uTime, uFade: { value: 0 }, uColor: { value: new THREE.Color(0xffd88a) } }, obj = new THREE.Group();
    const m = fxMaterial(u, 'varying vec2 vP; void main(){ vP=position.xy*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', FS_WING), plane = new THREE.PlaneGeometry(1, 1);
    const sides = [1, -1].map((s) => {
      const hinge = new THREE.Group(), mesh = new THREE.Mesh(plane, m);
      mesh.position.set(s * 0.95, 0.42, 0);
      mesh.scale.set(s * 1.9, 1.9, 1);
      mesh.renderOrder = 4;
      hinge.position.set(s * 0.08, 1.42, -0.3);
      hinge.add(mesh);
      obj.add(hinge);
      return hinge;
    });
    return { obj, u, sides, target: null };
  }

  /** Cánh mọc sau lưng `target` cho tới khi nó gục. */
  wing(target) { this.spawn(this.wings, Infinity).target = target; }

  stepWings(o) {
    const m = o.target;
    o.obj.position.set(m.x, m.y || 0, m.z);
    o.obj.rotation.y = m.yaw;
    const flap = Math.sin(o.t * 3.2) * 0.12;
    o.sides[0].rotation.y = 0.45 + flap;
    o.sides[1].rotation.y = -0.45 - flap;
    o.u.uFade.value = clamp01(o.t * 2);
    return !m.alive;
  }
}
