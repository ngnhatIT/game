import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Cloth } from './cloth.js';

const models = {};
const CLIP = { idle: 'idle', walk: 'run', attack: 'attack1', cast: 'nova', spin: 'cleave', stun: 'hurt', dead: 'dead', spawn: 'revive' };
const DEFS = {
  necromancer: {
    height: 2.15, scale: 1.1, glow: 0x1dffb0,
    // Chân lưỡi và mũi lưỡi trong hệ của xương vũ khí (Y dọc cán, Z về phía lưỡi).
    blades: { 0: [[0, 1.02, 0.1], [0, 0.72, 1.12]], 3: [[0, 1.05, 0.12], [0, 0.61, 1.38]] },
  },
};

export async function loadModels() {
  const loader = new GLTFLoader();
  await Promise.all(Object.keys(DEFS).map(async (type) => {
    models[type] = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${type}.glb`);
  }));
}

export const hasModel = (type) => type in DEFS;

function makeMaterial(source, uFlash) {
  const m = source.clone();
  m.side = THREE.DoubleSide;
  m.color.setScalar(1.7);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = uFlash;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlash;')
      .replace('#include <opaque_fragment>', `float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);
        outgoingLight += (diffuseColor.rgb * 0.6 + 0.03) * vec3(0.75, 0.95, 1.3) * rim * 1.6; // viền trăng tách nhân vật khỏi nền tối
        outgoingLight = mix(outgoingLight, vec3(0.85, 0.1, 0.07), uFlash);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'skinned-rig';
  return m;
}

export class SkinnedRig {
  constructor(type) {
    const def = (this.def = DEFS[type]), { scene, animations } = models[type];
    this.height = def.height;
    this.group = new THREE.Group();
    const root = clone(scene);
    root.scale.setScalar(def.scale);
    this.group.add(root);
    this.uFlash = { value: 0 };
    this.parts = {};
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      this.material ??= makeMaterial(o.material, this.uFlash);
      o.material = this.material;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false; // khung bao tính ở tư thế nghỉ, vung tay ra ngoài sẽ bị cắt oan
      this.parts[o.name] = o;
    });
    const weapon = root.getObjectByName('weapon');
    this.weaponBase = new THREE.Object3D();
    this.weaponTip = new THREE.Object3D();
    weapon.add(this.weaponBase, this.weaponTip);

    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {};
    for (const clip of animations) {
      const a = this.mixer.clipAction(clip);
      a.play();
      a.timeScale = 0; // thời gian do game đặt để nhịp chạm khớp với sát thương
      a.setEffectiveWeight(0);
      this.actions[clip.name] = a;
    }
    this.cloth = new Cloth(root, def.scale);
    this.time = Math.random() * 10;
    this.phase = 0;
    this.hurt = 1;
    this.glow = 1;
    this.glowColor = new THREE.Color(def.glow);
    this.material.emissive.copy(this.glowColor);
    this.setOutfit({ armor: 0, weapon: 0 });
    this.reset();
  }

  // Bản mẫu có hai bậc: Huyền Thoại (3) và còn lại (0).
  setOutfit({ armor, weapon }) {
    const tier = (rarity) => (rarity === 3 ? 3 : 0);
    for (const name in this.parts) {
      const [, slot, n] = name.match(/^(armor|weapon)(\d)$/) ?? [];
      if (slot) this.parts[name].visible = Number(n) === tier(slot === 'armor' ? armor : weapon);
    }
    const [base, tip] = this.def.blades[tier(weapon)];
    this.weaponBase.position.set(...base);
    this.weaponTip.position.set(...tip);
  }

  update(dt, anim) {
    this.time += dt;
    let name = anim.clip ?? CLIP[anim.state];
    if (this.hurt < 1) {
      this.hurt += dt / 0.32;
      if (name === 'idle') name = 'hurt';
    }
    this.phase = (this.phase + dt * 1.15 * (anim.speed ?? 1)) % 1;
    if (name !== this.current) {
      this.fade = name === 'idle' || name === 'run' ? 0.14 : 0.07;
      this.current = name;
    }
    const a = this.actions[name], d = a.getClip().duration;
    // Lùi khỏi khung cuối một chút: mixer coi đúng `duration` là quay về đầu.
    const end = d - 1e-3;
    a.time = name === 'idle' ? this.time % d : name === 'run' ? this.phase * d : Math.min(end, (name === 'hurt' ? this.hurt : anim.t ?? 0) * d);
    const step = Math.min(1, dt / this.fade);
    let sum = 0;
    for (const k in this.actions) {
      const act = this.actions[k];
      act.weight = k === name ? Math.min(1, act.weight + step) : Math.max(0, act.weight - step);
      sum += act.weight;
    }
    if (sum < 1) a.weight += 1 - sum;
    for (const k in this.actions) this.actions[k].setEffectiveWeight(this.actions[k].weight);
    this.mixer.update(0);
    this.group.updateMatrixWorld(true);
    this.cloth.update(dt, this.group);

    this.uFlash.value = this.uFlash.value > 0.01 ? this.uFlash.value * Math.exp(-dt * 11) : 0;
    this.material.emissiveIntensity = this.glow * (2.4 + 0.6 * Math.sin(this.time * 2.6));
  }

  flash(amount = 1) {
    this.uFlash.value = Math.max(this.uFlash.value, amount);
    this.hurt = 0;
  }

  setGlow(k = 1) { this.glow = k; }

  setTint(hex) { this.material.emissive.copy(this.glowColor); if (hex != null) this.material.emissive.set(hex); }

  reset() {
    for (const k in this.actions) this.actions[k].weight = k === 'idle' ? 1 : 0;
    this.current = 'idle';
    this.fade = 0.14;
    this.hurt = 1;
    this.uFlash.value = 0;
    this.cloth.fresh = true;
    this.setGlow();
    this.setTint(null);
  }
}
