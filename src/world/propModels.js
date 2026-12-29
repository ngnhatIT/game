import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Đạo cụ nướng sẵn trong public/models/props; thêm gói mới thì ghi tên file (không đuôi) vào đây. Tên lưới trong mọi gói không được trùng nhau.
const PACKS = ['town', 'crypt', 'wild', 'swamp', 'ash', 'abbey', 'frost', 'salt', 'harbor', 'coral', 'gear', 'trinkets', 'arms', 'relics', 'halls_sea', 'halls_deep', 'halls_bone'];
const GAIN = 1.7; // nâng sáng vân đã nướng cho hợp ánh đèn, cùng mức với model nhân vật
const props = {}, loader = new GLTFLoader();

export async function loadProps() {
  await Promise.all(PACKS.map(async (pack) => {
    try {
      const { scene } = await loader.loadAsync(`${import.meta.env.BASE_URL}models/props/${pack}.glb`);
      scene.updateMatrixWorld(true);
      // Ảnh trong gói không giải mã được thì GLTFLoader chỉ để trống vân: xét hết gói trước khi ghi lưới nào, để cả gói cùng lùi.
      scene.traverse((o) => {
        if (o.isMesh && o.name.startsWith('item_') && !['map', 'normalMap', 'emissiveMap', 'roughnessMap'].every((k) => o.material[k])) throw new Error(`${o.name} thiếu vân`);
      });
      scene.traverse((o) => {
        if (!o.isMesh) return;
        // Tọa độ trong file nén 16 bit kèm tỉ lệ ở nút; bung ra số thực trước khi áp tỉ lệ.
        const { position } = o.geometry.attributes;
        o.geometry.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: position.count * 3 }, (_, i) => position.getComponent(Math.floor(i / 3), i % 3)), 3));
        props[o.name] = { geometry: o.geometry.applyMatrix4(o.matrixWorld), material: o.material };
        // Mọi vùng dùng chung: rời một vùng, Zones hủy cảnh của nó thì lưới và ảnh ở đây vẫn phải còn.
        for (const shared of [o.geometry, ...Object.values(o.material).filter((v) => v?.isTexture)]) shared.dispose = () => {};
        o.material.map.anisotropy = 4;
        // Món rơi và món bay cạnh vai dùng thẳng vật liệu này, không khoác vật liệu của vùng. Đèn theo người chiếu gần vai rất mạnh: để GAIN thì giấy và xương cháy trắng.
        if (o.name.startsWith('item_')) { o.material.color.setScalar(0.7); o.material.emissiveIntensity = 0.5; }
      });
    } catch (error) {
      console.warn(`Thiếu gói đạo cụ ${pack}, dùng hình dựng bằng code.`, error); // cảnh vẫn chơi được
    }
  }));
}

/** {geometry, material} của một đạo cụ, hoặc null khi chưa nạp (Node, thiếu file): nơi gọi phải có hình thay. */
export const prop = (name) => props[name] ?? null;

/** Vật liệu của món nằm dưới đất: thêm viền sáng màu `uEdge` để món sẫm không chìm vào nền tối. Món cạnh vai dùng thẳng vật liệu gốc, không viền. */
export function dropMaterial(source, uEdge) {
  const m = source.clone();
  m.customProgramCacheKey = () => 'drop';
  m.onBeforeCompile = (s) => {
    s.uniforms.uEdge = uEdge;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uEdge;')
      .replace('#include <opaque_fragment>', `outgoingLight += uEdge * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);
        #include <opaque_fragment>`);
  };
  return m;
}

/** Vật liệu của đạo cụ trong một vùng: nhận ánh lửa đã nướng, bám đất, phủ tro tuyết và thủng lỗ khi che người chơi như tường đá trong level.js. */
function propMaterial(source, uniforms) {
  const m = source.clone();
  m.color.setScalar(GAIN);
  m.emissiveIntensity = 3;
  m.customProgramCacheKey = () => 'prop';
  m.onBeforeCompile = (s) => {
    for (const k of ['uBake', 'uNoise', 'uSpan', 'uFocus', 'uDirt', 'uDust']) s.uniforms[k] = uniforms[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (instanceMatrix * vec4(position, 1.0)).xyz; vFace = normalize(mat3(instanceMatrix) * normal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; varying vec3 vFace; uniform sampler2D uBake, uNoise; uniform float uSpan; uniform vec3 uFocus; uniform vec4 uDirt, uDust;`)
      .replace('#include <color_fragment>', `
        vec3 toCam = normalize(cameraPosition - uFocus), off = vWorld - uFocus; float ahead = dot(off, toCam);
        if (ahead > 0.9 && vWorld.y > 0.55) {
          float gap = length((viewMatrix * vec4(off - toCam * ahead, 0.0)).xy * vec2(1.0, 0.72));
          vec2 q = mod(floor(gl_FragCoord.xy), 4.0), h = mod(q, 2.0), w = floor(q * 0.5);
          float bayer = (4.0 * mod(h.x * 2.0 + h.y * 3.0, 4.0) + mod(w.x * 2.0 + w.y * 3.0, 4.0) + 0.5) / 16.0;
          if (bayer > 0.1 + smoothstep(0.55, 1.1, gap)) discard;
        }
        #include <color_fragment>
        // Vân nhỏ theo tọa độ world bù cho vật lớn có ít điểm ảnh, và xóa cảm giác hai vật giống hệt nhau.
        vec4 macro = texture2D(uNoise, vWorld.xz * 0.021 + vWorld.y * 0.013), fine = texture2D(uNoise, vec2((vWorld.x + vWorld.z) * 0.31, (vWorld.x - vWorld.z) * 0.31 + vWorld.y * 0.29));
        diffuseColor.rgb *= (0.78 + macro.r * 0.44) * (0.8 + fine.g * 0.4);
        float level = dot(diffuseColor.rgb, vec3(0.3333));
        diffuseColor.rgb = mix(diffuseColor.rgb, uDirt.rgb * (0.4 + level), uDirt.a * smoothstep(0.55, 0.0, vWorld.y + (macro.g - 0.5) * 0.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, uDust.rgb * (0.7 + fine.b * 0.5), uDust.a * smoothstep(0.6, 0.92, vFace.y) * smoothstep(0.42, 0.7, macro.a * 0.5 + fine.g * 0.45));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * texture2D(uBake, (vWorld.xz + vFace.xz * 0.55) / uSpan).rgb;`);
  };
  return m;
}

const dressed = new WeakMap(); // uniforms của vùng -> vật liệu đã khoác cho vùng đó
const WHITE = new THREE.Color(1, 1, 1), TINT = new THREE.Color();

/** Dựng InstancedMesh cho `items`: [{name, matrix: Matrix4 (world), tint?: [r, g, b]}]. `uniforms` là bộ của buildLevel. Tên chưa nạp thì bỏ qua. */
export function instanceProps(scene, items, uniforms) {
  const groups = Map.groupBy(items.filter((i) => props[i.name]), (i) => i.name);
  if (!dressed.has(uniforms)) dressed.set(uniforms, new Map());
  const materials = dressed.get(uniforms);
  for (const [name, list] of groups) {
    const { geometry, material } = props[name];
    if (!materials.has(material)) materials.set(material, propMaterial(material, uniforms));
    const mesh = new THREE.InstancedMesh(geometry, materials.get(material), list.length);
    list.forEach((item, i) => {
      mesh.setMatrixAt(i, item.matrix);
      mesh.setColorAt(i, item.tint ? TINT.setRGB(...item.tint) : WHITE); // luôn có màu: mọi đạo cụ dùng chung một chương trình shader
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.name = name;
    mesh.material.addEventListener('dispose', () => mesh.dispose());
    scene.add(mesh);
  }
}
