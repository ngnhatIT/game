import * as THREE from 'three';
import { fxMaterial } from './particles.js';
import { Kit, makeMaterial, mat, ball, cyl, rock, ring, blade, tube, robe } from '../entities/models/kit.js';

const QUAD = new THREE.PlaneGeometry(2, 2);
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

// Quả cầu lửa có đuôi: 1 quad luôn xoay mặt về camera và kéo dài ngược hướng bay.
export function createComet() {
  const u = { uTime: { value: 0 }, uColor: { value: new THREE.Color(1, 0.4, 0.1) }, uDir: { value: new THREE.Vector3() }, uSize: { value: 0.3 }, uLen: { value: 6 } };
  const mesh = new THREE.Mesh(QUAD, fxMaterial(u, /* glsl */`
    uniform vec3 uDir; uniform float uSize, uLen; varying vec2 vP; varying float vL;
    void main(){
      vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.);
      vec3 d3 = (viewMatrix*vec4(uDir,0.)).xyz; vec2 d = d3.xy; float l = length(d);
      vec2 e = l > .001 ? d/l : vec2(0.,1.), s = vec2(-e.y, e.x);
      vL = 1.2 + uLen*l;
      vP = vec2(position.x*1.6, position.y > 0. ? 1.6 : -vL);
      // Đuôi giữ đúng độ sâu theo hướng bay, nếu không sẽ xuyên xuống sàn
      gl_Position = projectionMatrix*(c + vec4((s*vP.x + e*vP.y)*uSize, position.y > 0. ? 0. : -d3.z*uLen*uSize, 0.));
    }`, /* glsl */`
    uniform vec3 uColor; uniform float uTime; varying vec2 vP; varying float vL;
    void main(){
      float r = length(vP), back = max(0., -vP.y)/vL;
      float n = fbm(vec2(vP.x*1.6, vP.y*.9+uTime*9.)), n2 = vn(vec2(vP.x*4., vP.y*2.+uTime*16.));
      float w = mix(1.05, .25, back);
      float flame = smoothstep(w, 0., abs(vP.x+(n-.5)*back*1.6))*smoothstep(1., .1, back+(n-.35)*.55)*smoothstep(1.,.7,back)*smoothstep(1.1,.2,vP.y);
      float core = exp(-r*r*5.), halo = exp(-r*2.1)*smoothstep(1.6,1.,r)*.5;
      float hot = pow(flame,2.)*(.6+n2);
      gl_FragColor = vec4(uColor*(flame*1.2+halo*.8+hot*1.2+core*1.6)+core*core*.8, flame*.25);
    }`));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, u };
}

export function createProjectileVisual() {
  const group = new THREE.Group();
  const { mesh, u } = createComet();
  group.add(mesh);
  const last = new THREE.Vector3(NaN, 0, 0), d = new THREE.Vector3();
  return {
    group,
    set(color, size = 0.3) {
      u.uColor.value.set(color);
      u.uSize.value = size;
      u.uDir.value.set(0, 0, 0);
      last.x = NaN; // đạn lấy lại từ pool: quên vị trí cũ
    },
    update(time) {
      u.uTime.value = time;
      d.subVectors(group.position, last);
      const l = d.length();
      if (l > 1e-4) u.uDir.value.copy(d).divideScalar(l);
      last.copy(group.position);
    },
  };
}

const GEM = mat(0x111111, 0, 0.2, 0.9);
const GOLD = mat(0xffc248, 0.9, 0.25);
const STEEL = mat(0xb9bfca, 0.95, 0.3, 0.55);
const LEATHER = mat(0x4a2f1e, 0, 0.8);
const BUILD = {
  gold(k) {
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, r = 0.055 * Math.sqrt(i);
      k.add(cyl(0.075, 0.075, 0.022, 12), GOLD, [Math.cos(a) * r, 0.03 + Math.max(0, 0.15 - r * 0.65), Math.sin(a) * r], [Math.sin(i * 5) * 0.6, i, Math.cos(i * 3) * 0.6]);
    }
  },
  weapon(k) {
    for (const s of [-1, 1]) k.add(blade([[0.1, 0], [0.5, 0], [0.95, 0]], [[0.1, 0.06], [0.5, 0.065], [0.8, 0.055], [0.96, 0.002]], 0.022), STEEL, [0, 0, 0], [0, 0, 0], [1, 1, s]);
    k.add(tube([[0, 0.15, -0.2], [0, 0.08, 0], [0, 0.15, 0.2]], [0.012, 0.034, 0.012]), GOLD);
    k.add(cyl(0.024, 0.024, 0.2), LEATHER, [0, -0.03, 0]);
    k.add(ball(0.042, 8, 6), GEM, [0, -0.15, 0]);
  },
  armor(k) {
    k.add(robe([[0.55, 0.11, 0.1], [0.48, 0.22, 0.14], [0.3, 0.23, 0.18], [0.05, 0.16, 0.13], [-0.05, 0.2, 0.16]], { depth: 0, tatter: 0, seg: 14, sway: 0 }), STEEL, [0, 0, 0], [0, 0, 0], 1, true);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.add(ball(1, 12, 6), i ? STEEL : GOLD, [s * (0.25 + i * 0.05), 0.5 - i * 0.06, 0], [0, 0, s * (-0.4 - i * 0.2)], [0.12, 0.065, 0.14]);
    k.add(rock(0.05), GEM, [0, 0.36, 0.18], [0, 0, 0], 1, true);
  },
  ring(k) {
    k.add(ring(0.17, 0.034, 28), GOLD, [0, 0.2, 0]);
    k.add(cyl(0.075, 0.04, 0.06, 8), GOLD, [0, 0.4, 0]);
    k.add(rock(0.085, 0), GEM, [0, 0.47, 0], [0.5, 0.3, 0], 1, true);
  },
};
const dropGeo = {};
const geoFor = (kind) => {
  if (!dropGeo[kind]) { const k = new Kit(); BUILD[kind](k); dropGeo[kind] = k.build(); }
  return dropGeo[kind];
};

export function createDropVisual() {
  const group = new THREE.Group();
  const itemMat = makeMaterial(0xffffff), iu = itemMat.userData.u;
  const item = new THREE.Mesh(geoFor('gold'), itemMat);
  item.castShadow = true;
  const u = { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uH: { value: 1 }, uW: { value: 0.3 }, uPow: { value: 1 } };
  const beam = new THREE.Mesh(QUAD, fxMaterial(u, /* glsl */`
    uniform float uH, uW; varying vec2 vP;
    void main(){
      vP = vec2(position.x, position.y*.5+.5);
      vec4 w = modelMatrix*vec4(0.,0.,0.,1.);
      vec3 side = normalize(cross(vec3(0.,1.,0.), cameraPosition-w.xyz));
      gl_Position = projectionMatrix*viewMatrix*vec4(w.xyz+side*position.x*uW+vec3(0.,vP.y*uH,0.), 1.);
    }`, /* glsl */`
    uniform vec3 uColor; uniform float uTime, uPow, uH; varying vec2 vP;
    void main(){
      float x = abs(vP.x), y = vP.y;
      float n = fbm(vec2(vP.x*3.+uTime*.25, y*uH*.7-uTime*1.3));
      float core = exp(-x*x*90.), shaft = exp(-x*x*9.)*(.25+.9*n)*smoothstep(1.,.75,x);
      float f = pow(max(1.-y,0.),1.5)*smoothstep(0.,.02,y);
      float motes = smoothstep(.93,1.,vn(vec2(vP.x*9., y*uH*4.-uTime*2.4)))*smoothstep(1.,.3,x);
      gl_FragColor = vec4((uColor*(core*2.6+shaft*.8+motes*1.6)+core*.35)*f*uPow, 0.);
    }`));
  const glow = new THREE.Mesh(FLAT, fxMaterial({ uTime: u.uTime, uColor: u.uColor, uPow: u.uPow }, /* glsl */`
    varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, /* glsl */`
    uniform vec3 uColor; uniform float uTime, uPow; varying vec2 vP;
    void main(){
      float r=length(vP), a=atan(vP.y,vP.x);
      float rays = pow(.5+.5*sin(a*7.+uTime*.8),4.)*pow(.5+.5*sin(a*3.-uTime*.5),2.);
      float I = exp(-r*4.5)*.9 + rays*smoothstep(1.,.15,r)*.45*uPow + smoothstep(.05,0.,abs(r-.52-.03*sin(uTime*2.5)))*.55*uPow;
      gl_FragColor = vec4(uColor*I*smoothstep(1.,.8,r), 0.);
    }`));
  glow.position.y = 0.05;
  glow.renderOrder = 1;
  beam.renderOrder = 3;
  beam.frustumCulled = false;
  group.add(item, beam, glow);
  let kindNow = 'gold';
  const seed = Math.random() * 10;
  return {
    group,
    set(kind, color, rarity = 0) {
      kindNow = kind;
      item.geometry = geoFor(kind);
      const gold = kind === 'gold';
      u.uColor.value.set(gold ? 0xffb52e : color);
      iu.uGlowColor.value.copy(u.uColor.value);
      iu.uGlow.value = gold ? 0 : 0.4 + rarity * 0.2;
      beam.visible = !gold;
      u.uH.value = [1.6, 3, 5, 9][rarity];
      u.uW.value = [0.22, 0.34, 0.48, 0.75][rarity];
      u.uPow.value = gold ? 0.25 : [0.35, 0.7, 1, 1.6][rarity];
      glow.scale.setScalar(gold ? 0.55 : [0.6, 0.85, 1.1, 1.7][rarity]);
      item.scale.setScalar(gold ? 1.2 : 1.15);
      item.rotation.set(0, seed, 0);
      item.position.y = 0;
    },
    update(time) {
      u.uTime.value = iu.uTime.value = time;
      if (kindNow === 'gold') return;
      item.rotation.y = time * 1.3 + seed;
      item.rotation.z = kindNow === 'weapon' ? 0.35 : 0;
      item.position.y = 0.38 + Math.sin(time * 2 + seed) * 0.07;
    },
  };
}
