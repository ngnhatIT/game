import * as THREE from 'three';
import { Pool } from '../../core/pool.js';
import { createRig } from '../../entities/models.js';
import { Kit, makeMaterial, mat, tube } from '../../entities/models/kit.js';
import { skull } from '../../entities/models/parts.js';
import { fxMaterial } from '../../fx/particles.js';
import { CALM } from '../../fx/calm.js';

const TAU = Math.PI * 2, ELDER = 0x5ab4ff;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const VS_FLAT = 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const VS_BODY = 'varying vec2 vUv; varying vec3 vQ, vN, vV; void main(){ vUv=uv; vQ=position; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-w.xyz); gl_Position=projectionMatrix*w; }';

// Sóng thét: nhiều gợn nối đuôi nhau, bị `uArc` bó thành luồng khi thét về một phía.
const FS_SHOUT = /* glsl */`
  uniform vec3 uColor; uniform float uK, uArc, uSeed, uR; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.x,vP.y), k=1.-pow(1.-uK,1.7); if (r>1.) discard;
    float side=uArc>6.2?1.:smoothstep(uArc*.5,uArc*.5-.12,abs(a)+(vn(vec2(r*9.-uK*8.,uSeed))-.5)*.12);
    float n=fbm(vec2(cos(a),sin(a))*5.+uSeed), I=0.;
    for (float i=0.;i<5.;i++) { float x=r-k*.96+i*.95/uR+(n-.5)*.035; I+=exp(-x*x*uR*uR*22.)*(1.-i*.19)*step(.02,k*.96-i*.95/uR); }
    float grit=smoothstep(.45,.8,vn(vec2(a*26.,r*uR*1.4-uK*14.)+uSeed))*smoothstep(k,k-.4,r)*step(r,k);
    float fade=pow(1.-uK,1.1)*side*smoothstep(1.,.93,r);
    vec3 c=mix(uColor,vec3(1.,.9,.72),smoothstep(.75,1.3,I)*.6);
    gl_FragColor=vec4((c*I*.95+uColor*grit*.22)*fade,(I*.14+grit*.2)*fade);
  }`;
const FS_WALL = /* glsl */`
  uniform vec3 uColor; uniform float uK, uArc, uSeed; varying vec2 vUv; varying vec3 vQ;
  void main(){
    float a=atan(vQ.x,vQ.z), side=uArc>6.2?1.:smoothstep(uArc*.5,uArc*.5-.12,abs(a));
    float n=fbm(vec2(vUv.x*30.,vUv.y*2.-uK*4.)+uSeed), I=pow(1.-vUv.y,1.7)*smoothstep(.28,.72,n+.2*(1.-vUv.y));
    gl_FragColor=vec4(uColor*I*1.5*pow(1.-uK,1.3)*side,I*.12*side*(1.-uK));
  }`;

// Vệt thép quay: đuôi mờ dần theo chiều quay, mép ngoài nóng đỏ.
const FS_BLADE = /* glsl */`
  uniform vec3 uColor; uniform float uT, uSeed, uOut, uArms; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float a=atan(vP.x,vP.y)/6.28318, s=fract(a*uArms+uT*3.1*uArms/2.+uSeed);
    float n=vn(vec2(r*24.,a*6.+uSeed)), tail=pow(s,2.2)*smoothstep(1.,.965,s);
    float band=smoothstep(.34,.72,r)*smoothstep(1.,.95,r), edge=exp(-pow((r-.93)*22.,2.));
    float I=tail*band*(.35+.65*n)+edge*tail*1.4;
    gl_FragColor=vec4(mix(vec3(.62,.56,.5),uColor,smoothstep(.55,.95,r))*I*uOut,I*.3*uOut);
  }`;
const FS_FUNNEL = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut; varying vec2 vUv;
  void main(){
    float n=fbm(vec2(vUv.x*9.+uT*6.+vUv.y*2.5,vUv.y*3.-uT*1.2)), s=smoothstep(.5,.78,n)*smoothstep(0.,.2,vUv.y)*smoothstep(1.,.55,vUv.y);
    gl_FragColor=vec4((vec3(.2,.16,.12)+uColor*.35*smoothstep(.7,.85,n))*s*uOut,s*.42*uOut);
  }`;

// Lửa giận quấn thân.
const FS_WRATH = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut; varying vec2 vUv; varying vec3 vN, vV;
  void main(){
    float n=fbm(vec2(vUv.x*12.,vUv.y*2.6-uT*2.6)), m=fbm(vec2(vUv.x*22.+3.,vUv.y*4.-uT*3.8));
    float f=smoothstep(.36+.5*vUv.y,.62+.5*vUv.y,n*.7+m*.45), rim=1.-abs(dot(normalize(vN),vV));
    float I=f*smoothstep(0.,.08,vUv.y)*(.25+.75*rim);
    gl_FragColor=vec4(mix(uColor,vec3(1.,.72,.3),smoothstep(.3,.9,f*(1.-vUv.y)))*I*.9*uOut,0.);
  }`;
const FS_EMBER = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float n=fbm(vP*4.), c=smoothstep(.86,.99,1.-abs(n*2.-1.)), h=fbm(vP*3.+vec2(uT*.5,-uT*.3));
    float I=c*(.5+h)*smoothstep(1.,.35,r)+.18*h*smoothstep(1.,.1,r);
    gl_FragColor=vec4(uColor*I*uOut,.3*smoothstep(1.,.3,r)*uOut);
  }`;

// Đất đang rung: vỉa đá nứt theo ô, mạch lửa phụt sáng từ tâm ra mỗi nhịp.
const FS_QUAKE = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut, uR, uSeed; varying vec2 vP;
  vec2 cell(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=vec2(h21(i+g),h21(i+g+31.7)); float d=length(g+o-f); if(d<a){b=a;a=d;} else b=min(b,d); }
    return vec2(a,b-a); }
  void main(){
    float r=length(vP), n=fbm(vP*3.+uSeed); if (r>1.) discard;
    float beat=fract(uT*2.), wave=exp(-pow((r-beat*1.1)*5.,2.));
    vec2 q=vP*uR*.62+uSeed+(n-.5)*.7; vec2 c=cell(q);
    float w=.035+.05*wave, seam=smoothstep(w+.05,w,c.y), hot=smoothstep(w*.7,0.,c.y);
    float mask=smoothstep(1.,.8,r+(n-.5)*.3)*uOut*smoothstep(0.,.12,uT);
    vec3 col=uColor*seam*(.16+.9*wave)+vec3(1.,.66,.28)*hot*(.1+.55*wave);
    gl_FragColor=vec4(col*mask,(seam*.75+.16+.12*h21(floor(q)))*mask);
  }`;

// Vạt sáng phủ dọc đường rơi và bóng phủ lớn dần dưới đất.
const FS_FALL = /* glsl */`
  uniform vec3 uColor; uniform float uK; varying vec2 vUv;
  void main(){
    float x=abs(fract(vUv.x*2.)-.5)*2., n=vn(vec2(vUv.x*40.,vUv.y*3.-uK*9.));
    gl_FragColor=vec4(uColor*smoothstep(.2,1.,x)*(.3+.7*n)*pow(vUv.y,.6)*smoothstep(1.,.7,vUv.y)*uK*.7,0.);
  }`;
const FS_SHADE = /* glsl */`
  uniform float uK; varying vec2 vP;
  void main(){ float r=length(vP); gl_FragColor=vec4(vec3(.5,.16,.03)*exp(-pow((r-.95)*26.,2.))*uK,smoothstep(1.,.15,r)*.72*uK); }`;

// Vỏ đồng rèn: sáng ở viền, lấm vết búa.
const FS_SHELL = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut; varying vec2 vUv; varying vec3 vN, vV;
  void main(){
    float rim=pow(1.-abs(dot(normalize(vN),vV)),2.2), n=vn(vUv*vec2(26.,16.)), sweep=exp(-pow((fract(vUv.y*.8-uT*.5)-.5)*11.,2.));
    float I=rim*(.55+.6*n)+sweep*.16*(.4+n);
    gl_FragColor=vec4(mix(uColor,vec3(1.,.86,.55),rim*.6)*I*uOut,.1*rim*uOut);
  }`;

const ROCKS = 26, LINKS = 46;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// Mỏm đá nhọn sứt sẹo, chân nung đỏ.
function rockGeometry() {
  const g = new THREE.ConeGeometry(0.42, 2, 6, 4).translate(0, 1, 0).toNonIndexed(), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], h = (n) => { const s = Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7 + n) * 43758.5; return s - Math.floor(s) - 0.5; };
    p.setXYZ(i, x * (1 + h(1) * 0.6) + y * 0.08, y + (y < 1.9 ? h(2) * 0.25 : 0), z * (1 + h(3) * 0.6));
    const heat = Math.max(0, 1 - y / 0.7), v = 0.75 + h(4) * 0.4;
    col.push(0.3 * v + heat * 1.5, 0.26 * v + heat * 0.32, 0.225 * v + heat * 0.03);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Hiệu ứng riêng của Man Tộc. Pool gắn vào `effects.kinds` nên Effects lo cả bước mỗi khung lẫn dọn khi đổi vùng.
 * Dựng trước postfx.warm() để mọi shader được biên dịch lúc nạp.
 */
export class BarFx {
  constructor({ scene, effects, particles }) {
    this.particles = particles;
    this.p = { x: 0, y: 0, z: 0, dir: [0, 1, 0] };
    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make(); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = (o, dt) => step.call(this, o, dt); // Effects gọi step với `this` của nó
      for (let i = 0; i < n; i++) pool.acquire();
      while (pool.active.length) pool.release(pool.active[0]);
      effects.kinds.push(pool);
      return pool;
    };
    const { parts, skeleton } = createRig('barbarian');
    this.forged = [this.#forge(parts.weapon0, skeleton), this.#forge(parts.weapon3 ?? parts.weapon0, skeleton)];
    this.rock = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
    this.rockGeo = rockGeometry();
    this.tubeGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 6, true).translate(0, 0.5, 0);
    this.shouts = kind(6, () => this.#makeShout(), this.stepShout);
    this.rocks = kind(5, () => this.#makeRocks(), this.stepRocks);
    this.whirls = kind(1, () => this.#makeWhirl(), this.stepWhirl);
    this.wraths = kind(1, () => this.#makeWrath(), this.stepWrath);
    this.axes = kind(8, () => this.#makeAxe(), this.stepAxe);
    this.tosses = kind(4, () => this.#makeToss(), this.stepToss);
    this.chains = kind(3, () => this.#makeChain(), this.stepChain);
    this.quakes = kind(1, () => this.#makeQuake(), this.stepQuake);
    this.titans = kind(1, () => this.#makeTitan(), this.stepTitan);
    this.shells = kind(1, () => this.#makeShell(), this.stepShell);
    this.elders = kind(3, () => this.#makeElder(), this.stepElder);
  }

  // Lấy rìu ngay trong model: đưa lưới về hệ của xương vũ khí rồi bỏ phần gắn xương, dời gốc về giữa cán.
  #forge(part, skeleton) {
    const g = part.geometry.clone(), bone = skeleton.bones.findIndex((b) => b.name === 'weapon');
    g.applyMatrix4(part.bindMatrix).applyMatrix4(skeleton.boneInverses[bone]).translate(0, -0.35, 0);
    g.deleteAttribute('skinIndex');
    g.deleteAttribute('skinWeight');
    const m = part.material;
    return { geo: g, material: new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, emissiveMap: m.emissiveMap, emissive: m.emissive.clone(), emissiveIntensity: 2.4, color: m.color.clone(), side: THREE.DoubleSide }) };
  }

  #solid(geo, material, scale = 1) {
    const o = new THREE.Mesh(geo, material);
    o.scale.setScalar(scale);
    o.castShadow = true;
    o.frustumCulled = false;
    return o;
  }
  #sheet(geo, u, fs, order = 2, vs = VS_BODY) {
    const o = new THREE.Mesh(geo, fxMaterial(Object.assign(u, { uCalm: CALM }), vs, fs));
    o.renderOrder = order;
    o.frustumCulled = false;
    return o;
  }
  #flat(u, fs, y = 0.06) {
    const o = this.#sheet(FLAT, u, fs, 1, VS_FLAT);
    o.position.y = y;
    return o;
  }
  #spawn(pool, x, z, duration, more) {
    const o = pool.acquire();
    Object.assign(o, { t: 0, dur: duration, out: 0, drip: 0 }, more);
    o.obj.position.set(x, 0, z);
    o.obj.visible = true;
    if (o.u?.uSeed) o.u.uSeed.value = Math.random() * 40;
    if (o.u?.uT) o.u.uT.value = 0;
    return o;
  }
  // Thứ bám theo người: sống tới khi `valid` sai rồi mờ trong `fade` giây. Trả về độ hiện, âm là xong.
  #linger(o, dt, fade) {
    if (o.out || !o.valid()) o.out += dt || 1e-4;
    o.u.uT.value = o.t;
    o.u.uOut.value = clamp01(o.t / 0.12) * (1 - clamp01(o.out / fade));
    return o.out < fade;
  }
  #emit(x, y, z, count, color, color2, more) { this.particles.emit(Object.assign(this.p, { x, y, z, count, color, color2, radius: 0.2, spread: 0.8, speed: 1, up: 1, gravity: 0, drag: 1, size: 0.12, life: 0.6, blend: 'add' }, more)); }

  // ---- Sóng thét
  #makeShout() {
    const u = { uColor: { value: new THREE.Color() }, uK: { value: 0 }, uArc: { value: 7 }, uSeed: { value: 0 }, uR: { value: 1 } }, obj = new THREE.Group();
    const flat = this.#flat(u, FS_SHOUT), wall = this.#sheet(this.tubeGeo, u, FS_WALL, 3);
    obj.add(flat, wall);
    return { obj, u, flat, wall };
  }
  /** `arc` radian quanh `yaw`; bỏ trống là tỏa tròn. `strong` dựng thêm vách sóng cao. */
  shout(x, z, { radius, yaw = 0, arc = 7, color = 0xffb52e, duration = 0.5, strong = false }) {
    const o = this.#spawn(this.shouts, x, z, duration, { r: radius, tall: strong ? 2.6 : 0.9 });
    o.obj.rotation.y = yaw;
    o.flat.scale.set(radius, 1, radius);
    o.u.uColor.value.set(color);
    o.u.uArc.value = arc;
    o.u.uR.value = radius;
    this.stepShout(o);
  }
  stepShout(o) {
    const k = clamp01(o.t / o.dur), r = o.r * Math.max(0.05, 1 - (1 - k) ** 1.7) * 0.96;
    o.u.uK.value = k;
    o.wall.scale.set(r, o.tall * Math.sin(Math.min(1, k * 1.6 + 0.15) * Math.PI * 0.5), r);
    return k >= 1;
  }

  // ---- Đá nhọn: miệng hố tròn hoặc sống đá chạy dọc khe nứt
  #makeRocks() {
    const obj = new THREE.InstancedMesh(this.rockGeo, this.rock, ROCKS);
    obj.castShadow = obj.receiveShadow = true;
    obj.frustumCulled = false;
    return { obj, n: 0, list: Array.from({ length: ROCKS }, () => ({ x: 0, z: 0, yaw: 0, tilt: 0, h: 1, at: 0 })) };
  }
  crater(x, z, { radius }) {
    const o = this.#spawn(this.rocks, x, z, 1.5, { n: Math.min(ROCKS, Math.round(7 + radius * 2.6)) });
    for (let i = 0; i < o.n; i++) {
      const a = (i / o.n) * TAU + Math.random() * 0.3, r = radius * (0.72 + Math.random() * 0.25);
      Object.assign(o.list[i], { x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a, tilt: 0.45 + Math.random() * 0.35, h: (0.45 + Math.random() * 0.5) * Math.min(1.25, 0.45 + radius * 0.16), at: Math.random() * 0.05 });
    }
    this.stepRocks(o);
  }
  ridge(x, z, yaw, { length, width, duration }) {
    const o = this.#spawn(this.rocks, x, z, 1.4 + duration, { n: ROCKS });
    for (let i = 0; i < ROCKS; i++) {
      const s = (i + 0.5) / ROCKS, side = (i % 2 ? 1 : -1) * (0.12 + Math.random() * 0.3) * width, d = s * length, mid = 1 - Math.abs(side) / width;
      Object.assign(o.list[i], { x: Math.sin(yaw) * d + Math.cos(yaw) * side, z: Math.cos(yaw) * d - Math.sin(yaw) * side, yaw: yaw + (side > 0 ? 1 : -1) * (0.7 + Math.random() * 0.5), tilt: 0.25 + Math.random() * 0.4, h: (0.45 + 0.75 * mid * (0.6 + Math.random() * 0.6)) * (0.7 + 0.5 * s), at: s * duration });
    }
    this.stepRocks(o);
  }
  stepRocks(o) {
    const sink = clamp01((o.t - o.dur + 0.5) / 0.5);
    for (let i = 0; i < ROCKS; i++) {
      const r = o.list[i], k = i < o.n ? clamp01((o.t - r.at) / 0.13) : 0;
      if (!k) { o.obj.setMatrixAt(i, ZERO); continue; }
      const up = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; // vọt quá đà rồi lún lại
      E.set(r.tilt, r.yaw, 0, 'YXZ');
      o.obj.setMatrixAt(i, M.compose(P.set(r.x, -2.2 * r.h * (1 - up) - sink * sink * 2 * r.h, r.z), Q.setFromEuler(E), S.set(r.h * 1.15, r.h, r.h * 1.15)));
    }
    o.obj.instanceMatrix.needsUpdate = true;
    return o.t >= o.dur;
  }

  // ---- Lốc rìu
  #makeWhirl() {
    const u = { uColor: { value: new THREE.Color(0xff6a1a) }, uT: { value: 0 }, uOut: { value: 1 }, uSeed: { value: 0 }, uArms: { value: 2 } }, obj = new THREE.Group();
    for (const [y, s, seed] of [[1.25, 1, 0], [0.85, 0.9, 0.37], [0.4, 0.72, 0.7]]) {
      const m = this.#flat({ ...u, uSeed: { value: seed } }, FS_BLADE, y);
      m.scale.set(s, 1, s);
      m.renderOrder = 3;
      obj.add(m);
    }
    const g = new THREE.CylinderGeometry(1, 0.55, 1.9, 40, 6, true).translate(0, 0.95, 0);
    obj.add(this.#sheet(g, u, FS_FUNNEL, 2));
    return { obj, u };
  }
  whirl(target, { radius, valid }) {
    const o = this.#spawn(this.whirls, target.x, target.z, 0, { target, valid });
    o.obj.scale.set(radius, 1, radius);
    this.stepWhirl(o, 0);
  }
  stepWhirl(o, dt) {
    const { target: a } = o, live = this.#linger(o, dt, 0.22);
    o.obj.position.set(a.x, 0, a.z);
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.05;
      const s = o.t * 17, r = o.obj.scale.x * 0.85;
      this.#emit(a.x + Math.sin(s) * r, 0.2, a.z + Math.cos(s) * r, 3, 0x8a7a68, 0x1c1712, { speed: 2, up: 2.4, gravity: 3, size: 0.42, life: 0.7, blend: 'normal' });
      this.#emit(a.x + Math.sin(s) * r, 1.1, a.z + Math.cos(s) * r, 2, 0xffc48a, 0xff4a0a, { speed: 5, gravity: 9, size: 0.09, life: 0.4 });
    }
    return !live;
  }

  // ---- Nộ Thần
  #makeWrath() {
    const u = { uColor: { value: new THREE.Color(0xff3a08) }, uT: { value: 0 }, uOut: { value: 1 } }, obj = new THREE.Group();
    const flame = this.#sheet(this.tubeGeo, u, FS_WRATH, 3), ground = this.#flat(u, FS_EMBER);
    flame.scale.set(0.95, 3.4, 0.95);
    ground.scale.set(2.6, 1, 2.6);
    obj.add(flame, ground);
    return { obj, u };
  }
  wrath(target, { valid }) { this.stepWrath(this.#spawn(this.wraths, target.x, target.z, 0, { target, valid }), 0); }
  stepWrath(o, dt) {
    const { target: a } = o, live = this.#linger(o, dt, 0.4);
    o.obj.position.set(a.x, a.y ?? 0, a.z);
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.07;
      this.#emit(a.x, 0.4, a.z, 3, 0xff8a2a, 0x7a1402, { radius: 0.8, spread: 0.3, speed: 1.4, up: 3, gravity: -1.5, size: 0.13, life: 0.9 });
    }
    return !live;
  }

  // ---- Rìu bay và rìu cắm đất
  #makeAxe() {
    const u = { uColor: { value: new THREE.Color(0xffa050) }, uT: { value: 0 }, uOut: { value: 1 }, uSeed: { value: 0 }, uArms: { value: 2 } }, obj = new THREE.Group();
    const axe = this.#solid(this.forged[0].geo, this.forged[0].material, 1.25), swoosh = this.#flat(u, FS_BLADE, 1.05);
    swoosh.scale.setScalar(1.25);
    swoosh.renderOrder = 3;
    obj.add(axe, swoosh);
    return { obj, u, axe, swoosh };
  }
  axe(at, { valid }) {
    const o = this.#spawn(this.axes, at.x, at.z, 0, { target: at, valid, still: false });
    o.swoosh.visible = true;
    this.stepAxe(o, 0);
  }
  stuck(at, { valid }) {
    const o = this.#spawn(this.axes, at.x, at.z, 0, { target: at, valid, still: true });
    o.swoosh.visible = false;
    o.axe.position.set(0, 0.62, 0);
    o.axe.rotation.set(2.55, at.yaw ?? 0, 0, 'YXZ');
    this.stepAxe(o, 0);
  }
  stepAxe(o, dt) {
    const { target: a, still } = o, live = this.#linger(o, dt, still ? 0.12 : 0.05);
    o.obj.position.set(a.x, 0, a.z);
    if (!still) {
      o.axe.position.set(0, 1.05, 0);
      o.axe.rotation.set(Math.PI / 2, 0, -o.t * 26, 'YXZ');
    }
    if ((o.drip -= dt) <= 0) {
      o.drip = still ? 0.16 : 0.035;
      if (still) this.#emit(a.x, 0.5, a.z, 2, 0xffc48a, 0xff5a10, { radius: 0.35, spread: 0.2, speed: 0.4, up: 1.6, size: 0.1, life: 0.8 });
      else this.#emit(a.x, 1, a.z, 2, 0xffc48a, 0xff4a0a, { radius: 0.5, speed: 1.2, gravity: 5, size: 0.09, life: 0.35 });
    }
    return !live;
  }

  // ---- Vật ném vòng cầu tới một con quái
  #makeToss() {
    const k = new Kit();
    skull(k, mat(0xd8c8a4, 0, 0.7), mat(0xff8a2a, 0, 0.5, 2), [0, 0, 0], 0.2);
    const obj = new THREE.Group(), head = this.#solid(k.build(), makeMaterial(0xff8a2a)), axe = this.#solid(this.forged[0].geo, this.forged[0].material);
    obj.add(head, axe);
    return { obj, head, axe };
  }
  toss(from, to, { duration, kind, color = 0xe8d8b0 }) {
    const o = this.#spawn(this.tosses, from.x, from.z, duration, { fx: from.x, fz: from.z, to, color });
    o.head.visible = kind === 'skull';
    o.axe.visible = kind === 'axe';
    this.stepToss(o, 0);
  }
  stepToss(o, dt) {
    const k = clamp01(o.t / o.dur), x = o.fx + (o.to.x - o.fx) * k, z = o.fz + (o.to.z - o.fz) * k, y = 0.9 + 0.3 * k + 4 * 1.1 * k * (1 - k);
    o.obj.position.set(x, y, z);
    o.obj.rotation.set(o.t * 17, Math.atan2(o.to.x - o.fx, o.to.z - o.fz), 0, 'YXZ');
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.03;
      this.#emit(x, y, z, 2, o.color, 0x3a2410, { speed: 0.6, size: 0.13, life: 0.35 });
    }
    return k >= 1;
  }

  // ---- Xích móc
  #makeChain() {
    this.linkGeo ??= new THREE.TorusGeometry(0.1, 0.034, 5, 9).scale(0.8, 1.55, 1);
    this.iron ??= new THREE.MeshStandardMaterial({ color: 0x8a8078, metalness: 0.75, roughness: 0.42 });
    const links = new THREE.InstancedMesh(this.linkGeo, this.iron, LINKS), obj = new THREE.Group();
    links.castShadow = true;
    links.frustumCulled = false;
    this.hookGeo ??= [0, 1, 2].map((i) => tube([[0, 0, 0], [0, 0.12, 0.34], [0, 0.42, 0.42], [0, 0.62, 0.12]], [0.07, 0.075, 0.055, 0.004], 6, 12).rotateX(Math.PI / 2).rotateZ((i / 3) * TAU));
    const claw = new THREE.Group();
    for (const g of this.hookGeo) claw.add(this.#solid(g, this.iron));
    obj.add(links, claw);
    return { obj, links, claw };
  }
  chain(from, tip, { valid }) { this.stepChain(this.#spawn(this.chains, 0, 0, 0, { from, tip, valid }), 0); }
  stepChain(o) {
    const { from: a, tip: b } = o;
    if (!o.valid()) return true;
    const y = a.yaw ?? 0, sx = a.x + Math.sin(y) * 0.6, sz = a.z + Math.cos(y) * 0.6, dx = b.x - sx, dz = b.z - sz, d = Math.max(0.01, Math.hypot(dx, dz)), yaw = Math.atan2(dx, dz), n = Math.min(LINKS, Math.ceil(d / 0.27));
    for (let i = 0; i < LINKS; i++) {
      if (i >= n) { o.links.setMatrixAt(i, ZERO); continue; }
      const s = i / n, wave = Math.sin(s * 9 - o.t * 38) * 0.13 * Math.sin(s * Math.PI);
      E.set(Math.PI / 2, yaw, i % 2 ? Math.PI / 2 : 0, 'YXZ');
      o.links.setMatrixAt(i, M.compose(P.set(sx + dx * s + Math.cos(yaw) * wave, 1.15 - 0.2 * Math.sin(s * Math.PI) + wave * 0.5, sz + dz * s - Math.sin(yaw) * wave), Q.setFromEuler(E), S.setScalar(1.25)));
    }
    o.links.instanceMatrix.needsUpdate = true;
    o.claw.position.set(b.x, 1.1, b.z);
    o.claw.rotation.set(0, yaw, o.t * 9, 'YXZ');
    return false;
  }

  // ---- Động đất
  #makeQuake() {
    const u = { uColor: { value: new THREE.Color(0xff5a14) }, uT: { value: 0 }, uOut: { value: 1 }, uSeed: { value: 0 }, uR: { value: 1 } }, obj = new THREE.Group();
    obj.add(this.#flat(u, FS_QUAKE, 0.055));
    return { obj, u };
  }
  quake(target, { radius, valid }) {
    const o = this.#spawn(this.quakes, target.x, target.z, 0, { target, valid });
    o.obj.scale.set(radius * 1.08, 1, radius * 1.08);
    o.u.uR.value = radius;
    this.stepQuake(o, 0);
  }
  stepQuake(o, dt) {
    o.obj.position.set(o.target.x, 0, o.target.z);
    return !this.#linger(o, dt, 0.6);
  }

  // ---- Đại phủ của thần núi
  #makeTitan() {
    const u = { uColor: { value: new THREE.Color(0xffa040) }, uK: { value: 0 } }, obj = new THREE.Group();
    const axe = this.#solid(this.forged[1].geo, this.forged[1].material, 4.4), beam = this.#sheet(this.tubeGeo, u, FS_FALL, 3), shade = this.#flat({ uK: { value: 0 } }, FS_SHADE, 0.05);
    beam.scale.set(2.2, 16, 2.2);
    obj.add(axe, beam, shade);
    return { obj, u, axe, beam, shade };
  }
  titan(x, z, { yaw, delay, stay, radius, valid }) {
    const o = this.#spawn(this.titans, x, z, delay + stay, { delay, valid });
    o.obj.rotation.y = yaw;
    o.shade.scale.set(radius, 1, radius);
    this.stepTitan(o, 0);
  }
  stepTitan(o, dt) {
    if (!o.valid()) return true;
    const k = clamp01(o.t / o.delay), hit = o.t - o.delay, rise = clamp01((o.t - o.dur + 0.4) / 0.4), ring = hit > 0 ? Math.exp(-hit * 6) * Math.sin(hit * 55) : 0;
    o.axe.position.set(0, 3.7 + (1 - k * k) * 24 + rise * rise * 16, 0);
    o.axe.rotation.set(Math.PI - 0.22 + ring * 0.07, 0, ring * 0.05);
    o.u.uK.value = k * (1 - clamp01(hit / 0.3)) + rise * 0.8;
    o.shade.material.uniforms.uK.value = k * k * (1 - clamp01(hit / 0.25));
    if (hit > 0 && (o.drip -= dt) <= 0) {
      o.drip = 0.08;
      this.#emit(o.obj.position.x, 0.2, o.obj.position.z, 3, 0xff8a2a, 0x5a1402, { radius: 1.3, spread: 0.3, speed: 0.6, up: 3, gravity: -0.6, size: 0.14, life: 1 });
    }
    return o.t >= o.dur;
  }

  // ---- Da Đồng
  #makeShell() {
    const u = { uColor: { value: new THREE.Color(0xd8812a) }, uT: { value: 0 }, uOut: { value: 1 } }, obj = new THREE.Group();
    const m = this.#sheet(new THREE.CapsuleGeometry(0.95, 1, 8, 28).translate(0, 1.2, 0), u, FS_SHELL, 3);
    m.material.side = THREE.FrontSide;
    obj.add(m);
    return { obj, u };
  }
  shell(target, { valid }) { this.stepShell(this.#spawn(this.shells, target.x, target.z, 0, { target, valid }), 0); }
  stepShell(o, dt) {
    const live = this.#linger(o, dt, 0.18), s = 1 + o.out * 3.5;
    o.obj.position.set(o.target.x, 0, o.target.z);
    o.obj.scale.set(s, s, s);
    return !live;
  }

  // ---- Tổ Tiên: đúng bộ xương của người chơi, khoác giáp quý, trong mờ
  #makeElder() {
    const rig = createRig('barbarian');
    rig.setOutfit({ armor: 3, weapon: 3, ring: null });
    for (const m of [rig.material, ...rig.cloths]) {
      m.transparent = true;
      m.color.set(0x4a86c8).multiplyScalar(1.5);
      m.userData.edge.value.set(ELDER).multiplyScalar(1.6);
    }
    rig.setTint(ELDER);
    rig.setGlow(1.6);
    return { obj: rig.group, rig, anim: { state: 'idle', clip: null, t: 0, speed: 1.2 } };
  }
  elder(e, { valid }) {
    const o = this.#spawn(this.elders, e.x, e.z, 0, { e, valid });
    o.rig.cloth.fresh = true;
    this.stepElder(o, 0);
  }
  stepElder(o, dt) {
    const { e, rig, anim } = o;
    if (o.out || !o.valid()) o.out += dt || 1e-4;
    const k = clamp01(o.t / 0.4) * (1 - clamp01(o.out / 0.4));
    for (const m of rig.cloths) m.opacity = 0.72 * k;
    rig.material.opacity = 0.72 * k;
    rig.group.position.set(e.x, e.y + o.out * 2.5, e.z);
    rig.group.rotation.y = e.yaw;
    rig.group.scale.setScalar(1.12);
    Object.assign(anim, { state: e.state, clip: e.clip, t: e.state === 'spawn' ? 0.5 + 0.5 * clamp01(o.t / 0.5) : e.t });
    rig.update(dt, anim);
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.1;
      this.#emit(e.x, 0.3 + e.y, e.z, 2, 0x9ad4ff, 0x0a3a6a, { radius: 0.5, spread: 0.2, speed: 0.5, up: 1.4, size: 0.14, life: 0.9 });
    }
    return o.out >= 0.4;
  }
}
