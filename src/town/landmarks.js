import * as THREE from 'three';
import { ball, box, cyl, mat, ring, rock, tube } from '../entities/models/kit.js';
import { skull } from '../entities/models/parts.js';
import { spotsOf } from '../rpg/pages.js';
import { toCell } from '../world/dungeon.js';
import { markSite } from '../world/themes/halls.js';
import { heap } from './keepsakes.js';
import { build, solid } from './portal.js';
import { Relic } from './shrines.js';

const STONE = mat(0x6f7078, 0, 0.92), COPE = mat(0x8a8a90, 0, 0.88), OAK = mat(0x54391f, 0, 0.9), OAK2 = mat(0x664629, 0, 0.88), IRON = mat(0x50535c, 0.85, 0.45), RAW = mat(0xd8b484, 0, 0.95, 0.16), OLD = mat(0xa07c52, 0, 0.95, 0.06), BLOOD = mat(0x4c0f0b, 0, 0.45), KEY = mat(0xa58a4a, 0.9, 0.4), NAIL = mat(0xd2c4a2, 0, 0.7), LAMP = mat(0x4a2006, 0, 0.5, 0.8), WAX = mat(0xcfc09a), FLAME = mat(0x3a1c06, 0, 0.5, 1);
const rnd = (i) => { const v = Math.sin(i * 57.31 + 2.7) * 43758.5; return v - Math.floor(v); };

const LOAM = mat(0x7a5a3e, 0, 1), CLAY = mat(0x5e4530, 0, 1), WOOD = mat(0xa98458, 0, 0.9), RUST = mat(0x9c9690, 0.35, 0.5), DAIS = mat(0x2c2230, 0, 0.9), BONE = mat(0xd2c4a6, 0, 0.75), CHAIN = mat(0x3c3a46, 0.9, 0.4), SHEET = mat(0xb8a8c8, 0, 0.95), SOUL = mat(0x2a1244, 0, 0.5, 1), HIDE = mat(0x5a3626, 0, 0.8);

function gate(k) {
  // Vòm đá: trụ xây so le, khung vòm từng viên, gờ trên.
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) k.add(box(0.85 + (i % 2) * 0.16, 0.5, 0.75), i % 3 ? STONE : COPE, [s * 2.28, 0.25 + i * 0.5, 0.2], [0, (rnd(i + s) - 0.5) * 0.05, 0], 1, true);
  for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + ((i + 0.5) / 11) * Math.PI; k.add(box(0.62, 0.72, 0.8), i === 5 ? COPE : STONE, [Math.sin(a) * 2.2, 3.1 + Math.cos(a) * 1.35, 0.22], [0, 0, -a], 1, true); }
  k.add(box(5.7, 0.34, 0.95), COPE, [0, 4.95, 0.2], [0, 0, 0], 1, true);
  for (let i = 0; i < 5; i++) k.add(box(0.62, 0.55, 0.8), STONE, [-2.4 + i * 1.2, 5.38, 0.2], [0, 0, 0], 1, true);
  k.add(box(4.6, 0.14, 1), STONE, [0, 0.05, 0.35], [0, 0, 0], 1, true);
  k.add(box(3.7, 0.07, 0.06), LAMP, [0, 0.155, 0.3]); // ánh đèn trong thành hắt qua khe
  // Hai cánh gỗ: ván dọc, đai sắt đinh tán, vòng kéo.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const x = s * (0.21 + i * 0.4), top = 3.1 + 1.25 * Math.sqrt(Math.max(0, 1 - (x / 2.1) ** 2)); k.add(box(0.385, top - 0.2, 0.2), i % 2 ? OAK : OAK2, [x, 0.2 + (top - 0.2) / 2, 0.18 + rnd(i * 3 + s) * 0.03], [0, 0, 0], 1, true); }
    for (const y of [0.55, 1.75, 2.95]) { k.add(box(1.9, 0.17, 0.06), IRON, [s * 1.02, y, 0.31], [0, 0, 0], 1, true); for (let i = 0; i < 6; i++) k.add(ball(0.05, 7, 5), IRON, [s * (0.2 + i * 0.32), y, 0.35]); }
    k.add(ring(0.17, 0.03, 16), IRON, [s * 0.45, 1.42, 0.38], [0.12, 0, 0]);
  }
  k.add(box(0.1, 3.9, 0.08), IRON, [0, 2.2, 0.31], [0, 0, 0], 1, true);
  k.add(box(0.52, 0.72, 0.1), IRON, [0, 1.3, 0.36], [0, 0, 0], 1, true); // ổ khóa Gorrim rèn
  k.add(cyl(0.085, 0.085, 0.03, 12), mat(0x050404), [0, 1.38, 0.42], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) k.add(cyl(0.013, 0.013, 0.2, 5), KEY, [-0.04 + i * 0.027, 1.36 + (i % 2) * 0.035, 0.49], [Math.PI / 2 + (rnd(i) - 0.5) * 0.7, 0, (rnd(i + 5) - 0.5) * 0.7]);
  // Vết cào: từng bàn tay bốn móng kéo xuống, dày nhất quanh khe cửa; dưới thấp là tay trẻ con.
  for (let i = 0; i < 61; i++) {
    const kid = i % 4 === 0, x = (rnd(i) + rnd(i + 90) - 1) * 1.95, y = kid ? 0.42 + rnd(i + 7) * 0.45 : 0.95 + rnd(i + 7) * 1.45, l = (kid ? 0.2 : 0.38) + rnd(i + 13) * 0.3, w = kid ? 0.045 : 0.07, lean = (rnd(i + 31) - 0.5) * 0.5;
    for (let n = 0; n < 4; n++) k.add(box(kid ? 0.014 : 0.022, l * (1 - Math.abs(n - 1.6) * 0.14), 0.02), i % 3 ? RAW : OLD, [x + (n - 1.5) * w, y, 0.305 + rnd(i) * 0.012], [0, 0, lean], 1, true);
    if (i % 5 === 1) k.add(box(0.05, 0.26, 0.015), BLOOD, [x, y - l * 0.6, 0.318], [0, 0, lean]);
  }
  // Dưới ngưỡng: chìa gãy, móng tay, nến cụt.
  for (let i = 0; i < 26; i++) {
    const x = (rnd(i + 200) - 0.5) * 3.4, z = 0.95 + rnd(i + 300) * 1.1, a = rnd(i + 400) * 6.28;
    k.add(cyl(0.022, 0.022, 0.24 + rnd(i) * 0.14, 5), KEY, [x, 0.03, z], [Math.PI / 2, 0, a]);
    if (i % 2) k.add(ring(0.07, 0.02, 9), KEY, [x + Math.sin(a) * 0.2, 0.03, z - Math.cos(a) * 0.2], [Math.PI / 2, 0, 0]);
    if (i % 3 === 0) k.add(ball(0.035, 6, 4), NAIL, [x + 0.3, 0.02, z - 0.2], [0, a, 0], [0.8, 0.3, 1.3]);
  }
  for (const [x, z, h] of [[-1.9, 0.95, 0.26], [-1.7, 1.15, 0.14], [1.75, 1, 0.32], [1.95, 1.2, 0.18], [1.5, 1.3, 0.1]]) { k.add(cyl(0.06, 0.08, h, 8), WAX, [x, h / 2, z]); k.add(ball(0.04, 7, 6), FLAME, [x, h + 0.06, z], [0, 0, 0], [1, 2, 1]); }
  for (let i = 0; i < 6; i++) k.add(rock(0.2 + rnd(i) * 0.16), STONE, [(i < 3 ? -1 : 1) * (2.65 + rnd(i + 4) * 0.4), 0.08, 0.7 + rnd(i + 9) * 0.7], [i, i, 0], 1, true);
}

// Đồi xẻng: mỗi cán gãy là một đêm lão gác mộ đi đào.
function shovels(k) {
  k.add(heap(), LOAM, [0, -0.35, 0.35], [0, 0, 0], [2.5, 1.75, 1.35]);
  k.add(heap(), CLAY, [-1.7, -0.2, 0.9], [0, 0.6, 0], [1.2, 0.75, 0.9]);
  k.add(heap(), CLAY, [1.8, -0.2, 0.75], [0, 2, 0], [1.05, 0.65, 0.85]);
  for (let i = 0; i < 34; i++) {
    const u = (rnd(i) - 0.5) * 2, x = u * 2.25, z = 0.25 + rnd(i + 50) * 1.25, y = Math.max(0.05, 1.42 * Math.sqrt(Math.max(0, 1 - (x / 2.5) ** 2 - ((z - 0.35) / 1.4) ** 2)) - 0.3);
    const h = 0.55 + rnd(i + 20) * 1.25, lean = (rnd(i + 70) - 0.5) * 0.8, back = (rnd(i + 80) - 0.6) * 0.5, up = i % 3;
    const at = (d) => [x - Math.sin(lean) * d, y + Math.cos(lean) * d, z + Math.sin(back) * d];
    k.add(cyl(0.042, 0.048, h, 7), WOOD, at(h / 2), [back, 0, lean]);
    if (up === 0) k.add(box(0.36, 0.48, 0.045), RUST, at(h + 0.18), [back, rnd(i) * 0.8, lean], 1, true); // cắm ngược, lưỡi chĩa lên
    else if (up === 1) k.add(cyl(0.028, 0.028, 0.28, 6), WOOD, at(h), [back, 0, lean + Math.PI / 2]);
    else k.add(cyl(0, 0.036, 0.16, 5), WOOD, at(h + 0.07), [back, 0, lean]); // cán gãy ngang
  }
  // Dưới chân đồi: cái huyệt ngắn, hai cái bát, một ngọn nến.
  k.add(box(0.75, 0.05, 1.15), mat(0x050403), [0, 0.05, 2.25]);
  for (const [x, z, w, d] of [[-0.48, 2.25, 0.2, 1.4], [0.48, 2.25, 0.2, 1.4], [0, 1.6, 1.1, 0.2], [0, 2.9, 1.1, 0.2]]) k.add(heap(), LOAM, [x, 0, z], [0, x, 0], [w * 0.75, 0.16, d * 0.62]);
  k.add(box(0.5, 0.62, 0.12), STONE, [0, 0.3, 1.5], [-0.12, 0, 0.05], 1, true);
  for (const x of [0.95, 1.3]) k.add(cyl(0.15, 0.08, 0.1, 12), COPE, [x, 0.06, 2.35]);
  for (const [x, z, h] of [[-0.85, 1.75, 0.34], [-1, 2, 0.2], [0.8, 1.7, 0.26], [-0.8, 2.7, 0.16], [1.12, 2.65, 0.3]]) { k.add(cyl(0.055, 0.07, h, 8), WAX, [x, h / 2, z]); k.add(ball(0.045, 7, 6), FLAME, [x, h + 0.07, z], [0, 0, 0], [1, 2, 1]); }
}

// Nôi xương: giá sọ đỡ bốn sợi xích, dưới nền xếp hàng giày trẻ con.
function rack(k) {
  k.add(box(4.6, 0.22, 2.2), DAIS, [0, 0.08, 1], [0, 0, 0], 1, true);
  for (const s of [-1, 1]) {
    k.add(tube([[s * 2, 0, 0.5], [s * 2.35, 1.6, 0.35], [s * 1.9, 3.1, 0.6], [s * 0.7, 3.75, 0.95], [0, 3.8, 1]], [0.26, 0.21, 0.18, 0.13, 0.1], 8), BONE);
    k.add(tube([[s * 2.1, 0.1, 1.5], [s * 2.2, 1.1, 1.2], [s * 2.15, 1.9, 0.6]], [0.17, 0.13, 0.05], 7), BONE);
    skull(k, BONE, SOUL, [s * 2.02, 2.2, 0.72], 0.3, { horns: 1 });
    for (let i = 0; i < 4; i++) k.add(tube([[s * 2.05, 0.6 + i * 0.45, 0.45], [s * 1.55, 0.85 + i * 0.45, 0.15], [s * 0.95, 0.7 + i * 0.5, 0.05]], [0.075, 0.06, 0.02], 5), BONE);
  }
  skull(k, BONE, SOUL, [0, 3.8, 1.02], 0.42, { horns: 1 });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { // từng đôi giày, đôi cuối thiếu một chiếc
    if (i === 8 && s > 0) continue;
    const x = -1.75 + i * 0.44, z = 1.9 + (i % 2) * 0.06;
    k.add(ball(0.09, 9, 6), HIDE, [x + s * 0.09, 0.25, z + 0.08], [0, 0, 0], [0.8, 0.62, 1.35]);
    k.add(cyl(0.07, 0.08, 0.14, 8), HIDE, [x + s * 0.09, 0.3, z - 0.05]);
  }
  for (const x of [-2, -1.7, 1.75, 2.05]) { k.add(cyl(0.06, 0.08, 0.3, 8), WAX, [x, 0.33, 1.55]); k.add(ball(0.05, 7, 6), SOUL, [x, 0.55, 1.55], [0, 0, 0], [1, 2, 1]); }
}
function cradle(k) { // gốc ở điểm treo, nôi nằm dưới
  for (const [x, z] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) for (let i = 0; i < 12; i++) k.add(ring(0.055, 0.017, 8), CHAIN, [x * (i / 12), -0.35 - i * 0.12, z * (i / 12)], [0, (i % 2) * 1.57, x * 0.5]);
  for (let i = 0; i < 9; i++) { const x = -0.88 + i * 0.22, d = 0.62 - Math.abs(i - 4) * 0.035; for (const s of [-1, 1]) k.add(tube([[x, -2.42, 0], [x * 1.05, -2.32, s * d * 0.75], [x * 1.12, -1.95, s * d], [x * 1.08, -1.62, s * d * 0.86]], [0.055, 0.05, 0.045, 0.015], 6), BONE); }
  k.add(tube([[-1.1, -2.3, 0], [0, -2.48, 0], [1.1, -2.3, 0]], [0.06, 0.09, 0.06], 7), BONE);
  for (const s of [-1, 1]) k.add(tube([[-1.05, -1.78, s * 0.4], [0, -1.86, s * 0.6], [1.05, -1.78, s * 0.4]], [0.04, 0.05, 0.04], 6), BONE);
  k.add(heap(), SHEET, [0, -2.12, 0], [0, 0, 0], [0.92, 0.24, 0.42]);
  k.add(ball(0.2, 14, 10), SOUL, [-0.5, -1.88, 0], [0, 0, 0], [1.1, 0.8, 1]); // chỗ đầu nằm còn sáng, không có ai
  skull(k, BONE, SOUL, [-1.2, -1.72, 0], 0.2, {});
}

const LANDMARKS = {
  den: { name: 'Cổng thành, phía ngoài', color: 0xffb45a, scale: 0.86, out: 0.42, make: gate, spill: true, text: [
    'Cổng thành Valdrak, nhìn từ phía ngoài. Khe dưới ngưỡng còn hắt ánh đèn. Trong ấy có người đang ăn tối.',
    'Vết cào kín từ ngang đầu người xuống tới sát đất. Những vệt thấp nhất ngắn và nông. Ổ khóa nhét đầy răng chìa gãy.',
    'Có người đã thôi cào cửa. Mấy vệt móng rời ngưỡng cổng, lần theo nền hang, đi sang một căn phòng khác.',
  ] },
  crypt1: { name: 'Đồi xẻng', color: 0xffb45a, scale: 1, out: 0.1, make: shovels, near: true, text: [
    'Ba mươi tư cái xẻng, cái nào cũng gãy cán. Có người đào tới gãy, cắm nó xuống, rồi cầm cái khác đào tiếp.',
    'Dưới chân đồi là một cái huyệt ngắn, vừa một đứa trẻ. Huyệt trống. Đất đã lấp rồi lại bị moi lên.',
  ] },
  crypt3: { name: 'Nôi xương', color: 0xa050ff, scale: 0.95, out: 0.15, make: rack, near: true, swing: cradle, text: [
    'Chiếc nôi đan bằng xương sườn, treo giữa hai cánh tay của ai đó rất to. Chăn đã giũ phẳng. Nó còn đung đưa.',
    'Tám đôi giày xếp theo cỡ, từ lúc biết đi tới lúc biết chạy. Tới đôi thứ chín thì chỉ có một chiếc.',
  ] },
};
export const hasLandmark = (region) => Object.hasOwn(LANDMARKS, region);

/** Chỗ dựng vật mốc: `near` thì ở phòng gần lối vào nhất còn vách trống, không thì giữa vách phòng trong cùng. */
export function landmarkAt(map) {
  const { near } = LANDMARKS[map.region];
  if (!near) return markSite(map);
  const far = (r) => Math.hypot(r.cx - map.start.cx, r.cz - map.start.cz), last = map.exits.at(-1), used = [...(map.shrines ?? []), map.chest, map.waypoint, ...spotsOf(map).pages.map((p) => ({ x: toCell(p.x), z: toCell(p.z) }))].filter(Boolean);
  for (const r of map.rooms.filter((o) => o !== map.start && o !== map.boss && !(o.cx === last.x && o.cz === last.z)).sort((a, b) => far(a) - far(b))) {
    const site = markSite(map, r);
    if (site && used.every((k) => Math.hypot(k.x - site.cells[1].x, k.z - site.cells[1].z) > 3)) return site;
  }
  return null;
}

/** Một cảnh đáng nhớ dựng sát vách, bấm F để đọc. Chỉ là hình: không chắn đường, không ghi bản lưu. */
export class Landmark extends Relic {
  constructor(game, record, site = landmarkAt(record.map)) {
    const { name, color, scale, out, make, spill, swing, text } = LANDMARKS[record.map.region], reach = out + (spill ? 1.1 : 2);
    super(game, record.group, { x: 0, z: 0 }, color, { x: site.x + site.nx * reach, z: site.z + site.nz * reach, r: 1.6, kind: 'clue', name, use: () => game.ui.tale.play(text, () => {}) });
    this.root.position.set(site.x + site.nx * out, 0, site.z + site.nz * out);
    this.root.rotation.y = site.yaw;
    this.root.scale.setScalar(scale); // cả vật phải lọt khung hình khi đứng trước nó
    this.halo.visible = this.aura.visible = false;
    solid(build(make), this.mat, this.root);
    if (swing) {
      this.hung = solid(build(swing), this.mat, this.root);
      this.hung.position.set(0, 3.55, 1.02);
    }
    if (spill) this.root.add(glare());
    this.targets = [this.target];
  }

  update(dt) {
    this.u.uTime.value = this.time += dt;
    this.u.uGlow.value = 0.9 + Math.sin(this.time * 6) * 0.07;
    if (this.hung) this.hung.rotation.set(Math.sin(this.time * 1.15) * 0.13, 0, 0);
  }
}

// Ánh đèn trong thành đổ qua khe ngưỡng cổng ra nền hang.
function glare() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vP; void main(){ float x = abs(vP.x-.5)*2.; gl_FragColor = vec4(vec3(1.,.55,.2)*pow(vP.y,2.2)*smoothstep(1.,.55,x)*.3, 1.); }',
  }));
  m.position.set(0, 0.13, 1.6);
  return m;
}
