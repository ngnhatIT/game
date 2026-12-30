// Hiệu ứng của Thánh Kỵ Sĩ: ấn hào quang, cột sáng, búa, kiếm trời, khiên, cánh, vòm. Chỉ hình ảnh, có pool.
import * as THREE from 'three';
import { Pool } from '../../core/pool.js';
import { Effects } from '../../fx/effects.js';
import { fxMaterial } from '../../fx/particles.js';
import { CALM } from '../../fx/calm.js';
import { Kit, ball, box, cyl, makeMaterial, mat, ring, tube } from '../../entities/models/kit.js';

const TAU = Math.PI * 2, GOLD = 0xffa632;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const val = (value) => ({ value });
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

const GLYPH = /* glsl */`
  float line(float x,float w){ float e=fwidth(x)+1e-4; return smoothstep(w+e,w-e*.2,abs(x)); }
  float glyph(vec2 q, float id){
    vec2 g=q*vec2(3.,4.), i=floor(g), f=fract(g)-.5; float s=0.;
    if (h21(i+id*7.1)>.42) s=max(s, smoothstep(.2,.1,abs(f.x))*step(abs(f.y),.5));
    if (h21(i+id*3.7+9.)>.62) s=max(s, smoothstep(.2,.1,abs(f.y))*step(abs(f.x),.5));
    return s*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }`;

// Ấn thánh dưới chân: tính bằng mét (uR) để nét luôn mảnh dù vòng rộng; giữa để trống cho dễ nhìn trận đánh.
const FS_SIGIL = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade, uR, uSign; varying vec2 vP; ${GLYPH}
  void main(){
    float r=length(vP)*uR, a=atan(vP.y,vP.x), I=0.;
    I+=line(r-uR+.1,.035)*1.1+line(r-uR+.78,.022)*.7;
    float cells=floor(uR*5.), t=a/6.28318*cells+uTime*.22, c=mod(floor(t),cells);
    I+=glyph(vec2((fract(t)-.2)/.6,(r-uR+.68)/.46),c)*.85;
    float b=a-uTime*.14, n=uSign<.5?16.:uSign<1.5?8.:12., w=abs(fract(b/6.28318*n)-.5)*2.;
    I+=line(r-mix(1.05,uSign<.5?1.95:uSign<1.5?2.3:1.75,pow(w,uSign<.5?1.4:uSign<1.5?3.4:.7)),.03)*.9+line(r-.95,.022)*.8;
    float spoke=line(sin((a+uTime*.05)*2.)*r*.5,.016)*step(2.4,r)*step(r,uR-.78); // bốn nan tạo hình thập tự
    float mist=fbm(vP*4.+vec2(uTime*.12,-uTime*.09));
    float wave=exp(-pow((r-fract(uTime*.3)*uR)*2.2,2.))*(1.-fract(uTime*.3))*.13;
    float glow=exp(-abs(r-uR+.1)*2.4)*.13+exp(-r*.9)*.1;
    I=(I*(.6+.6*mist)+spoke*.35+wave+glow)*(.88+.12*sin(uTime*2.));
    I*=smoothstep(uR+.02,uR-.03,r);
    gl_FragColor=vec4(uColor*I*.5*uFade, (.1+.1*smoothstep(uR*.5,uR,r))*smoothstep(uR,uR-.05,r)*uFade);
  }`;

const FS_PULSE = /* glsl */`
  uniform vec3 uColor; uniform float uK, uR; varying vec2 vP; ${GLYPH}
  void main(){
    float r=length(vP)*uR, a=atan(vP.y,vP.x), e=1.-pow(1.-uK,2.4), f=e*uR, x=r-f, cells=floor(uR*4.);
    float n=fbm(vec2(cos(a),sin(a))*3.+uK), rim=exp(-x*x*22.)*(.6+.8*n), tail=smoothstep(-1.6,0.,x)*step(x,0.)*.3*n;
    float t=a/6.28318*cells; float g=glyph(vec2((fract(t)-.2)/.6,(x+.95)/.7),mod(floor(t),cells));
    gl_FragColor=vec4(uColor*(rim+tail+g*.9)*pow(1.-uK,1.2)*smoothstep(uR,uR-.1,r), tail*.4*(1.-uK));
  }`;

// Cột sáng: tấm dựng đứng luôn xoay mặt về camera quanh trục dọc. uJag 1 là tia sét.
const VS_COLUMN = /* glsl */`
  uniform float uW, uH; varying vec2 vUv;
  void main(){ vUv=uv; vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 s=normalize(cross(vec3(0.,1.,0.),cameraPosition-c));
    gl_Position=projectionMatrix*viewMatrix*vec4(c+s*(uv.x-.5)*uW+vec3(0.,uv.y*uH,0.),1.); }`;
const FS_COLUMN = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed, uJag, uW, uH; varying vec2 vUv;
  float bolt(float x,float y,float s,float amp){ return abs(x-(vn(vec2(y*1.1+s,s))-.5)*amp-(vn(vec2(y*4.3,s+9.))-.5)*amp*.35); }
  void main(){
    float x=(vUv.x-.5)*2., y=vUv.y*uH, drop=smoothstep(1.-uK*9.,1.-uK*9.+.12,vUv.y);
    float fade=pow(max(1.-uK,0.),1.3), slim=mix(1.,.35,uK), v=abs(x)/slim;
    float streak=fbm(vec2(x*7.+uSeed,y*.35+uK*5.)), body=smoothstep(1.,.1,v)*(.25+.75*streak), core=exp(-v*v*22.);
    float I=(body*.55+core*.75)*(1.-uJag*.72), top=smoothstep(1.,.45,vUv.y);
    float flick=step(.25,fract(uK*7.3)), d=bolt(x*uW*.5,y,uSeed+floor(uK*7.),1.1), d2=bolt(x*uW*.5,y,uSeed+31.,2.2);
    I+=uJag*(exp(-d*22.)*2.1+exp(-d*4.5)*.45+exp(-d2*26.)*.6)*mix(.45,1.,flick);
    I*=smoothstep(1.,.75,abs(x))*mix(top,1.,uJag*.6)*smoothstep(1.,.9,vUv.y);
    gl_FragColor=vec4((uColor*I+core*core*uColor*uColor*.35)*fade*drop, body*.16*fade*drop*top);
  }`;
const FS_BURST = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), n=vn(vec2(a*6.+uSeed,uSeed)), e=1.-pow(1.-uK,3.);
    float ray=smoothstep(.35+n*.6,.1,r/max(e,.01))*pow(abs(cos(a*6.+uSeed)),5.)*.9;
    float rim=exp(-pow((r-e*.94)*18.,2.)), pool=exp(-r*r*5.);
    gl_FragColor=vec4(uColor*(ray+rim*.8+pool*.55)*pow(1.-uK,1.4)*smoothstep(1.,.94,r), pool*.25*(1.-uK));
  }`;

// Khiên hình diều: k là độ rõ, có thập tự và đường viền.
const FS_SHIELD = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime; varying vec2 vUv;
  float line(float x,float w){ float e=fwidth(x)+1e-4; return smoothstep(w+e,w-e*.2,abs(x)); }
  void main(){
    vec2 p=vec2(abs(vUv.x-.5)*2.,(vUv.y-.5)*2.);
    float w=p.y>.1?.72+.06*p.y:.725*sqrt(max(0.,1.-pow((.1-p.y)/1.04,2.))), top=.82+.12*p.x*p.x;
    float d=max(p.x-w,p.y-top), in1=smoothstep(.015,-.015,d);
    float rim=exp(-pow((d+.05)*22.,2.)), inner=line(d+.16,.012);
    float cr=max(line(p.x,.045)*step(-.62,p.y)*step(p.y,.6),line(p.y-.18,.05)*step(p.x,.5));
    float n=fbm(p*3.+vec2(0.,-uTime*1.4));
    float I=in1*(.14+.22*n)+rim*1.1+inner*.6*in1+cr*.8*in1;
    gl_FragColor=vec4(uColor*I*uK, in1*.2*uK);
  }`;

const FS_CRESCENT = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vP;
  void main(){
    float x=vP.x, y=vP.y, bow=.62-.95*x*x, d=y-bow, taper=smoothstep(1.,.35,abs(x));
    float edge=exp(-d*d*260.)*taper, tail=smoothstep(-1.15,0.,d)*step(d,0.)*taper;
    float n=vn(vec2(x*13.+uSeed,y*2.5+uK*7.));
    float I=edge*1.7+tail*tail*(.2+.7*n)*.75, f=smoothstep(0.,.08,uK)*smoothstep(1.,.75,uK);
    gl_FragColor=vec4(uColor*I*f, tail*.12*f);
  }`;

// Lông cánh: mỗi lông một dải uv riêng; aRow là lớp lông.
const VS_WING = /* glsl */`
  attribute vec2 aRow; uniform float uOpen, uTime; varying vec2 vUv; varying vec2 vR;
  void main(){ vUv=uv; vR=aRow; vec3 p=position; float s=sign(p.x);
    float fold=(1.-uOpen)*1.2+sin(uTime*2.4-abs(p.x)*.7)*.09; float c=cos(fold), q=sin(fold);
    p=vec3(s*(abs(p.x)*c), p.y+sin(uTime*2.4-abs(p.x))*.05*abs(p.x), p.z-abs(p.x)*q);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p*mix(.4,1.,uOpen),1.); }`;
const FS_WING = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uOpen; varying vec2 vUv; varying vec2 vR;
  void main(){
    float x=abs(vUv.x-.5)*2., y=vUv.y, w=smoothstep(0.,.12,y)*sqrt(max(0.,1.-pow(y,3.))), d=x-w;
    float in1=smoothstep(.04,-.06,d), rib=exp(-x*x*120.)*smoothstep(1.,.2,y), barb=.6+.4*sin((y*34.-x*7.));
    float edge=exp(-pow((d+.09)*13.,2.))*in1, shine=.75+.25*sin(uTime*3.+vR.y*2.-y*4.);
    float I=in1*(.16+.18*barb*(1.-y*.5))+edge*.75+rib*.5;
    gl_FragColor=vec4(uColor*mix(1.,.72,vR.x)*I*shine*uOpen, in1*.4*uOpen);
  }`;

// Vòm: viền sáng khi nhìn xiên, vân kính màu nhà thờ chạy theo kinh tuyến.
const VS_DOME = 'varying vec3 vN; varying vec3 vO; varying vec3 vV; void main(){ vO=position; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }';
const FS_DOME = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade, uRise; varying vec3 vN; varying vec3 vO; varying vec3 vV;
  float line(float x,float w){ float e=fwidth(x)+1e-4; return smoothstep(w+e,w-e*.2,abs(x)); }
  void main(){
    float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.4), h=vO.y, a=atan(vO.z,vO.x)/6.28318;
    float m=abs(fract(a*12.)-.5), arch=line(m-.5*sqrt(max(0.,1.-pow(clamp(h/.82,0.,1.),2.))),.012);
    float band=line(h-.82,.006)+line(h-.06,.006), n=fbm(vec2(a*20.,h*4.-uTime*.5));
    float up=smoothstep(uRise+.03,uRise-.03,h), front=exp(-pow((h-uRise)*22.,2.))*step(uRise,.99);
    float I=f*.55+arch*.38+band*.38+n*n*.07+front;
    gl_FragColor=vec4(uColor*I*up*uFade, (f*.14+.03)*up*uFade);
  }`;

const LIGHT = mat(0x5a3a10, 0, 0.4, 1), GILT = mat(0xd9962e, 0.85, 0.3, 0.12), PEARL = mat(0xe6d9bd, 0.15, 0.4, 0.1);

function hammerGeo() {
  const k = new Kit();
  k.add(tube([[0, -0.75, 0], [0, 0, 0], [0, 0.4, 0]], [0.05, 0.04, 0.05], 7), GILT);
  k.add(box(0.36, 0.34, 0.6), PEARL, [0, 0.5, 0]);
  for (const s of [-1, 1]) {
    k.add(cyl(0.27, 0.2, 0.18, 8), GILT, [0, 0.5, s * 0.36], [s * Math.PI / 2, 0, 0], 1, true);
    k.add(cyl(0.2, 0.2, 0.03, 8), LIGHT, [0, 0.5, s * 0.46], [Math.PI / 2, 0, 0]);
    k.add(box(0.02, 0.2, 0.34), LIGHT, [s * 0.185, 0.5, 0]);
  }
  k.add(ball(0.08, 8, 6), GILT, [0, -0.8, 0]);
  k.add(tube([[0, 0.66, 0], [0, 0.8, 0], [0, 0.98, 0]], [0.09, 0.05, 0.002], 6), GILT);
  return k.build();
}

// Kiếm trời: mũi ở gốc tọa độ, dài chừng 6,4 mét.
function swordGeo() {
  const k = new Kit();
  const edge = (w, t, m, z) => k.add(tube([[0, 0, 0], [0, 0.7, 0], [0, 4.2, 0]], [0.002, w, w * 1.12], 4, 6), m, [0, z, 0], [0, 0, 0], [1, 1, t], true);
  edge(0.36, 0.3, PEARL, 0);
  k.add(box(0.1, 3.3, 0.26), LIGHT, [0, 2.4, 0]);
  k.add(tube([[-1.15, 4.65, 0], [-0.6, 4.3, 0], [0, 4.25, 0], [0.6, 4.3, 0], [1.15, 4.65, 0]], [0.05, 0.13, 0.2, 0.13, 0.05], 7, 18), GILT);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.add(tube([[s * 0.25, 4.35 + i * 0.05, 0], [s * (0.7 + i * 0.12), 4.65 + i * 0.16, 0], [s * (0.95 + i * 0.1), 5.1 + i * 0.22, 0]], [0.07, 0.1, 0.004], 5, 6), GILT, [0, 0, 0], [0, 0, 0], [1, 1, 0.5]);
  k.add(ring(0.36, 0.05, 20), GILT, [0, 4.35, 0]);
  k.add(ball(0.2, 10, 8), LIGHT, [0, 4.35, 0]);
  k.add(cyl(0.1, 0.1, 1.2, 8), mat(0x4a1410, 0, 0.7), [0, 5.1, 0]);
  k.add(ball(0.2, 10, 8), GILT, [0, 5.8, 0]);
  return k.build();
}

function shieldGeo() {
  const k = new Kit();
  k.add(cyl(0.5, 0.42, 0.07, 6), PEARL, [0, 0, 0], [0, 0, 0], 1, true);
  k.add(ring(0.47, 0.045, 24), GILT, [0, 0, 0], [Math.PI / 2, 0, 0]);
  k.add(box(0.1, 0.1, 0.8), LIGHT, [0, 0.02, 0]);
  k.add(box(0.8, 0.1, 0.1), LIGHT, [0, 0.02, 0]);
  return k.build();
}

function wingGeo() {
  const pos = [], uv = [], row = [], idx = [];
  for (const s of [-1, 1]) for (const [r, count, l0, l1, w] of [[0, 9, 2.7, 1.2, 0.3], [0.5, 7, 1.7, 0.8, 0.27], [1, 5, 0.95, 0.5, 0.24]]) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), a = 1.25 - t * 2.15, l = l0 + (l1 - l0) * t, bx = 0.14 + (1 - t) * 0.42, by = (1 - t) * 0.38, dx = Math.cos(a), dy = Math.sin(a), at = pos.length / 3, z = -r * 0.05 - i * 0.004;
      for (const [u, v] of [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1]]) {
        const side = (u - 0.5) * w, bend = v * v * 0.22 * l; // ngọn lông trĩu xuống
        pos.push(s * (bx + dx * l * v - dy * side), by + dy * l * v + dx * side - bend * 0.5, z - v * 0.12);
        uv.push(u, v); row.push(r, i);
      }
      idx.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4, at + 3, at + 5, at + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aRow', new THREE.Float32BufferAttribute(row, 2));
  g.setIndex(idx);
  return g;
}

const MOTE = { count: 1, y: 0.8, color: GOLD, color2: 0x3a1c04, speed: 0.6, spread: 1, up: 0.4, gravity: -0.3, drag: 1, size: 0.17, life: 0.45, radius: 0.16, blend: 'add' };

export class HolyFx {
  constructor(game, scene) {
    Object.assign(this, { game, scene, particles: game.particles, map: game.dungeon, uTime: val(0), p: { x: 0, y: 0, z: 0, dir: [0, 1, 0] }, kinds: [] });
    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make.call(this); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = step;
      // Tạo sẵn để postfx.warm() vẽ thử được hết trước khi vào trận.
      for (let i = 0; i < n; i++) pool.acquire();
      while (pool.active.length) pool.release(pool.active[0]);
      this.kinds.push(pool);
      return pool;
    };
    this.quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.plate = new THREE.PlaneGeometry(1, 1.3);
    this.geo = { hammer: hammerGeo(), sword: swordGeo(), shield: shieldGeo(), wing: wingGeo(), dome: new THREE.SphereGeometry(1, 40, 16, 0, TAU, 0, Math.PI / 2) };
    this.sigils = kind(2, this.makeSigil, this.stepSigil);
    this.pulses = kind(5, this.makePulse, this.stepPulse);
    this.pillars = kind(14, this.makePillar, this.stepPillar);
    this.flashes = kind(2, this.makeFlash, this.stepFlash);
    this.rings = kind(1, this.makePlates, this.stepPlates);
    this.crescents = kind(6, this.makeCrescent, this.stepCrescent);
    this.hammers = kind(8, () => this.makeFlyer(this.geo.hammer), this.stepHammer);
    this.discs = kind(1, () => this.makeFlyer(this.geo.shield), this.stepDisc);
    this.swords = kind(3, this.makeSword, this.stepSword);
    this.pairs = kind(1, this.makeWings, this.stepWings);
    this.domes = kind(1, this.makeDome, this.stepDome);
  }

  // Các vùng chung hệ tọa độ: sang vùng khác thì dọn hết, kể cả khi hiệu ứng mới sinh ngay lúc vừa tới nơi.
  sweep() {
    if (this.map === this.game.dungeon) return;
    this.map = this.game.dungeon;
    this.clear();
  }

  spawn(pool, duration, own) {
    this.sweep();
    return Object.assign(Effects.prototype.spawn.call(this, pool, duration), { target: null, valid: null, out: 0, drip: 0 }, own);
  }

  update(dt, time) { this.sweep(); Effects.prototype.update.call(this, dt, time); }
  clear() {
    for (const pool of this.kinds) for (const o of pool.active) o.target = o.valid = null;
    Effects.prototype.clear.call(this);
  }

  flat(fs, extra) { return Effects.prototype.flat.call(this, fs, extra); }

  /** Độ rõ 0..1 của hiệu ứng sống theo `valid`; null là đã tan hết. */
  life(o, dt, rise, fall) {
    if (o.out || o.t >= o.dur || (o.valid && !o.valid())) o.out += dt;
    if (o.out >= fall) { o.target = o.valid = null; return null; }
    return Math.min(clamp01(o.t / rise), 1 - o.out / fall);
  }

  mote(x, y, z, color, more) {
    const p = Object.assign(this.p, MOTE, more);
    p.x = x; p.y = y; p.z = z; p.color = color;
    this.particles.emit(p);
  }

  // ---- Ấn hào quang
  makeSigil() {
    const { mesh, u } = this.flat(FS_SIGIL, { uFade: val(0), uR: val(7), uSign: val(0) });
    mesh.position.y = 0.055;
    return { obj: mesh, u };
  }

  sigil(target, { radius = 7, color = GOLD, kind = 0, valid = null, duration = Infinity } = {}) {
    const o = this.spawn(this.sigils, duration, { target, valid, r: radius, color });
    o.u.uColor.value.set(color); o.u.uR.value = radius; o.u.uSign.value = kind;
    o.obj.position.x = target.x; o.obj.position.z = target.z;
    this.stepSigil(o, 0);
  }

  stepSigil(o, dt) {
    const k = this.life(o, dt, 0.35, 0.3), { target: a } = o;
    if (k === null) return true;
    o.u.uFade.value = k;
    o.obj.position.x = a.x; o.obj.position.z = a.z;
    o.obj.scale.set(o.r * (0.6 + 0.4 * k), 1, o.r * (0.6 + 0.4 * k));
    for (o.drip += dt * 9; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = o.r * (0.35 + 0.63 * Math.random());
      this.mote(a.x + Math.cos(t) * d, 0.1, a.z + Math.sin(t) * d, o.color, { speed: 0.2, up: 1.3, size: 0.1, life: 1.1 });
    }
    return false;
  }

  // ---- Sóng tỏa
  makePulse() {
    const { mesh, u } = this.flat(FS_PULSE, { uK: val(0), uR: val(5) });
    mesh.position.y = 0.07;
    return { obj: mesh, u };
  }

  pulse(x, z, { radius = 5, color = GOLD, duration = 0.65 } = {}) {
    const o = this.spawn(this.pulses, duration);
    o.obj.position.x = x; o.obj.position.z = z;
    o.obj.scale.set(radius, 1, radius);
    o.u.uColor.value.set(color); o.u.uR.value = radius; o.u.uK.value = 0;
  }

  stepPulse(o) { return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1; }

  // ---- Cột sáng và tia sét
  makePillar() {
    const obj = new THREE.Group(), { mesh, u } = this.flat(FS_BURST, { uK: val(0), uSeed: val(0) });
    const cu = { uK: u.uK, uSeed: u.uSeed, uColor: u.uColor, uJag: val(0), uW: val(2), uH: val(9), uCalm: CALM }, column = new THREE.Mesh(this.quad, fxMaterial(cu, VS_COLUMN, FS_COLUMN));
    column.frustumCulled = false;
    column.renderOrder = 4;
    obj.add(mesh, column);
    return { obj, mesh, u, cu };
  }

  pillar(x, z, { radius = 2, color = GOLD, jag = 0, duration = 0.65 } = {}) {
    const o = this.spawn(this.pillars, duration, { r: radius, color });
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius * 1.15, 1, radius * 1.15);
    o.u.uColor.value.set(color); o.u.uSeed.value = Math.random() * 40; o.u.uK.value = 0;
    o.cu.uJag.value = jag; o.cu.uW.value = jag ? 3.4 : radius * 1.5; o.cu.uH.value = jag ? 11 : 6 + radius * 1.6;
  }

  stepPillar(o, dt) {
    const k = o.u.uK.value = clamp01(o.t / o.dur), { x, z } = o.obj.position;
    if (k < 0.5) for (o.drip += dt * 26 * o.r; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = o.r * 0.7 * Math.sqrt(Math.random());
      this.mote(x + Math.cos(t) * d, 0.2, z + Math.sin(t) * d, o.color, { speed: 0.4, up: 3.6, size: 0.12, life: 0.7 });
    }
    return k >= 1;
  }

  // ---- Khiên lóe trước mặt lúc nện
  makeFlash() {
    const u = { uK: val(0), uTime: this.uTime, uColor: { value: new THREE.Color(GOLD) }, uCalm: CALM }, obj = new THREE.Mesh(this.plate, fxMaterial(u, VS, FS_SHIELD));
    obj.renderOrder = 4;
    return { obj, u };
  }

  bash(x, z, yaw, { radius = 2, duration = 0.32 } = {}) {
    const o = this.spawn(this.flashes, duration, { x, z, r: radius, yaw });
    o.obj.rotation.set(-0.25, yaw, 0, 'YXZ');
    this.stepFlash(o);
  }

  stepFlash(o) {
    const k = clamp01(o.t / o.dur), e = 1 - (1 - k) ** 3;
    o.obj.position.set(o.x + Math.sin(o.yaw) * e * 0.9, 1.25, o.z + Math.cos(o.yaw) * e * 0.9);
    o.obj.scale.setScalar(o.r * (0.55 + 0.6 * e));
    o.u.uK.value = (1 - k) ** 1.4;
    return k >= 1;
  }

  // ---- Vành khiên quanh người: lá chắn của lớp
  makePlates() {
    const obj = new THREE.Group(), u = { uK: val(0), uTime: this.uTime, uColor: { value: new THREE.Color(GOLD) }, uCalm: CALM }, m = fxMaterial(u, VS, FS_SHIELD);
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(this.plate, m), a = (i / 4) * TAU;
      s.position.set(Math.sin(a) * 1.15, 1.05, Math.cos(a) * 1.15);
      s.rotation.y = a;
      s.scale.setScalar(0.95);
      s.renderOrder = 4;
      obj.add(s);
    }
    return { obj, u };
  }

  plates(target, { valid = null, duration = Infinity } = {}) { this.stepPlates(this.spawn(this.rings, duration, { target, valid }), 0); }

  stepPlates(o, dt) {
    const k = this.life(o, dt, 0.25, 0.25), { target: a } = o;
    if (k === null) return true;
    o.obj.position.set(a.x, 0, a.z);
    o.obj.rotation.y = o.t * 1.7;
    o.obj.scale.setScalar(o.out ? 1 + (1 - k) * 0.6 : 0.6 + 0.4 * k);
    o.u.uK.value = k * 0.75;
    return false;
  }

  // ---- Lưỡi sáng bay thẳng
  makeCrescent() {
    const { mesh, u } = this.flat(FS_CRESCENT, { uK: val(0), uSeed: val(0) });
    mesh.position.y = 0.9;
    mesh.renderOrder = 4;
    return { obj: mesh, u };
  }

  crescent(x, z, yaw, { width = 3, length = 8, duration = 0.35, color = GOLD } = {}) {
    const o = this.spawn(this.crescents, Math.max(duration, 0.05), { x, z, yaw, length, color });
    o.obj.rotation.y = yaw;
    o.obj.scale.set(width * 0.62, 1, width * 0.7);
    o.u.uColor.value.set(color); o.u.uSeed.value = Math.random() * 40;
    this.stepCrescent(o, 0);
  }

  stepCrescent(o, dt) {
    const k = o.u.uK.value = clamp01(o.t / o.dur), d = k * o.length, x = o.x + Math.sin(o.yaw) * d, z = o.z + Math.cos(o.yaw) * d;
    o.obj.position.x = x; o.obj.position.z = z;
    for (o.drip += dt * 60; o.drip >= 1; o.drip--) this.mote(x, 0.8, z, o.color, { radius: 0.9, size: 0.11 });
    return k >= 1;
  }

  // ---- Vật bay bám theo điểm `at` do chiêu dời: búa và khiên
  makeFlyer(geo) {
    const m = makeMaterial(0xffb040), obj = new THREE.Group(), body = new THREE.Mesh(geo, m), { mesh, u } = this.flat(FS_BURST, { uK: val(0.25), uSeed: val(1) });
    m.userData.u.uGlow.value = 2.2;
    u.uColor.value.set(GOLD).multiplyScalar(0.55);
    body.position.y = 1;
    mesh.scale.set(1.2, 1, 1.2);
    obj.add(body, mesh);
    return { obj, body };
  }

  hammer(at, { valid = null, duration = Infinity } = {}) { this.stepHammer(this.spawn(this.hammers, duration, { target: at, valid }), 0); }
  disc(at, { valid = null, duration = Infinity } = {}) { this.stepDisc(this.spawn(this.discs, duration, { target: at, valid }), 0); }

  stepHammer(o, dt) {
    const k = this.life(o, dt, 0.12, 0.18), { target: a, body } = o;
    if (k === null) return true;
    o.obj.position.set(a.x, 0, a.z);
    body.rotation.set(Math.PI / 2, 0, -o.t * 17);
    body.scale.setScalar(Math.max(0.01, k * 1.15));
    for (o.drip += dt * 55; o.drip >= 1; o.drip--) this.mote(a.x, 1, a.z, GOLD, { size: 0.24, life: 0.5, speed: 0.3 });
    return false;
  }

  stepDisc(o, dt) {
    const k = this.life(o, dt, 0.08, 0.12), { target: a, body } = o;
    if (k === null) return true;
    o.obj.position.set(a.x, 0, a.z);
    body.rotation.set(0.25, o.t * 22, 0);
    body.scale.setScalar(Math.max(0.01, k * 1.25));
    for (o.drip += dt * 80; o.drip >= 1; o.drip--) this.mote(a.x, 1, a.z, GOLD, { size: 0.2, life: 0.4 });
    return false;
  }

  // ---- Kiếm trời
  makeSword() {
    const obj = new THREE.Group(), m = makeMaterial(0xffb040), body = new THREE.Mesh(this.geo.sword, m), { mesh, u } = this.flat(FS_SIGIL, { uFade: val(0), uR: val(4.5), uSign: val(1) });
    u.uColor.value.set(GOLD);
    m.userData.u.uGlow.value = 1.7;
    body.frustumCulled = false;
    obj.add(body, mesh);
    return { obj, body, mesh, u };
  }

  sword(x, z, { fall = 0.55, duration = 5.5, radius = 4.5 } = {}) {
    const o = this.spawn(this.swords, duration, { fall, r: radius });
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius, 1, radius);
    o.u.uR.value = radius;
    o.body.rotation.set(0.1, 0.785, 0.07); // bản kiếm quay mặt về camera
    this.stepSword(o, 0);
  }

  stepSword(o, dt) {
    const k = this.life(o, dt, 0.2, 0.45), { x, z } = o.obj.position;
    if (k === null) return true;
    const f = clamp01(o.t / o.fall), jolt = o.t > o.fall ? Math.exp(-(o.t - o.fall) * 9) * Math.sin((o.t - o.fall) * 60) * 0.05 : 0;
    o.body.position.y = 20 * (1 - f * f) - 0.75;
    o.body.rotation.z = 0.07 + jolt;
    o.body.scale.setScalar(o.out ? Math.max(0.01, k) : 1);
    o.u.uFade.value = k;
    for (o.drip += dt * (f < 1 ? 70 : 16); o.drip >= 1; o.drip--) this.mote(x, f < 1 ? o.body.position.y + 1 : Math.random() * 4, z, GOLD, { radius: 0.4, size: f < 1 ? 0.3 : 0.12, life: 0.7 });
    return false;
  }

  // ---- Đôi cánh Sứ Giả
  makeWings() {
    const obj = new THREE.Group(), u = { uTime: this.uTime, uOpen: val(0), uColor: { value: new THREE.Color(GOLD) } }, mesh = new THREE.Mesh(this.geo.wing, fxMaterial(u, VS_WING, FS_WING));
    mesh.position.set(0, 1.62, -0.34);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    obj.add(mesh);
    return { obj, u };
  }

  wings(target, { valid = null, duration = Infinity } = {}) { this.stepWings(this.spawn(this.pairs, duration, { target, valid }), 0); }

  stepWings(o, dt) {
    const k = this.life(o, dt, 0.4, 0.35), { target: a } = o;
    if (k === null) return true;
    o.u.uOpen.value = 1 - (1 - k) ** 3;
    o.obj.position.set(a.x, a.y ?? 0, a.z);
    o.obj.rotation.y = a.yaw;
    for (o.drip += dt * 14; o.drip >= 1; o.drip--) {
      const s = Math.random() < 0.5 ? -1 : 1, w = 0.5 + Math.random() * 1.8, c = Math.cos(a.yaw), n = Math.sin(a.yaw);
      this.mote(a.x + c * s * w - n * 0.4, 1.4 + Math.random(), a.z - n * s * w - c * 0.4, GOLD, { up: -0.4, gravity: 0.6, size: 0.1, life: 0.9 });
    }
    return false;
  }

  // ---- Vòm Cứu Rỗi
  makeDome() {
    const obj = new THREE.Group(), u = { uTime: this.uTime, uFade: val(0), uRise: val(0), uColor: { value: new THREE.Color(0xffb65a) }, uCalm: CALM }, shell = new THREE.Mesh(this.geo.dome, fxMaterial(u, VS_DOME, FS_DOME));
    const { mesh, u: gu } = this.flat(FS_SIGIL, { uFade: u.uFade, uR: val(5.5), uSign: val(1) });
    gu.uColor.value.set(GOLD);
    shell.renderOrder = 4;
    obj.add(mesh, shell);
    return { obj, u, gu, mesh, shell };
  }

  dome(target, { radius = 5.5, valid = null, duration = Infinity } = {}) {
    const o = this.spawn(this.domes, duration, { target, valid, r: radius });
    o.mesh.scale.set(radius, 1, radius);
    o.shell.scale.set(radius, radius * 0.72, radius);
    o.gu.uR.value = radius;
    this.stepDome(o, 0);
  }

  stepDome(o, dt) {
    const k = this.life(o, dt, 0.3, 0.3), { target: a } = o;
    if (k === null) return true;
    o.u.uFade.value = k;
    o.u.uRise.value = clamp01(o.t / 0.5) * 1.05;
    o.obj.position.set(a.x, 0, a.z);
    for (o.drip += dt * 16; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = o.r * Math.sqrt(Math.random()) * 0.95;
      this.mote(a.x + Math.cos(t) * d, 0.1, a.z + Math.sin(t) * d, GOLD, { up: 1.8, size: 0.11, life: 1.2 });
    }
    return false;
  }
}
