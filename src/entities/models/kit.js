// Bộ dựng hình thủ công: gộp nhiều mảnh thành 1 geometry kèm thuộc tính vật liệu theo đỉnh.
import * as THREE from 'three';

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const C = new THREE.Color();

// Vật liệu của mảnh: màu, kim loại, nhám, phát sáng.
export const mat = (color, metal = 0, rough = 0.85, glow = 0) => ({ color, metal, rough, glow });

export class Kit {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.pbr = []; this.sway = [];
  }

  add(geo, m, p = [0, 0, 0], r = [0, 0, 0], s = 1, flat = false) {
    const sc = typeof s === 'number' ? [s, s, s] : s;
    M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), S.set(...sc));
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(M);
    const mirrored = sc[0] * sc[1] * sc[2] < 0;
    if (flat) g.computeVertexNormals();
    const { position: gp, normal: gn, glow: gg, sway: gs } = g.attributes;
    C.set(m.color);
    for (let i = 0; i < gp.count; i++) {
      // Tỉ lệ âm lật chiều tam giác nên phải đảo thứ tự đỉnh.
      const j = mirrored ? i - (i % 3) + [0, 2, 1][i % 3] : i;
      const f = mirrored && flat ? -1 : 1;
      // Tam giác suy biến cho pháp tuyến 0 -> NaN trong shader -> bloom nở thành đốm trắng.
      const ok = Math.hypot(gn.getX(j), gn.getY(j), gn.getZ(j)) > 0.5;
      const ny = ok ? gn.getY(j) * f : 1;
      this.pos.push(gp.getX(j), gp.getY(j), gp.getZ(j));
      this.nor.push(gn.getX(j) * f, ny, gn.getZ(j) * f);
      const ao = 0.72 + 0.28 * ny; // AO giả: mặt úp xuống tối hơn
      this.col.push(C.r * ao, C.g * ao, C.b * ao);
      this.pbr.push(m.metal, m.rough, m.glow * (gg ? gg.getX(j) : 1));
      this.sway.push(gs ? gs.getX(j) : 0);
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    const set = (name, arr, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, n));
    set('position', this.pos, 3);
    set('normal', this.nor, 3);
    set('color', this.col, 3);
    set('aPbr', this.pbr, 3);
    set('aSway', this.sway, 1);
    g.computeBoundingSphere();
    g.boundingSphere.radius *= 1.15; // chừa chỗ cho vải bay trong shader
    return g;
  }
}

export const ball = (r = 1, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
export const rock = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
export const ring = (r, t, n = 18, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, n, arc);

// Mặt tham số fn(u,v,out) -> [x,y,z,sway?,glow?]; both = thêm mặt sau (vải mỏng).
export function surf(nu, nv, fn, both = false) {
  const pos = [], sway = [], glow = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = fn(i / nu, j / nv);
    pos.push(p[0], p[1], p[2]); sway.push(p[3] ?? 0); glow.push(p[4] ?? 1);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (!both) return g;
  const f = g.toNonIndexed();
  const n = f.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(f.attributes)) {
    const k = a.itemSize, arr = new Float32Array(n * k * 2);
    arr.set(a.array);
    for (let i = 0; i < n; i++) {
      const j = i - (i % 3) + [0, 2, 1][i % 3];
      for (let c = 0; c < k; c++) arr[(n + i) * k + c] = a.array[j * k + c] * (name === 'normal' ? -1 : 1);
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, k));
  }
  return out;
}

const lerpArr = (a, t) => {
  const x = t * (a.length - 1), i = Math.min(a.length - 2, Math.floor(x));
  return a[i] + (a[i + 1] - a[i]) * (x - i);
};

// Ống thuôn chạy theo đường cong: tay chân, sừng, gai, xương sườn, cán vũ khí.
export function tube(points, radii, sides = 6, steps = points.length * 3) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const { normals, binormals } = curve.computeFrenetFrames(steps, false);
  const c = new THREE.Vector3();
  // Thêm vòng bán kính 0 ở hai đầu để bịt kín.
  return surf(sides, steps + 2, (u, v) => {
    const row = Math.round(v * (steps + 2));
    const k = Math.min(steps, Math.max(0, row - 1));
    const r = row === 0 || row === steps + 2 ? 0 : lerpArr(radii, k / steps);
    curve.getPoint(k / steps, c);
    const a = u * Math.PI * 2, n = normals[k], b = binormals[k];
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    return [c.x + n.x * x + b.x * y, c.y + n.y * x + b.y * y, c.z + n.z * x + b.z * y];
  });
}

const hash = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// Áo choàng/váy: profile [[y, rx, rz], ...] từ trên xuống, có nếp gấp và gấu rách; gap = góc hở phía trước.
export function robe(profile, { seg = 40, rows = 9, folds = 9, depth = 0.1, tatter = 0.12, sway = 1, seed = 1, gap = 0 } = {}) {
  const ys = profile.map((p) => p[0]), xs = profile.map((p) => p[1]), zs = profile.map((p) => p[2]);
  return surf(seg, rows, (u, v) => {
    const i = Math.round(u * seg) % (gap ? seg + 1 : seg);
    const a = -(gap / 2 + (i / seg) * (Math.PI * 2 - gap));
    const f = 1 + depth * v * (Math.sin(a * folds + seed) + 0.5 * Math.sin(a * (folds * 2 - 3) + seed * 2.3));
    const rag = v === 1 ? tatter * (hash(i + seed * 50) - 0.25) * (i % 2 ? 1.5 : 0.5) : 0;
    return [Math.sin(a) * lerpArr(xs, v) * f, lerpArr(ys, v) + rag, Math.cos(a) * lerpArr(zs, v) * f, sway * v ** 1.4];
  }, gap > 0);
}

// Áo choàng sau lưng. sway âm: chỉ bay về sau, không theo nhịp chân.
export function cape(wTop, wBot, y0, y1, zTop, zBot, { seed = 3, tatter = 0.25, seg = 18, wrap = 0.55 } = {}) {
  return surf(seg, 9, (u, v) => {
    const i = Math.round(u * seg), x = u * 2 - 1;
    const w = wTop + (wBot - wTop) * v;
    const fold = Math.sin(x * 9 + seed) * 0.035 * v;
    const rag = v === 1 ? tatter * (hash(i + seed * 31) - 0.15) * (i % 2 ? 1.4 : 0.4) : 0;
    return [x * w, y0 + (y1 - y0) * v + rag, zTop + (zBot - zTop) * v ** 1.3 + x * x * wrap * w + fold, -(v ** 1.5)];
  }, true);
}

// Lưỡi: hai đường [y,z] sống và lưỡi cắt; mép cắt mang glow=1 nên sáng dần ra mép.
export function blade(back, edge, thick, steps = 14) {
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([y, z]) => new THREE.Vector3(0, y, z)));
  const cb = curve(back), ce = curve(edge);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const pos = [], glow = [];
  const row = (k) => {
    cb.getPoint(k / steps, a); ce.getPoint(k / steps, b);
    const my = a.y + (b.y - a.y) * 0.55, mz = a.z + (b.z - a.z) * 0.55;
    const h = thick * Math.min(1, a.distanceTo(b) / (thick * 4));
    return [[0, a.y, a.z, 0], [h, my, mz, 0], [0, b.y, b.z, 1], [-h, my, mz, 0]];
  };
  const tri = (...v) => { for (const p of v) { pos.push(p[0], p[1], p[2]); glow.push(p[3]); } };
  for (let k = 0; k < steps; k++) {
    const p = row(k), q = row(k + 1);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      tri(p[i], p[j], q[i]); tri(p[j], q[j], q[i]);
    }
  }
  const s = row(0), e = row(steps);
  tri(s[0], s[2], s[1]); tri(s[0], s[3], s[2]); tri(e[0], e[1], e[2]); tri(e[0], e[2], e[3]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  // Hướng mặt phụ thuộc chiều sống/lưỡi, kiểm tra 1 mặt rồi lật cả khối nếu ngược.
  g.computeVertexNormals();
  let vol = 0;
  for (let i = 0; i < pos.length; i += 9) {
    a.fromArray(pos, i); b.fromArray(pos, i + 3); P.fromArray(pos, i + 6);
    vol += a.dot(b.cross(P));
  }
  if (vol < 0) {
    for (const at of Object.values(g.attributes)) {
      const k = at.itemSize, r = at.array;
      for (let i = 0; i < at.count; i += 3) for (let c = 0; c < k; c++) {
        const t = r[(i + 1) * k + c]; r[(i + 1) * k + c] = r[(i + 2) * k + c]; r[(i + 2) * k + c] = t;
      }
    }
    g.computeVertexNormals();
  }
  return g;
}

const NOISE3 = /* glsl */`
float kh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float kn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

// Gọi qua material.onBeforeCompile nên `this` là material; hàm dùng chung để mọi rig chia sẻ 1 program.
function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec3 aPbr; attribute float aSway;
      uniform float uTime, uPhase, uMove;
      varying vec3 vPbr; varying vec3 vObj;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPbr = aPbr; vObj = position;
      float sw = abs(aSway);
      transformed.x += sw * sin(uTime*1.9 + position.y*5. + position.z*4.) * .025;
      transformed.z += sw * sin(uTime*1.4 + position.x*6. + position.y*3.) * .03;
      float side = smoothstep(-.12, .12, position.x)*2.-1.;
      float leg = step(0., aSway);
      transformed.z += leg * sw * side * sin(uPhase) * uMove * .17;
      transformed.y += leg * sw * max(0., side*cos(uPhase)) * uMove * .05;
      transformed.z -= sw * uMove * mix(.38, step(position.z, 0.)*.14, leg) * (1.+.25*sin(uPhase*2.+position.y*6.));`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform float uTime, uFlash, uGlow, uTint, uDissolve; uniform vec3 uGlowColor;
      varying vec3 vPbr; varying vec3 vObj; ${NOISE3}
      vec3 kBump(vec3 P, vec3 N, float h){
        vec3 sx=dFdx(P), sy=dFdy(P), r1=cross(sy,N), r2=cross(N,sx); float d=dot(sx,r1);
        if (!(abs(d) > 1e-12)) return N;
        vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*N-g); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float detail = kn(vObj*vec3(26.,15.,26.));
      float grime = kn(vObj*7.)*.6 + detail*.4;
      float melt = kn(vObj*9.)*.75 + detail*.25;
      if (melt < uDissolve*1.1-.05) discard;
      diffuseColor.rgb *= .75 + grime*1.1;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vPbr.y + (grime-.5)*.35, .12, 1.);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.x*.75;')
    .replace('#include <normal_fragment_maps>', `
      normal = kBump(-vViewPosition, normal, detail*.012*(1.-smoothstep(.25,.9,fwidth(vObj.y)*15.)));`)
    .replace('#include <emissivemap_fragment>', `
      vec3 kV = normalize(vViewPosition);
      vec3 kUp = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
      // Scene có thể không có envmap: phản chiếu trời giả để kim loại không đen.
      float sky = smoothstep(-.2, .95, dot(reflect(-kV, normal), kUp));
      totalEmissiveRadiance += diffuseColor.rgb * vPbr.x * sky * (1.1-roughnessFactor) * vec3(.62,.72,.95);
      float nv = saturate(dot(normal,kV)), rim = pow(1.-nv, 3.);
      rim *= .6 + 2.4*max(dot(normal, (viewMatrix*vec4(.35,.83,-.43,0.)).xyz), 0.); // sáng hơn ở phía có trăng
      totalEmissiveRadiance += rim * mix(vec3(.1,.13,.19), uGlowColor*.7, uTint);
      float gl = vPbr.z*vPbr.z*vPbr.z * uGlow * (.4+.8*nv*nv) * (.55 + .9*kn(vObj*11.-vec3(0.,uTime*1.4,0.)));
      float beat = .85+.15*sin(uTime*3.+vObj.y*5.);
      totalEmissiveRadiance += uGlowColor*gl*2.2*beat;
      // Glow > 1: vết nứt nóng chảy lan khắp thân (giai đoạn 2, elite).
      float crack = 1.-abs(kn(vObj*vec3(8.,6.,8.)+uTime*.04)*2.-1.);
      totalEmissiveRadiance += uGlowColor * smoothstep(.86,1.,crack) * clamp(uGlow-1.,0.,2.) * 1.6;
      totalEmissiveRadiance += uGlowColor * smoothstep(.12,0.,melt-uDissolve*1.1+.05) * step(.001,uDissolve) * 4.;`)
    .replace('#include <opaque_fragment>', `
      outgoingLight = min(mix(outgoingLight, vec3(1.7), uFlash*.85), vec3(9.));
      #include <opaque_fragment>`);
}

export function makeMaterial(glowColor) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = patch;
  m.userData.u = {
    uTime: { value: 0 }, uPhase: { value: 0 }, uMove: { value: 0 }, uFlash: { value: 0 }, uGlow: { value: 1 },
    uGlowColor: { value: new THREE.Color(glowColor) }, uTint: { value: 0 }, uDissolve: { value: 0 },
  };
  return m;
}
