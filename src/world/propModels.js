import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GROUND } from './textures.js';

// Đạo cụ nướng sẵn trong public/models/props; thêm gói mới thì ghi tên file (không đuôi) vào đây. Tên lưới trong mọi gói không được trùng nhau.
const PACKS = ['town', 'crypt', 'wild', 'swamp', 'ash', 'abbey', 'frost', 'salt', 'harbor', 'coral', 'gear', 'trinkets', 'arms', 'relics', 'halls_sea', 'halls_deep', 'halls_bone', 'halls_shore', 'mill', 'halls_crypt', 'halls_malgrath', 'canh_moc', 'canh_vach', 'canh_da'];
const GAIN = 1.7; // nâng sáng vân đã nướng cho hợp ánh đèn, cùng mức với model nhân vật
const CARVED = new THREE.Material(); // đá tạc không có ảnh riêng: từng vùng khoác cragMaterial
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
        if (o.material.map) o.material.map.anisotropy = 4;
        else props[o.name].material = CARVED;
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

// Che khuất: vật đứng giữa camera và người chơi thì thủng lỗ chỗ theo lưới để vẫn thấy người.
const CUT = /* glsl */`
  vec3 toCam = normalize(cameraPosition - uFocus), off = vWorld - uFocus; float ahead = dot(off, toCam);
  if (ahead > 0.9 && vWorld.y > 0.55) {
    float gap = length((viewMatrix * vec4(off - toCam * ahead, 0.0)).xy * vec2(1.0, 0.72));
    vec2 q = mod(floor(gl_FragCoord.xy), 4.0), h = mod(q, 2.0), w = floor(q * 0.5);
    float bayer = (4.0 * mod(h.x * 2.0 + h.y * 3.0, 4.0) + mod(w.x * 2.0 + w.y * 3.0, 4.0) + 0.5) / 16.0;
    if (bayer > 0.1 + smoothstep(0.55, 1.1, gap)) discard;
  }`;

/** Đá vách, dùng chung cho sườn dốc trong level.js và khối tạc `cliff_*`, `da_*`: vân chiếu theo ba trục thế giới nên không giãn, không lộ đường nối; rêu, tro, tuyết phủ mặt ngửa. */
export function cragMaterial(uniforms, carved = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: !carved, metalness: 0, roughness: 1 });
  m.customProgramCacheKey = () => (carved ? 'crag' : 'cliff');
  m.onBeforeCompile = (s) => {
    for (const k of ['uBake', 'uNoise', 'uSpan', 'uFocus', 'uWater', 'uDirt', 'uDust', 'uMoss']) s.uniforms[k] = uniforms[k];
    s.uniforms.uCrag = { value: GROUND.crag?.map };
    s.uniforms.uCragN = { value: GROUND.crag?.detail };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld; varying vec3 vFace; varying vec2 vCarve; ${carved ? 'attribute vec2 _carve;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${carved ? 'vWorld = (instanceMatrix * vec4(position, 1.0)).xyz; vFace = normalize(mat3(instanceMatrix) * normal); vCarve = _carve;' : 'vWorld = position; vFace = normal; vCarve = vec2(1.0, 0.5);'}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; varying vec3 vFace; varying vec2 vCarve; uniform sampler2D uBake, uNoise, uCrag, uCragN; uniform float uSpan; uniform vec3 uFocus, uWater; uniform vec4 uDirt, uDust, uMoss;`)
      .replace('#include <color_fragment>', `${CUT}
        #include <color_fragment>
        vec3 up = normalize(vFace), part = pow(abs(up), vec3(6.0)), turn = sign(up); part /= part.x + part.y + part.z;
        vec3 at = vWorld * 0.27, atX = dFdx(at), atY = dFdy(at), lie = up; vec4 stone = vec4(0.0); float grain = 0.0;
        // Ba mặt chiếu; mặt nào gần như không góp thì khỏi đọc ảnh.
        #define FACE(k, uv, T, B) if (k > 0.03) { vec2 u_ = uv(at), x_ = uv(atX), y_ = uv(atY); vec4 d_ = textureGrad(uCragN, u_, x_, y_); stone += textureGrad(uCrag, u_, x_, y_) * k; grain += d_.b * k; lie += (T * (d_.x * 2.0 - 1.0) + B * (d_.y * 2.0 - 1.0)) * k * 1.15; }
        #define SX(p) vec2(-turn.x * p.z, p.y)
        #define SY(p) vec2(p.x, -p.z)
        #define SZ(p) vec2(turn.z * p.x, p.y)
        FACE(part.x, SX, vec3(0.0, 0.0, -turn.x), vec3(0.0, 1.0, 0.0))
        FACE(part.y, SY, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0))
        FACE(part.z, SZ, vec3(turn.z, 0.0, 0.0), vec3(0.0, 1.0, 0.0))
        lie = normalize(lie); grain /= part.x + part.y + part.z;
        vec2 flatAt = vWorld.xz - vWorld.y; // chiếu theo hướng nhìn của máy quay nên mặt nào thấy được cũng không giãn
        vec4 macro = texture2D(uNoise, flatAt * 0.021), tight = texture2D(uNoise, flatAt * 0.19);
        float relief = stone.a, shade = min(dot(vColor.rgb, vec3(0.3333)) * 1.6, 1.0) * vCarve.x, side = 1.0 - smoothstep(0.35, 0.75, abs(up.y));
        diffuseColor.rgb *= stone.rgb * 1.25 * (0.72 + macro.r * 0.56) * (0.8 + 0.4 * tight.g);
        // Mép lồi bạc vì gió mưa, chỗ lõm bám bụi tối.
        diffuseColor.rgb *= (0.25 + 0.75 * vCarve.x) * (1.0 + 1.1 * smoothstep(0.56, 0.95, vCarve.y) - 0.45 * smoothstep(0.46, 0.15, vCarve.y));
        // Nước chảy dọc thành vệt sẫm.
        float streak = texture2D(uNoise, vec2((vWorld.x + vWorld.z) * 0.23, vWorld.y * 0.045 + (vWorld.x - vWorld.z) * 0.02)).a;
        diffuseColor.rgb *= 1.0 - side * smoothstep(0.6, 0.42, streak) * 0.34;
        diffuseColor.rgb = mix(diffuseColor.rgb, uDirt.rgb * (0.6 + macro.g) * shade, side * uDirt.a * 0.8 * smoothstep(1.1, 0.0, vWorld.y + (macro.g - 0.5) * 1.8) * step(-0.4, vWorld.y));
        // Phủ mặt ngửa: rêu ăn theo mảng, tro và tuyết đọng dày trên thềm rồi mỏng dần ở mép.
        float lay = lie.y + (tight.b - 0.5) * 0.7 + (0.5 - relief) * 0.35;
        float moss = uMoss.a * smoothstep(0.42, 0.72, lay) * smoothstep(0.4, 0.56, macro.a * 0.5 + tight.g * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, uMoss.rgb * (0.45 + 1.1 * tight.r) * (0.5 + relief) * shade, moss);
        float dust = min(1.0, uDust.a * 1.35) * smoothstep(0.5, 0.74, lay + (macro.g - 0.5) * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDust.rgb * (0.75 + 0.4 * tight.r) * shade, dust);
        lie = normalize(mix(lie, up, max(dust, moss) * 0.6));
        ${carved ? 'diffuseColor.rgb *= 1.0 - 0.9 * smoothstep(-0.9, -5.0, vWorld.y);' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(max(grain, 0.55), 0.5, side * smoothstep(0.6, 0.42, streak) * uWater.y);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(lie, 0.0)).xyz);')
      .replace('#include <lights_fragment_maps>', '') // không ăn môi trường phản chiếu: chỉ để cho giáp và vũ khí
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * texture2D(uBake, (vWorld.xz + up.xz * 0.55) / uSpan).rgb;');
  };
  return m;
}
/** Vật liệu của đạo cụ trong một vùng: nhận ánh lửa đã nướng, bám đất, phủ tro tuyết và thủng lỗ khi che người chơi như tường đá trong level.js. */
function propMaterial(source, uniforms) {
  if (source === CARVED) return cragMaterial(uniforms, true);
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
        ${CUT}
        #include <color_fragment>
        // Vân nhỏ theo tọa độ world bù cho vật lớn có ít điểm ảnh, và xóa cảm giác hai vật giống hệt nhau.
        vec4 macro = texture2D(uNoise, vWorld.xz * 0.021 + vWorld.y * 0.013), fine = texture2D(uNoise, vec2((vWorld.x + vWorld.z) * 0.31, (vWorld.x - vWorld.z) * 0.31 + vWorld.y * 0.29));
        diffuseColor.rgb *= (0.78 + macro.r * 0.44) * (0.8 + fine.g * 0.4);
        // Dưới mép vực mọi thứ chìm dần vào tối.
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
export function instanceProps(scene, items, uniforms, shadow = true) {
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
    mesh.castShadow = shadow && geometry.boundingBox.max.y * list.reduce((k, i) => Math.max(k, i.matrix.getMaxScaleOnAxis()), 0) > 0.35; // vật thấp sát đất: bóng khuất đã đủ, khỏi vẽ thêm hai lượt bóng
    mesh.name = name;
    tend(mesh, uniforms);
    mesh.material.addEventListener('dispose', () => mesh.dispose());
    scene.add(mesh);
  }
}
