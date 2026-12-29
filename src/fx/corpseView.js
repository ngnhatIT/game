import * as THREE from 'three';
import { fxMaterial } from './particles.js';
import { Kit, makeMaterial, mat, ball, box, rock, surf, tube } from '../entities/models/kit.js';

const MAX = 40, FADE = 1.5;
const LIFE = 12;          // khớp CORPSE_LIFE; nhập từ combat/corpses.js thì hai tệp gọi vòng nhau
const NEAR = 1.7, HEAP = 2; // quá hai đống mới hơn nằm sát thì đống cũ chỉ còn là vệt
const BONE = mat(0xab9468, 0, 0.6), STAIN = mat(0x7a4430, 0, 0.5), DARK = mat(0x0c0605, 0, 0.95);
const MEAT = mat(0x560b0c, 0, 0.3), CLOTH = mat(0x3a0f12, 0, 0.9), POOL = mat(0x200203, 0, 0.45);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
// Suy từ vị trí chứ không từ chỉ số: danh sách đổi thứ tự thì xác vẫn nằm yên.
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

function buildPile() {
  const k = new Kit();
  // Vũng máu mép lồi lõm, nằm sát sàn.
  k.add(surf(28, 2, (u, v) => {
    const a = u * Math.PI * 2, r = v * (0.72 + 0.13 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 7) + 0.05 * Math.sin(a * 11 + 2));
    return [Math.sin(a) * r * 1.15, 0.03 + (1 - v) * 0.015, Math.cos(a) * r];
  }), POOL);
  // Lồng ngực nằm ngửa: sườn mọc từ sống lưng, vòng lên rồi khép vào trong.
  k.add(tube([[0, 0.1, -0.5], [0.03, 0.13, -0.1], [-0.02, 0.12, 0.3], [0.05, 0.08, 0.62]], [0.05, 0.06, 0.055, 0.03], 6, 10), STAIN);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const z = -0.36 + i * 0.16, w = 0.34 - Math.abs(i - 1.6) * 0.035, broken = (i * 2 + (s > 0)) % 7 === 3;
    const path = [[s * 0.03, 0.12, z], [s * w * 0.8, 0.13, z + 0.03], [s * w, 0.34, z + 0.05]];
    if (!broken) path.push([s * w * 0.62, 0.52, z + 0.08], [s * w * 0.18, 0.54, z + 0.1]);
    k.add(tube(path, [0.032, 0.036, 0.032, 0.026, 0.01], 5, 8), i % 2 ? BONE : STAIN);
  }
  for (const [x, y, z, s] of [[0.02, 0.17, 0.02, 0.17], [-0.13, 0.13, 0.26, 0.13], [0.16, 0.12, -0.2, 0.12], [0.42, 0.07, 0.32, 0.1], [-0.4, 0.06, -0.22, 0.09]]) {
    k.add(rock(1, 1), MEAT, [x, y, z], [x * 9, z * 7, 0], [s * 1.25, s * 0.8, s], true);
  }
  // Sọ lăn nghiêng, mặt ngửa về phía sáng.
  const skull = (g, m, p, r = [0, 0, 0], s = 1, flat = false) => {
    const e = new THREE.Euler(-0.75, 0.5, 0.25), v = new THREE.Vector3(...p).applyEuler(e);
    const q = new THREE.Quaternion().setFromEuler(e).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)));
    const o = new THREE.Euler().setFromQuaternion(q);
    k.add(g, m, [v.x + 0.13, v.y + 0.19, v.z - 0.68], [o.x, o.y, o.z], s, flat);
  };
  skull(ball(0.19, 12, 9), BONE, [0, 0, 0], [0, 0, 0], [0.88, 0.95, 1.1]);
  skull(box(0.2, 0.1, 0.13), BONE, [0, -0.13, 0.12], [0.15, 0, 0], 1, true);
  for (const s of [-1, 1]) skull(ball(0.055, 7, 5), DARK, [s * 0.075, -0.01, 0.165]);
  skull(rock(0.028), DARK, [0, -0.075, 0.2]);
  // Xương tay chân gãy quanh đống xác.
  for (const [x, z, a, l] of [[-0.52, 0.28, 0.7, 0.25], [0.55, -0.12, -0.5, 0.22], [0.2, 0.66, 1.7, 0.24]]) {
    const c = Math.cos(a) * l, s = Math.sin(a) * l;
    k.add(tube([[x - c, 0.06, z - s], [x, 0.075, z], [x + c, 0.06, z + s]], [0.05, 0.028, 0.048], 6, 6), BONE);
  }
  // Vải rách thấm máu vắt qua bụng.
  k.add(surf(9, 7, (u, v) => {
    const x = (u - 0.5) * (0.95 - 0.2 * v) + 0.05 * Math.sin(v * 9), z = 0.18 + v * 0.55 + 0.07 * Math.sin(u * 13);
    return [x, 0.05 + 0.24 * Math.exp(-x * x * 9) * (1 - v * 0.6) + 0.025 * Math.sin(u * 17 + v * 5), z];
  }, true), CLOTH);
  return k.build();
}

// Tan theo từng xác: thay uniform chung bằng giá trị của instance.
function pileMaterial() {
  const m = makeMaterial(0), base = m.onBeforeCompile;
  m.onBeforeCompile = function corpse(shader) {
    base.call(this, shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aMelt, aDim; varying float vMelt, vDim;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMelt = aMelt; vDim = aDim;');
    shader.fragmentShader = shader.fragmentShader
      .replace('uTint, uDissolve; uniform vec3 uGlowColor;', 'uTint; varying float vMelt, vDim; const vec3 uGlowColor = vec3(.16,.012,.01);')
      .replaceAll('uDissolve', 'vMelt')
      .replace('#include <opaque_fragment>', 'outgoingLight *= 1.-.68*vDim;\n#include <opaque_fragment>'); // xác cũ sạm vào nền, nhường mắt cho quái còn sống
  };
  return m;
}

// Đốm hồn: ngọn lửa ma nhỏ luôn quay mặt về camera, cột đứng theo thế giới.
const VS_SOUL = /* glsl */`
  attribute float aMelt; uniform float uTime; varying vec2 vP; varying vec2 vK;
  void main(){
    vec3 c=instanceMatrix[3].xyz; float seed=fract(c.x*1.37+c.z*2.11);
    vP=position.xy; vK=vec2(seed, 1.-aMelt);
    c.y=.95+.08*sin(uTime*1.7+seed*40.);
    vec3 side=normalize(cross(vec3(0.,1.,0.), cameraPosition-c));
    gl_Position=projectionMatrix*viewMatrix*vec4(c+side*position.x*.34+vec3(0.,position.y*.55,0.),1.);
  }`;
const FS_SOUL = /* glsl */`
  uniform float uTime; varying vec2 vP; varying vec2 vK;
  void main(){
    float t=uTime+vK.x*50., h=vP.y*.5+.5;
    float x=vP.x+(vn(vec2(h*2.6-t*1.3,vK.x*30.))-.5)*1.1*h;
    float body=exp(-x*x*mix(9.,60.,h))*smoothstep(0.,.25,h)*smoothstep(1.,.35,h+(fbm(vec2(x*2.,h*3.-t*1.6))-.5)*.5);
    float eye=exp(-dot(vec2(x,vP.y+.42)*vec2(1.,1.6),vec2(x,vP.y+.42)*vec2(1.,1.6))*26.);
    float I=(body*.5+eye*.75)*(.8+.2*sin(t*2.3))*vK.y*smoothstep(1.,.8,abs(vP.x));
    gl_FragColor=vec4(vec3(.2,.85,.56)*I, 0.);
  }`;

// Hình của xác trên mặt đất. `list` là [{x, z, until}], đổi thứ tự và độ dài tùy ý giữa hai khung.
export class CorpseView {
  constructor(scene) {
    this.scene = scene;
    this.melt = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage);
    this.dim = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage);
    this.uTime = { value: 0 };
    const material = pileMaterial();
    material.userData.u.uTime = this.uTime;
    this.pile = this.instanced(buildPile(), material);
    this.pile.geometry.setAttribute('aDim', this.dim);
    this.pile.receiveShadow = true;
    this.soul = this.instanced(new THREE.PlaneGeometry(2, 2), fxMaterial({ uTime: this.uTime }, VS_SOUL, FS_SOUL));
    this.soul.instanceMatrix = this.pile.instanceMatrix; // cùng chỗ với xác
    this.soul.renderOrder = 3;
  }

  instanced(geo, material) {
    geo.setAttribute('aMelt', this.melt);
    const mesh = new THREE.InstancedMesh(geo, material, MAX);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  update(list, time) {
    const n = Math.min(MAX, list.length), m = this.pile.instanceMatrix.array;
    this.uTime.value = time;
    this.pile.count = this.soul.count = n;
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const { x, z, until } = list[i], o = i * 16, h = hash(x, z), yaw = h * Math.PI * 2, s = 0.95 + 0.2 * ((h * 17) % 1);
      const melt = clamp01(1 - (until - time) / FADE), age = LIFE - (until - time);
      let heap = 0;
      for (let j = 0; j < n; j++) if (list[j].until > until && Math.abs(list[j].x - x) < NEAR && Math.abs(list[j].z - z) < NEAR) heap++;
      const flat = heap >= HEAP, dim = flat ? 1 : clamp01((age - 0.5) / 2.2), w = flat ? s * 0.75 : s, c = Math.cos(yaw) * w, d = Math.sin(yaw) * w;
      m[o] = c; m[o + 2] = -d; m[o + 5] = s * (flat ? 0.12 : 1 - 0.5 * dim); m[o + 8] = d; m[o + 10] = c;
      m[o + 12] = x; m[o + 13] = -0.45 * melt * melt; m[o + 14] = z; m[o + 15] = 1;
      this.melt.array[i] = melt; this.dim.array[i] = dim;
    }
    this.pile.instanceMatrix.needsUpdate = this.melt.needsUpdate = this.dim.needsUpdate = true;
  }
}
