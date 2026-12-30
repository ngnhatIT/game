import * as THREE from 'three';
import { ball, box, cyl, makeMaterial, mat, ring, rock } from '../entities/models/kit.js';
import { ferryBoat } from '../fx/bossFx.js';
import { MOODS } from '../world/lighting.js';
import { toCell } from '../world/dungeon.js';
import { bearer, hash, place, pools } from './aftermath.js';
import { build, solid } from './portal.js';

const WOOD = mat(0x5a4028, 0, 0.92), DARK = mat(0x2a1c10, 0, 0.9), CLAY = mat(0xb8a68a, 0, 0.8), SOUP = mat(0x7a4a20, 0, 0.3, 0.12), WAX = mat(0xe0d2aa, 0, 0.8), FLAME = mat(0x3a1c06, 0, 0.5, 1), PAPER = mat(0xf0dcae, 0, 0.8, 0.8), STONE = mat(0x7c7f88, 0, 0.9), CLOTH = mat(0xffffff, 0, 0.95), ROPE = mat(0x8a7450, 0, 0.95);
const TAU = Math.PI * 2, FULL = 3; // dân dúi cho tới chừng này bình
const SPREAD = { x: -2.2, z: -8.6 }; // chỗ của bàn ăn hay con đò: nửa trái trục chính phía bắc, chừa lối bên phải

/** Sắc trời của thành theo lựa chọn cuối hồi một: giấu thì cả phố tắt đèn sớm, treo chuông thì sáng như ngày hội. */
export const SKY = {
  keeper: { ...MOODS.town, fog: 0x0a1024, density: 0.015, sky: 0x6c86c4, ground: 0x2a3044, ambient: 0.72, moon: 0x9db8ff, moonPower: 1.7, lamp: 250 },
  bell: { ...MOODS.town, fog: 0x2a190e, density: 0.008, sky: 0xe0bd8c, ground: 0x80583a, ambient: 1.15, moon: 0xffd694, moonPower: 2.7, lamp: 200 },
};

/** Khoảnh khắc lần đầu thấy thành sau khi chọn: ai rao, rao gì, và điều nhỏ đã đổi trong cách chơi. */
export const CRIES = {
  keeper: { name: 'Bern, lính gác tường', text: 'Đêm nay nhà nào cũng tắt đèn sớm. Không ai bảo ai, mà trước cửa nào cũng có một bát nến.', perk: 'Selvane biết ngươi giữ kín chuyện gì: đồ trên quầy bớt một phần mười' },
  bell: { name: 'Mira, hàng bánh', text: 'Bảy mươi tư tiếng! Ai đếm sót thì ra giếng đếm lại với tôi! Đêm nay không ai phải thức một mình!', perk: 'Cả phố nhớ mặt ngươi: mỗi lần về thành có người dúi cho bình máu, tới đủ ba' },
  father: { name: 'Gorrim', text: 'Ta dọn cái bàn ra giữa phố. Hai cái bát của ông ta để đầu bàn. Ai đi ngang thì ngồi xuống ăn.', perk: 'Ghé bàn ăn giữa thành để hồi đầy máu và bình năng lượng' },
  ferry: { name: 'Bà Lò Gạch', text: 'Chuyến tối! Ai đi chuyến tối thì đứng sang bên này! Cứ từ từ, người lái mới còn đang ăn cơm!', perk: 'Con đò đậu ngay trong thành: bước lên là tới Bến Đò Vong' },
};

const bowl = (k) => { // bát đất có nến
  k.add(cyl(0.2, 0.12, 0.15, 14), CLAY, [0, 0.08, 0]);
  k.add(ring(0.2, 0.018, 18), DARK, [0, 0.155, 0], [Math.PI / 2, 0, 0]);
  k.add(cyl(0.05, 0.055, 0.2, 8), WAX, [0, 0.22, 0]);
  k.add(ball(0.045, 7, 5), FLAME, [0, 0.38, 0], [0, 0, 0], [1, 2.1, 1]);
};
const drape = (k) => { // dải vải đen buộc trên cột đèn
  k.add(box(0.62, 1.7, 0.03), CLOTH, [0, -0.85, 0]);
  for (const s of [-1, 1]) k.add(box(0.26, 0.34, 0.03), CLOTH, [s * 0.18, -1.82, 0], [0, 0, s * 0.35]);
};
const pennant = (k) => k.add(new THREE.ConeGeometry(0.2, 0.46, 3).rotateX(Math.PI), CLOTH, [0, -0.23, 0], [0, 0, 0], [1, 1, 0.12], true);
const skyLamp = (k) => { k.add(cyl(0.2, 0.15, 0.42, 10), PAPER, [0, 0, 0]); k.add(cyl(0.12, 0.2, 0.08, 10), PAPER, [0, 0.25, 0]); };
const table = (k) => {
  k.add(box(1.35, 0.1, 5.4), WOOD, [0, 0.78, 0], [0, 0, 0.01], 1, true);
  for (const z of [-2.3, 0, 2.3]) for (const s of [-1, 1]) k.add(cyl(0.06, 0.07, 0.76, 6), DARK, [s * 0.5, 0.38, z], [0, 0, s * 0.08]);
  for (const s of [-1, 1]) { k.add(box(0.36, 0.07, 5), WOOD, [s * 1.12, 0.44, 0], [0, s * 0.01, 0], 1, true); for (const z of [-2, 2]) k.add(box(0.28, 0.42, 0.09), DARK, [s * 1.12, 0.21, z]); }
  k.add(cyl(0.34, 0.27, 0.34, 14), DARK, [0, 1.0, 0.3]); k.add(cyl(0.31, 0.31, 0.02, 14), SOUP, [0, 1.15, 0.3]);
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, z = -1.9 + Math.floor(i / 2) * 0.84; if (Math.abs(z - 0.3) < 0.3) continue; k.add(cyl(0.16, 0.1, 0.11, 12), CLAY, [s * 0.4, 0.89, z]); k.add(cyl(0.14, 0.14, 0.015, 12), SOUP, [s * 0.4, 0.935, z]); }
  for (const s of [-1, 1]) { k.add(ball(0.17, 14, 8), WAX, [s * 0.2, 0.84, -2.45], [0, 0, 0], [1, 0.7, 1]); } // hai cái bát úp của ông
  for (const z of [-1.5, -0.4, 1.2, 2.3]) { k.add(cyl(0.05, 0.06, 0.24, 8), WAX, [0.02, 0.95, z]); k.add(ball(0.05, 7, 5), FLAME, [0.02, 1.13, z], [0, 0, 0], [1, 2.1, 1]); }
  for (let i = 0; i < 4; i++) k.add(ball(0.15, 10, 7), mat(0xa8713a, 0, 0.9), [-0.05 + (i % 2) * 0.16, 0.9, 0.85 + i * 0.13], [0, i, 0], [1.3, 0.7, 0.9]);
};
const TINTS = [0x9a7a5a, 0x7a8a9c, 0xa88c62, 0x8c5a4a, 0x7c8a5e, 0x9a7a94], FLAGS = [0xc8452e, 0xe0a83c, 0x3f7a94, 0xe8dcc0];

/** Thành sau hai lựa chọn lớn. Hai lớp chồng được lên nhau: hồi một đổi trời, đèn và người trên phố; hồi hai đặt một thứ to giữa trục chính. */
export class Streets {
  constructor(game, group, map, { x, z }) { Object.assign(this, { game, group, map, x, z, time: 0, key: null, sets: {}, soft: null }); }

  get targets() { const o = this.sets[this.fate]; return o?.target ? [o.target] : []; }

  // Lựa chọn làm ngay trong thành thì đợi khép khung thoại rồi phố mới đổi.
  update(dt, player) {
    const { game: g } = this, { story } = g, key = `${story?.choice ?? ''}:${story?.fate ?? ''}`;
    if (key !== this.key && !(g.running && g.ui?.hasModal)) this.#dress(key, story?.choice, story?.fate);
    if (g.shop) g.shop.favor = story?.choice === 'keeper' ? 0.9 : 1;
    this.time += dt;
    for (const id of [this.choice, this.fate]) this.sets[id]?.update(dt, player);
    if (g.running && g.zones.inTown && !g.ui?.hasModal && key !== ':' && key === this.key && g.marked !== key) this.#unveil(key);
  }

  /** Vừa về tới thành. */
  welcome() {
    const { game: g } = this, p = g.player;
    if (g.story?.choice !== 'bell' || p.potions >= FULL) return;
    p.potions = FULL;
    g.ui?.toast('Có người dúi vào tay ngươi mấy bình máu', '#ffd98a');
  }

  #unveil(key) {
    const { game: g } = this, [, was] = (g.marked ?? ':').split(':'), id = this.fate && this.fate !== was ? this.fate : this.choice, cry = CRIES[id];
    g.marked = key; // có lưu: mỗi lựa chọn chỉ mở ra một lần
    const at = id === this.fate ? { x: this.x + SPREAD.x, z: this.z + SPREAD.z } : { x: this.x - 2, z: this.z - 2 };
    g.scenes?.say(cry.name, cry.text);
    g.audio.play(id === 'bell' ? 'bell' : 'reveal', { ...at, volume: 0.7 });
    g.look?.(at.x, at.z, () => g.ui.toast(cry.perk, '#ffd98a'));
  }

  #dress(key, choice, fate) {
    const { game: g, map } = this;
    Object.assign(this, { key, choice, fate });
    map.mood = SKY[choice];
    if (g.zones.inTown) g.lighting?.setMap(map);
    for (const id of [choice, fate]) if (id && !this.sets[id]) this.sets[id] = this[`_${id}`]();
    for (const id in this.sets) this.sets[id].root.visible = id === choice || id === fate;
    // Vật to giữa đường thì chặn ô, đường đi tự vòng.
    this.block ??= [-2, -1, 0, 1].map((j) => (toCell(this.z + SPREAD.z) + j) * map.size + toCell(this.x + SPREAD.x)).filter((i) => map.cells[i] === 1);
    for (const i of this.block) map.cells[i] = fate ? 2 : 1;
  }

  #set(color) {
    const root = new THREE.Group(), m = makeMaterial(color);
    this.group.add(root);
    return { root, mat: m, update: (dt) => { m.userData.u.uTime.value = this.time; m.userData.u.uGlow.value = 0.9 + Math.sin(this.time * 6) * 0.08; } };
  }

  #many(set, shape, count, at, material = set.mat) {
    const mesh = new THREE.InstancedMesh(build(shape), material, count), c = new THREE.Color();
    for (let i = 0; i < count; i++) { const { x, y = 0, z, yaw = 0, s = 1, tint } = at(i); place(mesh, i, x, y, z, yaw, 0, s); if (tint != null) mesh.setColorAt(i, c.set(tint)); }
    mesh.frustumCulled = false;
    set.root.add(mesh);
    return mesh;
  }

  // Chỗ đứng quanh giếng, chừa hai trục đường và chỗ của người bán hàng.
  #ringed(n, from, step) {
    const out = [], { npcs } = this.map, busy = [...npcs.map((o) => ({ x: o.x * 2 + 1, z: o.z * 2 + 1 }))];
    for (let r = from; out.length < n && r < from + step * 5; r += step) for (let i = 0, m = Math.floor(r * 3.4); i < m && out.length < n; i++) {
      const a = (i / m) * TAU + r, x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r;
      if (Math.abs(x - this.x) < 1.9 || Math.abs(z - this.z) < 1.4 || this.map.cells[toCell(z) * this.map.size + toCell(x)] !== 1 || busy.some((o) => Math.hypot(o.x - x, o.z - z) < 3)) continue;
      out.push({ x, z, yaw: a + Math.PI });
    }
    return out;
  }

  _keeper() {
    const set = this.#set(0x9fc0ff), seats = this.#ringed(34, 5.2, 2.9), poles = this.map.obstacles.filter((o) => o.kind === 'lantern');
    this.#many(set, bowl, seats.length, (i) => ({ ...seats[i], s: 1.5 }));
    const glow = pools(seats.length, 0x7fa8ff, 3.4);
    seats.forEach((o, i) => place(glow, i, o.x, 0.05, o.z, 0, 0, 1));
    set.root.add(glow);
    this.#many(set, drape, poles.length, (i) => ({ x: poles[i].x * 2 + 1, y: 2.75, z: poles[i].z * 2 + 1.12, yaw: Math.PI / 4, tint: 0x12141c }));
    const base = set.update;
    set.update = (dt) => { base(dt); glow.userData.u.uTime.value = this.time; };
    return set;
  }

  _bell() {
    const set = this.#set(0xffb45a), seats = this.#ringed(26, 5, 1.7), { x, z } = this;
    const folk = this.#many(set, bearer, seats.length, (i) => ({ ...seats[i], tint: new THREE.Color(TINTS[i % TINTS.length]).multiplyScalar(1.4 + hash(i) * 0.5) })), glow = pools(seats.length, 0xffa040, 4.4);
    folk.castShadow = true;
    set.root.add(glow);
    // Dây cờ giăng ngang phố, từ cột đèn này sang cột đèn kia.
    const lines = [[-4, -12, 4, -12], [-4, -4, 4, -4], [-4, 6, 4, 6], [-4, -12, -4, -4], [4, -12, 4, -4], [-4, -4, -12, 4], [4, -4, 10, -9]], each = 12;
    this.#many(set, pennant, lines.length * each, (i) => {
      const [ax, az, bx, bz] = lines[Math.floor(i / each)], k = ((i % each) + 0.5) / each;
      return { x: x + ax + (bx - ax) * k, y: 3.3 - Math.sin(k * Math.PI) * 0.55, z: z + az + (bz - az) * k, yaw: Math.atan2(bx - ax, bz - az) + Math.PI / 2, s: 1.25, tint: FLAGS[i % FLAGS.length] };
    });
    solid(build((k) => { for (const [ax, az, bx, bz] of lines) for (let i = 0; i < 8; i++) { const at = (t) => new THREE.Vector3(x + ax + (bx - ax) * t, 3.32 - Math.sin(t * Math.PI) * 0.55, z + az + (bz - az) * t), a = at(i / 8), b = at((i + 1) / 8), mid = a.clone().add(b).multiplyScalar(0.5), d = b.clone().sub(a); k.add(box(0.03, 0.03, d.length()), ROPE, mid.toArray(), [-Math.asin(d.y / d.length()), Math.atan2(d.x, d.z), 0]); } }), set.mat, set.root);
    const base = set.update;
    set.update = (dt, p) => { // người đứng quanh giếng đung đưa, nhường bước khi người chơi đi ngang
      base(dt);
      glow.userData.u.uTime.value = this.time;
      seats.forEach((o, i) => {
        const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1, push = Math.max(0, 1.5 - d);
        o.off = (o.off ?? 0) + (push - (o.off ?? 0)) * Math.min(1, dt * 7);
        const px = o.x + (dx / d) * o.off, pz = o.z + (dz / d) * o.off;
        place(folk, i, px, Math.abs(Math.sin(this.time * 1.6 + i)) * 0.03, pz, o.yaw + Math.sin(this.time * 0.8 + i * 1.7) * 0.16, 0, 0.94 + hash(i + 3) * 0.14);
        place(glow, i, px, 0.05, pz, 0, 0, 1);
      });
      folk.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;
    };
    return set;
  }

  _father() {
    const set = this.#set(0xffb45a), at = { x: this.x + SPREAD.x, z: this.z + SPREAD.z }, g = this.game, N = 74;
    solid(build(table), set.mat, set.root).position.set(at.x, 0, at.z);
    const glow = pools(3, 0xffa040, 5.6);
    for (let i = 0; i < 3; i++) place(glow, i, at.x, 0.05, at.z + (i - 1) * 2.1, 0, 0, 1);
    set.root.add(glow);
    // Bảy mươi tư ngọn đèn giấy thả lên trời, lên hết lại có ngọn khác.
    const seeds = Array.from({ length: N }, (_, i) => ({ x: this.x + (hash(i) - 0.5) * 34, z: this.z - 3 + (hash(i + 90) - 0.5) * 30, y: hash(i + 200) * 9, v: 0.22 + hash(i + 300) * 0.2 }));
    const sky = this.#many(set, skyLamp, N, (i) => seeds[i]), base = set.update;
    set.update = (dt) => {
      base(dt);
      glow.userData.u.uTime.value = this.time;
      seeds.forEach((o, i) => { const y = (o.y + this.time * o.v) % 9; place(sky, i, o.x + Math.sin(this.time * 0.3 + i) * 0.7, 1.2 + y, o.z + Math.cos(this.time * 0.24 + i * 2) * 0.7, i, 0, Math.min(1, y * 1.2, (9 - y) * 0.8) * 1.15); });
      sky.instanceMatrix.needsUpdate = true;
    };
    set.target = { ...at, r: 2.2, kind: 'street', name: 'Bàn ăn của Gorrim', verb: 'Ngồi xuống ăn', use: () => {
      const p = g.player;
      g.combat.heal(p, p.maxHp);
      p.energy = p.maxEnergy;
      p.energyPotions = Math.max(p.energyPotions ?? 0, FULL);
      g.audio.play('potion', p);
      g.ui.toast('Canh còn nóng. Máu, năng lượng và bình năng lượng đều đầy', '#ffd98a');
    } };
    return set;
  }

  _ferry() {
    const set = this.#set(0x7fe8d8), at = { x: this.x + SPREAD.x, z: this.z + SPREAD.z }, g = this.game, N = 14;
    const boat = solid(build(ferryBoat), makeMaterial(0xffb45a), set.root), ghost = makeMaterial(0x7fe8d8);
    boat.position.set(at.x, 0.05, at.z);
    ghost.userData.u.uTint.value = 1.6;
    // Khách đợi chuyến tối: hàng đôi dọc trục chính, từ mũi đò xuống quá giếng.
    const line = Array.from({ length: N }, (_, i) => ({ x: at.x - 1.6 + (i % 2) * 0.95 + (hash(i) - 0.5) * 0.3, z: at.z + 4.4 + Math.floor(i / 2) * 1.35, yaw: Math.PI + (hash(i + 4) - 0.5) * 0.5, s: 0.86 + hash(i + 8) * 0.2, tint: 0x6fc8c0 }));
    this.#many(set, bearer, N, (i) => line[i], ghost);
    const glow = pools(N + 4, 0x3fd0c0, 4.6), base = set.update;
    line.forEach((o, i) => place(glow, i, o.x, 0.05, o.z, 0, 0, 1));
    for (let i = 0; i < 4; i++) place(glow, N + i, at.x, 0.045, at.z - 3 + i * 2, 0, 0, 1.7);
    set.root.add(glow);
    solid(build((k) => { for (let i = 0; i < 9; i++) k.add(rock(0.16 + hash(i) * 0.12), STONE, [at.x + (i % 2 ? 1.25 : -1.25), 0.06, at.z - 3.2 + i * 0.8], [i, i * 2, 0], 1, true); }), set.mat, set.root);
    set.update = (dt) => {
      base(dt);
      glow.userData.u.uTime.value = ghost.userData.u.uTime.value = boat.material.userData.u.uTime.value = this.time;
      boat.rotation.z = Math.sin(this.time * 0.8) * 0.02;
    };
    set.target = { ...at, r: 2.2, kind: 'street', name: 'Con đò của ngươi', verb: 'Chèo ra Bến Đò Vong', use: () => g.actions.travel('ferry', 'gate') };
    return set;
  }
}
