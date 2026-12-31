import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Cloth } from './cloth.js';
import { markDye } from './dyeMask.js';
import { CLIP, DEFS } from './defs/index.js';
import { RARITIES } from '../loot/items.js';
import { DYES, OUTFITS } from '../loot/outfits.js';
import { CHIEF, HERO, HUSH, MARK, PACK } from '../fx/calm.js';
import { SCARS, SCAR_GLSL, scarFade } from '../fx/scars.js';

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

const NO_DYE = { value: new THREE.Vector4(0, 0, 0, 0) }; // xyz màu nhuộm; w: 0 không nhuộm, 0,5 sắc của bộ đồ (chỉ vải sẫm), 1 thuốc nhuộm (cả vải sáng)
// Vân gốc sáng tối đa tới đây rồi cong lại: xương, sứ, thép trắng giữ được khối dưới đèn mạnh. Kim loại được sáng hơn vì chỉ hắt lại đèn.
const SURFACE = /* glsl */`
  metalnessFactor = smoothstep(0.18, 0.62, metalnessFactor); // vân nướng để thép ở mức nửa kim loại, trông như sứ
  float peak = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b), roof = mix(0.62, 0.86, metalnessFactor), knee = roof * 0.55;
  if (peak > knee) diffuseColor.rgb *= (knee + (roof - knee) * (1.0 - exp(-(peak - knee) / (roof - knee)))) / peak;
  float warm = (diffuseColor.r - diffuseColor.b) / max(peak, 0.02);
  float weave = (1.0 - metalnessFactor) * smoothstep(0.68, 0.86, roughnessFactor);
  float flesh = (1.0 - metalnessFactor) * (1.0 - weave) * smoothstep(0.35, 0.6, warm) * smoothstep(0.1, 0.3, peak);
  #ifdef USE_MAP
    vec2 wear = vMapUv * 90.0;
    float grime = 0.5 + 0.25 * (sin(wear.x + 2.1 * sin(wear.y * 0.7)) + sin(wear.y * 1.3 + 1.7 * sin(wear.x * 0.9)));
    roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor * (0.62 + 0.6 * grime), 0.16, 1.0), metalnessFactor); // chỗ bóng chỗ xỉn
    diffuseColor.rgb *= mix(1.0, 0.72 + 0.28 * grime, metalnessFactor);
  #endif`;
// Vân nhỏ theo chỗ trên thân lúc đứng nghỉ: sợi dệt, thớ da, xước thép. Chỉ hiện khi máy quay gần; ở cỡ chơi thường nhỏ hơn một điểm ảnh nên bỏ qua hẳn.
const DETAIL = /* glsl */`
  vec3 restX = dFdx(vScar), restY = dFdy(vScar);
  float close = smoothstep(0.0085, 0.0035, max(length(restX), length(restY))) * (1.0 - bit), pore = 0.0;
  if (close > 0.0) {
    vec3 side = abs(cross(restX, restY)), q = vScar;
    vec2 cut = side.z > max(side.x, side.y) ? q.xy : side.x > side.y ? q.zy : q.xz;
    float speck = sNoise(q * 46.0);
    if (metalnessFactor > 0.5) {
      float line = sNoise(vec3(cut.x * 9.0 + cut.y * 5.0, cut.y * 150.0 - cut.x * 60.0, 3.0)), nick = smoothstep(0.78, 0.9, line) * smoothstep(0.35, 0.6, sNoise(q * 11.0));
      pore = -0.5 * nick;
      roughnessFactor = clamp(roughnessFactor + close * (0.16 * (speck - 0.5) + 0.2 * nick), 0.12, 1.0);
      diffuseColor.rgb *= 1.0 + close * (0.45 * nick - 0.14 * smoothstep(0.55, 0.8, speck));
    } else if (weave > 0.4) {
      vec2 yarn = cut * 330.0 + 1.6 * (speck - 0.5);
      pore = 0.5 * sin(yarn.x) * sin(yarn.y) + 0.35 * (speck - 0.5);
      diffuseColor.rgb *= 1.0 + close * (0.24 * pore + 0.1 * (speck - 0.5));
    } else {
      float grain = sNoise(q * vec3(120.0, 88.0, 120.0));
      pore = 0.4 * (grain - 0.5) * (1.0 - 0.6 * flesh);
      diffuseColor.rgb *= 1.0 + close * (0.2 - 0.11 * flesh) * (grain - 0.5);
      roughnessFactor = clamp(roughnessFactor + close * 0.22 * (grain - 0.5), 0.12, 1.0);
    }
    pore *= close;
  }`;
const BUMP = /* glsl */`
  vec3 posX = dFdx(vViewPosition), posY = dFdy(vViewPosition), acrossX = cross(posY, normal), acrossY = cross(normal, posX);
  float facing = dot(posX, acrossX);
  normal = normalize((abs(facing) + 1e-10) * normal - sign(facing) * 0.0022 * (dFdx(pore) * acrossX + dFdy(pore) * acrossY));`;
const LIGHTS = /* glsl */`
  // Gờ lồi bắt sáng: độ cong của lưới theo điểm ảnh, thép sáng viền mảnh, thứ khác thì không.
  vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), n0 = normalize(vNormal);
  float curve = -(dot(dFdx(n0), px) + dot(dFdy(n0), py)) / max(dot(px, px) + dot(py, py), 1e-7);
  float ridge = smoothstep(9.0, 34.0, curve) * metalnessFactor;
  reflectedLight.indirectSpecular *= 1.0 + 1.1 * metalnessFactor;
  reflectedLight.directSpecular *= mix(1.0 - 0.75 * weave, 1.0 + 0.9 * ridge, metalnessFactor);
  reflectedLight.indirectSpecular *= (1.0 - 0.7 * weave) * (1.0 + 1.6 * ridge);
  // Da ánh đỏ ở chỗ chuyển tối, vải có lông tơ sáng nhẹ ở mép.
  float graze = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * flesh * vec3(0.16, 0.035, 0.012);
  reflectedLight.indirectDiffuse *= 1.0 + weave * 1.4 * graze * graze;`;

function makeMaterial(source, uFlash, rim = 1, uDye = NO_DYE, uBlow = { value: new THREE.Vector3() }, person = 0) {
  const m = source.clone();
  m.userData = { edge: { value: new THREE.Color(0) }, mark: { value: 1 }, scar: { value: new THREE.Vector4() }, size: { value: 1 } }; // màu viền thân, đen là không có; `mark`: alpha ghi vào ảnh cảnh
  m.side = THREE.DoubleSide;
  m.color.setScalar(SKIN);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = uFlash;
    shader.uniforms.uRim = { value: rim };
    shader.uniforms.uDye = uDye;
    shader.uniforms.uBlow = uBlow;
    shader.uniforms.uPerson = { value: Number(person) };
    shader.uniforms.uEdge = m.userData.edge;
    shader.uniforms.uMark = m.userData.mark;
    shader.uniforms.uHero = HERO;
    shader.uniforms.uHush = HUSH;
    shader.uniforms.uPack = PACK;
    shader.uniforms.uScar = m.userData.scar;
    shader.uniforms.uSize = m.userData.size;
    // Mảnh mọc theo vùng (regionBits.js): màu riêng từng đỉnh, phần vượt 1 tự sáng. Lưới không có `aBit` đọc ra 0 nên giữ nguyên.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aBit; varying vec3 vBit;\nattribute float aDye; varying float vDye;\nuniform float uSize; varying vec3 vScar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBit = aBit;\nvDye = aDye;\nvScar = position * uSize;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBit; varying float vDye;\nuniform float uFlash, uRim, uMark, uHush, uPack, uPerson;\nuniform vec3 uEdge, uBlow, uHero;\nuniform vec4 uDye;\n' + SCAR_GLSL)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        // Quái đứng trước người chơi thì thủng lỗ chỗ như tường; chỉ địch mới có alpha lớn, bạn đường và dân thành không thủng.
        vec3 hv = (viewMatrix * vec4(uHero, 1.0)).xyz, away = -vViewPosition - hv, toEye = -normalize(hv);
        float ahead = dot(away, toEye), hole = uMark < 1.5 ? 0.0 : smoothstep(0.35, 0.8, ahead) * smoothstep(1.35, 0.7, length((away - toEye * ahead).xy * vec2(1.0, 0.72)));
        if (hole > 0.0) {
          vec2 q = mod(floor(gl_FragCoord.xy), 4.0), h = mod(q, 2.0), w = floor(q * 0.5);
          if ((4.0 * mod(h.x * 2.0 + h.y * 3.0, 4.0) + mod(w.x * 2.0 + w.y * 3.0, 4.0) + 0.5) / 16.0 < hole * 0.78) discard;
        }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float bit = step(0.003, vBit.r + vBit.g + vBit.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, min(vBit, vec3(1.0)), bit); metalnessFactor *= 1.0 - bit; roughnessFactor = mix(roughnessFactor, 0.62, bit);
        float shadeOf = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, uDye.rgb * (0.035 + min(shadeOf, 0.42) * 2.5), step(0.01, uDye.w) * step(1.2 - uDye.w, vDye) * (1.0 - smoothstep(0.12, 0.4, metalnessFactor))); // mặt nạ theo từng mảnh (dyeMask.js), chỉ chừa thêm chỉ kim loại
        ${SURFACE}
        ${DETAIL}
        vec3 scarGlow = uScar.y > 0.0 ? scar(diffuseColor.rgb, roughnessFactor, metalnessFactor, dot(normalize(vNormal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)) : vec3(0.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, max(vBit - 1.0, vec3(0.0)) * 1.6, step(0.003, vBit.r + vBit.g + vBit.b));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHTS}`)
      .replace('#include <opaque_fragment>', `float rim = pow(graze, 2.5), plain = uMark > 1.5 && uMark < ${(MARK * 1.5).toFixed(1)} ? 1.0 - 0.58 * uPack : 1.0; // đông thì quái thường bớt vầng sáng, nhường mắt cho mình và tinh anh
        outgoingLight -= totalEmissiveRadiance * (1.0 - plain);
        totalEmissiveRadiance *= plain;
        rim *= plain;
        outgoingLight += (diffuseColor.rgb * (0.62 - 0.4 * peak) + 0.03) * vec3(0.75, 0.95, 1.3) * rim * uRim * (0.7 + 2.6 * max(dot(normal, (viewMatrix * vec4(0.35, 0.83, -0.43, 0.0)).xyz), 0.0)); // viền trăng tách nhân vật khỏi nền tối, sáng hơn ở phía có trăng (MOON_DIR)
        // Quái thường phớt cả thân cho vân sẫm khỏi chìm; tinh anh chỉ viền và vài mảng loang, chừa chất gốc của da, xương, vải.
        float worn = uMark > ${(MARK * 1.5).toFixed(1)} ? 0.5 * rim + 0.2 * smoothstep(0.56, 0.7, sNoise(vScar * 3.4 + 7.0)) * (0.3 + graze) : 0.03 + 0.25 * min(shadeOf, 0.2);
        outgoingLight += uEdge * plain * (rim + worn);
        vec3 lit = outgoingLight - totalEmissiveRadiance;
        float hot = max(max(lit.r, lit.g), lit.b);
        if (hot > 0.75) outgoingLight -= lit * (1.0 - (0.75 + 0.45 * (1.0 - exp((0.75 - hot) / 0.45))) / hot); // chỗ bóng nhất vẫn dưới ngưỡng lóa, chỉ lõi phát sáng mới được cháy
        // Chớp theo chất ở từng điểm: thịt vải đỏ sẫm, xương ngà, thép trắng ấm; sáng ở phía ăn đòn nên vẫn thấy khối.
        vec3 spark = mix(mix(vec3(0.62, 0.05, 0.035), vec3(0.95, 0.86, 0.66), smoothstep(0.3, 0.5, peak) * (1.0 - smoothstep(0.4, 0.62, warm))), vec3(1.25, 1.1, 0.85), metalnessFactor);
        float struck = max(0.0, -dot(normal, (viewMatrix * vec4(uBlow, 0.0)).xyz));
        if (uPerson > 0.0) { // năm lớp trúng đòn: viền đỏ quanh thân (vũ khí chỉ phớt), chất chỉ lóe ở phía ăn đòn, thân giữ nguyên màu
          outgoingLight = mix(outgoingLight, spark, uFlash * 0.6 * smoothstep(0.55, 1.0, struck) * (1.0 - graze));
          outgoingLight = mix(outgoingLight, vec3(1.35, 0.05, 0.035), min(1.0, uFlash * 1.7) * uPerson * smoothstep(0.52, 0.86, graze) * (0.55 + 0.45 * struck));
        } else outgoingLight = mix(outgoingLight, spark, uFlash * (0.16 + 0.74 * struck));
        outgoingLight = (outgoingLight + scarGlow) * (1.0 + uHush * (uMark < 0.0 ? 1.0 : smoothstep(0.02, 0.2, uFlash))); // mình và con vừa trúng đòn không bị dịu theo nền
        #include <opaque_fragment>
        #ifdef OPAQUE
        gl_FragColor.a = hole > 0.0 ? 1.0 : uMark; // không trộn nên alpha rảnh: postfx đọc lại để biết chỗ nào có quái dưới lớp chiêu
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

// Chất của thân: Combat chọn mảnh văng theo đây, chưa ghi là thịt.
const MATTER = { knight: 'steel', paladin: 'steel', necromancer: 'bone', revenant: 'steel', captain: 'steel', colossus: 'steel', golem: 'bone', skeleton: 'bone', skelmage: 'bone', archer: 'bone', boss: 'bone', shard: 'ice', salter: 'ice' };
// Đòn làm thân giật: lò xo hơi non, mạnh nhất sau chừng 0,05 giây rồi về trong 0,25 giây. Phần gập chia cho từng xương.
const JOLT = { spring: 420, damp: 24, kick: 21, bones: [['spine', 0.55], ['chest', 0.6], ['head', -0.5]] };
const FALL = 1.7; // lúc chết động tác chạy nhanh ở đầu, chậm dần về cuối: quỵ ngay chứ không đứng ngẩn
const HEAT = new THREE.Color(0xff4a12);
const UP = new THREE.Vector3(0, 1, 0), hinge = new THREE.Vector3(), swing = new THREE.Quaternion(), above = new THREE.Quaternion();
const SKIN = 1.7; // nâng sáng vân bề mặt cho hợp ánh đèn hầm
export class SkinnedRig {
  constructor(type) {
    const def = (this.def = DEFS[type]), { scene, animations } = models[type];
    this.height = def.height;
    this.group = new THREE.Group();
    this.matter = MATTER[type] ?? 'flesh';
    const root = (this.root = clone(scene));
    root.scale.setScalar(def.scale);
    this.group.add(root);
    this.uFlash = { value: 0 };
    this.uBlow = { value: new THREE.Vector3() }; // hướng đòn đẩy đi, hệ thế giới
    this.uDye = { value: new THREE.Vector4(0, 0, 0, 0) };
    this.uTrim = { value: new THREE.Vector4(0, 0, 0, 0) }; // vải trên vũ khí và mặt khiên: chỉ ăn thuốc nhuộm, không theo sắc của bộ
    this.cloths = [];
    this.parts = {};
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      this.material ??= makeMaterial(o.material, this.uFlash, def.shade && 0.25, NO_DYE, this.uBlow, def.wardrobe ? 1 : 0);
      if (def.ghost) this.material.transparent = true; // bật một lần: đổi lúc chạy là biên dịch lại shader
      if (def.shade) this.material.color.setScalar(def.shade); // đá than phải tối hơn nền dưới ánh trăng
      // Giáp và vũ khí của người chơi có vật liệu riêng để nhuộm và đổi màu sáng; cùng shader nên không phải biên dịch thêm.
      const apart = def.wardrobe && o.name.match(/^(armor|weapon)/)?.[1];
      if (o.name === 'body' || !this.sized) { // cỡ thân để vân của dấu chiêu to nhỏ như nhau ở mọi loài
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const { min, max } = o.geometry.boundingBox;
        this.sized = this.material.userData.size.value = 2 / Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
      }
      o.material = apart ? this.#cloth(o.name.startsWith('armorbit_hair') ? 'hair' : apart, this.material, def.glow) : this.material; // tóc không ăn màu nhuộm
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

    this.jolt = { x: 0, z: 0, at: 0, speed: 0, age: 9, slide: 0, soft: Math.min(1, 2.2 / def.height) ** 2 }; // to thì ì
    this.spines = JOLT.bones.map(([n, share]) => ({ o: root.getObjectByName(n), q: new THREE.Quaternion(), share })).filter((s) => s.o);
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
    const m = makeMaterial(source, this.uFlash, 1, { armor: this.uDye, weapon: this.uTrim }[slot] ?? NO_DYE, this.uBlow, slot === 'weapon' ? 0.3 : 1);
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

  // Phần phát sáng của lưới dùng chung theo màu của bộ: rìu băng không cháy cam.
  #tintGlow(slot, color) {
    for (const name in this.parts) if (name.startsWith(slot)) {
      const m = this.parts[name].material;
      m.userData.glow?.set(color);
      if (!this.tinted) m.emissive.set(color);
    }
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
      // `armorbit_x`, `weaponbit_x`: mảnh rời (mũ, vai, đầu vũ khí) để các bộ chung một hình vẫn khác dáng; `bits` ghi bộ nào đeo mảnh nào.
      if (slot) this.parts[name].visible = id.startsWith('bit_') ? Boolean(this.def.bits?.[want[slot]]?.includes(id.slice(4))) : id === String(worn[slot]);
    }
    if (this.def.suits) for (const [slot, v] of [['armor', armor], ['weapon', weapon]]) this.#tintGlow(slot, OUTFITS[v]?.glow ?? this.def.glow);
    if (this.uDye) {
      // Lớp không có lưới riêng cho từng bộ thì mặc giáp quý nhuộm theo màu bộ đó.
      const tone = dye ? DYES[dye].color : this.def.outfits ? null : OUTFITS[armor]?.tone;
      this.uDye.value.set(...(tone ? new THREE.Color(tone).toArray() : [0, 0, 0]), tone ? (dye ? 1 : 0.5) : 0);
      if (dye) this.uTrim.value.copy(this.uDye.value); else this.uTrim.value.set(0, 0, 0, 0);
      if (tone) for (const name in this.parts) if (this.parts[name].visible && /^(armor|weapon)/.test(name)) markDye(this.parts[name].geometry, this.parts[name].material);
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
    a.time = name === 'idle' ? this.time % d : name === 'run' ? this.phase * d : Math.min(end, (name === 'hurt' ? this.hurt : anim.state === 'dead' && this.def.wardrobe ? 1 - (1 - (anim.t ?? 0)) ** FALL : anim.t ?? 0) * d);
    const step = Math.min(1, dt / this.fade);
    let sum = 0;
    for (const k in this.actions) {
      const act = this.actions[k];
      act.weight = k === name ? Math.min(1, act.weight + step) : Math.max(0, act.weight - step);
      sum += act.weight;
    }
    if (sum < 1) a.weight += 1 - sum;
    for (const k in this.actions) this.actions[k].setEffectiveWeight(this.actions[k].weight);
    for (const s of this.spines) if (s.bent) s.o.quaternion.copy(s.q); // mixer bỏ qua xương có giá trị không đổi, không trả lại là gập dồn
    this.mixer.update(0);
    this.sway(dt, anim.state === 'dead');
    this.group.updateMatrixWorld(true);
    this.cloth.update(dt, this.group);

    if (this.def.ghost) this.material.opacity += (this.fadeTo - this.material.opacity) * Math.min(1, dt * 9);
    this.uFlash.value = this.uFlash.value > 0.01 ? this.uFlash.value * Math.exp(-dt * 15) : 0;
    if (this.scarLeft > 0) {
      this.scarLeft -= dt;
      const v = this.material.userData.scar.value;
      v.y = this.scarLeft > 0 ? Math.min(1, scarFade(this.scarLife - this.scarLeft, this.scarLife)) : 0;
      v.z = this.time;
    }
    if (this.warmth > 0) {
      this.warmth = Math.max(0, this.warmth - dt * 3);
      this.material.userData.edge.value.copy(HEAT).multiplyScalar(this.warmth * 0.9);
    }
    this.material.emissiveIntensity = this.glow * (2.4 + 0.6 * Math.sin(this.time * 2.6));
    for (const m of this.cloths) m.emissiveIntensity = this.material.emissiveIntensity;
  }

  /** Trúng đòn. `dx`, `dz`: hướng đòn đẩy đi trong thế giới, dài bao nhiêu cũng được; bỏ trống là bị đẩy lùi. Chỉ là hình, không đổi chỗ đứng. */
  flash(amount = 1, dx = 0, dz = 0) {
    this.uFlash.value = Math.max(this.uFlash.value, Math.min(1, amount * 2.2));
    this.hurt = 0;
    const j = this.jolt, yaw = this.group.rotation.y, l = Math.hypot(dx, dz);
    if (l < 1e-4) { dx = -Math.sin(yaw); dz = -Math.cos(yaw); } else { dx /= l; dz /= l; }
    this.uBlow.value.set(dx, 0, dz);
    j.x = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    j.z = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    j.at *= 0.5; // đòn dồn dập thì giật lại từ nửa chừng
    j.speed = JOLT.kick * j.soft * (0.55 + amount);
    j.age = 0;
  }

  // Thân gập theo đòn; đòn cuối thì trượt đi một đoạn rồi mới nằm yên.
  sway(dt, dead) {
    const j = this.jolt, { root } = this;
    j.age += dt;
    if (dead && !j.dead && this.def.wardrobe) j.age < 0.2 ? this.flash(0.7, this.uBlow.value.x, this.uBlow.value.z) : this.flash(0.5); // cú giật cuối, kể cả khi chết vì độc cháy
    if (dead && !j.dead && j.age < 0.2) j.slide = 3.4 * j.soft;
    j.dead = dead;
    if (!j.speed && !j.at && !j.slide) return void (this.bent && this.straighten());
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      j.speed -= (j.at * JOLT.spring + j.speed * JOLT.damp) * step;
      j.at += j.speed * step;
    }
    if (Math.abs(j.at) + Math.abs(j.speed) < 2e-3) j.at = j.speed = 0;
    root.position.x += j.x * j.slide * dt;
    root.position.z += j.z * j.slide * dt;
    j.slide = j.slide > 0.02 ? j.slide * Math.exp(-dt * 7) : 0;
    hinge.set(j.z, 0, -j.x);
    root.quaternion.setFromAxisAngle(hinge, j.at * 0.3);
    hinge.applyAxisAngle(UP, this.group.rotation.y);
    for (const s of this.spines) {
      s.q.copy(s.o.quaternion);
      s.bent = true;
      s.o.parent.getWorldQuaternion(above);
      swing.setFromAxisAngle(hinge, j.at * s.share);
      s.o.quaternion.premultiply(above).premultiply(swing).premultiply(above.invert());
    }
    this.bent = true;
  }

  straighten() {
    this.bent = false;
    this.root.quaternion.identity();
    for (const s of this.spines) s.bent = false;
  }

  /** Dấu chiêu để lại trên thân, `kind` trong SCARS. Trúng lại cùng hệ thì đậm lại; vết máu không đè lên dấu của phép. */
  scar(kind) {
    const def = SCARS[kind], v = this.material.userData.scar.value;
    if (!def) return;
    const live = this.scarLeft > 0, same = live && v.x === def.id;
    if (kind === 'blood' && live && !same && this.scarLeft > this.scarLife * 0.3) return;
    this.scarLife = def.life;
    this.scarLeft = same ? def.life - 0.1 : def.life;
    if (same) return;
    v.set(def.id, 0, this.time, Math.random() * 9);
  }

  /** Người nóng lên, 0 tới 1: da và gân ánh lửa, tự nguội trong chừng 0,3 giây. Lấy đà của Man Tộc dùng mỗi khung. */
  heat(k) { this.warmth = Math.max(this.warmth ?? 0, k); }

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
  setEdge(hex, k = 1, chief = false) {
    const { edge, mark } = this.material.userData;
    edge.value.set(hex).multiplyScalar(k);
    mark.value = hex ? MARK * (chief ? CHIEF : 1) : 1;
  }

  reset() {
    for (const k in this.actions) this.actions[k].weight = k === 'idle' ? 1 : 0;
    this.current = 'idle';
    this.fade = 0.14;
    this.hurt = 1;
    this.uFlash.value = 0;
    this.cloth.fresh = true;
    Object.assign(this.jolt, { at: 0, speed: 0, slide: 0, age: 9, dead: false });
    this.warmth = this.scarLeft = 0;
    this.material.userData.scar.value.y = 0;
    this.root.position.set(0, 0, 0);
    if (this.bent) for (const s of this.spines) s.o.quaternion.copy(s.q);
    this.straighten();
    this.material.opacity = this.fadeTo = 1;
    this.setGlow();
    this.setTint(null);
    this.dye(null);
    this.setEdge(0);
  }
}
