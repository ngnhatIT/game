import * as THREE from 'three';
import { fxMaterial } from './particles.js';
import { dropMaterial, prop } from '../world/propModels.js';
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
const DARKSTEEL = mat(0x4a4148, 0.95, 0.28, 0.95); // đồ Huyền Thoại: thép đen, mép lưỡi rực màu món đồ
const LEATHER = mat(0x4a2f1e, 0, 0.8);
const BONE = mat(0xe2d4b0, 0, 0.5);
// Tham số thứ hai: bản Huyền Thoại có hình dáng riêng, nhận ra được từ xa.
const BUILD = {
  gold(k) {
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, r = 0.055 * Math.sqrt(i);
      k.add(cyl(0.075, 0.075, 0.022, 12), GOLD, [Math.cos(a) * r, 0.03 + Math.max(0, 0.15 - r * 0.65), Math.sin(a) * r], [Math.sin(i * 5) * 0.6, i, Math.cos(i * 3) * 0.6]);
    }
  },
  // Nguyên liệu: chùm mảnh tinh thể mang màu của chất, khác hẳn đống vàng.
  mat(k) {
    for (const [x, y, z, s, a] of [[0, 0.2, 0, 1, 0.1], [0.13, 0.1, 0.05, 0.62, -0.6], [-0.12, 0.11, 0.06, 0.7, 0.6], [0.02, 0.08, -0.13, 0.5, 0.2]]) k.add(rock(0.11), GEM, [x, y, z], [a * 0.5, x * 9, a], [s * 0.6, s * 1.7, s * 0.6], true);
  },
  weapon(k, legend) {
    k.add(tube([[0, -0.38, 0.05], [0, 0.05, -0.03], [0, 0.42, 0.02], [0, 0.76, 0]], [0.018, 0.024, 0.022, 0.026]), LEATHER);
    k.add(blade([[0.84, -0.06], [0.93, 0.24], [0.83, 0.52], [0.55, 0.74]], [[0.68, -0.02], [0.75, 0.24], [0.68, 0.46], [0.55, 0.74]], 0.024, 18), legend ? DARKSTEEL : STEEL);
    for (const y of [0.7, 0.3, -0.12]) k.add(cyl(0.034, 0.034, 0.035, 8), GOLD, [0, y, 0]);
    k.add(ball(0.045, 8, 6), GEM, [0, 0.77, -0.03]);
    k.add(tube([[0, -0.36, 0.05], [0, -0.45, 0.06], [0, -0.52, 0.05]], [0.026, 0.02, 0.002], 5), GOLD);
    if (!legend) return;
    k.add(blade([[0.84, 0.02], [0.96, -0.16], [0.9, -0.36], [0.7, -0.5]], [[0.7, 0], [0.76, -0.14], [0.76, -0.3], [0.7, -0.5]], 0.022), DARKSTEEL);
    for (const [z, l] of [[0.06, 0.24], [-0.08, 0.2], [0.24, 0.13]]) k.add(tube([[0, 0.86, z], [0, 0.88 + l * 0.6, z * 1.2], [0, 0.88 + l, z * 1.9]], [0.026, 0.018, 0.002], 5), BONE);
    k.add(ball(0.085, 10, 8), BONE, [0, 0.77, -0.01], [0, 0, 0], [0.85, 1, 1.1]);
    for (const s of [-1, 1]) k.add(ball(0.03, 6, 5), GEM, [s * 0.058, 0.785, 0.045]);
  },
  armor(k, legend) {
    k.add(robe([[0.55, 0.11, 0.1], [0.48, 0.22, 0.14], [0.3, 0.23, 0.18], [0.05, 0.16, 0.13], [-0.05, 0.2, 0.16]], { depth: 0, tatter: 0, seg: 14, sway: 0 }), legend ? mat(0x3a3238, 0.95, 0.3) : STEEL, [0, 0, 0], [0, 0, 0], 1, true);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.add(ball(1, 12, 6), i ? STEEL : GOLD, [s * (0.25 + i * 0.05), 0.5 - i * 0.06, 0], [0, 0, s * (-0.4 - i * 0.2)], [0.12, 0.065, 0.14]);
    k.add(rock(0.05), GEM, [0, 0.36, 0.18], [0, 0, 0], 1, true);
    if (!legend) return;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) k.add(tube([[s * (0.22 + i * 0.05), 0.53 - i * 0.03, 0.04 - i * 0.05], [s * (0.3 + i * 0.07), 0.68 - i * 0.05, 0], [s * (0.29 + i * 0.11), 0.86 - i * 0.12, -0.05]], [0.034, 0.024, 0.002], 5), BONE);
      // Xương sườn ôm trước ngực, khe hở hắt sáng từ viên đá.
      for (let i = 0; i < 3; i++) k.add(tube([[s * 0.21, 0.36 - i * 0.09, 0.06], [s * 0.16, 0.34 - i * 0.09, 0.18], [s * 0.035, 0.31 - i * 0.09, 0.215]], [0.02, 0.022, 0.012], 5), GOLD);
    }
    k.add(rock(0.075), GEM, [0, 0.4, 0.19], [0.4, 0.4, 0], 1, true);
  },
  ring(k, legend) {
    k.add(ring(0.17, 0.034, 28), GOLD, [0, 0.2, 0]);
    k.add(cyl(0.075, 0.04, 0.06, 8), GOLD, [0, 0.4, 0]);
    k.add(rock(legend ? 0.115 : 0.085, 0), GEM, [0, legend ? 0.5 : 0.47, 0], [0.5, 0.3, 0], 1, true);
    if (!legend) return;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      k.add(tube([[c * 0.06, 0.4, s * 0.06], [c * 0.15, 0.49, s * 0.15], [c * 0.085, 0.62, s * 0.085]], [0.02, 0.016, 0.002], 5), BONE);
    }
    for (const s of [-1, 1]) k.add(tube([[s * 0.17, 0.12, 0], [s * 0.25, 0.26, 0], [s * 0.2, 0.4, 0]], [0.004, 0.024, 0.002], 5), GOLD);
  },
};
Object.assign(BUILD, {
  offhand(k, legend) {
    k.add(ball(0.17, 14, 10), BONE, [0, 0.34, 0], [0, 0, 0], [0.88, 1, 1.05]);
    k.add(cyl(0.09, 0.075, 0.12, 8), BONE, [0, 0.17, 0.06]);
    for (const s of [-1, 1]) k.add(ball(0.045, 8, 6), GEM, [s * 0.065, 0.35, 0.15]);
    k.add(ring(0.16, 0.022, 20), GOLD, [0, 0.42, 0], [Math.PI / 2, 0, 0]);
    k.add(cyl(0.13, 0.17, 0.05, 10), GOLD, [0, 0.06, 0]);
    if (!legend) return;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.add(tube([[Math.cos(a) * 0.13, 0.44, Math.sin(a) * 0.13], [Math.cos(a) * 0.2, 0.56, Math.sin(a) * 0.2], [Math.cos(a) * 0.13, 0.7, Math.sin(a) * 0.13]], [0.026, 0.018, 0.002], 5), DARKSTEEL); }
  },
  helm(k, legend) {
    k.add(robe([[0.52, 0.03, 0.03], [0.47, 0.15, 0.16], [0.32, 0.2, 0.21], [0.12, 0.19, 0.2]], { depth: 0, tatter: 0, seg: 16, sway: 0 }), legend ? DARKSTEEL : STEEL, [0, 0, 0], [0, 0, 0], 1, true);
    k.add(ring(0.2, 0.024, 22), GOLD, [0, 0.31, 0], [Math.PI / 2, 0, 0]);
    k.add(cyl(0.022, 0.03, 0.24, 6), GOLD, [0, 0.24, 0.205]);
    for (const s of [-1, 1]) k.add(ball(0.035, 8, 6), GEM, [s * 0.085, 0.26, 0.185]);
    for (const s of [-1, 1]) k.add(tube([[s * 0.18, 0.38, 0], [s * (legend ? 0.36 : 0.27), 0.48, 0], [s * (legend ? 0.34 : 0.27), legend ? 0.82 : 0.6, 0.02]], [0.045, 0.034, 0.002], 6), BONE);
    if (legend) for (let i = -1; i < 2; i++) k.add(tube([[i * 0.08, 0.46, 0.08], [i * 0.1, 0.6, 0.06], [i * 0.11, 0.76 - Math.abs(i) * 0.08, 0.02]], [0.024, 0.016, 0.002], 5), GOLD);
  },
  gloves(k, legend) {
    for (const s of [-1, 1]) {
      const x = s * 0.17;
      k.add(cyl(0.11, 0.075, 0.2, 10), legend ? DARKSTEEL : STEEL, [x, 0.12, 0]);
      k.add(ring(0.1, 0.018, 16), GOLD, [x, 0.21, 0], [Math.PI / 2, 0, 0]);
      k.add(ball(0.09, 10, 8), LEATHER, [x, 0.32, 0], [0, 0, 0], [0.9, 1, 0.55]);
      for (let i = -1; i < 3; i++) k.add(tube([[x + i * 0.04 - 0.02, 0.37, 0], [x + i * 0.05 - 0.02, 0.47, 0.02], [x + i * 0.05 - 0.02, legend ? 0.62 : 0.54, 0.08]], [0.022, 0.018, legend ? 0.002 : 0.012], 5), legend ? BONE : LEATHER);
      k.add(rock(0.04), GEM, [x, 0.32, 0.055], [0, 0, 0], 1, true);
    }
  },
  boots(k, legend) {
    for (const s of [-1, 1]) {
      const x = s * 0.13;
      k.add(cyl(0.1, 0.075, 0.34, 10), LEATHER, [x, 0.27, -0.05]);
      k.add(ball(0.09, 10, 8), legend ? DARKSTEEL : STEEL, [x, 0.07, 0.05], [0, 0, 0], [0.85, 0.75, 1.9]);
      k.add(ring(0.1, 0.02, 16), GOLD, [x, 0.43, -0.05], [Math.PI / 2, 0, 0]);
      k.add(cyl(0.04, 0.055, 0.2, 6), legend ? DARKSTEEL : STEEL, [x, 0.27, 0.035]);
      k.add(rock(0.035), GEM, [x, 0.36, 0.055], [0, 0, 0], 1, true);
      if (legend) k.add(tube([[x + s * 0.08, 0.36, -0.08], [x + s * 0.19, 0.44, -0.14], [x + s * 0.21, 0.6, -0.2]], [0.03, 0.02, 0.002], 5), BONE);
    }
  },
  amulet(k, legend) {
    k.add(ring(0.2, 0.014, 28), GOLD, [0, 0.44, 0], [0, 0, 0], [0.85, 1.1, 1]);
    k.add(ring(0.085, 0.024, 18), GOLD, [0, 0.15, 0.01]);
    k.add(rock(legend ? 0.1 : 0.07, 0), GEM, [0, 0.15, 0.01], [0.5, 0.3, 0], 1, true);
    for (const s of [-1, 1]) k.add(tube([[s * 0.07, 0.1, 0], [s * 0.12, 0.03, 0.01], [s * 0.1, legend ? -0.14 : -0.06, 0.02]], [0.02, 0.014, 0.002], 5), BONE);
    if (legend) for (const s of [-1, 1]) k.add(tube([[s * 0.09, 0.18, 0], [s * 0.22, 0.24, 0], [s * 0.3, 0.38, -0.02]], [0.024, 0.016, 0.002], 5), DARKSTEEL);
  },
});
const dropGeo = {};
const geoFor = (kind, legend) => {
  const key = kind + (legend ? '+' : '');
  if (!dropGeo[key]) { const k = new Kit(); BUILD[kind](k, legend); dropGeo[key] = k.build(); }
  return dropGeo[key];
};

const LAND = 0.45; // khớp thời gian món đồ bay vòng cung trong drops.js
const FACE = { weapon: -Math.PI / 4, offhand: Math.PI / 4, helm: Math.PI / 4, armor: Math.PI / 4, gloves: Math.PI / 4, boots: Math.PI / 4, amulet: Math.PI / 4, ring: Math.PI / 4, mat: 0 };
const HOVER = { weapon: 0.55, offhand: 0.42, helm: 0.42, armor: 0.42, gloves: 0.42, boots: 0.42, amulet: 0.5, ring: 0.42, mat: 0.2 };
const TILT = 0.35; // vũ khí nằm nghiêng
const STEEP = 1.7; // tan góc nhìn xuống của CameraRig với món ở gần mép dưới màn hình (giữa màn hình là 1)

/** Lưới gốc ở giữa phải nâng thêm bao nhiêu để phần chìa về phía máy quay, bị chiếu thấp xuống, không rơi vào nhãn tên dù món xoay hướng nào. */
function overhang({ userData, boundingBox, attributes: { position } }, tilt) {
  if (userData.overhang === undefined) {
    const p = new THREE.Vector3(), axis = new THREE.Vector3(0, 0, 1);
    userData.overhang = 0;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyAxisAngle(axis, tilt);
      userData.overhang = Math.max(userData.overhang, Math.hypot(p.x, p.z) * STEEP - p.y - boundingBox.max.y);
    }
  }
  return userData.overhang;
}

const VS_BEAM = /* glsl */`
  uniform float uH, uW, uAge; varying vec2 vP;
  void main(){
    // Phóng vọt lên lúc món đồ chạm đất rồi co về đúng tầm.
    float t = max(uAge-${LAND}, 0.), up = 1.-exp(-t*9.)*cos(t*11.);
    vP = vec2(position.x*uW, position.y*.5+.5);
    vec4 w = modelMatrix*vec4(0.,0.,0.,1.);
    vec3 side = normalize(cross(vec3(0.,1.,0.), cameraPosition-w.xyz));
    gl_Position = projectionMatrix*viewMatrix*vec4(w.xyz+side*vP.x+vec3(0.,vP.y*uH*up,0.), 1.);
  }`;
const FS_BEAM = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uAge, uPow, uH, uW, uShaft, uLegend, uRaise; varying vec2 vP;
  void main(){
    float x = abs(vP.x)/uShaft, y = vP.y, h = y*uH, t = max(uAge-${LAND}, 0.);
    float n = fbm(vec2(vP.x/uShaft*3.+uTime*.25, h*.7-uTime*1.3));
    float core = exp(-x*x*90.), shaft = exp(-x*x*9.)*(.25+.9*n)*smoothstep(1.,.75,x);
    float f = pow(max(1.-y,0.),1.5)*smoothstep(0.,.02,y);
    float motes = smoothstep(.93,1.,vn(vec2(vP.x/uShaft*9., h*4.-uTime*2.4)))*smoothstep(1.,.3,x);
    float flare = exp(-t*3.2)*step(.0001,t);
    vec3 c = (uColor*(core*2.6+shaft*.8+motes*1.6)+core*.35)*f*(1.+flare*1.4);
    if (uLegend > .5) {
      c *= mix(.12, 1., smoothstep(1.7, 3., h-uRaise)); // chừa chỗ cho món đồ, không nung trắng nó
      // Hai dải lửa xoắn quanh cột; nửa vòng phía sau mờ đi để thấy chiều sâu.
      for (float s=0.; s<2.; s++) {
        float a = h*1.9-uTime*3.2+s*3.14159, rad = .5*smoothstep(0.,.12,y)*(1.-y*.45);
        float d = (vP.x-cos(a)*rad)/(.035+.05*n), back = .5+.5*sin(a);
        c += (uColor*1.7+.25*back)*exp(-d*d)*(.18+.95*back)*f*smoothstep(.04,.16,y);
      }
      // Tia hào quang xòe sau món đồ.
      vec2 q = vec2(vP.x, h-uRaise-1.8); float r = length(q), g = atan(q.y,q.x);
      float rays = pow(.5+.5*sin(g*9.+uTime*.7),6.)*.9+pow(.5+.5*sin(g*5.-uTime*.45+2.),5.);
      c += uColor*(rays*.5*smoothstep(.18,.4,r)+.16)*exp(-r*2.3)*(1.+flare*2.);
      // Tàn lửa nhỏ bay lên, lắc lư.
      vec2 e = vec2(vP.x*7.+sin(h*2.+uTime)*.5, h*3.2-uTime*2.1), id = floor(e), w = fract(e)-.5;
      float on = step(.8, h21(id)), tw = .5+.5*sin(uTime*7.+h21(id+3.)*40.);
      c += (uColor+.2)*on*tw*smoothstep(.17,0.,length(w))*2.2*smoothstep(1.,.55,y)*smoothstep(0.,.05,y);
      c *= smoothstep(uW, uW*.72, abs(vP.x));
    }
    gl_FragColor = vec4(c*uPow, 0.);
  }`;

const VS_GROUND = 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FS_GLOW = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uPow; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x);
    float rays = pow(.5+.5*sin(a*7.+uTime*.8),4.)*pow(.5+.5*sin(a*3.-uTime*.5),2.);
    float I = exp(-r*4.5)*.9 + rays*smoothstep(1.,.15,r)*.45*uPow + smoothstep(.05,0.,abs(r-.52-.03*sin(uTime*2.5)))*.55*uPow;
    gl_FragColor = vec4(uColor*I*smoothstep(1.,.8,r), 0.);
  }`;
// Ấn mặt trời đen: chỉ Huyền Thoại trở lên, tự khắc ra khi món đồ chạm đất.
const FS_SEAL = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uAge, uPow; varying vec2 vP;
  float line(float x, float w){ float e=fwidth(x)+1e-4; return smoothstep(w+e, w-e*.2, abs(x)); }
  void main(){
    float r=length(vP), t=max(uAge-${LAND},0.), a=atan(vP.y,vP.x), I=0.;
    if (r > 1. || uAge < ${LAND}) discard;
    float grow=1.-exp(-t*5.), b=a+uTime*.18, u=abs(fract(b/6.28318*12.)-.5)*2.;
    I+=line(r-.68,.006)+line(r-.62,.004)+line(r-.34,.005);
    I+=line(r-mix(.38,.585,pow(u,1.6)),.005)*.9; // mười hai tia nhọn
    float v=abs(fract((a-uTime*.3)/6.28318*36.)-.5)*2.;
    I+=smoothstep(.62,.5,v)*smoothstep(.012,.0,abs(r-.65)-.012)*.8;
    I*=step(r,grow*.72)*(1.+exp(-t*2.5)*2.);
    float n=vn(vec2(a*4.,r*5.-uTime*.8)), k=fract(t*.42);
    float pulse=exp(-pow((r-.68-k*.3)*30.,2.))*(1.-k)*.6;
    float shock=exp(-pow((r-(1.-exp(-t*4.2)))*16.,2.))*exp(-t*2.6)*2.6;
    float haze=smoothstep(.75,.1,r)*(.1+.16*n);
    float m=smoothstep(1.,.9,r);
    gl_FragColor=vec4(uColor*(I*(.72+.2*sin(uTime*2.2))+pulse+shock+haze)*m*uPow, smoothstep(.75,.3,r)*.38*grow);
  }`;

export function createDropVisual() {
  const group = new THREE.Group();
  const itemMat = makeMaterial(0xffffff), iu = itemMat.userData.u;
  const item = new THREE.Mesh(geoFor('gold'), itemMat);
  item.castShadow = true;
  const val = (value) => ({ value });
  const u = {
    uTime: val(0), uAge: val(0), uColor: val(new THREE.Color()), uH: val(1), uW: val(0.3), uShaft: val(0.3), uPow: val(1), uLegend: val(0), uRaise: val(0),
  };
  const beam = new THREE.Mesh(QUAD, fxMaterial(u, VS_BEAM, FS_BEAM));
  const glow = new THREE.Mesh(FLAT, fxMaterial({ uTime: u.uTime, uColor: u.uColor, uPow: u.uPow }, VS_GROUND, FS_GLOW));
  const seal = new THREE.Mesh(FLAT, fxMaterial({ uTime: u.uTime, uAge: u.uAge, uColor: u.uColor, uPow: val(0.7) }, VS_GROUND, FS_SEAL));
  beam.name = 'beam';
  seal.name = 'seal';
  glow.position.y = 0.05;
  seal.position.y = 0.04;
  glow.renderOrder = seal.renderOrder = 1;
  beam.renderOrder = 3;
  beam.frustumCulled = false;
  group.add(item, beam, glow, seal);
  let kindNow = 'gold', born = NaN, size = 1, lift = 0, foot = 0, face = 0;
  const seed = Math.random() * 10, skins = new Map(); // vật liệu của gói -> bản có viền theo màu món này; mỗi gói dựng một lần, lấy lại từ pool thì dùng tiếp
  return {
    group,
    /** `art`: mã hình của món; không có, hoặc gói lưới tải hỏng, thì hiện hình dựng bằng code theo `kind`. */
    set(kind, color, rarity = 0, art = null) {
      const own = prop(`item_${art}`), gold = kind === 'gold', legend = !gold && rarity >= 3;
      kindNow = kind;
      born = NaN; // lấy lại từ pool: diễn lại màn chạm đất ở lần cập nhật đầu
      u.uAge.value = 0;
      item.geometry = own?.geometry ?? geoFor(kind, legend);
      if (own && !skins.has(own.material)) skins.set(own.material, dropMaterial(own.material, u.uColor));
      item.material = own ? skins.get(own.material) : itemMat;
      foot = own ? own.geometry.boundingBox.max.y : 0; // lưới mới có gốc ở giữa, hình cũ có gốc ở chân
      face = own ? Math.PI / 4 : FACE[kind];
      u.uColor.value.set(gold ? 0xffb52e : color);
      iu.uGlowColor.value.copy(u.uColor.value);
      iu.uGlow.value = gold ? 0 : [0.4, 0.6, 0.8, 1.15, 1.35][rarity];
      beam.visible = !gold;
      seal.visible = legend;
      seal.scale.setScalar(rarity > 3 ? 2.05 : 1.45);
      u.uLegend.value = legend ? 1 : 0;
      u.uH.value = [1.6, 3, 5, 6.2, 9.5][rarity];
      u.uShaft.value = [0.22, 0.34, 0.48, 0.75, 1][rarity];
      u.uW.value = legend ? 2 * u.uShaft.value : u.uShaft.value;
      u.uPow.value = gold ? 0.25 : [0.35, 0.7, 1, 1, 1.1][rarity];
      glow.scale.setScalar(gold ? 0.55 : [0.6, 0.85, 1.1, 1.2, 1.5][rarity]);
      size = gold ? 1.2 : [1.15, 1.15, 1.2, 1.5, 1.7][rarity];
      u.uRaise.value = own ? overhang(own.geometry, kind === 'weapon' ? TILT : 0) * size : 0;
      // Lưới mới: đáy nằm trên mép trên của nhãn tên (overlay.js đặt nhãn từ độ cao 0,7), nhãn bậc cao thì dày hơn.
      lift = own ? (kind === 'mat' ? 1.1 : legend ? 1.4 : 1.2) + u.uRaise.value : gold ? 0 : HOVER[kind] + (legend ? 0.25 : 0);
      item.scale.setScalar(size);
      item.rotation.set(0, seed, 0);
      item.position.y = foot * size;
    },
    update(time) {
      if (Number.isNaN(born)) born = time;
      const age = u.uAge.value = time - born, t = Math.max(0, age - LAND);
      u.uTime.value = iu.uTime.value = time;
      if (kindNow === 'gold') return;
      // Đang bay thì lộn nhanh; chạm đất thì nẩy phồng rồi lơ lửng.
      const rise = 1 - Math.exp(-t * 6);
      item.scale.setScalar(size * (1 + 0.35 * Math.exp(-t * 7) * Math.sin(t * 16)));
      // Đưa mặt đẹp về phía camera rồi chỉ đung đưa: xoay tròn thì lưỡi hái có nửa vòng chỉ còn là một nét.
      item.rotation.y = face + Math.sin(time * 1.1 + seed) * 0.75 + (1 - rise) * 9;
      item.rotation.z = kindNow === 'weapon' ? TILT : 0;
      item.position.y = foot * size + lift * rise + Math.sin(time * 2 + seed) * 0.07 * rise;
    },
  };
}
