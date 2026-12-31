import * as THREE from 'three';
import { ball, box, cyl, makeMaterial, mat, rock } from '../entities/models/kit.js';
import { roadOf } from '../rpg/wayside.js';
import { build, solid } from './portal.js';

const WOOD = mat(0x5a4028, 0, 0.92), PLANK = mat(0x8a6a44, 0, 0.88), IRON = mat(0x4c4f58, 0.8, 0.5), STONE = mat(0x6c6f78, 0, 0.9), LIT = mat(0x3a1c06, 0, 0.5, 1), PAINT = mat(0x241608, 0, 0.7, 0.85), RAG = mat(0x8a2f22, 0, 0.95);

// Biển gỗ hình mũi tên chỉ vào hầm phụ, treo một ngọn đèn. Mũi tên nằm theo +Z.
const signpost = (k) => {
  k.add(cyl(0.08, 0.12, 2.5, 8), WOOD, [0, 1.25, 0], [0.03, 0, 0.04], 1, true);
  k.add(box(0.1, 0.42, 1.55), PLANK, [0.1, 2.02, 0.35], [0, 0, 0.18], 1, true);
  for (const s of [-1, 1]) k.add(box(0.1, 0.42, 0.42), PLANK, [0.1, 2.02 + s * 0.02, 1.13], [Math.PI / 4, 0, 0.18], [1, 0.72, 0.72], true);
  for (let i = 0; i < 4; i++) k.add(box(0.03, 0.16 + (i % 2) * 0.06, 0.09), PAINT, [0.165, 2.02, -0.2 + i * 0.28], [0, 0, 0.18]);
  k.add(box(0.03, 0.07, 1.1), PAINT, [0.17, 1.87, 0.35], [0, 0, 0.18]);
  k.add(box(0.05, 0.5, 0.2), RAG, [0.02, 1.55, -0.12], [0.2, 0, 0.1]);
  k.add(box(0.07, 0.07, 0.62), WOOD, [0, 2.42, -0.3]);
  k.add(cyl(0.13, 0.15, 0.05, 6), IRON, [0, 1.92, -0.55]);
  k.add(cyl(0.04, 0.15, 0.1, 6), IRON, [0, 2.26, -0.55]);
  k.add(ball(0.1, 9, 7), LIT, [0, 2.08, -0.55], [0, 0, 0], [1, 1.4, 1]);
  for (let i = 0; i < 5; i++) k.add(rock(0.17), STONE, [Math.sin(i * 1.3) * 0.3, 0.06, Math.cos(i * 1.3) * 0.3], [i, i * 2, 0], 1, true);
};

export class Signposts {
  constructor(game, record) { Object.assign(this, { game, record, targets: [], root: null }); }

  update(dt) {
    const { game: g, record } = this;
    if (!this.root) { // dựng ở khung đầu: lúc vùng lên cảnh lần đầu thì bộ máy việc chưa có
      if (!g.deeds) return;
      this.root = new THREE.Group();
      this.mat = makeMaterial(0xffb45a);
      this.signs = roadOf(record.map, record.map.region, g.deeds.plan).signs.map((o) => {
        const post = solid(build(signpost), this.mat, this.root), aura = g.effects.createAura(0xffb45a, 1.1);
        post.position.set(o.x, 0, o.z);
        post.rotation.y = o.yaw;
        aura.position.set(o.x, 0.05, o.z);
        this.root.add(aura);
        return { ...o, aura };
      });
      record.group.add(this.root);
    }
    if (!this.signs.length) return;
    this.mat.userData.u.uTime.value += dt;
    this.mat.userData.u.uGlow.value = 0.85 + Math.sin(this.mat.userData.u.uTime.value * 6) * 0.1;
    for (const o of this.signs) o.aura.visible = !g.been?.has(o.to); // vào rồi thì biển chỉ còn là biển
  }
}
