import * as THREE from 'three';
import { ball, box, cyl, mat, ring, rock } from '../entities/models/kit.js';
import { REGIONS } from '../world/regions.js';
import { doorOf, secretOf } from '../world/nooks.js';
import { heap } from './keepsakes.js';
import { build, solid } from './portal.js';
import { Relic } from './shrines.js';

const WOOD = mat(0x4a3322, 0, 0.92), PLANK = mat(0x6a4e34, 0, 0.9), IRON = mat(0x5a5e68, 0.9, 0.42), DIRT = mat(0x43331f, 0, 1), ROCK = mat(0x6a675f, 0, 0.95), FLOUR = mat(0xa39c8a, 0, 1), PAPER = mat(0xcdbb8c, 0, 0.95), NAIL = mat(0xb9ab8c, 0, 0.8), DRY = mat(0x4a1410, 0, 0.6), VOID = mat(0x020202, 0, 1), INK = mat(0x3a2a1c);
// Lúc còn đóng chỉ là một cái nắp nằm im: không sáng, không lên bản đồ. Manh mối là dấu rải từ đường tới nó.
const SAY = {
  den: ['Lối đào bằng tay', 'Đất nén chặt, in dấu ngón, không có vết móng. Ai đó đã đào một mình rất lâu.'],
  swamp: ['Lối đào bằng tay', 'Miệng hang chỉ vừa một người bò. Bên trong lấy được sáu mươi mốt mẩu bánh khô, xếp thành hàng.'],
  mill: ['Hầm chở bột', 'Bột trộn cám đi đường này sang nhà thờ. Người ta không muốn ai thấy nó đi.'],
  abbey: ['Hầm chở bột', 'Bao bột chất tới trần. Trên mỗi bao, dấu cối xay bị cạo đi một nửa.'],
  salt: ['Khoang tàu vùi muối', 'Thân tàu gãy làm đôi. Nửa kia nằm đâu thì cái khoang này còn nhớ.'],
  wreck: ['Khoang tàu vùi muối', 'Hành khách khoang bét đã đục vách, bỏ lại vé rồi đi. Muối ngoài kia còn in dấu chân.'],
};

const CLUES = {
  claw(k, o, i) { // vệt cào trên đất, móng gãy nằm lại
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw), side = i % 2 ? 0.35 : -0.35;
    for (let n = 0; n < 4; n++) k.add(box(0.035, 0.012, 0.75 - Math.abs(n - 1.5) * 0.12), DRY, [o.x + c * (side + n * 0.1), 0.02, o.z - s * (side + n * 0.1)], [0, o.yaw + (n - 1.5) * 0.05, 0]);
    k.add(ball(0.05, 7, 5), NAIL, [o.x + c * side + s * 0.45, 0.03, o.z - s * side + c * 0.45], [0, i, 0], [0.8, 0.3, 1.3]);
  },
  flour(k, o, i) { // bột rơi từ bao thủng
    for (let n = 0; n < 16; n++) { const r = 0.05 + ((i * 3 + n * 5) % 7) * 0.022, d = Math.sqrt(n / 16) * 0.62, a = n * 2.4 + i; k.add(rock(r, 1), FLOUR, [o.x + Math.sin(a) * d * 1.4, 0, o.z + Math.cos(a) * d * 0.8], [n, a, i], [1.5, 0.35, 1.2], true); }
  },
  ticket(k, o, i) { // cuống vé hạng bét
    for (let n = 0; n < 3; n++) { const x = o.x + Math.sin(n * 2.4 + i) * 0.4, z = o.z + Math.cos(n * 2.1 + i) * 0.4, y = 0.05 + n * 0.01; k.add(box(0.34, 0.015, 0.2), PAPER, [x, y, z], [0.06, n * 1.3 + i, 0.05]); k.add(box(0.2, 0.018, 0.025), INK, [x, y + 0.004, z], [0.06, n * 1.3 + i, 0.05]); }
  },
};

/** Cửa giấu và dấu dẫn tới nó. Nhấc nắp một lần thì hai đầu cùng mở, nhớ trong `memo.secret` của cả hai vùng. */
export class SecretDoor extends Relic {
  constructor(game, record, door) {
    const { region } = record.map, { to, clue } = secretOf(region), [name, text] = SAY[region];
    super(game, record.group, { x: 0, z: 0 }, 0xb8a8ff, { x: door.x, z: door.z, r: 1.4, kind: 'secret', name, verb: 'Nhấc nắp', use: () => this.open() });
    Object.assign(this, { record, to, text, swing: 0 });
    this.root.rotation.y = door.yaw;
    solid(build((k) => {
      k.add(heap(), DIRT, [0, -0.25, -0.85], [0, 0, 0], [1.75, 1.35, 0.95], true);
      for (let i = 0; i < 11; i++) { const a = -1.9 + i * 0.38, r = 1.25 + (i % 3) * 0.16; k.add(rock(0.22 + (i % 4) * 0.07), ROCK, [Math.sin(a) * r, 0.1 + (Math.cos(a) > 0 ? 0 : 0.35), 0.1 - Math.cos(a) * r * 0.85], [i, i * 2, 0], 1, true); }
      for (const s of [-1, 1]) k.add(box(0.2, 1.15, 0.24), WOOD, [s * 0.78, 0.5, -0.12], [-0.5, 0, 0], 1, true);
      k.add(box(1.8, 0.2, 0.26), WOOD, [0, 1, -0.45], [-0.5, 0, 0.02], 1, true);
      k.add(box(1.4, 0.02, 1.35), VOID, [0, 0.47, -0.06], [0.72, 0, 0]);
      for (let i = 0; i < 6; i++) CLUES[clue](k, { x: Math.sin(i * 1.3) * 0.9, z: 0.95 + (i % 3) * 0.3, yaw: 0.2 * i }, i);
    }), this.mat, this.root);
    this.lid = solid(build((k) => {
      for (let i = 0; i < 5; i++) k.add(box(0.29, 0.09, 1.5 - (i % 2) * 0.1), PLANK, [-0.6 + i * 0.3, 0, 0.72], [0, 0, (i % 3 - 1) * 0.03], 1, true);
      for (const z of [0.3, 1.1]) k.add(box(1.5, 0.05, 0.13), IRON, [0, 0.06, z]);
      k.add(ring(0.13, 0.03, 12), IRON, [0, 0.1, 1.25], [1.2, 0, 0]);
    }), this.mat, this.root);
    this.lid.position.set(0, 1.05, -0.5);
    this.halo.position.y = 0.8;
    solid(build((k) => door.trail.slice(0, -1).forEach((o, i) => CLUES[clue](k, o, i))), this.mat, record.group);
    if (this.found) this.reveal();
  }

  get found() { return Boolean(this.record.memo.secret); }

  open() {
    const { game: g, record, to } = this;
    record.memo.secret = true;
    g.zones.record(to).memo.secret = true;
    this.reveal();
    this.burst();
    g.audio.play('reveal', this.target);
    g.ui.banner('CỬA GIẤU', `Lối ngầm sang ${REGIONS[to].name}`);
    g.ui.chat?.system?.(this.text);
    g.ui.tale.play([this.text], () => {});
  }

  reveal() { Object.assign(this.target, { to: this.to, arrive: 'secret', name: REGIONS[this.to].name, verb: 'Chui xuống', kind: 'secret' }); }

  update(dt, near) {
    const { found } = this;
    if (found && !this.target.to) this.reveal();
    this.glow(dt, found, near === this.target);
    this.swing += ((found ? 1 : 0) - this.swing) * (1 - Math.exp(-dt * 5));
    this.lid.rotation.x = 0.72 - this.swing * 2.2;
  }
}

export class Secrets {
  constructor(game, record) { Object.assign(this, { game, record, door: null, done: false }); }
  get targets() { return this.door ? [this.door.target] : []; }
  update(dt, near) {
    const { game: g, record: { map } } = this;
    if (!this.done && g.deeds) { // khung đầu: lúc vùng lên cảnh lần đầu thì bộ máy việc chưa có
      this.done = true;
      const at = doorOf(map, map.region, g.deeds.plan);
      if (at) this.door = new SecretDoor(g, this.record, at);
    }
    this.door?.update(dt, near);
  }
}
