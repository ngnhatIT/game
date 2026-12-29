import * as THREE from 'three';
import { artOf } from '../loot/art.js';
import { RARITIES } from '../loot/items.js';
import { SETS } from '../rpg/sets.js';
import { prop } from '../world/propModels.js';
import { ball, box, cyl, Kit, makeMaterial, mat, ring, rock, surf, tube } from './models/kit.js';
import { haloTexture } from './skinnedRig.js';

const LEATHER = mat(0x5a1f1c, 0, 0.7), PAPER = mat(0xa8956c, 0, 0.9), GOLD = mat(0xd9a441, 0.85, 0.3), IRON = mat(0x4a4650, 0.9, 0.4);
const BRONZE = mat(0xa8683a, 0.85, 0.35), BONE = mat(0xc4b28a, 0, 0.55), PIT = mat(0x120d0c, 0, 1), WAX = mat(0xf0e4c4, 0, 0.6);
const LIT = mat(0x111111, 0, 0.3, 1.05), INK = mat(0x2a1a14, 0, 1, 1.1);
const QUARTER = Math.PI / 2;

// Mặt trước hướng +Z, tâm ở gốc, cao chừng một đơn vị. Nhìn từ trên cao nên nét chính nằm ở mặt trên và mặt trước.
const BUILD = {
  // Sách mở, chữ rực trên trang.
  book(k) {
    for (const s of [-1, 1]) {
      const r = [0, -s * 0.32, 0];
      k.add(box(0.46, 0.68, 0.05), LEATHER, [s * 0.24, 0, -0.02], r);
      k.add(surf(8, 1, (u, v) => [s * (0.02 + u * 0.41), (v - 0.5) * -0.58 * s, 0.05 + Math.sin(u * 2.7) * 0.07 + u * 0.1], true), PAPER);
      k.add(box(0.4, 0.58, 0.06), PAPER, [s * 0.225, 0, 0.035], r);
      for (let i = 0; i < 4; i++) k.add(box(i === 3 ? 0.16 : 0.27, 0.035, 0.02), INK, [s * (i === 3 ? 0.19 : 0.23), 0.19 - i * 0.12, 0.155], r);
      for (const y of [-1, 1]) k.add(rock(0.065), GOLD, [s * 0.44, y * 0.32, 0.06], [0, 0, 0], 1, true);
    }
    k.add(cyl(0.045, 0.045, 0.7, 8), GOLD, [0, 0, -0.05]);
    k.add(tube([[0.03, 0.3, 0.1], [0.05, -0.2, 0.16], [0.09, -0.52, 0.08]], [0.022, 0.024, 0.004], 4), LEATHER);
  },
  // Đèn lồng sắt cao, ngọn hồn cháy bên trong.
  lamp(k) {
    k.add(ring(0.1, 0.022, 14), IRON, [0, 0.56, 0]);
    k.add(cyl(0.04, 0.27, 0.2, 6), IRON, [0, 0.37, 0], [0, 0, 0], 1, true);
    k.add(cyl(0.24, 0.24, 0.035, 6), GOLD, [0, 0.26, 0]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); k.add(tube([[x * 0.2, 0.26, z * 0.2], [x * 0.25, 0, z * 0.25], [x * 0.18, -0.26, z * 0.18]], [0.018, 0.02, 0.018], 4), IRON); }
    k.add(tube([[0, -0.24, 0], [0.03, -0.02, 0], [-0.03, 0.13, 0.01], [0.01, 0.25, 0]], [0.08, 0.14, 0.075, 0.003], 7), LIT);
    k.add(cyl(0.21, 0.14, 0.1, 6), IRON, [0, -0.3, 0], [0, 0, 0], 1, true);
    k.add(cyl(0.07, 0.003, 0.2, 6), GOLD, [0, -0.44, 0]);
  },
  // Sọ có sừng, nến cháy trên đỉnh, mắt sáng.
  skull(k) {
    k.add(ball(0.3, 16, 12), BONE, [0, 0.07, -0.03], [0, 0, 0], [0.92, 0.92, 1.08]);
    k.add(box(0.36, 0.2, 0.2), BONE, [0, -0.15, 0.16]);
    k.add(tube([[-0.21, 0.07, 0.2], [0, 0.045, 0.31], [0.21, 0.07, 0.2]], [0.04, 0.052, 0.04], 6), BONE);
    k.add(cyl(0.15, 0.12, 0.09, 10), BONE, [0, -0.35, 0.12]);
    k.add(rock(0.045), PIT, [0, -0.1, 0.27], [0, 0, 0], [0.8, 1.2, 0.6], true);
    for (let i = -2; i < 3; i++) k.add(box(0.045, 0.09, 0.04), WAX, [i * 0.058, -0.27, 0.245 - Math.abs(i) * 0.012]);
    for (const s of [-1, 1]) {
      k.add(ball(0.09, 10, 8), PIT, [s * 0.12, -0.01, 0.225], [0, 0, 0], [1, 0.95, 0.5]);
      k.add(ball(0.055, 8, 6), LIT, [s * 0.12, -0.01, 0.262]);
      k.add(tube([[s * 0.22, 0.17, -0.03], [s * 0.43, 0.26, -0.02], [s * 0.47, 0.52, 0.06]], [0.075, 0.055, 0.004], 7), PIT);
    }
    for (const [x, z, h] of [[0, -0.05, 0.2], [-0.12, 0.02, 0.11], [0.12, -0.04, 0.13]]) {
      k.add(cyl(0.042, 0.052, h, 8), WAX, [x, 0.33 + h / 2, z]);
      k.add(tube([[x, 0.33 + h, z], [x, 0.39 + h, z], [x + 0.01, 0.48 + h, z]], [0.025, 0.038, 0.002], 6), LIT);
    }
  },
  // Lư đồng tròn bụng treo ba dây, than rực trong khe nắp.
  censer(k) {
    k.add(ball(0.3, 16, 10), BRONZE, [0, -0.2, 0], [0, 0, 0], [1, 0.72, 1]);
    k.add(ring(0.31, 0.035, 22), GOLD, [0, -0.13, 0], [QUARTER, 0, 0]);
    k.add(cyl(0.12, 0.27, 0.14, 10), BRONZE, [0, 0.02, 0]);
    k.add(rock(0.075), GOLD, [0, 0.13, 0], [0, 0, 0], 1, true);
    k.add(cyl(0.1, 0.17, 0.08, 10), GOLD, [0, -0.44, 0]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; k.add(ball(0.055, 7, 6), LIT, [Math.cos(a) * 0.205, 0.015, Math.sin(a) * 0.205], [0, 0, 0], [1, 1.1, 1]); }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      for (let j = 0; j < 6; j++) { const t = j / 6; k.add(ring(0.05, 0.016, 8), GOLD, [Math.cos(a) * 0.3 * (1 - t), -0.08 + t * 0.72, Math.sin(a) * 0.3 * (1 - t)], [0, j * QUARTER, 0]); }
    }
    k.add(ring(0.08, 0.024, 12), GOLD, [0, 0.66, 0]);
  },
};
export const KINDS = Object.keys(BUILD);

// Hình lùi khi món chưa có lưới riêng, và kiểu cử động của món: tên quyết định. Món có tên riêng mà không nhắc tới sách, đèn hay lư: ống tủy phát sáng là đèn, bọc trứng ấm là lư; còn lại là sọ.
const NAMED = [['book', /Sách|Kinh|Sổ/], ['lamp', /Đèn|Ống Tủy/], ['censer', /Lư Hương|Bọc Trứng/]];
export const kindOf = (item) => NAMED.find(([, name]) => name.test(item.name))?.[0] ?? 'skull';

const SIDE = 0.95, BACK = 0.3, HEIGHT = 2.05, SIZE = 0.82, JUMP = 9;
const TILT = { book: -0.55, skull: -0.45, lamp: 0, censer: 0 }; // ngửa mặt lên máy quay
const FRONT = Math.PI / 4; // quay mặt về máy quay để lúc nào cũng nhận ra hình

/** Vật tùy thân: món ở ô Tay Trái bay cạnh vai trái người chơi. */
export class Familiar {
  constructor(game) {
    this.game = game;
    this.item = null;
    this.grown = this.smokeAt = 0;
    this.shapes = {};
    this.group = new THREE.Group();
    this.group.visible = false;
    this.skin = makeMaterial(0xffffff);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.skin);
    this.mesh.castShadow = true;
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.group.add(this.mesh, this.halo);
    this.smoke = { x: 0, y: 0, z: 0, count: 1, color: 0x8d8794, color2: 0x1a181c, blend: 'normal', radius: 0.08, spread: 0.25, dir: [0, 1, 0], speed: 0.7, up: 0.3, drag: 0.6, size: 0.3, life: 1.5 };
    game.scene.add(this.group);
    this.wear({ name: 'Kinh Không Lời', rarity: 0 }); // còn ẩn: postfx.warm() vẽ thử nó lúc nạp nên lần mặc đầu tiên không khựng
  }

  wear(item) {
    this.item = item;
    this.kind = kindOf(item);
    const own = prop(`item_${artOf(item)}`);
    if (!own && !this.shapes[this.kind]) { const k = new Kit(); BUILD[this.kind](k); this.shapes[this.kind] = k.build(); }
    this.mesh.geometry = own?.geometry ?? this.shapes[this.kind];
    this.mesh.material = own?.material ?? this.skin;
    const color = SETS[item.set]?.color ?? RARITIES[item.rarity].color;
    this.skin.userData.u.uGlowColor.value.set(color);
    this.halo.material.color.set(color);
    this.halo.material.opacity = 0.14 + 0.07 * item.rarity;
    this.halo.scale.setScalar(1.5 + 0.25 * item.rarity);
    this.grown = 0; // món mới lớn dần từ không
  }

  update(dt) {
    const { game: g, group, mesh } = this, p = g.player, item = p.inventory.equipment.offhand;
    const goal = item && p.alive ? 1 : 0;
    if (goal && item !== this.item) this.wear(item);
    this.grown += (goal - this.grown) * Math.min(1, dt * 8);
    if (!goal && this.grown < 0.03) { this.grown = 0; this.item = null; }
    group.visible = this.grown > 0.03;
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), at = group.position;
    const x = p.x + (cos * SIDE - sin * BACK) * p.girth, z = p.z - (sin * SIDE + cos * BACK) * p.girth;
    if (!group.visible || Math.hypot(x - at.x, z - at.z) > JUMP) at.set(x, 0, z); // vừa hiện ra hoặc vừa đổi vùng: không bay vắt qua bản đồ
    const k = 1 - Math.exp(-dt * 7);
    at.x += (x - at.x) * k;
    at.z += (z - at.z) * k;
    at.y = HEIGHT * p.girth + 0.12 * Math.sin(g.time * 2.1);
    if (!group.visible) return;
    group.scale.setScalar(this.grown * SIZE);
    // Tụt lại càng xa càng ngả theo hướng chạy.
    group.rotation.set((z - at.z) * 0.32, 0, (at.x - x) * 0.32 + 0.07 * Math.sin(g.time * 1.7));
    mesh.rotation.set(TILT[this.kind], FRONT + 0.3 * Math.sin(g.time * 0.9), 0, 'YXZ');
    this.skin.userData.u.uTime.value = g.time;
    if (this.kind !== 'censer' || g.time < this.smokeAt) return;
    this.smokeAt = g.time + 0.14;
    const { smoke } = this;
    smoke.x = at.x;
    smoke.y = at.y + 0.1;
    smoke.z = at.z;
    g.particles.emit(smoke);
  }
}
