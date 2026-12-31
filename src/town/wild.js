import * as THREE from 'three';
import { yawTo } from '../entities/actor.js';
import { makeMaterial, mat, box, ring, rock } from '../entities/models/kit.js';
import { toWorld } from '../world/dungeon.js';
import { HAZARDS } from '../world/hazards.js';
import { secretOf } from '../world/nooks.js';
import { REGIONS } from '../world/regions.js';
import { pressTarget } from './folk.js';
import { ArenaRing } from './arena.js';
import { Farewell, Graves, Moored, Vigil } from './aftermath.js';
import { DeedProps } from './deedProps.js';
import { ForkSign } from './forkSign.js';
import { HazardView } from './hazardView.js';
import { Heart } from './heart.js';
import { Hollow } from './hollow.js';
import { Keepsakes } from './keepsakes.js';
import { Landmark, hasLandmark, landmarkAt } from './landmarks.js';
import { Nooks } from './nooks.js';
import { Portal, build, solid } from './portal.js';
import { Secrets } from './secretDoor.js';
import { Settlers } from './settlers.js';
import { Shrines } from './shrines.js';
import { Stage } from './stage.js';
import { WaypointStone } from './waypoint.js';
import { Signposts } from './wayside.js';

const REACH = 2.6, QUARTER = Math.PI / 2;
const LOOK = { gate: { color: 0x59c26a, deep: 0x0f5a3a }, stairs: { color: 0x4a7dff, deep: 0x7a2cff }, cave: { color: 0xff5a36, deep: 0x5a0a14 } };
const HOME = { color: 0xffb45a, deep: 0x8a3a10 };

// Phần tương tác của một vùng ngoài thành: lối đi, trụ, bàn thờ, rương nguyền rủa. Dựng lại mỗi lần vùng lên cảnh vì cảnh cũ bị hủy cả cụm.
export class Wild {
  constructor(game, record) {
    const { map, group } = record, start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };
    this.game = game;
    this.gates = map.exits.map(({ x, z, to, kind }) => {
      const at = { x: toWorld(x), z: toWorld(z) }, name = to === 'town' ? 'Về Thành Valdrak' : REGIONS[to].name;
      return Object.assign(new Portal(game, group, { ...at, yaw: Math.round(yawTo(at, start) / QUARTER) * QUARTER, kind, name, region: map.region, ...(to === 'town' ? HOME : LOOK[kind]) }), { to });
    });
    this.parts = [new WaypointStone(game, record), new Shrines(game, record), new Keepsakes(game, record), new Stage(game, record), new DeedProps(game, record)];
    this.folk = new Settlers(game, group);
    this.parts.push(this.folk);
    if (secretOf(map.region)) this.parts.push(new Secrets(game, record));
    if (map.region === 'wild') this.parts.push(new Graves(game, record), new Vigil(game, record), new ForkSign(game, record));
    if (hasLandmark(map.region) && landmarkAt(map)) this.parts.push(new Landmark(game, record));
    if (map.region === 'ferry') this.parts.push(new Moored(game, record), new Farewell(game, record, this.folk));
    if (map.region === 'crypt3') this.parts.push(new Heart(game, record));
    if (map.story) this.parts.push(new Hollow(game, record));
    if (map.arena) this.parts.push(new ArenaRing(game, record));
    if (map.wild) this.parts.push(new Signposts(game, record));
    if (HAZARDS[map.region]) this.parts.push(new Nooks(game, record), new HazardView(game, record));
    if (map.wild) this.#cursedChest(group);
  }

  #cursedChest(group) {
    this.chestMat = makeMaterial(0xb060ff);
    const IRON = mat(0x4a4e5a, 0.9, 0.4), WOOD = mat(0x3a2418, 0, 0.9), EYE = mat(0x1a0a24, 0, 0.4, 1);
    this.chest = new THREE.Group();
    solid(build((k) => {
      k.add(box(1.3, 0.6, 0.8), WOOD, [0, 0.34, 0], [0, 0, 0], 1, true);
      k.add(box(1.36, 0.3, 0.86), WOOD, [0, 0.8, 0], [0, 0, 0], 1, true);
      for (const x of [-0.5, 0.5]) k.add(box(0.12, 0.96, 0.9), IRON, [x, 0.48, 0], [0, 0, 0], 1, true);
      k.add(box(1.32, 0.05, 0.82), EYE, [0, 0.645, 0]);
      k.add(ring(0.13, 0.04, 14), IRON, [0, 0.6, 0.45]);
      for (const [x, z] of [[-0.9, 0.5], [0.95, 0.3], [0.7, -0.7]]) k.add(rock(0.2), IRON, [x, 0.08, z], [x, z, 0], 1, true);
    }), this.chestMat, this.chest);
    this.chest.rotation.y = Math.PI / 4; // mặt khóa quay về camera
    this.chest.add(this.game.effects.createAura(0xb060ff, 2));
    this.chest.visible = false;
    group.add(this.chest);
  }

  get targets() { return [...this.gates, ...this.parts.flatMap((p) => p.targets)]; }

  interactAt(x, z, range) {
    const e = this.chest && this.game.events.current;
    return pressTarget(this.game, e?.phase === 'find' ? [...this.targets, e] : this.targets, x, z, REACH, range);
  }

  update(dt) {
    const { game, chest } = this, near = game.nearest;
    for (const p of [...this.gates, ...this.parts]) p.update(dt, near);
    if (!chest) return;
    const e = game.events.current, u = this.chestMat.userData.u, { time } = this.gates[0];
    chest.visible = e?.kind === 'chest';
    if (!chest.visible) return;
    chest.position.set(e.x, 0, e.z);
    u.uTime.value = time;
    u.uGlow.value = 1 + Math.sin(time * 4) * 0.4;
    // Cột khói tím đủ cao để thấy từ rìa màn hình.
    if (game.running && Math.random() < dt * 30) game.particles.emit({ x: e.x, y: 0.8, z: e.z, count: 2, color: 0xb060ff, color2: 0x1a0430, radius: 0.4, spread: 0.15, dir: [0, 1, 0], speed: 4, drag: 0.6, size: 0.3, life: 2 });
  }
}
