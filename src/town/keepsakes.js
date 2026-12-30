import * as THREE from 'three';
import { yawTo } from '../entities/actor.js';
import { ball, box, cyl, makeMaterial, mat, ring, robe, rock, surf, tube } from '../entities/models/kit.js';
import { PAGES, spotsOf } from '../rpg/pages.js';
import { roadOf } from '../rpg/wayside.js';
import { build, solid } from './portal.js';
import { Relic } from './shrines.js';

// Vật kể chuyện đặt trong cảnh: mảnh thư ghim trên cọc, cái huyệt nhỏ ngoài tường thành, dấu của lựa chọn trong thành.
const WOOD = mat(0x4a3420, 0, 0.95), DARK = mat(0x241910, 0, 0.95), IRON = mat(0x6d7078, 0.9, 0.45), WAX = mat(0xd8c89c), FLAME = mat(0x3a1c06, 0, 0.5, 1);
const EARTH = mat(0x2f2318, 0, 1), LOAM = mat(0x33261a, 0, 1), STONE = mat(0x7c7f88, 0, 0.9), BRONZE = mat(0xb07a34, 0.85, 0.35);
const CANDLE = 0xffb45a;

// Đất vừa xới: lồi lõm từng cục, không tròn như quả bóng.
function clods(geo, amount = 0.09) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + amount * (Math.sin(v.x * 9 + v.z * 5) * Math.sin(v.y * 8 + v.x * 4) + 0.6 * Math.sin(v.z * 17 + v.y * 13)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
export const heap = () => clods(ball(1, 30, 16));

function candle(k, x, z, h) {
  k.add(cyl(0.05, 0.06, h, 8), WAX, [x, h / 2, z]);
  k.add(ball(0.035, 7, 6), FLAME, [x, h + 0.06, z], [0, 0, 0], [1, 2.1, 1]);
}
function shovel(k, p, r) {
  const at = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(...p);
  const put = (geo, m, q, s = 1) => k.add(geo.applyMatrix4(new THREE.Matrix4().makeTranslation(...q)).applyMatrix4(at), m, [0, 0, 0], [0, 0, 0], s);
  put(cyl(0.03, 0.03, 1.25, 7), WOOD, [0, 0.72, 0]);
  put(cyl(0.028, 0.028, 0.3, 7).rotateZ(Math.PI / 2), WOOD, [0, 1.36, 0]);
  put(box(0.27, 0.34, 0.03), IRON, [0, 0.02, 0]);
}
function littleBell(k, y) {
  k.add(cyl(0.05, 0.13, 0.17, 12), BRONZE, [0, y, 0]);
  k.add(ring(0.13, 0.018, 16), BRONZE, [0, y - 0.085, 0], [Math.PI / 2, 0, 0]);
  k.add(ball(0.035, 8, 6), IRON, [0, y - 0.12, 0]);
  k.add(cyl(0.006, 0.006, 0.6, 4), WAX, [0, y - 0.4, 0]);
}

class Scrap extends Relic {
  constructor(game, record, { page, x, z }) {
    super(game, record.group, { x: 0, z: 0 }, CANDLE, { x, z, r: 1, kind: 'page', name: 'Mảnh thư', use: () => game.ui.tale.read(page.id) });
    this.id = page.id;
    solid(build((k) => {
      k.add(tube([[0, -0.1, 0], [0.03, 0.8, -0.03], [-0.02, 1.62, -0.06]], [0.085, 0.07, 0.06], 7), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(box(0.8, 0.12, 0.07), WOOD, [0, 1.42, -0.04], [0, 0, 0.08], 1, true);
      candle(k, 0.34, 0.2, 0.3); candle(k, 0.48, 0.02, 0.17); candle(k, -0.38, 0.22, 0.22);
      for (const [a, b] of [[-0.2, 0.1], [0.16, 0.22], [0.05, -0.2]]) k.add(rock(0.14), STONE, [a, 0.05, b], [a * 9, b * 7, 0], 1, true);
    }), this.mat, this.root);
    // Tờ giấy tự ngả về phía máy quay và lay trong gió, sáng hơn nền để nhìn thấy từ đầu bãi.
    this.sheet = solid(build((k) => {
      k.add(surf(6, 8, (u, v) => { const a = u * 2 - 1; return [a * 0.33, -v * 0.82, 0.05 * Math.sin(v * 4 + a) + 0.07 * v * v, 0.7 * v]; }, true), mat(0xe2d2a6, 0, 0.9, 0.12));
      for (let i = 0; i < 6; i++) k.add(box(i === 5 ? 0.24 : 0.46, 0.022, 0.012), DARK, [i === 5 ? -0.1 : 0, -0.14 - i * 0.1, 0.062 + 0.012 * i], [-0.12, 0, 0]);
      k.add(ball(0.035, 8, 6), IRON, [0, -0.02, 0.05]);
    }), this.mat, this.root);
    this.sheet.position.set(0, 1.5, 0.04);
    this.halo.position.y = 1.1;
  }

  get ready() { return !this.game.story?.pages.includes(this.id); }

  update(dt, near) {
    const { ready } = this;
    this.root.visible = ready;
    if (!ready) return;
    this.glow(dt, true, near === this.target);
    this.aura.scale.setScalar(1.25);
    this.halo.scale.setScalar(1);
    this.sheet.rotation.set(-0.42 + Math.sin(this.time * 1.6) * 0.05, 0, Math.sin(this.time * 1.1) * 0.05);
  }
}

const SHOVELS = 7, SWING = [0.5, 0.35]; // số xẻng đất; giây vung, giây thu
/** Cái huyệt nhỏ sát tường thành: mỗi lần bấm F là một xẻng, xẻng cuối thì ký ức mới diễn. shortcut: số xẻng không lưu, tải lại ván thì đổ lại từ đầu. */
class Grave extends Relic {
  constructor(game, record, { x, z }) {
    super(game, record.group, { x: 0, z: 0 }, CANDLE, { x, z, r: 1.2, kind: 'grave', name: 'Huyệt nhỏ', use: () => this.dig() });
    this.dug = 0;
    const part = (fn) => solid(build(fn), this.mat, this.root);
    part((k) => {
      k.add(cyl(0.36, 0.36, 0.16, 18), STONE, [0, 0.72, -1.12], [Math.PI / 2, 0, 0], 1, true);
      k.add(box(0.72, 0.8, 0.16), STONE, [0, 0.36, -1.12], [0.02, 0, 0.03], 1, true);
      k.add(tube([[-0.62, 0, -1.05], [-0.62, 0.95, -1.05], [-0.6, 1.02, -1.05], [-0.36, 1.02, -1.05]], [0.035, 0.03, 0.028, 0.025], 6), WOOD, [0, 0, 0], [0, 0, 0.04], 1, true);
      k.add(cyl(0.04, 0.1, 0.13, 10), BRONZE, [-0.4, 0.9, -1.05], [0, 0, 0.15]);
      for (let i = 0; i < 9; i++) k.add(rock(0.12 + (i % 3) * 0.05), EARTH, [Math.sin(i * 2.1) * 0.85, 0.03, Math.cos(i * 1.7) * 1.1], [i, i * 2, 0], 1, true);
    });
    this.pit = part((k) => {
      k.add(clods(new THREE.TorusGeometry(1, 0.17, 10, 48), 0.06), LOAM, [0, 0, 0.02], [Math.PI / 2, 0, 0], [0.56, 0.92, 0.9], true);
      k.add(heap(), LOAM, [1.12, -0.06, 0.1], [0, 0.2, 0], [0.5, 0.42, 0.85], true);
      shovel(k, [1.12, 0.42, 0.25], [0.18, 0.5, -0.16]);
    });
    // Đáy huyệt đen hẳn: vật liệu có bóng thì hắt trời, nhìn thành tấm lưới sắt.
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2).scale(0.53, 1, 0.88), new THREE.MeshBasicMaterial({ color: 0x020202 }));
    hole.position.set(0, 0.04, 0.02);
    this.pit.add(hole);
    this.earth = part((k) => k.add(heap(), LOAM, [0, -0.08, 0.05], [0, 0, 0], [0.62, 0.36, 1.02], true));
    this.mound = part((k) => {
      candle(k, 0, 0.3, 0.52); candle(k, 0.24, 0.62, 0.36);
      for (let i = 0; i < 7; i++) k.add(ball(0.05, 7, 5), mat(0xe8e2f2, 0, 0.6, 0.1), [Math.sin(i * 1.9) * 0.42, 0.2 + (i % 2) * 0.04, 0.05 + Math.cos(i * 2.3) * 0.6], [0, 0, 0], [1, 0.6, 1]);
    });
    this.halo.position.y = 0.5;
  }

  dig() {
    const { player: p, audio, ui, camera } = this.game;
    if (this.dug >= SHOVELS) return ui.tale.bury(); // đang đọc mà bị cắt ngang thì đất vẫn đầy, chỉ nghe lại
    if (p.act) return;
    p.yaw = yawTo(p, this.target);
    p.perform('attack', ...SWING, () => {
      if (!this.ready) return;
      audio.play('slam', this.target); // nghe như một tiếng gõ cửa
      camera.shake(0.12);
      if (++this.dug < SHOVELS) ui.toast(`Lấp huyệt: ${this.dug}/${SHOVELS} xẻng`, '#ffd9a0', 'grave');
      else ui.tale.bury();
    });
  }

  update(dt, near) {
    const { story } = this.game, filled = Boolean(story?.buried);
    this.ready = Boolean(story?.digging);
    this.pit.visible = !filled;
    this.mound.visible = filled;
    const k = filled ? 1 : this.dug / SHOVELS;
    this.fill = (this.fill ?? k) + (k - (this.fill ?? k)) * Math.min(1, dt * 7);
    this.earth.visible = this.fill > 0.03;
    this.earth.scale.set(0.6 + 0.4 * this.fill, Math.max(0.02, this.fill), 0.6 + 0.4 * this.fill);
    this.glow(dt, this.ready, near === this.target);
    this.aura.scale.setScalar(1.5);
    if (filled) this.u.uGlow.value = 1; // nến trên mộ cháy mãi
  }
}

/** Mảnh thư và cái huyệt của vùng đang dựng; nhặt hay chưa chỉ nằm trong `game.story`. */
export class Keepsakes {
  constructor(game, record) {
    Object.assign(this, { game, map: record.map, list: [], moved: record.map.region !== 'wild' });
    if (!PAGES.some((p) => p.region === record.map.region)) return;
    const { pages, grave } = spotsOf(record.map);
    this.list = pages.map((o) => new Scrap(game, record, o));
    if (grave) this.list.push(new Grave(game, record, grave));
  }

  get targets() { return this.list.filter((o) => o.ready).map((o) => o.target); }
  update(dt, near) {
    if (!this.moved && this.game.deeds) { // tờ giấy đầu tiên nằm ngay lề đường ra hang, không nằm giữa bãi xa
      this.moved = true;
      const at = roadOf(this.map, 'wild', this.game.deeds.plan).page, first = this.list.find((o) => o.id === 'diary1');
      if (at && first) { Object.assign(first.target, at); first.root.position.set(at.x, 0, at.z); }
    }
    for (const o of this.list) o.update(dt, near);
  }
}

/** Đổi thay trong thành sau khi chọn: cây xẻng dựng giữa mấy nấm mộ, hoặc cái chuông nhỏ treo cạnh giếng. Dựng sẵn cả hai lúc nạp, chỉ bật tắt. */
export class VerdictMark {
  constructor(game, group, { grave, well, stall, oar }) {
    this.game = game;
    this.time = 0;
    this.mat = makeMaterial(CANDLE);
    const root = (at) => { const o = new THREE.Group(); o.position.set(at.x, 0, at.z); o.rotation.y = Math.PI / 4; o.visible = false; group.add(o); return o; };
    this.marks = { keeper: root(grave), bell: root(well), father: root(stall), ferry: root(oar) };
    solid(build((k) => {
      k.add(heap(), LOAM, [0, -0.1, 0], [0, 0, 0], [0.6, 0.36, 1], true);
      shovel(k, [0, 0.42, -0.5], [-0.08, 0.2, 0.06]);
      for (const [x, z, h] of [[0.42, 0.5, 0.3], [0.26, 0.86, 0.2], [-0.4, 0.62, 0.24]]) candle(k, x, z, h);
      k.add(cyl(0.12, 0.09, 0.09, 12), WOOD, [0, 0.27, 0.42]); // một cái bát
    }), this.mat, this.marks.keeper);
    solid(build((k) => {
      k.add(cyl(0.42, 0.5, 0.18, 8), STONE, [0, 0.09, 0], [0, 0.4, 0], 1, true);
      k.add(cyl(0.07, 0.09, 2.5, 8), WOOD, [-0.02, 1.35, 0], [0, 0, 0], 1, true);
      k.add(box(0.95, 0.09, 0.09), WOOD, [0.34, 2.5, 0], [0, 0, 0.03], 1, true);
      k.add(tube([[0, 2.1, 0], [0.2, 2.32, 0], [0.42, 2.48, 0]], [0.035, 0.03, 0.03], 6), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
      for (let i = 0; i < 12; i++) { const a = i * 0.5236, d = 0.62 + (i % 3) * 0.13; candle(k, Math.sin(a) * d, Math.cos(a) * d, 0.12 + (i % 4) * 0.07); }
    }), this.mat, this.marks.bell);
    // Hồi Hai: hai cái bát úp trên bàn cạnh lò rèn, hoặc mái chèo ướt dựng ở giếng.
    solid(build((k) => {
      k.add(box(0.95, 0.08, 0.6), WOOD, [0, 0.72, 0], [0, 0, 0.01], 1, true);
      for (const [x, z] of [[-0.4, -0.22], [0.4, -0.22], [-0.4, 0.22], [0.4, 0.22]]) k.add(cyl(0.035, 0.045, 0.7, 6), DARK, [x, 0.35, z]);
      for (const x of [-0.2, 0.2]) { k.add(ball(0.15, 16, 9), WAX, [x, 0.76, 0.04], [0, 0, 0], [1, 0.72, 1]); k.add(ring(0.148, 0.014, 20), IRON, [x, 0.775, 0.04], [Math.PI / 2, 0, 0]); k.add(cyl(0.055, 0.06, 0.04, 12), WAX, [x, 0.875, 0.04]); }
      // Áo dài và cái xẻng của ông treo lại trên cọc, đèn của ông vẫn thắp: thấy từ giữa quảng trường.
      k.add(cyl(0.05, 0.07, 2.5, 7), WOOD, [-0.95, 1.25, -0.1], [0, 0, 0], 1, true); k.add(box(0.95, 0.07, 0.07), WOOD, [-0.95, 2.18, -0.1], [0, 0, 0.03], 1, true);
      k.add(robe([[2.2, 0.3, 0.08], [2.02, 0.36, 0.15], [1.4, 0.33, 0.17], [0.55, 0.44, 0.22]], { depth: 0.12, tatter: 0.1, folds: 8, sway: 0.5, gap: 0.5 }), mat(0x3a3630, 0, 0.95), [-0.95, 0, -0.06]);
      for (const s of [-1, 1]) k.add(tube([[-0.95 + s * 0.34, 2.14, -0.04], [-0.95 + s * 0.46, 1.75, 0], [-0.95 + s * 0.47, 1.35, 0.03]], [0.09, 0.085, 0.09], 7), mat(0x3a3630, 0, 0.95));
      shovel(k, [-1.5, 0.75, -0.02], [-0.06, 0.4, 0.1]);
      k.add(cyl(0.13, 0.15, 0.05, 6), IRON, [-0.44, 1.72, -0.1]); k.add(cyl(0.03, 0.13, 0.09, 6), IRON, [-0.44, 2.04, -0.1]); k.add(ball(0.1, 9, 7), FLAME, [-0.44, 1.87, -0.1], [0, 0, 0], [1, 1.4, 1]);
      for (let i = 0; i < 6; i++) k.add(cyl(0.01, 0.01, 0.28, 4), IRON, [-0.44 + Math.sin(i * 1.047) * 0.12, 1.88, -0.1 + Math.cos(i * 1.047) * 0.12]);
      k.add(cyl(0.05, 0.06, 0.16, 8), WAX, [0.4, 0.84, -0.18]); k.add(ball(0.035, 7, 6), FLAME, [0.4, 0.98, -0.18], [0, 0, 0], [1, 2.1, 1]);
    }), this.mat, this.marks.father);
    solid(build((k) => {
      k.add(tube([[0.32, 0, 0.3], [0.1, 1.2, 0.02], [-0.06, 2.05, -0.16]], [0.045, 0.042, 0.04], 8), WOOD);
      k.add(box(0.27, 0.85, 0.05), WOOD, [-0.13, 2.42, -0.25], [-0.2, 0, 0.18], 1, true);
      k.add(ball(1, 18, 6), mat(0x101c22, 0.4, 0.08), [0.34, 0.01, 0.34], [0, 0, 0], [0.5, 0.015, 0.38]); // vũng nước dưới chân
      for (const [x, z, h] of [[0.72, 0.1, 0.2], [0.6, -0.16, 0.13]]) candle(k, x, z, h);
    }), this.mat, this.marks.ferry);
    this.bell = solid(build((k) => littleBell(k, -0.2)), this.mat, this.marks.bell);
    this.bell.position.set(0.7, 2.47, 0);
    this.bell.scale.setScalar(1.5);
  }

  update(dt, toll = 0) {
    const { choice, fate } = this.game.story ?? {}, { uTime, uGlow } = this.mat.userData.u;
    for (const id in this.marks) this.marks[id].visible = id === choice || id === fate;
    if (!choice && !fate) return;
    uTime.value = this.time += dt;
    uGlow.value = 0.9 + Math.sin(this.time * 7) * 0.08;
    this.bell.rotation.z = toll > 0 ? Math.sin(toll * 3.7) * 0.62 : Math.sin(this.time * 1.9) * 0.08;
  }
}
