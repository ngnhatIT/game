import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Cloth } from './cloth.js';
import { CLIP, DEFS } from './defs/index.js';
import { RARITIES } from '../loot/items.js';
import { DYES, OUTFITS } from '../loot/outfits.js';
import { MARK } from '../fx/calm.js';

const models = {}, loader = new GLTFLoader();

export async function loadModels() {
  await Promise.all(Object.keys(DEFS).filter((type) => !DEFS[type].lazy).map(loadModel));
}

// Boss vùng chỉ nạp khi tới vùng của nó, để màn mở đầu không phải chờ thêm.
export async function loadModel(type) {
  models[type] ??= await loader.loadAsync(`${import.meta.env.BASE_URL}models/${type}.glb`);
}

// Trang phục rời: nạp khi có người mặc, giữ lại cho lần sau; nạp hỏng thì lần mặc kế tiếp thử lại.
const outfits = {}, coming = {};
export function loadOutfit(id) {
  return (coming[id] ??= loader.loadAsync(`${import.meta.env.BASE_URL}models/outfits/${id}.glb`).then(({ scene }) => {
    const armor = scene.getObjectByName('armorX'), weapon = scene.getObjectByName('weaponX');
    if (!armor || !weapon) throw new Error(`outfits/${id}.glb thiếu lưới`);
    outfits[id] = { armor, weapon };
  }).catch((error) => {
    delete coming[id];
    throw error;
  }));
}

export const hasModel = (type) => type in DEFS;

const NO_DYE = { value: new THREE.Vector4(0, 0, 0, 0) }; // xyz màu nhuộm, w độ ăn màu
function makeMaterial(source, uFlash, rim = 1, uDye = NO_DYE) {
  const m = source.clone();
  m.userData = { edge: { value: new THREE.Color(0) }, mark: { value: 1 } }; // màu viền thân, đen là không có; `mark`: alpha ghi vào ảnh cảnh
  m.side = THREE.DoubleSide;
  m.color.setScalar(SKIN);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = uFlash;
    shader.uniforms.uRim = { value: rim };
    shader.uniforms.uDye = uDye;
    shader.uniforms.uEdge = m.userData.edge;
    shader.uniforms.uMark = m.userData.mark;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlash, uRim, uMark;\nuniform vec3 uEdge;\nuniform vec4 uDye;')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float shadeOf = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, uDye.rgb * shadeOf * 2.6, uDye.w * (1.0 - metalnessFactor) * smoothstep(0.42, 0.16, shadeOf)); // vải và da sẫm mới ăn màu, xương thì không`)
      .replace('#include <opaque_fragment>', `float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);
        outgoingLight += (diffuseColor.rgb * 0.6 + 0.03) * vec3(0.75, 0.95, 1.3) * rim * uRim * (0.7 + 2.6 * max(dot(normal, (viewMatrix * vec4(0.35, 0.83, -0.43, 0.0)).xyz), 0.0)); // viền trăng tách nhân vật khỏi nền tối, sáng hơn ở phía có trăng (MOON_DIR)
        outgoingLight += uEdge * (rim + 0.03 + 0.25 * min(shadeOf, 0.2)); // phớt cả thân: vân sẫm không chìm thành khối đen
        outgoingLight = mix(outgoingLight, vec3(0.85, 0.1, 0.07), uFlash * 0.6); // chừa lại hình khối, không thành tượng nhựa đỏ lẫn vào vùng báo đòn
        #include <opaque_fragment>
        #ifdef OPAQUE
        gl_FragColor.a = uMark; // không trộn nên alpha rảnh: postfx đọc lại để biết chỗ nào có quái dưới lớp chiêu
        #endif`);
  };
  m.customProgramCacheKey = () => 'skinned-rig';
  return m;
}

// Đốm sáng tròn mờ dần ra mép, dùng chung cho mọi quầng nhẫn.
let halo;
export function haloTexture() {
  if (halo) return halo;
  const n = 32, data = new Uint8Array(n * n * 4).fill(255);
  for (let i = 0; i < n * n; i++) {
    const d = Math.hypot((i % n) + 0.5 - n / 2, Math.floor(i / n) + 0.5 - n / 2) / (n / 2);
    data[i * 4 + 3] = 255 * Math.max(0, 1 - d) ** 2;
  }
  halo = new THREE.DataTexture(data, n, n);
  halo.magFilter = halo.minFilter = THREE.LinearFilter;
  halo.needsUpdate = true;
  return halo;
}

const SKIN = 1.7; // nâng sáng vân bề mặt cho hợp ánh đèn hầm
export class SkinnedRig {
  constructor(type) {
    const def = (this.def = DEFS[type]), { scene, animations } = models[type];
    this.height = def.height;
    this.group = new THREE.Group();
    const root = clone(scene);
    root.scale.setScalar(def.scale);
    this.group.add(root);
    this.uFlash = { value: 0 };
    this.uDye = { value: new THREE.Vector4(0, 0, 0, 0) };
    this.cloths = [];
    this.parts = {};
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      this.material ??= makeMaterial(o.material, this.uFlash, def.shade && 0.25);
      if (def.ghost) this.material.transparent = true; // bật một lần: đổi lúc chạy là biên dịch lại shader
      if (def.shade) this.material.color.setScalar(def.shade); // đá than phải tối hơn nền dưới ánh trăng
      // Giáp và vũ khí của người chơi có vật liệu riêng để nhuộm và đổi màu sáng; cùng shader nên không phải biên dịch thêm.
      const apart = def.wardrobe && o.name.match(/^(armor|weapon)/)?.[1];
      o.material = apart ? this.#cloth(apart, this.material, def.glow) : this.material;
      o.skeleton = (this.skeleton ??= o.skeleton); // các mảnh cùng một skin: dùng chung một texture xương thay vì mỗi mảnh một cái
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false; // khung bao tính ở tư thế nghỉ, vung tay ra ngoài sẽ bị cắt oan
      this.parts[o.name] = o;
    });
    const weapon = root.getObjectByName('weapon');
    this.weaponBase = new THREE.Object3D();
    this.weaponTip = new THREE.Object3D();
    weapon.add(this.weaponBase, this.weaponTip);

    if (def.ring) {
      this.ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      this.ring.position.set(...def.ring.at);
      this.ring.scale.setScalar(def.ring.size);
      root.getObjectByName(def.ring.bone).add(this.ring);
    }

    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {};
    for (const clip of animations) {
      const a = this.mixer.clipAction(clip);
      a.play();
      a.timeScale = 0; // thời gian do game đặt để nhịp chạm khớp với sát thương
      a.setEffectiveWeight(0);
      this.actions[clip.name] = a;
    }
    this.clips = { ...CLIP, ...def.clips };
    this.cloth = new Cloth(root, def.scale, def.cloth);
    this.time = Math.random() * 10;
    this.phase = 0;
    this.hurt = 1;
    this.glow = 1;
    this.glowColor = new THREE.Color(def.glow);
    this.material.emissive.copy(this.glowColor);
    this.setOutfit({ armor: 0, weapon: 0, ring: null });
    this.reset();
  }

  #cloth(slot, source, glow) {
    const m = makeMaterial(source, this.uFlash, 1, slot === 'armor' ? this.uDye : NO_DYE);
    m.color.setScalar(SKIN);
    m.userData.glow = new THREE.Color(glow);
    m.emissive.copy(m.userData.glow);
    this.cloths.push(m);
    return m;
  }

  // Gắn lưới của trang phục rời vào bộ xương đang có; chưa nạp thì nạp rồi mặc lại, trong lúc chờ vẫn giữ hình cũ.
  #fit(id, slot) {
    const name = `${slot}:${id}`;
    if (this.parts[name]) return true;
    const source = outfits[id]?.[slot];
    if (!source) {
      loadOutfit(id).then(() => this.setOutfit(this.wanted), (error) => console.warn(`Chưa tải được trang phục ${id}`, error));
      return false;
    }
    const o = new THREE.SkinnedMesh(source.geometry, this.#cloth(slot, source.material, OUTFITS[id].glow));
    o.name = name;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = o.visible = false;
    o.bind(this.skeleton, source.bindMatrix); // cùng script dựng xương nên thứ tự và tư thế nghỉ trùng khớp
    this.parts.body.parent.add(o);
    this.parts[name] = o;
    return true;
  }

  // `armor`, `weapon`: độ hiếm (đồng đội, hai bậc: Huyền Thoại trở lên và còn lại) hoặc id trong OUTFITS (người chơi).
  setOutfit(want) {
    this.wanted = want;
    const { armor, weapon, ring, dye } = want;
    const suit = (slot, v) => {
      const def = OUTFITS[v];
      if (def?.file && this.def.outfits) return this.#fit(v, slot) ? v : this.worn?.[slot] ?? 0;
      const own = this.def.suits?.[v]; // lớp có vài hình trong model gốc, mỗi bộ trang phục chọn một: lưới armor<n>, weapon<n>
      if (own !== undefined) return own;
      return (def?.tier ?? (def ? 3 : v)) >= 3 && this.def.blades[3] ? 3 : 0;
    };
    const worn = (this.worn = { armor: suit('armor', armor), weapon: suit('weapon', weapon) });
    for (const name in this.parts) {
      const [, slot, id] = name.match(/^(armor|weapon):?(.+)$/) ?? [];
      if (slot) this.parts[name].visible = id === String(worn[slot]);
    }
    if (this.uDye) {
      // Lớp không có lưới riêng cho từng bộ thì mặc giáp quý nhuộm theo màu bộ đó.
      const tone = dye ? DYES[dye].color : this.def.outfits ? null : OUTFITS[armor]?.tone;
      this.uDye.value.set(...(tone ? new THREE.Color(tone).toArray() : [0, 0, 0]), tone ? 1 : 0);
      this.glowColor.set(OUTFITS[this.def.outfits ? worn.armor : armor]?.glow ?? this.def.glow); // mắt sọ sáng cùng màu trang phục
      if (!this.tinted) this.material.emissive.copy(this.glowColor);
    }
    const [base, tip] = (this.def.outfits && OUTFITS[worn.weapon]?.blades) || this.def.blades[worn.weapon];
    this.weaponBase.position.set(...base);
    this.weaponTip.position.set(...tip);
    if (!this.ring) return;
    this.ring.visible = ring !== null;
    if (this.ring.visible) this.ring.material.color.set(RARITIES[ring].color);
  }

  update(dt, anim) {
    this.time += dt;
    if (anim.state === 'dead') this.material.userData.mark.value = 1; // xác không còn là mối nguy, khỏi kẻ bóng dáng
    let name = this.actions[anim.clip] ? anim.clip : this.clips[anim.state]; // lớp chưa có động tác riêng thì diễn theo trạng thái
    if (this.hurt < 1) {
      this.hurt += dt / 0.32;
      if (name === 'idle') name = 'hurt';
    }
    this.phase = (this.phase + dt * (this.def.stride ?? 1.15) * (anim.speed ?? 1)) % 1;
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

    if (this.def.ghost) this.material.opacity += (this.fadeTo - this.material.opacity) * Math.min(1, dt * 9);
    this.uFlash.value = this.uFlash.value > 0.01 ? this.uFlash.value * Math.exp(-dt * 11) : 0;
    this.material.emissiveIntensity = this.glow * (2.4 + 0.6 * Math.sin(this.time * 2.6));
    for (const m of this.cloths) m.emissiveIntensity = this.material.emissiveIntensity;
  }

  flash(amount = 1) {
    this.uFlash.value = Math.max(this.uFlash.value, amount);
    this.hurt = 0;
  }

  setGlow(k = 1) { this.glow = k; }

  /** Độ đục muốn tới; chỉ loại có `ghost` mới mờ được. */
  setFade(k = 1) { if (this.def.ghost) this.fadeTo = k; }

  // Lớp giáp rời của Khổng Lồ Tro: vỡ ra rồi đúc lại.
  setShell(on) { this.parts.armor0.visible = on; }

  // Khiên băng của Lữ Khách: mỗi nấc rụng một mảng, nứt từ nấc đầu; 0 là vỡ hẳn.
  setGuard(stage) {
    for (let i = 1; i <= 3; i++) this.parts[`guard${i}`].visible = i <= stage;
    this.parts.cracks.visible = stage === 1 || stage === 2;
  }

  setTint(hex) {
    this.tinted = hex != null;
    this.material.emissive.copy(this.glowColor);
    if (hex != null) this.material.emissive.set(hex);
    for (const m of this.cloths) hex == null ? m.emissive.copy(m.userData.glow) : m.emissive.set(hex);
  }

  // Nhuộm cả da lẫn áo; null là trả màu gốc.
  dye(hex) { this.material.color.set(hex ?? 0xffffff).multiplyScalar((this.def.shade ?? SKIN) * (hex == null ? 1 : 1.6)); }

  // Viền sáng quanh thân: tinh anh mang màu dấu ấn, đứng trong tối vẫn nhận ra. Chỉ quái có viền này nên ghi dấu luôn cho postfx.
  setEdge(hex, k = 1) {
    const { edge, mark } = this.material.userData;
    edge.value.set(hex).multiplyScalar(k);
    mark.value = hex ? MARK : 1;
  }

  reset() {
    for (const k in this.actions) this.actions[k].weight = k === 'idle' ? 1 : 0;
    this.current = 'idle';
    this.fade = 0.14;
    this.hurt = 1;
    this.uFlash.value = 0;
    this.cloth.fresh = true;
    this.material.opacity = this.fadeTo = 1;
    this.setGlow();
    this.setTint(null);
    this.dye(null);
    this.setEdge(0);
  }
}
