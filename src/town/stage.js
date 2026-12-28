import { createRig } from '../entities/models.js';
import { ball, box, cyl, mat, ring, rock, tube } from '../entities/models/kit.js';
import { spotsOf } from '../rpg/pages.js';
import { REGION } from '../rpg/scenes.js';
import { build, solid } from './portal.js';
import { Relic } from './shrines.js';

const WOOD = mat(0x4a3420, 0, 0.95), IRON = mat(0x6d7078, 0.9, 0.45), STONE = mat(0x7c7f88, 0, 0.9), DARK = mat(0x3c3d48, 0, 0.95);
const LEATHER = mat(0x6a3f22, 0, 0.8), FLAME = mat(0x3a1c06, 0, 0.5, 1), SCAR = mat(0x2a2218, 0, 0.6, 0.8), SLIME = mat(0x4f6a30, 0, 0.35), YOLK = mat(0x24300a, 0, 0.3, 0.9);

function plinth(k) {
  k.add(cyl(0.62, 0.78, 0.5, 7), STONE, [0, 0.25, 0], [0, 0.3, 0], 1, true);
  for (const [x, z] of [[0.8, 0.3], [-0.75, 0.4], [0.1, -0.85]]) k.add(rock(0.2), DARK, [x, 0.08, z], [x * 3, z * 5, 0], 1, true);
}

// Vật bấm F của từng cảnh, đúng thứ tự trong `spotsOf(map).stage`.
const EGG = {
  name: 'Ổ trứng', kind: 'egg', color: 0x9fe04a,
  make(k) {
    for (let i = 0; i < 9; i++) k.add(tube([[0, 0.05, 0], [Math.sin(i * 0.7) * 0.7, 0.16, Math.cos(i * 0.7) * 0.7], [Math.sin(i * 0.7) * 1.25, 0.02, Math.cos(i * 0.7) * 1.25]], [0.16, 0.11, 0.03], 6), SLIME);
    for (const [x, z, s] of [[0, 0, 1], [0.55, 0.25, 0.72], [-0.5, 0.35, 0.78], [0.2, -0.55, 0.68], [-0.4, -0.4, 0.6]]) {
      k.add(ball(0.42, 14, 10), YOLK, [x, 0.42 * s, z], [0, 0, x * 0.3], [s, 1.3 * s, s]);
      k.add(ring(0.4 * s, 0.05, 14), SLIME, [x, 0.3 * s, z], [Math.PI / 2, 0, 0]);
    }
  },
};
const PROPS = {
  knock: [{
    name: 'Canh cổng', kind: 'lamp', color: 0xffb45a,
    make(k) {
      k.add(rock(0.34), STONE, [0, 0.1, 0], [0, 0.4, 0], [1.2, 0.7, 1.2], true);
      k.add(cyl(0.06, 0.09, 2.5, 7), WOOD, [0, 1.25, 0], [0, 0, 0], 1, true);
      k.add(box(0.8, 0.08, 0.08), WOOD, [0.3, 2.42, 0], [0, 0, 0], 1, true);
      k.add(cyl(0.012, 0.012, 0.22, 5), IRON, [0.6, 2.28, 0]);
      for (const y of [1.76, 2.16]) k.add(cyl(0.2, 0.23, 0.06, 6), IRON, [0.6, y, 0], [0, 0, 0], 1, true);
      for (let i = 0; i < 6; i++) k.add(cyl(0.014, 0.014, 0.4, 4), IRON, [0.6 + Math.sin(i * 1.047) * 0.19, 1.96, Math.cos(i * 1.047) * 0.19]);
      k.add(ball(0.12, 10, 8), FLAME, [0.6, 1.94, 0], [0, 0, 0], [1, 1.5, 1]);
    },
  }],
  gate: [{
    name: 'Chiếc giày trẻ con', kind: 'clue', color: 0xffc890,
    make(k) {
      plinth(k);
      k.add(box(0.26, 0.05, 0.66), DARK, [0, 0.53, 0.02], [0, 0.5, 0]);
      k.add(ball(0.17, 12, 8), LEATHER, [0.1, 0.62, 0.18], [0, 0.5, 0], [0.85, 0.6, 1.3]);
      k.add(cyl(0.14, 0.16, 0.3, 10), LEATHER, [-0.09, 0.7, -0.16], [0.1, 0.5, 0]);
      k.add(ring(0.14, 0.025, 12), SCAR, [-0.1, 0.85, -0.17], [Math.PI / 2, 0, 0]);
    },
  }, {
    name: 'Chùm chìa khóa gãy', kind: 'clue', color: 0xffd070,
    make(k) {
      plinth(k);
      k.add(ring(0.3, 0.03, 20), IRON, [0, 0.55, 0], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2, l = 0.24 + (i % 3) * 0.08, at = (d) => [Math.sin(a) * d, 0.56 + i * 0.012, Math.cos(a) * d];
        k.add(ring(0.08, 0.022, 10), IRON, at(0.34), [Math.PI / 2, 0, 0]);
        k.add(cyl(0.022, 0.022, l, 6), IRON, at(0.42 + l / 2), [Math.PI / 2, 0, -a]);
        k.add(box(0.07, 0.03, 0.03), SCAR, at(0.42 + l), [0, a, 0]);
      }
    },
  }, {
    name: 'Vạch đếm ngày', kind: 'clue', color: 0xe8d8b0,
    make(k) {
      k.add(box(1.9, 1.7, 0.3), STONE, [0, 0.82, -0.2], [-0.08, 0, 0.03], 1, true);
      for (const [x, s] of [[-0.95, 0.4], [0.9, 0.46], [0.3, 0.3]]) k.add(rock(s), DARK, [x, 0.12, 0.05], [x, s * 9, 0], 1, true);
      for (let i = 0; i < 7; i++) k.add(box(0.05, i < 3 ? 0.62 : 0.46, 0.03), SCAR, [-0.6 + i * 0.2, 0.98 - (i % 2) * 0.05, -0.02], [-0.08, 0, i < 3 ? 0.05 : -0.16]);
    },
  }],
  mire: [EGG, EGG, EGG],
};

class Prop extends Relic {
  constructor(game, record, id, i, { x, z }) {
    const { name, kind, color, make } = PROPS[id][i];
    super(game, record.group, { x: 0, z: 0 }, color, { x, z, kind, name, use: () => this.use() });
    Object.assign(this, { id, i });
    solid(build(make), this.mat, this.root);
    this.halo.position.y = kind === 'lamp' ? 1.95 : 0.8;
  }

  get ready() { return Boolean(this.game.scenes?.ready(this.id, this.i)); }

  use() {
    this.game.scenes.use(this.id, this.i);
    if (!this.ready) this.burst(); // bị từ chối thì vật vẫn còn đó
  }

  update(dt, near) {
    const { ready } = this, lamp = this.id === 'knock';
    // Dấu vết đã chạm thì nằm lại, tắt sáng; ổ trứng đã dập thì vỡ mất.
    this.root.visible = ready || (this.id !== 'mire' && Boolean(this.game.scenes?.on(this.id)));
    if (!this.root.visible) return;
    this.glow(dt, ready, near === this.target);
    if (lamp && !ready) this.u.uGlow.value = 0.9 + Math.sin(this.time * 7) * 0.08; // đèn cháy suốt lúc canh
  }
}

/** Hình của cảnh ở vùng đang dựng: vật bấm F và mẹ Gorrim. Trạng thái chỉ nằm trong `game.scenes`. */
export class Stage {
  constructor(game, record) {
    const id = Object.keys(REGION).find((k) => REGION[k] === record.map.region);
    Object.assign(this, { game, group: record.group, rig: null });
    this.list = id ? spotsOf(record.map).stage.map((at, i) => new Prop(game, record, id, i, at)) : [];
  }

  get targets() { return this.list.filter((o) => o.ready).map((o) => o.target); }

  update(dt, near) {
    for (const o of this.list) o.update(dt, near);
    const m = this.list[0]?.id === 'knock' && this.game.scenes?.mother; // vùng khác cũng dựng hình bà thì `clear` trỏ nhầm sang hình đó
    if (!m) return;
    if (!this.rig) {
      this.group.add((this.rig = createRig('ghoul', true)).group);
      m.clear = () => this.clear();
    }
    const { rig } = this;
    rig.group.position.set(m.x, 0, m.z);
    rig.group.rotation.y = m.yaw;
    rig.update(dt, m.anim);
    rig.u.uDissolve.value = m.fade; // nằm yên một lúc rồi mới tan
  }

  // Lưới dùng chung cho mọi rig cùng loại nên chỉ hủy vật liệu.
  clear() {
    this.rig.group.removeFromParent();
    this.rig.material.dispose();
    this.rig = null;
  }
}
