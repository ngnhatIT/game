import * as THREE from 'three';
import { ball, box, cyl, makeMaterial, mat, rock, surf, tube } from '../entities/models/kit.js';
import { fxMaterial } from '../fx/particles.js';
import { Hazards } from '../world/hazards.js';
import { canStand } from '../world/pathfinding.js';
import { billboard, build, solid } from './portal.js';

const WOOD = mat(0x4a3826, 0, 0.95), RAG = mat(0xc9a24a, 0, 0.95), BONE = mat(0xb8ae94, 0, 0.9), CINDER = mat(0x1c1715, 0, 0.95), ICE = mat(0x9cc8dc, 0.1, 0.25), SALT = mat(0xd8c6c0, 0, 0.85), LOAM = mat(0x3a2f28, 0, 1), SLAB = mat(0x70717c, 0, 0.92), SHELL = mat(0x8f9488, 0, 0.9), REEF = mat(0xd98a8e, 0, 0.75), TIP = mat(0x4fe6cc, 0, 0.5, 0.55);
const EYES = 5;

// Vật dựng cạnh mỗi chỗ để thấy từ xa; gộp cả vùng thành một lưới. `a(i)` là số ngẫu nhiên cố định của chỗ ấy.
const SIGNS = {
  swamp(k, s, a) { // cọc buộc giẻ vây quanh mép bùn
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * 6.283 + a(i) * 0.5, x = s.x + Math.sin(t) * (s.r + 0.35), z = s.z + Math.cos(t) * (s.r + 0.35), h = 1.25 + a(i + 9) * 0.6, lean = (a(i + 3) - 0.5) * 0.5;
      k.add(cyl(0.05, 0.08, h, 6), WOOD, [x, h / 2, z], [lean, 0, lean * 0.7], 1, true);
      if (i % 2) continue;
      k.add(cyl(0.085, 0.085, 0.13, 7), RAG, [x + lean * -0.2, h * 0.82, z + lean * 0.25], [lean, 0, 0]);
      k.add(surf(3, 4, (u, v) => [0.05 + v * 0.5, -v * 0.42 - u * 0.2, Math.sin(v * 5) * 0.05, 0.8 * v], true), RAG, [x, h * 0.86, z], [0, -0.7, 0]);
    }
  },
  ash(k, s, a) { // miệng khe viền đá cháy
    for (let i = 0; i < 11; i++) {
      const t = (i / 11) * 6.283, r = 0.72 + a(i) * 0.3, c = Math.cos(s.yaw), n = Math.sin(s.yaw), u = Math.sin(t) * r * 1.7, v = Math.cos(t) * r * 0.8;
      k.add(rock(0.17 + a(i + 5) * 0.2), CINDER, [s.x + u * c + v * n, 0.08, s.z - u * n + v * c], [i, i * 2, 0], [1, 0.8, 1.2], true);
    }
  },
  abbey(k, s, a) { // nấm mộ không tên, một phiến đá nghiêng
    const p = [s.x, -0.1, s.z];
    k.add(ball(1, 16, 9), LOAM, p, [0, 0, 0], [0.62, 0.42, 1.05]);
    k.add(box(0.62, 0.85, 0.14), SLAB, [s.x, 0.36, s.z - 1.12], [-0.14, (a(1) - 0.5) * 0.3, (a(2) - 0.5) * 0.3], 1, true);
    for (let i = 0; i < 5; i++) k.add(rock(0.12 + a(i) * 0.08), SLAB, [s.x + Math.sin(i * 2.4) * 0.75, 0.04, s.z + Math.cos(i * 2.4) * 1.15], [i, i, 0], 1, true);
  },
  frost(k, s, a) { // vụn băng đùn lên quanh mép mảng mỏng
    for (let i = 0; i < 9; i++) { const t = (i / 9) * 6.283 + a(i) * 0.4, r = s.r + 0.1 + a(i + 4) * 0.3; k.add(rock(0.13 + a(i + 7) * 0.2), ICE, [s.x + Math.sin(t) * r, 0.05, s.z + Math.cos(t) * r], [i, t, 0.4], [1, 1.5, 0.7], true); }
  },
  salt(k, s, a) { // mép vỏ vênh lên
    for (let i = 0; i < 18; i++) {
      const t = Math.floor(i / 3) * 1.047 + s.yaw, along = ((i % 3) - 1) * 0.62 + (a(i) - 0.5) * 0.2, r = s.r - 0.14, tilt = -0.3 - a(i + 6) * 0.5;
      k.add(rock(0.26 + a(i + 3) * 0.16), SALT, [s.x + Math.sin(t) * r + Math.cos(t) * along, 0.02, s.z + Math.cos(t) * r - Math.sin(t) * along], [tilt, t, 0, 'YXZ'], [1.25, 0.28 + a(i + 8) * 0.25, 0.6], true);
    }
  },
  harbor(k, s, a) { // cọc bám hà, vạch nước cao
    for (let i = 0; i < 3; i++) {
      const t = i * 2.1 + s.yaw, x = s.x + Math.sin(t) * (s.r + 0.2), z = s.z + Math.cos(t) * (s.r + 0.2), h = 1.2 + a(i) * 0.7;
      k.add(cyl(0.12, 0.15, h, 7), WOOD, [x, h / 2, z], [(a(i + 2) - 0.5) * 0.3, 0, 0], 1, true);
      for (let j = 0; j < 6; j++) k.add(rock(0.07), SHELL, [x + Math.sin(j * 1.1) * 0.15, 0.15 + (j % 3) * 0.14, z + Math.cos(j * 1.1) * 0.15], [j, j, 0], 1, true);
    }
  },
  mill(k, s) { // cờ gió cắm ở đầu dải
    const { x, z, yaw } = s;
    k.add(cyl(0.045, 0.07, 2.3, 6), WOOD, [x, 1.15, z], [0.05, 0, 0.04], 1, true);
    k.add(surf(4, 7, (u, v) => [Math.sin(yaw) * v * 1.25 + Math.cos(yaw) * (u - 0.5) * 0.1, (0.5 - u) * 0.4 * (1 - v * 0.6) - v * v * 0.25, Math.cos(yaw) * v * 1.25, v], true), RAG, [x, 2.05, z]);
    k.add(cyl(0.02, 0.02, 0.5, 4), BONE, [x, 2.32, z], [Math.PI / 2, yaw, 0, 'YXZ']);
  },
};

/** Mặt đất của mỗi chỗ. Biến sẵn có: `q` mét tính từ tâm (theo hướng của chỗ), `w` tọa độ thế giới, `e` 0 ở tâm 1 ở mép (đã lượn), `s` mức nguy 0..1, `n` nhiễu; ghi vào `c` và `o`. */
const GROUND = {
  swamp: `float ripple = sin(length(q)*7. - uTime*(1.+s*5.) + n*5.);
    c = mix(vec3(.034,.030,.014), vec3(.075,.062,.026), n) + vec3(.05,.05,.024)*smoothstep(.75,1.,ripple)*(.25+s); 
    float bub = smoothstep(.93,.99,vn(w*2.6+floor(uTime*.7+vn(w*.4)*4.)*3.1)); c += vec3(.09,.085,.04)*bub; c *= 1.-.45*smoothstep(.7,.1,e);
    c += vec3(.10,.10,.05)*pow(max(0.,1.-abs(e-.9)*9.),2.)*.5; o = smoothstep(1.,.86,e)*.96;`,
  ash: `float x = q.x*.6, slit = abs(q.y + (vn(vec2(q.x*1.6,7.)) - .5)*.9)/max(.02,.42*(1.-x*x*.42)); float crack = smoothstep(1.,.55,slit)*step(abs(q.x),1.5), web = smoothstep(.07,.0,abs(vn(w*1.15)-.5))*smoothstep(1.,.25,e);
    float heat = s*s*(.75+.25*sin(uTime*24.)); c = vec3(.012,.008,.007)*(crack+web); c += vec3(1.6,.42,.06)*(crack*heat*1.3 + web*heat*.6); o = max(crack*.95, web*.6)*smoothstep(1.,.8,e);`,
  abbey: `float g = exp(-pow(length(q)-1.25-.15*sin(uTime*3.),2.)*7.)*smoothstep(0.,.25,s), up = exp(-dot(q,q)*.8)*s; c = vec3(.35,.62,.55)*(g*.55+up*.35*(.7+.3*sin(uTime*16.))); o = .0;`,
  frost: `float a1 = abs(vn(w*.9)-.5), a2 = abs(vn(w*2.1+9.)-.5), lines = smoothstep(.03,.0,a1) + smoothstep(.045*(.25+s),.0,a2)*smoothstep(0.,.3,s+.12); float rim = smoothstep(.72,.98,e);
    c = mix(vec3(.012,.05,.075), vec3(.03,.10,.14), n) + vec3(.55,.75,.85)*lines*(.22+s*.6) + vec3(.3,.45,.52)*rim*.4; o = .86;
    if (s > .995) { c = mix(vec3(.002,.010,.018), vec3(.02,.05,.07), smoothstep(.55,.8,vn(w*1.4+uTime*.35))) + vec3(.5,.7,.8)*smoothstep(.84,.97,e)*.6; o = .97; }
    o *= smoothstep(1.,.93,e);`,
  salt: `vec2 a = abs(q); float hexa = max(a.x*.866+a.y*.5, a.y)/vR; float seam = smoothstep(.86,.97,hexa), grit = vn(w*9.);
    c = vec3(.46,.36,.34)*(.55+.35*n+.18*grit) ; c = mix(c, vec3(.05,.03,.035), seam); c = mix(c, vec3(.06,.035,.04), smoothstep(.05,.0,abs(vn(w*1.7)-.5))*(.35+s*.65)); o = .72;
    if (s > .95) { float d = smoothstep(1.02,.55,hexa); c = mix(vec3(.10,.05,.055), vec3(.012,.006,.010), d) + vec3(.22,.09,.12)*smoothstep(.62,.8,vn(w*2.+uTime*.2))*d*.4; o = .97; }
    o *= smoothstep(1.03,.97,hexa);`,
  harbor: `float swirl = vn(w*.9 + vec2(uTime*.35,-uTime*.2)), foam = smoothstep(.62,.8,vn(w*2.3 - vec2(uTime*.5,uTime*.15)) *.6 + swirl*.5), wet = smoothstep(1.,.55,e), edge = e/(.45+.55*s), water = s*smoothstep(1.,.88,edge);
    vec3 sand = vec3(.035,.045,.048)*(.6+.8*n) + vec3(.10,.15,.16)*smoothstep(.5,.62,vn(w*1.1+7.))*.5 + vec3(.16,.15,.12)*pow(max(0.,1.-abs(e-.86)*8.),2.)*(.4+.6*n);
    vec3 sea = mix(vec3(.010,.045,.055), vec3(.03,.11,.12), swirl) + vec3(.26,.36,.36)*(foam*.3 + smoothstep(.8,.96,edge + (swirl-.5)*.18)*smoothstep(1.02,.96,edge)*(.3+.7*foam));
    c = mix(sand, sea, step(.02,water)*min(1.,water*1.4)); o = mix(min(1.,wet*1.6)*.75, .93, min(1.,water*1.4))*smoothstep(1.,.9,e);`,
  mill: `float side = abs(q.x)/vR, run = q.y; float str = vn(vec2(q.x*13., run*.8+vS*0.)), str2 = vn(vec2(q.x*24.+3., run*1.7)); float fade = smoothstep(1.,.7,side+(n-.5)*.4)*smoothstep(vL.x+.2,vL.x-1.6,abs(run));
    c = mix(vec3(.085,.055,.02), vec3(.34,.235,.085), str*.65+str2*.35); float gust = smoothstep(.55,1.,vn(vec2(q.x*4., run*.35-uTime*9.)))*s; c += vec3(.75,.62,.36)*gust*.9; o = fade*(.62+.2*s); c *= 1.;`,
};

const lay = (id, spots, uniforms) => {
  const geo = new THREE.InstancedBufferGeometry(), n = spots.length, at = new Float32Array(n * 4), shape = new Float32Array(n * 3), len = (s) => s.shape.length ?? 0;
  geo.index = QUAD.index;
  geo.setAttribute('position', QUAD.attributes.position);
  spots.forEach((s, i) => {
    at.set([s.x + (Math.sin(s.yaw) * len(s)) / 2, s.z + (Math.cos(s.yaw) * len(s)) / 2, s.yaw, i * 1.7], i * 4);
    shape.set([s.r, len(s) ? len(s) / 2 + 0.8 : s.r * (id === 'abbey' ? 2.2 : 1.25), len(s) / 2], i * 3);
  });
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
  geo.setAttribute('aShape', new THREE.InstancedBufferAttribute(shape, 3));
  geo.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  geo.instanceCount = n;
  const m = new THREE.Mesh(geo, fxMaterial(uniforms, /* glsl */`
    attribute vec4 aAt; attribute vec3 aShape; attribute float aState; varying vec2 vQ, vW, vL; varying float vR, vS;
    void main() {
      vQ = position.xz*vec2(aShape.z > 0. ? aShape.x*1.25 : aShape.y, aShape.y); vR = aShape.x; vS = aState; vL = vec2(aShape.y, 0.);
      float c = cos(aAt.z), s = sin(aAt.z); vW = aAt.xy + vec2(vQ.x*c + vQ.y*s, -vQ.x*s + vQ.y*c);
      gl_Position = projectionMatrix*viewMatrix*vec4(vW.x, .024, vW.y, 1.);
    }`, /* glsl */`
    uniform float uTime; varying vec2 vQ, vW, vL; varying float vR, vS;
    void main() {
      vec2 q = vQ, w = vW; float s = vS, n = fbm(w*.8), e = length(q)/vR + (vn(w*.9+3.)-.5)*.3; vec3 c = vec3(0.); float o = 0.;
      ${GROUND[id]}
      gl_FragColor = vec4(c*max(o, ${id === 'abbey' ? '1.' : '0.'}), o);
    }`));
  m.material.polygonOffset = true;
  m.material.polygonOffsetFactor = m.material.polygonOffsetUnits = -3;
  m.renderOrder = -1;
  m.frustumCulled = false;
  return m;
};
const QUAD = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

/** Hình của mối nguy trong vùng đang dựng, và là chỗ chạy luật của nó. */
export class HazardView {
  constructor(game, record) {
    Object.assign(this, { game, group: record.group, rules: new Hazards(game, record), targets: [], u: { uTime: { value: 0 } }, puff: 0, eyes: [], eyeAt: 0 });
  }

  #raise() {
    const { rules: { spots, map: { region } }, group } = this;
    if (spots.length) {
      this.ground = lay(region, spots, this.u);
      this.mat = makeMaterial(0xffb45a);
      solid(build((k) => spots.forEach((s, i) => SIGNS[region](k, s, (j) => { const v = Math.sin(i * 57.3 + j * 12.9) * 43758.5; return v - Math.floor(v); }))), this.mat, group);
      group.add(this.ground);
    }
    if (region === 'coral') {
      this.mat = makeMaterial(0x4fe6cc);
      this.reef = solid(build((k) => {
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * 6.283, r = 0.55 + (i % 3) * 0.12, h = 0.7 + ((i * 5) % 7) * 0.11, x = Math.sin(a) * r, z = Math.cos(a) * r;
          k.add(tube([[x * 1.25, 0, z * 1.25], [x, h * 0.5, z], [x * 0.72, h, z * 0.72]], [0.17, 0.14, 0.085], 7), REEF);
          k.add(tube([[x, h * 0.45, z], [x * 1.35, h * 0.72, z * 1.35]], [0.1, 0.06], 6), REEF);
          k.add(ball(0.095, 8, 6), TIP, [x * 0.72, h, z * 0.72]);
          k.add(ball(0.075, 8, 6), TIP, [x * 1.35, h * 0.72, z * 1.35]);
        }
      }), this.mat, group);
      this.reef.visible = false;
    }
    if (region === 'wild') for (let i = 0; i < EYES; i++) {
      const u = { uTime: this.u.uTime, uPower: { value: 0 }, uSeed: { value: i * 3.7 } };
      const m = billboard(u, 1, 0, 'uniform float uTime, uPower, uSeed; varying vec2 vP; void main(){ vec2 p = vP; p.x = abs(p.x) - .24; float lid = smoothstep(.0,.12,abs(fract(uTime*.23+uSeed)-.5)), d = length(p*vec2(1.,1.5/max(lid,.08))); gl_FragColor = vec4((vec3(1.,.62,.12)*exp(-d*d*260.)*2.6 + vec3(.8,.3,.05)*exp(-d*13.)*.5)*uPower, 0.); }');
      m.visible = false;
      group.add(m);
      this.eyes.push({ m, u, x: 0, z: 0 });
    }
    this.ready = true;
  }

  update(dt) {
    const { rules: h, game: g } = this, p = g.player;
    h.update(dt);
    if (!h.spots) return;
    if (!this.ready) this.#raise();
    this.u.uTime.value += dt;
    if (this.mat) this.mat.userData.u.uTime.value = this.u.uTime.value;
    if (this.ground) {
      const { aState } = this.ground.geometry.attributes;
      h.spots.forEach((s, i) => aState.setX(i, s.state));
      aState.needsUpdate = true;
    }
    if (h.sink) p.rig.group.position.y -= h.sink;
    if (this.reef) {
      this.reef.visible = h.grown > 0.02;
      this.reef.position.set(p.x, 0, p.z);
      this.reef.scale.set(0.8 + h.grown * 0.2, 0.15 + h.grown * 0.95, 0.8 + h.grown * 0.2);
      this.mat.userData.u.uGlow.value = 0.5 + h.grown * 0.5;
    }
    if (this.eyes.length) this.#stare();
    if (h.map.region === 'ash' && g.running && (this.puff += dt) > 0.16) {
      this.puff = 0;
      for (const s of h.close) g.particles.emit({ x: s.x, y: 0.1, z: s.z, count: s.state > 0 ? 4 : 1, color: s.state > 0 ? 0x6a2a10 : 0x37302c, color2: 0x0c0908, blend: 'normal', radius: 0.5, dir: [0.15, 1, 0], spread: 0.2, speed: 1.4 + s.state * 3, drag: 0.6, size: 0.55, life: 2.2 });
    }
  }

  // Mắt sáng vây ngoài rìa tối, càng lâu càng gần.
  #stare() {
    const { rules: h, game: g } = this, p = g.player, k = Math.min(1, Math.max(0, (h.dark - h.def.warn * 0.55) / (h.def.warn * 0.45)));
    if (k <= 0) this.eyeAt = 0;
    else if (!this.eyeAt) {
      this.eyeAt = 1;
      this.eyes.forEach((o, i) => {
        o.x = NaN;
        for (let t = 0; t < 8 && !(o.x === o.x); t++) { const a = i * 1.257 + t * 0.7 + p.x, r = 5.2 + ((i * 7 + t) % 4) * 0.7, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (canStand(h.map, x, z, 0.4) && !h.lit({ x, z })) Object.assign(o, { x, z }); }
      });
    }
    for (const o of this.eyes) {
      o.m.visible = k > 0 && o.x === o.x;
      o.u.uPower.value = k;
      if (o.m.visible) o.m.position.set(o.x, 0.75, o.z);
    }
  }
}
