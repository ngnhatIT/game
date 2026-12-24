import * as THREE from 'three';
import { yawTo } from '../entities/actor.js';
import { Kit, makeMaterial, mat, ball, box, cyl, rock, ring, tube } from '../entities/models/kit.js';
import { rune } from '../entities/models/parts.js';
import { fxMaterial } from '../fx/particles.js';
import { makeRng } from '../core/rng.js';
import { toWorld } from '../world/dungeon.js';
import { NPCS, Person, TALKERS, WALKERS, nearestTarget, walkSpots } from './folk.js';

const REACH = 2.6;
const QUAD = new THREE.PlaneGeometry(2, 2);
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const GATE_W = 1.35, GATE_H = 1.85, GATE_Y = 2.15;
const HAMMER_TIP = [0, 0.47, 0.165];
const ANVIL = { x: -0.08, y: 0.8, z: 1 }; // mặt đe trong hệ của Thợ Rèn, khớp nhát búa ở folk.js

// Quầy hàng và cổng xếp theo trục ô nên hướng cũng làm tròn về bốn phía.
const facing = (from, to) => Math.round(yawTo(from, to) / (Math.PI / 2)) * (Math.PI / 2);

const build = (fn) => { const k = new Kit(); fn(k); return k.build(); };
function solid(geometry, material, parent) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Quad luôn quay mặt về camera; `back` đẩy ra sau vật chính để làm nền.
function billboard(u, size, back, fragment) {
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

const GOLD = mat(0xe0a94a, 0.85, 0.3, 0.55), GLOW = mat(0x1a1205, 0, 0.4, 1), DARK = mat(0x2a1c10, 0, 0.8);
const ICONS = {
  smith(k) {
    k.add(tube([[0, -0.3, 0], [0, 0.16, 0]], [0.035, 0.03], 7, 4), DARK, [0, 0, 0], [0, 0, 0.6]);
    k.add(box(0.36, 0.17, 0.15), GOLD, [-0.1, 0.15, 0], [0, 0, 0.6], 1, true);
    k.add(box(0.05, 0.19, 0.17), GLOW, [-0.1, 0.15, 0], [0, 0, 0.6]);
  },
  merchant(k) {
    k.add(ball(1, 14, 10), GOLD, [0, -0.07, 0], [0, 0, 0], [0.22, 0.2, 0.17]);
    k.add(cyl(0.13, 0.07, 0.11, 10), GOLD, [0, 0.18, 0], [0, 0, 0], 1, true);
    k.add(ring(0.08, 0.022, 14), DARK, [0, 0.12, 0], [Math.PI / 2, 0, 0]);
    k.add(cyl(0.09, 0.09, 0.03, 16), GLOW, [0, -0.06, 0.165], [Math.PI / 2, 0, 0]);
  },
  seer(k) {
    for (const s of [-1, 1]) k.add(tube([[-0.29, 0, 0], [0, s * 0.19, 0.03], [0.29, 0, 0]], [0.012, 0.034, 0.012], 7, 14), GOLD);
    k.add(ball(0.1, 14, 10), GLOW);
    for (let i = -1; i < 2; i++) k.add(tube([[i * 0.13, 0.21 - Math.abs(i) * 0.04, 0], [i * 0.19, 0.33 - Math.abs(i) * 0.05, 0]], [0.018, 0.004], 5, 3), GOLD);
  },
};

export class Town {
  constructor(game) {
    const { map, group } = game.zones.town;
    this.game = game;
    this.group = group;
    this.time = 0;
    this.rng = makeRng(77);
    const start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };

    this.npcs = map.npcs.map(({ id, x, z }) => {
      map.cells[z * map.size + x] = 2; // chặn ô NPC để người chơi không đi xuyên qua, đường đi tự vòng tránh
      const at = { x: toWorld(x), z: toWorld(z) };
      return new Person(game, group, { id, ...NPCS[id] }, at.x, at.z, facing(at, start));
    });
    const spots = walkSpots(map, this.rng);
    // Nhóm tán gẫu đứng gần chỗ xuất phát để người chơi thấy ngay thành có người ở.
    let corner = null;
    for (const s of spots) {
      const d = Math.hypot(s.x - start.x, s.z - start.z);
      if (d > 4 && (!corner || d < corner.d)) corner = { s, d };
    }
    this.spots = spots.filter((s) => s !== corner?.s);
    this.talkers = corner ? TALKERS.map((def, i) => {
      const a = i * 2.094 + 0.4, x = corner.s.x + Math.sin(a) * 0.8, z = corner.s.z + Math.cos(a) * 0.8;
      return new Person(game, group, def, x, z, a + Math.PI);
    }) : [];
    const walkers = WALKERS.slice(0, this.spots.length).map((def, i) => new Person(game, group, def, this.spots[i].x, this.spots[i].z, i * 2));
    this.people = [...this.npcs, ...this.talkers, ...walkers];

    this.#markers();
    this.#anvil();
    this.#portal(map, start);
    this.targets = [...this.npcs, this.portal];
    this.update(0); // đặt mọi thứ vào chỗ trước khi màn hình bắt đầu được vẽ
  }

  // `range` nhỏ hơn dùng khi hỏi theo điểm trỏ chuột.
  interactAt(x, z, range = REACH) { return nearestTarget(this.targets, x, z, range); }

  get nearest() {
    const { player, zones } = this.game;
    return zones.inTown ? this.interactAt(player.x, player.z) : null;
  }

  #markers() {
    this.iconMat = makeMaterial(0xffc46a);
    this.uMark = { value: 0 };
    this.markers = this.npcs.map((npc) => {
      const group = new THREE.Group(), icon = new THREE.Mesh(build(ICONS[npc.id]), this.iconMat);
      icon.rotation.order = 'YXZ';
      const uHot = { value: 0 };
      const plate = billboard({ uTime: this.uMark, uHot }, 0.62, 0.35, /* glsl */`
        uniform float uTime, uHot; varying vec2 vP;
        void main(){
          float d = abs(vP.x)+abs(vP.y), r = length(vP), e = fwidth(d);
          float edge = smoothstep(.02+e, .01, abs(d-.86)), inner = smoothstep(.012+e, .004, abs(d-.76))*.45;
          float glint = pow(.5+.5*cos(atan(vP.y,vP.x)-uTime*1.7), 12.);
          float halo = exp(-r*r*4.)*(.22+.4*uHot)*smoothstep(1.,.7,r);
          vec3 gold = vec3(1.,.62,.24);
          gl_FragColor = vec4(gold*((edge+inner)*(.75+glint*1.6+uHot)+halo), smoothstep(.87,.84,d)*.58);
        }`);
      plate.renderOrder = 6;
      group.add(icon, plate);
      this.group.add(group);
      return { group, icon, uHot, npc };
    });
    this.ring = this.game.effects.createAura(0xffb45a, 1.15);
    this.ring.visible = false;
    this.group.add(this.ring);
  }

  #anvil() {
    const smith = this.npcs.find((n) => n.id === 'smith');
    if (!smith?.rig.animator) return;
    smith.hammer = smith.rig.weaponTip;
    smith.hammer.position.set(...HAMMER_TIP);
    const IRON = mat(0x6a6e78, 0.92, 0.38), WOOD = mat(0x5a3d26, 0, 0.95), HOT = mat(0x5a2008, 0.2, 0.6, 1);
    this.forgeMat = makeMaterial(0xff6a1c);
    const top = ANVIL.y - 0.03, anvil = solid(build((k) => {
      k.add(cyl(0.2, 0.235, 0.46, 11), WOOD, [0, 0.23, 0], [0, 0, 0], 1, true);
      for (const y of [0.1, 0.37]) k.add(ring(0.222 - y * 0.05, 0.014, 20), IRON, [0, y, 0], [Math.PI / 2, 0, 0]);
      k.add(box(0.34, 0.08, 0.21), IRON, [0, 0.5, 0], [0, 0, 0], 1, true);
      k.add(box(0.17, top - 0.68, 0.13), IRON, [0, (top + 0.42) / 2, 0], [0, 0, 0], 1, true);
      k.add(box(0.42, 0.14, 0.18), IRON, [0, top - 0.07, 0], [0, 0, 0], 1, true);
      k.add(tube([[0.2, -0.06, 0], [0.32, -0.035, 0], [0.45, -0.005, 0]], [0.075, 0.055, 0.006], 8, 6), IRON, [0, top, 0]);
      k.add(box(0.3, 0.03, 0.05), HOT, [0.08, top + 0.015, 0], [0, 0.15, 0]);
    }), this.forgeMat, this.group);
    const { x, z, yaw } = smith.home, s = Math.sin(yaw), c = Math.cos(yaw);
    anvil.position.set(x + ANVIL.x * c + ANVIL.z * s, 0, z - ANVIL.x * s + ANVIL.z * c);
    anvil.rotation.y = yaw;
    const spark = { x: anvil.position.x, y: ANVIL.y, z: anvil.position.z, count: 14, color: 0xffd27a, color2: 0xff4a10, speed: 3.4, spread: 0.75, up: 1.2, gravity: 11, drag: 1.2, size: 0.055, life: 0.6, blend: 'add' };
    const clang = { x: spark.x, z: spark.z, volume: 0.35 };
    smith.onStrike = () => {
      this.heat = 1;
      if (!this.game.running) return;
      this.game.particles.emit(spark);
      this.game.audio.play('equip', clang);
    };
    this.heat = 0;
  }

  #portal(map, start) {
    const x = toWorld(map.portal.x), z = toWorld(map.portal.z), yaw = facing({ x, z }, start);
    this.portal = { kind: 'portal', name: 'Cổng Hầm Mộ', x, z, r: 1.2, yaw };
    const gate = (this.gate = new THREE.Group());
    gate.position.set(x, 0, z);
    gate.rotation.y = yaw;
    this.group.add(gate);

    const u = (this.uGate = {
      uTime: { value: 0 }, uPower: { value: 1 }, uR: { value: new THREE.Vector2(GATE_W, GATE_H) },
      uColor: { value: new THREE.Color(0x4a7dff) }, uDeep: { value: new THREE.Color(0x7a2cff) },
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
    const sigil = this.game.effects.createAura(0x4a7dff, 2.1);
    gate.add(pool, sigil, halo, vortex);

    // Đá vỡ trôi quanh miệng cổng, dùng chung một hình và một vật liệu.
    this.stoneMat = makeMaterial(0x6a92ff);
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
    this.mote = { x: 0, y: 0, z: 0, count: 1, color: 0xbfd4ff, color2: 0x5a30ff, dir: [0, 0, 0], speed: 1.5, spread: 0.3, gravity: -0.5, drag: 1.1, size: 0.075, life: 1.6, blend: 'add' };
    this.dust = { x, y: 0.1, z, count: 1, color: 0x3a62ff, color2: 0x7a2cff, speed: 0.25, spread: 0.6, up: 1.1, drag: 0.4, size: 0.06, life: 2.6, radius: 2.1, blend: 'add' };
  }

  #updatePortal(dt, near) {
    const { uGate: u, portal: p, game, time } = this;
    u.uTime.value = this.uStone.uTime.value = time;
    u.uPower.value += ((near?.kind === 'portal' ? 1.45 : 1) - u.uPower.value) * (1 - Math.exp(-dt * 4));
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

  update(dt) {
    const time = (this.time += dt), { nearest } = this;
    for (const p of this.people) p.update(dt, time, this);
    this.uMark.value = this.iconMat.userData.u.uTime.value = time;
    this.ring.visible = nearest?.kind === 'npc';
    if (this.ring.visible) this.ring.position.set(nearest.x, 0.05, nearest.z);
    for (const { group, icon, uHot, npc } of this.markers) {
      uHot.value += ((npc === nearest ? 1 : 0) - uHot.value) * (1 - Math.exp(-dt * 8));
      group.position.set(npc.x, npc.rig.height + (npc.def.mark ?? 0.85) + Math.sin(time * 1.8 + npc.x) * 0.07, npc.z);
      group.scale.setScalar(1 + uHot.value * 0.22);
      // Ngửa về phía camera cố định 45 độ, chỉ đung đưa nhẹ để luôn đọc được hình.
      icon.rotation.set(-0.7, Math.PI / 4 + Math.sin(time * 1.1 + npc.z) * 0.45, 0);
    }
    if (this.forgeMat) {
      const f = this.forgeMat.userData.u;
      this.heat *= Math.exp(-dt * 5);
      f.uTime.value = time;
      f.uGlow.value = 0.7 + this.heat * 0.9;
    }
    this.#updatePortal(dt, nearest);
  }
}
