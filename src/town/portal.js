import * as THREE from 'three';
import { Kit, makeMaterial, mat, rock } from '../entities/models/kit.js';
import { rune } from '../entities/models/parts.js';
import { fxMaterial } from '../fx/particles.js';

const QUAD = new THREE.PlaneGeometry(2, 2);
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const GATE_W = 1.35, GATE_H = 1.85, GATE_Y = 2.15;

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

// Cổng xoáy dùng chung cho mọi vùng; chỉ khác màu và nơi dẫn tới.
export class Portal {
  constructor(game, group, { kind, name, x, z, yaw, color = 0x4a7dff, deep = 0x7a2cff }) {
    Object.assign(this, { game, kind, name, x, z, yaw, r: 1.2, time: 0 });
    const gate = (this.gate = new THREE.Group());
    gate.position.set(x, 0, z);
    gate.rotation.y = yaw;
    group.add(gate);

    const u = (this.uGate = {
      uTime: { value: 0 }, uPower: { value: 1 }, uR: { value: new THREE.Vector2(GATE_W, GATE_H) },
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
      uniform vec3 uColor, uDeep; uniform vec2 uR; uniform float uTime, uPower; varying vec2 vP; varying vec3 vV;
      void main(){
        float r = length(vP), a = atan(vP.y, vP.x);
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
          vec2 e = vec2(cos(s), sin(s));
          float n = fbm(e*(1.5+.35*k)+vec2(l*2.6+uTime*.7, k*7.3));
          float arm = pow(n, 4.2)*smoothstep(.02,.4,l)*2.1;
          c += mix(uColor, uDeep, k/3.)*arm*(1.15-.2*k);
          c += vec3(.75,.85,1.)*smoothstep(.93,1.,vn(e*9.+vec2(l*11.+uTime*1.5, k*5.)))*(.7-.12*k)*smoothstep(.1,.5,l);
        }
        vec2 q = vP+par*.35;
        c += mix(uColor, vec3(1.), .55)*exp(-dot(q,q)*30.)*(.55+.25*sin(uTime*2.3));
        // Viền năng lượng và các lưỡi lửa liếm ra ngoài theo chiều xoáy
        float n2 = fbm(dir*3.4+vec2(r*3.-uTime*1.4, uTime*.5));
        float rim = exp(-abs(r-R)*17.)*(.7+1.7*n2)+exp(-abs(r-R)*55.)*1.1;
        float sw = a+r*2.2-uTime*.9;
        float tongue = pow(fbm(vec2(cos(sw),sin(sw))*3.1+uTime*.3), 2.5)*2.6*smoothstep(R+.42, R, r)*step(R, r);
        vec3 hot = mix(uColor, vec3(.8,.92,1.), clamp(rim*.45, 0., .8));
        vec3 col = c*inside+hot*rim+uColor*tongue;
        gl_FragColor = vec4(col*uPower*smoothstep(1.48,1.3,r), inside*.97);
      }`));
    vortex.position.y = GATE_Y;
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
    halo.position.y = GATE_Y;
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
    const sigil = game.effects.createAura(color, 2.1);
    gate.add(pool, sigil, halo, vortex);

    // Đá vỡ trôi quanh miệng cổng, dùng chung một hình và một vật liệu.
    this.stoneMat = makeMaterial(color);
    const STONE = mat(0x5b5f70, 0.1, 0.9), RUNE = mat(0x0a1020, 0, 0.4, 1);
    const shard = build((k) => {
      k.add(rock(0.2), STONE, [0, 0, 0], [0.4, 0.2, 0.1], [0.75, 1.35, 0.6], true);
      k.add(rock(0.11), STONE, [0.1, -0.13, 0.03], [1, 0.4, 0], [0.8, 1.2, 0.7], true);
      rune(k, RUNE, [0, 0.01, 0.125], 0.16, 5);
    });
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
    const { uGate: u, game } = this, p = this, time = (this.time += dt);
    u.uTime.value = this.uStone.uTime.value = time;
    u.uPower.value += ((near === this ? 1.45 : 1) - u.uPower.value) * (1 - Math.exp(-dt * 4));
    this.uStone.uGlow.value = 0.6 + (u.uPower.value - 1) * 2;
    for (let i = 0; i < this.shards.length; i++) {
      const m = this.shards[i], a = (i / this.shards.length) * Math.PI * 2 + time * 0.13, out = 1.33 + 0.07 * Math.sin(time * 0.9 + i * 2.1);
      m.position.set(Math.cos(a) * GATE_W * out, Math.max(0.35, GATE_Y + Math.sin(a) * GATE_H * out), Math.sin(time * 0.7 + i) * 0.16);
      m.rotation.set(Math.sin(time * 0.5 + i) * 0.35, Math.sin(time * 0.4 + i * 2) * 0.5, a - Math.PI / 2);
    }
    // Trước khi bấm chơi, đồng hồ hạt chạy khác giờ game nên chưa thả hạt.
    if (!game.running || Math.hypot(p.x - game.player.x, p.z - game.player.z) > 24) return;
    this.motes = Math.min(4, this.motes + dt * 26 * u.uPower.value);
    const m = this.mote, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    while (this.motes >= 1) {
      this.motes--;
      const a = Math.random() * 6.2832, lx = Math.cos(a) * GATE_W * 1.04, tx = -Math.sin(a);
      m.x = p.x + lx * c;
      m.y = GATE_Y + Math.sin(a) * GATE_H * 1.04;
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
