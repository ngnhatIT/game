import * as THREE from 'three';
import { Pool } from '../core/pool.js';
import { NOISE, fxMaterial } from './particles.js';
import { CALM, note, settle, soften } from './calm.js';
import { createComet } from './visuals.js';
import { Kit, makeMaterial, mat, tube } from '../entities/models/kit.js';

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Decal nằm trên đất, vP là tọa độ cục bộ [-1,1] nhân uExt.
const VS_FLAT = /* glsl */`
  uniform vec2 uExt; varying vec2 vP;
  void main(){ vP=position.xz*uExt; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

const FS_TELEGRAPH = /* glsl */`
  uniform vec3 uColor; uniform vec4 uShape; uniform float uType, uK, uFade, uFlash, uFill, uTime; varying vec2 vP;
  void main(){
    vec2 p=vP; float d, f, unit, r=length(p);
    if (uType < .5) { d=r-uShape.x; f=r/uShape.x; unit=uShape.x; }
    else if (uType < 1.5) {
      vec2 q=vec2(abs(p.x),p.y), c=vec2(sin(uShape.y),cos(uShape.y));
      float m=length(q-c*clamp(dot(q,c),0.,uShape.x));
      d=max(r-uShape.x, m*sign(c.y*q.x-c.x*q.y)); f=r/uShape.x; unit=uShape.x; }
    else if (uType < 2.5) { vec2 q=abs(p)-uShape.xy*.5; d=length(max(q,0.))+min(max(q.x,q.y),0.); f=p.y/uShape.y+.5; unit=uShape.y; }
    else { float mid=(uShape.x+uShape.y)*.5, h=(uShape.y-uShape.x)*.5; d=abs(r-mid)-h; f=(r-uShape.x)/(uShape.y-uShape.x); unit=h*2.; }
    float aa=fwidth(d)+.001, in1=smoothstep(aa,-aa,d);
    float thin=uType < 1.5 ? 9. : uType < 2.5 ? uShape.x : unit, w=min(.065,.08*thin); // vệt mảnh thì viền cũng mảnh, không thì hai viền dính thành thanh đặc
    float edge=smoothstep(w+aa,w-aa,abs(d+w)), glow=exp(-abs(d+w)*5.)*.4*min(1.,thin);
    float filled=in1*smoothstep(aa/unit,-aa/unit,f-uK);
    float crest=max(0.,uK-f)*unit, front=in1*exp(-crest*3.2)*step(f,uK)*(uK < .995 ? 1. : 0.);
    // Viền và mặt sóng nói chỗ nguy; lõi pha màu chứ không cộng sáng, chia theo số vùng đang chồng nhau nên không bao giờ đặc. Vùng quét cả bãi thì lõi gần như trong.
    float n=fbm(p*1.3+uTime*.35), wide=smoothstep(5.,11.,uType > 2.5 ? uShape.y : uType < 1.5 ? uShape.x : 0.);
    float core=(in1*.07+filled*(.1+.08*n))*mix(1.,.38,wide)*uFill+in1*uFlash*exp(d*1.3)*.4*uFill;
    float beat=.88+.12*sin(uTime*14.), I=(edge*2.+glow*.35+front*mix(.42*uFill,.55,wide))*beat+core*.9+edge*uFlash;
    float safe=uType > 2.5 ? step(r,uShape.x)*exp((r-uShape.x)*1.8)*.3*wide*step(2.5,uShape.x) : 0.; // vành lớn: ruột an toàn viền xanh, chạy vào đó
    gl_FragColor=vec4((uColor*I+(edge*.07+front*front*.1)*uColor.r+vec3(.12,1.,.62)*safe)*uFade, (core+edge*.6)*uFade); // viền che hẳn các vòng khác nằm dưới, lõi chỉ nhuộm
  }`;

const FS_SHOCK = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), k=1.-pow(max(1.-uK,0.),2.6);
    float n=fbm(vec2(cos(a),sin(a))*3.+uSeed), wob=(n-.5)*.13;
    float x=(r+wob)-k*.93, fade=pow(max(1.-uK,0.),1.3);
    float rim=exp(-x*x*1500.)+.18*exp(-abs(x)*20.);
    float wake=smoothstep(-.6,0.,x)*step(x,0.)*pow(fbm(vec2(a*5.,r*5.-k*4.)+uSeed),2.)*1.5;
    vec2 q=vP*4.5+uSeed; float cr=1.-abs(fbm(q)*2.-1.);
    float cracks=smoothstep(.93,1.,cr)*step(r,k)*smoothstep(1.,.2,r)*1.1;
    float m=smoothstep(1.,.94,r);
    gl_FragColor=vec4((uColor*(rim*1.25+wake+cracks))*fade*m, wake*.25*fade*m);
  }`;

const FS_WALL = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vUv;
  void main(){
    float n=fbm(vec2(vUv.x*42.,vUv.y*2.5-uK*5.)+uSeed);
    float I=pow(max(1.-vUv.y,0.),2.)*smoothstep(.25,.75,n+.25*(1.-vUv.y))*pow(max(1.-uK,0.),1.5);
    gl_FragColor=vec4(uColor*I*1.7,0.);
  }`;

// uv.x chạy theo cung (phải sang trái, cùng chiều vung), uv.y từ trong ra mép.
const VS_SLASH = /* glsl */`
  uniform float uR, uArc; varying vec2 vUv;
  void main(){
    vUv=uv; float a=(uv.x-.5)*uArc, w=mix(uR*.38,uR,uv.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*w, .95+sin(uv.x*3.14)*.12+(uv.x-.5)*uv.y*(uArc > 5. ? 0. : -.35), cos(a)*w, 1.);
  }`;
const FS_SLASH = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vUv;
  void main(){
    float head=(1.-pow(max(1.-uK,0.),2.2))*1.25, b=head-vUv.x, v=vUv.y;
    float tail=smoothstep(0.,.03,b)*smoothstep(.95,.05,b)*smoothstep(0.,.12,vUv.x)*smoothstep(1.,.9,vUv.x);
    float s=vn(vec2(vUv.x*5.-uK*3.,v*26.)+uSeed)*.6+vn(vec2(vUv.x*11.,v*70.)+uSeed)*.4;
    float body=smoothstep(.05,.85,v)*smoothstep(1.,.93,v)*smoothstep(.25,.8,s+v*.28);
    float edge=exp(-pow((v-.92)*26.,2.));
    float fade=smoothstep(1.,.55,uK);
    gl_FragColor=vec4((uColor*(body*.9+edge*1.7))*tail*fade, body*tail*fade*.18);
  }`;

const VS_BEAM = /* glsl */`
  uniform vec3 uFrom, uTo; uniform float uTime, uFade, uWide; varying vec2 vUv; varying float vS, vPulse;
  vec3 path(float t, float s){
    vec3 d=uTo-uFrom; float L=length(d)+.001; vec3 side=normalize(cross(d,vec3(0.,1.,0.))+vec3(.0001,0.,0.));
    float env=sin(t*3.14159), ph=t*L*1.5-uTime*7.+s*1.571;
    return uFrom+d*t+vec3(0.,1.,0.)*env*(.35+L*.07)+side*env*sin(uTime*2.3+s*2.)*.3
      +(side*cos(ph)+vec3(0.,1.,0.)*sin(ph))*(.2+.08*sin(uTime*5.+s*3.))*uWide*env*(s<.5?.2:1.);
  }
  void main(){
    float t=uv.x, s=floor(position.z+.5); vUv=uv; vS=s;
    vec3 p=path(t,s), q=path(t+.02,s);
    vec3 w=normalize(cross(q-p, cameraPosition-p));
    vPulse=pow(.5+.5*sin(t*11.-uTime*14.+s*1.7),4.); // cục máu phình lên, chạy về phía người hút
    float width=(s<.5?.24+.3*vPulse:.09+.08*vPulse)*uWide*uFade*(.3+.7*smoothstep(0.,.08,t)*(1.-smoothstep(.92,1.,t)));
    gl_Position=projectionMatrix*viewMatrix*vec4(p+w*(uv.y-.5)*2.*width,1.);
  }`;
const FS_BEAM = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade; varying vec2 vUv; varying float vS, vPulse;
  void main(){
    float v=abs(vUv.y-.5)*2., n=fbm(vec2(vUv.x*9.-uTime*4.5+vS*7.,vUv.y*3.));
    float core=exp(-v*v*20.), body=smoothstep(1.,0.,v)*smoothstep(.2,.7,n+.2);
    float clot=vPulse*exp(-v*v*6.);
    gl_FragColor=vec4(uColor*(body*.4+core*.75+clot*.8)*uFade, (body*.6+core*.3)*uFade);
  }`;

const FS_GROUNDFIRE = /* glsl */`
  uniform vec3 uColor; uniform float uK, uT, uTime; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x);
    if (uT < 0.) { // chờ rơi: vòng khép dần báo điểm chạm
      float ringO=exp(-pow((r-.92)*38.,2.)), ringC=exp(-pow((r-mix(1.,.06,uK))*26.,2.));
      float tick=step(.55,fract(a*12./6.2832+uTime*.15))*smoothstep(.03,.0,abs(r-.82));
      float heat=pow(uK,3.)*smoothstep(.9,0.,r)*(.4+fbm(vP*3.-uTime));
      gl_FragColor=vec4(uColor*(ringO*.26+ringC*.3*uK+tick*.18+heat*.55), smoothstep(1.,.2,r)*.45*uK);
      return;
    }
    float n=fbm(vP*4.+7.), edge=smoothstep(1.,.45,r+(n-.5)*.55);
    float cr=1.-abs(fbm(vP*5.+3.)*2.-1.), cool=exp(-uT*1.7);
    float lava=smoothstep(.8,1.,cr)*edge*cool*3.2+edge*exp(-uT*9.)*1.5*(.4+n);
    gl_FragColor=vec4(uColor*lava+uColor*pow(lava,2.)*.05, edge*.72*smoothstep(2.4,1.3,uT));
  }`;

const VS_FIRE = /* glsl */`${NOISE}
  uniform float uT, uTime; varying vec3 vN; varying vec3 vQ;
  void main(){
    vQ=normalize(position); float n=vn(vQ.xy*3.+vQ.z*2.+uT*3.)+.5*vn(vQ.zy*7.-uT*4.);
    vN=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(.72+n*.42),1.);
  }`;
const FS_FIRE = /* glsl */`
  uniform vec3 uColor; uniform float uT, uTime; varying vec3 vN; varying vec3 vQ;
  void main(){
    float n=fbm(vQ.xy*3.5+vQ.z*3.+vec2(0.,-uT*2.5)), f=abs(vN.z);
    float heat=(1.-uT)*.75+(n-.5)*2.1+(f-.6)*.35, a=smoothstep(uT*1.5-.15,uT*1.5+.1,n+f*.3)*smoothstep(0.,.35,f);
    vec3 col=mix(vec3(.03,.024,.024),uColor*1.2,smoothstep(.05,.95,heat));
    col+=uColor*vec3(.35,1.6,.9)*smoothstep(.75,1.3,heat);
    gl_FragColor=vec4(col*a,a*smoothstep(1.,.6,uT));
  }`;

const FS_AURA = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vP;
  float glyph(vec2 q, float id){ // chữ rune từ lưới 3x4 nét ngẫu nhiên
    vec2 g=q*vec2(3.,4.), i=floor(g), f=fract(g)-.5; float s=0.;
    if (h21(i+id*7.1)>.42) s=max(s, smoothstep(.2,.1,abs(f.x))*step(abs(f.y),.5));
    if (h21(i+id*3.7+9.)>.62) s=max(s, smoothstep(.2,.1,abs(f.y))*step(abs(f.x),.5));
    return s*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }
  float line(float x,float w){ float e=fwidth(x); return smoothstep(w+e,w-e*.2,abs(x)); }
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), I=0.;
    I+=line(r-.95,.012)+line(r-.72,.008)+line(r-.4,.007)*.7;
    float t=a/6.28318*18.+uTime*.35, c=floor(t);
    I+=glyph(vec2((fract(t)-.2)/.6,(r-.76)/.15), mod(c,18.))*1.2;
    for(int k=0;k<2;k++){ // hai tam giác lệch 60 độ thành sao sáu cánh
      float b=a-uTime*.25+float(k)*1.047, m=mod(b,2.0944)-1.0472;
      I+=line(r*cos(m)-.355,.008)*step(r,.72)*.8; }
    float mist=fbm(vP*3.+vec2(uTime*.3,-uTime*.2));
    I=I*(.75+.45*mist)+smoothstep(1.,.3,r)*mist*.28+exp(-pow((r-.95)*14.,2.))*.25;
    I*=smoothstep(1.,.975,r)*(.85+.15*sin(uTime*2.2));
    gl_FragColor=vec4(uColor*I*.85, smoothstep(1.,.5,r)*.22);
  }`;

// Phần cố định của các hạt nhả liên tục; mỗi khung hình chỉ ghi đè số đổi, không tạo object mới.
const DRIP = { spread: 0.14, up: 0, gravity: 1, drag: 0.8, size: 0.15, life: 0.45, radius: 0.25, blend: 'add' };
const TAIL = { color2: 0x3a0a04, speed: 1.6, spread: 1, up: 0, gravity: -0.5, drag: 1, life: 0.7, blend: 'add' };
const EMBER = { y: 0.1, color2: 0x3a0a04, speed: 0.8, spread: 1, up: 1.8, gravity: -0.6, drag: 0.8, size: 0.11, life: 1.1, blend: 'add' };
const SUCK_LIFE = 0.3;
const SUCK = { count: 1, spread: 0, up: 0, gravity: 0, drag: 0.5, size: 0.13, life: SUCK_LIFE, radius: 0, blend: 'add' };
const CORE = { count: 1, y: 1.3, speed: 0, spread: 1, up: 0, gravity: 0, drag: 1, life: 0.09, radius: 0, blend: 'add' };
const FLAME = { y: 0.1, color2: 0x4a0c02, speed: 0.6, spread: 1, up: 2.6, gravity: -0.8, drag: 0.9, size: 0.42, life: 0.7, blend: 'add' };
const SOOT = { y: 0.8, count: 1, color: 0x2c2420, color2: 0x0e0c0b, up: 1.8, size: 1, life: 1.4, blend: 'normal' };

const SPIKES = 90;
const SPIKE_H = 1.5;

export class Effects {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.uTime = { value: 0 };
    this.p = { x: 0, y: 0, z: 0, dir: [0, 1, 0] }; // tham số emit dùng lại, tránh cấp phát trong vòng lặp
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
    this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.kinds = [];
    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make(); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = step;
      // Tạo sẵn để renderer.compile() biên dịch hết shader trước khi vào trận.
      for (let i = 0; i < n; i++) pool.acquire();
      while (pool.active.length) pool.release(pool.active[0]);
      this.kinds.push(pool);
      return pool;
    };
    this.shocks = kind(12, () => this.makeShock(), this.stepShock);
    this.slashes = kind(8, () => this.makeSlash(), this.stepSlash);
    this.spikes = kind(4, () => this.makeSpikes(), this.stepSpikes);
    this.beams = kind(16, () => this.makeBeam(), this.stepBeam);
    this.meteors = kind(10, () => this.makeMeteor(), this.stepMeteor);
    this.tells = kind(10, () => this.makeTelegraph(), this.stepTelegraph);
    this.charges = kind(2, () => this.makeCharge(), this.stepCharge);
    this.wards = kind(2, () => this.makeWard(), this.stepWard);
    this.burns = kind(2, () => this.makeBurn(), this.stepBurn);
  }

  spawn(pool, duration) {
    const o = pool.acquire();
    o.t = 0;
    o.dur = duration;
    o.obj.visible = true;
    return o;
  }

  flat(fs, extra) {
    const u = { uTime: this.uTime, uExt: { value: new THREE.Vector2(1, 1) }, uColor: { value: new THREE.Color() }, uCalm: CALM, ...extra };
    const mesh = new THREE.Mesh(FLAT, fxMaterial(u, VS_FLAT, fs));
    mesh.position.y = 0.05;
    mesh.renderOrder = 1;
    return { mesh, u };
  }

  // ---- Sóng xung kích
  makeShock() {
    const obj = new THREE.Group();
    const { mesh, u } = this.flat(FS_SHOCK, { uK: { value: 0 }, uSeed: { value: 0 } });
    const wall = new THREE.Mesh(this.wallGeo ??= new THREE.CylinderGeometry(1, 0.93, 1, 64, 1, true).translate(0, 0.5, 0),
      fxMaterial({ uK: u.uK, uSeed: u.uSeed, uColor: u.uColor, uCalm: CALM }, 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', FS_WALL));
    wall.renderOrder = 3;
    obj.add(mesh, wall);
    return { obj, mesh, wall, u, r: 1 };
  }

  shockwave(x, z, { radius = 4, color = 0xffffff, duration = 0.6 } = {}) {
    const o = this.spawn(this.shocks, duration);
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius, 1, radius);
    o.r = radius;
    o.u.uColor.value.set(color);
    o.u.uSeed.value = Math.random() * 50;
    const p = this.particles;
    p.emit({ x, y: 0.2, z, count: 26, color: 0x4a4540, color2: 0x1a1816, speed: radius * 1.9, spread: 0.96, up: 0.5, gravity: 0.5, drag: 2.6, size: 0.75, life: 0.9, radius: radius * 0.25, blend: 'normal' });
    p.emit({ x, y: 0.2, z, count: 34, color, speed: radius * 2.6, spread: 1, up: 2.2, gravity: 9, drag: 1.8, size: 0.13, life: 0.75, radius: radius * 0.2 });
  }

  stepShock(o) {
    const k = clamp01(o.t / o.dur), e = 1 - (1 - k) ** 2.6;
    o.u.uK.value = k;
    o.wall.scale.set(o.r * e * 0.93 + 0.01, 0.9 * (1 - k * 0.5), o.r * e * 0.93 + 0.01);
    return k >= 1;
  }

  // ---- Vệt chém
  makeSlash() {
    const u = { uK: { value: 0 }, uSeed: { value: 0 }, uR: { value: 1 }, uArc: { value: 1 }, uColor: { value: new THREE.Color() }, uCalm: CALM };
    const obj = new THREE.Mesh(this.slashGeo ??= new THREE.PlaneGeometry(1, 1, 48, 5), fxMaterial(u, VS_SLASH, FS_SLASH));
    obj.frustumCulled = false;
    obj.renderOrder = 4;
    return { obj, u };
  }

  slash(x, z, yaw, { radius = 3, arc = 2.4, color = 0x40ffc0, duration = 0.32 } = {}) {
    const o = this.spawn(this.slashes, duration);
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    o.u.uR.value = radius; o.u.uArc.value = arc;
    o.u.uColor.value.set(color);
    o.u.uSeed.value = Math.random() * 50;
    const p = this.p;
    Object.assign(p, { y: 0.95, count: 2, color, color2: undefined, speed: 3.5, spread: 0.35, up: 0.8, gravity: 5, drag: 3, size: 0.13, life: 0.45, radius: 0.1, blend: 'add' });
    for (let i = 0; i < 12; i++) {
      const a = yaw + (i / 11 - 0.5) * arc;
      p.x = x + Math.sin(a) * radius * 0.88; p.z = z + Math.cos(a) * radius * 0.88;
      p.dir[0] = Math.cos(a); p.dir[1] = 0.2; p.dir[2] = -Math.sin(a);
      this.particles.emit(p);
    }
  }

  stepSlash(o) {
    o.u.uK.value = clamp01(o.t / o.dur);
    return o.t >= o.dur;
  }

  // ---- Gai xương
  makeSpikes() {
    this.spikeGeo ??= (() => {
      const k = new Kit(), B = mat(0xf2e8cc, 0, 0.5);
      k.add(tube([[0, 0, 0], [0.03, 0.55, 0.03], [-0.02, 1.05, 0.06], [0.05, SPIKE_H, 0.02]], [0.15, 0.125, 0.075, 0.002], 6, 9), B, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[0.05, 0.1, 0], [0.2, 0.4, 0.05], [0.24, 0.78, 0.02]], [0.075, 0.055, 0.002], 5, 6), B, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[-0.05, 0.1, 0], [-0.17, 0.3, -0.06], [-0.19, 0.55, -0.02]], [0.07, 0.045, 0.002], 5, 6), B, [0, 0, 0], [0, 0, 0], 1, true);
      return k.build();
    })();
    const geo = this.spikeGeo.clone();
    const delay = new THREE.InstancedBufferAttribute(new Float32Array(SPIKES), 1);
    geo.setAttribute('aDelay', delay);
    const m = makeMaterial(0x2affc0), base = m.onBeforeCompile;
    m.userData.u.uT = { value: 0 };
    m.userData.u.uEnd = { value: 1 };
    m.onBeforeCompile = function spikes(shader) {
      base.call(this, shader);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aDelay; uniform float uT, uEnd;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float rk = clamp((uT-aDelay)/.13, 0., 1.), rise = 1.-pow(max(1.-rk,0.),3.)+.16*sin(rk*3.1416);
          rise -= smoothstep(uEnd-.35, uEnd, uT+aDelay*.4);
          transformed.y -= (1.-rise)*${(SPIKE_H * 1.1).toFixed(2)};
          vPbr = vec3(0., .55, smoothstep(.7, 0., transformed.y)*.85); vObj = position;`)
        .replace('vPbr = aPbr; vObj = position;', '');
    };
    const obj = new THREE.InstancedMesh(geo, soften(m), SPIKES);
    obj.frustumCulled = false;
    obj.receiveShadow = true;
    return { obj, delay, u: m.userData.u };
  }

  // crowns > 0: xếp thành từng vành ngả ra ngoài, vành sau trồi trễ 0,09 giây, chân gai không lấp mặt sàn.
  boneSpikes(x, z, { radius = 5, duration = 1.3, crowns = 0 } = {}) {
    const o = this.spawn(this.spikes, duration);
    let n = Math.min(SPIKES, Math.round(radius * radius * 2 + 16));
    const spread = Math.min(0.28, duration * 0.3);
    o.obj.position.set(x, 0, z);
    if (crowns) n = this.placeCrowns(o, radius, crowns);
    else for (let i = 0; i < n; i++) {
      // Xoắn hướng dương phủ đều hình tròn; chừa tâm cho người đứng
      const k = Math.sqrt((i + 0.5) / n), r = 0.75 + (radius - 0.75) * k, a = i * 2.39996 + Math.random() * 0.4;
      const c = Math.cos(a), s = Math.sin(a), h = (0.8 + Math.random() * 0.6) * (0.6 + 0.5 * k);
      this.placeSpike(o, i, c * r, s * r, 0.5, 1.35, h, k * spread);
    }
    o.obj.count = n;
    o.obj.instanceMatrix.needsUpdate = o.delay.needsUpdate = true;
    o.u.uEnd.value = duration;
    this.particles.emit({ x, y: 0.15, z, count: 46, color: 0xcabd98, color2: 0x6d6350, speed: 3.2, spread: 0.5, up: 3.6, gravity: 13, drag: 0.6, size: 0.12, life: 0.9, radius: radius * 0.9, blend: 'normal' });
  }

  placeSpike(o, i, x, z, lean, width, height, delay) {
    const r = Math.hypot(x, z) || 1;
    this.e.set((z / r) * lean, Math.random() * TAU, (-x / r) * lean, 'XZY');
    this.m.compose(this.v.set(x, -0.05, z), this.q.setFromEuler(this.e), this.s.set(width, height, width));
    o.obj.setMatrixAt(i, this.m);
    o.delay.array[i] = delay;
  }

  placeCrowns(o, radius, crowns) {
    let i = 0;
    for (let c = 0; c < crowns; c++) {
      const r = radius * (c + 0.7) / crowns, n = Math.round(r * 5.6), turn = Math.random() * TAU;
      for (let k = 0; k < n && i < SPIKES; k++, i++) {
        const a = turn + ((k + Math.random() * 0.35) / n) * TAU, tall = k % 2 === 0;
        const d = r + (tall ? 0 : 0.5) + Math.random() * 0.25, h = (tall ? 1.05 + c * 0.22 : 0.6) + Math.random() * 0.25;
        this.placeSpike(o, i, Math.cos(a) * d, Math.sin(a) * d, tall ? 0.42 : 0.75, tall ? 1.45 : 1.1, h, c * 0.09 + Math.random() * 0.04);
      }
    }
    return i;
  }

  stepSpikes(o) {
    o.u.uT.value = o.t;
    o.u.uTime.value = this.uTime.value;
    return o.t >= o.dur;
  }

  // ---- Tia hút máu, chảy từ `from` sang `to`
  makeBeam() {
    if (!this.beamGeo) {
      const pos = [], uv = [], idx = [], N = 40;
      for (let s = 0; s < 5; s++) for (let i = 0; i <= N; i++) {
        const b = pos.length / 3;
        pos.push(0, 0, s, 0, 0, s); uv.push(i / N, 0, i / N, 1);
        if (i < N) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      this.beamGeo = new THREE.BufferGeometry().setIndex(idx);
      this.beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      this.beamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    }
    const u = { uTime: this.uTime, uFade: { value: 0 }, uWide: { value: 1 }, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() }, uCalm: CALM };
    const obj = new THREE.Mesh(this.beamGeo, fxMaterial(u, VS_BEAM, FS_BEAM));
    obj.frustumCulled = false;
    obj.renderOrder = 4;
    return { obj, u, from: null, to: null, drip: 0, color: 0, color2: 0 };
  }

  // Mặc định mảnh: tia của quái giăng cả chục sợi một lúc. Hút Máu truyền `width` 1 để vẫn dày.
  beam(from, to, { color = 0xff1a30, color2 = 0x500008, duration = 0.6, width = 0.45 } = {}) {
    const o = this.spawn(this.beams, duration);
    o.from = from; o.to = to; o.drip = 0; o.color = color; o.color2 = color2;
    o.u.uColor.value.set(color);
    o.u.uWide.value = width;
    this.stepBeam(o, 0);
  }

  stepBeam(o, dt) {
    const { from, to, u } = o, y = (from.rig?.height ?? 2.1) * 0.55;
    // Một đầu chết thì tia đứt, không hút tiếp từ xác.
    if (from.alive === false || to.alive === false) o.dur = Math.min(o.dur, o.t + 0.15);
    u.uFrom.value.set(from.x, y, from.z);
    u.uTo.value.set(to.x, 1.25, to.z);
    u.uFade.value = clamp01(o.t / 0.08) * clamp01((o.dur - o.t) / 0.15);
    o.drip += dt * 60 * u.uWide.value;
    const n = Math.floor(o.drip);
    if (n > 0) {
      o.drip -= n;
      const p = this.p, dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1;
      p.dir[0] = dx / l; p.dir[1] = 0.25; p.dir[2] = dz / l;
      Object.assign(p, DRIP);
      p.x = from.x; p.y = y; p.z = from.z; p.count = n; p.color = o.color; p.color2 = o.color2; p.speed = l * 2.2;
      this.particles.emit(p);
    }
    if (o.t < o.dur) return false;
    o.from = o.to = null;
    return true;
  }

  // ---- Thiên thạch
  makeMeteor() {
    const obj = new THREE.Group();
    const { mesh: ground, u } = this.flat(FS_GROUNDFIRE, { uK: { value: 0 }, uT: { value: -1 } });
    this.rockGeo ??= (() => {
      const g = new THREE.IcosahedronGeometry(1, 3), a = g.attributes.position, v = this.v;
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i);
        const n = Math.sin(v.x * 5.1 + v.y * 2.3) * Math.sin(v.y * 4.7 + v.z * 3.1) + 0.5 * Math.sin(v.z * 9.7 + v.x * 8.3);
        v.multiplyScalar(1 + n * 0.16).toArray(a.array, i * 3);
      }
      return new Kit().add(g, mat(0x5a4238, 0, 0.9, 0.12), [0, 0, 0], [0, 0, 0], 1, true).build();
    })();
    const rockMat = makeMaterial(0xff5510), ru = rockMat.userData.u;
    ru.uGlow.value = 3;
    const rock = new THREE.Mesh(this.rockGeo, rockMat);
    const comet = createComet();
    comet.u.uTime = comet.mesh.material.uniforms.uTime = this.uTime;
    const fu = { uTime: this.uTime, uT: { value: 0 }, uColor: u.uColor, uCalm: CALM };
    const fire = new THREE.Mesh(this.fireGeo ??= new THREE.IcosahedronGeometry(1, 12), fxMaterial(fu, VS_FIRE, FS_FIRE, THREE.FrontSide));
    fire.renderOrder = 3;
    obj.add(ground, rock, comet.mesh, fire);
    return { obj, ground, rock, comet, fire, u, fu, ru, r: 1, drip: 0, hit: false, smoked: false, color: 0, from: new THREE.Vector3() };
  }

  meteor(x, z, { delay = 0.8, radius = 3.5, color = 0xff5a14 } = {}) {
    const o = this.spawn(this.meteors, delay);
    o.obj.position.set(x, 0, z);
    o.r = radius; o.color = color; o.hit = o.smoked = false; o.drip = 0;
    o.ground.scale.set(radius * 1.05, 1, radius * 1.05);
    o.u.uColor.value.set(color); o.comet.u.uColor.value.set(color); o.ru.uGlowColor.value.set(color);
    // Rơi chéo từ phía trên bên phải màn hình
    o.from.set(7, 22, -9);
    o.comet.u.uDir.value.copy(o.from).normalize().negate();
    const s = radius * 0.27;
    o.rock.scale.setScalar(s);
    o.comet.u.uSize.value = s * 1.55; o.comet.u.uLen.value = 6.5;
    o.rock.visible = o.comet.mesh.visible = true;
    o.fire.visible = false;
    this.stepMeteor(o, 0);
  }

  stepMeteor(o, dt) {
    const { r, u, dur } = o, x = o.obj.position.x, z = o.obj.position.z, p = this.p;
    if (o.t < dur) {
      const k = o.t / dur, f = 1 - k ** 1.35;
      u.uK.value = k; u.uT.value = -1;
      o.rock.position.copy(o.from).multiplyScalar(f);
      o.rock.position.y += r * 0.12;
      o.comet.mesh.position.copy(o.rock.position);
      o.rock.rotation.set(o.t * 5, o.t * 3, 0);
      o.ru.uTime.value = this.uTime.value;
      o.drip += dt * 200;
      const n = Math.floor(o.drip);
      if (n > 0) {
        o.drip -= n;
        const q = o.rock.position;
        Object.assign(p, TAIL);
        p.x = x + q.x; p.y = q.y; p.z = z + q.z; p.count = n; p.color = o.color; p.size = r * 0.14; p.radius = r * 0.2;
        this.particles.emit(p);
      }
      return false;
    }
    const t = o.t - dur;
    if (!o.hit) {
      o.hit = true;
      o.rock.visible = o.comet.mesh.visible = false;
      o.fire.visible = true;
      this.shockwave(x, z, { radius: r * 1.35, color: o.color, duration: 0.6 });
      const P = this.particles;
      P.emit({ x, y: 0.4, z, count: 70, color: 0xff9038, color2: o.color, speed: r * 4.2, spread: 0.85, up: 4.5, gravity: 14, drag: 1.3, size: 0.16, life: 0.9, radius: r * 0.3 });
      P.emit({ x, y: 0.3, z, count: 34, color: 0x3a2c26, color2: 0x1a1412, speed: r * 2.6, spread: 0.7, up: 5.5, gravity: 17, drag: 0.4, size: 0.24, life: 1.2, radius: r * 0.3, blend: 'normal' });
    }
    u.uT.value = t;
    const b = clamp01(t / 0.5), g = 1 - (1 - b) ** 3;
    o.fu.uT.value = b;
    o.fire.scale.setScalar(r * (0.25 + 0.55 * g));
    o.fire.position.y = r * 0.22 + b * r * 0.35;
    o.fire.visible = b < 1;
    if (!o.smoked && b > 0.4) { // khói đến sau để không che quả cầu lửa
      o.smoked = true;
      this.particles.emit({ x, y: r * 0.4, z, count: 40, color: 0x5a4a42, color2: 0x141212, speed: r * 1.3, spread: 0.8, up: 2.2, gravity: -0.4, drag: 1.7, size: r * 0.42, life: 1.7, radius: r * 0.5, blend: 'normal' });
    }
    if (t > 0.3 && t < 1.8) { // than hồng bốc lên khi hố nguội dần
      o.drip += dt * r * 9;
      const n = Math.floor(o.drip);
      o.drip -= n;
      if (n > 0) {
        Object.assign(p, EMBER);
        p.x = x; p.z = z; p.count = n; p.color = o.color; p.radius = r * 0.8;
        this.particles.emit(p);
      }
    }
    return t >= 2.4;
  }

  // ---- Lấy đà: vòng rune siết lại, hạt sáng bị hút vào người
  makeCharge() {
    const { mesh, u } = this.flat(FS_AURA);
    mesh.position.y = 0.06;
    return { obj: mesh, u, target: null, valid: null, r: 1, drip: 0, color: 0, color2: 0, out: 0 };
  }

  // `valid()` trả false thì tắt ngay; dùng khi chiêu bị ngắt hoặc đã tung.
  charge(target, { radius = 3, color = 0x2ff0a4, color2 = 0x06382c, duration = 0.3, valid = null } = {}) {
    const o = this.spawn(this.charges, duration);
    Object.assign(o, { target, valid, r: radius, drip: 0, color, color2, out: 0 });
    this.stepCharge(o, 0);
  }

  stepCharge(o, dt) {
    const { target: a, obj, r } = o, k = clamp01(o.t / o.dur);
    if (o.out > 0 || k >= 1 || (o.valid && !o.valid())) o.out += dt;
    const fade = 1 - clamp01(o.out / 0.1);
    obj.position.x = a.x; obj.position.z = a.z;
    obj.scale.set(r * (1 - 0.6 * k * k), 1, r * (1 - 0.6 * k * k));
    obj.rotation.y = -k * k * 2.5;
    o.u.uColor.value.set(o.color).multiplyScalar((0.25 + 0.9 * k) * fade);
    if (o.out > 0) {
      if (fade > 0) return false;
      o.target = o.valid = null;
      return true;
    }
    o.drip += dt * (90 + r * 30);
    const p = Object.assign(this.p, SUCK);
    p.color = o.color; p.color2 = o.color2;
    for (; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = r * (0.6 + 0.4 * Math.random()), c = Math.cos(t), s = Math.sin(t);
      // Lệch tiếp tuyến một chút để dòng hút xoáy chứ không đi thẳng.
      p.dir[0] = -c - s * 0.45; p.dir[1] = 0.35; p.dir[2] = -s + c * 0.45;
      p.x = a.x + c * d; p.y = 0.2 + Math.random() * 0.7; p.z = a.z + s * d;
      p.speed = (d / SUCK_LIFE) * 1.3;
      this.particles.emit(p);
    }
    if (Math.floor(o.t * 30) !== Math.floor((o.t - dt) * 30)) { // nhịp cố định để độ sáng không theo FPS
      Object.assign(p, CORE);
      p.x = a.x; p.z = a.z; p.size = 0.25 + k * 0.6;
      this.particles.emit(p);
    }
    return false;
  }

  // ---- Lá chắn: mảnh xương xoay quanh người
  makeWard() {
    const obj = new THREE.Group(), m = makeMaterial(0x2affc0), bones = [];
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(this.spikeGeo, m), a = (i / 8) * TAU;
      b.position.set(Math.cos(a) * 0.95, i % 2 ? 0.35 : 0.75, Math.sin(a) * 0.95);
      b.scale.setScalar(0.62);
      b.rotation.y = -a;
      bones.push(b);
    }
    const aura = this.createAura(0x2ff0a4, 1.5);
    obj.add(aura, ...bones);
    return { obj, aura, mu: m.userData.u, target: null, valid: null, color: 0, out: 0 };
  }

  ward(target, { color = 0x2ff0a4, duration = Infinity, valid = null } = {}) {
    const o = this.spawn(this.wards, duration);
    Object.assign(o, { target, valid, color, out: 0 });
    o.mu.uGlowColor.value.set(color);
    o.aura.material.uniforms.uColor.value.set(color).multiplyScalar(0.55);
    this.stepWard(o, 0);
  }

  stepWard(o, dt) {
    const { obj, target: a } = o;
    if (!o.out && (o.t >= o.dur || (o.valid && !o.valid()))) {
      o.out = 1e-4;
      this.particles.emit(Object.assign(this.p, { x: a.x, y: 1, z: a.z, count: 30, color: 0xd9ceb0, color2: 0x5c5340, speed: 5, spread: 1, up: 2, gravity: 13, drag: 1, size: 0.13, life: 0.8, radius: 0.9, blend: 'normal' }));
    }
    if (o.out) o.out += dt;
    const k = Math.min(1 - (1 - clamp01(o.t / 0.25)) ** 3, 1 - clamp01(o.out / 0.2));
    obj.position.set(a.x, 0, a.z);
    obj.rotation.y = o.t * 2.6;
    obj.scale.setScalar(Math.max(k, 0.001));
    o.mu.uTime.value = this.uTime.value;
    if (k > 0 || o.out < 0.2) return false;
    o.target = o.valid = null;
    return true;
  }

  // ---- Đất cháy
  makeBurn() {
    const { mesh, u } = this.flat(FS_GROUNDFIRE, { uK: { value: 1 }, uT: { value: 0 } });
    return { obj: mesh, u, r: 1, drip: 0, color: 0 };
  }

  burn(x, z, { radius = 5, color = 0xff6a1a, duration = 5 } = {}) {
    const o = this.spawn(this.burns, duration);
    o.r = radius; o.color = color; o.drip = 0;
    o.obj.position.x = x; o.obj.position.z = z;
    o.obj.scale.set(radius * 1.15, 1, radius * 1.15);
    o.u.uColor.value.set(color);
    this.stepBurn(o, 0);
  }

  stepBurn(o, dt) {
    const over = o.t - o.dur, { x, z } = o.obj.position, p = this.p;
    // Giữ nham thạch ở đoạn còn nóng của hố va chạm, hết giờ mới cho nguội.
    o.u.uT.value = over > 0 ? 0.25 + over * 1.6 : 0.25 + 0.08 * Math.sin(o.t * 9) + 0.05 * Math.sin(o.t * 23);
    if (over < 0) {
      o.drip += dt * o.r * 16;
      const n = Math.floor(o.drip);
      o.drip -= n;
      if (n > 0) {
        Object.assign(p, FLAME);
        p.x = x; p.z = z; p.count = n; p.color = o.color; p.radius = o.r * 0.9;
        this.particles.emit(p);
        if (Math.random() < 0.2) this.particles.emit(Object.assign(p, SOOT));
      }
    }
    return over >= 1.4;
  }

  // ---- Vùng cảnh báo
  makeTelegraph() {
    const { mesh, u } = this.flat(FS_TELEGRAPH, { uShape: { value: new THREE.Vector4() }, uType: { value: 0 }, uK: { value: 0 }, uFade: { value: 1 }, uFlash: { value: 0 }, uFill: { value: 1 }, uCalm: { value: 1 } }); // báo đòn không bao giờ mờ theo chiêu
    mesh.position.y = 0.07;
    mesh.renderOrder = 6; // vẽ sau mọi chiêu của mình
    return { obj: mesh, u, gen: 0, cancelT: -1 };
  }

  telegraph(shape, duration, color = 0xff2a10) {
    const o = this.spawn(this.tells, duration), { obj, u } = o, S = u.uShape.value;
    const gen = ++o.gen;
    o.cancelT = -1;
    u.uColor.value.set(color);
    let ex, ez, x = shape.x, z = shape.z;
    obj.rotation.y = shape.yaw ?? 0;
    if (shape.type === 'line') {
      u.uType.value = 2; S.set(shape.width, shape.length, 0, 0);
      ex = shape.width / 2 + 1; ez = shape.length / 2 + 1;
      // Hình bắt đầu tại x,z nên tâm decal lùi nửa chiều dài
      x += Math.sin(shape.yaw) * shape.length / 2; z += Math.cos(shape.yaw) * shape.length / 2;
    } else {
      if (shape.type === 'cone') { u.uType.value = 1; S.set(shape.radius, shape.arc / 2, 0, 0); }
      else if (shape.type === 'ring') { u.uType.value = 3; S.set(shape.inner, shape.outer, 0, 0); }
      else { u.uType.value = 0; S.set(shape.radius, 0, 0, 0); }
      ex = ez = (shape.outer ?? shape.radius) + 1;
    }
    obj.position.x = x; obj.position.z = z;
    obj.scale.set(ex, 1, ez);
    u.uExt.value.set(ex, ez);
    o.reach = shape.type === 'line' ? shape.length / 2 : ex - 1;
    this.stepTelegraph(o);
    // gen chống việc hủy nhầm khi decal đã được cấp cho đòn khác
    return { cancel: () => { if (o.gen === gen && o.cancelT < 0) o.cancelT = o.t; } };
  }

  // Vùng nào chồng lên nhau thì chia nhau độ đậm của lõi.
  thinTells() {
    const { active } = this.tells;
    for (const a of active) {
      let n = 0;
      const p = a.obj.position;
      for (const b of active) if (Math.hypot(p.x - b.obj.position.x, p.z - b.obj.position.z) < a.reach + b.reach) n++;
      a.u.uFill.value = n ** -0.7;
    }
  }

  stepTelegraph(o) {
    const { u } = o;
    if (o.cancelT >= 0) {
      u.uFade.value = 1 - clamp01((o.t - o.cancelT) / 0.15);
      return u.uFade.value <= 0;
    }
    const over = Math.max(0, o.t - o.dur) / 0.2;
    u.uK.value = clamp01(o.t / o.dur);
    u.uFlash.value = over > 0 ? 1 - over : 0;
    u.uFade.value = clamp01(o.t / 0.08 + 0.3) * (1 - clamp01(over));
    return over >= 1;
  }

  // ---- Vòng rune
  createAura(color, radius) {
    const { mesh, u } = this.flat(FS_AURA);
    mesh.scale.set(radius, 1, radius);
    u.uColor.value.set(color);
    return mesh;
  }

  // Đổi vùng: hai vùng chung hệ tọa độ nên hiệu ứng dở dang không được theo sang.
  clear() {
    for (const pool of this.kinds) {
      while (pool.active.length) {
        const o = pool.active[pool.active.length - 1];
        o.obj.visible = false;
        pool.release(o);
      }
    }
  }

  update(dt, time) {
    this.uTime.value = time;
    if (this.tells) { this.thinTells(); settle(dt); } // bộ chung chạy đầu khung; các lớp mượn hàm này chỉ góp số
    for (const pool of this.kinds) {
      if (pool !== this.tells) note(pool.active.length);
      for (let i = pool.active.length - 1; i >= 0; i--) {
        const o = pool.active[i];
        o.t += dt;
        if (pool.step.call(this, o, dt)) { o.obj.visible = false; pool.release(o); }
      }
    }
  }
}
