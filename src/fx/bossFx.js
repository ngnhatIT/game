import * as THREE from 'three';
import { Pool } from '../core/pool.js';
import { hood } from '../entities/models/heroes.js';
import { ball, box, cyl, Kit, makeMaterial, mat, ring, robe, rock, surf, tube } from '../entities/models/kit.js';
import { fxMaterial } from './particles.js';

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const VS = /* glsl */`uniform vec2 uExt; varying vec2 vP; void main(){ vP=position.xz*uExt; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const VENOM = 0xd2c81e; // vàng độc: không lẫn với đỏ (sắp nổ) và xanh ngọc (được đánh)

const FS_POOL = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uGrow, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), R=uGrow*(.9+.12*(fbm(vec2(cos(a),sin(a))*1.8+uSeed)-.5)*2.);
    float inside=smoothstep(R,R-.07,r), rim=exp(-abs(r-R+.04)*26.);
    float slime=fbm(vP*3.2+vec2(uTime*.16,-uTime*.1)+uSeed);
    vec2 q=vP*5.+uSeed, c=floor(q); vec2 f=fract(q)-.5;
    float k=fract(uTime*(.45+.5*h21(c))+h21(c+7.)), b=length(f)-k*.34;
    float bubble=smoothstep(.05,0.,abs(b))*step(k,.92)*step(.45,h21(c+3.));
    vec3 col=uColor*(.03+.3*slime*slime*slime+bubble*.3)*inside+uColor*rim*.55;
    gl_FragColor=vec4(col*step(.01,uGrow), inside*.8*step(.01,uGrow));
  }`;
// Triều độc: cả bãi ngập, chừa ba mô đất khô.
const FS_FLOOD = /* glsl */`
  uniform vec3 uColor; uniform vec3 uIsle[3]; uniform float uTime, uRise, uR; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>uR) discard;
    float land=1e3; for(int i=0;i<3;i++) land=min(land,length(vP-uIsle[i].xy)-uIsle[i].z);
    float n=fbm(vP*.45+uTime*.12), m=fbm(vP*1.3-uTime*.2);
    float level=smoothstep(uR*(1.-uRise)-1.5,uR*(1.-uRise)+1.,r+(n-.5)*3.); // tràn từ ngoài vào
    float wet=smoothstep(-.12,.12,land)*max(level,uRise*.25);
    float web=pow(1.-abs(m*2.-1.),6.);
    float shore=exp(-abs(land)*3.2)*(.7+.3*sin(uTime*7.));
    vec3 col=uColor*(.08+.2*n*n+web*.3)*wet+vec3(.95,1.,.8)*shore*.9;
    gl_FragColor=vec4(col, wet*.66);
  }`;
// Vạch ngắm: hổ phách khi trống, xanh khi đang trỏ vào cột than.
const FS_AIM = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vP;
  void main(){
    float side=abs(vP.x), along=vP.y, chev=fract((along-side*.6)*.42-uTime*1.7);
    float edge=exp(-abs(side-1.6)*9.), arrow=smoothstep(.5,.62,chev)*smoothstep(.92,.8,chev)*smoothstep(1.6,.4,side);
    gl_FragColor=vec4(uColor*(edge*1.4+arrow*.5+.03)*smoothstep(1.9,1.7,side), .22*step(side,1.7));
  }`;

// Vòng Kinh Cầu: mào băng trắng kéo bóng xanh sẫm (nền tuyết vẫn thấy), khe hở là lối vàng chạy trước mặt sóng.
const FS_HYMN = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uR, uYaw, uArc, uFade; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.x,vP.y)-uYaw; a=abs(atan(sin(a),cos(a)));
    float edge=(uArc*.5-a)*r, gap=smoothstep(-.12,.12,edge), d=r-uR;
    float n=fbm(vec2(atan(vP.y,vP.x)*7.,r*1.6-uTime*2.)), teeth=.3*vn(vec2(atan(vP.y,vP.x)*26.,uTime*3.));
    float crest=smoothstep(-.5,-.05,d)*smoothstep(.42+teeth,.1+teeth,d), wake=smoothstep(-3.2,-.3,d)*step(d,0.);
    float ahead=smoothstep(-.6,0.,d)*smoothstep(5.,.4,d), rail=exp(-abs(edge)*7.);
    vec3 gold=vec3(1.,.7,.26)*gap*(ahead*(.16+.1*sin(d*5.-uTime*9.))+exp(-abs(d)*5.)*.3)+vec3(1.,.72,.3)*rail*ahead*.75;
    vec3 ice=(vec3(.8,.94,1.)*crest*(.42+.4*n)+uColor*wake*n*n*.55)*(1.-gap);
    gl_FragColor=vec4(ice+gold, (crest*.85+wake*.55*n+smoothstep(1.4,0.,d)*step(0.,d)*.45)*(1.-gap))*uFade;
  }`;
// Vệt nến vàng: chỗ này an toàn.
const FS_LIGHT = /* glsl */`
  uniform float uTime, uFade; varying vec2 vP;
  void main(){
    float r=length(vP), f=.85+.15*vn(vec2(uTime*7.,1.));
    gl_FragColor=vec4(vec3(1.,.68,.24)*(smoothstep(1.,.0,r)*.4+exp(-abs(r-.86)*22.)*.8)*f*uFade, 0.);
  }`;
// Im Lặng: tuyết đêm nuốt cả bãi, chừa một vệt nến. Vòng trắng co lại, chạm mép vệt nến đúng lúc chuông điểm.
const FS_VEIL = /* glsl */`
  uniform vec2 uSpot; uniform float uTime, uR, uSafe, uBeat, uRise; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>uR) discard;
    float s=length(vP-uSpot), n=fbm(vP*.5+vec2(uTime*.5,-uTime*.3)), m=fbm(vP*1.7-vec2(uTime*.9,uTime*.4));
    float hole=smoothstep(uSafe-.25,uSafe+.35,s), cover=smoothstep(uR*(1.-uRise)-2.,uR*(1.-uRise)+1.,r+(n-.5)*4.)*smoothstep(uR,uR-2.5,r);
    float rim=exp(-abs(s-uSafe)*6.), k=uBeat*uBeat, call=exp(-abs(s-uSafe-(1.-k)*9.)*(1.6+k*3.))*uBeat, hit=exp(-uBeat*9.);
    vec3 snow=(vec3(.035,.06,.115)+vec3(.13,.18,.25)*m*m)*(.6+.8*n)+hit*vec3(.2,.26,.36);
    vec3 col=snow*cover*hole+vec3(.8,.9,1.)*call*hole*.55*uRise+vec3(1.,.66,.24)*(rim*(.7+.5*k)+(1.-hole)*(.16+.12*hit))*uRise;
    gl_FragColor=vec4(col, cover*hole*.86);
  }`;

// Bốn luồng tàu: luồng có tàu là nước tối viền đỏ, mũi tên chạy theo hướng tàu; luồng trống là hai hàng đèn bến.
const FS_LANES = /* glsl */`
  uniform float uTime, uR, uN, uFree, uFill, uFade; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>uR+.6) discard;
    float w=2.*uR/uN, a=(vP.x+uR)/w, lane=clamp(floor(a),0.,uN-1.), side=min(a-lane,lane+1.-a)*w, along=vP.y;
    float free=1.-step(.5,abs(lane-uFree)), body=smoothstep(uR+.6,uR-.2,r), n=fbm(vec2(vP.x*.9,along*.35-uTime*1.6));
    float front=mix(-uR,uR,uFill), chev=fract((along-abs(fract(a)-.5)*w*.8)*.3-uTime*1.5);
    float edge=exp(-side*7.), arrow=smoothstep(.55,.66,chev)*smoothstep(.95,.84,chev)*smoothstep(.25,1.,side);
    vec3 red=vec3(1.,.13,.05)*(edge*.9+arrow*.4*(.4+.6*uFill)+step(along,front)*.13+exp(-abs(along-front)*2.4)*.55);
    float lamp=exp(-length(vec2(side-.55,fract(along*.5)*2.-1.))*5.);
    vec3 gold=vec3(1.,.74,.34)*(lamp*1.5+exp(-side*5.)*.35+.07+.05*sin(uTime*6.));
    gl_FragColor=vec4(mix(red+vec3(.02,.07,.08)*n,gold,free)*body, mix(.5+.25*n,.12,free)*body)*uFade;
  }`;
// Sương biển: nuốt cả bãi, chỉ hở quanh người chơi và quanh ngọn đèn đã thắp. Đèn chưa thắp có vòng tiến độ.
const FS_MIST = /* glsl */`
  uniform vec2 uSpot; uniform vec3 uLamp[3]; uniform float uTime, uR, uRise; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>uR) discard;
    float n=fbm(vP*.32+vec2(uTime*.22,uTime*.1)), m=fbm(vP*.9-vec2(uTime*.3,-uTime*.2));
    float hole=smoothstep(2.6,5.2,length(vP-uSpot)+(m-.5)*2.); vec3 lamp=vec3(0.);
    for(int i=0;i<3;i++){
      vec2 q=vP-uLamp[i].xy; float d=length(q), k=uLamp[i].z, lit=step(1.,k), ang=atan(q.x,q.y)/6.2832+.5;
      hole*=mix(1.,smoothstep(2.,6.5,d+(m-.5)*2.),lit);
      lamp+=vec3(1.,.74,.34)*(exp(-abs(d-2.1)*9.)*(.35+.25*sin(uTime*5.)+1.1*step(ang,k))*(1.-lit)+exp(-d*.55)*lit*.4);
    }
    float cover=smoothstep(uR*(1.-uRise)-3.,uR*(1.-uRise)+2.,r+(n-.5)*6.)*smoothstep(uR,uR-5.,r)*hole;
    vec3 col=mix(vec3(.02,.034,.042),vec3(.15,.18,.19),smoothstep(.25,.75,n)*.75+m*.25);
    gl_FragColor=vec4(col*cover+lamp*uRise, cover*(.42+.5*smoothstep(.2,.7,n)));
  }`;
// Chỗ ngồi trên đò: chỗ có người thì xám lạnh và gạch chéo, chỗ trống sáng đèn, vòng sáng khép lại đúng lúc sào gõ.
const FS_SEAT = /* glsl */`
  uniform float uTime, uFree, uBeat, uFade; varying vec2 vP;
  void main(){
    float r=length(vP), rim=exp(-abs(r-1.)*22.), inside=smoothstep(1.02,.94,r), n=vn(vP*4.+uTime);
    float hatch=smoothstep(.36,.5,abs(fract((vP.x+vP.y)*2.6)-.5)), call=exp(-abs(r-1.-(1.-uBeat)*1.9)*12.);
    vec3 gold=vec3(1.,.7,.3)*(rim*1.3+inside*(.2+.1*sin(uTime*7.))+call*(.3+.8*uBeat));
    vec3 cold=vec3(.42,.6,.66)*(rim*.42+inside*hatch*.13);
    gl_FragColor=vec4(mix(cold,gold,uFree)+vec3(.01,.03,.035)*inside*n, inside*mix(.62,.1,uFree))*uFade;
  }`;
// Nửa bãi ngập nước: gợn dâng từ mép ngoài, đổ trắng xóa đúng lúc trúng đòn rồi rút.
const FS_RIVER = /* glsl */`
  uniform float uTime, uR, uRise, uHit; varying vec2 vP;
  void main(){
    float r=length(vP), n=fbm(vec2(vP.x*.6,vP.y*.6-uTime*1.8)), m=fbm(vP*1.7+uTime*.8);
    float body=smoothstep(uR,uR-.5,r)*smoothstep(-.15,.25,vP.y+(n-.5)*.5), front=uR*(1.-uRise);
    float wet=smoothstep(front-1.5,front+1.5,r+(n-.5)*3.), crest=exp(-abs(r-front+(m-.5)*1.6)*1.5)*uRise;
    float foam=smoothstep(.45,.8,m+uHit*.45)*uHit;
    vec3 col=vec3(.03,.13,.15)*wet*(.6+n)+vec3(.62,.86,.84)*(crest*.35+foam*.12+pow(1.-abs(n*2.-1.),8.)*wet*.16);
    gl_FragColor=vec4(col, (wet*.34+foam*.2))*body*min(1.,uRise*2.+uHit*3.);
  }`;
// Dòng nước bị dây kéo về phía đò: vòng gợn thu vào trong.
const FS_ROPE = /* glsl */`
  uniform float uTime, uR, uFade; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), n=fbm(vec2(a*5.,r*.5+uTime*2.2));
    float wave=pow(.5+.5*sin(r*1.5+uTime*7.+n*2.4),7.), arm=smoothstep(.4,.75,n);
    float k=smoothstep(uR,uR*.55,r)*smoothstep(3.6,5.4,r);
    gl_FragColor=vec4(vec3(.5,.8,.78)*(wave*.3+arm*.09)*k, .16*wave*k)*uFade;
  }`;

const SEGS = 9, TENTACLES = 12;
const build = (fn) => { const k = new Kit(); fn(k); return k.build(); };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3();
const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

// Con đò và khách ngồi: bãi đấu của Người Lái Đò và cảnh sang sông (town/aftermath.js) cùng dùng.
const TEAK = mat(0x2c2219, 0, 0.75), MATTING = mat(0x6b5a38, 0, 0.9), PAPER = mat(0xffd9a0, 0, 0.7, 0.75), OLD = mat(0xc79a4c, 0.7, 0.4, 0.4);
export const ferryBoat = (k) => {
  const w = (t) => 0.95 * (1 - Math.abs(t) ** 2.6) + 0.12, y = (t) => 0.55 + 0.95 * Math.abs(t) ** 2.6;
  for (const s of [-1, 1]) {
    k.add(surf(16, 4, (u, v) => { const t = u * 2 - 1; return [s * w(t) * (0.45 + 0.55 * v), y(t) * v + (1 - v) * 0.8 * Math.abs(t) ** 3, t * 3.7]; }, true), TEAK);
    k.add(tube([-1, -0.6, 0, 0.6, 1].map((t) => [s * w(t), y(t), t * 3.7]), [0.07, 0.07], 5), MATTING);
  }
  for (const z of [-2, -1, 1.1, 2.1]) k.add(box(2 * w(z / 3.7) * 0.95, 0.07, 0.42), z === 1.1 ? PAPER : MATTING, [0, 0.5, z]); // một ván ngồi còn để trống
  k.add(surf(10, 5, (u, v) => { const a = (u - 0.5) * 2.9; return [Math.sin(a) * 0.95, 0.55 + Math.cos(a) * 1.05, -0.75 + v * 1.5]; }, true), MATTING);
  k.add(tube([[0, 1.3, 3.55], [0, 2.4, 3.75], [0, 2.75, 4.2]], [0.05, 0.035], 5), TEAK);
  k.add(cyl(0.19, 0.19, 0.5, 10), PAPER, [0, 2.36, 4.2]);
  k.add(box(0.44, 0.05, 0.44), TEAK, [0, 2.64, 4.2]);
};
// Khách trên đò: ngồi khom, tay ôm gối, vải trùm. Màu vải nhạt để mỗi người nhân thêm một màu trầm.
const CLOTH = mat(0xb4aca0, 0, 0.95), SHAWL = mat(0x8a8278, 0, 0.95), SKIN = mat(0xd8b08c, 0, 0.6), HAIR = mat(0x4a4440, 0, 0.9);
const seated = (k, { lean = 0.24, turn = 0, nod = 0.2, head }) => {
  const top = (o) => (g, m, p, r = [0, 0, 0], s = 1, flat = false) => k.add(g, m, [p[0], p[1], p[2] - o], r, s, flat), body = top(0.14);
  body(robe([[1.08, 0.09, 0.09], [0.97, 0.26, 0.17], [0.72, 0.27, 0.21], [0.38, 0.33, 0.3]], { depth: 0.07, tatter: 0, sway: 0, seg: 16, rows: 5 }), CLOTH, [0, 0, 0], [lean, 0, 0]);
  body(robe([[1.12, 0.11, 0.11], [1, 0.31, 0.22], [0.74, 0.35, 0.29]], { gap: 0.7, depth: 0.09, tatter: 0.07, folds: 6, sway: 0, seg: 16, rows: 4 }), SHAWL, [0, 0, 0], [lean, 0, 0]);
  k.add(ball(1, 12, 8), CLOTH, [0, 0.43, 0.22], [0, 0, 0], [0.33, 0.17, 0.36]); // đùi dưới lớp áo
  for (const s of [-1, 1]) {
    k.add(ball(0.15, 10, 7), CLOTH, [s * 0.16, 0.5, 0.47]);
    k.add(tube([[s * 0.16, 0.46, 0.5], [s * 0.16, 0.32, 0.5], [s * 0.15, 0.18, 0.42]], [0.14, 0.13, 0.13], 7), CLOTH);
    k.add(tube([[s * 0.27, 0.93, 0.08], [s * 0.38, 0.68, 0.24], [s * 0.2, 0.62, 0.56], [s * 0.05, 0.6, 0.64]], [0.1, 0.09, 0.07, 0.05], 7), CLOTH);
    k.add(ball(0.06, 7, 6), SKIN, [s * 0.05, 0.6, 0.66], [0, 0, 0], [1.2, 0.8, 1]);
  }
  // Đầu dựng quanh gốc rồi mới đặt lên cổ, để quay và cúi riêng từng dáng.
  head({ add: (g, m, p = [0, 0, 0], r = [0, 0, 0], s = 1, flat = false) => k.add(g.clone().scale(...(typeof s === 'number' ? [s, s, s] : s)).rotateX(r[0]).rotateY(r[1]).rotateZ(r[2]).translate(...p), m, [0, 1.24, 0.17], [nod, turn, 0], 1, flat) });
};
const face = (k) => { k.add(ball(1, 12, 9), SKIN, [0, 0, 0], [0, 0, 0], [0.115, 0.15, 0.125]); k.add(ball(0.024, 6, 5), SKIN, [0, -0.01, 0.125]); };
export const FERRY_GUESTS = [
  (k) => seated(k, { lean: 0.34, nod: 0.38, turn: -0.35, head: (h) => { face(h); hood({ add: (g, m, p = [0, 0, 0], ...rest) => h.add(g, m, [p[0], p[1], p[2] - 0.07], ...rest) }, SHAWL, { r: 0.19, peak: 0.06, gap: 1.5, lining: HAIR, y: 0.01 }); } }), // mũ trùm, cúi mặt
  (k) => seated(k, { lean: 0.2, nod: 0.06, turn: 0.6, head: (h) => { // khăn quấn đầu, thắt dưới cằm
    face(h);
    h.add(ball(1, 14, 10), SHAWL, [0, 0.035, -0.035], [-0.25, 0, 0], [0.155, 0.18, 0.155]);
    for (const s of [-1, 1]) h.add(tube([[s * 0.13, 0.02, 0.03], [s * 0.1, -0.12, 0.08], [0, -0.17, 0.11]], [0.045, 0.04, 0.03], 6), SHAWL);
    h.add(tube([[0, -0.16, 0.12], [0.03, -0.24, 0.14], [0.02, -0.33, 0.12]], [0.03, 0.04, 0.02], 6), SHAWL);
  } }),
  (k) => seated(k, { lean: 0.12, nod: 0.12, turn: -0.75, head: (h) => { // đầu trần, tóc búi, râu ngắn
    face(h);
    h.add(ball(1, 12, 9), HAIR, [0, 0.045, -0.035], [0, 0, 0], [0.128, 0.13, 0.13]);
    h.add(ball(0.055, 8, 6), HAIR, [0, 0.13, -0.13]);
    h.add(ball(1, 9, 7), HAIR, [0, -0.13, 0.06], [0.2, 0, 0], [0.075, 0.09, 0.06]);
  } }),
];

// Vật thể trong bãi đấu của boss vùng. Chỉ là hình: luật nằm ở boss. Không thêm đèn, mọi thứ đều dùng lại.
export class BossFx {
  constructor(scene, particles) {
    Object.assign(this, { scene, particles, time: 0, kinds: [] });
    const kind = (make) => {
      const pool = new Pool(() => { const o = make(); o.obj.visible = false; scene.add(o.obj); return o; });
      this.kinds.push(pool);
      return pool;
    };
    const flat = (fs, u) => {
      const uniforms = { uTime: { value: 0 }, uExt: { value: new THREE.Vector2(1, 1) }, uColor: { value: new THREE.Color(VENOM) }, ...u };
      const obj = new THREE.Mesh(FLAT, fxMaterial(uniforms, VS, fs));
      obj.renderOrder = 1;
      obj.position.y = 0.04;
      return { obj, u: uniforms };
    };
    const solid = (geometry, glow) => {
      const obj = new THREE.Mesh(geometry, makeMaterial(glow));
      obj.castShadow = obj.receiveShadow = true;
      return { obj, u: obj.material.userData.u };
    };

    const SHELL = mat(0x8a7a5c, 0, 0.35, 0.35), VEIN = mat(0x2a1408, 0, 0.4, 0.95), MUD = mat(0x2a2417, 0, 0.45);
    const egg = build((k) => {
      k.add(ball(0.62, 14), SHELL, [0, 0.72, 0], [0.12, 0, 0.08], [1, 1.32, 1]);
      for (let i = 0; i < 6; i++) { const a = i * 1.047, c = Math.cos(a), s = Math.sin(a); k.add(tube([[c * 0.6, 0.1, s * 0.6], [c * 0.68, 0.65, s * 0.68], [c * 0.42, 1.28, s * 0.42], [0, 1.56, 0]], [0.09, 0.06, 0.045, 0.02], 5), i % 2 ? VEIN : MUD); }
      for (let i = 0; i < 9; i++) { const a = i * 0.7; k.add(ball(0.2, 7), MUD, [Math.cos(a) * 0.72, 0.05, Math.sin(a) * 0.72], [0, a, 0], [1.3, 0.6, 1]); }
    });
    const BASALT = mat(0x2c2a2e, 0.1, 0.8), HOT = mat(0x2a0c04, 0, 0.5, 1);
    const pillar = build((k) => {
      for (const [x, z, h, r] of [[0, 0, 2.7, 0.52], [0.62, 0.25, 1.9, 0.42], [-0.55, 0.35, 2.2, 0.4], [0.1, -0.62, 1.6, 0.42], [-0.5, -0.45, 1.2, 0.36], [0.55, -0.4, 1.0, 0.34], [0.05, 0.75, 1.1, 0.36]]) {
        k.add(cyl(r * 0.9, r, h, 6), BASALT, [x, h / 2, z], [x * 0.09, h, -z * 0.09], 1, true);
        k.add(cyl(r * 0.5, r * 0.55, 0.05, 6), HOT, [x, h + 0.01, z], [0, h, 0]);
      }
      for (const [x, z] of [[0.35, -0.12], [-0.28, -0.05], [0.05, 0.42]]) k.add(box(0.12, 1.5, 0.12), HOT, [x, 0.7, z], [0, x * 9, 0]);
      for (let i = 0; i < 8; i++) { const a = i * 0.79; k.add(rock(0.2 + 0.1 * (i % 3)), BASALT, [Math.cos(a) * 1.15, 0.08, Math.sin(a) * 1.15], [i, a, 0], 1, true); }
    });
    const boulder = build((k) => { k.add(rock(0.75, 1), BASALT, [0, 0, 0], [0, 0, 0], [1, 0.85, 1.1], true); for (let i = 0; i < 7; i++) k.add(rock(0.24), HOT, [Math.sin(i * 2.4) * 0.6, Math.cos(i * 1.7) * 0.5, Math.cos(i * 2.4) * 0.65]); });
    const blob = build((k) => { k.add(ball(0.42, 10), VEIN); k.add(ball(0.22, 7), VEIN, [0, -0.1, -0.45]); });

    this.pools = kind(() => flat(FS_POOL, { uGrow: { value: 0 }, uSeed: { value: 0 } }));
    this.eggs = kind(() => solid(egg, 0xc070ff));
    this.pillars = kind(() => solid(pillar, 0xff6a1a));
    this.rocks = kind(() => solid(boulder, 0xff6a1a));
    this.blobs = kind(() => solid(blob, VENOM));
    this.aims = kind(() => flat(FS_AIM));
    this.floods = kind(() => flat(FS_FLOOD, { uRise: { value: 0 }, uR: { value: 10 }, uIsle: { value: [0, 1, 2].map(() => new THREE.Vector3()) } }));

    // Isolde: nến băng, nhũ băng và ba lớp vẽ trên đất.
    const RIME = mat(0xa9d2ea, 0, 0.16, 0.1), WAX = mat(0xc4d2de, 0, 0.5, 0.04), COLD = mat(0xe8f8ff, 0, 0.4, 1);
    const taper = build((k) => {
      k.add(cyl(0.36, 0.46, 2.2, 9), WAX, [0, 1.1, 0]);
      for (let i = 0; i < 7; i++) { const a = i * 0.9, h = 0.5 + 0.45 * ((i * 3) % 4) / 3; k.add(tube([[Math.cos(a) * 0.36, 2.22, Math.sin(a) * 0.36], [Math.cos(a) * 0.43, 2 - h * 0.5, Math.sin(a) * 0.43], [Math.cos(a) * 0.44, 2 - h * 1.5, Math.sin(a) * 0.44]], [0.07, 0.1, 0.02], 5), WAX); }
      for (let i = 0; i < 9; i++) { const a = i * 0.698, l = 0.8 + 0.5 * ((i * 5) % 3); k.add(cyl(0, 0.2, l, 5), RIME, [Math.cos(a) * 0.55, l * 0.36, Math.sin(a) * 0.55], [Math.sin(a) * 0.45, a, -Math.cos(a) * 0.45], 1, true); }
      k.add(ball(0.13, 8), COLD, [0, 2.42, 0], [0, 0, 0], [1, 1.5, 1]);
      k.add(cyl(0, 0.115, 0.42, 7), COLD, [0, 2.74, 0]);
    });
    const spear = build((k) => {
      k.add(cyl(0.3, 0, 2.3, 6), RIME, [0, 1.15, 0], [0, 0, 0], 1, true);
      for (let i = 0; i < 5; i++) { const a = i * 1.257; k.add(cyl(0.13, 0, 1.2, 5), RIME, [Math.cos(a) * 0.24, 1.75, Math.sin(a) * 0.24], [0, a, 0], 1, true); }
      k.add(ball(0.16, 7), COLD, [0, 2.1, 0]);
    });
    this.hymns = kind(() => flat(FS_HYMN, { uR: { value: 1 }, uYaw: { value: 0 }, uArc: { value: 1 }, uFade: { value: 1 } }));
    this.lights = kind(() => flat(FS_LIGHT, { uFade: { value: 0 } }));
    this.veils = kind(() => flat(FS_VEIL, { uSpot: { value: new THREE.Vector2() }, uR: { value: 10 }, uSafe: { value: 3 }, uBeat: { value: 0 }, uRise: { value: 0 } }));
    this.tapers = kind(() => solid(taper, 0xbfe6ff));
    this.icicles = kind(() => solid(spear, 0x9fd8ff));

    // Ysmay Vorr: mũi tàu Hi Vọng, đèn hiệu bến, mỏ neo.
    const OAK = mat(0x14211f, 0, 0.8), PLANK = mat(0x2c3630, 0, 0.9, 0.02), BRINE = mat(0x5fd8d0, 0, 0.5, 0.8), RUSTY = mat(0x3a3230, 0.7, 0.6), GLIM = mat(0xffe6b0, 0, 0.4, 1), SHELLS = mat(0x9a9a8a, 0, 0.8);
    const hull = build((k) => {
      const wide = (t, h) => 2.75 * (1 - Math.max(0, t) ** 2.4) * (0.28 + 0.72 * h ** 0.55), deck = (t) => 2.7 + 1.5 * Math.max(0, t) ** 2, long = (t, h) => t * 4.6 + (t > 0 ? t * t * h * 1.5 : 0);
      for (const s of [-1, 1]) {
        k.add(surf(16, 6, (u, v) => { const t = u * 2 - 1; return [s * wide(t, v), v * deck(t), long(t, v)]; }, true), OAK);
        for (const h of [0.2, 0.4, 0.6, 0.8, 1]) k.add(tube([-1, -0.5, 0, 0.45, 0.75, 0.93, 1].map((t) => [s * (wide(t, h) + 0.03), h * deck(t), long(t, h)]), [h === 1 ? 0.15 : 0.075, h === 1 ? 0.15 : 0.075], 5), h === 0.6 ? BRINE : PLANK);
        for (let i = 0; i < 6; i++) { const t = -0.9 + i * 0.3; k.add(cyl(0.05, 0.05, 0.7, 5), PLANK, [s * wide(t, 1) * 0.97, deck(t) + 0.35, long(t, 1)]); }
        k.add(tube([-0.95, -0.4, 0.1, 0.6].map((t) => [s * wide(t, 1) * 0.97, deck(t) + 0.72, long(t, 1)]), [0.06, 0.06], 5), PLANK);
        for (let i = 0; i < 9; i++) k.add(ball(0.13 + 0.05 * (i % 3), 6, 5), SHELLS, [s * wide(-0.7 + i * 0.15, 0.25), 0.55 + 0.25 * (i % 4), (-0.7 + i * 0.15) * 4.6]);
      }
      k.add(surf(10, 2, (u, v) => { const t = u * 2 - 1; return [(v * 2 - 1) * wide(t, 0.93), deck(t) * 0.93, long(t, 0.93)]; }, true), PLANK);
      for (let i = 0; i < 11; i++) k.add(box(0.42, 0.09, 0.9 + ((i * 7) % 5) * 0.42), PLANK, [(i - 5) * 0.47, 2.5 - ((i * 3) % 4) * 0.05, -4.7 - ((i * 7) % 5) * 0.16], [0.1 * ((i % 3) - 1), 0, 0.05 * ((i % 4) - 1.5)]); // đuôi tàu gãy ngang, ván còn chìa ra
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.add(box(0.1, 0.36, 0.8 + ((i * 5) % 4) * 0.45), OAK, [s * wide(-1, (i + 0.5) / 5), 0.35 + i * 0.5, -4.8 - ((i * 5) % 4) * 0.15], [0, s * 0.06, 0]);
      k.add(tube([[0, 3.9, 5.2], [0, 4.8, 7], [0, 5.3, 8.6]], [0.2, 0.14, 0.05], 7), OAK);
      k.add(tube([[0, 2.6, 5.9], [0, 3.3, 6.5], [0, 4.1, 6.6]], [0.3, 0.26, 0.12], 7), SHELLS); // tượng mũi tàu đã mòn mặt
      k.add(ball(0.19, 8), SHELLS, [0, 4.35, 6.65]);
      k.add(cyl(0.2, 0.26, 3.2, 8), OAK, [0, 4.1, -1.6], [0.12, 0, 0.06]);
      k.add(cyl(0.02, 0.21, 0.9, 5), OAK, [0.1, 6, -1.35], [0.2, 0, 0.1], 1, true);
      k.add(ball(0.24, 9), GLIM, [0, 4.4, 5.3]);
      k.add(cyl(0.05, 0.3, 0.2, 6), RUSTY, [0, 4.72, 5.3]);
    });
    const lamp = build((k) => {
      const ROCK = mat(0x39434a, 0, 0.9);
      for (let i = 0; i < 6; i++) k.add(rock(0.36 + 0.09 * (i % 2)), ROCK, [Math.cos(i * 1.047) * 0.42, 0.12, Math.sin(i * 1.047) * 0.42], [i, i * 2, 0], 1, true);
      k.add(cyl(0.1, 0.17, 2.5, 7), RUSTY, [0, 1.3, 0]);
      k.add(cyl(0.36, 0.2, 0.16, 8), RUSTY, [0, 2.56, 0]);
      k.add(cyl(0.24, 0.24, 0.6, 8), GLIM, [0, 2.93, 0]);
      for (let i = 0; i < 4; i++) k.add(box(0.05, 0.66, 0.05), RUSTY, [Math.cos(i * 1.571 + 0.78) * 0.29, 2.93, Math.sin(i * 1.571 + 0.78) * 0.29]);
      k.add(cyl(0.06, 0.42, 0.3, 8), RUSTY, [0, 3.38, 0]);
      k.add(ring(0.1, 0.03, 10), RUSTY, [0, 3.6, 0]);
    });
    const anchor = build((k) => {
      k.add(cyl(0.12, 0.16, 2.4, 8), RUSTY, [0, 1.4, 0]);
      k.add(box(1.7, 0.16, 0.16), RUSTY, [0, 2.35, 0]);
      k.add(ring(0.26, 0.07, 14), RUSTY, [0, 2.86, 0]);
      k.add(tube([[-1.05, 1.05, 0], [-0.8, 0.45, 0], [0, 0.12, 0], [0.8, 0.45, 0], [1.05, 1.05, 0]], [0.07, 0.17, 0.2, 0.17, 0.07], 7), RUSTY);
      for (const s of [-1, 1]) k.add(cyl(0, 0.3, 0.6, 4), RUSTY, [s * 0.98, 1.15, 0], [0, 0, s * 0.35], [1, 1, 0.5], true);
      for (let i = 0; i < 9; i++) k.add(ring(0.17, 0.05, 9), i % 3 ? RUSTY : BRINE, [0, 3.2 + i * 0.27, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], [0.8, 1.15, 1]);
      for (let i = 0; i < 6; i++) k.add(ball(0.09, 5, 4), SHELLS, [Math.sin(i * 2) * 0.16, 0.7 + i * 0.3, Math.cos(i * 2) * 0.16]);
    });
    this.docks = kind(() => flat(FS_LANES, { uR: { value: 13 }, uN: { value: 4 }, uFree: { value: 0 }, uFill: { value: 0 }, uFade: { value: 0 } }));
    this.mists = kind(() => { const o = flat(FS_MIST, { uSpot: { value: new THREE.Vector2() }, uLamp: { value: [0, 1, 2].map(() => new THREE.Vector3(99, 99, 0)) }, uR: { value: 20 }, uRise: { value: 0 } }); o.obj.renderOrder = 0.5; return o; }); // dưới vùng đỏ
    const ghostly = (geometry, glow, opacity) => { const o = solid(geometry, glow); Object.assign(o.obj.material, { transparent: true, opacity }); return o; };
    this.hulls = kind(() => ghostly(hull, 0x59e0d6, 0.86));
    this.beacons = kind(() => solid(lamp, 0xffd07a));
    this.anchors = kind(() => solid(anchor, 0x4fe0d4));

    // Người Lái Đò: con đò, khách đã ngồi, đồng xu, đèn thả sông.
    const boat = build(ferryBoat), guest = build(FERRY_GUESTS[0]);
    const coin = build((k) => {
      k.add(ring(0.42, 0.12, 22), OLD, [0, 0, 0], [0, 0, 0], [1, 1, 0.6]);
      for (let i = 0; i < 4; i++) k.add(box(0.44, 0.16, 0.1), OLD, [Math.sin(i * 1.571) * 0.23, Math.cos(i * 1.571) * 0.23, 0], [0, 0, -i * 1.571]);
    });
    const floater = build((k) => {
      k.add(box(0.62, 0.08, 0.62), TEAK, [0, 0.06, 0]);
      k.add(cyl(0.3, 0.23, 0.52, 4), PAPER, [0, 0.36, 0], [0, 0.785, 0], 1, true);
    });
    this.boats = kind(() => solid(boat, 0xffb45a));
    this.guests = kind(() => ghostly(guest, 0x9fd8d8, 0.8));
    this.coins = kind(() => solid(coin, 0xffb040));
    this.floaters = kind(() => solid(floater, 0xffb45a));
    this.seats = kind(() => flat(FS_SEAT, { uFree: { value: 0 }, uBeat: { value: 0 }, uFade: { value: 0 } }));
    this.rivers = kind(() => flat(FS_RIVER, { uR: { value: 13 }, uRise: { value: 0 }, uHit: { value: 0 } }));
    this.ropes = kind(() => flat(FS_ROPE, { uR: { value: 24 }, uFade: { value: 0 } }));

    const FLESH = mat(0x4a4436, 0, 0.32), PALE = mat(0x8f8260, 0, 0.4), HOOK = mat(0xb9ab86, 0, 0.5);
    const joint = build((k) => {
      k.add(cyl(0.86, 1, 1.12, 10), FLESH, [0, 0.5, 0]);
      k.add(ball(0.93, 10), FLESH, [0, 1, 0], [0, 0, 0], [1, 0.5, 1]);
      for (const s of [-1, 1]) for (const y of [0.25, 0.75]) k.add(cyl(0.2, 0.3, 0.2, 8), PALE, [s * 0.38, y, 0.88], [Math.PI / 2, 0, 0]);
      k.add(cyl(0, 0.2, 0.6, 5), HOOK, [0, 0.7, -1.05], [-1.9, 0, 0], 1, true);
    });
    this.limbMat = makeMaterial(VENOM);
    this.limbs = new THREE.InstancedMesh(joint, this.limbMat, TENTACLES * SEGS);
    this.limbs.castShadow = true;
    this.limbs.frustumCulled = false;
    this.limbs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.limbs.count = 0;
    this.limbs.visible = false;
    scene.add(this.limbs);
    this.tentacles = [];
  }

  #take(pool, x, z, extra) {
    const o = pool.acquire();
    o.obj.visible = true;
    o.obj.position.x = x;
    o.obj.position.z = z;
    return Object.assign(o, { born: this.time, until: Infinity, gone: false, mate: null }, extra);
  }

  pool(x, z, radius, life) {
    const o = this.#take(this.pools, x, z, { until: this.time + life });
    o.obj.scale.set(radius * 1.1, 1, radius * 1.1);
    o.u.uSeed.value = Math.random() * 50;
    return o;
  }

  // `ripe`: 0..1, càng chín càng căng và sáng.
  egg(x, z) {
    const o = this.#take(this.eggs, x, z, { ripe: 0 });
    o.obj.rotation.y = Math.random() * 6;
    return o;
  }

  pillar(x, z) {
    const o = this.#take(this.pillars, x, z);
    o.obj.rotation.y = Math.random() * 6;
    return o;
  }

  // Ném theo hình cầu vồng, chạm đất đúng sau `seconds`.
  lob(kind, from, to, seconds) {
    return this.#take(kind === 'rock' ? this.rocks : this.blobs, from.x, from.z, { fx: from.x, fz: from.z, fy: from.y ?? 3, tx: to.x, tz: to.z, until: this.time + seconds, seconds });
  }

  aim() { return this.#take(this.aims, 0, 0); }

  point(o, x, z, yaw, length, hit) {
    o.obj.position.set(x + Math.sin(yaw) * length / 2, 0.05, z + Math.cos(yaw) * length / 2);
    o.obj.rotation.y = yaw;
    o.obj.scale.set(2, 1, length / 2);
    o.u.uExt.value.set(2, length / 2);
    o.u.uColor.value.set(hit ? 0x3dffb0 : 0xffa020);
  }

  flood(x, z, radius, isles, warn, life) {
    const o = this.#take(this.floods, x, z, { warn, until: this.time + life });
    o.obj.scale.set(radius, 1, radius);
    o.u.uExt.value.set(radius, radius);
    o.u.uR.value = radius;
    isles.forEach((i, n) => o.u.uIsle.value[n].set(i.x - x, i.z - z, i.r));
    return o;
  }

  // Vòng kinh nở từ bán kính 1 với tốc độ `speed`, khe hở rộng `arc` quay về `yaw`.
  hymn(x, z, max, speed, yaw, arc) {
    const o = this.#take(this.hymns, x, z, { speed, until: this.time + max / speed }), R = max + 5;
    o.obj.scale.set(R, 1, R);
    o.u.uExt.value.set(R, R);
    o.u.uColor.value.set(0x3f8fd0);
    o.u.uYaw.value = yaw;
    o.u.uArc.value = arc;
    return o;
  }

  light(x, z, radius, life) {
    const o = this.#take(this.lights, x, z, { until: this.time + life });
    o.obj.scale.set(radius, 1, radius);
    return o;
  }

  candle(x, z) {
    const o = this.#take(this.tapers, x, z);
    o.obj.rotation.y = Math.random() * 6;
    return o;
  }

  // Nhũ băng cắm xuống đúng sau `seconds`.
  icicle(x, z, seconds) { return this.#take(this.icicles, x, z, { seconds, until: this.time + seconds + 0.5 }); }

  veil(x, z, radius, safe, life) {
    const o = this.#take(this.veils, x, z, { until: this.time + life });
    o.obj.scale.set(radius, 1, radius);
    o.u.uExt.value.set(radius, radius);
    o.u.uR.value = radius;
    o.u.uSafe.value = safe;
    return o;
  }

  // Vệt nến đang ở (x, z); `beat` 0..1 là quãng đường tới tiếng chuông kế.
  hush(o, x, z, beat) {
    o.u.uSpot.value.set(x - o.obj.position.x, z - o.obj.position.z);
    o.u.uBeat.value = beat;
  }

  // Bãi chia `n` luồng theo hướng `yaw`, luồng `free` trống; tàu vào sau `warn` giây.
  lanes(x, z, far, yaw, n, free, warn, pass) {
    const o = this.#take(this.docks, x, z, { warn, until: this.time + warn + pass }), R = far + 1;
    o.obj.rotation.y = yaw;
    o.obj.scale.set(R, 1, R);
    o.u.uExt.value.set(R, R);
    o.u.uR.value = far;
    o.u.uN.value = n;
    o.u.uFree.value = free;
    return o;
  }

  // Tàu nằm chờ mờ ở đầu luồng trong `wait` giây rồi lao qua trong `pass` giây.
  ship(x, z, tx, tz, wait, pass) { return this.#sail({ x, z, tx, tz, wait, pass, hold: 0 }); }

  // Mũi tàu hiện ra ngoài khơi, tiến vào sát bãi rồi tan.
  prow(x, z, tx, tz, pass, hold) { return this.#sail({ x, z, tx, tz, wait: 0, pass, hold }); }

  #sail({ x, z, tx, tz, wait, pass, hold }) {
    const o = this.#take(this.hulls, x, z, { x, z, tx, tz, wait, pass, hold, until: this.time + wait + pass + hold });
    o.obj.rotation.y = Math.atan2(tx - x, tz - z);
    return o;
  }

  mist(x, z, radius, life) {
    const o = this.#take(this.mists, x, z, { until: this.time + life });
    o.obj.scale.set(radius, 1, radius);
    o.u.uExt.value.set(radius, radius);
    o.u.uR.value = radius;
    return o;
  }

  clearing(o, x, z) { o.u.uSpot.value.set(x - o.obj.position.x, z - o.obj.position.z); }

  beacon(x, z) {
    const o = this.#take(this.beacons, x, z, { k: 0, lit: false });
    o.obj.rotation.y = x + z;
    return o;
  }

  // Đèn hiệu thứ `i` đang bén lửa tới mức `k` 0..1; `mist` là màn sương đang phủ, nếu có.
  kindle(o, k, lit, mist, i, x, z) {
    Object.assign(o, { k: lit ? 1 : k, lit });
    mist?.u.uLamp.value[i].set(x - mist.obj.position.x, z - mist.obj.position.z, lit ? 1 : Math.min(0.99, k));
  }

  anchor(x, z, seconds) {
    const o = this.#take(this.anchors, x, z, { seconds, until: this.time + seconds + 0.9 });
    o.obj.rotation.y = Math.random() * 6;
    return o;
  }

  boat(x, z, yaw) {
    const o = this.#take(this.boats, x, z);
    o.obj.rotation.y = yaw;
    return o;
  }

  // Chỗ ngồi; `free` là chỗ trống, còn lại có khách. Vòng sáng khép kín sau `gap` giây.
  seat(x, z, r, free, gap) {
    const o = this.#take(this.seats, x, z, { gap }), R = r * 3;
    o.obj.scale.set(R, 1, R);
    o.u.uExt.value.set(3, 3);
    o.u.uFree.value = free ? 1 : 0;
    if (!free) (o.mate = this.#take(this.guests, x, z)).obj.rotation.y = Math.random() * 6;
    return o;
  }

  coin(x, z) {
    const o = this.#take(this.coins, x, z); // không kèm vệt sáng dưới đất: ánh vàng trên đất chỉ dành cho chỗ trống
    o.obj.scale.setScalar(1.35);
    return o;
  }

  floater(x, z, life) { return this.#take(this.floaters, x, z, { until: this.time + life, seed: Math.random() * 6 }); }

  // Nước dâng nửa đĩa phía `yaw`, đổ xuống sau `warn` giây.
  river(x, z, radius, yaw, warn) {
    const o = this.#take(this.rivers, x, z, { warn, until: this.time + warn + 0.9 });
    o.obj.rotation.y = yaw;
    o.obj.scale.set(radius, 1, radius);
    o.u.uExt.value.set(radius, radius);
    o.u.uR.value = radius;
    return o;
  }

  rope(x, z, life) {
    const o = this.#take(this.ropes, x, z, { until: this.time + life }), R = o.u.uR.value;
    o.obj.scale.set(R, 1, R);
    o.u.uExt.value.set(R, R);
    return o;
  }

  tentacle(x, z, yaw, delay, hold, size = 1) {
    if (this.tentacles.length >= TENTACLES) this.tentacles.shift();
    this.tentacles.push({ x, z, yaw, size, from: this.time + delay - 0.12, until: this.time + delay + hold, seed: Math.random() * 6 });
  }

  // Trả lại ngay một vật do boss giữ (trứng vỡ, cột đổ, hết ngắm).
  drop(o) {
    if (!o) return;
    o.gone = true;
    if (o.mate) o.mate.gone = true;
  }

  clear() {
    for (const pool of this.kinds) while (pool.active.length) this.#release(pool, pool.active.at(-1));
    this.tentacles.length = 0;
    this.limbs.count = 0;
    this.limbs.visible = false;
  }

  #release(pool, o) {
    o.obj.visible = false;
    pool.release(o);
  }

  update(time) {
    this.time = time;
    for (const pool of this.kinds) for (let i = pool.active.length - 1; i >= 0; i--) {
      const o = pool.active[i], age = time - o.born, left = o.until - time;
      if (o.gone || left <= 0) { this.#release(pool, o); continue; }
      o.u.uTime.value = time;
      if (pool === this.pools) o.u.uGrow.value = ease(age / 0.35) * ease(left / 0.8);
      else if (pool === this.floods) o.u.uRise.value = ease(age / o.warn) * ease(left / 0.7);
      else if (pool === this.eggs) {
        const beat = 1 + Math.sin(time * (4 + o.ripe * 14)) * (0.02 + o.ripe * 0.05), k = ease(age / 0.5) * (0.8 + o.ripe * 0.4);
        o.obj.scale.set(k * beat, k * (2 - beat), k * beat);
        o.u.uGlow.value = 0.5 + o.ripe * 1.1;
      } else if (pool === this.pillars) {
        const k = 1 - (1 - Math.min(1, age / 0.25)) ** 3;
        o.obj.scale.set(1, k, 1);
        o.u.uGlow.value = 0.35 + 1.4 * Math.exp(-age * 0.7);
      } else if (pool === this.hymns) {
        o.u.uR.value = 1 + age * o.speed;
        o.u.uFade.value = ease(left / 0.45);
      } else if (pool === this.lights) o.u.uFade.value = ease(age / 0.2) * ease(left / 0.3);
      else if (pool === this.veils) o.u.uRise.value = ease(age / 1.8) * ease(left / 0.6);
      else if (pool === this.tapers) {
        const k = 1 - (1 - Math.min(1, age / 0.22)) ** 3;
        o.obj.scale.set(1, k, 1);
        o.u.uGlow.value = 1 + 2 * Math.exp(-age * 5) + 0.12 * Math.sin(time * 11 + o.obj.rotation.y);
      } else if (pool === this.icicles) {
        const t = age / o.seconds;
        o.obj.position.y = t < 1 ? 0.2 + 13 * (1 - t ** 3) : 0.2 - 2.4 * ease((t - 1) * o.seconds / 0.5);
        o.obj.scale.setScalar(Math.min(1, t * 4));
      } else if (pool === this.docks) {
        o.u.uFill.value = Math.min(1, age / o.warn);
        o.u.uFade.value = ease(age / 0.25) * ease(left / 0.35);
      } else if (pool === this.hulls) {
        const t = Math.min(1, Math.max(0, (age - o.wait) / o.pass)), k = o.hold ? 1 - (1 - t) ** 2 : t, { position: p, rotation: r } = o.obj;
        p.set(o.x + (o.tx - o.x) * k, -0.9 + Math.sin(time * 3 + o.x) * 0.12, o.z + (o.tz - o.z) * k);
        r.z = Math.sin(time * 1.7 + o.z) * 0.05;
        o.obj.material.opacity = 0.86 * ease(age / 0.7) * ease(left / (o.hold ? 0.9 : 0.12));
        if (age > o.wait && t < 1) for (const s of [-1, 1]) this.particles.emit({ x: p.x + Math.sin(r.y) * 4 + Math.cos(r.y) * s * 1.6, y: 0.3, z: p.z + Math.cos(r.y) * 4 - Math.sin(r.y) * s * 1.6, count: 5, color: 0xdff4f0, color2: 0x12444c, radius: 0.6, spread: 0.8, dir: [Math.cos(r.y) * s, 0.8, -Math.sin(r.y) * s], speed: 6, gravity: 9, size: 0.42, life: 0.7 });
      } else if (pool === this.mists) o.u.uRise.value = ease(age / 1.1) * ease(left / 0.5);
      else if (pool === this.beacons) {
        o.u.uGlow.value += ((o.lit ? 1.3 + 0.25 * Math.sin(time * 13 + o.obj.rotation.y) : 0.12 + o.k) - o.u.uGlow.value) * 0.2;
      } else if (pool === this.anchors) {
        const t = age / o.seconds;
        o.obj.position.y = t < 1 ? -0.3 + 15 * (1 - t ** 3) : -0.3 + 14 * ease((age - o.seconds - 0.45) / 0.45) ** 2; // cắm một nhịp rồi được kéo lên
        o.obj.rotation.z = t < 1 ? 0 : 0.16 * Math.exp(-(age - o.seconds) * 5) * Math.sin((age - o.seconds) * 24);
        o.obj.scale.setScalar(Math.min(1, t * 4));
      } else if (pool === this.boats) {
        o.obj.position.y = 0.04 + Math.sin(time * 1.1) * 0.05;
        o.obj.rotation.z = Math.sin(time * 0.8) * 0.03;
      } else if (pool === this.seats) {
        o.u.uBeat.value = Math.min(1, age / o.gap);
        o.u.uFade.value = ease(age / 0.2);
      } else if (pool === this.guests) {
        o.obj.position.y = -1.2 * (1 - ease(age / 0.35));
      } else if (pool === this.coins) {
        o.obj.position.y = 0.95 + Math.sin(time * 2.6 + o.born) * 0.12;
        o.obj.rotation.y = time * 2.2;
      } else if (pool === this.floaters) {
        o.obj.position.y = -0.7 * (1 - ease(age / 0.8)) - 0.7 * (1 - ease(left / 1)) + 0.05 + Math.sin(time * 1.6 + o.seed) * 0.04;
        o.obj.rotation.y = o.seed + time * 0.25;
      } else if (pool === this.rivers) {
        o.u.uRise.value = Math.min(1, age / o.warn);
        o.u.uHit.value = age < o.warn ? 0 : ease(left / 0.9);
      } else if (pool === this.ropes) o.u.uFade.value = ease(age / 0.4) * ease(left / 0.4);
      else if (pool === this.rocks || pool === this.blobs) {
        const t = Math.min(1, age / o.seconds), { position: p } = o.obj;
        p.set(o.fx + (o.tx - o.fx) * t, o.fy * (1 - t) + Math.sin(t * Math.PI) * 4.5, o.fz + (o.tz - o.fz) * t);
        o.obj.rotation.set(age * 5, age * 3, 0);
        const rocky = pool === this.rocks;
        this.particles.emit({ x: p.x, y: p.y, z: p.z, count: 1, color: rocky ? 0xff8a30 : VENOM, color2: rocky ? 0x2a0800 : 0x2a2600, radius: 0.25, spread: 1, speed: 0.6, gravity: 2, size: 0.3, life: 0.5 });
      }
    }
    this.#wave(time);
  }

  // Mỗi xúc tu là chuỗi đốt thuôn dần, cuộn theo sóng chạy từ gốc tới ngọn.
  #wave(time) {
    const list = this.tentacles, a = this.limbs.instanceMatrix.array;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) if (time > list[i].until) list.splice(i, 1);
    for (const t of list) {
      const up = Math.min(1, (time - t.from) / 0.16), out = ease((t.until - time) / 0.35), g = up * out;
      if (time < t.from) continue;
      P.set(t.x, -0.5 + 0.35 * out, t.z);
      let bend = -0.22;
      for (let s = 0; s < SEGS; s++) {
        const k = s / SEGS, w = (0.5 - 0.42 * k) * t.size, h = (0.62 - 0.2 * k) * t.size * g;
        bend += 0.05 + 0.15 * k + Math.sin(time * 5.5 - s * 0.75 + t.seed) * 0.1;
        Q.setFromEuler(E.set(bend, t.yaw, Math.sin(time * 3.1 - s * 0.6 + t.seed) * 0.2, 'YXZ'));
        M.compose(P, Q, S.set(w, Math.max(0.01, h), w)).toArray(a, n++ * 16);
        P.add(UP.set(0, h, 0).applyQuaternion(Q));
      }
    }
    this.limbs.count = n;
    this.limbs.visible = n > 0;
    this.limbs.instanceMatrix.needsUpdate = n > 0;
    this.limbMat.userData.u.uTime.value = time;
  }
}
