// Hiệu ứng của Nữ Chiến Binh: tên và lao bay rồi cắm lại trên quái, trên đất; tia sét, vệt độc, dấu đất, vòng gió, mũi băng, chim ưng, bù nhìn, cánh Nữ Thần. Chỉ hình ảnh, có pool.
// Mọi thứ sống theo `flow.on` của phép sinh ra nó (combat.during) nên chết là tự tắt; đổi vùng thì phải clear(), kẻo vệt đang tàn hiện ở vùng mới.
import * as THREE from 'three';
import { Pool } from '../../core/pool.js';
import { Effects } from '../../fx/effects.js';
import { fxMaterial } from '../../fx/particles.js';
import { CALM, soften } from '../../fx/calm.js';
import { Kit, ball, box, cyl, makeMaterial, mat, ring, surf, tube } from '../../entities/models/kit.js';

const BOLTS = 384, STREAKS = 640, PINS = 90, SCRAPS = 160, SHROOMS = 120, BUBBLES = 160, SOLID_CAP = 32, MISSILE_CAP = 28, SCAR_CAP = 30, SIGNS = 48, CORNERS = new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);
const WOOD = mat(0x8a6238, 0, 0.7), STEEL = mat(0xe6ecf2, 0.6, 0.25, 0.5), QUILL = mat(0xb9ae90, 0, 0.85), BRASS = mat(0xd09a3c, 0.9, 0.3), LIT = mat(0xfff0b8, 0.2, 0.3, 1);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const TRAIL = 0, SPARK = 1, BEAM = 2, WAKE = 3, LENS = 4, DAWN = 5, SILK = 6;
const euler = new THREE.Euler(), WHITE = new THREE.Color(1, 1, 1);
const UP = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), size = new THREE.Vector3(), mtx = new THREE.Matrix4(), tint = new THREE.Color();

const cone = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n);
const LIE = [Math.PI / 2, 0, 0]; // trục Y của hình trụ nằm xuống thành +Z, hướng bay

function arrowGeo() {
  const k = new Kit().add(cyl(0.016, 0.016, 0.95, 5), WOOD, [0, 0, -0.47], LIE).add(cone(0.055, 0.2), STEEL, [0, 0, 0.08], LIE, [1, 1, 0.45], true);
  // Cánh tên vát mũi, xòe đuôi: nhìn ngang vẫn ra lông chim chứ không thành tấm vuông.
  for (const a of [0, 2.09, 4.19]) k.add(surf(2, 3, (u, v) => { const w = 0.012 + u * 0.062 * Math.sin(0.15 + v * 1.9), z = -0.62 - v * 0.27 - u * 0.09; return [Math.cos(a) * w, Math.sin(a) * w, z]; }, true), QUILL);
  return k.build();
}

function lanceGeo() {
  const k = new Kit().add(cyl(0.022, 0.026, 1.7, 6), WOOD, [0, 0, -0.95], LIE).add(cone(0.085, 0.46), LIT, [0, 0, 0.13], LIE, [1, 1, 0.4], true).add(cone(0.085, 0.14), STEEL, [0, 0, -0.16], [-Math.PI / 2, 0, 0], [1, 1, 0.4], true);
  for (const z of [-0.24, -0.9, -1.1, -1.75]) k.add(cyl(0.04, 0.04, 0.05, 8), BRASS, [0, 0, z], LIE);
  return k.build();
}

// Tên và lao thật của các chiêu, dài 1, mũi ở gốc tọa độ chỉ về +Z: thân tròn, đầu thép vát cạnh có gân, dây quấn, lông đuôi ba phiến.
const OAK = mat(0x9a6a3a, 0, 0.6), IRON = mat(0x8d98a6, 0.7, 0.3, 0.3), EDGE = mat(0xe4ecf8, 0.6, 0.22, 0.42), HEMP = mat(0xd8c08a, 0, 0.9), GILT = mat(0xe0a648, 0.85, 0.28, 0.3), VANE = mat(0xd8c8a4, 0, 0.85, 0.14), BAR = mat(0x5a3418, 0, 0.85), GRIP = mat(0x4a2616, 0, 0.8);

// Đầu thép: `prof` là [z, nửa bề rộng] từ chuôi tới mũi, dày nhất `h` ở sống; hai mép là mặt vát sáng riêng.
function steelHead(k, prof, h) {
  const top = Math.max(...prof.map(([, w]) => w));
  const cut = [[1, 0], [0.6, 0.6], [0, 1], [-0.6, 0.6], [-1, 0], [-0.6, -0.6], [0, -1], [0.6, -0.6], [1, 0]];
  for (let i = 0; i < 8; i++) k.add(surf(1, prof.length - 1, (u, v) => { const [z, w] = prof[Math.round(v * (prof.length - 1))], [x, y] = cut[i + Math.round(u)]; return [x * w, y * h * Math.min(1, w / top + 0.25) * (w > 0 ? 1 : 0), z]; }), [0, 3, 4, 7].includes(i) ? EDGE : IRON, [0, 0, 0], [0, 0, 0], 1, true);
  const long = (prof.at(-1)[0] - prof[0][0]) * 0.8;
  return k.add(cone(h * 0.55, long, 6), GILT, [0, h * 0.62, prof[0][0] + long / 2], LIE).add(cone(h * 0.55, long, 6), GILT, [0, -h * 0.62, prof[0][0] + long / 2], LIE); // gân nổi hai mặt
}
const wrap = (k, m, r, t, zs) => { for (const z of zs) k.add(ring(r, t, 9), m, [0, 0, z]); return k; };
// Lông có sống từ `b` tới `t` ([x, y, z]), rộng `w`, mép sau xẻ răng; hai sọc sẫm vắt ngang.
function plumage(k, b, t, w, out, [light, dark] = [VANE, BAR]) {
  const at = (u, v) => { const e = u * 2 - 1, wide = w * Math.min(1, v * 5 + 0.3) * (1 - v ** 4) * (e < 0 ? 1 - 0.22 * ((v * 8) % 1) : 0.6); return [0, 1, 2].map((i) => b[i] + (t[i] - b[i]) * v + out[i] * e * wide + (i === 1 ? 0.05 * Math.sin(v * 3.14) - Math.abs(e) * wide * 0.25 : 0)); };
  for (const [v0, v1, m] of [[0, 0.45, light], [0.45, 0.58, dark], [0.58, 0.8, light], [0.8, 1, dark]]) k.add(surf(2, 4, (u, v) => at(u, v0 + (v1 - v0) * v), true), m);
}
function shaftArrow() {
  const k = steelHead(new Kit(), [[-0.25, 0.018], [-0.245, 0.074], [-0.17, 0.062], [-0.08, 0.034], [0, 0]], 0.022);
  k.add(cyl(0.0145, 0.0165, 0.75, 9), OAK, [0, 0, -0.62], LIE, 1).add(cyl(0.022, 0.017, 0.07, 9), GILT, [0, 0, -0.275], LIE).add(cyl(0.021, 0.016, 0.03, 8), GILT, [0, 0, -0.995], LIE);
  wrap(k, HEMP, 0.018, 0.006, [-0.325, -0.34, -0.355, -0.71, -0.725, -0.965]);
  for (const a of [0.5, 2.594, 4.689]) {
    const vane = (u, v) => { const h = 0.014 + u * 0.082 * Math.min(1, v * 2.6 + 0.08) * (1 - 0.35 * v ** 3) * (1 - 0.1 * ((v * 9) % 1)), b = a + u * 0.2; return [Math.cos(b) * h, Math.sin(b) * h, -0.735 - v * 0.215 - u * 0.05]; };
    for (const [v0, v1, m] of [[0, 0.42, VANE], [0.42, 0.62, BAR], [0.62, 1, VANE]]) k.add(surf(2, 4, (u, v) => vane(u, v0 + (v1 - v0) * v), true), m);
  }
  return k;
}
const REAL = {
  arrow: () => shaftArrow().build(),
  // Tên én: thân tên thật kẹp hai đôi lông cánh dài cụp ra sau.
  swallow: () => { const k = shaftArrow(); for (const s of [1, -1]) { plumage(k, [s * 0.015, 0, -0.36], [s * 0.42, 0.03, -0.68], 0.062, [s * 0.62, 0, 0.78]); plumage(k, [s * 0.015, 0, -0.47], [s * 0.3, 0.01, -0.84], 0.052, [s * 0.78, 0, 0.62]); } return k.build(); },
  spear: () => {
    const k = steelHead(new Kit(), [[-0.29, 0.013], [-0.255, 0.036], [-0.2, 0.05], [-0.12, 0.041], [-0.05, 0.02], [0, 0]], 0.018);
    k.add(cyl(0.0115, 0.013, 0.66, 9), OAK, [0, 0, -0.64], LIE).add(cyl(0.013, 0.021, 0.075, 9), GILT, [0, 0, -0.318], LIE).add(cone(0.016, 0.075, 7), GILT, [0, 0, -0.985], [-Math.PI / 2, 0, 0]);
    for (const s of [1, -1]) k.add(cone(0.011, 0.055, 6), EDGE, [s * 0.036, 0, -0.322], [0.5, 0, -s * Math.PI / 2]); // hai ngạnh chặn
    k.add(cyl(0.0155, 0.0155, 0.17, 9), GRIP, [0, 0, -0.6], LIE);
    wrap(k, GILT, 0.016, 0.0055, [-0.37, -0.5, -0.7, -0.93]); wrap(k, HEMP, 0.0165, 0.004, [-0.525, -0.55, -0.575, -0.6, -0.625, -0.65, -0.675]);
    for (const a of [2.6, 3.7]) plumage(k, [0, 0, -0.37], [Math.sin(a) * 0.055, Math.cos(a) * 0.055, -0.5], 0.02, [Math.cos(a), -Math.sin(a), 0]); // túm lông buộc cổ lao
    return k.build();
  },
};

// Lớp phép ôm ngoài tên và lao: ba sợi xoắn trên một bao mỏng, còn thấy thép và gỗ bên trong. uJag > 0 thì sợi gãy khúc như điện.
const sheathGeo = () => surf(28, 14, (u, v) => { const a = u * 6.28318, w = 0.012 + 0.1 * v ** 0.55; return [Math.cos(a) * w, Math.sin(a) * w, 0.035 - v * 1.05]; });
const VS_SHEATH = 'varying vec3 vO, vN; void main(){ vO=position; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FS_SHEATH = /* glsl */`
  uniform float uTime, uWrap, uJag, uSeed; uniform vec3 uColor, uCore; varying vec3 vO, vN;
  void main(){
    float v=clamp((.035-vO.z)/1.05,0.,1.), a=atan(vO.y,vO.x)/6.28318, st=floor(uTime*20.)+uSeed;
    float bend=(vn(vec2(v*13.,st))-.5)*.75*uJag, q=fract(a*3.+v*mix(3.4,2.2,uJag)-uTime*mix(3.2,.7,uJag)+bend)-.5;
    float gust=fbm(vec2(v*6.-uTime*7.,uSeed+floor(a*3.+v*3.4))), ends=smoothstep(0.,.05,v)*smoothstep(1.,.55,v);
    float strand=exp(-q*q*mix(70.,420.,uJag))*mix(smoothstep(.25,.6,gust),1.,uJag), core=exp(-q*q*mix(420.,1800.,uJag));
    float rim=pow(1.-min(abs(vN.z),1.),2.)*smoothstep(.35,.7,gust)*(1.-uJag*.6), nose=exp(-v*v*220.);
    float k=(strand*.75+rim*.28)*ends+nose*.35;
    gl_FragColor=vec4((uColor*k+uCore*core*ends*.9)*uWrap,k*.22*uWrap);
  }`;

// Bóng sẫm mềm lót sau tên: giữa đám quái đông màu vẫn tách ra được.
const FS_LINING = 'uniform float uGone; varying vec3 vO, vN; void main(){ float v=clamp((.035-vO.z)/1.05,0.,1.), n=abs(vN.z); gl_FragColor=vec4(vec3(.004,.007,.01),.72*n*n*smoothstep(0.,.06,v)*smoothstep(1.,.7,v)*(1.-uGone)); }';

// Dải sáng luôn quay mặt về camera giữa hai điểm: vệt tên, tia sét, cột sáng dùng chung một lượt vẽ.
const VS_STREAK = /* glsl */`
  attribute vec3 aHead, aTail, aCol; attribute vec4 aMisc; varying vec2 vP; varying vec3 vCol; varying vec4 vM; varying float vLen;
  void main(){
    vec3 a=(viewMatrix*vec4(aTail,1.)).xyz, b=(viewMatrix*vec4(aHead,1.)).xyz, d=b-a;
    vLen=length(d); vec3 c=mix(a,b,position.y), s=cross(d,c); float l=length(s);
    vP=vec2(position.x,position.y); vCol=aCol; vM=aMisc;
    gl_Position=projectionMatrix*vec4(c+(l>1e-4?s/l:vec3(1.,0.,0.))*position.x*aMisc.x,1.);
  }`;
// v phải kẹp: khử răng cưa nội suy lố mép nên v có lúc âm, pow ra NaN và bloom nở thành viên trắng ở đuôi vệt.
const FS_STREAK = /* glsl */`
  uniform float uTime, uCalm; varying vec2 vP; varying vec3 vCol; varying vec4 vM; varying float vLen;
  void main(){
    float u=vP.x, v=clamp(vP.y,0.,1.), a=vM.y, kind=vM.z, seed=vM.w, s=v*vLen; vec3 c; float k;
    if (kind>5.5) { // lụa đặc của tên đang lượn: nhiều sợi gió chụm lại, sợi ngoài tan trước, mép viền tối nên nổi trên nền đông
      float e=abs(u), seam=1.-abs(2.*v-1.), wire=.5+.5*sin(u*17.+sin(u*5.)*2.), age=1.-a;
      float lit=smoothstep(.25,.9,wire)*smoothstep(1.,.5,e+age*.7)+smoothstep(.2,.0,abs(u-.12))*.9;
      k=(smoothstep(1.,.55,e+age*.55)*(.45+.55*wire))*seam*4.6; c=(vCol*.95*lit+vec3(.5)*smoothstep(.12,.0,abs(u-.12))*a)*seam;
    } else if (kind<.5) {
      float n=fbm(vec2(u*1.5+seed,s*1.4-uTime*7.)), w=mix(.12,.62,v);
      float body=exp(-u*u/(w*w)*2.6)*pow(v,1.5), core=exp(-u*u*90.)*pow(v,2.5);
      k=body*(.35+.75*n)*smoothstep(1.,.96,v); c=vCol*k*1.5+(vCol*.5+.5)*core*.9;
    } else if (kind<1.5) {
      float f=floor(uTime*22.)+seed, env=smoothstep(0.,.12,v)*smoothstep(1.,.88,v);
      float o1=(fbm(vec2(s*.9,f*7.3))-.5)*2.2*env+(vn(vec2(s*5.,f*3.1))-.5)*.35*env, o2=(fbm(vec2(s*1.6+9.,f*4.7))-.5)*3.*env;
      float d=abs(u-o1), e=abs(u-o2), main=exp(-d*d*420.)*1.5+exp(-d*7.)*.5, fork=(exp(-e*e*500.)*.8+exp(-e*9.)*.15)*smoothstep(.45,.7,vn(vec2(s*.8,f)));
      k=(main+fork)*smoothstep(1.,.75,abs(u)); float heart=exp(-d*d*620.); c=vCol*k*(1.-.6*heart)+vec3(.42,.74,1.)*heart*1.25; // lõi xanh trong quầng vàng chanh
    } else if (kind>4.5) { // cột sáng của Nữ Thần: chân bo tròn rồi tan vào quầng đất, không cắt ngang
      float n=fbm(vec2(u*2.+seed,v*5.-uTime*2.5)), rise=s-1.1*(1.-sqrt(max(1.-u*u,0.))), foot=smoothstep(0.,2.4,rise), fall=smoothstep(1.,.35,v);
      k=(exp(-u*u*5.)*(.35+.7*n)+exp(-u*u*60.)*.8)*fall*foot*smoothstep(1.,.7,abs(u)); c=vCol*k*1.3;
    } else if (kind>3.5) { // mũi nhọn hai đầu: nhát đâm, tia tóe
      float go=1.-a, from=go*go*.85, w=clamp((v-from)/(1.-from),0.,1.); // gốc rút dần về mũi: tia văng ra ngoài rồi tắt
      float girth=pow(w,1.6)*pow(max(1.-v,0.),.45)*1.35+.001, body=smoothstep(girth,0.,abs(u)+.25*girth*fbm(vec2(v*9.+seed,u*2.)));
      k=body*body*.55; c=vCol*body*body*1.1+(vCol*.6+.3)*smoothstep(girth*.35,0.,abs(u))*w;
    } else if (kind>2.5) { // dải lụa sau tên đang lượn: đều suốt chiều dài, mỏng dần theo tuổi
      float w=mix(.12,.6,a), n=fbm(vec2(u*2.+seed,uTime*3.));
      float seam=1.-abs(2.*v-1.); // hai quãng liền nhau gối nửa thân lên nhau, cộng lại vừa đủ 1 nên không lộ mối nối
      k=exp(-u*u/(w*w)*2.2)*(.35+.6*n)*seam; c=vCol*k*1.2+(vCol*.6+.25)*exp(-u*u*60.)*a*.7*seam;
    } else {
      float n=fbm(vec2(u*2.+seed,v*5.-uTime*2.5)), fall=smoothstep(1.,.35,v);
      k=(exp(-u*u*5.)*(.35+.7*n)+exp(-u*u*60.)*.8)*fall*smoothstep(1.,.7,abs(u)); c=vCol*k*1.3;
    }
    gl_FragColor=vec4(c*a,k*a*.15)*(kind>5.5?max(uCalm,.85):uCalm);
  }`;

// Vũng và vệt độc: bùn sẫm loang lổ, mép rách lấn ra lõm vào, giọt văng ra ngoài. Khối nổi lên trên là nấm và bong bóng.
const FS_VENOM = /* glsl */`
  uniform float uTime, uT, uFade, uHalf, uLen, uSeed; uniform vec3 uColor; varying vec2 vP;
  void main(){
    float y=vP.y+uLen*.5, reach=min(uLen,uT*26.); vec2 q=vec2(vP.x,y-clamp(y,0.,reach)); float d=length(q)/uHalf;
    vec2 w=vec2(vP.x,y); float big=fbm(w*.85+uSeed), n=fbm(w*2.6+uSeed), m=fbm(w*2.2+vec2(uTime*.22,-uTime*.16)+n*2.);
    float edge=d+(big-.5)*1.5+(n-.5)*.5, body=smoothstep(1.,.5,edge), rim=exp(-(edge-.86)*(edge-.86)*150.);
    vec2 g=w*1.7+uSeed, id=floor(g), f=fract(g)-.5; float h=h21(id), drop=smoothstep(.24*h,.1*h,length(f-(vec2(h21(id+3.),h21(id+7.))-.5)*.5))*step(.35,h)*smoothstep(1.55,1.1,d);
    float veins=smoothstep(.56,.7,m)*body, wet=max(body,drop*.9);
    gl_FragColor=vec4(uColor*(body*.1+veins*.42+rim*.34+drop*.3)*uFade, wet*.7*uFade);
  }`;

// Bong bóng độc: vỏ trong, viền sáng, đốm bóng; sắc r của từng con là độ nổ, 0 còn nguyên tới 1 vỡ toang.
const VS_BUBBLE = /* glsl */`
  varying vec3 vN, vO; varying float vPop;
  void main(){ vN=normalize(normalMatrix*mat3(instanceMatrix)*normal); vO=position; vPop=instanceColor.r; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`;
const FS_BUBBLE = /* glsl */`
  uniform vec3 uColor; varying vec3 vN, vO; varying float vPop;
  void main(){
    float f=1.-clamp(vN.z,0.,1.), hole=vn(vO.xy*4.+vO.z*3.)-vPop*1.2; if (hole<-.1) discard;
    float rim=pow(f,1.6), shine=smoothstep(.93,.98,dot(vN,normalize(vec3(-.45,.7,.55)))), low=smoothstep(.2,-.9,vN.y)*.35, k=1.-vPop*.6;
    gl_FragColor=vec4((uColor*(.14+rim*.85+low)+vec3(.9,1.,.7)*shine*.9)*k,(.38+rim*.5)*k);
  }`;

// Dấu đất không viền tròn. 0: bóng mây tên lướt qua; 1: điện bò rễ cây từ tâm; 2: gió xoáy trôn ốc; 3: rãnh xẻ đất, vP.y dọc rãnh; 4: quạt gió xé cỏ; 5: chỗ sắp đáp; 6: quầng bình minh; 7: vành điện.
const FS_MARK = /* glsl */`
  uniform float uTime, uT, uFade, uR, uKind, uSeed, uHalf; uniform vec3 uColor; varying vec2 vP;
  void main(){
    float r=length(vP), px=uR, a=atan(vP.y,vP.x); vec2 w=vP*px;
    float rag=r+(fbm(w*.55+uSeed)-.5)*.42; vec3 c; float k;
    if (uKind>6.5) { // cuộn cảm: ba vành điện đứt quãng bò quanh tâm, sáng lần lượt từ trong ra theo nhịp giật
      float sum=0., dark=0.;
      for (int i=0;i<3;i++) {
        float n=float(i), R0=.34+.29*n, st=floor(uTime*14.)+n*17., turn1=a+uTime*(1.1-.8*n)*(i==1?-1.:1.);
        float d=(r-R0+(fbm(vec2(turn1*3.5,st*.37))-.5)*.11+(vn(vec2(turn1*16.,st))-.5)*.022)*px, gap=smoothstep(.36,.5,vn(vec2(turn1*1.6+n*5.,floor(uTime*2.4)+uSeed)));
        float beat=exp(-fract(uTime*1.667-n*.16)*3.6);
        sum+=(exp(-d*d*190.)*1.1+exp(-abs(d)*6.)*.2)*gap*(.3+.9*beat); dark+=exp(-d*d*9.)*gap;
      }
      k=min(dark,1.)*.5; c=uColor*sum*.95+vec3(.3,.55,1.)*sum*sum*.35;
    } else if (uKind>5.5) {
      float ray=pow(max(.5+.5*sin(a*9.+uSeed+fbm(vec2(a*2.,uTime*.4))*4.),0.),3.), pool=exp(-r*r*4.5)*smoothstep(1.,.6,r);
      k=pool*.12; c=uColor*pool*(.55+.75*ray*smoothstep(.05,.4,r));
    } else if (uKind>4.5) { // ba lưỡi sét cuốn vào tâm trên nền tối: tách khỏi vùng đỏ ở dưới
      float shut=mix(1.,.3,smoothstep(0.,.6,uT)), q=fract(a/6.28318*3.+uTime*.9-r*.55)-.5, w0=smoothstep(.0,.16,r)*(1.-smoothstep(shut*.8,shut,r));
      float edge=exp(-q*q*420.*(.35+r)), blade=smoothstep(-.3,0.,q)*step(q,0.), heart=exp(-r*r*90.);
      k=(1.-smoothstep(shut*.75,shut,r))*.62; c=uColor*(edge*.95+blade*blade*.1)*w0+(uColor*.4+.6)*heart*.8;
    } else if (uKind>3.5) {
      float ang=atan(vP.x,vP.y), in1=smoothstep(uHalf*1.12,uHalf*.9,abs(ang)), go=clamp(uT*5.,0.,1.), front=1.-(1.-go)*(1.-go);
      float q=(ang/uHalf*.5+.5)*6., f=q-floor(q+.5)+(vn(vec2(r*9.,floor(q+.5)+uSeed))-.5)*.1, w1=.025+.07*r;
      float cut=exp(-f*f/(w1*w1))*smoothstep(.1,.25,r)*(1.-smoothstep(.72,.98,r+.12*h21(vec2(floor(q+.5),uSeed))))*step(r,front);
      float gust1=exp(-(r-front)*(r-front)*90.)*(1.-go), lines=smoothstep(.55,.8,vn(vec2(ang*26.,r*3.-uTime*5.)))*exp(-uT*5.)*smoothstep(.1,.3,r)*step(r,front);
      k=in1*cut*.6; c=uColor*in1*(cut*(.12+1.1*exp(-uT*2.4))*(.5+.8*vn(w*5.))+gust1*.35+lines*.35*(1.-r));
    } else if (uKind>2.5) {
      float t0=vP.y*.5+.5, L=uR*2., x=vP.x*uHalf, grow=step(t0,clamp(uT*8.,0.,1.));
      float wide=uHalf*.62*pow(max(t0,0.),.4)*smoothstep(1.,.55,t0)*(.75+.5*vn(vec2(t0*L*2.3,uSeed)))+.001;
      float d=abs(x+(vn(vec2(t0*L*1.4,uSeed+7.))-.5)*uHalf*.35)/wide, lump=vn(vec2(x*9.+uSeed,t0*L*5.)), hot=exp(-uT*1.5);
      float trench=smoothstep(1.,.5,d), lip=exp(-(d-1.05)*(d-1.05)*12.)*smoothstep(0.,.1,t0)*smoothstep(1.,.9,t0);
      k=(trench*.8+lip*lump*.5)*grow; c=(uColor*(exp(-d*d*9.)*(1.5*hot+.12)+lip*lump*(.1+.55*hot))+vec3(.055,.045,.034)*lip*lump)*grow;
    } else if (uKind<.5) {
      float inside=smoothstep(.98,.62,rag), n=fbm(w*.45+vec2(uTime*.9,-uTime*.6));
      vec2 g=mat2(.86,.5,-.5,.86)*w*vec2(1.7,.62)+vec2(0.,uTime*3.4), id=floor(g), f=fract(g)-.5;
      float dart=step(.45,h21(id+uSeed))*smoothstep(.09,.03,abs(f.x))*smoothstep(.42,.3,abs(f.y));
      k=inside*(.2+.4*smoothstep(.35,.75,n)+.3*dart); c=uColor*inside*(.05+.1*smoothstep(.55,.8,n));
    } else if (uKind<1.5) {
      float grow=clamp(uT*7.,0.,1.), sum=0.;
      for (int i=0;i<2;i++) {
        float N=i==0?9.:14., st=floor(uTime*(i==0?9.:13.)), q=a*N/6.28318, id=floor(q)+float(i)*31.;
        float reach=(.42+.58*h21(vec2(id,st*.37+uSeed)))*grow*(i==0?1.:.7);
        float wob=(fbm(vec2(r*px*1.1+id*7.,st))-.5)*.75+(vn(vec2(r*px*4.,id+st))-.5)*.16;
        float d=abs(fract(q)-.5-wob)*6.28318/N*r*px;
        sum+=(exp(-d*d*340.)*1.1+exp(-d*7.)*.22)*smoothstep(reach+.01,reach*.55,r)*step(.3,h21(vec2(id,st)));
      }
      float core=exp(-r*px*2.2);
      k=smoothstep(.75,.1,rag)*.32; c=uColor*(sum*.95+core*.5)+(uColor*.4+.3)*min(sum*sum,1.)*.5;
    } else {
      float q=a/6.28318*7.-log(r+.06)*1.7+uTime*.32, id=mod(floor(q),7.), f=fract(q)-.5, g=fract(q*2.+.3)-.5;
      float n=vn(vec2(r*5.5+uTime*1.7+id*3.1,id)), line=exp(-f*f*(60.+50.*r))*smoothstep(.42,.8,n);
      float thin=exp(-g*g*220.)*smoothstep(.55,.85,vn(vec2(r*8.+uTime*2.6,id+9.)));
      float inside=smoothstep(1.,.72,rag)*smoothstep(.1,.4,r);
      float under=exp(-f*f*(16.+14.*r))*smoothstep(.36,.62,n); // nền sẫm rộng hơn nét sáng: đứng trên muối trắng vẫn đọc ra xoáy
      k=inside*(.12+.72*under); c=uColor*inside*(line*.55+thin*.28+.03)+uColor*vec3(.03,.1,.09)*under*inside;
    }
    gl_FragColor=vec4(c*uFade,k*uFade);
  }`;

// Vòng gió dựng đứng trước đường tên: nét chổi lệch tâm, loãng dần khi nở.
const FS_HOOP = /* glsl */`
  uniform float uK, uSeed; uniform vec3 uColor; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), rr=mix(.3,.86,1.-(1.-uK)*(1.-uK)), w=mix(.16,.05,uK);
    float brush=smoothstep(.25,.75,vn(vec2(a*2.2+uSeed,r*7.-uK*4.))), d=(r-rr+.05*sin(a*2.+uSeed))/w, tail=exp(-d*d*(d>0.?3.:.55));
    float k=tail*(.25+.95*brush)*(1.-uK)*(1.-uK)*smoothstep(1.,.92,r);
    gl_FragColor=vec4(uColor*k*1.15+k*k*.25,k*.22);
  }`;

// Khối ánh sáng đặc: mặt vát cạnh sáng tối theo hướng đèn, lõi nóng ở mút, tan bằng lỗ thủng loang dần. aV chạy 0 ở gốc tới 1 ở mút để mọc dài ra.
// uPad > 0 là lớp vỏ tối lộn mặt phía sau, làm viền: đứng trên nền muối trắng vẫn ra hình.
const VS_SOLID = /* glsl */`
  attribute float aV; uniform float uPad; varying vec3 vV, vO; varying float vA;
  void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); mv.xyz+=normalize(normalMatrix*normal)*uPad; vV=mv.xyz; vO=position; vA=aV; gl_Position=projectionMatrix*mv; }`;
const FS_SOLID = /* glsl */`
  uniform float uTime, uGrow, uGone, uHot, uPad, uSeed, uBody, uFray; uniform vec3 uColor, uDeep; varying vec3 vV, vO; varying float vA;
  void main(){
    float n=fbm(vO.xz*4.+vO.y*3.+uSeed), tear=fbm(vec2(vA*5.-uTime*5.,(vO.x+vO.y)*16.+uSeed)), gone=max(uGone*1.05,uFray*smoothstep(.5,0.,vA)*.72);
    float left=(uGone*1.05>=gone?n:tear)-gone; if (vA>uGrow || left<-.05) discard; // đuôi xơ ra thành sợi theo chiều bay
    float ember=(1.-smoothstep(0.,.14,left+.05))*step(.02,gone);
    vec3 c=uDeep*.35;
    if (uPad<=0.) {
      vec3 f=normalize(cross(dFdx(vV),dFdy(vV))); float lit=dot(f,normalize(vec3(-.75,.5,.4)))*.5+.5, rim=pow(1.-clamp(f.z,0.,1.),2.), vein=smoothstep(.12,.0,abs(vn(vec2(vA*9.-uTime*6.,vO.x*5.+vO.y*5.+uSeed))-.5));
      float flow=smoothstep(.3,.75,tear), heat=smoothstep(.4,1.,vA)*uHot;
      c=mix(uDeep,uColor,clamp(smoothstep(.4,.95,lit)*.6+flow*.55,0.,1.)); c+=(uColor*.4+.5)*smoothstep(.82,.99,lit)*.4+uColor*rim*.5;
      c+=(uColor*.7+.3)*(heat*heat*(.35+.5*flow)+vein*max(uHot-.7,0.)*.7+ember*.9);
    }
    gl_FragColor=vec4(c,uBody);
  }`;

// Dải gió quấn quanh người: năm dải ở năm tầm cao, position.z là số thứ tự dải.
const VS_GUST = /* glsl */`
  uniform float uTime, uR; varying vec2 vP; varying float vId;
  void main(){
    float u=position.x, v=position.y, id=position.z, a=id*2.513+u*(1.5+.25*id)+uTime*(1.5-.17*id), r=uR*(.34+.14*id);
    vP=vec2(u,v); vId=id;
    vec3 p=vec3(sin(a)*r,.35+id*.32+sin(a*2.+uTime)*.18+(v-.5)*(.5+.1*id)*sin(u*3.14159),cos(a)*r);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const FS_GUST = /* glsl */`
  uniform float uTime, uFade; uniform vec3 uColor; varying vec2 vP; varying float vId;
  void main(){
    float u=clamp(vP.x,0.,1.), v=clamp(vP.y,0.,1.), n=fbm(vec2(u*3.-uTime*1.1+vId*5.,v*9.)), ends=smoothstep(0.,.3,u)*smoothstep(1.,.75,u);
    float k=smoothstep(.42,.78,n)*ends*smoothstep(0.,.25,v)*smoothstep(1.,.75,v)*uFade;
    float under=smoothstep(.3,.55,n)*ends*smoothstep(0.,.12,v)*smoothstep(1.,.88,v)*uFade;
    gl_FragColor=vec4(uColor*(k*.6+under*.05),clamp(k*.2+under*.7,0.,.85));
  }`;

// Một bên cánh chim mọc theo +X, lông xuôi về -Z: `arm` từ vai tới khuỷu, `hand` từ khuỷu ra mút (gốc tọa độ ở khuỷu). Mỗi khúc một bản lề nên vỗ và gập được.
const ELBOW = 0.74;
function wingGeo([light, dark, cover, bone]) {
  const arm = new Kit(), hand = new Kit(), tones = [light, dark], short = [cover, dark];
  const row = (k, n, from, to, w, m, y) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), at = ([a, b]) => a.map((v, j) => v + (b[j] - v) * t); const p = at(from), q = at(to); p[1] += y + i * 0.003; q[1] += y * 0.3 + i * 0.003; plumage(k, p, q, w, [0.96, 0, 0.2], m); } };
  row(arm, 7, [[0.04, 0, 0.12], [ELBOW, 0, 0.2]], [[0.1, 0, -0.52], [ELBOW + 0.16, 0, -0.62]], 0.1, tones, 0);
  row(arm, 6, [[0.03, 0, 0.18], [ELBOW, 0, 0.26]], [[0.08, 0, -0.18], [ELBOW + 0.08, 0, -0.2]], 0.1, short, 0.035);
  row(arm, 6, [[0.0, 0, 0.24], [ELBOW, 0, 0.32]], [[0.05, 0, 0.0], [ELBOW + 0.04, 0, 0.04]], 0.09, [cover, cover], 0.06);
  arm.add(tube([[-0.04, 0.01, 0.2], [0.36, 0.05, 0.27], [ELBOW, 0.02, 0.32]], [0.07, 0.06, 0.045], 7), bone);
  row(hand, 9, [[0.02, 0, 0.2], [0.4, 0, 0.24]], [[0.14, 0, -0.72], [1.42, 0, 0.1]], 0.075, tones, 0); // mút lông tách như ngón tay
  row(hand, 6, [[0.0, 0, 0.26], [0.34, 0, 0.24]], [[0.12, 0, -0.2], [0.62, 0, 0.12]], 0.085, short, 0.03);
  hand.add(tube([[0, 0.02, 0.32], [0.22, 0.03, 0.31], [0.4, 0, 0.22]], [0.045, 0.04, 0.012], 7), bone);
  return [arm.build(), hand.build()];
}
const EAGLE = [mat(0xc9a06a, 0, 0.75, 0.4), mat(0x3a2212, 0, 0.8), mat(0x7a4c26, 0, 0.8, 0.25), mat(0x8a5a2c, 0, 0.8)], HOLY = [mat(0xd9cba8, 0, 0.7, 0.42), mat(0xa8783a, 0.4, 0.5, 0.3), mat(0xe6dcc4, 0, 0.7, 0.42), mat(0xc9973c, 0.8, 0.3, 0.3)];

// Thân chim ưng, mỏ chỉ về +Z: lưng nâu lợp lông vảy, gáy vàng, ức sáng có vằn, mỏ khoằm, đuôi quạt, vuốt quắp.
function eagleGeo() {
  const [LIGHT, DARK, COVER] = EAGLE, NAPE = mat(0xd89a44, 0, 0.75, 0.45), BEAK = mat(0xe8b23a, 0.1, 0.35, 0.3), EYE = mat(0xffe08a, 0, 0.3, 1), k = new Kit();
  k.add(tube([[0, 0, -0.5], [0, -0.01, -0.2], [0, -0.02, 0.1], [0, 0.02, 0.36], [0, 0.07, 0.5], [0, 0.08, 0.64]], [0.05, 0.14, 0.2, 0.15, 0.115, 0.06], 10, 14), COVER).add(ball(0.17, 10, 8), LIGHT, [0, -0.075, 0.08], [0, 0, 0], [0.95, 0.8, 1.9]);
  for (let r = 0; r < 7; r++) for (let i = -2; i < 3; i++) { const a = (i + (r % 2) * 0.5) * 0.52, z = 0.52 - r * 0.13, w = 0.1 + 0.11 * Math.sin((r + 1) * 0.42); plumage(k, [Math.sin(a) * w, 0.07 + Math.cos(a) * w * 0.82, z], [Math.sin(a) * w * 1.25, 0.05 + Math.cos(a) * w * 0.85, z - 0.24], 0.06, [Math.cos(a), -Math.sin(a), 0], r < 3 ? [NAPE, COVER] : [COVER, DARK]); }
  for (let r = 0; r < 4; r++) for (const i of [-1, 0, 1]) plumage(k, [i * 0.09, -0.2 + 0.03 * Math.abs(i), 0.32 - r * 0.15], [i * 0.1, -0.2 + 0.035 * Math.abs(i), 0.12 - r * 0.15], 0.06, [1, 0, 0], [LIGHT, COVER]);
  k.add(tube([[0, 0.09, 0.62], [0, 0.08, 0.72], [0, 0.0, 0.77]], [0.055, 0.04, 0.003], 7), BEAK);
  for (const s of [1, -1]) {
    k.add(ball(0.02, 7, 5), EYE, [s * 0.082, 0.11, 0.57]);
    k.add(tube([[s * 0.08, -0.16, -0.08], [s * 0.09, -0.27, -0.02]], [0.045, 0.02], 6), LIGHT);
    for (const t of [-0.05, 0, 0.05]) k.add(tube([[s * 0.09 + t * 0.5, -0.27, -0.01], [s * 0.09 + t, -0.33, 0.06], [s * 0.09 + t, -0.4, 0.03]], [0.018, 0.013, 0.001], 5), BEAK);
  }
  for (let i = -3; i < 4; i++) plumage(k, [i * 0.02, 0.012 * Math.abs(i), -0.4], [i * 0.13, -0.02, -1.02 + 0.03 * i * i], 0.085, [1, 0, 0], [LIGHT, DARK]);
  return k.build();
}

// Hàm bẫy của Ấn Con Mồi, bán kính 1: hai nửa vành sắt rèn sứt mẻ, răng cong chụm vào con mồi, mút răng nóng vàng.
function snareGeo() {
  const DULL = mat(0x4a4038, 0.7, 0.5), WORN = mat(0x8a6a3a, 0.8, 0.4, 0.3), HOT = mat(0xffc860, 0.2, 0.3, 0.95), k = new Kit();
  for (const h of [0, 1]) {
    const a0 = h * Math.PI + 0.16, span = Math.PI - 0.32, at = (t, r, y) => [Math.sin(a0 + t * span) * r, y, Math.cos(a0 + t * span) * r];
    k.add(surf(26, 6, (u, v) => { const b = v * 6.283, n = 1 + 0.18 * Math.sin(u * 37) + 0.12 * Math.sin(u * 83 + 1), end = Math.min(1, Math.min(u, 1 - u) * 14 + 0.05); return at(u, 1 + Math.cos(b) * 0.075 * n * end, 0.05 + Math.sin(b) * 0.045 * n * end); }), DULL);
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7, big = 0.82 + 0.3 * ((i * 5 + h * 2) % 4) / 3, lean = 0.02 * ((i * 3) % 3 - 1);
      k.add(tube([at(t, 1.02, 0.03), at(t + lean * 0.5, 1.05, 0.2 * big), at(t + lean, 0.93, 0.38 * big)], [0.068, 0.052, 0.03], 5, 6), WORN, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([at(t + lean, 0.935, 0.375 * big), at(t + lean, 0.84, 0.46 * big), at(t + lean, 0.72, 0.5 * big)], [0.03, 0.018, 0.001], 5, 4), HOT, [0, 0, 0], [0, 0, 0], 1, true);
    }
    k.add(cyl(0.05, 0.06, 0.12, 6), WORN, at(0, 1, 0.06)); // chốt bản lề
  }
  return k.build();
}

// Vòng lông của lúc lấy đà đi săn, bán kính 1: mười hai chiếc lông dựng chéo như vành tổ ưng, cao thấp xen nhau.
function wreathGeo() {
  const PALE = mat(0xffffff, 0, 0.7, 0.55), DIM = mat(0x5a4a38, 0, 0.8, 0.2), k = new Kit();
  for (let i = 0; i < 12; i++) {
    const a = i * 0.5236, b = a + 0.62, h = 0.62 + 0.5 * ((i * 5) % 4) / 3, r = 0.86 + 0.12 * ((i * 3) % 3 - 1);
    plumage(k, [Math.sin(a) * r, 0.02, Math.cos(a) * r], [Math.sin(b) * (r + 0.24), h, Math.cos(b) * (r + 0.24)], 0.105, [Math.sin(a), 0.1, Math.cos(a)], [PALE, DIM]);
  }
  return k.build();
}

// Dấu bám trên quái, chung một lượt vẽ mỗi loại. Bán kính 1, quay mặt về +Z.
const HOT = mat(0xff8a1e, 0, 0.5, 0.6), SOOT = mat(0x1a0f08, 0, 1), THORN = mat(0x3f7a34, 0, 0.8, 0.12), SPROUT = mat(0xa6d85a, 0, 0.7, 0.45), PALEGOLD = mat(0xffd08a, 0, 0.4, 0.55), CLOD = mat(0x8a7558, 0, 1);
const SIGN = {
  // Ba rãnh vuốt chim ưng: miệng rách sẫm, ruột nóng.
  claw: () => {
    const k = new Kit();
    for (const i of [-1, 0, 1]) for (const [w, z, m] of [[0.15, 0, SOOT], [0.075, 0.07, HOT]]) {
      const l = 0.95 - 0.18 * Math.abs(i);
      k.add(tube([[i * 0.42 + 0.3, l, z - 0.16], [i * 0.42 + 0.1, l * 0.3, z + 0.03], [i * 0.42 - 0.08, -l * 0.4, z + 0.03], [i * 0.42 - 0.3, -l, z - 0.16]], [0.004, w, w * 0.85, 0.004], 5, 10), m, [0, 0, 0], [0, 0, 0], [1, 1, 0.55]);
    }
    return k.build();
  },
  // Dây gai trồi khỏi đất quấn quanh chân.
  vine: () => {
    const k = new Kit();
    for (let i = 0; i < 3; i++) {
      const at = (t) => { const a = i * 2.1 + t * 5.2, r = 1.12 - 0.3 * t; return [Math.sin(a) * r, 0.04 + t * (0.75 + 0.2 * i), Math.cos(a) * r]; };
      k.add(tube([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(at), [0.1, 0.085, 0.075, 0.07, 0.055, 0.04, 0.004], 5, 20), THORN);
      for (let j = 1; j < 7; j++) { const [x, y, z] = at(j / 7), a = Math.atan2(x, z); if (j % 2) k.add(cone(0.05, 0.24), PALEGOLD, [x * 1.1, y + 0.04, z * 1.1], [Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2]); else k.add(ball(0.13, 6, 4), SPROUT, [x * 1.1, y + 0.05, z * 1.1], [0.5, a, 0.4], [0.7, 0.22, 1.5]); }
    }
    return k.build();
  },
  // Ấn săn trên đầu: vành nứt bốn quãng, bốn mũi nhọn chụm vào con mắt thoi, viền tối để đứng trước quái vẫn đọc ra.
  brand: () => {
    const k = new Kit();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a);
      for (const [t, z, m] of [[0.17, -0.05, SOOT], [0.085, 0.04, HOT]]) k.add(ring(0.92, t, 9, 1.12), m, [0, 0, z], [0, 0, a + 0.225], [1, 1, 0.6]);
      for (const [r, h, z, m] of [[0.25, 0.98, -0.05, SOOT], [0.15, 0.78, 0.04, HOT]]) k.add(cone(r, h, 4), m, [s * 0.86, c * 0.86, z], [0, 0, Math.PI - a], [1, 1, 0.5], true);
    }
    return k.add(ball(0.24, 4, 2), SOOT, [0, 0, -0.03], [0, 0, 0], [0.9, 1.35, 0.6]).add(ball(0.15, 4, 2), PALEGOLD, [0, 0, 0.06], [0, 0, 0], [0.9, 1.35, 0.6]).build();
  },
  // Mô đất nứt quanh chỗ tên hay lao cắm: không có nó thì mũi cắm trông như lơ lửng.
  clod: () => {
    const k = new Kit().add(ball(0.1, 7, 4), CLOD, [0, 0, 0], [0, 0, 0], [1, 0.5, 1]);
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3 * (i % 2); k.add(ball(0.055 - 0.006 * (i % 3), 4, 3), CLOD, [Math.sin(a) * 0.11, 0.01, Math.cos(a) * 0.11], [a, i, 0]); }
    return k.build();
  },
  // Vầng dương sau đầu Nữ Thần.
  halo: () => {
    const k = new Kit().add(ring(0.72, 0.06, 28), HOT).add(ring(0.56, 0.028, 28), PALEGOLD);
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, l = i % 2 ? 0.3 : 0.6; k.add(cone(0.075, l, 4), i % 2 ? HOT : PALEGOLD, [Math.sin(a) * (0.74 + l / 2), Math.cos(a) * (0.74 + l / 2), 0], [0, 0, -a], [1, 1, 0.4], true); }
    return k.build();
  },
};

// Tấm mỏng hơi cong, rộng theo `wide(v)`: lá và lông vũ.
const petal = (length, wide, m) => new Kit().add(surf(2, 4, (u, v) => [(u * 2 - 1) * wide(v), Math.sin(v * 3.1) * length * 0.16 + Math.abs(u * 2 - 1) * wide(v) * 0.5, (v - 0.5) * length], true), m).build();
const SCRAP = {
  leaf: () => petal(0.34, (v) => 0.1 * Math.sin((v * 0.96 + 0.02) * Math.PI) ** 0.8, mat(0xffffff, 0, 0.7, 0.45)),
  feather: () => petal(0.46, (v) => 0.055 * Math.min(1, v * 6 + 0.12) * (1 - 0.95 * v ** 5), mat(0xffffff, 0, 0.7, 0.5)),
  straw: () => new Kit().add(box(0.018, 0.018, 0.34), mat(0xffffff, 0, 0.9)).build(),
};

// Bù nhìn rơm: cọc gỗ, thân rơm bó dây, đầu bao tải khâu, khăn trùm màu của chủ, bia tròn trước ngực, vài mũi tên cắm.
function dollGeo() {
  const POLE = mat(0x4a2e1a, 0, 0.85), THATCH = mat(0xa87c34, 0, 0.95, 0.1), STRAW = mat(0xc09444, 0, 0.95, 0.12), STRAW2 = mat(0x9a7430, 0, 0.95, 0.1), SACK = mat(0xc0a478, 0, 0.95, 0.08), ROPE = mat(0x38241a, 0, 0.9), DARK = mat(0x1c130c, 0, 1), CLOAK = mat(0x2f8a62, 0, 0.9, 0.25), CHALK = mat(0xb8b09a, 0, 0.9), GEM = mat(0x7fe0b0, 0, 0.6, 0.5);
  const k = new Kit().add(cyl(0.06, 0.075, 1.5, 7), POLE, [0, 0.75, 0]).add(cyl(0.045, 0.045, 1.7, 6), POLE, [0, 1.38, 0], [0, 0, Math.PI / 2 + 0.05]);
  for (const a of [0.4, 2.5, 4.6]) k.add(cyl(0.035, 0.045, 0.62, 5), POLE, [Math.sin(a) * 0.2, 0.2, Math.cos(a) * 0.2], [-Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75]);
  k.add(cyl(0.3, 0.22, 0.55, 10), STRAW, [0, 1.2, 0], [0, 0, 0], 1, true).add(cyl(0.21, 0.36, 0.42, 11), STRAW2, [0, 0.76, 0], [0, 0, 0], 1, true);
  for (const y of [0.96, 1.42]) k.add(ring(0.235, 0.035, 14), ROPE, [0, y, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 13; i++) {
    const a = i * 0.483;
    k.add(cone(0.05, 0.34), i % 2 ? STRAW : STRAW2, [Math.sin(a) * 0.33, 0.5, Math.cos(a) * 0.33], [Math.PI - Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35]);
  }
  for (const s of [-1, 1]) { // tay rơm xòe
    k.add(cyl(0.12, 0.09, 0.46, 8), STRAW, [s * 0.52, 1.4 - s * 0.025, 0], [0, 0, Math.PI / 2], 1, true).add(ring(0.11, 0.028, 10), ROPE, [s * 0.68, 1.4, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 6; i++) k.add(cone(0.035, 0.36), i % 2 ? STRAW2 : STRAW, [s * 0.86, 1.4 + Math.sin(i * 1.05) * 0.08, Math.cos(i * 1.05) * 0.08], [Math.cos(i * 1.05) * 0.4, 0, -s * (Math.PI / 2 - Math.sin(i * 1.05) * 0.4)]);
  }
  k.add(ball(0.21, 12, 9), SACK, [0, 1.72, 0.02], [0.12, 0, 0.1], [0.95, 1.12, 0.95]).add(ring(0.13, 0.03, 12), ROPE, [0, 1.52, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.add(box(0.1, 0.022, 0.02), DARK, [s * 0.085, 1.76, 0.21], [0, s * 0.35, t * 0.78]); // mắt khâu chữ thập
  k.add(box(0.17, 0.018, 0.02), DARK, [0, 1.64, 0.215]);
  for (let i = -1; i < 2; i++) k.add(box(0.014, 0.05, 0.02), DARK, [i * 0.055, 1.64, 0.22]);
  // Nón rơm rộng vành: nhìn từ trên cao, phía nào cũng ra bù nhìn.
  k.add(surf(20, 5, (u, v) => { const a = u * 6.283, r = 0.02 + 0.44 * v; return [Math.sin(a) * r, 2.06 - 0.3 * v ** 0.8 + 0.025 * Math.sin(a * 3) * v, Math.cos(a) * r]; }, true), THATCH).add(surf(20, 1, (u, v) => { const a = u * 6.283, r = 0.2 + 0.035 * v; return [Math.sin(a) * r, 1.945 - 0.035 * v, Math.cos(a) * r]; }, true), GEM);
  for (let i = 0; i < 14; i++) { const a = i * 0.449; k.add(cone(0.022, 0.2), STRAW2, [Math.sin(a) * 0.46, 1.74, Math.cos(a) * 0.46], [Math.PI - Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1]); }
  k.add(surf(22, 5, (u, v) => { const a = (u - 0.5) * 5 + Math.PI, r = 0.15 + 0.31 * v ** 0.7 + 0.02 * Math.sin(a * 7) * v; return [Math.sin(a) * r * 1.2, 1.56 - 0.36 * v ** 1.2 + (v === 1 ? 0.07 * Math.sin(u * 60) : 0), Math.cos(a) * r - 0.03]; }, true), CLOAK);
  // Cán cờ sau lưng, cờ đuôi nheo sáng và đèn treo: cao hơn đầu quái nên giữa đám đông vẫn nhận ra.
  const FLAG = mat(0x49d39a, 0, 0.8, 0.62), LAMP = mat(0xffd98a, 0, 0.4, 1);
  k.add(cyl(0.028, 0.036, 2.9, 6), POLE, [-0.16, 1.45, -0.26]).add(cyl(0.02, 0.02, 0.8, 5), POLE, [0.12, 2.82, -0.26], [0, 0, Math.PI / 2]).add(ball(0.055, 8, 6), BRASS, [-0.16, 2.95, -0.26]);
  k.add(surf(6, 8, (u, v) => [-0.12 + u * 0.56, 2.8 - v * (0.95 - 0.34 * (1 - Math.abs(u * 2 - 1))), -0.26 + 0.07 * Math.sin(v * 6 + u * 3) * v], true), FLAG);
  k.add(ball(0.09, 9, 7), LAMP, [0.72, 1.12, 0.02]).add(cyl(0.012, 0.012, 0.22, 4), ROPE, [0.72, 1.28, 0.02]).add(cone(0.12, 0.09, 8), POLE, [0.72, 1.23, 0.02]);
  for (const [r, z, m] of [[0.2, 0.3, POLE], [0.175, 0.325, CHALK], [0.12, 0.34, CLOAK], [0.06, 0.355, GEM]]) k.add(cyl(r, r, 0.03, 16), m, [0, 1.2, z], LIE);
  for (const [x, y, tilt] of [[0.05, 1.27, 0.25], [-0.09, 1.12, -0.2], [0.14, 0.86, 0.35]]) {
    k.add(cyl(0.013, 0.013, 0.55, 5), POLE, [x + tilt * 0.25, y + 0.09, 0.55], [Math.PI / 2 - 0.3, 0, -tilt]);
    k.add(box(0.09, 0.01, 0.14), CHALK, [x + tilt * 0.45, y + 0.16, 0.76], [-0.3, tilt, 0.6]);
  }
  return k.build();
}

// Rừng thỏi băng đâm toả ra từ tâm: thỏi giữa cao, càng ra rìa càng thấp và ngả ra ngoài. Bán kính 1.
function spiresGeo() {
  const CORE = mat(0x8fd4f0, 0.1, 0.18, 0.55), SHELL = mat(0xd4f2ff, 0.1, 0.25, 0.35), k = new Kit();
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996, d = 0.06 + 0.86 * Math.sqrt(i / 22), h = (0.62 - 0.4 * d) * (0.7 + 0.6 * ((i * 7) % 5) / 4), lean = 0.12 + 0.62 * d, r = 0.05 + 0.03 * ((i * 3) % 4) / 3;
    const rot = [Math.cos(a) * lean, i, -Math.sin(a) * lean], up = new THREE.Vector3(0, 1, 0).applyEuler(euler.set(...rot)), at = (y) => [Math.sin(a) * d + up.x * y, up.y * y - 0.02, Math.cos(a) * d + up.z * y];
    k.add(cyl(r, r * 0.8, h * 0.62, 5), i % 3 ? CORE : SHELL, at(h * 0.31), rot, 1, true).add(cone(r, h * 0.45, 5), SHELL, at(h * 0.845), rot, 1, true);
  }
  return k.build();
}

// Lưới của khối ánh sáng, mũi chỉ về +Z. Đỉnh dùng chung để pháp tuyến trơn, vỏ viền không hở mép.
function solidGeo(draw) {
  const spots = [], along = [], idx = [], vert = (x, y, z, v) => { spots.push(x, y, z); along.push(v); return along.length - 1; };
  // Tấm vát: viền `rim` [x, z] đi theo chiều từ +X sang mũi rồi về -X, gồ lên `h` ở tâm (cx, cz); `turn` xoay quanh trục Z.
  const plate = (rim, cz, h, turn = 0, cx = 0) => {
    const c = Math.cos(turn), s = Math.sin(turn), put = (x, y, z) => vert(x * c - y * s, x * s + y * c, z, clamp01(z + 1)), top = put(cx, h, cz), low = put(cx, -h, cz), at = rim.map(([x, z]) => put(x, 0, z));
    at.forEach((a, i) => { const b = at[(i + 1) % at.length]; idx.push(top, b, a, low, a, b); });
  };
  // Cành thuôn theo đường gấp khúc `pts` [x, y, z], bán kính từ r0 tới r1, hoặc r0 là hàm theo quãng đường.
  const limb = (pts, r0, r1, v0 = 0, v1 = 1, sides = 4) => {
    const rings = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], k = i / (pts.length - 1), r = typeof r0 === 'function' ? r0(k) : r0 + (r1 - r0) * k;
      quat.setFromUnitVectors(UP, dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize());
      return Array.from({ length: sides }, (_, j) => { const t = (j / sides) * Math.PI * 2; pos.set(Math.cos(t) * r, Math.sin(t) * r, 0).applyQuaternion(quat); return vert(p[0] + pos.x, p[1] + pos.y, p[2] + pos.z, v0 + (v1 - v0) * k); });
    });
    for (let i = 1; i < rings.length; i++) for (let j = 0; j < sides; j++) { const n = (j + 1) % sides, [a, b, c, d] = [rings[i - 1][j], rings[i - 1][n], rings[i][j], rings[i][n]]; idx.push(a, b, c, b, d, c); }
    for (const [ring, flip] of [[rings[0], true], [rings.at(-1), false]]) for (let j = 1; j < sides - 1; j++) idx.push(ring[0], ring[flip ? j + 1 : j], ring[flip ? j : j + 1]);
  };
  draw({ plate, limb });
  const g = new THREE.BufferGeometry().setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setAttribute('aV', new THREE.Float32BufferAttribute(along, 1));
  g.computeVertexNormals();
  return g;
}

const mirror = (half) => [...half, ...half.filter(([x]) => x).reverse().map(([x, z]) => [-x, z])];
const SOLIDS = {
  // Lao ánh sáng: thân dài đặc, đầu thoi.
  lance: ({ plate, limb }) => { plate(mirror([[0, -0.26], [0.13, -0.36], [0.085, -0.2], [0, 0]]), -0.22, 0.075); limb([[0, 0, -1], [0, 0, -0.6], [0, 0, -0.22]], 0.008, 0.032, 0, 0.75, 5); },
  // Điện hoặc nhựa độc quấn quanh cán lao, hai sợi ngược nhau.
  coil: ({ limb }) => { for (const o of [0, Math.PI]) limb(Array.from({ length: 15 }, (_, i) => { const k = i / 14, a = o + k * 17, r = (i % 2 ? 0.26 : 0.13) * (1.15 - 0.75 * k); return [Math.cos(a) * r, Math.sin(a) * r, k * 1.9 - 0.85]; }), 0.012, 0.036); },
  // Sóng gió: bảy lưỡi cong toả từ tâm, sát đất. Bán kính 1.
  swirl: ({ limb }) => { for (let i = 0; i < 7; i++) { const arm = (k) => { const a = i * 0.898 + k * 1.25, r = 0.16 + 0.84 * k; return [Math.sin(a) * r, 0.05 + 0.09 * Math.sin(k * 3.1) + (i % 3) * 0.04, Math.cos(a) * r]; }; limb(Array.from({ length: 13 }, (_, j) => arm(j / 12)), (k) => 0.001 + 0.034 * Math.sin(k * Math.PI) ** 1.4 * (0.5 + 0.7 * k), 0, 0, 0.9); } },
  // Lốc: bốn sợi tròn xoắn hai vòng từ chân lên cao, phễu loe dần. Bán kính 1, cao 1.
  cyclone: ({ limb }) => { for (let i = 0; i < 4; i++) { const o = i * 1.571, top = 0.75 + 0.25 * (i % 2), arm = (k) => { const a = o + k * 8.5, r = 0.22 + 0.78 * k ** 1.4; return [Math.sin(a) * r, 0.02 + top * k, Math.cos(a) * r]; }; limb(Array.from({ length: 27 }, (_, j) => arm(j / 26)), (k) => 0.001 + 0.055 * Math.sin(k * Math.PI) ** 0.8, 0, 0, 1, 6); } },
  // Quả sấm: lõi nhiều mặt mọc gai nhọn.
  fruit: ({ limb }) => {
    limb([[0, 0, -0.62], [0, 0, 0]], 0.12, 0.56, 0.5, 0.6, 7); limb([[0, 0, 0], [0, 0, 0.62]], 0.56, 0.12, 0.6, 0.8, 7);
    for (let i = 0; i < 13; i++) { const y = 1 - (2 * i + 1) / 13, a = i * 2.39996, r = Math.sqrt(1 - y * y), l = 0.95 + ((i * 5) % 4) * 0.13, d = [Math.cos(a) * r, y, Math.sin(a) * r]; limb([d.map((x) => x * 0.3), d.map((x) => x * l)], 0.2, 0.004, 0.3, 1); }
  },
  // Cú trúng: chùm gai lệch, dồn về phía đòn đâm tới.
  burst: ({ limb }) => { for (let i = 0; i < 12; i++) { const z = 0.95 - i * 0.135, a = i * 2.39996, r = Math.sqrt(1 - z * z), l = (0.5 + 0.5 * Math.max(0, z)) * (0.75 + ((i * 7) % 5) * 0.12), d = [Math.cos(a) * r, Math.sin(a) * r, z]; limb([d.map((x) => x * 0.04), d.map((x) => x * l * 0.35), d.map((x) => x * l)], 0.085, 0.002, 1, 0.3); } },
  // Cây sét: thân gấp khúc dựng đứng, năm cành toả tán, bộ rễ bò trên đất dồn về phía trước.
  tree: ({ limb }) => {
    const zig = (from, d, len, n, seed, r, v0, v1) => {
      const pts = [from]; let p = from;
      for (let i = 1; i <= n; i++) { const s = (len / n) * (0.8 + 0.4 * ((i * 3 + seed) % 3) / 2), w = (i % 2 ? 1 : -1) * len * 0.09; p = [p[0] + d[0] * s + d[2] * w, Math.max(0.03, p[1] + d[1] * s + (i % 2 ? 0.5 : -0.5) * w), p[2] + d[2] * s - d[0] * w]; pts.push(p); }
      limb(pts, r, 0.012, v0, v1); return pts;
    };
    const trunk = [[0, 0, 0], [0.16, 0.42, 0.05], [-0.1, 0.72, 0.08], [0.1, 1.2, 0.12], [0, 1.5, 0.16]];
    limb(trunk, 0.2, 0.1, 0, 0.45, 5);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + 0.3, up1 = 0.55 + ((i * 5) % 3) * 0.28, d = [Math.sin(a) * 0.85, up1, Math.cos(a) * 0.85 + 0.15];
      const main = zig(trunk[i % 2 ? 4 : 3], d, 1.35, 4, i, 0.1, 0.4, 0.95);
      zig(main[2], [Math.sin(a + 0.9), up1 * 0.6, Math.cos(a + 0.9)], 0.75, 3, i + 1, 0.055, 0.7, 1); zig(main[3], [Math.sin(a - 0.8), up1, Math.cos(a - 0.8)], 0.55, 2, i, 0.04, 0.8, 1);
    }
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 3.9, far = 2.4 - Math.abs(a) * 0.55, main = zig([0, 0.05, 0], [Math.sin(a), 0, Math.cos(a)], far, 5, i, 0.12, 0.1, 1); zig(main[3], [Math.sin(a + 0.7), 0, Math.cos(a + 0.7)], 0.7, 3, i, 0.05, 0.6, 1); }
  },
};

// Cụm nấm độc: ba cây cao thấp ngả ra ngoài, mũ sần đốm sáng, phiến dưới mũ.
function shroomGeo() {
  const STALK = mat(0xb9b88a, 0, 0.8), CAP = mat(0x4c6a1c, 0, 0.45), GILL = mat(0x9ab04a, 0, 0.8, 0.25), SPOT = mat(0xd8ff5a, 0, 0.5, 0.9), k = new Kit();
  for (const [a, d, h, r] of [[0, 0, 0.62, 0.27], [1.9, 0.24, 0.4, 0.19], [4.3, 0.26, 0.3, 0.16]]) {
    const x = Math.sin(a) * d, z = Math.cos(a) * d, tx = x * 1.5, tz = z * 1.5 + 0.03, dome = (u, v) => { const t = u * 6.283, q = v * 1.5; return [tx + Math.sin(t) * Math.sin(q) * r * (1 + 0.05 * Math.sin(t * 5)), h + Math.cos(q) * r * 0.78 - 0.04, tz + Math.cos(t) * Math.sin(q) * r]; };
    k.add(surf(7, 3, (u, v) => { const t = u * 6.283, w = r * (0.24 - 0.09 * Math.sin(v * 3.1)); return [x + (tx - x) * v + Math.sin(t) * w, h * v, z + (tz - z) * v + Math.cos(t) * w]; }, true), STALK);
    k.add(surf(12, 4, dome, true), CAP).add(surf(12, 1, (u, v) => { const t = u * 6.283, q = r * (0.98 - 0.75 * v); return [tx + Math.sin(t) * q, h + 0.015 * v, tz + Math.cos(t) * q]; }, true), GILL);
    for (let i = 0; i < 6; i++) k.add(ball(r * (0.1 + 0.05 * (i % 3)), 6, 4), SPOT, dome((i * 0.382) % 1, 0.25 + 0.12 * (i % 5)), [0, 0, 0], [1, 0.6, 1]);
  }
  return k.build();
}

export class HuntFx {
  constructor(scene, particles) {
    Object.assign(this, { scene, particles, uTime: { value: 0 }, kinds: [], bolts: [], streaks: [], scraps: [], nextScrap: 0 });
    const swarm = (geo, n = BOLTS) => {
      const mesh = new THREE.InstancedMesh(geo, makeMaterial(0xe8ffb0), n);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.bodies = { arrow: swarm(arrowGeo()), lance: swarm(lanceGeo()) };
    this.shrooms = swarm(shroomGeo(), SHROOMS);
    this.bubbles = swarm(new THREE.IcosahedronGeometry(1, 2), BUBBLES);
    this.bubbles.material = fxMaterial({ uColor: { value: new THREE.Color(0x9ee02e) }, uCalm: CALM }, VS_BUBBLE, FS_BUBBLE, THREE.FrontSide);
    this.bubbles.renderOrder = 3;
    this.scrapMeshes = {};
    for (const k in SCRAP) this.scrapMeshes[k] = swarm(SCRAP[k](), SCRAPS);
    this.signMeshes = {};
    this.signs = [];
    for (const k in SIGN) this.signMeshes[k] = swarm(SIGN[k](), k === 'clod' ? PINS : SIGNS);
    for (let i = 0; i < SCRAPS; i++) this.scraps.push({ until: -1, orbit: null });
    for (let i = 0; i < BOLTS; i++) this.bolts.push({ on: false, flow: null, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, sx: 0, sy: 0, sz: 0 });
    for (let i = 0; i < STREAKS; i++) this.streaks.push({ until: -1 });
    this.nextStreak = 0;
    this.pins = [];

    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(CORNERS, 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array((BOLTS + STREAKS) * n), n).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
    this.attrs = [attr('aHead', 3), attr('aTail', 3), attr('aCol', 3), attr('aMisc', 4)];
    this.ribbon = new THREE.Mesh(geo, fxMaterial({ uTime: this.uTime, uCalm: CALM }, VS_STREAK, FS_STREAK));
    this.ribbon.frustumCulled = false;
    this.ribbon.renderOrder = 4;
    geo.instanceCount = 1;
    scene.add(this.ribbon);

    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make.call(this); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = step;
      for (let i = 0; i < n; i++) pool.acquire(); // tạo sẵn để postfx.warm() biên dịch trước trận
      while (pool.active.length) pool.release(pool.active[0]);
      this.kinds.push(pool);
      return pool;
    };
    this.pools = kind(6, this.makePool, this.stepPool);
    this.rings = kind(4, this.makeRing, this.stepRing);
    this.wings = kind(2, this.makeWings, this.stepWings);
    this.marks = kind(14, this.makeMark, this.stepMark);
    this.hoops = kind(8, this.makeHoop, this.stepHoop);
    this.spires = kind(3, this.makeSpires, this.stepSpires);
    this.solids = kind(14, this.makeSolid, this.stepSolid);
    this.missiles = kind(14, this.makeMissile, this.stepMissile);
    this.scars = kind(12, this.makeMark, this.stepMark); // rãnh đất nằm lại lâu
    this.kinds.length -= 3; // chạy riêng ở update: một chiêu bung cả chục khối, đếm vào calm.js thì chính nó tự mờ đi
    this.gusts = kind(2, this.makeGust, this.stepGust);
    this.hawks = kind(1, this.makeHawk, this.stepHawk);
    this.dolls = kind(2, this.makeDoll, this.stepDoll);
  }

  spawn(pool, duration) { return Effects.prototype.spawn.call(this, pool, duration); }
  flat(fs, extra) { return Effects.prototype.flat.call(this, fs, extra); }

  /**
   * Một mũi tên ('arrow'), ngọn lao ('lance') hoặc tia điện bò ('spark'). Nơi gọi tự dời x, y, z và hướng dx, dy, dz;
   * `flow.on` tắt thì vật dừng, cắm lại `stick` giây. `twist`: bán kính hai dải gió xoắn quanh đường bay. Trả về null khi hết chỗ.
   */
  bolt({ kind = 'arrow', color = 0xc8ff7a, len = 2.6, size = 1, stick = 0, wake = 0, twist = 0, flow = { on: true } } = {}) {
    const b = this.bolts.find((o) => !o.on);
    if (!b) return null;
    return Object.assign(b, { on: true, kind, color, len, size, stick, wake, twist, flow, host: null, fresh: true, fall: 0, fade: 0, keep: null, curl: null, planted: false, dust: false, low: 0.12, seed: Math.random() * 50, phase: Math.random() * 7 });
  }

  /** Giữ số tên cắm lại dưới `PINS`: thêm mũi mới thì mũi cũ nhất biến. */
  keepPin(b) {
    this.pins = this.pins.filter((o) => o.b.on && o.b.pin === o.id);
    if (this.pins.length >= PINS) this.pins.shift().b.on = false;
    this.pins.push({ b, id: (b.pin = {}) });
    return b;
  }

  /** Tên ghim vào thân `m`, xoay và đi theo nó tới khi nó chết hoặc hết `life` giây. `yaw`: hướng tên bay tới. */
  stick(m, yaw, { kind = 'arrow', color = 0xc8ff7a, size = 1, life = 2.4 } = {}) {
    const b = this.bolt({ kind, color, len: 0, size, stick: life, flow: { on: false } });
    if (!b) return null;
    b.host = { m, turn: yaw - (m.yaw || 0) + (Math.random() - 0.5) * 0.7, side: (Math.random() - 0.5) * m.r * 0.9, y: 0.85 + Math.random() * 0.55, dip: -0.12 - Math.random() * 0.3 };
    this.ride(b);
    return this.keepPin(b);
  }

  ride(b) {
    const { m, turn, side, y, dip } = b.host, yaw = (m.yaw || 0) + turn, sin = Math.sin(yaw), cos = Math.cos(yaw), flat = Math.sqrt(1 - dip * dip);
    b.x = m.x - sin * m.r * 0.3 + cos * side; b.z = m.z - cos * m.r * 0.3 - sin * side; b.y = y + (m.y || 0);
    b.dx = sin * flat; b.dy = dip; b.dz = cos * flat;
  }

  /** Tên hay lao cắm nghiêng xuống đất tại (x, z), đuôi chỉ về phía người bắn. */
  plant(x, z, yaw, { kind = 'arrow', color = 0xc8ff7a, size = 1, life = 2.6, dust = true, steep = 0.75 } = {}) {
    const b = this.bolt({ kind, color, len: 0, size, stick: life, flow: { on: false } });
    if (!b) return null;
    const down = Math.min(0.98, steep + (Math.random() - 0.5) * 0.25), flat = Math.sqrt(1 - down * down), a = yaw + (Math.random() - 0.5) * 0.35;
    Object.assign(b, { x, y: kind === 'arrow' ? 0.02 - 0.05 * size : 0.03, z, dx: Math.sin(a) * flat, dy: -down, dz: Math.cos(a) * flat });
    if (dust) this.particles.emit({ x, y: 0.1, z, count: 4, color: 0x8a8068, color2: 0x1c1912, radius: 0.1, spread: 0.7, speed: 2, up: 1.4, gravity: 4, drag: 2, size: 0.34, life: 0.5, blend: 'normal' });
    return this.keepPin(b);
  }

  /** Vật rơi từ trời, tự bay tới (x, z) rồi cắm lại `stick` giây, hoặc đứng đó cho tới khi flow `keep` tắt. `slant`: hướng nghiêng cố định, `dust`: tung bụi khi cắm. */
  drop(x, z, { kind = 'arrow', color, len = 5, size = 1, stick = 0.9, from = 13, speed = 40, lean = 0.25, slant = null, dust = false, delay = 0, keep = null } = {}) {
    const b = this.bolt({ kind, color, len, size, stick });
    if (!b) return null;
    const a = slant ?? Math.random() * 6.28, l = Math.hypot(lean, 1), far = from + delay * speed;
    b.dx = (Math.cos(a) * lean) / l; b.dz = (Math.sin(a) * lean) / l; b.dy = -1 / l;
    b.x = x + (b.dx / b.dy) * far; b.z = z + (b.dz / b.dy) * far; b.y = far;
    Object.assign(b, { fall: speed, keep, dust, low: kind === 'arrow' ? 0.02 - 0.05 * size : 0.12 }); // `low`: gốc hạ tới đâu thì đầu thép vừa ngập đất
    return b;
  }

  streak(x, y, z, x2, y2, z2, color, width, life, kind) {
    const s = this.streaks[this.nextStreak++ % STREAKS];
    return Object.assign(s, { x, y, z, x2, y2, z2, color, width, life, kind, born: this.uTime.value, until: this.uTime.value + life, seed: Math.random() * 50 });
  }

  /** Tia sét giữa hai điểm. */
  arc(x, y, z, x2, y2, z2, { color = 0xf6ffa6, width = 0.55, life = 0.22 } = {}) { this.streak(x2, y2, z2, x, y, z, color, width, life, SPARK); }

  /** Cột sáng từ trời xuống; `soft`: chân tan dần, dùng khi chỗ chạm đất không có gì che. */
  beam(x, z, { color = 0xf6ffa6, width = 1.6, height = 12, life = 0.8, soft = false } = {}) { this.streak(x, height, z, x, 0, z, color, width, life, soft ? DAWN : BEAM); }

  /** Xuyên thủng: chùm tia hẹp phọt ra sau lưng con trúng. */
  spray(x, y, z, yaw, color, k = 1) {
    for (let i = 0; i < 5; i++) {
      const a = yaw + (Math.random() - 0.5) * 0.7, l = k * (1.3 + Math.random() * 1.5), s = Math.sin(a), c = Math.cos(a);
      this.streak(x + s * l, y + (Math.random() - 0.35) * 0.7 * k, z + c * l, x + s * 0.1, y, z + c * 0.1, color, 0.17 * k, 0.2 + Math.random() * 0.14, LENS);
    }
    this.particles.emit({ x, y, z, count: Math.round(9 * k), color, color2: 0x10180a, dir: [Math.sin(yaw), 0.3, Math.cos(yaw)], spread: 0.35, speed: 8 * k, gravity: 9, drag: 2, size: 0.12, life: 0.55 });
  }

  /** Cú trúng: tia nhọn tóe theo đà bay, chớp chữ thập và mảnh vụn. `k` là cỡ. */
  impact(x, y, z, yaw, color, k = 1) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw), w = 0.7 * k;
    for (let i = 0; i < 6; i++) {
      const a = yaw + (i / 5 - 0.5) * 2.4 + (Math.random() - 0.5) * 0.3, l = k * (0.6 + Math.random() * 1.1), s = Math.sin(a), c = Math.cos(a);
      this.streak(x + s * l, y + (Math.random() - 0.25) * 0.8 * l, z + c * l, x + s * 0.12, y, z + c * 0.12, color, 0.13 * k, 0.17 + Math.random() * 0.12, LENS);
    }
    for (const e of [-1, 1]) {
      this.streak(x, y + e * w, z, x, y, z, color, 0.12 * k, 0.13, LENS);
      this.streak(x + cos * w * e, y, z - sin * w * e, x, y, z, color, 0.12 * k, 0.13, LENS);
    }
    this.particles.emit({ x, y, z, count: Math.round(7 * k), color, color2: 0x10180a, dir: [sin, 0.25, cos], spread: 0.55, speed: 6 * k, gravity: 6, drag: 2.5, size: 0.1, life: 0.45 });
  }

  /** Lá, lông vũ ('leaf', 'feather'), cọng rơm ('straw'). `orbit` { target, radius, flow }: bay vòng quanh `target` tới khi `flow` tắt. */
  scatter(x, y, z, { kind = 'leaf', color = 0xffffff, count = 12, speed = 3, up = 2, radius = 0.3, life = 1.6, size = 1, orbit = null } = {}) {
    const now = this.uTime.value;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.28, r = radius * Math.sqrt(Math.random()), v = speed * (0.4 + 0.6 * Math.random());
      Object.assign(this.scraps[this.nextScrap++ % SCRAPS], {
        x: x + Math.sin(a) * r, y: y + (Math.random() - 0.3) * 0.5, z: z + Math.cos(a) * r, vx: Math.sin(a) * v, vy: up * (0.5 + 0.7 * Math.random()), vz: Math.cos(a) * v,
        kind, color, size: size * (0.75 + Math.random() * 0.5), born: now, until: now + life * (0.7 + 0.5 * Math.random()), seed: Math.random() * 40,
        orbit: orbit && { ...orbit, a, r: orbit.radius * (0.25 + 0.7 * Math.random()), h: 0.3 + Math.random() * 1.7, w: 1.5 + Math.random() * 1.1 },
      });
    }
  }

  /** Dải lụa liền mạch theo điểm đang dời; `path` là mảng rỗng của nơi gọi, giữ hai điểm trước vì dải phải gối nửa thân lên nhau. `solid`: lụa đặc có viền tối. */
  silk(path, x, y, z, color, width, life, solid = false) {
    path.push([x, y, z]);
    if (path.length < 3) return;
    this.streak(x, y, z, ...path.shift(), color, width, life, solid ? SILK : WAKE);
  }

  // Hai dải gió xoắn quanh quãng tên vừa bay.
  curl(b) {
    const c = (b.curl ??= { x: b.x, y: b.y, z: b.z, a: 0, far: 0, ends: null }), step = Math.hypot(b.x - c.x, b.z - c.z);
    if (step < 0.02) return;
    const n = Math.max(1, Math.ceil(step / 0.2));
    for (let i = 1; i <= n; i++) {
      const k = i / n, a = (c.a += (step / n) * 2.6), r = b.twist * Math.min(1, 0.25 + (c.far += step / n) * 0.45), x = c.x + (b.x - c.x) * k, z = c.z + (b.z - c.z) * k;
      const ends = [0, Math.PI].map((o) => [x + b.dz * Math.cos(a + o) * r, b.y + Math.sin(a + o) * r, z - b.dx * Math.cos(a + o) * r]);
      // Dải WAKE gối nửa thân lên quãng trước nên nối từ hai quãng trước tới đây.
      if (c.old) for (const e of [0, 1]) this.streak(...ends[e], ...c.old[e], b.color, 0.2, 0.42, WAKE);
      c.old = c.ends; c.ends = ends;
    }
    c.x = b.x; c.z = b.z;
  }

  /** Dấu có khối bám trên `m` tới khi nó gục hoặc hết `life` giây: 'claw' vết vuốt trước ngực, 'vine' dây gai quanh chân, 'brand' ấn săn trên đầu, 'halo' vầng dương sau đầu. Mỗi con mỗi loại một dấu, gọi lại là gia hạn. */
  sign(m, kind, { life = 7, size = 1, color = 0xffffff, wait = 0 } = {}) {
    const now = this.uTime.value, old = this.signs.find((s) => s.m === m && s.kind === kind);
    if (old) { old.until = Math.max(old.until, now + life); return; }
    if (this.signs.length >= SIGNS) this.signs.shift();
    this.signs.push({ m, kind, size, color, born: now + wait, until: now + wait + life, seed: Math.random() * 6.28 });
  }

  drawSigns(time) {
    const n = { claw: 0, vine: 0, brand: 0, halo: 0, clod: 0 };
    this.signs = this.signs.filter((s) => s.until > time && s.m.alive !== false);
    for (const { m, kind, size: s, color, born, until, seed } of this.signs) {
      const t = time - born, pop = clamp01(t / 0.14), k = s * (pop + 0.3 * Math.sin(pop * Math.PI)) * clamp01((until - time) / 0.6), y = m.y || 0;
      if (t <= 0) continue;
      // Máy quay luôn nhìn từ góc +X +Z xuống nên dấu cần đọc được thì quay mặt về đó.
      if (kind === 'vine') { const r = (m.r + 0.12) * k; pos.set(m.x, y, m.z); quat.setFromEuler(euler.set(0, seed, 0)); size.set(r, Math.max(r, 0.5 * k), r); }
      else if (kind === 'claw') { const r = m.r * 0.72; pos.set(m.x + r, y + 1.15, m.z + r); quat.setFromEuler(euler.set(-0.35, Math.PI / 4, 0, 'YXZ')); size.setScalar(k * 0.62); }
      else if (kind === 'brand') { pos.set(m.x, y + 2.75 + m.r * 0.6 + Math.sin(t * 3) * 0.08, m.z); quat.setFromEuler(euler.set(-0.6, Math.PI / 4, Math.sin(t * 1.6) * 0.16 + (1 - pop) * 2.4, 'YXZ')); size.setScalar(k * (1 + 0.07 * Math.sin(t * 7))); }
      else { pos.set(m.x - 0.2, y + 2.55 * s, m.z - 0.2); quat.setFromEuler(euler.set(-0.35, Math.PI / 4, t * 0.25, 'YXZ')); size.setScalar(k * 0.44); }
      euler.order = 'XYZ';
      const mesh = this.signMeshes[kind], i = n[kind]++;
      mesh.setMatrixAt(i, mtx.compose(pos, quat, size));
      mesh.setColorAt(i, tint.set(color));
    }
    for (const b of this.bolts) {
      if (!b.on || b.host || b.kind === 'spark' || b.y > 0.13 || n.clod >= PINS) continue;
      this.signMeshes.clod.setMatrixAt(n.clod, mtx.compose(pos.set(b.x, 0, b.z), quat.setFromEuler(euler.set(0, b.seed, 0)), size.setScalar(b.size * (b.kind === 'lance' ? 1.3 : 0.75))));
      this.signMeshes.clod.setColorAt(n.clod++, WHITE);
    }
    for (const k in n) {
      const mesh = this.signMeshes[k];
      mesh.count = n[k];
      if (n[k]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  drawScraps(dt, time) {
    const n = { leaf: 0, feather: 0, straw: 0 };
    for (const s of this.scraps) {
      if (s.until <= time) continue;
      const t = time - s.born, o = s.orbit;
      if (o) {
        const a = o.a + t * o.w, r = o.r * Math.min(1, t * 3);
        s.x = o.target.x + Math.sin(a) * r; s.z = o.target.z + Math.cos(a) * r; s.y = o.h + Math.sin(t * 2 + s.seed) * 0.25;
        s.vx = Math.cos(a) * 3; s.vz = -Math.sin(a) * 3; s.vy = 0.5;
        if (!o.flow.on) { s.orbit = null; s.until = Math.min(s.until, time + 0.9); }
      } else {
        const drag = Math.exp(-dt * 2.2), sway = s.kind === 'straw' ? 0 : 1.6;
        s.vx = s.vx * drag + Math.sin(t * 4 + s.seed) * sway * dt; s.vz = s.vz * drag + Math.cos(t * 3.4 + s.seed) * sway * dt;
        s.vy = Math.max(s.vy - dt * 7, s.kind === 'straw' ? -9 : -1.3);
        s.x += s.vx * dt; s.z += s.vz * dt; s.y = Math.max(0.05, s.y + s.vy * dt);
      }
      const lying = s.y <= 0.05, turn = lying ? s.seed : s.seed + t * 4;
      quat.setFromEuler(euler.set(lying ? 0 : Math.sin(turn) * 1.1, turn * 0.7, lying ? 0 : Math.cos(turn * 1.3)));
      mtx.compose(pos.set(s.x, s.y, s.z), quat, size.setScalar(s.size * clamp01((s.until - time) * 4)));
      const mesh = this.scrapMeshes[s.kind], i = n[s.kind]++;
      mesh.setMatrixAt(i, mtx);
      mesh.setColorAt(i, tint.set(s.color));
    }
    for (const k in n) {
      const mesh = this.scrapMeshes[k];
      mesh.count = n[k];
      if (n[k]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt, time) {
    Effects.prototype.update.call(this, dt, time);
    this.uTime.value = time;
    for (const pool of [this.solids, this.missiles, this.scars]) for (const o of [...pool.active]) { o.t += dt; if (pool.step.call(this, o)) { o.obj.visible = false; pool.release(o); } }
    let arrows = 0, lances = 0, n = 0;
    const [head, tail, col, misc] = this.attrs;
    const put = (x, y, z, x2, y2, z2, color, width, alpha, kind, seed) => {
      tint.set(color);
      head.setXYZ(n, x, y, z); tail.setXYZ(n, x2, y2, z2); col.setXYZ(n, tint.r, tint.g, tint.b); misc.setXYZW(n, width, alpha, kind, seed);
      n++;
    };
    for (const b of this.bolts) {
      if (!b.on) continue;
      if (b.fresh) { b.fresh = false; b.sx = b.px = b.x; b.sy = b.py = b.y; b.sz = b.pz = b.z; }
      if (b.fall) {
        const go = Math.min(b.fall * dt, (b.y - b.low) / -b.dy);
        b.x += b.dx * go; b.y += b.dy * go; b.z += b.dz * go;
        if (b.y <= b.low + 0.01) {
          b.fall = 0;
          if (b.dust) this.particles.emit({ x: b.x, y: 0.1, z: b.z, count: 3, color: 0x8a8068, color2: 0x1c1912, radius: 0.1, spread: 0.7, speed: 1.8, up: 1.2, gravity: 4, drag: 2, size: 0.32, life: 0.45, blend: 'normal' });
          if (b.keep) { b.flow = b.keep; b.planted = true; } else b.flow.on = false;
        }
      }
      if (b.host) {
        if (b.host.m.alive) this.ride(b);
        else { b.host = null; b.fade = Math.max(b.fade, b.stick - 0.25); }
      }
      const live = b.flow.on;
      if (b.twist && live) this.curl(b);
      if (b.wake && live && Math.hypot(b.x - b.sx, b.z - b.sz) > 0.05) { // đường lượn thật: nối từng quãng vừa bay
        this.streak(b.x, b.y, b.z, b.px, b.py, b.pz, b.color, 0.24 * b.size * b.wake, 0.5, WAKE);
        b.px = b.sx; b.py = b.sy; b.pz = b.sz; b.sx = b.x; b.sy = b.y; b.sz = b.z;
      }
      if (!live) b.fade += dt;
      if (b.fade > Math.max(0.16, b.stick)) { b.on = false; b.flow = null; continue; }
      const bright = b.planted ? 0 : live ? 1 : clamp01(1 - b.fade / 0.16);
      if (b.kind !== 'spark' && (live || b.stick)) {
        const lance = b.kind === 'lance', shrink = b.size * clamp01((Math.max(0.16, b.stick) - b.fade) * 6);
        pos.set(b.x, b.y, b.z);
        quat.setFromUnitVectors(UP, dir.set(b.dx, b.dy, b.dz));
        mtx.compose(pos, quat, size.setScalar(shrink));
        const body = this.bodies[lance ? 'lance' : 'arrow'], i = lance ? lances++ : arrows++;
        body.setMatrixAt(i, mtx);
        body.setColorAt(i, tint.set(b.color).lerp(WHITE, 0.6));
      }
      if (!bright) continue;
      const l = Math.min(b.len, Math.hypot(b.x - b.sx, b.y - b.sy, b.z - b.sz));
      if (l > 0.1) put(b.x + b.dx * 0.15, b.y + b.dy * 0.15, b.z + b.dz * 0.15, b.x - b.dx * l, b.y - b.dy * l, b.z - b.dz * l, b.color, (b.kind === 'arrow' ? 0.2 : 0.34) * b.size, bright, b.kind === 'spark' ? SPARK : TRAIL, b.seed);
    }
    for (const s of this.streaks) if (s.until > time) put(s.x, s.y, s.z, s.x2, s.y2, s.z2, s.color, s.width, Math.min(1, (s.until - time) / s.life * 1.6), s.kind, s.seed);
    this.drawScraps(dt, time);
    this.drawSigns(time);
    this.drawRot();
    this.bodies.arrow.count = arrows;
    this.bodies.lance.count = lances;
    this.ribbon.geometry.instanceCount = n;
    this.ribbon.visible = n > 0;
    if (arrows) this.bodies.arrow.instanceMatrix.needsUpdate = this.bodies.arrow.instanceColor.needsUpdate = true;
    if (lances) this.bodies.lance.instanceMatrix.needsUpdate = this.bodies.lance.instanceColor.needsUpdate = true;
    if (n) for (const a of this.attrs) a.needsUpdate = true;
  }

  clear() {
    for (const pool of [...this.kinds, this.solids, this.missiles, this.scars]) {
      while (pool.active.length) {
        const o = pool.active[pool.active.length - 1];
        o.obj.visible = false;
        o.target = o.flow = o.move = null;
        pool.release(o);
      }
    }
    for (const b of this.bolts) { b.on = false; b.flow = b.keep = b.host = b.curl = null; }
    this.pins.length = this.signs.length = 0;
    for (const s of this.streaks) s.until = -1;
    for (const s of this.scraps) { s.until = -1; s.orbit = null; }
  }

  // ---- Độc
  makePool() {
    const { mesh, u } = this.flat(FS_VENOM, { uT: { value: 0 }, uFade: { value: 1 }, uHalf: { value: 1 }, uLen: { value: 0 }, uSeed: { value: 0 } });
    const obj = new THREE.Group();
    obj.add(mesh);
    return { obj, mesh, u, flow: null };
  }

  /** Vệt độc dài `length` từ (x, z) theo `yaw`; length = 0 là vũng tròn. */
  venom(x, z, { yaw = 0, length = 0, half = 1, duration = 4, color = 0x8fd62a, flow }) {
    const o = this.spawn(this.pools, duration), { u } = o, w = half * 1.7, l = length / 2 + half * 1.7;
    o.obj.position.set(x + (Math.sin(yaw) * length) / 2, 0, z + (Math.cos(yaw) * length) / 2);
    o.obj.rotation.y = yaw;
    o.mesh.scale.set(w, 1, l);
    u.uExt.value.set(w, l);
    u.uHalf.value = half; u.uLen.value = length; u.uSeed.value = Math.random() * 40;
    u.uColor.value.set(color);
    // Nấm mọc lệch hai bên mép theo đà lao bay, bong bóng nổi ở giữa; vũng tròn thì rải quanh tâm.
    const spread = (n, near, far) => Array.from({ length: n }, (_, i) => {
      const side = (i % 2 ? 1 : -1) * half * (near + (far - near) * Math.random()), a = i * 2.39996, r = half * (near + (far - near) * Math.random());
      const [e, s] = length ? [side, ((i + 0.2 + 0.6 * Math.random()) / n) * length] : [Math.sin(a) * r, Math.cos(a) * r];
      return { x: x + Math.sin(yaw) * s + Math.cos(yaw) * e, z: z + Math.cos(yaw) * s - Math.sin(yaw) * e, wait: length ? s / 34 : 0.1 * Math.random(), seed: Math.random(), size: 0.65 + 0.6 * Math.random() };
    });
    Object.assign(o, { flow, x, z, yaw, length, half, puff: 0, shrooms: spread(Math.round(4 + length * 1.1), 0.55, 1.05), blisters: spread(Math.round(6 + length * 1.1), 0.05, 0.8) });
  }

  // Nấm và bong bóng của mọi vệt độc đang sống, vẽ chung hai lượt.
  drawRot() {
    let caps = 0, balls = 0;
    for (const o of this.pools.active) {
      const left = clamp01((o.dur - o.t) * 2.5);
      for (const s of o.shrooms) {
        const t = o.t - s.wait - s.seed * 0.05, k = clamp01(t / 0.09);
        if (k <= 0 || caps >= SHROOMS) continue;
        const grow = s.size * (k + 0.35 * Math.sin(k * Math.PI)) * left, sway = Math.sin(o.t * 2.4 + s.seed * 9) * 0.06;
        mtx.compose(pos.set(s.x, 0, s.z), quat.setFromEuler(euler.set(sway, s.seed * 6.28, sway)), size.set(grow * (1.25 - 0.25 * k), grow, grow * (1.25 - 0.25 * k)));
        this.shrooms.setMatrixAt(caps, mtx);
        this.shrooms.setColorAt(caps++, WHITE);
      }
      for (const s of o.blisters) {
        const beat = 0.85 + s.seed * 0.4, t = o.t - s.wait - 0.02, turn = Math.floor(t / beat + 0.3 + s.seed * 0.4), k = (t / beat + 0.3 + s.seed * 0.4) % 1, a = turn * 2.4 + s.seed * 20;
        if (t <= 0 || balls >= BUBBLES) continue;
        const burst = clamp01((k - 0.84) / 0.16), r = (0.17 + s.seed * s.seed * 0.28) * (0.25 + 0.75 * Math.min(1, k * 1.5)) * (1 + 0.45 * burst) * left * Math.min(1, t * 20);
        mtx.compose(pos.set(s.x + Math.sin(a) * 0.25, 0.04 + r * 0.55 + k * k * 0.35, s.z + Math.cos(a) * 0.25), quat.identity(), size.set(r, r * (1 + 0.12 * Math.sin(o.t * 9 + a)), r));
        this.bubbles.setMatrixAt(balls, mtx);
        this.bubbles.setColorAt(balls++, tint.setRGB(burst, 0, 0));
      }
    }
    for (const [mesh, n] of [[this.shrooms, caps], [this.bubbles, balls]]) {
      mesh.count = n;
      if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  stepPool(o, dt) {
    o.u.uT.value = o.t;
    o.u.uFade.value = clamp01(o.t * 6) * clamp01((o.dur - o.t) * 2);
    if ((o.puff -= dt) <= 0) {
      o.puff = 0.12;
      const s = Math.random() * o.length, r = (Math.random() - 0.5) * o.half * 1.4, sin = Math.sin(o.yaw), cos = Math.cos(o.yaw);
      this.particles.emit({ x: o.x + sin * s + cos * r, y: 0.15, z: o.z + cos * s - sin * r, count: 2, color: 0x7ab82a, color2: 0x14240a, radius: 0.4, spread: 0.4, speed: 0.4, up: 0.9, gravity: -0.3, drag: 0.8, size: 0.75, life: 1.2, blend: 'normal' });
      this.particles.emit({ x: o.x + sin * s + cos * r, y: 0.4, z: o.z + cos * s - sin * r, count: 2, color: 0xd8ff5a, color2: 0x2c4a08, radius: 0.5, spread: 0.6, speed: 0.6, up: 1.1, gravity: -0.4, drag: 0.6, size: 0.1, life: 1.3 }); // bụi bào tử
    }
    return o.t >= o.dur || (o.flow && !o.flow.on);
  }

  // ---- Hàm bẫy và vòng lông
  makeRing() {
    this.ringGeos ??= { snare: snareGeo(), wreath: wreathGeo() };
    const obj = new THREE.Mesh(this.ringGeos.snare, soften(makeMaterial(0xffffff)));
    obj.castShadow = true;
    return { obj, u: obj.material.userData.u, target: null, flow: null };
  }

  /** Vật có khối ôm quanh chân `target` ({x, z}, đi theo được) tới khi `flow` tắt: hàm bẫy ('snare') hay vòng lông ('wreath'); có `from` thì siết từ đó về `radius`. */
  ring(target, { radius, from = radius, color = 0xc8ff7a, duration = Infinity, flow = null, shape = 'snare' }) {
    const o = this.spawn(this.rings, duration);
    Object.assign(o, { target, flow, radius, from, shape, gone: 0, turn: Math.random() * 6.28 });
    o.obj.geometry = this.ringGeos[shape];
    o.obj.material.color.set(shape === 'wreath' ? color : 0xffffff);
    o.u.uGlowColor.value.set(color);
    this.stepRing(o, 0);
  }

  stepRing(o, dt) {
    const k = clamp01(o.t / 0.16), r = o.radius + (o.from - o.radius) * (1 - k) ** 2, snap = clamp01((o.t - 0.06) / 0.12), wreath = o.shape === 'wreath';
    if (o.t >= o.dur - 0.3 || (o.flow && !o.flow.on)) o.gone += dt / (wreath ? 0.12 : 0.35);
    o.u.uDissolve.value = clamp01(o.gone);
    o.obj.position.set(o.target.x, 0.02, o.target.z);
    o.obj.rotation.y = o.turn + (wreath ? o.t * 5 : 0);
    // Răng bẫy nằm rạp lúc bung rồi sập dựng lên, nẩy một nhịp; vòng lông thì cuộn dần lên.
    const rise = wreath ? 0.35 + 0.75 * clamp01(o.t / 0.2) : 0.12 + 0.88 * snap + 0.3 * Math.sin(snap * Math.PI);
    o.obj.scale.set(r, (wreath ? 1.5 : 1.7) * rise, r);
    return o.gone >= 1;
  }

  // ---- Dấu đất không viền
  makeMark() {
    const { mesh, u } = this.flat(FS_MARK, { uT: { value: 0 }, uFade: { value: 1 }, uR: { value: 1 }, uKind: { value: 0 }, uSeed: { value: 0 }, uHalf: { value: 1 } });
    return { obj: mesh, u, target: null, flow: null };
  }

  /** Rãnh xẻ đất từ (x, z) theo `yaw`, nóng sáng rồi nguội dần, nằm lại rồi mờ đi. */
  furrow(x, z, yaw, length, half, { color, duration = 7.5 }) {
    this.mark({ x: x + (Math.sin(yaw) * length) / 2, z: z + (Math.cos(yaw) * length) / 2 }, { kind: 'furrow', radius: length / 2, half, yaw, color, duration });
  }

  /** `kind`: 'shade' bóng mây tên, 'volt' điện bò, 'wind' gió xoáy, 'fan' quạt gió (`half`: nửa góc), 'aim' chỗ sắp đáp, 'dawn' quầng bình minh, 'storm' ba vành điện quanh cọc. Theo `target` cho tới khi hết giờ hoặc `flow` tắt. */
  mark(target, { kind, radius, color, duration = 1, flow = null, yaw = 0, half = 1 }) {
    const scar = kind === 'furrow', { active } = this.scars;
    if (scar && active.length >= SCAR_CAP) { const old = active.reduce((a, b) => (a.dur - a.t < b.dur - b.t ? a : b)); old.obj.visible = false; this.scars.release(old); } // đủ chỗ rồi thì vết sắp tắt nhường
    const o = this.spawn(scar ? this.scars : this.marks, duration), { u } = o;
    Object.assign(o, { target, flow, rush: kind === 'wind' ? 40 : 9, ebb: scar ? Math.max(0.25, duration * 0.4) : 0.25 }); // gió bung hết cỡ ngay khung đầu
    o.obj.scale.set(kind === 'furrow' ? half : radius, 1, radius);
    o.obj.rotation.y = yaw;
    o.obj.renderOrder = kind === 'aim' ? 6.5 : 1; // chỗ đáp vẽ trên vùng báo đòn: người đang ở trên trời, phải thấy mình rơi vào đâu
    u.uHalf.value = half;
    u.uKind.value = { shade: 0, volt: 1, wind: 2, furrow: 3, fan: 4, aim: 5, dawn: 6, storm: 7 }[kind];
    u.uR.value = radius; u.uSeed.value = Math.random() * 40;
    u.uColor.value.set(color);
    this.stepMark(o);
  }

  stepMark(o) {
    if (o.flow && !o.flow.on) o.dur = Math.min(o.dur, o.t + 0.25);
    o.obj.position.x = o.target.x; o.obj.position.z = o.target.z;
    o.u.uT.value = o.t;
    o.u.uFade.value = clamp01(o.t * o.rush) * clamp01((o.dur - o.t) / o.ebb);
    return o.t >= o.dur;
  }

  // ---- Vòng gió
  makeHoop() {
    const u = { uK: { value: 0 }, uSeed: { value: 0 }, uColor: { value: new THREE.Color() }, uCalm: CALM };
    const obj = new THREE.Mesh(this.sheetGeo ??= new THREE.PlaneGeometry(2, 2), fxMaterial(u, 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', FS_HOOP));
    obj.renderOrder = 4;
    return { obj, u };
  }

  /** Vòng gió nở ra vuông góc với `yaw`, trôi theo hướng ấy `drift` mét. */
  hoop(x, y, z, yaw, { color, radius = 1, duration = 0.32, drift = 1 } = {}) {
    const o = this.spawn(this.hoops, duration);
    Object.assign(o, { x, z, yaw, drift });
    o.obj.position.y = y;
    o.obj.rotation.y = yaw;
    o.obj.scale.setScalar(radius);
    o.u.uSeed.value = Math.random() * 40;
    o.u.uColor.value.set(color);
    this.stepHoop(o);
  }

  stepHoop(o) {
    const k = clamp01(o.t / o.dur), far = o.drift * (1 - (1 - k) ** 2);
    o.u.uK.value = k;
    o.obj.position.x = o.x + Math.sin(o.yaw) * far; o.obj.position.z = o.z + Math.cos(o.yaw) * far;
    return k >= 1;
  }

  // ---- Rừng băng của Tên Băng
  makeSpires() {
    const obj = new THREE.Mesh(this.spiresGeo ??= spiresGeo(), soften(makeMaterial(0x9ae8ff)));
    obj.castShadow = true;
    return { obj };
  }

  /** Thỏi băng đâm lên khỏi đất trong bán kính `radius`, đứng tới hết `duration` rồi tụt xuống. */
  ice(x, z, { radius, duration }) {
    const o = this.spawn(this.spires, duration);
    o.r = radius;
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = Math.random() * 6.28;
    this.stepSpires(o);
  }

  stepSpires(o) {
    const k = clamp01(o.t / 0.13), left = clamp01((o.dur - o.t) / 0.22);
    o.obj.scale.set(o.r * (0.55 + 0.45 * k), Math.max(0.01, o.r * (k + 0.22 * Math.sin(k * Math.PI)) * left), o.r * (0.55 + 0.45 * k));
    return left <= 0;
  }

  // ---- Khối ánh sáng: quả sấm, cây sét, cú trúng
  makeSolid() {
    const shared = { uTime: this.uTime, uGrow: { value: 1 }, uGone: { value: 0 }, uHot: { value: 1 }, uSeed: { value: 0 }, uBody: { value: 1 }, uFray: { value: 0 }, uColor: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uCalm: { value: 1 } }, obj = new THREE.Group();
    this.solidGeos ??= Object.fromEntries(Object.entries(SOLIDS).map(([k, draw]) => [k, solidGeo(draw)]));
    const skins = [0.016, 0].map((pad) => {
      const mesh = new THREE.Mesh(this.solidGeos.burst, Object.assign(fxMaterial({ ...shared, uPad: { value: pad } }, VS_SOLID, FS_SOLID, pad ? THREE.BackSide : THREE.FrontSide), { depthWrite: true }));
      mesh.renderOrder = 3; // trước dải sáng để tia sét còn vẽ đè lên khối
      mesh.frustumCulled = false;
      obj.add(mesh);
      return mesh;
    });
    obj.rotation.order = 'YXZ';
    return { obj, u: shared, skins, move: null };
  }

  /** Một khối trong `SOLIDS` tại (x, y, z), mũi chỉ theo `yaw`, chúc xuống `pitch`. `size`: cỡ hoặc [ngang, dày, dài]. `move(o, k)` dời khối mỗi khung, trả về true để tắt sớm; `pad`: bề dày viền tối; `clear`: giữa đám đông không mờ dưới mức này; tan dần từ quãng `melt` của `duration`. */
  solid(shape, { x = 0, y = 1.1, z = 0, yaw = 0, pitch = 0, size: s = 1, color, deep, duration = 0.4, melt = 0.55, hot = 1, pad = 0.016, clear = 0, move = null }) {
    if (this.solids.active.length >= SOLID_CAP) return;
    const o = this.spawn(this.solids, duration), { u } = o;
    for (const mesh of o.skins) mesh.geometry = this.solidGeos[shape];
    o.obj.position.set(x, y, z);
    o.obj.rotation.set(pitch, yaw, 0);
    if (typeof s === 'number') o.obj.scale.setScalar(s); else o.obj.scale.set(...s);
    Object.assign(o, { move, melt, clear });
    o.skins[0].material.uniforms.uPad.value = pad;
    o.skins[0].visible = shape !== 'burst'; u.uBody.value = shape === 'burst' ? 0.35 : 0.92; u.uFray.value = shape === 'lance' ? 0.9 : 0; // cú trúng là ánh sáng loé, không viền
    u.uGrow.value = 1; u.uHot.value = hot; u.uSeed.value = Math.random() * 40;
    u.uColor.value.set(color); u.uDeep.value.set(deep);
    this.stepSolid(o);
  }

  stepSolid(o) {
    const k = clamp01(o.t / o.dur);
    o.u.uCalm.value = Math.max(CALM.value, o.clear);
    o.u.uGone.value = clamp01((k - o.melt) / (1 - o.melt));
    if (!o.move?.(o, k) && k < 1) return false;
    o.move = null;
    return true;
  }

  // ---- Tên và lao thật
  makeMissile() {
    this.realGeos ??= Object.fromEntries(Object.entries(REAL).map(([k, make]) => [k, make()]));
    this.sheathGeo ??= sheathGeo();
    const skin = soften(makeMaterial(0xffffff)), color = skin.userData.u.uGlowColor, calm = { value: 1 }, soft = skin.onBeforeCompile;
    skin.onBeforeCompile = function own(shader, renderer) { soft.call(this, shader, renderer); shader.uniforms.uCalm = calm; }; // độ mờ riêng từng mũi thay cho ô chung
    const u = { uTime: this.uTime, uGone: skin.userData.u.uDissolve, uWrap: { value: 1 }, uJag: { value: 0 }, uSeed: { value: 0 }, uColor: color, uCore: { value: new THREE.Color() }, uCalm: calm }, obj = new THREE.Group();
    const body = new THREE.Mesh(this.realGeos.arrow, skin), sheath = new THREE.Mesh(this.sheathGeo, fxMaterial(u, VS_SHEATH, FS_SHEATH)), lining = new THREE.Mesh(this.sheathGeo, fxMaterial(u, VS_SHEATH, FS_LINING, THREE.FrontSide));
    lining.renderOrder = 2; body.renderOrder = 3; sheath.renderOrder = 4;
    body.frustumCulled = sheath.frustumCulled = lining.frustumCulled = false;
    obj.add(lining, body, sheath);
    obj.rotation.order = 'YXZ';
    return { obj, u, body, sheath, calm, move: null };
  }

  /** Một mũi tên ('arrow', 'swallow') hay ngọn lao ('spear') bằng gỗ và thép, mũi ở (x, y, z). `wrap`: độ đậm lớp phép bao quanh, `jag`: 1 là sợi điện, `core`: màu lõi sợi. `size`, `move`, `melt`, `clear` như `solid`. */
  missile(shape, { x = 0, y = 1.1, z = 0, yaw = 0, pitch = 0, size: s = 1, color, core = 0xffffff, wrap = 1, jag = 0, duration = 0.4, melt = 0.55, clear = 0.9, move = null }) {
    if (this.missiles.active.length >= MISSILE_CAP) return;
    const o = this.spawn(this.missiles, duration), { u } = o;
    o.body.geometry = this.realGeos[shape];
    o.obj.position.set(x, y, z);
    o.obj.rotation.set(pitch, yaw, 0);
    if (typeof s === 'number') o.obj.scale.setScalar(s); else o.obj.scale.set(...s);
    Object.assign(o, { move, melt, wrap, clear });
    u.uColor.value.set(color); u.uCore.value.set(core); u.uJag.value = jag; u.uSeed.value = Math.random() * 40;
    this.stepMissile(o);
  }

  stepMissile(o) {
    const k = clamp01(o.t / o.dur);
    o.u.uGone.value = clamp01((k - o.melt) / (1 - o.melt));
    o.calm.value = Math.max(CALM.value, o.clear);
    const done = o.move?.(o, k) || k >= 1;
    o.u.uWrap.value = o.wrap * (1 - o.u.uGone.value);
    o.sheath.visible = o.u.uWrap.value > 0.01;
    if (done) o.move = null;
    return done;
  }

  /** Nhát giáo: lao thật nằm trong tay, từ mũi nó một lưỡi sét đặc phóng vọt tới `length` mét, khựng lại rồi rút về. */
  blade(x, y, z, yaw, length, { color, deep, wide = 1, duration = 0.34 }) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw), girth = wide * length * 0.44;
    this.streak(x + sin * length * 1.2, y, z + cos * length * 1.2, x + sin * 0.5, y, z + cos * 0.5, color, wide * 0.5, duration * 0.6, LENS);
    this.solid('lance', { yaw, size: [girth, girth, length * 0.95], color, deep, hot: 1.05, duration, melt: 0.6, pad: 0.045, clear: 0.95, move: (o) => {
      const back = clamp01((o.t - duration * 0.5) / (duration * 0.5)), far = length * (0.4 + 0.6 * (1 - (1 - clamp01(o.t / 0.06)) ** 3)) - back * back * 0.8;
      o.obj.position.set(x + sin * far, y, z + cos * far);
      o.obj.rotation.z = o.t * 5;
    } });
  }

  /** Như `blade` nhưng là ngọn lao gỗ thép quấn điện: vọt ra, khựng, rung rồi rút về. */
  thrust(x, y, z, yaw, length, { color, core, wide = 1, duration = 0.34, wrap = 0.6 }) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw), girth = wide * length * 1.75;
    this.missile('spear', { yaw, size: [girth, girth, length * 0.95], color, core, jag: 1, wrap, duration, melt: 0.72, clear: 0.95, move: (o) => {
      const back = clamp01((o.t - duration * 0.55) / (duration * 0.45)), far = length * (0.35 + 0.65 * (1 - (1 - clamp01(o.t / 0.07)) ** 3)) - back * back * length * 0.45;
      o.obj.position.set(x + sin * far, y, z + cos * far);
      o.obj.rotation.set(Math.sin(o.t * 70) * 0.03 * Math.exp(-o.t * 9), yaw, o.t * 7);
    } });
  }

  /** Cú trúng có khối: chùm gai bung về phía `yaw`. */
  burst(x, y, z, yaw, { color, deep, size: s = 1, duration = 0.3 }) {
    this.solid('burst', { x, y, z, yaw, color, deep, duration, melt: 0.4, move: (o) => { o.obj.scale.setScalar(s * (0.45 + 0.55 * clamp01(o.t / 0.05)) * (1 + o.t * 0.6)); } });
  }

  /** Lấy đà cầm lao: điện hay nhựa độc quấn dọc cán lao thật trong tay `p`, gót tỳ rạch đất. */
  coil(p, winding, { color, deep }) {
    const bone = p.rig?.root?.getObjectByName?.('lance');
    for (const s of [-0.4, 0.4]) this.furrow(p.x, p.z, p.yaw + Math.PI + s, 1.7, 0.3, { color, duration: 0.3 });
    this.solid('coil', { x: p.x, y: 1.4, z: p.z, yaw: p.yaw, color, deep, hot: 1.6, duration: 1, melt: 1, clear: 0.8, move: (o) => {
      if (bone) { bone.getWorldPosition(o.obj.position); o.obj.quaternion.setFromUnitVectors(UP, dir.set(0, 1, 0).applyQuaternion(bone.getWorldQuaternion(quat))); }
      o.obj.rotateZ(o.t * 26);
      o.obj.scale.set(1.35 - Math.min(0.5, o.t * 2.5), 1.35 - Math.min(0.5, o.t * 2.5), 1);
      o.u.uGrow.value = clamp01(0.25 + o.t / 0.12);
      return !winding();
    } });
  }

  /** Lấy đà đi săn: vành lông dựng quanh chân cuộn siết lại, lông rời bay theo. */
  scent(p, winding, { color, radius = 2.4 }) {
    const flow = { get on() { return winding(); } };
    this.ring(p, { shape: 'wreath', radius: 1.05, from: radius * 0.75, color, flow });
    this.scatter(p.x, 1, p.z, { kind: 'feather', color, count: 10, life: 0.7, size: 1.2, orbit: { target: p, radius: 1.7, flow } });
  }

  // ---- Gió Đứng
  makeGust() {
    const strip = new THREE.PlaneGeometry(1, 1, 20, 1).translate(0.5, 0.5, 0), at = strip.attributes.position, all = [], idx = [];
    for (let id = 0; id < 5; id++) {
      for (let i = 0; i < at.count; i++) all.push(at.getX(i), at.getY(i), id);
      for (const i of strip.index.array) idx.push(i + id * at.count);
    }
    const geo = new THREE.BufferGeometry().setIndex(idx), u = { uTime: this.uTime, uR: { value: 1 }, uFade: { value: 0 }, uColor: { value: new THREE.Color() }, uCalm: CALM };
    geo.setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
    const obj = new THREE.Mesh(geo, fxMaterial(u, VS_GUST, FS_GUST));
    obj.frustumCulled = false;
    obj.renderOrder = 4;
    return { obj, u, target: null, flow: null, r: 1 };
  }

  /** Dải gió quấn quanh `target`, bung ra tới `radius` rồi quay đều. */
  gust(target, { radius, color, duration, flow = null }) {
    const o = this.spawn(this.gusts, duration);
    Object.assign(o, { target, flow, r: radius });
    o.u.uColor.value.set(color);
    this.stepGust(o);
  }

  stepGust(o) {
    if (o.flow && !o.flow.on) o.dur = Math.min(o.dur, o.t + 0.4);
    o.obj.position.set(o.target.x, 0, o.target.z);
    o.u.uR.value = o.r * (0.2 + 0.8 * (1 - (1 - clamp01(o.t / 0.4)) ** 3));
    o.u.uFade.value = clamp01(o.t * 25) * clamp01((o.dur - o.t) * 2.5) * (1 + 1.2 * clamp01(1 - o.t / 0.6));
    return o.t >= o.dur;
  }

  // ---- Cánh chim thật: chim ưng của Nhịp Săn, cánh Nữ Thần
  /** Đôi cánh hai khúc gắn vào `obj` tại vai (x, y, z); trả về [vai, khuỷu] từng bên. */
  pinions(obj, geos, skin, [x, y, z]) {
    return [1, -1].map((s) => {
      const side = new THREE.Group(), arm = new THREE.Mesh(geos[0], skin), hand = new THREE.Mesh(geos[1], skin);
      side.scale.x = s; // bên trái là ảnh gương
      side.position.set(s * x, y, z);
      hand.position.x = ELBOW;
      arm.castShadow = hand.castShadow = true;
      arm.add(hand); side.add(arm); obj.add(side);
      return [arm, hand];
    });
  }

  makeHawk() {
    const skin = soften(makeMaterial(0xffffff)), obj = new THREE.Group(), body = new THREE.Mesh(this.eagleGeo ??= eagleGeo(), skin);
    body.castShadow = true;
    obj.add(body);
    obj.rotation.order = 'YXZ';
    skin.userData.u.uTint.value = 0.35;
    return { obj, u: skin.userData.u, wings: this.pinions(obj, this.eagleWing ??= wingGeo(EAGLE), skin, [0.1, 0.05, 0.02]), target: null, flow: null };
  }

  /** Lao từ trời xuống rồi lượn vòng trên đầu `target`; `flow` tắt thì vút lên biến mất. */
  hawk(target, { color, flow }) {
    const o = this.spawn(this.hawks, Infinity);
    Object.assign(o, { target, flow });
    o.u.uGlowColor.value.set(color).multiplyScalar(0.3); // lông ăn ánh trăng là chính, chỉ ửng màu chiêu
    this.stepHawk(o);
  }

  stepHawk(o) {
    if (!o.flow.on) o.dur = Math.min(o.dur, o.t + 0.6);
    const left = clamp01((o.dur - o.t) / 0.6), dive = (1 - clamp01(o.t / 0.45)) ** 2, a = o.t * 2.1, r = 2 * (1 - dive), { x, z } = o.target;
    o.obj.scale.setScalar(1.15 + 0.35 * Math.sqrt(dive));
    o.obj.position.set(x + Math.sin(a) * r, 3.3 + Math.sin(o.t * 1.7) * 0.18 + dive * 8 + (1 - left) * 4, z + Math.cos(a) * r);
    o.obj.rotation.set(dive * 1.1 - (1 - left) * 0.8, a + Math.PI / 2, 0.38 * (1 - dive));
    // Vỗ vài nhịp rồi lượn; lúc bổ nhào thì cụp cánh. Khuỷu trễ hơn vai một nhịp nên mút cánh quất theo.
    const beat = Math.sin(o.t * 1.3) > -0.2 ? 0.55 : 0.12, tuck = clamp01(dive * 3);
    for (const [arm, hand] of o.wings) {
      arm.rotation.set(0, tuck * 0.5, 0.16 + Math.sin(o.t * 8) * beat * (1 - tuck));
      hand.rotation.set(0, tuck * 0.9, -0.12 + Math.sin(o.t * 8 - 0.9) * beat * 0.9 * (1 - tuck));
    }
    o.u.uDissolve.value = 1 - left;
    return left <= 0;
  }

  // ---- Bù nhìn của Hình Nhân
  makeDoll() {
    const obj = new THREE.Mesh(this.dollGeo ??= dollGeo(), makeMaterial(0x7fe0b0));
    obj.castShadow = true;
    return { obj, target: null, flow: null, hp: 0, shake: 0 };
  }

  /** Thay hình cho lính mồi `m` tới khi `flow` tắt: dựng lên bật nảy, trúng đòn thì lắc và rơi rơm. */
  doll(m, flow) {
    const o = this.spawn(this.dolls, Infinity);
    Object.assign(o, { target: m, flow, hp: m.hp, shake: 0.6 });
    o.obj.rotation.y = Math.PI / 4; // quay mặt và cờ về phía máy quay
    this.stepDoll(o, 0);
    this.strawAt(o, 16);
  }

  strawAt({ obj: { position: p } }, count) { this.scatter(p.x, 1, p.z, { kind: 'straw', color: 0xa8873e, count, speed: 2.4 + count * 0.08, up: 2.4 + count * 0.08 }); }

  stepDoll(o, dt) {
    const { obj, target: m } = o, k = clamp01(o.t / 0.28), hop = Math.sin(k * Math.PI);
    if (!o.flow.on) { this.strawAt(o, 26); return true; }
    obj.position.set(m.x, 0, m.z);
    if (m.hp < o.hp) { o.shake = Math.min(1, o.shake + 0.7); this.strawAt(o, 3); }
    o.hp = m.hp;
    o.shake *= Math.exp(-dt * 3.2);
    obj.rotation.x = Math.sin(o.t * 21) * 0.24 * o.shake; obj.rotation.z = Math.cos(o.t * 17) * 0.2 * o.shake;
    obj.scale.set(1.5 + 0.3 * hop, Math.max(0.02, 1.5 * k + 0.25 * hop), 1.5 + 0.3 * hop);
    return false;
  }

  // ---- Cánh Nữ Thần
  makeWings() {
    const skin = soften(makeMaterial(0x7a5c30)), obj = new THREE.Group(), back = new THREE.Group();
    back.rotation.x = -Math.PI / 2; // dựng cánh lên: lông xuôi về phía đất
    back.position.set(0, 1.55, -0.24);
    obj.add(back);
    return { obj, u: skin.userData.u, wings: this.pinions(back, this.holyWing ??= wingGeo(HOLY), skin, [0.15, 0, 0]), target: null };
  }

  /** Cánh mọc sau lưng `target` cho tới khi nó gục: xòe hết cỡ lúc giáng xuống rồi khép bớt, luôn giữ dáng chữ V cao hơn vai để thấy rõ người có cánh. */
  wing(target) {
    this.spawn(this.wings, Infinity).target = target;
    const { rig } = target;
    if (!rig?.material) return;
    // Cao hơn quái một cái đầu, thân viền vàng: bể này chỉ có Nữ Thần nên không phải trả cỡ, viền thì reset() lo.
    rig.root.scale.setScalar(rig.def.scale * 1.5);
    rig.material.userData.edge.value.set(0xffb84a).multiplyScalar(2);
    rig.setGlow(1.4);
    rig.glowColor?.set(0xffb84a); // lao và mắt sáng vàng theo quầng, không theo màu lục của bộ đồ
    this.sign(target, 'halo', { life: Infinity, size: 1.15 });
  }

  stepWings(o) {
    const m = o.target, open = 1 - 0.38 * clamp01((o.t - 0.9) / 0.6) ** 2, beat = Math.sin(o.t * 2.6) * 0.1, moving = m.anim?.state === 'run' ? 1 : 0;
    o.obj.position.set(m.x, m.y || 0, m.z);
    o.obj.rotation.y = Math.PI / 4 + 0.35 * Math.sin(m.yaw - Math.PI / 4); // cánh luôn xòe về phía máy quay và nằm sau người: quay theo thân thì một cánh che kín Nữ Thần
    o.obj.scale.setScalar(1 + 0.55 * open * clamp01(o.t * 5));
    for (const [arm, hand] of o.wings) {
      arm.rotation.set(0, -(0.72 - 0.12 * open) - beat, -(0.5 - 0.2 * open) - 0.15 * moving);
      hand.rotation.set(0, 1.05 - 1.3 * open - beat, 0);
    }
    o.u.uDissolve.value = 1 - clamp01(o.t * 4);
    return !m.alive;
  }
}
