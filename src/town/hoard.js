import * as THREE from 'three';
import { box, cyl, mat, ring } from '../entities/models/kit.js';
import { build, solid } from './portal.js';
import { Relic } from './shrines.js';

const COLOR = 0xff9a4a;

/** Rương kẻ giữ hầm để lại chỗ nó gục: đai sắt, nắp cong, mở một lần mỗi vòng. */
export class Hoard extends Relic {
  constructor(game, record) {
    const { x, z } = record.memo.hoard;
    super(game, record.group, { x: 0, z: 0 }, COLOR, { x, z, kind: 'coffer', name: 'Rương Kẻ Giữ Hầm', use: () => { this.burst(); game.wardens.open(); } });
    this.memo = record.memo;
    const WOOD = mat(0x33241c, 0, 0.85), IRON = mat(0x5a5e68, 0.9, 0.42), LIT = mat(0x2a1206, 0, 0.5, 1), VOID = mat(0x0a0605);
    solid(build((k) => {
      k.add(box(1.5, 0.66, 0.92), WOOD, [0, 0.36, 0], [0, 0, 0], 1, true);
      k.add(box(1.56, 0.1, 0.98), IRON, [0, 0.1, 0], [0, 0, 0], 1, true);
      k.add(box(1.4, 0.02, 0.82), VOID, [0, 0.7, 0]);
      for (const s of [-1, 0, 1]) k.add(box(0.13, 0.7, 0.99), IRON, [s * 0.6, 0.36, 0], [0, 0, 0], 1, true);
      k.add(ring(0.15, 0.045, 14), LIT, [0, 0.42, 0.52]);
    }), this.mat, this.root);
    this.lid = solid(build((k) => {
      const arch = (r, w, m, at) => k.add(new THREE.CylinderGeometry(r, r, w, 12, 1, false, 0, Math.PI), m, [at, 0, 0.46], [0, 0, Math.PI / 2], [0.7, 1, 1]);
      arch(0.46, 1.5, WOOD, 0);
      for (const s of [-1, 0, 1]) arch(0.5, 0.13, IRON, s * 0.6);
      k.add(box(1.52, 0.05, 0.94), LIT, [0, 0, 0.46]);
      for (const s of [-1, 1]) k.add(cyl(0.05, 0.05, 0.3), IRON, [s * 0.4, 0, 0], [0, 0, Math.PI / 2]);
    }), this.mat, this.root);
    this.lid.position.set(0, 0.74, -0.46);
    this.halo.position.y = 0.9;
    this.swing = 0;
  }

  get ready() { return !this.memo.looted; }
  get targets() { return this.ready ? [this.target] : []; }

  update(dt, near) {
    this.glow(dt, this.ready, near === this.target);
    this.swing += ((this.ready ? 0 : 1) - this.swing) * (1 - Math.exp(-dt * 7));
    this.lid.rotation.x = -1.8 * this.swing;
  }
}
