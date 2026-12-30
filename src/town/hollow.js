import * as THREE from 'three';
import { box, cyl, makeMaterial, mat, rock } from '../entities/models/kit.js';
import { fxMaterial } from '../fx/particles.js';
import { PLOTS } from '../rpg/debt.js';
import { canStand } from '../world/pathfinding.js';
import { bearer, hash, mound, place } from './aftermath.js';
import { build } from './portal.js';

const PIT = mat(0x070506, 0, 1), LOAM = mat(0x3d2c1e, 0, 1), STONE = mat(0x7c7f88, 0, 0.9), PALE = mat(0xaaa69c, 0, 0.88);
const HALF = Math.PI / 2, VOID = 0xb060ff, SOUL = 0x9ff0dc;
const FILL = 0.7, LAG = 0.22, REST = 2.6; // giây: một huyệt đầy đất, huyệt sau chậm hơn huyệt trước, bóng người nằm xuống

const pit = (k) => {
  k.add(box(0.95, 0.03, 1.7), PIT, [0, 0.05, 0.1]);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; k.add(rock(0.15 + hash(i) * 0.1), i % 4 ? LOAM : STONE, [Math.sin(a) * 0.66, 0.06, 0.1 + Math.cos(a) * 1.0], [i, i * 3, 0], [1.2, 0.7, 1.1], true); }
  k.add(box(0.7, 0.8, 0.15), PALE, [0, 0.38, -1.05], [-0.12, 0, 0.05], 1, true);
  k.add(cyl(0.35, 0.35, 0.15, 14), PALE, [0, 0.78, -1.1], [HALF - 0.12, 0, 0], 1, true);
};

/** Mọi huyệt trong nghĩa địa: huyệt có bia đọc được của từng cụm là vật bấm F, đây là những huyệt câm nằm quanh nó, đủ hai mươi bốn. `[{x, z, of}]`, `of` là cụm. */
export function plotsAround(map, spots) {
  const out = [], step = [];
  for (const dz of [0, 3.4, -3.4, 6.8]) for (const dx of [0, 2.4, -2.4, 4.8, -4.8]) if (dx || dz) step.push([dx, dz]);
  step.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  spots.forEach((s, of) => {
    let need = Math.ceil((PLOTS - of) / spots.length) - 1;
    for (const [dx, dz] of step) {
      const x = s.x + dx, z = s.z + dz;
      if (need && canStand(map, x, z, 0.9)) { out.push({ x, z, of }); need--; }
    }
  });
  return out;
}

const RING = new THREE.RingGeometry(1, 60, 96, 1).rotateX(-HALF), WALL = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), TALL = 7;

/** Hình của nghĩa địa sau vết nứt: huyệt trống, bóng người chờ được gọi, và vành hư không đang khép. Luật nằm ở rpg/debt.js. */
export class Hollow {
  constructor(game, record) { Object.assign(this, { game, group: record.group, map: record.map, targets: [], time: 0, pits: null }); }

  #make(spots) {
    const { group } = this;
    this.plots = plotsAround(this.map, spots);
    this.spots = spots;
    this.k = spots.map(() => 0); // giây từ lúc cụm được gọi tên
    this.mat = makeMaterial(SOUL);
    this.pits = new THREE.InstancedMesh(build(pit), this.mat, this.plots.length);
    this.mounds = new THREE.InstancedMesh(build(mound), this.mat, this.plots.length);
    this.ghost = makeMaterial(SOUL);
    this.ghost.userData.u.uTint.value = 1;
    Object.assign(this.ghost, { transparent: true, opacity: 0.62 });
    this.souls = new THREE.InstancedMesh(build(bearer), this.ghost, spots.length);
    this.pits.castShadow = this.pits.receiveShadow = this.mounds.castShadow = this.mounds.receiveShadow = true;
    for (const m of [this.pits, this.mounds, this.souls]) { m.frustumCulled = false; group.add(m); }
    this.u = { uTime: { value: 0 }, uR: { value: 1 }, uColor: { value: new THREE.Color(VOID) } };
    // Ngoài vành là hư không: đất chìm vào tối, mép rực tím.
    this.dark = new THREE.Mesh(RING, fxMaterial(this.u, 'uniform float uR; varying vec2 vP; void main(){ vP = position.xz*uR; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      `uniform float uTime, uR; uniform vec3 uColor; varying vec2 vP;
      void main(){ float d = length(vP)-uR, n = fbm(vP*.35+uTime*vec2(.1,-.16)); gl_FragColor = vec4(uColor*(exp(-abs(d-.12)*9.)*2.4+exp(-d*.5)*n*.2), smoothstep(0., 2.2, d)*.94); }`));
    this.wall = new THREE.Mesh(WALL, fxMaterial(this.u, 'uniform float uR; varying vec3 vP; void main(){ vP = vec3(position.x*uR, position.y, position.z*uR); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      `uniform float uTime; uniform vec3 uColor; varying vec3 vP;
      void main(){ float n = fbm(vec2(atan(vP.x, vP.z)*9., vP.y*2.-uTime*.7)), h = 1.-vP.y; gl_FragColor = vec4(uColor*h*h*(.14+n*n*1.1), h*h*.28); }`));
    this.dark.position.y = 0.07;
    this.dark.renderOrder = this.wall.renderOrder = 2;
    for (const m of [this.dark, this.wall]) { m.frustumCulled = false; group.add(m); }
  }

  update(dt) {
    const { debt, deeds } = this.game;
    if (!debt?.at || debt.map !== this.map) return;
    const first = !this.pits;
    if (first) this.#make(debt.spots);
    const j = deeds.tale?.id === 'debt' ? deeds.tale : null, named = (i) => !j || j.at > 0 || j.run.hit.has(i);
    this.time += dt;
    this.u.uTime.value = this.mat.userData.u.uTime.value = this.ghost.userData.u.uTime.value = this.time;
    this.k = this.k.map((k, i) => (named(i) ? (first ? 99 : k + dt) : 0));
    const nth = {};
    this.plots.forEach(({ x, z, of }, i) => {
      const n = (nth[of] = (nth[of] ?? 0) + 1), k = Math.min(1, Math.max(0, (this.k[of] - n * LAG) / FILL)), yaw = (hash(i) - 0.5) * 0.3;
      place(this.pits, i, x, k < 1 ? 0 : -3, z, yaw, 0, 1);
      place(this.mounds, i, x, (k - 1) * 0.55, z, yaw, 0, k ? 0.95 + hash(i + 7) * 0.14 : 0);
    });
    this.spots.forEach(({ x, z }, i) => { // đứng cạnh bia đợi, nghe tên thì nằm xuống
      const k = Math.min(1, this.k[i] / REST), up = k ? -1.75 * k * k : Math.sin(this.time * 1.3 + i) * 0.04;
      place(this.souls, i, x - 1.15 + k * 1.1, up, z - 0.7 + k * 0.7, 0.75, 0, k < 1 ? 1.12 : 0);
    });
    for (const m of [this.pits, this.mounds, this.souls]) m.instanceMatrix.needsUpdate = true;
    const r = Math.max(0.01, debt.r);
    this.u.uR.value = r;
    for (const m of [this.dark, this.wall]) m.position.set(debt.at.x, m.position.y, debt.at.z);
    this.dark.scale.set(r, 1, r);
    this.wall.scale.set(r, TALL, r);
  }
}
