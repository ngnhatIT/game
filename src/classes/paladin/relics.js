// Vật có khối và dấu đất của Thánh Kỵ Sĩ: khiên thép cong, chùm sáng, phiến đá trồi, rãnh cháy. Chỉ hình, không luật.
import * as THREE from 'three';
import { fxMaterial } from '../../fx/particles.js';
import { Kit, ball, box, mat, ring, surf, tube } from '../../entities/models/kit.js';

/** Khiên thép: tấm vồng dày, viền rèn, men xanh, thập tự nổi. Mặt nhìn +z, rộng 1, cao chừng 1,3. */
export function bulwarkGeo() {
  const k = new Kit(), IRON = mat(0x8d929c, 0.75, 0.34), EDGE = mat(0xb98230, 0.85, 0.3, 0.05), ENAMEL = mat(0x1c3f94, 0.35, 0.34, 0.03), BACK = mat(0x2a1c12, 0, 0.8), GOLD = mat(0xd99a36, 0.85, 0.26, 0.16);
  const half = (y) => (y > 0.05 ? 0.5 : 0.5 * Math.sqrt(Math.max(0, 1 - ((0.05 - y) / 0.72) ** 2.2))), top = (x) => 0.55 + 0.28 * x * x, z = (x, y) => 0.2 - 0.9 * x * x - 0.16 * y * y;
  const face = (g, h, m, back) => k.add(surf(12, 12, (u, v) => { const s = (back ? 1 - 2 * u : 2 * u - 1) * g, y = -0.66 * g + (top(s * 0.5) * g + 0.66 * g) * v, x = half(y / g) * s; return [x, y, z(x, y) + h]; }), m);
  face(1, 0, IRON); face(0.84, 0.014, ENAMEL); face(0.98, -0.075, BACK, true);
  const loop = [];
  for (let i = 0; i <= 8; i++) loop.push([-0.5 + i / 8, top(-0.5 + i / 8)]);
  for (let i = 1; i <= 9; i++) { const y = 0.62 - 1.28 * (i / 9); loop.push([half(y), y]); }
  for (let i = 8; i >= 1; i--) { const y = 0.62 - 1.28 * (i / 9); loop.push([-half(y), y]); }
  loop.push(loop[0]);
  k.add(tube(loop.map(([x, y]) => [x, y, z(x, y) - 0.03]), [0.052, 0.052], 7, 70), EDGE);
  const on = (pts, r) => k.add(tube(pts.map(([x, y]) => [x, y, z(x, y) + 0.03]), r, 6, 12), GOLD);
  on([[0, 0.5], [0, 0.2], [0, -0.1], [0, -0.52]], [0.035, 0.05, 0.05, 0.02]);
  on([[-0.38, 0.17], [-0.15, 0.17], [0.15, 0.17], [0.38, 0.17]], [0.03, 0.05, 0.05, 0.03]);
  k.add(ball(0.12, 12, 8), IRON, [0, 0.17, z(0, 0.17) + 0.03], [0, 0, 0], [1, 1, 0.7]);
  k.add(ring(0.13, 0.024, 16), GOLD, [0, 0.17, z(0, 0.17) + 0.05]);
  loop.forEach(([x, y], i) => { if (i % 3 === 1) k.add(ball(0.026, 6, 4), IRON, [x * 0.92, y * 0.92, z(x * 0.92, y * 0.92) + 0.02]); });
  return k.build();
}

/** Phiến đá vỡ, gốc ở đáy, cao 1. */
export function slabGeo() {
  const k = new Kit(), A = mat(0x7d746a, 0, 0.9), B = mat(0x544c45, 0, 0.95);
  const chunk = (w, h, d, x, lean, m) => { const g = box(w, h, d).translate(0, h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.5) p.setXYZ(i, p.getX(i) * 0.45 + 0.1 * w, p.getY(i) * (p.getX(i) > 0 ? 1 : 0.72), p.getZ(i) * 0.5); k.add(g, m, [x, 0, 0], [0, 0.2, lean], 1, true); };
  chunk(0.62, 1, 0.26, 0, 0.05, A); chunk(0.4, 0.62, 0.3, 0.36, -0.2, B); chunk(0.34, 0.5, 0.22, -0.36, 0.25, A);
  return k.build();
}

// Chùm sáng có thể tích: mỗi luồng là một dải dựng theo hướng riêng trong không gian, ngửa cao thấp khác nhau.
const VS_SHAFT = /* glsl */`
  attribute vec4 aRay; uniform float uK, uArc, uR; varying vec2 vUv; varying float vS;
  void main(){ vUv=uv; vS=aRay.w; float a=aRay.x*uArc*.5, e=aRay.y, go=1.-(1.-uK)*(1.-uK)*(1.-uK);
    vec3 d=normalize(mat3(modelMatrix)*vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e))), c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz+vec3(0.,.35,0.);
    float head=uR*aRay.z*mix(.25,1.,go), tail=head*smoothstep(.1,1.1,uK)*.8; vec3 p=c+d*mix(tail,head,uv.y), s=normalize(cross(d,cameraPosition-p));
    p+=s*(uv.x-.5)*uR*(.045+.1*fract(aRay.w*7.))*mix(.3,1.,uv.y); p.y=max(p.y,.06);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FS_SHAFT = /* glsl */`
  uniform vec3 uColor; uniform float uK; varying vec2 vUv; varying float vS;
  void main(){ float x=abs(vUv.x-.5)*2., y=vUv.y, n=fbm(vec2(vUv.x*3.4+vS*40.,y*2.2-uK*3.+vS*9.)), m=vn(vec2(vUv.x*9.+vS*70.,y*1.3));
    float I=smoothstep(1.,.1,x+(n-.5)*.7)*smoothstep(0.,.14,y)*smoothstep(1.,.35,y+(n-.5)*.9)*(.3+1.1*m*n+.25*exp(-x*x*9.)), f=(1.-uK)*smoothstep(0.,.05,uK);
    gl_FragColor=vec4((uColor*I*1.15+vec3(1.,.93,.78)*I*I*(1.-y*.7)*1.1)*f,I*.2*f); }`;
/** `n` luồng, x trong khoảng -1..1 nhân nửa góc mở. */
export function shafts(n, own) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 1, 6), a = new Float32Array(n * 4), rnd = (i, k) => { const s = Math.sin(i * 91.7 + k * 47.3) * 43758.5; return s - Math.floor(s); };
  g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.instanceCount = n;
  for (let i = 0; i < n; i++) a.set([((i + 0.5 + (rnd(i, 1) - 0.5) * 0.9) / n) * 2 - 1, i % 3 ? 0.04 + 0.32 * rnd(i, 2) : 0.45 + 0.55 * rnd(i, 2), 0.55 + 0.45 * rnd(i, 3), rnd(i, 4)], i * 4);
  g.setAttribute('aRay', new THREE.InstancedBufferAttribute(a, 4));
  const mesh = new THREE.Mesh(g, fxMaterial(own, VS_SHAFT, FS_SHAFT));
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}
// Bụi sáng quét sát đất dưới chùm tia: mặt sóng rách, không có vành tròn đều.
export const FS_WASH = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed, uArc; varying vec2 vP;
  void main(){ float r=length(vP), a=atan(vP.x,vP.y), e=1.-(1.-uK)*(1.-uK)*(1.-uK), n=fbm(vP*3.4+uSeed), m=fbm(vec2(vP/max(r,.01)*3.+uSeed+r*.7));
    float x=r-e*(.62+.5*m), front=exp(-x*x*70.)*smoothstep(.36,.66,n), body=smoothstep(0.,-.55,x)*smoothstep(-.75,-.1,x)*smoothstep(.4,.75,n)*.45;
    float I=(front+body)*(1.-uK)*smoothstep(1.,.8,r)*max(smoothstep(uArc*.5+.25,uArc*.5-.25,abs(a)),step(6.,uArc));
    gl_FragColor=vec4(uColor*I*.5,I*.3); }`;

// Rãnh cháy: vật bay qua đâu đất xém tới đó, nguội từ đầu tới cuối. aBorn = lúc sinh, -1 là chưa có.
const VS_FURROW = 'attribute float aBorn; varying vec2 vW; varying float vX, vB; void main(){ vW=position.xz; vX=uv.y*2.-1.; vB=aBorn; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
const FS_FURROW = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uLast; varying vec2 vW; varying float vX, vB;
  void main(){ if(vB<0.) discard; float age=uTime-vB, n=fbm(vW*1.5), m=fbm(vW*4.3+7.), x=abs(vX), edge=.18+.95*n;
    float dug=smoothstep(edge,edge-.3,x)*smoothstep(.3,.46,n), seam=smoothstep(.2,.02,abs(vX+(m-.5)*1.1))*smoothstep(.42,.6,m), lip=smoothstep(.16,.0,abs(x-edge+.08))*smoothstep(.0,-.5,vX)*dug;
    float fade=smoothstep(uLast,uLast*.55,age)*smoothstep(0.,.08,age), hot=exp(-age*.75);
    gl_FragColor=vec4((uColor*(seam*hot*1.5+dug*hot*hot*.35)+vec3(.09,.085,.08)*lip)*fade,dug*(.5+.28*m)*fade); }`;
export const FURROW = { points: 190, step: 0.34, last: 7 };
export function furrowMesh(uTime) {
  const N = FURROW.points, g = new THREE.BufferGeometry(), uv = [], idx = [];
  for (let i = 0; i < N; i++) { uv.push(0, 0, 0, 1); if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aBorn', new THREE.BufferAttribute(new Float32Array(N * 2).fill(-1), 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const u = { uTime, uLast: { value: FURROW.last }, uColor: { value: new THREE.Color() } }, mesh = new THREE.Mesh(g, fxMaterial(u, VS_FURROW, FS_FURROW));
  mesh.frustumCulled = false; mesh.renderOrder = 0;
  return { mesh, u };
}
