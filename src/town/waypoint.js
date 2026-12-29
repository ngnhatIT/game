import * as THREE from 'three';
import { makeMaterial, mat, box, cyl, ring, rock } from '../entities/models/kit.js';
import { rune } from '../entities/models/parts.js';
import { toWorld } from '../world/dungeon.js';
import { billboard, build, solid } from './portal.js';

const COLOR = 0x4fd8ff, DEEP = 0x0b4a86;
const WAKE = 7; // đi ngang trong khoảng này thì trụ tự thức
const BACK = -0.95, TOP = 2.75; // trụ lùi về phía xa camera để người đứng trên bệ không bị che

// Trụ dịch chuyển của vùng đang dựng: ngủ thì đá tối, viên đá nằm trên đỉnh; thức thì chữ sáng, viên đá bay lên, bệ có vòng phép.
export class WaypointStone {
  constructor(game, record) {
    const at = record.map.waypoint;
    this.game = game;
    this.record = record;
    this.targets = [];
    if (!at) return;
    const x = toWorld(at.x), z = toWorld(at.z);
    this.targets.push({ x, z, r: 1.2, kind: 'waypoint', name: 'Trụ dịch chuyển', use: () => this.use() });
    this.time = this.motes = 0;
    this.power = null; // lượt cập nhật đầu lấy thẳng trạng thái: vào lại vùng cũ thì trụ đã sáng sẵn

    const root = new THREE.Group();
    root.position.set(x, 0, z);
    root.rotation.y = Math.PI / 4; // mặt khắc chữ quay về camera
    record.group.add(root);
    const STONE = mat(0x6d7078, 0.05, 0.9), DARK = mat(0x3c3e48, 0.1, 0.85), RUNE = mat(0x0a1420, 0, 0.4, 1);
    this.stoneMat = makeMaterial(COLOR);
    solid(build((k) => {
      k.add(cyl(1.55, 1.68, 0.14, 12), DARK, [0, 0.07, 0], [0, 0, 0], 1, true);
      k.add(cyl(1.28, 1.36, 0.1, 12), STONE, [0, 0.19, 0], [0, 0, 0], 1, true);
      k.add(ring(1.42, 0.035, 36), RUNE, [0, 0.15, 0], [Math.PI / 2, 0, 0]);
      k.add(cyl(0.5, 0.6, 0.3, 4), DARK, [0, 0.37, BACK], [0, Math.PI / 4, 0], 1, true);
      k.add(cyl(0.3, 0.46, 1.7, 4), STONE, [0, 1.35, BACK], [0, Math.PI / 4, 0], 1, true);
      k.add(cyl(0.4, 0.32, 0.14, 4), DARK, [0, 2.26, BACK], [0, Math.PI / 4, 0], 1, true);
      [0.85, 1.32, 1.79].forEach((y, i) => rune(k, RUNE, [0, y, BACK + 0.36 - (y - 0.5) * 0.067], 0.34, i * 3 + 2));
      for (const s of [-1, 1]) {
        k.add(cyl(0.13, 0.2, 0.8, 4), STONE, [s * 1.2, 0.5, -0.5], [0, Math.PI / 4, s * -0.12], 1, true);
        k.add(box(0.13, 0.13, 0.13), RUNE, [s * 1.15, 0.95, -0.5], [0.6, 0.8, 0], 1, true);
      }
    }), this.stoneMat, root);
    this.gem = solid(build((k) => k.add(rock(0.24), RUNE, [0, 0, 0], [0, 0, 0], [0.8, 1.45, 0.8], true)), this.stoneMat, root);

    this.uPower = { value: 0 };
    this.uTime = { value: 0 };
    this.halo = billboard({ uTime: this.uTime, uPower: this.uPower, uColor: { value: new THREE.Color(COLOR) }, uDeep: { value: new THREE.Color(DEEP) } }, 1.9, 0.6, /* glsl */`
      uniform vec3 uColor, uDeep; uniform float uTime, uPower; varying vec2 vP;
      void main(){
        float r = length(vP), a = atan(vP.y, vP.x);
        float rays = fbm(vec2(cos(a),sin(a))*3.+vec2(uTime*.15, r-uTime*.4));
        float g = exp(-r*r*22.)*.8+exp(-r*3.6)*rays*.6;
        gl_FragColor = vec4(mix(uColor, uDeep, smoothstep(.05,.7,r))*g*uPower*smoothstep(1.,.6,r), 0.);
      }`);
    this.halo.position.set(0, TOP, BACK);
    this.halo.renderOrder = 2;
    this.sigil = game.effects.createAura(COLOR, 1.25);
    this.sigil.position.y = 0.27;
    this.sigilColor = new THREE.Color(COLOR);
    root.add(this.halo, this.sigil);

    const wx = x + BACK * Math.SQRT1_2, wz = z + BACK * Math.SQRT1_2;
    this.mote = { x, y: 0.3, z, count: 1, color: COLOR, color2: DEEP, speed: 0.3, spread: 0.5, up: 1.2, drag: 0.4, size: 0.06, life: 2.2, radius: 1.3, blend: 'add' };
    this.burst = { x: wx, y: 1.6, z: wz, count: 60, color: 0xc8f4ff, color2: COLOR, speed: 4.5, spread: 0.9, up: 2, gravity: 3, drag: 1.4, size: 0.1, life: 1.3, radius: 0.4, blend: 'add' };
  }

  use() {
    this.wake();
    this.game.ui.waypoints.open();
  }

  wake() {
    const { game, record } = this;
    if (!game.waypoints.unlock(record.id)) return;
    game.particles.emit(this.burst);
    game.audio.play('reveal');
    game.ui.toast('Trụ dịch chuyển đã thức giấc', '#8fe4ff');
  }

  update(dt, near) {
    if (!this.targets.length) return;
    // Thành được dựng trước `game.waypoints`.
    const { game, targets: [at] } = this;
    if (game.running && Math.hypot(game.player.x - at.x, game.player.z - at.z) < WAKE) this.wake(); // theo vệt dẫn đi ngang cũng tính, khỏi phải đi bộ lại cả vùng
    const awake = game.waypoints?.open.has(this.record.id) ? 1 : 0, time = (this.time += dt);
    this.power = this.power === null ? awake : this.power + (awake - this.power) * (1 - Math.exp(-dt * 3));
    const { power } = this, hot = near === this.targets[0] ? 1.35 : 1, u = this.stoneMat.userData.u;
    u.uTime.value = this.uTime.value = time;
    u.uGlow.value = power;
    this.uPower.value = power * hot;
    this.sigil.material.uniforms.uColor.value.copy(this.sigilColor).multiplyScalar(power * hot * 0.7);
    this.halo.visible = this.sigil.visible = power > 0.01;
    this.gem.position.set(0, 2.5 + power * (TOP - 2.5 + Math.sin(time * 1.6) * 0.07), BACK);
    this.gem.rotation.set(0, time * 0.8 * power, (1 - power) * 1.2); // ngủ thì viên đá đổ nghiêng
    if (!awake || !game.running) return;
    this.motes += dt * 9;
    for (; this.motes > 1; this.motes--) game.particles.emit(this.mote);
  }
}
