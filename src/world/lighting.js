import * as THREE from 'three';
import { HALLS } from './themes/halls.js';
import { flameSources, flicker } from './torches.js';

/** Hướng từ mặt đất lên mặt trăng: chiếu xiên qua mặt tường +X và đổ bóng tường vào phòng. */
export const MOON_DIR = new THREE.Vector3(0.42, 1, -0.5).normalize();
/** Sắc độ mỗi vùng; số đèn không đổi nên chuyển vùng không phải biên dịch lại shader. */
export const MOODS = {
  dungeon: { fog: 0x070a10, density: 0.0175, sky: 0x93a0bd, ground: 0x4a4038, ambient: 0.62, moon: 0xafc3f5, moonPower: 1.8, lamp: 330 },
  // Tầng 2 ngập nước, xanh rêu; tầng 3 tím than, tối hơn để lửa tà nổi; hang đất nâu ẩm.
  crypt2: { fog: 0x061210, density: 0.02, sky: 0x86b8ae, ground: 0x34443a, ambient: 0.66, moon: 0x9fe0d0, moonPower: 1.6, lamp: 330 },
  crypt3: { fog: 0x0d0716, density: 0.0185, sky: 0x9a86c8, ground: 0x3c3048, ambient: 0.62, moon: 0xc0a4ff, moonPower: 1.6, lamp: 330 },
  den: { fog: 0x0f0a06, density: 0.02, sky: 0xb8a288, ground: 0x4e3a28, ambient: 0.6, moon: 0xe0c8a4, moonPower: 1.4, lamp: 340 },
  // Hoàng hôn trên thành: nắng cuối ngày hổ phách, bóng ngả tím.
  town: { fog: 0x17111a, density: 0.011, sky: 0xa394b8, ground: 0x6b4a34, ambient: 0.95, moon: 0xffc898, moonPower: 1.9, lamp: 220 },
  // Đêm trăng ngoài trời: lạnh nhưng đủ sáng để thấy bầy quái từ xa.
  wild: { fog: 0x0c1420, density: 0.0085, sky: 0x9db4dc, ground: 0x3c4450, ambient: 0.92, moon: 0xb4ccff, moonPower: 2.6, lamp: 260 },
};
// Đêm Huyết Nguyệt: đỏ dồn vào trời, sương và bóng; mặt đất giữ xám để vùng cảnh báo đỏ vẫn đọc được.
const BLOOD = { fog: new THREE.Color(0x26050b), sky: new THREE.Color(0xb86a78), ground: new THREE.Color(0x3a3036), moon: new THREE.Color(0xf2978a) };
const FIRE = 0xff8a3c;
const TORCH_SLOTS = 5, SHADOW_HALF = 23, SHADOW_MAP = 2048;

export class Lighting {
  constructor(scene, dungeon) {
    // Màu và cường độ do setMap đặt theo MOODS.
    this.scene = scene;
    scene.fog = new THREE.FogExp2(0, 0);
    scene.background = new THREE.Color();
    this.sky = new THREE.HemisphereLight();
    scene.add(this.sky);

    const moon = this.moon = new THREE.DirectionalLight();
    moon.castShadow = true;
    moon.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    Object.assign(moon.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 1, far: 70 });
    moon.shadow.normalBias = 0.04;
    moon.shadow.bias = -0.0004;
    moon.shadow.radius = 1.6;

    const lamp = this.lamp = new THREE.SpotLight(0xffd2a4, 330, 19, 0.66, 1, 2);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.camera.near = 2;
    lamp.shadow.normalBias = 0.03;
    lamp.shadow.bias = -0.0006;
    lamp.shadow.radius = 3;
    scene.add(moon, moon.target, lamp, lamp.target);

    const point = (color, range) => {
      const light = new THREE.PointLight(color, 0, range, 2);
      scene.add(light);
      return light;
    };
    this.slots = Array.from({ length: TORCH_SLOTS }, () => ({ light: point(FIRE, 13), source: null, level: 0, wanted: false }));
    this.flashes = Array.from({ length: 2 }, () => ({ light: point(0xffffff, 16), life: 0, duration: 1, power: 0 }));
    this.nextFlash = 0;
    this.setMap(dungeon);

    // Lưới texel của shadow map theo hệ trục ánh sáng, để bóng không rung khi camera trượt.
    this.right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), MOON_DIR).normalize();
    this.up = new THREE.Vector3().crossVectors(MOON_DIR, this.right);
  }

  setMap(map) {
    const mood = map.mood ?? HALLS[map.region]?.mood ?? MOODS[map.region] ?? MOODS[map.town ? 'town' : map.wild ? 'wild' : 'dungeon'], { scene, sky, moon, lamp } = this;
    scene.fog.color.set(mood.fog);
    scene.fog.density = mood.density;
    scene.background.set(mood.fog);
    sky.color.set(mood.sky);
    sky.groundColor.set(mood.ground);
    sky.intensity = mood.ambient;
    moon.color.set(mood.moon);
    moon.intensity = mood.moonPower;
    lamp.intensity = mood.lamp;
    this.mood = mood;
    this.sources = flameSources(map);
    for (const s of this.sources) s.slot = null;
    for (const s of this.slots) Object.assign(s, { source: null, level: 0, wanted: false });
  }

  /** Trăng đỏ tới đâu, 0 tới 1. Chỉ đổi màu và cường độ của đèn sẵn có. */
  stain(k) {
    const { scene, sky, moon, mood } = this;
    scene.fog.color.set(mood.fog).lerp(BLOOD.fog, k);
    scene.background.copy(scene.fog.color);
    scene.fog.density = mood.density * (1 + 0.35 * k);
    sky.color.set(mood.sky).lerp(BLOOD.sky, k);
    sky.groundColor.set(mood.ground).lerp(BLOOD.ground, k);
    moon.color.set(mood.moon).lerp(BLOOD.moon, k);
    moon.intensity = mood.moonPower * (1 + 0.15 * k);
  }

  #assignTorches(focus) {
    for (const s of this.slots) s.wanted = false;
    for (const s of this.sources) {
      // Đuốc đang sáng được ưu tiên một chút để hai đuốc cách đều không tranh nhau.
      s.d = ((s.x - focus.x) ** 2 + (s.z - focus.z) ** 2) * (s.slot ? 0.75 : 1);
      s.picked = false;
    }
    for (let i = 0; i < TORCH_SLOTS; i++) {
      let best = null;
      for (const s of this.sources) if (!s.picked && s.d < 625 && (!best || s.d < best.d)) best = s;
      if (!best) break;
      best.picked = true;
      if (best.slot) best.slot.wanted = true;
    }
    for (const slot of this.slots) {
      if (slot.wanted || slot.level > 0) continue;
      if (slot.source) slot.source.slot = slot.source = null;
      for (const s of this.sources) {
        if (!s.picked || s.slot) continue;
        s.slot = slot;
        slot.source = s;
        slot.wanted = true;
        slot.light.color.set(s.color ?? FIRE);
        // Đèn đứng cách tường: sát quá thì mảng đá ngay sau ngọn lửa cháy trắng.
        slot.light.position.set(s.x + s.nx * 1.25, s.y + (s.nx || s.nz ? 0.55 : 1.3), s.z + s.nz * 1.25);
        break;
      }
    }
  }

  update(dt, time, focus) {
    const { right, up, moon, lamp } = this, step = (SHADOW_HALF * 2) / moon.shadow.mapSize.x; // PostFX đổi cỡ bản đồ bóng theo mức chất lượng
    const r = focus.dot(right), u = focus.dot(up);
    moon.target.position.copy(focus)
      .addScaledVector(right, Math.round(r / step) * step - r)
      .addScaledVector(up, Math.round(u / step) * step - u);
    moon.position.copy(moon.target.position).addScaledVector(MOON_DIR, 35);
    lamp.position.set(focus.x + 3.6, 9, focus.z + 3.6);
    lamp.target.position.set(focus.x, 0, focus.z);

    this.#assignTorches(focus);
    for (const s of this.slots) {
      s.level = Math.min(1, Math.max(0, s.level + (s.wanted ? dt : -dt) * 2.2));
      s.light.intensity = s.source ? 34 * Math.sqrt(s.source.scale) * s.level * flicker(time, s.source.phase) : 0;
    }
    for (const f of this.flashes) {
      f.life = Math.max(0, f.life - dt);
      f.light.intensity = f.power * (f.life / f.duration) ** 2;
    }
  }

  flash(x, y, z, color, intensity, duration) {
    const f = this.flashes[this.nextFlash];
    this.nextFlash = (this.nextFlash + 1) % this.flashes.length;
    f.light.position.set(x, y, z);
    f.light.color.set(color);
    f.power = intensity;
    f.life = f.duration = Math.max(duration, 0.01);
  }
}
