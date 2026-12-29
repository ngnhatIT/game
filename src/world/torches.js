import * as THREE from 'three';
import { toWorld } from './dungeon.js';
import { HALLS, hallLights } from './themes/halls.js';
import { landmarkSite } from './wildProps.js';

// `theme.landmark.lights`: [phải, cao, trước, cỡ, thêm] theo hướng nhìn của camera.
function landmarkLights(d) {
  const site = landmarkSite(d), h = Math.SQRT1_2;
  return site ? d.theme.landmark.lights.map(([x, y, z, scale, more]) => ({ x: site.x + (x + z) * h, y, z: site.z + (z - x) * h, nx: 0, nz: 0, scale, ...more })) : [];
}

/** Mọi nguồn lửa lớn (đuốc tường, lò than, `lights` của thành); Lighting và Level dùng chung danh sách này. */
// Càng xuống sâu lửa càng lạ: tầng 2 lửa lạnh, tầng của Malgrath lửa tà. Tầng 1 và hang giữ lửa cam.
const FIRES = { crypt2: { witch: 2, color: 0x3f9cff }, crypt3: { witch: true, color: 0xa050ff } };

export function flameSources(dungeon) {
  const hall = HALLS[dungeon.region];
  return [
    ...dungeon.torches.map((t) => ({ ...t, scale: 1 })),
    ...dungeon.obstacles.filter((o) => o.kind === 'brazier')
      .map((o) => ({ x: toWorld(o.x), y: 1.15, z: toWorld(o.z), nx: 0, nz: 0, scale: 1.55, ...hall?.brazier })),
    // Trong đất hoang chỉ đuốc cổng có hướng `nz`: chủ đề được đổi màu lửa cổng của mình.
    ...(dungeon.lights ?? []).map((l) => (dungeon.wild && l.nz ? { ...l, ...dungeon.theme.gate?.light } : l)),
    ...landmarkLights(dungeon),
    ...(hall ? hallLights(dungeon) : []),
  ].map((s, i) => ({ ...FIRES[dungeon.region], ...hall?.fire, ...s, phase: (i * 2.399) % 6.283 }));
}

// Phải khớp hàm GLSL bên dưới để ánh sáng và quầng nhấp nháy cùng nhịp.
export const flicker = (t, p) => 0.86 + 0.08 * Math.sin(t * 9.1 + p) + 0.06 * Math.sin(t * 21.7 + p * 2.3);
const FLICKER = 'float flicker(float t, float p) { return 0.86 + 0.08 * sin(t * 9.1 + p) + 0.06 * sin(t * 21.7 + p * 2.3); }';

function instancedQuad(count) {
  const quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.instanceCount = count;
  return g;
}

const additive = {
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
};

function mesh(geometry, material, order) {
  const m = new THREE.Mesh(geometry, material);
  m.frustumCulled = false; // instance rải khắp map, GPU tự cắt phần ngoài màn hình
  m.renderOrder = order;
  return m;
}

/** `witch`: true hoặc 1 là lửa tà thuật màu tím, 2 là lửa băng xanh lam, 3 là lửa nến trắng; mặc định 0 giữ nguyên lửa cam. */
const witchAttribute = (g, list) => g.setAttribute('aWitch', new THREE.InstancedBufferAttribute(new Float32Array(list.map((s) => Number(s.witch ?? 0))), 1));

/** flames: [{x,y,z,scale,phase,witch?}] */
export function createFlames(flames, uniforms) {
  const g = instancedQuad(flames.length);
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => [f.x, f.y, f.z])), 3));
  g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => [f.scale, f.phase])), 2));
  witchAttribute(g, flames);
  return mesh(g, new THREE.ShaderMaterial({
    ...additive, uniforms,
    vertexShader: /* glsl */`
      attribute vec3 aPos; attribute vec2 aInfo; attribute float aWitch; varying vec2 vUv; varying vec2 vInfo; varying float vWitch;
      void main() {
        vUv = position.xy * 0.5 + 0.5; vInfo = aInfo; vWitch = aWitch;
        vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
        // Ngả nhẹ về camera để ngọn lửa không bị bẹt khi nhìn từ trên xuống.
        vec3 up = normalize(vec3(0.0, 1.0, 0.0) + 0.45 * vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
        vec3 p = aPos + (right * position.x * 0.36 + up * (vUv.y * 1.35 - 0.2)) * aInfo.x;
        p += normalize(cameraPosition - p) * 0.3 * aInfo.x;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv; varying vec2 vInfo; varying float vWitch;
      void main() {
        float t = uTime / sqrt(max(vInfo.x, 0.25)), y = vUv.y;
        vec2 q = vec2(vUv.x * 0.22 + vInfo.y, y * 0.22 - t * 0.42);
        float n = texture2D(uNoise, q).r - 0.5, m = texture2D(uNoise, q * 2.3 + vec2(0.3, -t * 0.35)).g - 0.5;
        float x = (vUv.x - 0.5) * 2.0 + (n * 1.5 + m * 0.8) * y * step(0.12, vInfo.x);
        float w = 0.62 * pow(max(1.0 - y, 0.0), 0.75) * smoothstep(-0.02, 0.24, y);
        float body = 1.0 - abs(x) / max(w + m * 0.25 * y, 0.02);
        float heat = clamp(body, 0.0, 1.0) * (1.05 - y * 0.75);
        vec3 c = mix(vec3(0.9, 0.12, 0.01), vec3(1.0, 0.36, 0.05), smoothstep(0.05, 0.4, heat));
        c = mix(c, vec3(1.0, 0.72, 0.3), smoothstep(0.4, 0.85, heat));
        vec3 warm = c;
        c = mix(c, vec3(c.r * 0.55 + c.b * 0.3, c.g * 0.35, c.r * 1.15), min(vWitch, 1.0));
        if (vWitch > 1.5) c = vec3(c.b * 0.1 + c.g * 0.5, c.b * 0.42 + c.g * 0.9, c.b * 1.25);
        if (vWitch > 2.5) c = mix(warm, vec3(1.0, 0.86, 0.66) * (warm.g + 0.35), 0.75);
        gl_FragColor = vec4(c * smoothstep(0.0, 0.3, heat) * (0.8 + heat * 1.7), 1.0);
      }`,
  }), 14);
}

/** Tán xạ trong sương của nguồn sáng điểm, tích phân đóng theo tia nhìn nên không cần ray-march. */
export function createHalos(sources, uniforms) {
  const g = instancedQuad(sources.length);
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(sources.flatMap((s) => [s.x, s.y + 0.35 * s.scale, s.z, s.phase])), 4));
  g.setAttribute('aNormal', new THREE.InstancedBufferAttribute(new Float32Array(sources.flatMap((s) => [s.nx, s.nz])), 2));
  g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(sources.flatMap((s) => (s.witch === 2 ? [0.12, 0.45, 1] : s.witch ? [0.62, 0.22, 1] : s.color ? new THREE.Color(s.color).toArray() : [1, 0.43, 0.13]))), 3));
  return mesh(g, new THREE.ShaderMaterial({
    ...additive, uniforms,
    vertexShader: /* glsl */`
      #define R 4.2
      attribute vec4 aPos; attribute vec2 aNormal; attribute vec3 aTint; varying vec3 vTint;
      varying vec3 vWorld; varying vec4 vPos; varying vec2 vN;
      void main() {
        vPos = aPos; vN = aNormal; vTint = aTint;
        vec3 toCam = cameraPosition - aPos.xyz; float dist = length(toCam); toCam /= dist;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        // Kéo quad về phía camera (co lại đúng tỉ lệ) để tường sau đuốc không cắt ngang quầng.
        vWorld = aPos.xyz + toCam * 2.6 + (right * position.x + up * position.y) * R * (dist - 2.6) / dist;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      #define R 4.2
      uniform sampler2D uNoise; uniform float uTime;
      varying vec3 vWorld; varying vec4 vPos; varying vec2 vN; varying vec3 vTint;
      ${FLICKER}
      void main() {
        vec3 rd = normalize(vWorld - cameraPosition), q = cameraPosition - vPos.xyz;
        float b = dot(rd, q), h2 = max(dot(q, q) - b * b, 0.0);
        if (h2 > R * R) discard;
        float h = sqrt(h2 + 0.035);
        // Tia dừng ở mặt đất hoặc mặt tường gắn đuốc, tùy cái nào gần hơn.
        float end = -cameraPosition.y / min(rd.y, -1e-3), wall = dot(rd.xz, vN);
        if (wall < -1e-3) end = min(end, -(dot(q.xz, vN) + 0.25) / wall);
        float s = (atan((end + b) / h) - atan(b / h)) / h;
        vec3 p = cameraPosition + rd * min(-b, end);
        vec2 u = vec2(dot(p.xz, vec2(0.7071, -0.7071)), p.y) * 0.085;
        float n = texture2D(uNoise, u + vec2(vPos.w, -uTime * 0.035)).b * texture2D(uNoise, u * 2.1 + vec2(uTime * 0.02, -uTime * 0.06)).g;
        float edge = 1.0 - h2 / (R * R);
        gl_FragColor = vec4(vTint * max(s, 0.0) * edge * edge * (0.35 + n * 2.0) * 0.05 * flicker(uTime, vPos.w), 1.0);
      }`,
  }), 13);
}

/** Hạt bay lên lặp vô hạn, tính trọn trong vertex shader. sources: [{x,y,z,scale}] */
function risers(sources, count, uniforms, options) {
  const g = instancedQuad(sources.length * count), pos = [], info = [];
  sources.forEach((s, i) => {
    for (let k = 0; k < count; k++) { pos.push(s.x, s.y, s.z); info.push(s.scale, (k + (i * 0.37) % 1) / count, (k * 0.618) % 1); }
  });
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(info), 3));
  const { order, body, ...material } = options;
  return mesh(g, new THREE.ShaderMaterial({
    ...material, uniforms,
    vertexShader: /* glsl */`
      attribute vec3 aPos, aInfo; uniform float uTime; varying vec2 vUv; varying float vAge, vSeed;
      void main() {
        vUv = position.xy; vSeed = aInfo.z; float a = aInfo.z * 6.283, size; vec3 p = aPos;
        ${body}
        gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0) + vec4(position.xy * size, 0.0, 0.0));
      }`,
  }), order);
}

/** Khói ống khói, lò rèn, đống lửa. */
export const createSmoke = (sources, uniforms) => risers(sources, 9, uniforms, {
  transparent: true, depthWrite: false, order: 15,
  body: /* glsl */`
    vAge = fract(uTime * 0.085 + aInfo.y);
    p += vec3(vAge * vAge * 2.2 + sin(a + vAge * 3.0) * 0.25, vAge * 4.6, -vAge * 0.8 + cos(a + vAge * 2.0) * 0.2) * aInfo.x;
    size = mix(0.28, 1.35, vAge) * aInfo.x;`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; varying vec2 vUv; varying float vAge, vSeed;
    void main() {
      float n = texture2D(uNoise, vUv * 0.13 + vec2(vSeed, vSeed * 3.1 - vAge * 0.3)).r;
      float a = smoothstep(1.0, 0.1, length(vUv) + (0.5 - n) * 0.9) * smoothstep(0.0, 0.12, vAge) * (1.0 - vAge) * 0.34;
      gl_FragColor = vec4(mix(vec3(0.17, 0.115, 0.08), vec3(0.085, 0.08, 0.09), min(vAge * 2.0, 1.0)), a);
    }`,
});

/** Tàn lửa bay lên từ các ngọn lửa lớn. */
export const createEmbers = (sources, uniforms) => risers(sources, 14, uniforms, {
  ...additive, order: 16,
  body: /* glsl */`
    vAge = fract(uTime * (0.3 + aInfo.z * 0.22) + aInfo.y);
    p += vec3(cos(a + vAge * 4.0) * (0.12 + vAge * 0.5), 0.2 + vAge * 2.6, sin(a * 1.7 + vAge * 5.0) * (0.12 + vAge * 0.5)) * aInfo.x;
    size = 0.03 * (1.0 - vAge * 0.6);`,
  fragmentShader: /* glsl */`
    varying vec2 vUv; varying float vAge, vSeed;
    void main() { gl_FragColor = vec4(vec3(3.2, 1.0, 0.18) * smoothstep(1.0, 0.2, length(vUv)) * smoothstep(1.0, 0.5, vAge), 1.0); }`,
});
