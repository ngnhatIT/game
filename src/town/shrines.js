import * as THREE from 'three';
import { ball, box, cyl, makeMaterial, mat, ring, rock, tube } from '../entities/models/kit.js';
import { rune, skull } from '../entities/models/parts.js';
import { SHRINES, cofferReady, openCoffer, pray, shrineKinds, shrineReady } from '../rpg/shrines.js';
import { toWorld } from '../world/dungeon.js';
import { billboard, build, solid } from './portal.js';

const FACE = Math.PI / 4; // mặt trước quay về camera
const HOVER = 2.05, REST = 1.3, SEEN = 24, GOLD = 0xffb52e;
const ease = (from, to, dt, rate) => from + (to - from) * (1 - Math.exp(-dt * rate));

// Biểu tượng của từng loại, gốc ở tâm hình. `lit` phát sáng theo màu bàn thờ, tắt thì gần như đen; `dim` là đá thường.
const EMBLEMS = {
  blood(k, lit) {
    const drop = [[0, -0.46], [0.2, -0.42], [0.35, -0.22], [0.36, -0.04], [0.24, 0.2], [0.1, 0.46], [0, 0.72]].map((p) => new THREE.Vector2(...p));
    k.add(new THREE.LatheGeometry(drop, 16), lit);
    for (const s of [-1, 1]) k.add(ball(0.11), lit, [s * 0.52, -0.22, 0], [0, 0, 0], [1, 1.35, 1]);
  },
  fury(k, lit, dim) {
    for (const s of [-1, 1]) {
      const a = s * 0.62, along = (d) => [-Math.sin(a) * d, Math.cos(a) * d, s * 0.05];
      k.add(box(0.17, 0.95, 0.05), lit, along(0.2), [0, 0, a]);
      k.add(cyl(0, 0.12, 0.26, 4), lit, along(0.8), [0, 0, a], [1, 1, 0.35], true);
      k.add(box(0.5, 0.1, 0.12), dim, along(-0.3), [0, 0, a]);
      k.add(cyl(0.05, 0.05, 0.3), dim, along(-0.48), [0, 0, a]);
      k.add(ball(0.09), lit, along(-0.67));
    }
  },
  stone(k, lit, dim) {
    const s = new THREE.Shape().moveTo(-0.5, 0.5).lineTo(0, 0.6).lineTo(0.5, 0.5).lineTo(0.46, -0.05).quadraticCurveTo(0.34, -0.5, 0, -0.72).quadraticCurveTo(-0.34, -0.5, -0.46, -0.05).closePath();
    const plate = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false });
    k.add(plate, lit, [0, 0, -0.1], [0, 0, 0], [1.14, 1.12, 0.8]);
    k.add(plate, dim, [0, 0, -0.03]);
    k.add(box(0.12, 0.95, 0.05), lit, [0, -0.03, 0.09]);
    k.add(box(0.72, 0.12, 0.05), lit, [0, 0.12, 0.09]);
  },
  wisdom(k, lit, dim) {
    for (const s of [-1, 1]) {
      k.add(box(0.62, 0.86, 0.07), dim, [s * 0.32, 0, -0.03], [0, -s * 0.38, 0]);
      k.add(box(0.54, 0.76, 0.08), lit, [s * 0.29, 0, 0.05], [0, -s * 0.38, 0]);
      for (let i = 0; i < 4; i++) k.add(box(0.36, 0.045, 0.02), dim, [s * 0.29, 0.24 - i * 0.16, 0.1], [0, -s * 0.38, 0]);
    }
  },
  demon(k, lit, dim) {
    skull(k, dim, lit, [0, 0, 0], 0.4, { horns: 1 });
    k.add(ring(0.62, 0.035, 26), lit, [0, 0, -0.12]);
  },
};

const halo = (u) => billboard(u, 2.3, 0.7, /* glsl */`
  uniform vec3 uColor; uniform float uTime, uPower; varying vec2 vP;
  void main(){
    float r = length(vP), a = atan(vP.y, vP.x);
    float rays = fbm(vec2(cos(a), sin(a))*2.8+vec2(uTime*.15, r-uTime*.35));
    gl_FragColor = vec4(uColor*(exp(-r*r*6.)*.4+exp(-r*3.2)*rays*.5)*uPower*smoothstep(1., .6, r), 0.);
  }`);

// Phần chung của bàn thờ và rương: đứng yên một chỗ, sáng khi còn dùng được, tắt khi đã dùng.
export class Relic {
  constructor(game, group, { x, z }, color, target) {
    Object.assign(this, { game, color, time: 0, motes: 0 });
    this.target = { x: toWorld(x), z: toWorld(z), r: 1.2, ...target };
    this.root = new THREE.Group();
    this.root.position.set(this.target.x, 0, this.target.z);
    this.root.rotation.y = FACE;
    group.add(this.root);
    this.mat = makeMaterial(color);
    this.u = this.mat.userData.u;
    this.uHalo = { uTime: this.u.uTime, uPower: { value: 0 }, uColor: { value: new THREE.Color(color) } };
    this.aura = game.effects.createAura(color, 2.3);
    this.halo = halo(this.uHalo);
    this.root.add(this.aura, this.halo);
  }

  // `on`: còn dùng được. Dựng lại cảnh thì vào thẳng trạng thái đúng, không diễn lại.
  glow(dt, on, near) {
    const goal = on ? (near ? 1.4 : 1) : 0;
    this.power = this.power === undefined ? goal : ease(this.power, goal, dt, 4);
    this.time += dt;
    this.u.uTime.value = this.time;
    this.uHalo.uPower.value = this.power;
    this.u.uGlow.value = Math.min(1, this.power); // quá 1 thì shader rạch vết nứt sáng khắp thân, che mất hình
    this.aura.visible = this.halo.visible = this.power > 0.03;
    this.aura.scale.setScalar(2.3 * Math.min(1, this.power));
    const { game, target: { x, z } } = this, p = game.player;
    // Trước khi bấm chơi, đồng hồ hạt chạy khác giờ game nên chưa thả hạt.
    if (!on || !game.running || Math.hypot(x - p.x, z - p.z) > SEEN) return;
    for (this.motes += dt * 14; this.motes >= 1; this.motes--) game.particles.emit({ x, y: 0.3, z, color: this.color, radius: 1.1, spread: 0.12, speed: 1.3, drag: 0.3, size: 0.13, life: 2 });
  }

  burst() {
    const { game, color, target: { x, z } } = this;
    game.effects.shockwave(x, z, { radius: 4.5, color, duration: 0.7 });
    game.particles.emit({ x, y: 1.6, z, count: 60, color, radius: 0.5, spread: 1, speed: 5, up: 2, gravity: 4, drag: 1.6, size: 0.22, life: 1.1 });
    game.lighting.flash(x, 2.4, z, color, 60, 0.7);
    game.camera.shake(0.25);
  }
}

class Shrine extends Relic {
  constructor(game, record, i, id) {
    const def = SHRINES[id];
    super(game, record.group, record.map.shrines[i], def.color, { kind: 'shrine', name: `Bàn Thờ ${def.name}`, use: () => this.use() });
    Object.assign(this, { record, i });
    const ROCK = mat(0x6a6c78, 0, 0.92), DARK = mat(0x3c3d48, 0, 0.95), LIT = mat(new THREE.Color(def.color).multiplyScalar(0.12), 0, 0.6, 0.78), VEIN = mat(0x14121a, 0, 0.5, 1);
    solid(build((k) => {
      k.add(cyl(1.3, 1.42, 0.2, 8), DARK, [0, 0.1, 0], [0, FACE / 2, 0], 1, true);
      k.add(cyl(0.98, 1.08, 0.2, 8), ROCK, [0, 0.3, 0], [0, FACE / 2, 0], 1, true);
      k.add(cyl(0.4, 0.62, 0.62, 8), ROCK, [0, 0.7, 0], [0, FACE / 2, 0], 1, true);
      k.add(cyl(0.72, 0.46, 0.2, 8), DARK, [0, 1.08, 0], [0, FACE / 2, 0], 1, true);
      k.add(cyl(0.58, 0.58, 0.03, 20), LIT, [0, 1.18, 0]); // mặt bàn sáng, thấy rõ nhất từ trên cao
      for (const s of [-1, 1]) {
        k.add(tube([[s * 0.85, 0.35, -0.3], [s * 1.2, 1.2, -0.42], [s * 1.08, 2.1, -0.4], [s * 0.62, 2.85, -0.3]], [0.2, 0.17, 0.12, 0.02], 6), ROCK, [0, 0, 0], [0, 0, 0], 1, true);
        rune(k, VEIN, [s * 0.36, 0.72, 0.4], 0.3, 3 + s, s * 0.6);
        k.add(rock(0.17), DARK, [s * 1.12, 0.24, 0.62], [s, 1, 0], 1, true);
        for (const [h, r] of [[0.26, 0.07], [0.16, 0.06]]) k.add(cyl(r, r, h, 8), mat(0xcabf9c), [s * (0.72 + h), 0.4 + h / 2, 0.52 - h]);
      }
      rune(k, VEIN, [0, 0.72, 0.56], 0.34, 6);
    }), this.mat, this.root);
    this.emblem = solid(build((k) => EMBLEMS[id](k, LIT, ROCK)), this.mat, this.root);
    this.halo.position.y = HOVER;
    this.lift = this.ready ? 1 : 0;
  }

  get ready() { return shrineReady(this.game, this.record, this.i); }

  use() {
    const { game: g } = this, r = pray(g, this.record, this.i);
    if (!r.ok) return g.player.deny(r.reason);
    const { name, color, text } = SHRINES[r.id];
    this.burst();
    g.audio.play(r.foe ? 'roar' : 'reveal', this.target);
    if (r.foe) {
      g.effects.beam(this.target, r.foe, { color, duration: 0.9 });
      g.effects.shockwave(r.foe.x, r.foe.z, { radius: 3, color });
    }
    g.ui.toast(`Bàn Thờ ${name}: ${r.foe ? `${r.foe.name} trỗi dậy` : text}`, color);
  }

  update(dt, near) {
    const { ready, emblem } = this;
    this.glow(dt, ready, near === this.target);
    this.lift = ease(this.lift, ready ? 1 : 0, dt, 5);
    // Hết phép thì biểu tượng rơi xuống nằm ngửa trên mặt bàn.
    emblem.position.y = REST + (HOVER - REST + Math.sin(this.time * 1.7) * 0.07) * this.lift;
    emblem.rotation.set(-1.45 + 1.05 * this.lift, Math.sin(this.time * 0.8) * 0.3 * this.lift, 0);
  }
}

class Coffer extends Relic {
  constructor(game, record) {
    super(game, record.group, record.map.chest, GOLD, { kind: 'coffer', name: 'Rương Lớn', use: () => this.use() });
    this.record = record;
    const WOOD = mat(0x5a2d18, 0, 0.8), BRASS = mat(0xb98a35, 0.9, 0.35), LIT = mat(0x2a1a06, 0, 0.5, 1), VOID = mat(0x0a0605);
    solid(build((k) => {
      k.add(box(2.3, 0.14, 1.5), mat(0x4a4b56), [0, 0.07, 0], [0, 0, 0], 1, true);
      k.add(box(1.8, 0.7, 1.05), WOOD, [0, 0.49, 0], [0, 0, 0], 1, true);
      k.add(box(1.86, 0.1, 1.11), BRASS, [0, 0.2, 0], [0, 0, 0], 1, true);
      for (const [w, d, x, z] of [[1.88, 0.09, 0, 0.51], [1.88, 0.09, 0, -0.51], [0.09, 1.11, 0.9, 0], [0.09, 1.11, -0.9, 0]]) k.add(box(w, 0.09, d), BRASS, [x, 0.86, z], [0, 0, 0], 1, true);
      k.add(box(1.7, 0.02, 0.94), VOID, [0, 0.85, 0]);
      for (const x of [-0.62, 0.62]) k.add(box(0.15, 0.74, 1.12), BRASS, [x, 0.49, 0], [0, 0, 0], 1, true);
      k.add(box(0.34, 0.36, 0.08), BRASS, [0, 0.66, 0.55], [0, 0, 0], 1, true);
      k.add(ball(0.09), LIT, [0, 0.66, 0.6]);
      for (const s of [-1, 1]) k.add(ring(0.13, 0.035, 12), BRASS, [s * 0.94, 0.55, 0], [0, Math.PI / 2, 0]);
    }), this.mat, this.root);
    // Nắp có bản lề ở cạnh sau, mở ra vẫn thấy từ camera.
    this.lid = solid(build((k) => {
      const arch = (r, w) => new THREE.CylinderGeometry(r, r, w, 14, 1, false, 0, Math.PI);
      const put = (r, w, m, x = 0) => k.add(arch(r, w), m, [x, 0, 0.52], [0, 0, Math.PI / 2], [0.75, 1, 1]);
      put(0.52, 1.8, WOOD);
      for (const x of [-0.62, 0.62]) put(0.56, 0.15, BRASS, x);
      for (const x of [-0.88, 0.88]) put(0.55, 0.08, BRASS, x);
      k.add(box(1.84, 0.05, 1.07), LIT, [0, 0, 0.52]); // khe sáng quanh miệng rương
      k.add(box(1.7, 0.03, 0.9), VOID, [0, -0.02, 0.52]);
    }), this.mat, this.root);
    this.lid.position.set(0, 0.93, -0.52);
    this.halo.position.y = 0.9;
    this.open = cofferReady(record) ? 0 : 1;
  }

  get ready() { return cofferReady(this.record); }

  use() {
    const { game: g } = this;
    if (!openCoffer(g, this.record)) return;
    this.burst();
    g.audio.play('gamble', this.target);
  }

  update(dt, near) {
    this.glow(dt, this.ready, near === this.target);
    this.open = ease(this.open, this.ready ? 0 : 1, dt, 7);
    this.lid.rotation.x = -1.9 * this.open;
  }
}

// Bàn thờ và rương lớn của vùng đang dựng. Đã dùng hay chưa chỉ nằm trong `record.memo`.
export class Shrines {
  constructor(game, record) {
    this.list = shrineKinds(record.map).map((id, i) => new Shrine(game, record, i, id));
    if (record.map.chest) this.list.push(new Coffer(game, record));
  }

  // Thứ đã dùng không còn là mục tiêu, để `F` cạnh đó nhặt đồ rơi hoặc chọn vật khác.
  get targets() { return this.list.filter((o) => o.ready).map((o) => o.target); }

  update(dt, near) {
    for (const o of this.list) o.update(dt, near);
  }
}
