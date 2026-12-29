import * as THREE from 'three';
import { yawTo } from '../entities/actor.js';
import { ball, box, cyl, makeMaterial, mat, ring, robe, rock, surf, tube } from '../entities/models/kit.js';
import { boot, skull } from '../entities/models/parts.js';
import { Person } from './folk.js';
import { build, solid } from './portal.js';

const WOOD = mat(0x4a3220, 0, 0.92), PALE = mat(0x7a6248, 0, 0.9), IRON = mat(0x4c4e54, 0.8, 0.5), ROPE = mat(0x8a7448, 0, 0.95), CANVAS = mat(0x8c7d62, 0, 0.95);
const EARTH = mat(0x2e2218, 0, 1), STONE = mat(0x5a5650, 0, 0.95), BONE = mat(0xb8a884, 0, 0.65), PAPER = mat(0xd8caa4, 0, 0.9, 0.35), WAX = mat(0xd8c8a0, 0, 0.6), FIRE = mat(0xffc070, 0, 0.4, 1), RAG = mat(0x3c3630, 0, 0.95), BRASS = mat(0xa87c34, 0.85, 0.4), DARK = mat(0x100b08, 0, 0.95);
const cloth = (hex) => mat(hex, 0, 0.93);
const DRIVER = { kind: 'npc', type: 'cultist', name: 'Người đánh xe', wear: { cloth: cloth(0x6b5442), trim: cloth(0x8c6a3a), hair: mat(0x74371c, 0, 0.9), head: 'cap', beard: 0.08, girth: 1.12 } };
const STRANGER = { kind: 'npc', type: 'cultist', name: 'Kẻ lạ', glow: 0xffd48a, wear: { cloth: cloth(0x2a2730), trim: cloth(0x4a4454), hair: DARK, hood: true, masked: true, peak: 0.26, sleeve: 1.5 } };

function wheel(k, x, y, z, rx, ry) {
  const put = (g, m, r = [0, 0, 0]) => k.add(g, m, [x, y, z], [rx + r[0], ry + r[1], r[2]]);
  put(ring(0.52, 0.06, 20), WOOD); put(ring(0.56, 0.025, 20), IRON); put(cyl(0.1, 0.1, 0.2, 8), IRON, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) put(box(0.05, 1, 0.05), PALE, [0, 0, (i * Math.PI) / 4]);
}

const candleStick = (k, x, y, z, h) => { k.add(cyl(0.035, 0.045, h, 7), WAX, [x, y + h / 2, z]); k.add(ball(0.03, 7, 6), FIRE, [x, y + h + 0.04, z], [0, 0, 0], [0.8, 1.8, 0.8]); };

const MAKE = {
  // Xe chở hàng đổ nghiêng: sàn dựng đứng làm vách che, hàng văng trước mặt.
  convoy(v) {
    v.add((k) => {
      k.add(box(3, 0.12, 1.5), WOOD, [0, 0.82, -0.5], [1.15, 0, 0.05], 1, true);
      for (const x of [-1.42, 1.42]) k.add(box(0.1, 0.6, 1.5), PALE, [x, 0.95, -0.25], [1.15, 0, 0.05], 1, true);
      for (let i = 0; i < 3; i++) k.add(ring(0.72, 0.03, 14, Math.PI), PALE, [-0.95 + i * 0.95, 0.35, 0.05], [1.15 - Math.PI / 2, Math.PI / 2, 0]);
      k.add(surf(12, 8, (u, w) => { const a = w * Math.PI * 0.8, x = (u - 0.5) * 2.3; return [x, 0.3 + Math.sin(a) * 0.72 + 0.05 * Math.sin(u * 17 + w * 5), 0.35 + Math.cos(a) * 0.62 - 0.2]; }, true), CANVAS);
      wheel(k, -1.05, 1.32, -1.05, 1.15 - Math.PI / 2, 0); wheel(k, 1.05, 1.4, -1.05, 1.15 - Math.PI / 2, 0); wheel(k, 2.3, 0.1, 0.9, Math.PI / 2 - 0.1, 0);
      k.add(tube([[-1.5, 0.5, -0.4], [-2.4, 0.2, -0.1], [-3.1, 0.12, 0.3]], [0.06, 0.055, 0.05], 6, 6), WOOD);
      for (const [x, z, s, r] of [[-1.7, 1.3, 0.5, 0.4], [-0.9, 1.75, 0.38, 1.1], [1.35, 1.6, 0.46, 0.2]]) { k.add(box(s, s, s), PALE, [x, s / 2, z], [0, r, 0], 1, true); k.add(box(s * 1.04, 0.05, s * 1.04), IRON, [x, s * 0.7, z], [0, r, 0], 1, true); }
      for (const [x, z] of [[0.5, 1.9], [2.7, 0.1]]) { k.add(cyl(0.2, 0.2, 0.55, 12), WOOD, [x, 0.2, z], [Math.PI / 2, 0, x]); }
      k.add(cyl(0.09, 0.11, 0.22, 8), IRON, [-0.3, 0.13, 1.35]); k.add(ball(0.075, 8, 6), FIRE, [-0.3, 0.17, 1.35]);
    });
    v.person(DRIVER, 0.35, 0.75);
    v.flame = [-0.3, 0.3, 1.35];
  },
  knocking(v) {
    v.heap = v.add((k) => {
      k.add(surf(26, 6, (u, w) => { const a = -u * Math.PI * 2, r = w * (1 + 0.06 * Math.sin(a * 5) + 0.04 * Math.sin(a * 9 + 1)); return [Math.sin(a) * r * 0.75, 0.38 * (1 - w * w) + 0.03 * Math.sin(a * 7 + w * 9) * w, Math.cos(a) * r * 1.25]; }), EARTH);
      for (let i = 0; i < 16; i++) { const a = i * 2.4; k.add(rock(0.1 + (i % 4) * 0.035), i % 3 ? EARTH : STONE, [Math.sin(a) * 0.85, 0.05, Math.cos(a) * 1.35], [i, i * 2, 0], 1, true); }
    });
    // Dây từ dưới đất chạy lên cái chuông nhỏ: đúng kiểu chôn của Valdrak.
    v.bell = v.add((k) => {
      k.add(ball(0.09, 10, 7), BRASS, [0, -0.1, 0], [0, 0, 0], [1, 1.15, 1]); k.add(cyl(0.1, 0.13, 0.05, 12), BRASS, [0, -0.19, 0]); k.add(ball(0.03, 6, 5), IRON, [0, -0.24, 0]);
    });
    v.bell.position.set(0.72, 1.28, -1.2);
    v.add((k) => {
      k.add(cyl(0.035, 0.05, 1.5, 6), WOOD, [0.45, 0.75, -1.2], [0, 0, 0.06]); k.add(box(0.5, 0.05, 0.05), WOOD, [0.62, 1.38, -1.2]);
      k.add(tube([[0.72, 1.05, -1.2], [0.5, 0.6, -0.8], [0.2, 0.34, -0.3]], [0.008, 0.008, 0.008], 4, 8), ROPE);
      k.add(cyl(0.028, 0.028, 1.3, 6), PALE, [-1.15, 0.6, 0.2], [0.25, 0, 0.35]); k.add(box(0.26, 0.36, 0.03), IRON, [-0.92, 0.08, 0.06], [0.25, 0, 0.35], 1, true);
    });
    v.pit = v.add((k) => {
      k.add(box(0.95, 0.04, 2), DARK, [0, 0.07, 0], [0, 0, 0], 1, true);
      for (const x of [-0.52, 0.52]) k.add(box(0.07, 0.3, 2.1), PALE, [x, 0.12, 0], [0, 0, 0], 1, true);
      for (const z of [-1.03, 1.03]) k.add(box(1.1, 0.3, 0.07), PALE, [0, 0.12, z], [0, 0, 0], 1, true);
      k.add(box(0.98, 0.06, 2.05), PALE, [1.35, 0.32, 0.25], [0.05, 0.35, -0.5], 1, true);
      for (let i = 0; i < 14; i++) { const a = i * 2.4; k.add(rock(0.13 + (i % 3) * 0.06), EARTH, [Math.sin(a) * 1.15, 0.07, Math.cos(a) * 1.6], [i, i, 0], 1, true); }
    });
    v.pit.visible = false;
  },
  hanged(v) {
    v.add((k) => {
      k.add(tube([[0, 0, 0], [0.05, 1.7, 0], [-0.04, 3.5, 0]], [0.15, 0.12, 0.1], 7, 8), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[-0.25, 3.3, 0], [0.7, 3.42, 0.02], [1.6, 3.36, 0]], [0.09, 0.085, 0.07], 6, 8), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[0.02, 2.5, 0], [0.4, 3, 0], [0.8, 3.38, 0]], [0.055, 0.05, 0.05], 5, 6), WOOD);
      for (let i = 0; i < 9; i++) k.add(rock(0.16 + (i % 3) * 0.05), STONE, [Math.sin(i * 2.4) * 0.38, 0.08, Math.cos(i * 2.4) * 0.38], [i, i * 2, 0], 1, true);
      k.add(ring(0.1, 0.02, 12), ROPE, [1.3, 3.36, 0], [0, Math.PI / 2, 0]);
    });
    v.body = v.add((k) => {
      k.add(cyl(0.014, 0.014, 1, 5), ROPE, [0, -0.5, 0]); k.add(ring(0.085, 0.02, 12), ROPE, [0, -1.02, 0], [Math.PI / 2, 0, 0]);
      skull(k, BONE, DARK, [0.03, -0.9, 0.05], 0.12);
      k.add(robe([[-1.04, 0.08, 0.08], [-1.14, 0.22, 0.14], [-1.5, 0.19, 0.15], [-2.05, 0.24, 0.2], [-2.35, 0.27, 0.22]], { tatter: 0.22, depth: 0.12, sway: 0.4, folds: 8 }), RAG);
      for (const s of [-1, 1]) {
        k.add(tube([[s * 0.2, -1.14, 0], [s * 0.27, -1.5, 0.02], [s * 0.22, -1.82, 0.05]], [0.06, 0.05, 0.035], 6, 6), RAG); k.add(ball(0.04, 7, 5), BONE, [s * 0.22, -1.86, 0.05]);
        k.add(cyl(0.05, 0.045, 0.45, 7), RAG, [s * 0.1, -2.4, 0]); boot(k, DARK, s, 0.1, { y: -2.72 });
      }
      k.add(box(0.24, 0.3, 0.012), PAPER, [0, -1.4, 0.19], [0.08, 0, 0.1], 1, true); k.add(tube([[-0.08, -1.1, 0.12], [0, -1.28, 0.18], [0.08, -1.1, 0.12]], [0.006, 0.006, 0.006], 4, 5), ROPE);
      for (let i = 0; i < 4; i++) k.add(box(0.16, 0.012, 0.014), DARK, [0, -1.33 - i * 0.045, 0.197 - i * 0.004], [0.08, 0, 0.1], 1, true);
    });
    v.body.position.set(1.3, 3.34, 0);
  },
  wager(v) {
    v.table = v.add((k) => {
      k.add(cyl(0.72, 0.7, 0.08, 14), WOOD, [0, 0.82, 0], [0, 0, 0], 1, true); k.add(cyl(0.09, 0.14, 0.8, 8), WOOD, [0, 0.4, 0]); k.add(cyl(0.4, 0.44, 0.07, 10), WOOD, [0, 0.05, 0]);
      for (let i = -1; i <= 1; i++) k.add(cyl(0.085, 0.11, 0.18, 12), i ? BRASS : BONE, [i * 0.28, 0.95, 0.14]);
      candleStick(k, 0.5, 0.86, -0.2, 0.3); candleStick(k, -0.52, 0.86, -0.16, 0.16);
      for (let i = 0; i < 4; i++) k.add(box(0.055, 0.055, 0.055), BONE, [-0.3 + i * 0.17, 0.89, 0.42 + (i % 2) * 0.07], [0, i, 0], 1, true);
      for (let i = 0; i < 6; i++) k.add(cyl(0.05, 0.05, 0.016, 9), BRASS, [0.36 + (i % 2) * 0.02, 0.87 + i * 0.016, 0.38]);
      k.add(cyl(0.24, 0.22, 0.06, 10), PALE, [0.1, 0.48, 1.15], [0, 0, 0], 1, true); for (const a of [0, 2.1, 4.2]) k.add(cyl(0.03, 0.035, 0.48, 5), WOOD, [0.1 + Math.sin(a) * 0.15, 0.23, 1.15 + Math.cos(a) * 0.15]);
      skull(k, BONE, DARK, [-0.62, 0.99, 0.1], 0.1, { jaw: false });
    });
    v.person(STRANGER, 0, -1.05);
    v.flame = [0.5, 1.24, -0.2];
  },
};

/** Hình của một gặp gỡ dọc đường. Không thêm đèn: số đèn cố định, ánh lửa do hạt và vật tự sáng lo. */
export class EncounterView {
  constructor(game, parent, kind, at) {
    Object.assign(this, { game, kind, at, t: 0, puff: 0, body: null, man: null, flame: null, gone: false });
    this.group = new THREE.Group();
    this.group.position.set(at.x, 0, at.z);
    this.group.rotation.y = Math.PI / 4; // mặt chính quay về camera
    this.material = makeMaterial(0xffa040);
    parent.add(this.group);
    MAKE[kind]?.(this);
  }

  add(draw) { return solid(build(draw), this.material, this.group); }

  // Người đứng theo tọa độ thế giới nên không nằm trong cụm đã xoay.
  person(def, x, z) {
    const p = this.group.localToWorld(new THREE.Vector3(x, 0, z)), home = { x: p.x, z: p.z };
    this.man = new Person(this.game, this.group.parent, def, p.x, p.z, yawTo(home, this.game.player));
  }

  burst() {
    this.heap.visible = false;
    this.pit.visible = true;
    this.game.particles.emit({ x: this.at.x, y: 0.4, z: this.at.z, count: 60, color: 0x3a2a1c, color2: 0x140e0a, radius: 0.8, spread: 0.6, speed: 5, up: 4, gravity: 13, size: 0.3, life: 1, blend: 'normal' });
  }

  fall() { this.fallen = 0; }

  vanish() {
    if (!this.man) return;
    this.man.rig.group.visible = false;
    this.gone = true;
    this.flame = null;
    this.game.particles.emit({ x: this.man.x, y: 1.1, z: this.man.z, count: 40, color: 0x4a4450, color2: 0x121016, radius: 0.4, spread: 0.8, speed: 1.6, up: 1.2, gravity: -0.6, drag: 1.6, size: 0.7, life: 1.4, blend: 'normal' });
  }

  update(dt) {
    const { game: g, at, material: { userData: { u } } } = this, t = (this.t += dt);
    u.uTime.value = t;
    if (this.man && !this.gone) this.man.update(dt, g.time, null);
    if (this.body) {
      if (this.fallen !== undefined) { // dây đứt: rơi rồi nằm xuống
        const k = (this.fallen = Math.min(1, this.fallen + dt * 1.8)), e = k * k;
        this.body.position.y = 3.34 - e * 3.12;
        this.body.rotation.set(-Math.PI / 2 * e, 0, 0);
        this.body.position.z = -1.2 * e;
      } else this.body.rotation.set(0.05 * Math.sin(t * 1.1), 0.35 * Math.sin(t * 0.4), 0.09 * Math.sin(t * 1.4));
    }
    if (this.heap?.visible) {
      // Ba tiếng gõ rồi đợi: đất nảy, chuông rung, bụi bật lên.
      const beat = t % 3.6, hit = beat < 1.2 ? Math.exp(-(beat % 0.4) * 14) : 0;
      this.heap.scale.y = 1 + 0.22 * hit;
      this.bell.rotation.z = Math.sin(t * 30) * 0.5 * hit;
      const n = beat < 1.2 ? Math.floor(beat / 0.4) : -1;
      if (n >= 0 && n !== this.knock && g.running) {
        g.particles.emit({ x: at.x, y: 0.4, z: at.z, count: 7, color: 0x4a3a2a, color2: 0x1a130d, radius: 0.5, spread: 0.7, speed: 1.6, up: 1.4, gravity: 7, size: 0.16, life: 0.6, blend: 'normal' });
        if (Math.hypot(g.player.x - at.x, g.player.z - at.z) < 18) g.audio.play('slam', { x: at.x, z: at.z, volume: 0.22 });
      }
      this.knock = n;
    }
    if (!this.flame || !g.running || (this.puff -= dt) > 0) return;
    this.puff = 0.09;
    const p = this.group.localToWorld(P.set(...this.flame));
    g.particles.emit({ x: p.x, y: p.y, z: p.z, count: 1, color: 0xffb050, color2: 0x6a2404, spread: 0.15, speed: 0.4, up: 0.5, gravity: -0.5, drag: 1, size: 0.17, life: 0.5 });
  }

  drop() {
    for (const o of [this.group, this.man?.rig.group]) {
      if (!o) continue;
      o.traverse((m) => m.geometry?.dispose()); // hình dùng chung cũng an toàn: lần vẽ sau three tự nạp lại
      o.removeFromParent();
    }
    this.material.dispose();
    this.man?.rig.material.dispose?.();
  }
}
const P = new THREE.Vector3();
