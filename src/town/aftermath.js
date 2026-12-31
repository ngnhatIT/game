import * as THREE from 'three';
import { dist, yawTo } from '../entities/actor.js';
import { hood } from '../entities/models/heroes.js';
import { ball, box, cyl, makeMaterial, mat, ring, robe, rock, tube } from '../entities/models/kit.js';
import { FERRY_GUESTS, ferryBoat } from '../fx/bossFx.js';
import { fxMaterial } from '../fx/particles.js';
import { spotsOf } from '../rpg/pages.js';
import { cellAt, toCell, toWorld } from '../world/dungeon.js';
import { canStand, nearestFree } from '../world/pathfinding.js';
import { heap } from './keepsakes.js';
import { build, solid } from './portal.js';
import { Settler } from './settlers.js';

const WOOD = mat(0x5a4028, 0, 0.95), LOAM = mat(0x5e412a, 0, 1), DUST = mat(0x44301f, 0, 1), PEBBLE = mat(0x6f6a62, 0, 0.95), BRICK = mat(0x74747c, 0, 0.92), COPE = mat(0x8c8a86, 0, 0.9), IRON = mat(0x6d7078, 0.9, 0.42), WAX = mat(0xd8c89c, 0, 0.8), FLAME = mat(0x3a1c06, 0, 0.5, 1), CLOTH = mat(0xb8b0a4, 0, 0.95), SHADE = mat(0x8e867c, 0, 0.95), SKIN = mat(0xc9966f, 0, 0.6), PIT = mat(0x0c0806, 0, 1);
const GRAVES = 24, LAMPS = 40;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export const hash = (i) => { const s = Math.sin(i * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s); };
export const place = (mesh, i, x, y, z, yaw, tilt, s) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(tilt, yaw, 0, 'YXZ')), S.setScalar(s)));

/** Hai mươi bốn nấm mồ ngoài cổng: ba hàng tám, dời dần quanh cổng tới chỗ chứa được nhiều nhất; ô nào vướng thì nấm ấy sang ô trống gần nhất. */
export function plotsOf(map) {
  const { grave, stage, pages } = spotsOf(map), [gate] = map.exits, cell = (p) => ({ x: toCell(p.x), z: toCell(p.z) });
  const taken = [...map.exits, map.waypoint, ...(map.shrines ?? []), ...[grave, ...stage, ...pages].filter(Boolean).map(cell)].filter(Boolean);
  const free = (x, z) => cellAt(map, x, z) === 1 && cellAt(map, x, z + 1) === 1 && cellAt(map, x, z - 1) === 1 && taken.every((k) => Math.hypot(k.x - x, k.z - z) >= 2.5);
  let best = null;
  for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) {
    const spots = [];
    for (let i = 0; i < GRAVES; i++) { const x = gate.x + dx + (i % 8), z = gate.z + dz + Math.floor(i / 8) * 2; if (free(x, z)) spots.push({ x, z }); }
    const far = Math.hypot(dx + 3.5, dz + 2);
    if (!best || spots.length > best.spots.length || (spots.length === best.spots.length && far < best.far)) best = { spots, far };
  }
  const { spots } = best;
  for (let r = 3; spots.length < GRAVES && r < 40; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const x = gate.x + i, z = gate.z + j;
    if (spots.length < GRAVES && Math.max(Math.abs(i), Math.abs(j)) === r && free(x, z) && spots.every((o) => Math.max(Math.abs(o.x - x), Math.abs(o.z - z) / 2) >= 1)) spots.push({ x, z });
  }
  return spots.map(({ x, z }) => ({ x: toWorld(x), z: toWorld(z) }));
}

export const mound = (k) => {
  k.add(heap(), LOAM, [0, -0.09, 0.1], [0, 0.3, 0], [0.56, 0.36, 1.02], true);
  k.add(heap(), DUST, [0.05, -0.1, 0.12], [0, 2, 0], [0.92, 0.13, 0.74], true); // đất vãi quanh, mới xúc
  for (let i = 0; i < 9; i++) k.add(rock(0.05 + hash(i) * 0.07), i % 3 ? LOAM : PEBBLE, [Math.sin(i * 2.4) * (0.55 + hash(i + 3) * 0.3), 0.03, 0.1 + Math.cos(i * 2.4) * (0.85 + hash(i + 5) * 0.35)], [i, i * 2, 0], 1, true);
  k.add(box(0.1, 0.95, 0.07), WOOD, [0, 0.46, -0.92], [-0.06, 0, 0.02], 1, true);
  k.add(box(0.56, 0.11, 0.06), WOOD, [0, 0.7, -0.93], [-0.06, 0, 0.05], 1, true);
};
const taper = (k) => { // nến của người gác: chỉ sáng khi giấu chuông
  for (const [x, z, h] of [[0.16, 0.72, 0.26], [-0.2, 0.6, 0.18]]) { k.add(cyl(0.05, 0.06, h, 7), WAX, [x, 0.2 + h / 2, z]); k.add(ball(0.045, 7, 5), FLAME, [x, 0.26 + h, z], [0, 0, 0], [1, 2, 1]); }
};

/** Vệt sáng trên đất dưới mỗi ngọn đèn: một lưới cho cả hàng, không thêm đèn thật. */
export function pools(count, color, size) {
  const u = { uColor: { value: new THREE.Color(color) }, uPower: { value: 1 }, uTime: { value: 0 } };
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), fxMaterial(u,
    'varying vec2 vP; varying float vI; void main(){ vP = uv*2.-1.; vI = float(gl_InstanceID); gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }',
    'uniform vec3 uColor; uniform float uPower, uTime; varying vec2 vP; varying float vI; void main(){ float r = length(vP); gl_FragColor = vec4(uColor*uPower*(.88+.12*sin(uTime*7.+vI*2.3))*(exp(-r*r*5.)*.26+exp(-r*r*60.)*.4)*smoothstep(1., .55, r), 0.); }'), count);
  mesh.frustumCulled = false;
  mesh.userData.u = u;
  return mesh;
}

/** Hai mươi bốn nấm mồ mới từ khi khép chương Món Nợ. Giữ kín thì có nến và người gác mộ đi tuần; treo chuông thì để mộ yên. */
export class Graves {
  constructor(game, record) {
    Object.assign(this, { game, group: record.group, map: record.map, mesh: null, warden: null, time: 0 });
  }

  get targets() { return this.warden?.rig.group.visible ? [this.warden] : []; }

  #make() {
    const { game, group, map } = this, at = plotsOf(map);
    this.mat = makeMaterial(0xffb45a);
    this.mesh = new THREE.InstancedMesh(build(mound), this.mat, GRAVES);
    this.lights = new THREE.InstancedMesh(build(taper), this.mat, GRAVES);
    this.pool = pools(GRAVES, 0xff9a3c, 3.4);
    at.forEach(({ x, z }, i) => {
      const yaw = (hash(i) - 0.5) * 0.24;
      place(this.mesh, i, x, 0, z, yaw, 0, 0.95 + hash(i + 7) * 0.14);
      place(this.lights, i, x, 0, z, yaw, 0, 1);
      place(this.pool, i, x + 0.1, 0.05, z + 0.7, 0, 0, 1);
    });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    for (const m of [this.mesh, this.lights, this.pool]) { m.frustumCulled = false; group.add(m); }
    // Đi tuần dọc hàng trước, đi hết lại quay về.
    const front = Math.max(...at.map((o) => o.z)), row = at.filter((o) => o.z > front - 1), xs = row.map((o) => o.x);
    this.walk = [Math.min(...xs), (Math.min(...xs) + Math.max(...xs)) / 2, Math.max(...xs)].map((x) => nearestFree(map, x, front + 2.4));
  }

  update(dt) {
    const { game: g } = this, { choice } = g.story ?? {};
    if (!choice) return;
    if (!this.mesh) this.#make();
    const kept = choice === 'keeper';
    this.lights.visible = this.pool.visible = kept;
    if (!kept) { if (this.warden) this.warden.rig.group.visible = false; return; }
    this.mat.userData.u.uTime.value = this.pool.userData.u.uTime.value = this.time += dt;
    this.warden ??= Object.assign(new Settler(g, this.group, 'warden', this.walk[0]), { kind: 'walker', speed: 1.3, wait: 1 }); // chân của người dạo trong thành
    this.warden.update(dt, g.time, this.beat ??= { spots: this.walk, people: [], rng: g.rng });
  }
}

export const bearer = (k) => { // một người khoác áo trùm, tay phải giơ đèn lồng
  k.add(robe([[1.36, 0.1, 0.1], [1.2, 0.26, 0.19], [0.85, 0.25, 0.22], [0.4, 0.33, 0.31], [0.04, 0.42, 0.4]], { depth: 0.1, tatter: 0.05, folds: 8, sway: 0.2, seg: 18, rows: 8 }), CLOTH);
  k.add(robe([[1.4, 0.11, 0.11], [1.26, 0.29, 0.22], [1.0, 0.33, 0.27]], { gap: 0.7, tatter: 0.06, folds: 6, seg: 16, rows: 4 }), SHADE);
  k.add(ball(1, 10, 8), SKIN, [0, 1.52, 0.05], [0, 0, 0], [0.1, 0.13, 0.11]);
  hood(k, SHADE, { r: 0.18, peak: 0.05, gap: 1.6, lining: PIT, y: 1.52 });
  k.add(tube([[-0.27, 1.22, 0.04], [-0.36, 1.06, 0.26], [-0.3, 1.14, 0.5]], [0.08, 0.07, 0.055], 7), CLOTH);
  k.add(ball(0.05, 7, 6), SKIN, [-0.3, 1.15, 0.53]);
  k.add(tube([[-0.3, 1.0, 0.5], [-0.3, 1.32, 0.55], [-0.3, 1.36, 0.74]], [0.018, 0.018, 0.014], 5), WOOD);
  k.add(cyl(0.03, 0.1, 0.07, 6), IRON, [-0.3, 1.27, 0.74], [0, 0, 0], 1, true); k.add(cyl(0.09, 0.1, 0.03, 6), IRON, [-0.3, 1.0, 0.74], [0, 0, 0], 1, true);
  k.add(ball(0.075, 9, 7), FLAME, [-0.3, 1.12, 0.74], [0, 0, 0], [1, 1.35, 1]);
  for (let i = 0; i < 4; i++) k.add(cyl(0.008, 0.008, 0.24, 4), IRON, [-0.3 + Math.sin(i * 1.571 + 0.78) * 0.09, 1.13, 0.74 + Math.cos(i * 1.571 + 0.78) * 0.09]);
};
const GAP = 1.15, PACE = 3.7, EVERY = 0.42, SEAT = 9; // hàng đôi cách nhau; bước chân; mỗi lúc một người ra cổng; gần huyệt chừng này thì đứng quây lại
const TINTS = [0x6a7a8c, 0x8c6a52, 0x7a7a5a, 0x5a5f72, 0x9a8a72, 0x6a4a52];

/**
 * Chương cuối hồi một khi đã treo chuông: bốn mươi người cầm đèn ra khỏi cổng, nối hàng theo dấu chân người chơi,
 * tới gần huyệt thì đứng quây quanh. Đã giấu thì chỉ có một ngọn đèn đứng yên trên tường (Selvane).
 */
export class Vigil {
  constructor(game, record) { Object.assign(this, { game, group: record.group, map: record.map, folk: null, wall: null, trail: [], time: 0 }); }

  get targets() { return []; }
  get on() { const { story, zones } = this.game; return story?.chapter?.id === 'sleep' && story.met && zones.id === 'wild'; }

  #make() {
    const { game, group, map } = this, [gate] = map.exits, { grave } = spotsOf(map);
    this.gate = { x: toWorld(gate.x), z: toWorld(gate.z) };
    this.grave = grave;
    this.mat = makeMaterial(0xffb45a);
    this.mesh = new THREE.InstancedMesh(build(bearer), this.mat, LAMPS);
    this.pool = pools(LAMPS, 0xffa040, 4.6);
    const c = new THREE.Color();
    for (let i = 0; i < LAMPS; i++) this.mesh.setColorAt(i, c.set(TINTS[i % TINTS.length]).multiplyScalar(1.5 + hash(i) * 0.5));
    this.mesh.castShadow = true;
    for (const m of [this.mesh, this.pool]) { m.frustumCulled = false; m.count = 0; group.add(m); }
    // Chỗ đứng quanh huyệt: từng vòng rộng dần, chừa lối phía người chơi đứng xúc đất.
    this.seats = [];
    for (let r = 3.2; this.seats.length < LAMPS && r < 24; r += 1.35) for (let i = 0, n = Math.floor(r * 4.4); i < n && this.seats.length < LAMPS; i++) {
      const a = (i / n) * Math.PI * 2 + r, x = grave.x + Math.sin(a) * r, z = grave.z + Math.cos(a) * r;
      if (cellAt(map, toCell(x), toCell(z)) === 1 && Math.hypot(x - this.gate.x, z - this.gate.z) > 2.6 && this.seats.every((o) => Math.hypot(o.x - x, o.z - z) > 1.05)) this.seats.push({ x, z });
    }
    while (this.seats.length < LAMPS) this.seats.push(nearestFree(map, grave.x + hash(this.seats.length) * 6, grave.z + 6));
    this.folk = Array.from({ length: LAMPS }, (_, i) => ({ x: this.gate.x, z: this.gate.z, yaw: 0, step: 0, out: i * EVERY, size: 0.93 + hash(i + 3) * 0.16 }));
    this.trail = [{ ...this.gate }];
  }

  // Điểm trên dấu chân người chơi, cách người chơi `back` đơn vị; hết dấu thì là cổng.
  #behind(back) {
    let at = this.game.player;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const o = this.trail[i], l = dist(at, o);
      if (l >= back) { const k = back / (l || 1); return { x: at.x + (o.x - at.x) * k, z: at.z + (o.z - at.z) * k, ax: at.x - o.x, az: at.z - o.z }; }
      back -= l;
      at = o;
    }
    return { ...this.gate, ax: 0, az: 1 };
  }

  update(dt) {
    const { game: g } = this, { player: p } = g, on = this.on;
    if (this.mesh) this.mesh.visible = this.pool.visible = on && g.story.choice === 'bell';
    if (this.wall) this.wall.rig.group.visible = on;
    if (!on) return;
    this.time += dt;
    if (g.story.choice !== 'bell') return this.#lone(dt);
    if (!this.mesh) this.#make();
    if (dist(p, this.trail.at(-1)) > 0.8) { this.trail.push({ x: p.x, z: p.z }); if (this.trail.length > 120) this.trail.shift(); }
    const close = dist(p, this.grave) < SEAT || g.story.buried;
    let n = 0;
    this.folk.forEach((f, i) => {
      if (this.time < f.out) return;
      n = i + 1;
      let to = this.seats[i], face = this.grave;
      if (!close) {
        const at = this.#behind(2.6 + Math.floor(i / 2) * GAP), l = Math.hypot(at.ax, at.az) || 1, side = i % 2 ? 0.55 : -0.55;
        to = { x: at.x - (at.az / l) * side, z: at.z + (at.ax / l) * side };
        face = p;
      }
      const l = dist(f, to), go = Math.min(l, PACE * (l > 6 ? 1.5 : 1) * dt), moving = l > 0.25;
      if (moving) { f.x += ((to.x - f.x) / l) * go; f.z += ((to.z - f.z) / l) * go; f.step += go * 2.6; }
      const want = moving ? yawTo(f, to) : yawTo(f, face), turn = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw));
      f.yaw += turn * Math.min(1, dt * 7);
      place(this.mesh, i, f.x, moving ? Math.abs(Math.sin(f.step)) * 0.05 : 0, f.z, f.yaw, moving ? 0.05 : g.story.buried ? 0.16 : Math.sin(this.time + i) * 0.012, f.size);
      place(this.pool, i, f.x + Math.sin(f.yaw) * 0.7, 0.06, f.z + Math.cos(f.yaw) * 0.7, 0, 0, 1);
    });
    this.mesh.count = this.pool.count = n;
    this.mesh.instanceMatrix.needsUpdate = this.pool.instanceMatrix.needsUpdate = true;
    this.mat.userData.u.uTime.value = this.pool.userData.u.uTime.value = this.time;
  }

  // Selvane đứng trên một quãng tường thành sau hàng mộ, cầm đèn, làm như không thấy ngươi.
  #lone(dt) {
    const { game: g, map } = this;
    if (!this.wall) {
      const { grave } = spotsOf(map);
      let z = toCell(grave.z);
      while (cellAt(map, toCell(grave.x), z - 1) === 1) z--; // tựa vào vách đá phía sau
      const at = { x: grave.x - 1.8, z: Math.max(toWorld(z) + 0.5, grave.z - 6) };
      this.wallMat = makeMaterial(0xffc061);
      solid(build(rampart), this.wallMat, this.group).position.set(at.x, 0, at.z);
      this.wall = new Settler(g, this.group, 'lampwoman', at);
      this.wall.home.yaw = Math.atan2(grave.x - at.x, grave.z - at.z);
      this.pool = pools(1, 0xffa040, 6);
      place(this.pool, 0, at.x, TOP + 0.04, at.z + 0.4, 0, 0, 1);
      this.group.add(this.pool);
    }
    this.pool.visible = true;
    this.wall.update(dt, g.time, null);
    this.wall.rig.group.position.y = TOP;
  }
}

const TOP = 2.5;
const rampart = (k) => { // một quãng tường: gạch so le, lối đi trên mặt, răng cưa hai đầu
  for (let y = 0; y < 5; y++) for (let i = -3; i <= 3; i++) k.add(box(1.02, 0.47, 1.5), (i + y) % 3 ? BRICK : COPE, [i * 1.05 + (y % 2) * 0.4 - 0.2, 0.24 + y * 0.48, hash(i * 7 + y) * 0.08], [0, 0, 0], 1, true);
  k.add(box(7.9, 0.12, 1.75), COPE, [0, TOP - 0.06, 0], [0, 0, 0], 1, true);
  for (const x of [-3.5, -2.3, 2.3, 3.5]) k.add(box(0.72, 0.62, 0.42), BRICK, [x, TOP + 0.3, 0.62], [0, hash(x + 9) * 0.06, 0], 1, true);
};

const DYES = [0x4a6c90, 0x94483a, 0x5c7846, 0x7c5a90, 0xa88648, 0x5a6470], PALE = new THREE.Color(0xffffff); // màu áo nhân cả lên da nên pha nhạt đi
const HULL = 1.3, BENCH = 1.1; // `BENCH`: ván ngồi còn trống, sáng đèn, trong hình con đò
/** Sang Sông: giữ được dây rồi thì đò đậu cạnh chỗ người chơi phải nhìn vào, khách ngồi kín hai đầu, chừa đúng một tấm ván. Cầm lái rồi thì đò của mình đậu đó, còn trống. */
export class Moored {
  constructor(game, record) { Object.assign(this, { game, group: record.group, map: record.map, root: null, time: 0 }); }

  get targets() { return []; }
  get on() { const { story, deeds, zones } = this.game; return zones.id === 'ferry' && (story?.fate === 'ferry' || (!story?.fate && story?.chapter?.id === 'crossing' && Boolean(deeds?.passed('crossing', 'moor')))); }

  #make() {
    const { game: g, group, map } = this, { x, z } = g.deeds.places.steps[`tale:crossing:${g.deeds.stepsOf('crossing').findIndex((s) => s.do === 'reach')}`][0], at = nearestFree(map, x - 0.8, z - 0.8); // cảnh mở khi người chơi còn cách chỗ này vài bước, đò phải nằm giữa khung
    this.root = new THREE.Group();
    this.root.position.set(at.x, 0, at.z);
    this.root.rotation.y = Math.PI * 0.75; // nằm ngang khung hình, người chơi đứng phía trước
    this.root.scale.setScalar(HULL);
    solid(build(ferryBoat), this.mat = makeMaterial(0xffb45a), this.root);
    const seats = [], c = new THREE.Color();
    for (let v = -2.95; v <= 3; v += 0.5) if (Math.abs(v) > 0.85 && Math.abs(v - BENCH) > 0.5) for (const u of Math.abs(v) > 2.6 ? [0.12] : Math.abs(v) > 2.3 ? [-0.12, 0.26] : [-0.42, 0.04, 0.5]) seats.push([u, v]);
    this.cold = makeMaterial(0xffa850); // viền sáng của người ăn theo màu đèn đò
    this.cold.userData.u.uTint.value = 1;
    this.folk = FERRY_GUESTS.map((shape, kind) => {
      const mine = seats.filter((_, i) => Math.floor(hash(i + 21) * 2.99) === kind), mesh = new THREE.InstancedMesh(build(shape), this.cold, mine.length);
      mine.forEach(([u, v], i) => { // ngồi nhìn về tấm ván trống, chếch ra phía người xem
        const n = i * 3 + kind, turn = (u < -0.1 ? 0.35 : 0.95) + (hash(n + 9) - 0.5) * 0.6, yaw = v < BENCH ? -turn : turn - Math.PI; // sát mạn gần thì ít chếch, kẻo gối thò ra ngoài
        place(mesh, i, u + (hash(n) - 0.5) * 0.1, 0.33 + hash(n + 5) * 0.1, v + (hash(n + 2) - 0.5) * 0.1, yaw, 0, 0.6 + hash(n + 4) * 0.14);
        mesh.setColorAt(i, c.set(DYES[n % DYES.length]).lerp(PALE, 0.12).multiplyScalar(0.8 + hash(n + 7) * 0.45));
      });
      mesh.castShadow = true;
      return mesh;
    });
    this.pool = pools(1, 0xffb45a, 5);
    place(this.pool, 0, 0, 0.09, BENCH, 0, 0, 1);
    this.root.add(...this.folk, this.pool);
    group.add(this.root);
  }

  update(dt) {
    const { on } = this;
    if (this.root) this.root.visible = on;
    if (!on) return;
    if (!this.root) this.#make();
    for (const mesh of this.folk) mesh.visible = !this.game.story.fate;
    this.time += dt;
    this.root.position.y = 0.04 + Math.sin(this.time * 1.1) * 0.05;
    this.root.rotation.z = Math.sin(this.time * 0.8) * 0.02;
    this.mat.userData.u.uTime.value = this.cold.userData.u.uTime.value = this.pool.userData.u.uTime.value = this.time;
  }
}

const LINE = 9, STAND = [[-3.4, 1.2], [3.6, -1.4], [-1.6, 3.8], [4.4, 1.8]]; // số người giữ dây của phố; chỗ đứng của người ra tiễn, quanh chỗ nhìn vào lòng đò
/** Bến Đò lúc Sang Sông. Đã treo chuông thì cả phố ra giữ dây đầu tiên, xong đứng lại quanh đò. Người của việc phụ ra tiễn khi đò đã vào, ai tới do `deeds.farewell`. */
export class Farewell {
  constructor(game, record, folk) { Object.assign(this, { game, group: record.group, map: record.map, folk, targets: [], people: null, crew: null, time: 0 }); }

  get #job() { const { deeds, story, zones } = this.game, { tale } = deeds ?? {}; return zones.id === 'ferry' && story?.chapter?.id === 'crossing' && !story.fate && tale?.id === 'crossing' ? tale : null; }

  #line() {
    const { game: g, group, map } = this, [post] = g.deeds.places.steps[`tale:crossing:${g.deeds.stepsOf('crossing').findIndex((s) => s.do === 'moor')}`];
    // Hàng người kéo về phía đất rộng nhất.
    const run = (a) => { let l = 1; while (l < 12 && canStand(map, post.x + Math.sin(a) * l, post.z + Math.cos(a) * l, 0.5)) l += 0.5; return l; };
    const a = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).reduce((p, q) => (run(q) > run(p) + 0.1 ? q : p));
    this.mat = makeMaterial(0xffb45a);
    this.crew = new THREE.InstancedMesh(build(bearer), this.mat, LINE);
    this.pool = pools(LINE, 0xffa040, 4.2);
    const c = new THREE.Color();
    this.row = Array.from({ length: LINE }, (_, i) => {
      this.crew.setColorAt(i, c.set(TINTS[i % TINTS.length]).multiplyScalar(1.5 + hash(i) * 0.5));
      const l = 1.7 + i * 0.85, side = i % 2 ? 0.42 : -0.42, at = nearestFree(map, post.x + Math.sin(a) * l + Math.cos(a) * side, post.z + Math.cos(a) * l - Math.sin(a) * side);
      return { ...at, yaw: a + Math.PI, size: 1.0 + hash(i + 3) * 0.16 };
    });
    this.crew.castShadow = true;
    for (const m of [this.crew, this.pool]) { m.frustumCulled = false; group.add(m); }
  }

  #call() {
    const { game: g, map } = this, [spot] = g.deeds.places.steps[`tale:crossing:${g.deeds.stepsOf('crossing').findIndex((s) => s.do === 'reach')}`];
    for (const p of this.people ?? []) p.rig.group.removeFromParent();
    this.rev = g.deeds.rev; // khép thêm một việc phụ rồi quay lại thì có thêm người ra
    this.people = g.deeds.farewell.filter((o) => o.npc).map(({ npc }, i) => {
      const p = new Settler(g, this.group, npc, nearestFree(map, spot.x + STAND[i][0], spot.z + STAND[i][1]));
      p.home.yaw = yawTo(p, { x: spot.x - 0.8, z: spot.z - 0.8 }); // mặt quay về phía đò
      return p;
    });
    this.folk.extra = this.people;
    this.folk.rev = -1;
  }

  update(dt) {
    const j = this.#job, g = this.game, step = j?.steps[j.at], crewed = Boolean(j && j.steps.some((s) => s.crew) && (step?.do === 'moor' || g.deeds.passed('crossing', 'moor')));
    this.time += dt;
    if (crewed && !this.crew) this.#line();
    if (this.crew) this.crew.visible = this.pool.visible = crewed;
    if (crewed) {
      const pull = g.deeds.held?.ropes, tired = pull && pull[0].t < 0.35;
      this.row.forEach((f, i) => {
        const beat = pull ? Math.sin(this.time * (tired ? 7 : 2.6) + i * 0.12) : 0, back = pull ? 0.16 + beat * 0.13 : 0; // cùng ngả người theo một nhịp
        place(this.crew, i, f.x - Math.sin(f.yaw) * back, 0, f.z - Math.cos(f.yaw) * back, f.yaw, -back * 1.3, f.size);
        place(this.pool, i, f.x, 0.06, f.z, 0, 0, 1);
      });
      this.crew.instanceMatrix.needsUpdate = this.pool.instanceMatrix.needsUpdate = true;
      this.mat.userData.u.uTime.value = this.pool.userData.u.uTime.value = this.time;
    }
    if (j && g.deeds.passed('crossing', 'moor') && this.rev !== g.deeds.rev) this.#call();
    for (const p of this.people ?? []) p.update(dt, g.time, null);
  }
}
