import * as THREE from 'three';
import { Kit, ball, box, cyl, makeMaterial, mat, rock } from '../entities/models/kit.js';
import { rune } from '../entities/models/parts.js';
import { fxMaterial } from '../fx/particles.js';

const QUAD = new THREE.PlaneGeometry(2, 2);
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const GATE_Y = 2.15;

export const build = (fn) => { const k = new Kit(); fn(k); return k.build(); };
export function solid(geometry, material, parent) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Quad luôn quay mặt về camera; `back` đẩy ra sau vật chính để làm nền.
export function billboard(u, size, back, fragment) {
  const m = new THREE.Mesh(QUAD, fxMaterial(u, /* glsl */`
    varying vec2 vP;
    void main(){
      vP = position.xy;
      vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.);
      gl_Position = projectionMatrix*(c + vec4(position.xy*${size.toFixed(2)}, -${back.toFixed(2)}, 0.));
    }`, fragment));
  m.frustumCulled = false;
  return m;
}

// Mỗi vùng một kiểu miệng cổng. Màu vẫn báo nơi dẫn tới, chỗ đứng và tầm bấm không đổi.
// form: [mũ của viền (1 thoi, 2 bầu dục, 5 khung cửa), số khía, độ sâu khía, vuốt nhọn đỉnh]; flow: 0 xoáy, 1 màn đổ xuống, 2 lửa bốc lên, 3 vòng sóng, 4 vết nứt; size: [nửa rộng, nửa cao]
// bits: mảnh trôi quanh miệng (đá, băng, xương, ván, than, vỏ ốc); lay: 0 vành tròn, 1 vương miện trên đỉnh, 2 hai cột bên, 3 vỡ tung chéo góc; sigil: vòng chữ dưới chân
const SPIN = { form: [2, 0, 0, 0], flow: 0, size: [1.35, 1.85], bits: 'rock', lay: 0, sigil: true };
export const VEILS = {
  wild: { form: [2, 7, 0.05, 0.25], flow: 0, size: [1.3, 1.9], bits: 'rock', lay: 3, sigil: true },
  swamp: { form: [2, 3, 0.1, 0], flow: 1, size: [1.4, 1.75], bits: 'plank', lay: 2 },
  ash: { form: [1.25, 9, 0.07, 0.1], flow: 2, size: [1.4, 1.95], bits: 'ember', lay: 1 },
  abbey: { form: [3.2, 0, 0, 0.75], flow: 1, size: [1.2, 2.0], bits: 'rock', lay: 2, sigil: true },
  frost: { form: [1.1, 6, 0.05, 0], flow: 4, size: [1.55, 2.05], bits: 'ice', lay: 3 },
  salt: { form: [2, 12, 0.06, 0], flow: 1, size: [1.5, 1.6], bits: 'bone', lay: 1 },
  harbor: { form: [2, 0, 0, 0], flow: 3, size: [1.6, 1.65], bits: 'plank', lay: 0 },
  mill: { form: [2, 4, 0.13, 0], flow: 0, size: [1.45, 1.7], bits: 'plank', lay: 0 },
  coral: { form: [2, 5, 0.12, 0], flow: 3, size: [1.4, 1.7], bits: 'shell', lay: 1 },
  sunken: { form: [3.2, 0, 0, 0.7], flow: 3, size: [1.25, 1.9], bits: 'shell', lay: 2 },
  foundry: { form: [5, 0, 0, 0], flow: 2, size: [1.2, 1.8], bits: 'ember', lay: 2 },
  ossuary: { form: [2, 2, 0.1, 0.3], flow: 4, size: [1.25, 1.85], bits: 'bone', lay: 1 },
  icehall: { form: [1.15, 6, 0.08, 0], flow: 4, size: [1.45, 1.95], bits: 'ice', lay: 0 },
  wreck: { form: [2, 8, 0.05, 0], flow: 3, size: [1.45, 1.6], bits: 'plank', lay: 3 },
  mine: { form: [5, 0, 0, 0], flow: 1, size: [1.25, 1.7], bits: 'rock', lay: 1 },
  bridal: { form: [2, 2, -0.12, 0.5], flow: 1, size: [1.35, 1.85], bits: 'bone', lay: 0, sigil: true },
  den: { form: [1.5, 5, 0.09, 0], flow: 2, size: [1.2, 1.8], bits: 'bone', lay: 2 },
  ferry: { form: [2, 0, 0, 0], flow: 3, size: [1.3, 1.85], bits: 'ember', lay: 1 },
  crypt2: { form: [3.2, 0, 0, 0.5], flow: 1, size: [1.3, 1.85], bits: 'rock', lay: 2, sigil: true },
  crypt3: { form: [1.3, 3, 0.14, 0.2], flow: 4, size: [1.35, 2.0], bits: 'bone', lay: 3, sigil: true },
};
const CHIPS = {
  rock: (k, c, g) => { k.add(rock(0.2), c, [0, 0, 0], [0.4, 0.2, 0.1], [0.75, 1.35, 0.6], true); k.add(rock(0.11), c, [0.1, -0.13, 0.03], [1, 0.4, 0], [0.8, 1.2, 0.7], true); rune(k, g, [0, 0.01, 0.125], 0.16, 5); },
  ice: (k, c, g) => { k.add(cyl(0, 0.09, 0.42, 5), c, [0, 0, 0], [0, 0, 0], 1, true); k.add(cyl(0, 0.09, 0.2, 5), c, [0, 0, 0], [Math.PI, 0, 0], 1, true); k.add(cyl(0, 0.035, 0.3, 5), g, [0.07, 0.02, 0.05], [0, 0, -0.3]); },
  bone: (k, c, g) => { k.add(box(0.07, 0.4, 0.06), c, [0, 0, 0], [0, 0, 0.1], 1, true); for (const y of [-0.2, 0.2]) for (const x of [-0.05, 0.05]) k.add(ball(0.06), c, [x - y * 0.1, y, 0]); k.add(box(0.02, 0.2, 0.02), g, [0, 0, 0.04]); },
  plank: (k, c, g) => { k.add(box(0.15, 0.52, 0.05), c, [0, 0, 0], [0.1, 0.2, 0], 1, true); k.add(box(0.04, 0.24, 0.06), c, [0.08, 0.3, 0], [0, 0, -0.3], 1, true); k.add(box(0.03, 0.3, 0.02), g, [-0.02, 0, 0.04], [0.1, 0.2, 0.1]); },
  ember: (k, c, g) => { k.add(rock(0.16), c, [0, 0, 0], [0.3, 0.5, 0], [0.9, 1.1, 0.8], true); k.add(rock(0.13), g, [0.03, 0.03, 0.05], [0.8, 0, 0.3], [0.8, 1, 0.7]); },
  shell: (k, c, g) => { for (let i = 0; i < 5; i++) k.add(cyl(0, 0.05, 0.32, 5), c, [(i - 2) * 0.03, -0.1, 0], [0, 0, (2 - i) * 0.32], 1, true); k.add(ball(0.06), g, [0, -0.08, 0.05]); },
};
const CHIP_COLOR = { rock: 0x5b5f70, ice: 0x9fc6e6, bone: 0xb9ab8c, plank: 0x4d3826, ember: 0x231c1c, shell: 0xb48c98 };

// Cổng dẫn đi: hình miệng theo vùng đang đứng, màu theo nơi dẫn tới.
export class Portal {
  constructor(game, group, { kind, name, x, z, yaw, color = 0x4a7dff, deep = 0x7a2cff, region }) {
    const v = VEILS[region] ?? SPIN, [W, H] = v.size;
    Object.assign(this, { veil: v, base: Math.max(GATE_Y, H * 1.05 + 0.25), game, kind, name, x, z, yaw, r: 1.2, time: 0 });
    const gate = (this.gate = new THREE.Group());
    gate.position.set(x, 0, z);
    gate.rotation.y = yaw;
    group.add(gate);

    const u = (this.uGate = {
      uTime: { value: 0 }, uPower: { value: 1 }, uR: { value: new THREE.Vector2(W, H) }, uForm: { value: new THREE.Vector4(...v.form) }, uFlow: { value: v.flow },
      uColor: { value: new THREE.Color(color) }, uDeep: { value: new THREE.Color(deep) },
    });
    const vortex = new THREE.Mesh(QUAD, fxMaterial(u, /* glsl */`
      uniform vec2 uR; varying vec2 vP; varying vec3 vV;
      void main(){
        vP = position.xy*1.5;
        vec4 w = modelMatrix*vec4(vP*uR, 0., 1.);
        vV = transpose(mat3(modelMatrix))*(w.xyz-cameraPosition);
        gl_Position = projectionMatrix*viewMatrix*w;
      }`, /* glsl */`
      uniform vec3 uColor, uDeep; uniform vec4 uForm; uniform vec2 uR; uniform float uTime, uPower, uFlow; varying vec2 vP; varying vec3 vV;
      // Khoảng cách theo hình miệng cổng: 1 là đúng viền.
      float lip(vec2 p){
        p.x *= 1.+uForm.w*max(p.y, 0.)*.9;
        vec2 q = abs(p)+1e-4;
        return pow(pow(q.x, uForm.x)+pow(q.y, uForm.x), 1./uForm.x)*(1.+uForm.z*cos(uForm.y*(atan(p.x, p.y))));
      }
      void main(){
        float r = lip(vP), a = atan(vP.y, vP.x);
        vec2 dir = vP/max(r, .001);
        float R = 1.+(fbm(dir*2.3+vec2(uTime*.35,-uTime*.25))-.5)*.16;
        float inside = smoothstep(R+.01, R-.05, r);
        // Bốn lớp xoáy lùi dần theo hướng nhìn nên cổng có chiều sâu thật khi người chơi di chuyển.
        vec2 par = vV.xy/max(abs(vV.z), .3)/uR;
        vec3 c = uDeep*.035;
        for (int i=0; i<4; i++) {
          float k = float(i);
          vec2 q = vP+par*(.1+.2*k);
          float l = length(q), s = atan(q.y, q.x)+2.6/(l+.3)+uTime*(1.25-.2*k);
          vec2 e = vec2(cos(s), sin(s)), at = e*(1.5+.35*k)+vec2(l*2.6+uTime*.7, k*7.3);
          float up = uFlow < 1.5 ? 1. : -1.;
          if (uFlow > .5 && uFlow < 2.5) at = vec2(q.x*(3.2+k*.6)+k*5.+.3*sin(q.y*3.+uTime+k), q.y*(.75+.55*step(1.5, uFlow))+up*uTime*(.55-.07*k)); // màn đổ xuống, lửa bốc lên
          else if (uFlow > 2.5 && uFlow < 3.5) at = q*(1.1+.2*k)+vec2(k*7.3, uTime*.12);
          else if (uFlow > 3.5) at = q*(1.7+.5*k)+vec2(k*9.1, 0.);
          float n = fbm(at), arm = pow(n, 4.2)*2.1;
          if (uFlow > 2.5 && uFlow < 3.5) arm = pow(.5+.5*sin(l*15.-uTime*2.2+n*9.+k*1.7), 5.)*(.12+.55*n); // vòng sóng lan ra
          else if (uFlow > 3.5) arm = pow(1.-abs(n*2.-1.), 22.)*.75+pow(n, 5.)*.7; // vết nứt sáng trong băng
          else arm *= uFlow < .5 ? smoothstep(.02, .4, l) : 1.35;
          c += mix(uColor, uDeep, k/3.)*arm*(1.15-.2*k);
          c += vec3(.75,.85,1.)*smoothstep(.93,1.,vn(e*9.+vec2(l*11.+uTime*1.5, k*5.)))*(.7-.12*k)*smoothstep(.1,.5,l);
        }
        vec2 q = vP+par*.35;
        c += mix(uColor, vec3(1.), .55)*exp(-dot(q,q)*30.)*(.55+.25*sin(uTime*2.3));
        // Viền năng lượng và các lưỡi lửa liếm ra ngoài theo chiều xoáy
        float n2 = fbm(dir*3.4+vec2(r*3.-uTime*1.4, uTime*.5));
        if (uFlow > 3.5) n2 *= .55;
        float rim = exp(-abs(r-R)*17.)*(.7+1.7*n2)+exp(-abs(r-R)*55.)*1.1;
        float sw = a+r*2.2-uTime*.9;
        float tongue = pow(fbm(vec2(cos(sw),sin(sw))*3.1+uTime*.3), 2.5)*2.6*smoothstep(R+.42, R, r)*step(R, r);
        vec3 hot = mix(uColor, vec3(.8,.92,1.), clamp(rim*.45, 0., .8));
        vec3 col = c*inside+hot*rim+uColor*tongue;
        gl_FragColor = vec4(col*uPower*smoothstep(1.48,1.3,r), inside*.97);
      }`));
    vortex.position.y = this.base;
    vortex.frustumCulled = false;
    vortex.renderOrder = 3;

    const halo = billboard(u, 4.6, 0.9, /* glsl */`
      uniform vec3 uColor, uDeep; uniform float uTime, uPower; varying vec2 vP;
      void main(){
        float r = length(vP), a = atan(vP.y, vP.x);
        float rays = fbm(vec2(cos(a),sin(a))*2.6+vec2(uTime*.12, r-uTime*.3));
        float g = exp(-r*r*7.)*.2+exp(-r*3.4)*rays*.24;
        gl_FragColor = vec4(mix(uColor, uDeep, smoothstep(.1,.8,r))*g*uPower*(.92+.08*sin(uTime*2.3))*smoothstep(1.,.6,r), 0.);
      }`);
    halo.position.y = this.base;
    halo.renderOrder = 2;

    // Ánh cổng đổ xuống nền, gợn như ánh nước; thay cho đèn thật vì số đèn cố định.
    const pool = new THREE.Mesh(FLAT, fxMaterial(u, /* glsl */`
      varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`, /* glsl */`
      uniform vec3 uColor, uDeep; uniform float uTime, uPower; varying vec2 vP;
      void main(){
        float r = length(vP);
        vec2 q = vP*4.+.6*vec2(vn(vP*5.+uTime*.6), vn(vP*5.-uTime*.5));
        float web = pow(1.-abs(fbm(q+uTime*.15)*2.-1.), 7.);
        float g = exp(-r*r*5.)*(.24+.7*web)+exp(-r*r*40.)*.2;
        gl_FragColor = vec4(mix(uColor, uDeep, r)*g*uPower*smoothstep(1.,.65,r), 0.);
      }`));
    pool.scale.set(4.4, 1, 4.4);
    pool.position.y = 0.04;
    pool.renderOrder = 1;
    gate.add(pool, halo, vortex);
    if (v.sigil) gate.add(game.effects.createAura(color, 2.1));

    // Mảnh vỡ trôi quanh miệng cổng, dùng chung một hình và một vật liệu.
    this.stoneMat = makeMaterial(color);
    const shard = build((k) => CHIPS[v.bits](k, mat(CHIP_COLOR[v.bits], 0.05, v.bits === 'ice' ? 0.25 : 0.9), mat(0x0a1020, 0, 0.4, 1)));
    this.shards = Array.from({ length: 9 }, (_, i) => {
      const m = solid(shard, this.stoneMat, gate);
      m.scale.setScalar(0.7 + ((i * 5) % 9) / 14);
      return m;
    });
    this.uStone = this.stoneMat.userData.u;
    this.motes = 0;
    this.mote = { x: 0, y: 0, z: 0, count: 1, color, color2: deep, dir: [0, 0, 0], speed: 1.5, spread: 0.3, gravity: -0.5, drag: 1.1, size: 0.075, life: 1.6, blend: 'add' };
    this.dust = { x, y: 0.1, z, count: 1, color, color2: deep, speed: 0.25, spread: 0.6, up: 1.1, drag: 0.4, size: 0.06, life: 2.6, radius: 2.1, blend: 'add' };
  }

  update(dt, near) {
    const { uGate: u, game, veil: { lay, size: [W, H] } } = this, p = this, time = (this.time += dt);
    u.uTime.value = this.uStone.uTime.value = time;
    u.uPower.value += ((near === this ? 1.45 : 1) - u.uPower.value) * (1 - Math.exp(-dt * 4));
    this.uStone.uGlow.value = 0.6 + (u.uPower.value - 1) * 2;
    for (let i = 0; i < this.shards.length; i++) {
      const m = this.shards[i], t = i / this.shards.length, bob = Math.sin(time * 0.9 + i * 2.1);
      // Vành tròn xoay chậm; các kiểu khác đứng tại chỗ, chỉ nhấp nhô.
      const a = lay === 0 ? t * Math.PI * 2 + time * 0.13 : lay === 1 ? 0.35 + (t + 0.055) * 2.45 : lay === 2 ? (i % 2 ? 0 : Math.PI) : [0.75, 2.4, 3.9, 5.5][i % 4] + ((i >> 2) - 1) * 0.2;
      const out = lay === 3 ? 1.25 + (i >> 2) * 0.24 + 0.05 * bob : 1.3 + 0.07 * bob, y = lay === 2 ? H * (0.95 - (i >> 1) * 0.5) + 0.06 * bob : Math.sin(a) * H * out;
      m.position.set(Math.cos(a) * W * out, Math.max(0.35, this.base + y), Math.sin(time * 0.7 + i) * 0.16);
      m.rotation.set(Math.sin(time * 0.5 + i) * 0.35, Math.sin(time * 0.4 + i * 2) * 0.5, a - Math.PI / 2);
    }
    // Trước khi bấm chơi, đồng hồ hạt chạy khác giờ game nên chưa thả hạt.
    if (!game.running || Math.hypot(p.x - game.player.x, p.z - game.player.z) > 24) return;
    this.motes = Math.min(4, this.motes + dt * 26 * u.uPower.value);
    const m = this.mote, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    while (this.motes >= 1) {
      this.motes--;
      const a = Math.random() * 6.2832, lx = Math.cos(a) * W * 1.04, tx = -Math.sin(a);
      m.x = p.x + lx * c;
      m.y = this.base + Math.sin(a) * H * 1.04;
      m.z = p.z - lx * s;
      // Bay theo tiếp tuyến vòng xoáy, hơi hắt về phía người xem.
      m.dir[0] = tx * c + s * 0.35;
      m.dir[1] = Math.cos(a);
      m.dir[2] = -tx * s + c * 0.35;
      game.particles.emit(m);
      if (Math.random() < 0.3) game.particles.emit(this.dust);
    }
  }
}
