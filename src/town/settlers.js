import * as THREE from 'three';
import { ball, box, cyl, makeMaterial, mat, ring, robe, rock, tube } from '../entities/models/kit.js';
import { boot } from '../entities/models/parts.js';
import { Person } from './folk.js';
import { build, solid } from './portal.js';
import * as data from '../rpg/deedsData.js';

/**
 * Người đứng ngoài bãi. `region`: vùng họ đứng, thiếu là khách chỉ tới khi một bước mời. `at(game)`: 'start' gần lối vào, 'end' cuối vùng.
 * `when(game)`: lúc nào mới có mặt. `hush`: câu nói khi không còn việc gì, chuỗi hoặc mảng lần lượt.
 * `look`: trang phục khai bằng số, không cần viết hình:
 *   type (dáng rig: cultist, sorceress, paladin, barbarian), cloth, trim, hair, apron (màu), head ('hat' 'cap' 'bun'), hood, masked, old, pack, beads (bật tắt),
 *   beard (độ dài), girth (bề ngang), sleeve, held ('hammer' 'pole' 'lantern' 'basket' 'cane' 'halberd'), glow, scale, ghost (độ mờ), gear (tên trong GEAR).
 * Khai thêm người ở `SETTLERS` của rpg/deedsData.js.
 */
export const SETTLERS = {
  orsel: {
    name: 'Orsel', title: 'Người Giữ Đèn', region: 'salt',
    look: { type: 'cultist', cloth: 0xa8752a, trim: 0xc99a3c, hair: 0xd8d4c8, beard: 0.22, old: true, hood: true, peak: 0.02, held: 'pole', girth: 1.18, sleeve: 1.5, glow: 0xffc061, gear: 'oilcoat' },
    hush: ['Mắt ta đục rồi. Đèn thì vẫn đếm được.', 'Gió đổi. Muối kêu.'],
  },
  brannoc: {
    name: 'Brannoc', title: 'Người Mót Đồ Trôi', region: 'harbor',
    look: { type: 'sorceress', cloth: 0x2e4a5c, trim: 0x6b4a34, hair: 0x5a2f1c, beard: 0.1, head: 'hat', girth: 1.28, apron: 0x3a3128, held: 'cane', glow: 0x7fe0ff, gear: 'driftpack' },
    hush: ['Sóng trả lại gì thì tôi nhặt nấy.', 'Bạn đừng hỏi tôi đi tàu nào tới đây.'],
  },
  man: {
    name: 'Bé Mận', title: 'Đứa Bé Đợi Đò', region: 'coral', at: (g) => (g.story.at > 13 || g.deeds.passed('shoe', 'escort') ? 'end' : 'start'), // được dắt đi rồi thì ở luôn ngoài bến
    look: { type: 'cultist', cloth: 0x9c5a78, trim: 0xd9a9bd, hair: 0x2a1a14, glow: 0x9ff0ff, scale: 0.56, ghost: 0.62, gear: 'child' },
    hush: ['Tớ đếm được tới hai mươi. Sau hai mươi là nhiều.'],
  },
  malgrath: { name: 'Malgrath', title: 'Người Gác Mộ', region: 'coral', at: (g) => (g.story.fate ? 'end' : 'start'), when: (g) => g.story.fate === 'ferry', look: { type: 'cultist', cloth: 0x3a3630, trim: 0x59503f, hair: 0xb9b4a8, beard: 0.18, old: true, girth: 1.3, sleeve: 1.3, scale: 1.16, glow: 0xffc890, gear: 'shovel' }, hush: ['Con chèo về rồi đấy à. Ngồi xuống, bánh còn ấm.', 'Áo này ta giữ hộ. Lạnh thì mặc vào.'] }, // ngả cầm lái: ông cụ ra bến đợi đò về; trước đó ông đứng đầu rừng đợi được đưa đi
  ferryman: { name: 'Người Lái Đò', title: 'Chèo từ trước khi có bến', look: { type: 'cultist', cloth: 0x2c3a40, trim: 0x5a6a68, hair: 0x8a9490, hood: true, peak: 0.07, girth: 1.15, sleeve: 1.4, scale: 1.2, glow: 0x9fe8d8, gear: 'oar' }, hush: ['Ta đợi giỏi lắm.'] },
  captain: { name: 'Ysmay Vorr', title: 'Thuyền Trưởng' }, // chỉ có tiếng: hình là boss ở cảng
  // Ba người mở lồng sắt trên Cao Nguyên Tro Tàn, về ở trong thành từ đó.
  tibor: { name: 'Tibor', title: 'Thợ Lò Cũ', region: 'town', when: (g) => g.story.saved, look: { type: 'sorceress', cloth: 0x6a4a36, trim: 0x8a7a62, hair: 0x4a3a30, head: 'cap', beard: 0.05, girth: 1.12, apron: 0x3a2a20 }, hush: ['Ta ngủ dưới sàn. Giường êm quá, không quen.', 'Lồng ấy vừa một người ngồi. Đứng thì không.'] },
  tilda: { name: 'Tilda', title: 'Người Sống Sót', region: 'town', when: (g) => g.story.saved, look: { type: 'cultist', cloth: 0x7a8288, trim: 0xb8b2a2, hair: 0x9a948a, head: 'bun', old: true, held: 'basket' }, hush: ['Tôi giặt áo ba lần rồi. Vẫn còn tro.', 'Cảm ơn thì nói rồi. Giờ ăn đi.'] },
  petru: { name: 'Petru', title: 'Cậu Bé Tro', region: 'town', when: (g) => g.story.saved, look: { type: 'cultist', cloth: 0x5c6a48, trim: 0x9a7a4a, hair: 0x7a4a24, head: 'cap', scale: 0.72 }, hush: ['Ông thợ rèn cho tôi kéo bễ rồi!', 'Lửa ở đây nhỏ hơn. Tôi thích lửa nhỏ.'] },
  // Ngả cầm lái: khách đợi chuyến tối, đứng ngay trong thành.
  granny: { name: 'Bà Lò Gạch', title: 'Đợi Chuyến Tối', region: 'town', when: (g) => g.story.fate === 'ferry', look: { type: 'cultist', cloth: 0x7a5a4a, trim: 0xb8a890, hair: 0xd0ccc0, head: 'bun', old: true, held: 'cane', ghost: 0.55 }, hush: ['Cứ chèo từ từ. Bà không vội.', 'Nó hỏi bên kia có lò gạch không. Bà bảo có.'] },
  brickboy: { name: 'Cháu Bà Lò Gạch', title: 'Đợi Chuyến Tối', region: 'town', when: (g) => g.story.fate === 'ferry', look: { type: 'cultist', cloth: 0x6a6a8a, trim: 0xa8a8b8, hair: 0x3a2a20, scale: 0.58, ghost: 0.55, gear: 'child' }, hush: ['Tối nay cháu được ngồi mũi đò!', 'Bà bảo ai chèo cũng phải đếm. Cháu đếm giúp được.'] },
  // Hai người chỉ có mặt trong cảnh vật (town/aftermath.js), không thuộc vùng nào.
  warden: { name: 'Người Gác Đêm', title: 'Đi tuần hàng mộ mới', look: { type: 'cultist', cloth: 0x4a4438, trim: 0x6a5c44, hair: 0x6a6258, beard: 0.1, old: true, hood: true, held: 'lantern', glow: 0xffb45a, gear: 'shovel' }, hush: ['Hai mươi bốn. Tối nào ta cũng đếm lại.', 'Ai hỏi thì ta bảo đất mới lật để trồng củ cải.', 'Xẻng ngươi để đó, ta lau rồi.'] },
  lampwoman: { name: 'Selvane', title: 'Trên Tường', look: { type: 'sorceress', cloth: 0x2f5f5a, trim: 0xa8772e, hair: 0x2a1a12, head: 'hat', girth: 1.22, pack: true, held: 'lantern', glow: 0xffc061 } },
  ...data.SETTLERS,
};

const DRIFT = mat(0x8a7a66, 0, 0.95), ROPE = mat(0xb39a6a, 0, 0.95), CORK = mat(0xa5542a, 0, 0.8), GLASS = mat(0x1c5a4a, 0.1, 0.2, 0.75), TIN = mat(0x8a929c, 0.85, 0.4), DARK = mat(0x2b2118, 0, 0.9);
const FLAME = mat(0x3a1c06, 0, 0.5, 1), EMBER = mat(0x2a0f04, 0, 0.7, 0.9), STONE = mat(0x5c5a58, 0, 0.95), SKIN = mat(0xc9966f, 0, 0.6);
const OIL = mat(0xc08a34, 0.25, 0.32);

// Đồ riêng làm nên bóng dáng, gắn vào khớp thân. Gốc ở thắt lưng, mặt quay về +Z.
const GEAR = {
  // Áo choàng dầu cứng, xòe như chuông, cổ dựng.
  oilcoat(k) {
    k.add(robe([[0.6, 0.15, 0.13], [0.42, 0.33, 0.25], [0.1, 0.38, 0.32], [-0.35, 0.46, 0.42]], { gap: 0.9, tatter: 0.03, depth: 0.05, folds: 6, sway: 0.25, rows: 8 }), OIL);
    for (let i = 0; i < 3; i++) k.add(cyl(0.022, 0.022, 0.02, 8), TIN, [0.13, 0.34 - i * 0.16, 0.24 + i * 0.03], [Math.PI / 2, 0, 0]);
    k.add(ring(0.13, 0.02, 14), ROPE, [-0.27, -0.02, 0.2], [0, 0.6, 0]); // cuộn dây bấc
  },
  // Gùi đồ trôi: ván tàu, phao lưới, chai, mái chèo gãy. Cao và lởm chởm hơn gùi của lái buôn.
  driftpack(k) {
    k.add(box(0.5, 0.6, 0.26), DRIFT, [0, 0.28, -0.34], [0.05, 0, 0], 1, true);
    for (const [x, h, r] of [[-0.2, 0.95, 0.16], [-0.05, 1.15, -0.06], [0.12, 0.85, 0.1]]) k.add(box(0.12, h, 0.05), DRIFT, [x, 0.55, -0.42], [0.04, 0, r], 1, true);
    k.add(tube([[0.3, -0.1, -0.36], [0.27, 0.7, -0.4], [0.3, 1.18, -0.42]], [0.025, 0.028, 0.025], 6), DARK);
    k.add(box(0.17, 0.34, 0.03), DARK, [0.3, 1.3, -0.42], [0, 0, 0.06], 1, true);
    for (const [x, y, z, s] of [[-0.31, 0.1, -0.3, 0.11], [-0.34, 0.34, -0.36, 0.09], [0.31, 0.36, -0.26, 0.1]]) k.add(ball(s, 10, 8), CORK, [x, y, z]);
    k.add(ball(0.12, 12, 9), GLASS, [0.02, 0.66, -0.24]);
    for (const s of [-1, 1]) k.add(tube([[s * 0.15, 0.56, -0.2], [s * 0.2, 0.5, 0.12], [s * 0.18, 0.18, 0.2], [s * 0.2, 0.02, -0.16]], [0.02, 0.026, 0.024, 0.02]), ROPE);
    for (const y of [0.12, 0.42]) k.add(ring(0.31, 0.014, 16), ROPE, [0, y, -0.34], [Math.PI / 2, 0, 0], [1, 0.6, 1]);
  },
  oar(k) {
    k.add(tube([[0.3, -0.95, -0.2], [0.1, 0.4, -0.27], [-0.1, 1.5, -0.24]], [0.03, 0.03, 0.03], 7), DRIFT);
    k.add(box(0.24, 0.7, 0.035), DRIFT, [-0.16, 1.78, -0.23], [0, 0, 0.14], 1, true);
    for (const y of [1.44, 1.52]) k.add(ring(0.04, 0.012, 10), ROPE, [-0.1 + (1.5 - y) * 0.1, y, -0.24], [Math.PI / 2, 0, 0]);
  },
  shovel(k) {
    k.add(tube([[0.24, -0.55, -0.24], [0, 0.3, -0.27], [-0.22, 0.95, -0.24]], [0.024, 0.024, 0.024], 6), DRIFT);
    k.add(box(0.26, 0.36, 0.03), TIN, [-0.27, 1.12, -0.24], [0, 0, 0.26], 1, true);
    k.add(box(0.2, 0.04, 0.04), DRIFT, [0.25, -0.57, -0.24], [0, 0, 0.26], 1, true);
  },
  child(k) {
    k.add(robe([[0.6, 0.12, 0.11], [0.52, 0.21, 0.17], [0.38, 0.25, 0.2]], { gap: 0.3, tatter: 0.04, folds: 5, rows: 4 }), mat(0xd9a9bd, 0, 0.9)); // khăn quàng
    k.add(tube([[0.05, 0.5, 0.19], [0.1, 0.32, 0.24], [0.07, 0.14, 0.24]], [0.05, 0.05, 0.03], 6), mat(0xd9a9bd, 0, 0.9));
  },
};
// Váy cụt để lộ hai chân: một chân có giày, một chân trần.
function childLegs(k, cloth) {
  k.add(robe([[0.99, 0.19, 0.17], [0.72, 0.27, 0.25], [0.46, 0.33, 0.31]], { tatter: 0.05, depth: 0.12, folds: 8 }), cloth);
  for (const s of [-1, 1]) k.add(tube([[s * 0.1, 0.55, 0], [s * 0.1, 0.3, 0.01], [s * 0.1, 0.08, 0]], [0.055, 0.045, 0.038], 7), SKIN);
  boot(k, mat(0xa3402e, 0, 0.6), 1, 0.1);
  k.add(ball(1, 9, 7), SKIN, [-0.1, 0.045, 0.05], [0, 0, 0], [0.045, 0.04, 0.1]);
}
// Tóc bím hai bên, to hơn đầu một chút để nhận ra là trẻ con từ trên cao.
function childHair(k, hair) {
  k.add(ball(1, 14, 10), hair, [0, 0.15, -0.015], [0, 0, 0], [0.118, 0.12, 0.118]);
  for (const s of [-1, 1]) k.add(tube([[s * 0.1, 0.17, -0.02], [s * 0.2, 0.17, -0.03], [s * 0.21, 0.03, 0]], [0.035, 0.045, 0.012], 7), hair);
}

const PLAIN = { type: 'cultist', cloth: 0x5a5248, trim: 0x7a6a52, hair: 0x4a3a30, hood: true };
const defOf = (id) => {
  const { name = id, title = '', look = PLAIN } = SETTLERS[id] ?? {}, { type, cloth, trim, hair, apron, held, glow, ...wear } = { ...PLAIN, ...look, hood: look.hood ?? false };
  const dye = (hex) => mat(hex, 0, 0.93);
  return { id, kind: 'npc', type, name, title, held, glow: glow ?? 0xffc061, upright: held === 'pole' ? 0.2 : 0, wear: { ...wear, cloth: dye(cloth), trim: dye(trim), hair: mat(hair, 0, 0.9), ...(apron && { apron: dye(apron) }) } };
};

export class Settler extends Person {
  constructor(game, group, id, { x, z }) {
    super(game, group, defOf(id), x, z, Math.PI / 4);
    const { look = {} } = SETTLERS[id] ?? {}, j = this.rig.animator?.j, { group: body, material } = this.rig;
    this.use = () => game.ui.tale.talk(id);
    if (look.scale) body.scale.setScalar(look.scale);
    if (look.ghost && material) Object.assign(material, { transparent: true, opacity: look.ghost, depthWrite: true });
    if (!j || !GEAR[look.gear]) return;
    solid(build(GEAR[look.gear]), material, j.torso);
    if (look.gear !== 'child') return;
    const { wear } = defOf(id);
    j.root.children.find((m) => m !== j.torso).geometry = build((k) => childLegs(k, wear.cloth));
    solid(build((k) => childHair(k, wear.hair)), material, j.head);
  }

  /** Đang đi cùng người chơi: vị trí và động tác lấy từ người đi thật ở rpg/deeds.js. */
  shadow(ward, dt, time) {
    const { x, z, yaw, anim } = ward;
    Object.assign(this, { x, z, yaw });
    this.syncRig();
    this.rig.group.visible = true;
    if (!this.halo) { this.rig.group.add(this.halo = this.game.effects.createAura(0xffc06a, 1.3)); this.halo.position.y = 0.05; } // vòng ấm dưới chân: lẫn giữa bầy vẫn thấy ngay ai là người phải giữ
    this.halo.visible = true;
    this.rig.update(dt, anim);
    this.pose(dt, time, this.game.player, 1);
  }
}

// Đống lửa nhỏ: chỉ có than và lưỡi lửa tự sáng, không thêm đèn vì số đèn của cảnh là cố định.
class Campfire {
  constructor(game, group, { x, z }) {
    this.game = game;
    this.mat = makeMaterial(0xff9a3c);
    this.root = new THREE.Group();
    this.root.position.set(x, 0, z);
    solid(build((k) => {
      for (let i = 0; i < 8; i++) { const a = i * 0.785; k.add(rock(0.15 + (i % 3) * 0.03), STONE, [Math.sin(a) * 0.48, 0.07, Math.cos(a) * 0.48], [i, i * 2, 0], 1, true); }
      for (let i = 0; i < 4; i++) k.add(cyl(0.05, 0.06, 0.72, 6), DARK, [0, 0.14 + (i % 2) * 0.06, 0], [Math.PI / 2 - 0.2, i * 0.785, 0], 1, true);
      k.add(ball(0.24, 10, 6), EMBER, [0, 0.08, 0], [0, 0, 0], [1, 0.4, 1]);
    }), this.mat, this.root);
    this.flame = solid(build((k) => {
      for (const [a, h, r] of [[0, 0.62, 0.13], [2.1, 0.44, 0.1], [4.2, 0.4, 0.1]]) k.add(cyl(0, r, h, 6), FLAME, [Math.sin(a) * 0.1, 0.16 + h / 2, Math.cos(a) * 0.1], [Math.cos(a) * 0.14, 0, -Math.sin(a) * 0.14]);
    }), this.mat, this.root);
    this.flame.castShadow = false;
    this.aura = game.effects.createAura(0x7a3a14, 1.35); // vòng nhỏ và trầm: đây là bếp lửa, không phải bẫy
    this.root.add(this.aura);
    group.add(this.root);
    this.time = x;
    this.spark = 0;
  }

  update(dt) {
    const { game: g, flame, root: { position: p } } = this, t = (this.time += dt), { uTime, uGlow } = this.mat.userData.u;
    uTime.value = t;
    uGlow.value = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 17.3) * 0.06;
    flame.scale.set(1 + Math.sin(t * 9) * 0.12, 1 + Math.sin(t * 13) * 0.16, 1 + Math.cos(t * 8) * 0.12);
    flame.rotation.y = t * 1.3;
    if (!g.running || Math.hypot(p.x - g.player.x, p.z - g.player.z) > 24 || (this.spark += dt) < 0.16) return;
    this.spark = 0;
    g.particles.emit({ x: p.x, y: 0.5, z: p.z, color: 0xffa040, color2: 0x802000, radius: 0.15, spread: 0.25, dir: [0, 1, 0], speed: 1.6, drag: 0.4, size: 0.1, life: 1.2 });
  }
}

/** Phần "người" của một vùng, trong thành hay ngoài bãi. Ai có mặt do `game.deeds.folk()` quyết, dựng lại khi `deeds.rev` đổi. */
export class Settlers {
  constructor(game, group) {
    Object.assign(this, { game, group, people: new Map(), fire: null, rev: -1, targets: [], extra: [] }); // `extra`: người đứng trong một cảnh, cảnh tự dựng tự gỡ
  }

  #sync() {
    const { deeds, zones } = this.game, here = deeds.folk(), ward = deeds.held?.npc;
    this.rev = deeds.rev;
    this.story = this.game.story.at;
    for (const [id, p] of this.people) if (!here.includes(id) && id !== ward) { p.rig.group.removeFromParent(); this.people.delete(id); }
    for (const id of here) {
      const at = deeds.stand(id);
      if (!at) continue;
      const p = this.people.get(id);
      if (!p) this.people.set(id, new Settler(this.game, this.group, id, at));
      else if (p.x !== at.x || p.z !== at.z) p.place(at.x, at.z);
    }
    const own = here.map((id) => this.people.get(id)).filter(Boolean);
    this.targets = [...own, ...this.extra];
    const host = !zones.inTown && own.find((p) => SETTLERS[p.id]?.region);
    if (host && !this.fire) this.fire = new Campfire(this.game, this.group, { x: host.x + 0.2, z: host.z + 1.7 });
  }

  update(dt) {
    const { game: g } = this, { deeds } = g;
    if (!deeds) return;
    if (this.rev !== deeds.rev || this.story !== g.story.at) this.#sync();
    const ward = deeds.held?.ward;
    for (const [id, p] of this.people) if (ward && id === deeds.held.npc) p.shadow(ward, dt, g.time);
    else { if (p.halo) p.halo.visible = false; p.update(dt, g.time, g.zones.inTown ? g.town : null); }
    this.fire?.update(dt);
  }
}
