import * as THREE from 'three';
import { CLASSES } from '../classes/index.js';
import { SaveSlot } from '../core/save.js';
import { makeRng } from '../core/rng.js';
import { createRig } from '../entities/models.js';
import { haloTexture } from '../entities/skinnedRig.js';
import { Particles } from '../fx/particles.js';
import { PostFX } from '../fx/postfx.js';
import { SKILLS } from '../combat/skills.js';
import { setCounts } from '../rpg/sets.js';
import { Wardrobe } from '../rpg/wardrobe.js';
import { Builder } from '../world/props.js';
import { instanceProps } from '../world/propModels.js';
import { makeNoiseTexture, makeStoneTextures } from '../world/textures.js';
import { createEmbers, createFlames, createHalos, createSmoke, flicker } from '../world/torches.js';
import { TOWN } from '../world/townProps.js';
import { WILD, flakes, grass, headstone, plume } from '../world/wildProps.js';
import { cssVar, el, flag, num } from './dom.js';
import { calm } from './settings.js';
import { signOf } from './tree.js';

// ---- Phần tính toán, không đụng DOM
const BARE = { armor: 'tang', weapon: 'tang', ring: null, dye: null };

/** Hình đang mặc trong bản lưu; bản lưu cũ hoặc lạ thì mặc đồ đầu game. */
export function outfitOf(data) {
  try {
    const { equipment } = data.player, wardrobe = new Wardrobe();
    wardrobe.load(data.wardrobe);
    return { ...wardrobe.look(equipment, setCounts(equipment)), ring: equipment.ring?.rarity ?? null };
  } catch { return BARE; }
}

/** Ô lưu của từng lớp. `lost`: lớp mà lần chơi trước nạp hỏng (main.js đã cất bản đó đi rồi tải lại trang). */
export function readCards(storage, lost = null) {
  return Object.keys(CLASSES).map((id) => {
    const { data, broken } = new SaveSlot(storage, id);
    return { id, saved: data && { level: data.player?.level ?? '?', depth: data.depth ?? 1 }, broken: Boolean(broken) || id === lost, outfit: outfitOf(data) };
  });
}

const SPEED = 7.4; // như SPEED trong player.js khi lớp không ghi riêng
const STATS = [
  ['Sát thương', (c) => c.base.damage, num], ['Máu', (c) => c.base.maxHp, num], ['Giáp', (c) => c.base.armor, num],
  ['Chí mạng', (c) => c.base.crit, (v) => `${Math.round(v * 100)}%`], ['Tốc độ', (c) => c.speed ?? SPEED, (v) => v.toLocaleString('vi-VN')], ['Tầm đánh', (c) => c.reach, (v) => v.toLocaleString('vi-VN')],
];
/** Chỉ số gốc; `share` là phần so với lớp cao nhất. */
export const statsOf = (cls) => STATS.map(([label, of, text]) => ({ label, text: text(of(cls)), share: of(cls) / Math.max(...Object.values(CLASSES).map(of)) }));

// ---- Màn chuyển
/** Màn che lúc nạp và lúc dựng game. Luồng chính bị chiếm vài giây nên hoạt ảnh của nó chỉ dùng transform và opacity. */
export function createVeil() {
  const node = el('div', 'veil on', document.body), box = el('div', '', node);
  node.setAttribute('role', 'status');
  el('i', 'veil-fire', box);
  const title = el('b', '', box), line = el('span', '', box);
  return {
    raise(name, text) { title.textContent = name; line.textContent = text; node.classList.add('on'); },
    lift() { node.classList.remove('on'); },
  };
}

// ---- Cảnh lửa trại
// Lửa ở thấp phía trước, lệch vào khe giữa người thứ hai và thứ ba: ngọn lửa nằm dưới hàng nhãn tên, không che ai.
const FIRE = { x: 0.02, z: 3.1 };
const SPOTS = [[-3.15, -0.5], [-1.36, -1.35], [0.1, -1.6], [1.6, -1.35], [2.95, -0.5]]; // cung đứng, khe giữa hai người đầu rộng hơn vì cây rìu chĩa sang
const EYE = new THREE.Vector3(0, 2.45, 10.6), LOOK = new THREE.Vector3(0, 1.32, 0), TALL = 5.9, WIDE = 12.2; // khung nhìn ở chỗ lửa: cao, rộng tối thiểu
const ASIDE = 0.125; // phần bề ngang nhường cho bảng bên phải
const HORIZON = 0x101a29, STRIDE = 2.1;
// Dáng đứng của người được chọn: giữ một khung đẹp của động tác có sẵn, nhịp thở nhẹ quanh khung đó.
const POSES = { necromancer: ['drain', 0.2], barbarian: ['roar', 0.5], sorceress: ['cast', 0.36], paladin: ['bless', 0.5], amazon: ['shoot', 0.38] };
const TURN = { barbarian: 0.6 }; // rìu vác ngang: xoay người cho lưỡi chĩa về phía trước, khỏi chồng lên người bên cạnh
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function sky(uniforms) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      void main() {
        vec3 d = normalize(vDir), moon = normalize(vec3(-0.3, 0.032, -1.0));
        vec2 p = d.xy / max(-d.z, 0.05);
        float up = clamp(d.y * 2.6, 0.0, 1.0), off = length(p - moon.xy / -moon.z);
        vec3 c = mix(vec3(0.026, 0.044, 0.074), vec3(0.003, 0.006, 0.016), sqrt(up));
        vec2 cell = floor(p * 95.0), f = fract(p * 95.0) - 0.5; float h = hash(cell);
        c += vec3(0.55, 0.68, 0.9) * step(0.985, h) * smoothstep(0.22, 0.0, length(f)) * (0.45 + 0.35 * sin(uTime * (1.0 + h * 40.0) + h * 900.0)) * up;
        float disc = smoothstep(0.0485, 0.046, off), seas = texture2D(uNoise, p * 2.3).r;
        c = mix(c, vec3(1.0, 1.1, 1.22) * (0.3 + 0.95 * seas * seas), disc);
        c += vec3(0.1, 0.15, 0.24) * exp(-off * 5.5) + vec3(0.17, 0.22, 0.3) * exp(-off * 17.0);
        // Mây mỏng trôi ngang trăng, mép bắt sáng.
        float cloud = smoothstep(0.42, 0.78, texture2D(uNoise, p * vec2(0.26, 0.85) + vec2(uTime * 0.0022, 0.0)).r * 0.65 + texture2D(uNoise, p * vec2(0.7, 2.1) + vec2(uTime * 0.004, 0.3)).g * 0.35);
        c = mix(c, vec3(0.012, 0.019, 0.032) + vec3(0.2, 0.27, 0.36) * exp(-off * 6.5), cloud * 0.82);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

/** Các dải sương đứng nối nhau về xa, tách bia mộ khỏi rừng; dải gần bắt màu lửa. */
function mist(uniforms) {
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vWorld; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; varying vec3 vWorld; varying vec2 vUv;
      void main() {
        vec2 q = vec2(vWorld.x * 0.021 + vWorld.z * 0.37, vWorld.y * 0.055);
        float n = texture2D(uNoise, q + vec2(uTime * 0.006, uTime * 0.001)).r * 0.6 + texture2D(uNoise, q * 2.3 - vec2(uTime * 0.009, 0.0)).b * 0.4;
        float a = smoothstep(0.3, 0.72, n) * smoothstep(0.0, 0.16, vUv.y) * pow(max(1.0 - vUv.y, 0.0), 1.6) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float warm = exp(-length(vec2(vWorld.x, vWorld.z - 2.4)) * 0.3);
        gl_FragColor = vec4(mix(vec3(0.05, 0.075, 0.115), vec3(0.3, 0.12, 0.045), warm), a * 0.72);
      }`,
  });
  return [[-3.6, 3], [-7, 4], [-11, 5.5], [-16, 7.5], [-23, 10]].map(([z, h], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(70, h), material);
    m.position.set(0, h / 2 - 0.15, z);
    m.renderOrder = 6 - i;
    return m;
  });
}

function earth(rng) {
  const g = new THREE.PlaneGeometry(90, 60, 180, 120).rotateX(-Math.PI / 2).translate(0, 0, -16), { position: p, uv } = g.attributes, tint = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), far = Math.hypot(x, z - 0.4);
    p.setY(i, smooth(5.5, 12, far) * (0.16 * Math.sin(x * 0.9 + 1.3 * Math.sin(z * 0.5)) + 0.13 * Math.sin(z * 1.1 + x * 0.4)) + smooth(14, 40, -z) * 2.4 - 0.01);
    uv.setXY(i, x / 2.5, z / 2.5);
    // Quanh lửa đất nện ấm, xa thì đất ẩm lẫn rêu; sát lửa cháy sẫm.
    const near = smooth(7, 3, far), k = (0.62 + 0.3 * rng.next()) * (0.55 + 0.45 * smooth(0.5, 1.5, Math.hypot(x - FIRE.x, z - FIRE.z)));
    tint.set([(0.4 + 0.3 * near) * k, (0.42 + 0.14 * near) * k, (0.4 - 0.08 * near) * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  g.computeVertexNormals();
  return g;
}

/** Nghĩa địa ven rừng: bia quanh trại, hàng rào, lăng mộ, nhà nguyện trên đồi, rừng khô vây kín. */
function graveyard(rng) {
  const b = new Builder(), extra = { cloth: new Builder(), glow: new Builder(), flames: [] };
  const put = (x, z, yaw, draw, k = 1, y = 0) => {
    b.at(x, y, z, yaw);
    b.frame.scale(new THREE.Vector3(k, k, k));
    extra.cloth.frame.copy(b.frame);
    extra.glow.frame.copy(b.frame);
    draw(b, rng, extra, {});
  };
  put(FIRE.x, FIRE.z, 0.3, TOWN.campfire, 0.42);
  put(-5.6, 1.9, 1.1, WILD.log, 0.8);
  for (const [x, z, yaw, k] of [[-6.4, -2.6, 0.5, 1.15], [-4.6, -5.1, 0.2, 1.3], [-1.9, -5.8, -0.1, 1.05], [1.1, -5.3, 0.1, 1.35], [3.9, -5.7, -0.25, 1.1], [6.2, -3.4, -0.45, 1.25], [8.3, -5.2, -0.5, 1.2], [-8.6, -5.2, 0.5, 1.2]]) put(x, z, yaw, WILD.tomb, k);
  for (let i = 0; i < 26; i++) put(rng.range(-19, 19), rng.range(-17, -8), rng.range(-0.4, 0.4), (o, r) => headstone(o, r, 0, 0, r.range(1, 1.7)));
  for (let i = 0; i < 8; i++) if (i !== 4) put(-15.5 + i * 4.1, -9.4 - Math.abs(i - 4) * 0.15, rng.range(-0.06, 0.06), WILD.fence, 1.15);
  put(-8.6, -12.2, 0.45, WILD.mausoleum, 1.45);
  put(8.8, -11.5, -0.4, WILD.ruin, 1.6);
  put(4.5, -40, -0.3, TOWN.chapel, 1, 2.2);
  // Rừng: hàng trong thưa, hàng ngoài dày; chừa một khoảng hở cho trăng.
  for (let i = 0; i < 46; i++) {
    const x = (i / 45 - 0.5) * 58 + rng.range(-0.8, 0.8), z = rng.range(-27, -13) + Math.abs(x) * 0.28;
    if (x > -8.5 && x < -3.2) continue;
    put(x, z, rng.range(0, 6.28), (o, r, e) => WILD.deadTree(o, r, e, { size: r.range(1, 1.7) }), 1, smooth(14, 40, -z) * 2.4);
  }
  for (const [x, z, size] of [[-7.6, 1.9, 1.35], [-10.2, -2.6, 1.5], [9.8, -1.6, 1.5], [-5.9, -8.6, 1.15], [6.9, -8.2, 1.3]]) put(x, z, rng.range(0, 6.28), (o, r, e) => WILD.deadTree(o, r, e, { size }));
  for (const [x, z, k] of [[-5.2, 0.5, 0.75], [5.4, 0.2, 0.8], [6.3, 3, 0.6]]) put(x, z, rng.range(0, 6.28), WILD.boulder, k);
  for (let i = 0; i < 150; i++) {
    const a = rng.range(0, 6.28), far = 4.9 + 11 * rng.next() ** 1.4, x = Math.cos(a) * far, z = Math.sin(a) * far * 0.9 - 1.4;
    if (z < 0.6 || (z < 6 && Math.abs(x - 1) > 5.5)) put(x, z, a, (o, r) => (i % 3 ? grass(o, r, [0.6, 0.6, 0.42]) : plume(o, r, [0.6, 0.62, 0.5], [1.5, 1.45, 1.25])));
  }
  for (let i = 0; i < 16; i++) put(rng.range(-6, 6), rng.range(-4, 5), 0, (o, r) => flakes(o, r, 12, 1.3, [0.04, 0.1], [[0.7, 0.4, 0.2], [0.5, 0.36, 0.24], [0.4, 0.4, 0.3]]));
  return { b, extra };
}

class Camp {
  constructor(renderer, cards) {
    this.renderer = renderer;
    const scene = (this.scene = new THREE.Scene()), rng = makeRng(1897);
    scene.fog = new THREE.FogExp2(HORIZON, 0.026);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.5, 200);
    this.uniforms = { uTime: { value: 0 }, uNoise: { value: makeNoiseTexture(rng) } };

    const { b, extra } = graveyard(rng);
    const stone = new THREE.MeshStandardMaterial({ ...makeStoneTextures({ size: 512, pattern: 'rock', seed: 7 }), vertexColors: true, metalness: 0 });
    stone.normalScale.setScalar(0.55);
    // Đạo cụ nướng sẵn: ở đây không có ánh lửa nướng, bụi đất hay chỗ khoét che người chơi, nên các số ấy để trống. uFocus đặt ngay trước ống kính (xem place).
    const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    dark.needsUpdate = true;
    Object.assign(this.uniforms, { uBake: { value: dark }, uSpan: { value: 1 }, uFocus: { value: new THREE.Vector3() }, uDirt: { value: new THREE.Vector4(0, 0, 0, 0) }, uDust: { value: new THREE.Vector4(0, 0, 0, 0) } });
    instanceProps(scene, b.props, this.uniforms);
    const props = new THREE.Mesh(b.build(), stone), ground = new THREE.Mesh(earth(rng), stone);
    props.castShadow = props.receiveShadow = ground.receiveShadow = true;
    const glow = new THREE.Mesh(extra.glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    const hearth = [[0, 0.11, 0, 0.6], [-0.13, 0.08, 0.05, 0.4], [0.14, 0.08, 0.03, 0.44]].map(([x, y, z, scale], i) => ({ x: FIRE.x + x, y, z: FIRE.z + z, nx: 0, nz: 0, scale, phase: i * 2.1 }));
    scene.add(sky(this.uniforms), ...mist(this.uniforms), ground, props, glow,
      createHalos([{ ...hearth[0], y: 0.55 }], this.uniforms), createFlames([...hearth, ...extra.flames], this.uniforms),
      createSmoke([{ ...hearth[0], y: 1, scale: 0.55 }], this.uniforms), createEmbers(hearth, this.uniforms));

    const moon = new THREE.DirectionalLight(0x9fbcff, 2.1), fire = (this.fire = new THREE.PointLight(0xff8a40, 0, 26, 1.15));
    moon.position.set(-9, 13, -17);
    moon.castShadow = true;
    Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 60 });
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.normalBias = 0.04;
    fire.castShadow = true;
    fire.shadow.mapSize.set(1024, 1024);
    fire.shadow.camera.near = 0.3;
    fire.shadow.normalBias = 0.04;
    fire.shadow.radius = 4;
    // Đèn phụ trước mặt: lửa ở dưới thấp, thiếu nó thì mặt chìm hẳn trong mũ trùm.
    const face = new THREE.DirectionalLight(0xffb27a, 0.55);
    face.position.set(2, 4, 9);
    // Hai đèn đi theo người được chọn: đèn chính trung tính ấm chiếu chếch cho rõ da, vải, thép; đèn màu lớp chỉ hắt viền từ sau lưng.
    this.key = new THREE.SpotLight(0xfff0dc, 0, 16, 0.2, 0.75, 1);
    this.back = new THREE.PointLight(0xffffff, 0, 2.1, 1.2);
    scene.add(new THREE.HemisphereLight(0x7d95c4, 0x4a3524, 0.5), moon, fire, face, this.key, this.key.target, this.back);

    this.particles = new Particles(scene);
    this.heroes = cards.map((card, i) => this.#hero(card, SPOTS[i]));
    this.postfx = new PostFX(renderer, scene, this.camera);
    this.postfx.setRegion('wild', true);
    this.eye = EYE.clone();
    this.look = LOOK.clone();
    this.mouse = { x: 0, y: 0 };
    this.flare = 0;
    this.leaving = 0;
  }

  #hero({ id, outfit }, [x, z]) {
    const cls = CLASSES[id], rig = createRig(cls.rig), facing = -x * 0.13 + (TURN[id] ?? 0);
    rig.setOutfit?.(outfit);
    // Quầng dưới chân người được chọn, màu của lớp.
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTexture(), color: cls.gleam, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    mark.position.y = 0.05;
    rig.group.add(mark);
    rig.group.position.set(x, 0, z);
    this.scene.add(rig.group);
    const edges = [rig.material, ...(rig.cloths ?? [])].flatMap((m) => m.userData.edge ?? []);
    return { cls, rig, mark, edges, home: { x, z }, front: { x: Math.max(-2.65, x * 0.93), z: z + 1.1 }, pose: POSES[id] ?? null, facing, yaw: facing, lit: 0, hot: false, act: -1, length: (rig.actions?.[rig.clips?.cast]?.getClip().duration ?? 1.1) * 1.15 };
  }

  resize(w, h) {
    this.aspect = w / h;
    this.camera.aspect = this.aspect;
    this.camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.max(TALL, WIDE / this.aspect) / 2 / EYE.z));
    this.camera.updateProjectionMatrix();
    this.postfx.setSize(w, h);
  }

  choose(i, still) {
    this.at = i;
    const h = this.heroes[i];
    if (still) return Object.assign(h.rig.group.position, h.front);
    h.act = 0;
    h.burst = false;
    this.flare = 1;
    this.particles.emit({ x: FIRE.x, y: 0.7, z: FIRE.z, count: 46, spread: 0.45, speed: 3.4, up: 1.2, gravity: -0.6, drag: 1.2, size: 0.07, life: 1.7, radius: 0.35, color: 0xffa040, color2: 0xff3a08 });
  }

  #walk(h, i, dt) {
    const { rig } = h, p = rig.group.position, to = i === this.at ? h.front : h.home, dx = to.x - p.x, dz = to.z - p.z, left = Math.hypot(dx, dz), anim = { state: 'idle' };
    let yaw = h.facing;
    if (left > 0.02) {
      const go = Math.min(1, (STRIDE * dt) / left);
      p.x += dx * go;
      p.z += dz * go;
      anim.state = 'walk';
      anim.speed = 0.62;
      yaw = Math.atan2(dx, dz);
    } else if (h.act >= 0) {
      h.act += dt / h.length;
      if (h.act < 1) { anim.state = 'cast'; anim.t = h.act; } else h.act = -1;
      if (h.act > 0.42 && !h.burst) {
        h.burst = true;
        this.particles.emit({ x: p.x, y: 0.25, z: p.z, count: 60, spread: 0.7, speed: 2.6, up: 2.2, drag: 1.6, size: 0.1, life: 1.4, radius: 0.8, color: h.cls.gleam, color2: h.cls.dash[1] });
      }
    }
    if (anim.state === 'idle' && i === this.at && h.pose && rig.actions?.[h.pose[0]]) { // lớp thiếu động tác thì đứng nghỉ như thường
      h.breath = (h.breath ?? 0) + dt;
      Object.assign(anim, { state: 'cast', clip: h.pose[0], t: h.pose[1] + 0.012 * Math.sin(h.breath * 1.7) });
    }
    h.yaw += Math.atan2(Math.sin(yaw - h.yaw), Math.cos(yaw - h.yaw)) * (1 - Math.exp(-dt * 9));
    rig.group.rotation.y = h.yaw;
    const k = 1 - Math.exp(-dt * 7);
    // Viền rất mỏng: nhiều hơn nữa là phủ màu lên cả thân, mất hết chất liệu.
    h.lit += ((h.hot ? 0.4 : i === this.at ? 0.12 : 0) - h.lit) * k;
    for (const e of h.edges) e.value.set(h.cls.gleam).multiplyScalar(h.lit);
    h.mark.material.opacity += ((i === this.at ? 0.42 : 0) - h.mark.material.opacity) * k;
    if (i === this.at && Math.random() < dt * 14) this.particles.emit({ x: p.x, y: 0.08, z: p.z, color: h.cls.gleam, color2: h.cls.dash[1], spread: 0.35, speed: 0.5, up: 0.5, gravity: -0.35, drag: 0.6, size: 0.06, life: 1.9, radius: 0.95 });
    rig.update(dt, anim);
  }

  #light(h, dt) {
    const { key, back } = this, p = h.rig.group.position, k = this.lamp ? 1 - Math.exp(-dt * 6) : 1;
    this.lamp = true;
    key.target.position.lerp(P.set(p.x, 1.15, p.z), k);
    key.position.set(key.target.position.x - 2.6, 5.4, key.target.position.z + 6.2);
    key.intensity = 24;
    back.position.lerp(P.set(p.x + 0.25, 2.3, p.z - 1.2), k);
    back.color.lerp(TINT.set(h.cls.gleam), k);
    back.intensity = 10;
  }

  update(dt, time) {
    const { eye, look, camera, fire } = this;
    this.uniforms.uTime.value = time;
    camera.getWorldDirection(this.uniforms.uFocus.value).multiplyScalar(0.1).add(camera.position); // sát ống kính: không đạo cụ nào nằm giữa để bị khoét
    this.heroes.forEach((h, i) => this.#walk(h, i, dt));
    this.#light(this.heroes[this.at], dt);
    this.flare *= Math.exp(-dt * 2.2);
    // Lửa chao nhẹ nên bóng người trên mặt đất cũng lay theo.
    fire.intensity = 38 * flicker(time, 0) * (1 + this.flare * 0.7) * (1 + 0.12 * Math.sin(time * 5.3) * Math.sin(time * 3.1));
    fire.position.set(FIRE.x + 0.05 * Math.sin(time * 7.3), 1.0 + 0.05 * Math.sin(time * 9.7), FIRE.z + 0.05 * Math.sin(time * 6.1));
    if (Math.random() < dt * 7) this.particles.emit({ x: FIRE.x, y: 0.8, z: FIRE.z, spread: 0.35, speed: 1.4, up: 1.3, gravity: -0.35, drag: 0.5, size: 0.055, life: 3.6, radius: 0.35, color: 0xffa040, color2: 0xff3a08 });
    this.particles.setPixelScale(this.renderer.domElement.height);
    this.particles.update(time);

    // Máy quay nghiêng về người được chọn, đẩy vào một chút; lúc rời đi thì lao về phía người đó.
    const h = this.heroes[this.at], x = h.rig.group.position.x, slow = calm() ? 0 : 1, k = 1 - Math.exp(-dt * (this.leaving ? 2.6 : 2.4));
    const aside = ASIDE * TALL * Math.max(this.aspect, WIDE / TALL) * (this.leaving ? 0 : 1);
    eye.x += (x * (this.leaving ? 0.9 : 0.12) + this.mouse.x * 0.35 * slow - eye.x) * k;
    eye.y += (EYE.y - 0.12 + this.mouse.y * 0.14 * slow - (this.leaving ? 0.4 : 0) - eye.y) * k;
    eye.z += (EYE.z - (this.leaving ? 5.2 : 0.9) - eye.z) * k;
    look.x += (x * (this.leaving ? 0.95 : 0.06) - look.x) * k;
    this.aside = (this.aside ?? aside) + (aside - (this.aside ?? aside)) * k;
    camera.position.set(eye.x + this.aside + slow * 0.06 * Math.sin(time * 0.31), eye.y + slow * 0.03 * Math.sin(time * 0.47), eye.z);
    camera.lookAt(look.x + this.aside, look.y, look.z);
    camera.updateMatrixWorld();
  }

  /** Khung bao của một người trên màn hình, theo CSS pixel. */
  frame(i, out) {
    const { rig } = this.heroes[i], p = rig.group.position, { width, height } = this.postfx;
    P.set(p.x, 0, p.z).project(this.camera);
    out.x = (P.x * 0.5 + 0.5) * width;
    out.foot = (0.5 - P.y * 0.5) * height;
    P.set(p.x, rig.height * 1.12, p.z).project(this.camera);
    out.head = (0.5 - P.y * 0.5) * height;
    return out;
  }

  // Lưới và vân dùng chung với model gốc cũng nhả luôn: three tự nạp lại lên card khi game cần tới.
  dispose() {
    const drop = (m) => { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); };
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.skeleton?.dispose();
      if (o.material) drop(o.material);
      if (o.isLight) o.dispose();
    });
    this.uniforms.uNoise.value.dispose();
    this.uniforms.uBake.value.dispose();
    for (const v of Object.values(this.postfx).flat()) if (v !== this.renderer) v?.dispose?.();
    this.renderer.renderLists.dispose();
  }
}
const P = new THREE.Vector3(), TINT = new THREE.Color();

// ---- Bảng bên phải
const LOST = 'Không đọc được tiến trình cũ nên phải bắt đầu ván mới. Bản cũ vẫn được cất trong trình duyệt.';
const stateOf = ({ saved, broken }) => (saved ? `Cấp ${saved.level}, vòng ${saved.depth}` : broken ? 'Bản lưu hỏng' : 'Chưa chơi');

function fillPanel(box, { id, saved, broken }) {
  const cls = CLASSES[id];
  box.replaceChildren();
  cssVar(box, '--cls', `#${cls.gleam.toString(16).padStart(6, '0')}`);
  const head = el('div', 'pick-head', box);
  el('h2', '', head, cls.name);
  el('p', 'pick-role', head, cls.role);
  el('p', 'pick-blurb', head, cls.blurb);
  if (saved) el('p', 'pick-saved', head, `Cấp ${saved.level}. Vòng ${saved.depth}. Đang đợi ở thành Valdrak.`);
  else if (broken) el('p', 'pick-broken', head, LOST);
  const list = el('ul', 'pick-branches', box);
  list.setAttribute('aria-label', 'Ba nhánh kỹ năng');
  for (const b in cls.branches) {
    const row = el('li', '', list), icons = el('span', 'pick-icons');
    row.style.setProperty('--c', cls.colors[b]);
    el('b', '', row, cls.branches[b]);
    row.append(icons);
    for (const [skill] of cls.layout[b].skills.slice(0, 6)) {
      const n = el('i', '', icons), { name } = SKILLS.find((s) => s.id === skill);
      n.innerHTML = signOf(skill);
      n.title = name;
      n.setAttribute('role', 'img');
      n.setAttribute('aria-label', name);
    }
  }
  const stats = el('dl', 'pick-stats', box);
  for (const { label, text, share } of statsOf(cls)) {
    const row = el('div', '', stats);
    el('dt', '', row, label);
    el('dd', '', row, text);
    row.style.setProperty('--v', share);
  }
}

/**
 * Màn lửa trại. Trả về id lớp được chọn khi màn che đã phủ kín và cảnh này đã dọn khỏi bộ nhớ.
 * `lobby`: hộp thoại dùng chung với game (lobby() trong ui.js); `last`: lớp chơi lần cuối; `lost`: xem readCards.
 */
export async function chooseHero({ renderer, storage, last, lost, lobby, veil }) {
  const { game } = lobby, cards = readCards(storage, lost), camp = new Camp(renderer, cards), quit = new AbortController(), { signal } = quit;
  game.applySettings = () => {
    const { master, music, sfx, quality } = game.settings;
    game.audio.setVolume({ master, music, sfx });
    camp.postfx.setQuality(quality);
  };
  game.applySettings();
  game.audio.setRegion('town');
  game.audio.setMusic('town'); // đàn gảy và tiếng củi nổ

  const root = el('main', 'pick', lobby.root);
  root.setAttribute('aria-label', 'Chọn nhân vật');
  const crown = el('header', 'pick-title', root);
  el('h1', '', crown, 'Hầm Mộ Malgrath');
  el('p', '', crown, 'Năm người quanh một đống lửa. Đêm nay chỉ một người xuống mộ.');
  const group = el('fieldset', 'pick-heroes', root);
  el('legend', '', group, 'Nhân vật');
  let at = Math.max(0, cards.findIndex((c) => c.id === (lost ?? last)));
  const spots = cards.map((card, i) => {
    const spot = el('label', 'pick-hero', group), radio = el('input', '', spot), name = el('span', '', spot);
    Object.assign(radio, { type: 'radio', name: 'hero', value: card.id, checked: i === at });
    el('b', '', name, CLASSES[card.id].name);
    el('small', card.broken && !card.saved ? 'bad' : '', name, stateOf(card));
    spot.style.setProperty('--cls', CLASSES[card.id].colors[Object.keys(CLASSES[card.id].colors)[0]]);
    spot.addEventListener('pointerenter', () => { camp.heroes[i].hot = true; });
    spot.addEventListener('pointerleave', () => { camp.heroes[i].hot = false; });
    spot.addEventListener('dblclick', () => go());
    radio.addEventListener('change', () => select(i));
    return { spot, radio, box: {} };
  });
  const panel = el('section', 'pick-panel', root), info = el('div', 'pick-info', panel), row = el('div', 'pick-buttons', panel);
  panel.setAttribute('aria-label', 'Nhân vật đang chọn');
  info.setAttribute('aria-live', 'polite');
  const button = (cls, label, run) => { const n = el('button', cls, row, label); n.addEventListener('click', run); return n; };
  const focus = () => spots[at].radio.focus({ preventScroll: true });
  const press = (run) => () => { game.audio.play('ui'); run(); };
  const start = button('iron-button', '', () => go());
  const wipe = button('plain-button', 'Chơi lại từ đầu', press(() => lobby.confirmWipe(cards[at].id, cards[at].saved.level, focus, () => { new SaveSlot(storage, cards[at].id).clear(); go(); })));
  button('plain-button', 'Cài đặt', press(() => lobby.showSettings('start', focus)));
  button('plain-button', 'Phím tắt', press(() => lobby.showKeys('start', focus)));

  const show = () => {
    fillPanel(info, cards[at]);
    start.textContent = cards[at].saved ? 'Chơi tiếp' : 'Bắt đầu';
    wipe.hidden = !cards[at].saved;
  };
  const select = (i) => {
    at = i;
    spots[i].radio.checked = true;
    camp.choose(i, false);
    show();
    game.audio.play('equip');
    game.audio.play('charge', { volume: 0.5 });
  };
  let going = false, done;
  const chosen = new Promise((resolve) => { done = resolve; });
  const go = () => {
    if (going) return;
    going = true;
    root.inert = true;
    root.classList.add('leaving');
    camp.leaving = 1;
    game.audio.play('launch');
    const { name, blurb } = CLASSES[cards[at].id];
    setTimeout(() => veil.raise(name, blurb), calm() ? 0 : 450);
    setTimeout(done, calm() ? 500 : 1100); // màn che phủ kín rồi mới dựng game
  };

  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => game.audio.unlock(), { signal, capture: true });
  addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], onButton = e.target.tagName === 'BUTTON';
    if (going || e.altKey || e.ctrlKey || e.metaKey) return;
    if (step) {
      e.preventDefault();
      select((at + step + cards.length) % cards.length);
      focus();
    } else if (e.key === 'Enter' && !onButton && !e.repeat) go();
  }, { signal });
  // Bấm ra ngoài không được làm rơi focus khỏi người đang chọn.
  root.addEventListener('mousedown', (e) => { if (!e.target.closest('label, button')) e.preventDefault(); });
  addEventListener('pointermove', (e) => { camp.mouse.x = (e.clientX / innerWidth) * 2 - 1; camp.mouse.y = 1 - (e.clientY / innerHeight) * 2; }, { signal });
  const resize = () => camp.resize(innerWidth, innerHeight);
  addEventListener('resize', resize, { signal });
  resize();
  camp.choose(at, true);
  show();
  focus();

  let before = performance.now(), raf = 0, drawn = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.05, (now - before) / 1000));
    before = now;
    camp.update(dt, now / 1000);
    camp.postfx.render(dt);
    spots.forEach(({ spot, box }, i) => {
      camp.frame(i, box);
      const tall = box.foot - box.head;
      spot.style.transform = `translate(${box.x.toFixed(1)}px,${box.head.toFixed(1)}px)`;
      cssVar(spot, '--h', `${Math.round(tall)}px`);
      flag(spot, 'at', i === at);
    });
    if (++drawn === 3) veil.lift(); // khung đầu còn dịch shader
  };
  raf = requestAnimationFrame(frame);
  await chosen;
  cancelAnimationFrame(raf);
  quit.abort();
  root.remove();
  camp.dispose();
  return cards[at].id;
}
