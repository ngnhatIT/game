import * as THREE from 'three';
import { makeMaterial, mat, ball, box, cyl, ring, rock, tube } from '../entities/models/kit.js';
import { billboard, build, solid } from './portal.js';

const RED = 0xff1f3d, SUNK = -2.4, GOLDEN = 2.4;

/** Rương Máu của Đêm Huyết Nguyệt: trồi lên theo tiếng chuông, mỗi bậc thắp một giọt máu trên nắp, mở thì nắp bật. */
export class BloodAltar {
  constructor(game) {
    this.game = game;
    this.time = this.puff = this.lift = 0;
    const root = (this.root = new THREE.Group()), body = (this.body = new THREE.Group());
    const STONE = mat(0x3b3238, 0.05, 0.9), IRON = mat(0x4a4048, 0.9, 0.4), GOLD = mat(0x9a6a3a, 0.9, 0.35), GLOW = mat(0x2a0408, 0, 0.4, 1), BONE = mat(0xc9b896, 0, 0.8);
    this.coreMat = makeMaterial(RED);
    root.rotation.y = Math.PI / 4; // mặt khóa quay về camera
    solid(build((k) => {
      k.add(cyl(1.75, 1.95, 0.22, 8), STONE, [0, 0.1, 0], [0, 0, 0], 1, true);
      k.add(ring(1.5, 0.045, 32), GLOW, [0, 0.22, 0], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 7; i++) k.add(rock(0.26), STONE, [Math.sin(i * GOLDEN) * 2, 0.08, Math.cos(i * GOLDEN) * 2], [i, i * 2, 0], 1, true);
      k.add(box(1.9, 0.85, 1.05), IRON, [0, 0.64, 0], [0, 0, 0], 1, true);
      for (const x of [-0.72, 0, 0.72]) k.add(box(0.13, 0.95, 1.13), GOLD, [x, 0.64, 0], [0, 0, 0], 1, true);
      k.add(box(1.8, 0.06, 0.96), GLOW, [0, 1.06, 0]);
      // Tay xương ôm hai đầu rương
      for (const s of [-1, 1]) for (let i = -1; i < 2; i++) k.add(tube([[s * 1.3, 0.2, i * 0.34], [s * 1.35, 0.95, i * 0.36], [s * 0.86, 1.36, i * 0.24]], [0.09, 0.065, 0.02], 6, 8), BONE, [0, 0, 0], [0, 0, 0], 1, true);
    }), this.coreMat, body);
    this.lid = new THREE.Group();
    this.lid.position.set(0, 1.08, -0.52);
    solid(build((k) => {
      k.add(cyl(0.54, 0.54, 1.94, 12), IRON, [0, 0, 0.52], [0, 0, Math.PI / 2], [0.5, 1, 1], true);
      for (const x of [-0.72, 0, 0.72]) k.add(cyl(0.58, 0.58, 0.14, 12), GOLD, [x, 0, 0.52], [0, 0, Math.PI / 2], [0.5, 1, 1], true);
      k.add(ball(0.13, 12, 8), GLOW, [0, 0.02, 1.08]);
    }), this.coreMat, this.lid);
    body.add(this.lid);
    this.gems = [-0.72, 0, 0.72].map((x) => {
      const m = makeMaterial(RED), gem = solid(build((k) => k.add(ball(0.17, 12, 10), GLOW, [0, 0, 0], [0, 0, 0], [0.8, 1.25, 0.8])), m, root);
      gem.userData = { x, u: m.userData.u, on: 0 };
      return gem;
    });
    this.uBeam = { uPower: { value: 0 }, uTime: { value: 0 } };
    this.beam = billboard(this.uBeam, 5, 0.6, /* glsl */`
      uniform float uPower, uTime; varying vec2 vP;
      void main(){
        float w = .1+.05*(vP.y+1.), core = exp(-vP.x*vP.x/(w*w));
        float flow = .7+.3*sin(vP.y*9.-uTime*3.);
        float fade = smoothstep(-1., -.86, vP.y)*smoothstep(1., -.2, vP.y);
        gl_FragColor = vec4(vec3(1., .1, .18)*core*flow*fade*uPower, 0.);
      }`);
    this.beam.position.y = 4.4;
    this.beam.renderOrder = 6;
    // Màu xương chứ không đỏ: vòng đỏ dưới đất nghĩa là phải né.
    this.aura = game.effects.createAura(0xb8a58c, 3.1);
    root.add(body, this.beam, this.aura);
    root.visible = false;
    game.scene.add(root);
  }

  hide() { this.root.visible = false; this.lift = 0; }

  update(dt, e) {
    const { root, body, lid, gems, uBeam, coreMat } = this, time = (this.time += dt), open = e.phase === 'herald' ? (e.opened ? 1 : -1) : 0;
    root.visible = true;
    root.position.set(e.x, 0, e.z);
    // Trồi lên từ tiếng chuông thứ hai; đói thì chìm lại.
    this.lift = Math.max(0, Math.min(1, this.lift + (open < 0 ? -dt / 2.5 : e.left < 8 || e.phase !== 'omen' ? dt / 3 : 0)));
    const rise = 1 - (1 - this.lift) ** 3, hot = e.phase === 'find' && e.tier > 0;
    body.position.set(this.lift > 0 && this.lift < 1 ? Math.sin(time * 47) * 0.03 : 0, SUNK * (1 - rise), 0);
    lid.rotation.x += ((open > 0 ? -1.9 : hot ? -0.1 - 0.05 * Math.sin(time * 9) : 0) - lid.rotation.x) * (1 - Math.exp(-dt * 7));
    coreMat.userData.u.uTime.value = uBeam.uTime.value = time;
    coreMat.userData.u.uGlow.value = 0.5 + rise * (hot ? 1.5 + 0.6 * Math.sin(time * 5) : 0.4);
    uBeam.uPower.value += (rise * (open ? (open > 0 ? 1.1 : 0) : 0.3 + e.tier * 0.35) - uBeam.uPower.value) * (1 - Math.exp(-dt * 3));
    this.aura.visible = this.lift > 0.1;
    gems.forEach((gem, i) => {
      const d = gem.userData, lit = e.tier > i;
      gem.visible = rise > 0.9 && open === 0;
      d.on += ((lit ? 1 : 0) - d.on) * (1 - Math.exp(-dt * 6));
      gem.position.set(d.x, 1.75 + d.on * (0.35 + 0.1 * Math.sin(time * 2.6 + i)), 0.1);
      gem.scale.setScalar(0.75 + d.on * 0.75);
      d.u.uTime.value = time;
      d.u.uGlow.value = 0.15 + d.on * 2.4;
    });
    if ((this.puff -= dt) > 0 || !this.lift) return;
    this.puff = 0.07;
    if (this.lift < 1) this.game.particles.emit({ x: e.x, y: 0.1, z: e.z, count: 5, color: 0x5a4a48, color2: 0x140c0c, blend: 'normal', radius: 1.8, spread: 0.6, speed: 2, up: 1.4, gravity: 4, drag: 2, size: 0.5, life: 0.8 });
    else if (open >= 0) this.game.particles.emit({ x: e.x, y: 1.2, z: e.z, count: 1 + e.tier, color: RED, color2: 0x2a0008, radius: 0.8, spread: 0.2, dir: [0, 1, 0], speed: 2.4, drag: 0.6, size: 0.17, life: 1.5 });
  }
}
