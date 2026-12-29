import * as THREE from 'three';
import { ball, box, cyl, makeMaterial, mat, rock, tube } from '../entities/models/kit.js';
import { rune } from '../entities/models/parts.js';
import { fxMaterial } from '../fx/particles.js';
import { build, solid } from './portal.js';

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), SEEN = 46;
const LOOK = {
  matron: { color: 0xd2c81e, stones: 9, stone(k, lit, i) { // chông gỗ mục cong vào trong, treo trứng khô
    const WOOD = mat(0x2e2418, 0, 0.95), PALE = mat(0x9a8b66, 0, 0.6), h = 2.6 + (i % 3) * 0.7;
    k.add(tube([[0, 0, 0.3], [0.1, h * 0.4, 0.15], [0, h * 0.8, -0.35], [0.05, h, -1]], [0.34, 0.27, 0.17, 0.03], 7), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
    k.add(tube([[0, h * 0.5, 0.1], [0.5, h * 0.75, 0], [0.75, h * 0.98, -0.3]], [0.13, 0.09, 0.02], 5), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
    k.add(cyl(0.02, 0.02, 0.8, 4), WOOD, [0.6, h * 0.62, -0.1]);
    k.add(ball(0.24, 8), PALE, [0.6, h * 0.45, -0.1], [0, 0, 0], [1, 1.4, 1]);
    k.add(ball(0.14, 7), lit, [0.6, h * 0.45, 0.06]);
    for (let j = 0; j < 4; j++) k.add(rock(0.24), WOOD, [Math.cos(j * 1.7) * 0.5, 0.08, 0.3 + Math.sin(j * 1.7) * 0.4], [j, j, 0], 1, true);
  } },
  colossus: { color: 0xff6a1a, stones: 10, stone(k, lit, i) { // trụ bazan lục giác nứt nóng
    const STONE = mat(0x333036, 0.1, 0.85), h = 2.4 + ((i * 7) % 4) * 0.55;
    for (const [x, z, s, r] of [[0, 0, 1, 0.52], [0.72, 0.2, 0.62, 0.42], [-0.6, 0.35, 0.42, 0.44]]) {
      k.add(cyl(r * 0.92, r, h * s, 6), STONE, [x, h * s / 2, z], [0.05 * s, i, 0], 1, true);
      k.add(cyl(r * 0.55, r * 0.55, 0.04, 6), lit, [x, h * s + 0.01, z], [0.05 * s, i, 0]);
    }
    k.add(box(0.1, h * 0.6, 0.06), lit, [0.12, h * 0.45, -0.47], [0, 0, 0.12]);
    rune(k, lit, [-0.1, h * 0.72, -0.5], 0.4, i % 6);
  } },
  abbess: { color: 0x6fd8ff, stones: 9, stone(k, lit, i) { // tinh thể băng
    const ICE = mat(0x9cc8e6, 0.1, 0.25), h = 2 + ((i * 5) % 4) * 0.5;
    for (const [x, z, s, r] of [[0, 0, 1, 0.42], [0.55, 0.2, 0.6, 0.3], [-0.5, 0.25, 0.45, 0.32]]) k.add(cyl(0.04, r, h * s, 6), ICE, [x, h * s / 2, z], [x * 0.3, i, -x * 0.4], 1, true);
    rune(k, lit, [-0.05, h * 0.42, -0.4], 0.36, i % 6);
  } },
  captain: { color: 0xffc56a, stones: 9, stone(k, lit, i) { // cọc bến buộc thừng, cọc treo đèn báo
    const PILE = mat(0x2b2a26, 0, 0.9), ROPE = mat(0x7a6a4a, 0, 0.95), h = 1.7 + ((i * 5) % 3) * 0.4;
    for (const [x, z, s] of [[0, 0, 1], [0.5, 0.15, 0.7], [-0.42, 0.3, 0.52]]) {
      k.add(cyl(0.2, 0.25, h * s, 7), PILE, [x, h * s / 2, z], [0.05 * x, i, 0.06 * x], 1, true);
      for (let j = 0; j < 3; j++) k.add(cyl(0.27, 0.27, 0.07, 9), ROPE, [x, h * s * 0.62 + j * 0.08, z], [0.08, 0, 0.05 * (j - 1)]);
    }
    k.add(box(0.07, 0.07, 0.62), PILE, [0, h - 0.12, -0.38]);
    k.add(cyl(0.11, 0.13, 0.28, 6), lit, [0, h - 0.42, -0.62]);
    k.add(cyl(0.03, 0.18, 0.12, 6), PILE, [0, h - 0.22, -0.62]);
  } },
  ferryman: { color: 0x8fe0d2, stones: 8, stone(k, lit, i) { // cọc neo đò, đèn giấy treo thấp, đá sông
    const POST = mat(0x2a2119, 0, 0.95), PEBBLE = mat(0x353c3c, 0, 0.8), h = 1.9 + ((i * 3) % 4) * 0.25;
    k.add(tube([[0, 0, 0.1], [0.06, h * 0.55, 0], [-0.05, h, -0.12], [0, h + 0.12, -0.5]], [0.15, 0.12, 0.08, 0.03], 6), POST, [0, 0, 0], [0, 0, 0], 1, true);
    k.add(cyl(0.16, 0.16, 0.36, 8), lit, [0, h - 0.2, -0.5]);
    for (const y of [0.03, -0.41]) k.add(cyl(0.17, 0.17, 0.04, 8), POST, [0, h + y, -0.5]);
    for (let j = 0; j < 5; j++) k.add(rock(0.2 + 0.07 * (j % 2)), PEBBLE, [Math.cos(j * 1.3 + i) * 0.5, 0.06, Math.sin(j * 1.3 + i) * 0.4], [j, i, 0], 1, true);
  } },
};

// Vòng đá quanh bãi boss, và vạch ranh giới trên đất. Boss đã hạ thì tắt hết, chỉ còn đá.
export class ArenaRing {
  constructor(game, { group, map: { arena } }) {
    Object.assign(this, { game, arena, targets: [], time: 0, power: 0 });
    const look = LOOK[arena.boss], R = arena.radius;
    this.root = new THREE.Group();
    this.root.position.set(arena.x, 0, arena.z);
    group.add(this.root);
    this.mat = makeMaterial(look.color);
    const lit = mat(0x140a04, 0, 0.5, 1);
    // Đá đứng ngoài vòng nên không cần chặn đường; gộp một khối cho nhẹ.
    solid(build((k) => {
      const put = { add: (geo, m, p = [0, 0, 0], r = [0, 0, 0], s = 1, flat) => { k.add(place(geo, p, r, s, this.at), m, [0, 0, 0], [0, 0, 0], 1, flat); return put; } };
      for (let i = 0; i < look.stones; i++) {
        const a = ((i + 0.5) / look.stones) * Math.PI * 2;
        const near = Math.sin(a) + Math.cos(a) > 0.3; // phía camera thì thấp, khỏi che người chơi
        this.at = new THREE.Matrix4().makeRotationY(a).scale(P.set(1, near ? 0.45 : 1, 1)).setPosition(Math.sin(a) * (R + 0.6), 0, Math.cos(a) * (R + 0.6));
        look.stone(put, lit, i);
      }
    }), this.mat, this.root);

    this.u = { uTime: { value: 0 }, uPower: { value: 0 }, uR: { value: R }, uColor: { value: new THREE.Color(look.color) } };
    const mark = new THREE.Mesh(FLAT, fxMaterial(this.u, /* glsl */`uniform float uR; varying vec2 vP; void main(){ vP=position.xz*(uR+1.5); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, /* glsl */`
      uniform vec3 uColor; uniform float uTime, uPower, uR; varying vec2 vP;
      void main(){
        float r=length(vP), a=atan(vP.y,vP.x), n=fbm(vec2(cos(a),sin(a))*4.+uTime*.15);
        float line=exp(-abs(r-uR)*11.)*n, dash=exp(-abs(r-uR+.6)*16.)*step(.5,fract(a*9.549));
        gl_FragColor=vec4(uColor*(line*.55+dash*.12)*uPower, 0.); // mờ hơn hẳn vùng báo đòn
      }`));
    mark.scale.set(R + 1.5, 1, R + 1.5);
    mark.position.y = 0.035;
    mark.renderOrder = 1;
    this.root.add(mark);
  }

  update(dt) {
    const { game, arena } = this, boss = game.bosses?.here, p = game.player;
    this.time += dt;
    const goal = boss?.alive ? 1 : 0;
    this.power += (goal - this.power) * (1 - Math.exp(-dt * 3));
    this.u.uTime.value = this.mat.userData.u.uTime.value = this.time;
    this.u.uPower.value = this.power;
    this.mat.userData.u.uGlow.value = 0.15 + 0.7 * this.power;
    if (!goal || !game.running || Math.hypot(arena.x - p.x, arena.z - p.z) > SEEN) return;
    if (Math.random() < dt * 12) {
      const a = Math.random() * 6.2832;
      game.particles.emit({ x: arena.x + Math.sin(a) * arena.radius, y: 0.2, z: arena.z + Math.cos(a) * arena.radius, color: this.u.uColor.value, color2: 0x1a0a02, radius: 0.5, spread: 0.2, speed: 1.4, drag: 0.4, size: 0.16, life: 2.4 });
    }
  }
}

const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), M = new THREE.Matrix4();
function place(geo, p, r, s, at) {
  Array.isArray(s) ? S.set(...s) : S.setScalar(s);
  return geo.applyMatrix4(M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), S)).applyMatrix4(at);
}
