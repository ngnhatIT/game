import * as THREE from 'three';
import { yawTo } from '../entities/actor.js';
import { Kit, makeMaterial, mat, ball, box, cyl, rock, ring, tube } from '../entities/models/kit.js';
import { makeRng } from '../core/rng.js';
import { toWorld } from '../world/dungeon.js';
import { Portal, billboard, build, solid } from './portal.js';
import { VerdictMark } from './keepsakes.js';
import { DeedProps } from './deedProps.js';
import { Settlers } from './settlers.js';
import { Streets } from './streets.js';
import { WaypointStone } from './waypoint.js';
import { REGIONS } from '../world/regions.js';
import { NPCS, Person, TALKERS, WALKERS, pressTarget, walkSpots } from './folk.js';

const REACH = 2.6;
const TOLL = { n: 3, gap: 1.7 }; // mấy tiếng, cách nhau bao lâu
const HAMMER_TIP = [0, 0.47, 0.165];
const ANVIL = { x: -0.08, y: 0.8, z: 1 }; // mặt đe trong hệ của Thợ Rèn, khớp nhát búa ở folk.js

// Quầy hàng và cổng xếp theo trục ô nên hướng cũng làm tròn về bốn phía.
const facing = (from, to) => Math.round(yawTo(from, to) / (Math.PI / 2)) * (Math.PI / 2);

const GOLD = mat(0xe0a94a, 0.85, 0.3, 0.55), GLOW = mat(0x1a1205, 0, 0.4, 1), DARK = mat(0x2a1c10, 0, 0.8);
const ICONS = {
  smith(k) {
    k.add(tube([[0, -0.3, 0], [0, 0.16, 0]], [0.035, 0.03], 7, 4), DARK, [0, 0, 0], [0, 0, 0.6]);
    k.add(box(0.36, 0.17, 0.15), GOLD, [-0.1, 0.15, 0], [0, 0, 0.6], 1, true);
    k.add(box(0.05, 0.19, 0.17), GLOW, [-0.1, 0.15, 0], [0, 0, 0.6]);
  },
  merchant(k) {
    k.add(ball(1, 14, 10), GOLD, [0, -0.07, 0], [0, 0, 0], [0.22, 0.2, 0.17]);
    k.add(cyl(0.13, 0.07, 0.11, 10), GOLD, [0, 0.18, 0], [0, 0, 0], 1, true);
    k.add(ring(0.08, 0.022, 14), DARK, [0, 0.12, 0], [Math.PI / 2, 0, 0]);
    k.add(cyl(0.09, 0.09, 0.03, 16), GLOW, [0, -0.06, 0.165], [Math.PI / 2, 0, 0]);
  },
  seer(k) {
    for (const s of [-1, 1]) k.add(tube([[-0.29, 0, 0], [0, s * 0.19, 0.03], [0.29, 0, 0]], [0.012, 0.034, 0.012], 7, 14), GOLD);
    k.add(ball(0.1, 14, 10), GLOW);
    for (let i = -1; i < 2; i++) k.add(tube([[i * 0.13, 0.21 - Math.abs(i) * 0.04, 0], [i * 0.19, 0.33 - Math.abs(i) * 0.05, 0]], [0.018, 0.004], 5, 3), GOLD);
  },
};

export class Town {
  constructor(game) {
    const { map, group } = game.zones.town;
    this.game = game;
    this.group = group;
    this.time = 0;
    this.rng = makeRng(77);
    const start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };

    this.npcs = map.npcs.map(({ id, x, z }) => {
      map.cells[z * map.size + x] = 2; // chặn ô NPC để người chơi không đi xuyên qua, đường đi tự vòng tránh
      const at = { x: toWorld(x), z: toWorld(z) };
      return new Person(game, group, { id, ...NPCS[id] }, at.x, at.z, facing(at, start));
    });
    const spots = walkSpots(map, this.rng);
    // Nhóm tán gẫu đứng gần chỗ xuất phát để người chơi thấy ngay thành có người ở.
    let corner = null;
    for (const s of spots) {
      const d = Math.hypot(s.x - start.x, s.z - start.z);
      if (d > 4 && (!corner || d < corner.d)) corner = { s, d };
    }
    this.spots = spots.filter((s) => s !== corner?.s);
    this.talkers = corner ? TALKERS.map((def, i) => {
      const a = i * 2.094 + 0.4, x = corner.s.x + Math.sin(a) * 0.8, z = corner.s.z + Math.cos(a) * 0.8;
      return new Person(game, group, def, x, z, a + Math.PI);
    }) : [];
    const walkers = WALKERS.slice(0, this.spots.length).map((def, i) => new Person(game, group, def, this.spots[i].x, this.spots[i].z, i * 2));
    this.people = [...this.npcs, ...this.talkers, ...walkers];

    this.#markers();
    this.#anvil();
    const gate = ({ x, z }, look) => { const at = { x: toWorld(x), z: toWorld(z) }; return { ...at, yaw: facing(at, start), ...look }; };
    this.portal = new Portal(game, group, gate(map.portal, { kind: 'portal', name: 'Cổng Hầm Mộ' }));
    this.exit = new Portal(game, group, gate(map.exit, { kind: 'exit', name: 'Ra Hoang Dã', color: 0x59c26a, deep: 0x0f5a3a }));
    Object.defineProperty(this.exit, 'name', { get: () => `Ra ${REGIONS[game.zones.outside].name}` }); // cổng dẫn về vùng ghé gần nhất
    // Quay mặt về camera, không theo hướng quảng trường, để xoáy hư không luôn thấy chính diện.
    this.tear = Object.assign(new Portal(game, group, { ...gate(map.rift), yaw: 0, kind: 'rift', color: 0xb060ff, deep: 0x3a0a6a }), { use: () => game.debt?.enter() || game.ui.rift.open() });
    Object.defineProperty(this.tear, 'name', { get: () => (game.debt?.calls ? 'Vết Nứt gọi tên ngươi' : game.rift?.open ? 'Vết Nứt Hư Vô' : 'Vết Nứt đang ngủ') });
    this.stone = new WaypointStone(game, game.zones.town);
    const smith = this.npcs.find((n) => n.id === 'smith');
    this.verdict = new VerdictMark(game, group, { grave: { x: start.x - 10.8, z: start.z - 0.4 }, well: { x: start.x - 1.6, z: start.z - 1.4 }, stall: { x: smith.x - 1.9, z: smith.z + 0.4 }, oar: { x: start.x + 1.5, z: start.z - 1.5 } });
    this.bellAt = { x: start.x - 1.6, z: start.z - 1.4 };
    this.toll = this.rung = 0;
    this.streets = new Streets(game, group, map, { x: start.x, z: start.z - 2 }); // tâm là miệng giếng
    this.fixed = [...this.npcs, this.portal, this.exit, this.tear, ...this.stone.targets];
    this.guests = new Settlers(game, group); // khách và người được cứu, có mặt theo truyện
    this.props = new DeedProps(game, game.zones.town);
    this.update(0); // đặt mọi thứ vào chỗ trước khi màn hình bắt đầu được vẽ
  }

  /** Về thành mà chuông nhỏ đã treo: chuông kêu ba tiếng thật, cả phố ngẩng lên. */
  chime() {
    this.streets.welcome();
    if (this.game.story?.choice === 'bell') Object.assign(this, { toll: TOLL.n * TOLL.gap + 1, rung: 0 });
  }

  get targets() { return [...this.fixed, ...this.streets.targets, ...this.guests.targets, ...this.props.targets]; }

  // `range` nhỏ hơn dùng khi hỏi theo điểm trỏ chuột.
  interactAt(x, z, range) { return pressTarget(this.game, this.targets, x, z, REACH, range); }

  get nearest() {
    const { player, zones } = this.game;
    return zones.inTown ? this.interactAt(player.x, player.z) : null;
  }

  #markers() {
    this.iconMat = makeMaterial(0xffc46a);
    this.uMark = { value: 0 };
    this.markers = this.npcs.map((npc) => {
      const group = new THREE.Group(), icon = new THREE.Mesh(build(ICONS[npc.id]), this.iconMat);
      icon.rotation.order = 'YXZ';
      const uHot = { value: 0 };
      const plate = billboard({ uTime: this.uMark, uHot }, 0.62, 0.35, /* glsl */`
        uniform float uTime, uHot; varying vec2 vP;
        void main(){
          float d = abs(vP.x)+abs(vP.y), r = length(vP), e = fwidth(d);
          float edge = smoothstep(.02+e, .01, abs(d-.86)), inner = smoothstep(.012+e, .004, abs(d-.76))*.45;
          float glint = pow(.5+.5*cos(atan(vP.y,vP.x)-uTime*1.7), 12.);
          float halo = exp(-r*r*4.)*(.22+.4*uHot)*smoothstep(1.,.7,r);
          vec3 gold = vec3(1.,.62,.24);
          gl_FragColor = vec4(gold*((edge+inner)*(.75+glint*1.6+uHot)+halo), smoothstep(.87,.84,d)*.58);
        }`);
      plate.renderOrder = 6;
      group.add(icon, plate);
      this.group.add(group);
      return { group, icon, uHot, npc };
    });
    this.ring = this.game.effects.createAura(0xffb45a, 1.15);
    this.ring.visible = false;
    this.group.add(this.ring);
  }

  #anvil() {
    const smith = this.npcs.find((n) => n.id === 'smith');
    if (!smith?.rig.animator) return;
    smith.hammer = smith.rig.weaponTip;
    smith.hammer.position.set(...HAMMER_TIP);
    const IRON = mat(0x6a6e78, 0.92, 0.38), WOOD = mat(0x5a3d26, 0, 0.95), HOT = mat(0x5a2008, 0.2, 0.6, 1);
    this.forgeMat = makeMaterial(0xff6a1c);
    const top = ANVIL.y - 0.03, anvil = solid(build((k) => {
      k.add(cyl(0.2, 0.235, 0.46, 11), WOOD, [0, 0.23, 0], [0, 0, 0], 1, true);
      for (const y of [0.1, 0.37]) k.add(ring(0.222 - y * 0.05, 0.014, 20), IRON, [0, y, 0], [Math.PI / 2, 0, 0]);
      k.add(box(0.34, 0.08, 0.21), IRON, [0, 0.5, 0], [0, 0, 0], 1, true);
      k.add(box(0.17, top - 0.68, 0.13), IRON, [0, (top + 0.42) / 2, 0], [0, 0, 0], 1, true);
      k.add(box(0.42, 0.14, 0.18), IRON, [0, top - 0.07, 0], [0, 0, 0], 1, true);
      k.add(tube([[0.2, -0.06, 0], [0.32, -0.035, 0], [0.45, -0.005, 0]], [0.075, 0.055, 0.006], 8, 6), IRON, [0, top, 0]);
      k.add(box(0.3, 0.03, 0.05), HOT, [0.08, top + 0.015, 0], [0, 0.15, 0]);
    }), this.forgeMat, this.group);
    const { x, z, yaw } = smith.home, s = Math.sin(yaw), c = Math.cos(yaw);
    anvil.position.set(x + ANVIL.x * c + ANVIL.z * s, 0, z - ANVIL.x * s + ANVIL.z * c);
    anvil.rotation.y = yaw;
    const spark = { x: anvil.position.x, y: ANVIL.y, z: anvil.position.z, count: 14, color: 0xffd27a, color2: 0xff4a10, speed: 3.4, spread: 0.75, up: 1.2, gravity: 11, drag: 1.2, size: 0.055, life: 0.6, blend: 'add' };
    const clang = { x: spark.x, z: spark.z, volume: 0.35 };
    smith.onStrike = () => {
      this.heat = 1;
      if (!this.game.running) return;
      this.game.particles.emit(spark);
      this.game.audio.play('equip', clang);
    };
    this.heat = 0;
  }

  update(dt) {
    const time = (this.time += dt), { nearest } = this;
    if (this.toll > 0) {
      if (this.rung < TOLL.n && TOLL.n * TOLL.gap + 1 - this.toll >= this.rung * TOLL.gap) { this.rung++; this.game.audio.play('chime', { ...this.bellAt, volume: 0.8 }); }
      this.toll = Math.max(0, this.toll - dt);
    }
    for (const p of this.people) p.update(dt, time, this);
    if (this.game.zones.inTown) for (const o of [this.guests, this.props]) o.update(dt, nearest);
    this.uMark.value = this.iconMat.userData.u.uTime.value = time;
    const filming = Boolean(this.game.ui?.tale.shot); // máy quay đang cận mặt: dấu hiệu nghề và vòng sáng dưới chân nhường chỗ
    this.ring.visible = nearest?.kind === 'npc' && !filming;
    if (this.ring.visible) this.ring.position.set(nearest.x, 0.05, nearest.z);
    for (const { group, icon, uHot, npc } of this.markers) {
      uHot.value += ((npc === nearest ? 1 : 0) - uHot.value) * (1 - Math.exp(-dt * 8));
      group.visible = !filming;
      group.position.set(npc.x, npc.rig.height + (npc.def.mark ?? 0.85) + Math.sin(time * 1.8 + npc.x) * 0.07, npc.z);
      group.scale.setScalar(1 + uHot.value * 0.22);
      // Ngửa về phía camera cố định 45 độ, chỉ đung đưa nhẹ để luôn đọc được hình.
      icon.rotation.set(-0.7, Math.PI / 4 + Math.sin(time * 1.1 + npc.z) * 0.45, 0);
    }
    if (this.forgeMat) {
      const f = this.forgeMat.userData.u;
      this.heat *= Math.exp(-dt * 5);
      f.uTime.value = time;
      f.uGlow.value = 0.7 + this.heat * 0.9;
    }
    this.portal.update(dt, nearest);
    this.exit.update(dt, nearest);
    this.tear.update(dt, nearest);
    if (!this.game.rift?.open) this.tear.uGate.uPower.value = 0.18;
    this.stone.update(dt, nearest);
    this.verdict.update(dt, this.toll);
    this.streets.update(dt, this.game.player ?? this.stone.targets[0]);
    const hush = this.streets.choice === 'keeper'; // giấu kín thì phố vắng: nhóm tán gẫu về nhà, chỉ còn người đi tuần
    for (const p of this.people) if (hush && p.kind !== 'npc' && p.def.held !== 'halberd') p.rig.group.visible = false;
  }
}
