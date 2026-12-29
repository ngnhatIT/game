import { ball, box, cyl, mat, ring, rock, tube } from '../entities/models/kit.js';
import { Nail } from '../rpg/nail.js';
import { toCell } from '../world/dungeon.js';
import { build, solid } from './portal.js';
import { Relic } from './shrines.js';

const STONE = mat(0x5a4a4a, 0, 0.9), DARK = mat(0x2a2226, 0, 0.95), VEIN = mat(0x3a0806, 0, 0.45, 1), IRON = mat(0x8a8e98, 0.95, 0.34), RUST = mat(0x6a3f2c, 0.6, 0.7);
const DEEP = -0.95, OUT = 0.15; // đinh lún hết và đinh đã bật: độ cao của chân đinh

/** Tim thành và chiếc đinh thứ hai mươi lăm trong phòng Malgrath, chỉ có mặt ở chương Mùa Đông. Trạng thái nằm ở `game.nail`. */
export class Heart extends Relic {
  constructor(game, record) {
    const at = Nail.heart(record.map);
    super(game, record.group, { x: toCell(at.x), z: toCell(at.z) }, 0xff4a28, { ...at, r: 1.4, kind: 'nail', name: 'Rút chiếc đinh', use: () => game.nail.use() });
    this.shown = false;
    solid(build((k) => {
      k.add(ball(1, 26, 14), STONE, [0, 0.02, 0], [0, 0, 0], [1.25, 0.34, 1.05], true);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698 + 0.2, l = 1.5 + (i % 3) * 0.5, p = (d, y, w = 0) => [Math.sin(a + w) * d, y, Math.cos(a + w) * d];
        k.add(tube([p(0.2, 0.36), p(0.8, 0.26, 0.12), p(1.2, 0.06, -0.08), p(l, 0.03, 0.14)], [0.06, 0.055, 0.045, 0.012], 6), VEIN); // mạch đỏ tỏa ra nền
      }
      for (let i = 0; i < 12; i++) k.add(rock(0.16 + (i % 4) * 0.05), i % 3 ? DARK : STONE, [Math.sin(i * 0.524) * 1.3, 0.06, Math.cos(i * 0.524) * 1.12], [i, i * 2, 0], 1, true);
      k.add(ring(0.2, 0.05, 16), VEIN, [0, 0.35, 0], [Math.PI / 2, 0, 0]);
    }), this.mat, this.root);
    this.spike = solid(build((k) => { // đinh đóng hòm rèn tay: thân vuông, mũ bẹt vì búa
      k.add(cyl(0.13, 0.02, 2.1, 4), IRON, [0, 1.05, 0], [0, Math.PI / 4, 0], 1, true);
      k.add(box(0.5, 0.13, 0.46), IRON, [0, 2.14, 0], [0.04, 0.3, 0.05], 1, true);
      k.add(box(0.36, 0.06, 0.34), RUST, [0, 2.22, 0], [0.04, 0.3, 0.05], 1, true);
      for (const y of [0.9, 1.3, 1.7]) k.add(ring(0.12, 0.014, 4), RUST, [0, y, 0], [Math.PI / 2, 0, 0]);
    }), this.mat, this.root);
    this.halo.position.y = 1;
    this.root.visible = false;
  }

  get ready() { const { nail } = this.game; return Boolean(nail?.live && !nail.pulling); }
  get targets() { return this.ready ? [this.target] : []; }

  update(dt, near) {
    const { nail, boss } = this.game;
    this.shown = Boolean(nail?.on || this.shown); // rút xong thì viên đá còn lại tới khi rời hầm
    this.root.visible = this.shown;
    if (!this.shown) return;
    const open = Boolean(nail.live || boss.grip === 'done'), k = open ? nail.k : boss.alive ? 0 : 1, shake = nail.live && nail.pulling ? 0.05 : 0;
    this.glow(dt, nail.on, this.ready || near === this.target);
    this.aura.scale.setScalar(this.ready ? 2.2 : 1.5);
    this.halo.scale.setScalar(0.8);
    this.u.uGlow.value = k >= 1 ? 0.12 : 0.55 + 0.4 * Math.max(0, Math.sin(this.time * (open ? 6 : 2.6))) ** 3; // nhịp đập, dồn dập khi giằng
    this.spike.position.set(Math.sin(this.time * 41) * shake, DEEP + (OUT - DEEP) * k, 0);
    this.spike.rotation.set(0.12 + Math.sin(this.time * 33) * shake, 0, -0.16 - 0.5 * Math.max(0, k - 0.9) * 10);
  }
}
