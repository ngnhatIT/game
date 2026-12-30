import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Đạo cụ nướng sẵn trong public/models/props; thêm gói mới thì ghi tên file (không đuôi) vào đây. Tên lưới trong mọi gói không được trùng nhau.
const PACKS = ['town', 'crypt', 'wild', 'swamp', 'ash', 'abbey', 'frost', 'salt', 'harbor', 'coral', 'gear', 'trinkets', 'arms', 'relics', 'halls_sea', 'halls_deep', 'halls_bone', 'halls_shore', 'mill', 'halls_crypt', 'halls_malgrath', 'canh_moc', 'canh_vach'];
const GAIN = 1.7; // nâng sáng vân đã nướng cho hợp ánh đèn, cùng mức với model nhân vật
const props = {}, loader = new GLTFLoader();

export async function loadProps() {
  await Promise.all(PACKS.map(async (pack) => {
    let crag; // khối vách khoác vật liệu riêng: vân nứt thêm bằng shader, không dính ánh sáng của đạo cụ nằm cạnh trong cùng ảnh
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

        if (o.name.startsWith('cliff_')) { props[o.name].material = crag ??= Object.assign(o.material.clone(), { emissive: new THREE.Color(0), userData: { crag: true } }); }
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

/** Mặt đá vách, dùng chung cho sườn dốc trong level.js và khối ốp: thớ nằm ngang, khe nứt, hạt thô, rêu bám mặt ngửa. Cần `uNoise`, `uMoss`, `vWorld`, `vFace`. */
export const CRAG = /* glsl */`
  vec3 way = abs(vFace); vec2 lie = way.y > 0.62 ? vWorld.xz : vec2(way.x > way.z ? vWorld.z : vWorld.x, vWorld.y);
  vec4 wide = texture2D(uNoise, lie * 0.083), tight = texture2D(uNoise, lie * 0.47 + 0.31);
  float bed = texture2D(uNoise, vec2((vWorld.x + vWorld.z) * 0.011, vWorld.y * 0.17 + wide.g * 0.12)).g;
  float rift = smoothstep(0.022, 0.004, abs(wide.r - 0.5 + (tight.g - 0.5) * 0.09)) * smoothstep(0.42, 0.56, wide.b);
  float ledge = smoothstep(0.03, 0.0, abs(bed - 0.5)) * step(way.y, 0.62);
  diffuseColor.rgb *= (0.66 + 0.6 * smoothstep(0.36, 0.62, bed)) * (0.62 + 0.76 * tight.r) * (1.0 - 0.72 * rift) * (1.0 - 0.4 * ledge);
  float moss = uMoss.a * smoothstep(0.35, 0.85, vFace.y + (tight.b - 0.5) * 0.5) * smoothstep(0.47, 0.57, wide.b * 0.5 + tight.g * 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, uMoss.rgb * (0.5 + 1.1 * tight.r) * shade, moss);`;
/** Vật liệu của đạo cụ trong một vùng: nhận ánh lửa đã nướng, bám đất, phủ tro tuyết và thủng lỗ khi che người chơi như tường đá trong level.js. */
function propMaterial(source, uniforms) {
  const m = source.clone();
  m.color.setScalar(GAIN);
  m.emissiveIntensity = 3;
  const { crag } = source.userData;
  m.customProgramCacheKey = () => (crag ? 'crag' : 'prop');
  m.onBeforeCompile = (s) => {
    for (const k of ['uBake', 'uNoise', 'uSpan', 'uFocus', 'uDirt', 'uDust']) s.uniforms[k] = uniforms[k];
    if (crag) s.uniforms.uMoss = uniforms.uMoss;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (instanceMatrix * vec4(position, 1.0)).xyz; vFace = normalize(mat3(instanceMatrix) * normal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; varying vec3 vFace; uniform sampler2D uBake, uNoise; uniform float uSpan; uniform vec3 uFocus; uniform vec4 uDirt, uDust, uMoss;`)
      .replace('#include <color_fragment>', `
        vec3 toCam = normalize(cameraPosition - uFocus), off = vWorld - uFocus; float ahead = dot(off, toCam);
        if (ahead > 0.9 && vWorld.y > 0.55) {
          float gap = length((viewMatrix * vec4(off - toCam * ahead, 0.0)).xy * vec2(1.0, 0.72));
          vec2 q = mod(floor(gl_FragCoord.xy), 4.0), h = mod(q, 2.0), w = floor(q * 0.5);
          float bayer = (4.0 * mod(h.x * 2.0 + h.y * 3.0, 4.0) + mod(w.x * 2.0 + w.y * 3.0, 4.0) + 0.5) / 16.0;
          if (bayer > 0.1 + smoothstep(0.55, 1.1, gap)) discard;
        }
        ${crag ? 'diffuseColor.rgb = diffuseColor.ggg;' : ''} // đá xám: bỏ màu của món nằm cạnh trong ảnh chung lem sang mặt nhỏ
        #include <color_fragment>
        // Vân nhỏ theo tọa độ world bù cho vật lớn có ít điểm ảnh, và xóa cảm giác hai vật giống hệt nhau.
        vec4 macro = texture2D(uNoise, vWorld.xz * 0.021 + vWorld.y * 0.013), fine = texture2D(uNoise, vec2((vWorld.x + vWorld.z) * 0.31, (vWorld.x - vWorld.z) * 0.31 + vWorld.y * 0.29));
        diffuseColor.rgb *= (0.78 + macro.r * 0.44) * (0.8 + fine.g * 0.4);
        // Dưới mép vực mọi thứ chìm dần vào tối.
        ${crag ? `float shade = 1.0;${CRAG}` : ''}
        diffuseColor.rgb *= 1.0 - 0.9 * smoothstep(-0.9, -5.0, vWorld.y);
        float level = dot(diffuseColor.rgb, vec3(0.3333));
        diffuseColor.rgb = mix(diffuseColor.rgb, uDirt.rgb * (0.4 + level), uDirt.a * smoothstep(0.55, 0.0, vWorld.y + (macro.g - 0.5) * 0.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, uDust.rgb * (0.7 + fine.b * 0.5), uDust.a * smoothstep(0.6, 0.92, vFace.y) * smoothstep(0.42, 0.7, macro.a * 0.5 + fine.g * 0.45));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * texture2D(uBake, (vWorld.xz + vFace.xz * 0.55) / uSpan).rgb;`);
  };
  return m;
}

const herds = new WeakMap(); // uniforms của vùng -> { meshes, eye, turn }
const SLACK = 2, MOVED = 0.8, TURNED = 0.9999; // nới khung; máy quay dời hoặc xoay quá chừng này mới lọc lại
const VIEW = new THREE.Frustum(), PV = new THREE.Matrix4(), BALL = new THREE.Sphere(), AT = new THREE.Vector3();

/** Giao một InstancedMesh cho bộ lọc: mỗi khung chỉ vẽ những bản lọt khung hình (nới thêm phần bóng đổ), dồn lên đầu bộ đệm nên không tốn thêm lần vẽ. */
export function tend(mesh, uniforms) {
  const { geometry, count, instanceMatrix, instanceColor } = mesh;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere, balls = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, PV);
    AT.copy(center).applyMatrix4(PV);
    const r = radius * PV.getMaxScaleOnAxis();
    balls.set([AT.x, AT.y, AT.z, r + SLACK + (mesh.castShadow ? 0.65 * Math.max(0, AT.y + r) : 0)], i * 4);
  }
  mesh.frustumCulled = false;
  if (!herds.has(uniforms)) herds.set(uniforms, { meshes: [], eye: new THREE.Vector3(Infinity, 0, 0), turn: new THREE.Quaternion() });
  herds.get(uniforms).meshes.push({ mesh, balls, matrices: instanceMatrix.array.slice(), colors: instanceColor?.array.slice() });
}

/** Lọc lại mọi bầy của vùng theo máy quay; đứng yên thì không làm gì. */
export function cullProps(uniforms, camera) {
  const herd = herds.get(uniforms);
  if (!herd || (herd.eye.distanceTo(camera.position) < MOVED && Math.abs(herd.turn.dot(camera.quaternion)) > TURNED)) return;
  herd.eye.copy(camera.position);
  herd.turn.copy(camera.quaternion);
  VIEW.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const { mesh, balls, matrices, colors } of herd.meshes) {
    const { instanceMatrix: m, instanceColor: c } = mesh;
    let n = 0;
    for (let i = 0; i < matrices.length / 16; i++) {
      BALL.center.fromArray(balls, i * 4);
      BALL.radius = balls[i * 4 + 3];
      if (!VIEW.intersectsSphere(BALL)) continue;
      for (let k = 0; k < 16; k++) m.array[n * 16 + k] = matrices[i * 16 + k];
      if (c) for (let k = 0; k < 3; k++) c.array[n * 3 + k] = colors[i * 3 + k];
      n++;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    for (const [a, size] of [[m, 16], [c, 3]]) if (a && n) { a.clearUpdateRanges(); a.addUpdateRange(0, n * size); a.needsUpdate = true; }
  }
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
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    mesh.receiveShadow = true;
    mesh.castShadow = geometry.boundingBox.max.y * list.reduce((k, i) => Math.max(k, i.matrix.getMaxScaleOnAxis()), 0) > 0.35; // vật thấp sát đất: bóng khuất đã đủ, khỏi vẽ thêm hai lượt bóng
    mesh.name = name;
    tend(mesh, uniforms);
    mesh.material.addEventListener('dispose', () => mesh.dispose());
    scene.add(mesh);
  }
}
