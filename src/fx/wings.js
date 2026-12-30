// Cánh rách dùng chung cho Rồng Xương và Huyết Quỷ. Cánh phải: vai ở gốc tọa độ, vươn ra +X, đuôi cánh về -Z.
import { DoubleSide, Vector3 } from 'three';
import { fxMaterial } from './particles.js';
import { Kit, ball, surf, tube } from '../entities/models/kit.js';

const SHOULDER = [0, 0, 0], ELBOW = [1.7, 0.95, 0.35], WRIST = [3.3, 0.8, 0.95];
const TIPS = [[6.6, 0.15, 0.9], [6.1, -0.05, -1.5], [4.7, -0.2, -3.2], [2.6, -0.2, -3.7], [0.15, -0.1, -2.6]];

export function wingBones(bone, dark) {
  const k = new Kit(), mid = (a, b, lift) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + lift, (a[2] + b[2]) / 2];
  k.add(tube([SHOULDER, mid(SHOULDER, ELBOW, 0.12), ELBOW], [0.2, 0.12, 0.17], 7), bone);
  k.add(tube([ELBOW, mid(ELBOW, WRIST, 0.1), WRIST], [0.16, 0.09, 0.14], 7), bone);
  for (const q of [ELBOW, WRIST]) k.add(ball(0.2, 8, 6), dark, q);
  for (let i = 0; i < 4; i++) k.add(tube([WRIST, mid(WRIST, TIPS[i], 0.28), TIPS[i]], [0.11, 0.075, 0.006], 5), i % 2 ? dark : bone);
  k.add(tube([WRIST, [3.45, 1.15, 1.35], [3.3, 1.2, 1.75]], [0.1, 0.07, 0.004], 5), bone); // vuốt ở cổ cánh
  return k.build();
}

// Màng căng giữa các ngón; uv.x dọc theo mép sau, uv.y từ xương ra mép.
export function wingSkin() {
  const a = new Vector3(), b = new Vector3(), n = TIPS.length - 1, uv = [], U = 40, V = 10;
  const geo = surf(U, V, (u, v) => {
    const x = u * n, i = Math.min(n - 1, Math.floor(x)), f = x - i;
    a.fromArray(TIPS[i]).lerp(b.fromArray(TIPS[i + 1]), f);
    const root = i < 3 ? WRIST : null; // ô cuối bám dọc cánh tay về vai
    b.fromArray(root ?? WRIST);
    if (!root) b.lerp(new Vector3(...ELBOW), Math.min(1, f * 2)).lerp(new Vector3(...SHOULDER), Math.max(0, f * 2 - 1));
    const sag = Math.sin(f * Math.PI), r = v * (1 - 0.2 * sag); // mép võng giữa hai ngón
    uv.push(x, v);
    return [b.x + (a.x - b.x) * r, b.y + (a.y - b.y) * r - 0.2 * sag * v, b.z + (a.z - b.z) * r];
  });
  // surf duyệt theo hàng v rồi tới u, đúng thứ tự đã đẩy uv.
  geo.setAttribute('uv', new geo.attributes.position.constructor(new Float32Array(uv), 2));
  return geo;
}

const VS = 'varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
// uDense 0: màng hồn sáng rách nát; 1: màng thịt đỏ có gân.
const FS = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade, uDense; varying vec2 vUv; varying vec3 vN, vW;
  void main(){
    float n=fbm(vUv*vec2(3.,2.6)+vec2(0.,-uTime*.35*(1.-uDense))+3.), n2=fbm(vUv*vec2(9.,5.)+7.);
    float hole=smoothstep(mix(.4,.3,uDense),mix(.5,.36,uDense),n+(1.-vUv.y)*.28), rag=smoothstep(1.,.86,vUv.y+(n2-.5)*.3);
    float a=hole*rag*uFade; if (a<.01) discard;
    float rib=exp(-pow(abs(fract(vUv.x+.5)-.5)*9.,2.)), vein=smoothstep(.86,.99,1.-abs(n2*2.-1.));
    float rim=pow(max(1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))),0.),2.), edge=smoothstep(.3,.0,abs(hole-.5))*rag;
    vec3 ghost=uColor*(.1+.32*n*n2+.3*rim+edge*.42+vein*.25);
    vec3 flesh=uColor*(.035+.13*n2+.1*rib+.2*rim+.12*vein)+vec3(.3,.1,.06)*vein*rim;
    gl_FragColor=vec4(mix(ghost,flesh,uDense)*a, mix(.3,.93,uDense)*a);
  }`;
export const skinMaterial = (u) => fxMaterial(u, VS, FS, DoubleSide);
