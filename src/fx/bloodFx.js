import * as THREE from 'three';
import { Pool } from '../core/pool.js';
import { NOISE, fxMaterial } from './particles.js';
import { CALM, note, soften } from './calm.js';
import { skinMaterial, wingBones, wingSkin } from './wings.js';
import { Kit, ball, blade, makeMaterial, mat, rock, surf, tube } from '../entities/models/kit.js';

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

const VS_FLAT = 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

// Thịt ướt: tán xạ mềm, mép ửng đỏ, bóng loáng hẹp. Tự chiếu sáng vì shader hiệu ứng không nhận đèn.
const WET = /* glsl */`
  vec3 wet(vec3 N, vec3 W, vec3 base, float gloss){
    vec3 V=normalize(cameraPosition-W), L=normalize(vec3(.55,.8,-.25)); N=faceforward(N,-V,N);
    float d=dot(N,L)*.5+.5, s=max(dot(N,normalize(L+V)),0.), rim=pow(max(1.-max(dot(N,V),0.),0.),2.5);
    return base*(.06+.5*d*d)+base*vec3(1.1,.3,.3)*rim*.3+vec3(.5,.2,.16)*(pow(s,70.)*.5+pow(s,14.)*.025)*gloss;
  }`;

// ---- Nổ xác: trước SWELL là xác phồng, sau đó là vụ nổ
const SWELL = 0.13, BLAST_END = 1.5;
const FS_SPLAT = /* glsl */`
  uniform float uT, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x); if (r>1.) discard;
    float t=max(uT-${SWELL},0.), g=1.-exp(-t*11.);
    vec2 dir=vP/max(r,.001);
    float ray=vn(dir*5.+uSeed)*.6+vn(dir*13.+uSeed*2.)*.4, n=fbm(vP*5.+uSeed);
    float reach=g*(.42+.62*ray), body=smoothstep(reach,reach-.13,r+(n-.5)*.16);
    vec2 cell=vP*9.+uSeed, id=floor(cell); vec2 o=vec2(h21(id),h21(id+7.))*.6+.2;
    float drop=smoothstep(.3*h21(id+3.),.02,length(fract(cell)-o))*step(.5,h21(id+5.))*step(r,g*.97);
    body=max(body,drop*.9);
    // Vòng chấn động chạm đúng bán kính nổ rồi tắt.
    float x=r-g*.95, ring=(exp(-x*x*900.)+.35*exp(-abs(x)*16.)*step(x,0.))*exp(-t*5.5);
    float fade=smoothstep(${BLAST_END},${(BLAST_END - 0.75).toFixed(2)},uT+(n-.5)*.4)*step(.0001,t);
    float sheen=smoothstep(.55,.75,n)*body*exp(-t*2.);
    vec3 c=mix(vec3(.022,.001,.002),vec3(.095,.004,.004),n)*body+vec3(.16,.04,.03)*sheen*.3+vec3(.5,.035,.015)*ring;
    gl_FragColor=vec4(c,max(body*.88,ring*.35))*fade*smoothstep(1.,.97,r);
  }`;
const FS_CROWN = /* glsl */`
  uniform float uT, uSeed; varying vec2 vUv;
  void main(){
    float k=clamp((uT-${SWELL})/.75,0.,1.);
    float n=fbm(vec2(vUv.x*34.,vUv.y*1.6-k*2.2)+uSeed), jag=vn(vec2(vUv.x*22.,uSeed));
    float a=smoothstep(.3,.46,n+.25*(1.-vUv.y)-k*.3)*smoothstep(.4+.6*jag,.25+.6*jag,vUv.y)*smoothstep(1.,.6,k)*step(.001,k);
    gl_FragColor=vec4(mix(vec3(.03,.001,.002),vec3(.2,.01,.008),smoothstep(.3,.8,n)*(1.-k*.5))*a,a*.95);
  }`;
const VS_BLOB = /* glsl */`${NOISE}
  uniform float uT, uSeed; varying vec3 vN, vW, vQ;
  float lump(vec3 q){ return vn(q.xy*2.6+q.z*1.7+uSeed)+.5*vn(q.zy*5.3-uSeed); }
  void main(){
    vQ=position; float k=clamp(uT/${SWELL},0.,1.), g=.35+.65*k*k;
    vec3 T=normalize(cross(position,vec3(.31,.9,.27))), B=cross(position,T);
    float n=lump(vQ), nx=lump(normalize(vQ+T*.12)), ny=lump(normalize(vQ+B*.12));
    vN=normalize(mat3(modelMatrix)*(position-(T*(nx-n)+B*(ny-n))*2.6));
    vec4 w=modelMatrix*vec4(position*vec3(1.,.8,1.)*(.62+.45*n)*g,1.); vW=w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;
const FS_BLOB = /* glsl */`${WET}
  uniform float uT; varying vec3 vN, vW, vQ;
  void main(){
    float k=clamp(uT/${SWELL},0.,1.), n=fbm(vQ.xy*3.+vQ.z*2.), v=1.-abs(fbm(vQ.xz*2.7+vQ.y*2.+9.)*2.-1.);
    // Da căng: mạch máu nổi lên, ruột bên trong đỏ rực dần.
    vec3 c=wet(normalize(vN),vW,mix(vec3(.2,.02,.02),vec3(.44,.13,.1),n),1.);
    c+=vec3(.55,.03,.01)*smoothstep(.8,.98,v)*k*k;
    gl_FragColor=vec4(c,1.);
  }`;

const GIBS = 34;
// Mảnh thịt và sườn gãy văng ra: cả chùm là một hình học, quỹ đạo tính trong shader.
function gibGeometry() {
  const k = new Kit(), fly = [];
  const meat = mat(0x560b0c, 0, 0.3), fat = mat(0x74302a, 0, 0.4), bone = mat(0xb8a47c, 0, 0.6);
  for (let i = 0; i < GIBS; i++) {
    const f = (n) => { const s = Math.sin(i * 91.7 + n * 47.3) * 9871.3; return s - Math.floor(s); };
    const from = k.sway.length, s = 0.11 + 0.12 * f(1);
    if (i % 3 === 2) k.add(tube([[-0.24, 0, 0.09], [-0.08, 0, -0.05], [0.1, 0, -0.04], [0.24, 0, 0.09]], [0.036, 0.04, 0.032, 0.008], 5, 6), bone, [0, 0, 0], [0, 0, 0], 1.1 + 0.7 * f(2));
    else k.add(rock(1), i % 4 ? meat : fat, [0, 0, 0], [f(3) * 6, f(4) * 6, 0], [s * (1.1 + 1.6 * f(9)), s * (0.5 + 0.5 * f(10)), s * 1.15], true);
    const a = (i / GIBS) * TAU + f(5) * 0.5, out = 0.3 + 0.6 * f(6);
    for (let v = from; v < k.sway.length; v++) fly.push(Math.cos(a) * out, 3.2 + 4.2 * f(7), Math.sin(a) * out, 0.5 + f(8));
  }
  return k.build().setAttribute('aFly', new THREE.Float32BufferAttribute(fly, 4));
}
// Lồng ngực bung ra như hoa: khối đặc giữ dáng vụ nổ suốt nửa giây sau khi máu đã rơi.
function bloomGeometry() {
  const k = new Kit(), bone = mat(0x9c7650, 0, 0.5), raw = mat(0x6a0f12, 0, 0.3);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU, long = 0.6 + 0.65 * ((i * 0.618) % 1), tall = 0.7 + 0.6 * ((i * 0.38) % 1), c = Math.cos(a), s = Math.sin(a), at = (r, y) => [c * r * long, y * tall, s * r * long]; // dài ngắn lệch nhau, đều quá thành bông hoa
    k.add(tube([at(0.12, 0), at(0.5, 0.75), at(1.05, 1.25), at(1.7, 1.3), at(2.05, 0.95)], [0.13, 0.12, 0.1, 0.07, 0.004], 6, 10), bone);
    k.add(tube([at(0.1, 0.05), at(0.42, 0.62), at(0.85, 1.05)], [0.2, 0.15, 0.02], 5, 6), raw);
  }
  k.add(rock(1, 1), raw, [0, 0.1, 0], [0, 0, 0], [0.55, 0.32, 0.55], true);
  return k.build();
}
function gibMaterial() {
  const m = makeMaterial(0), base = m.onBeforeCompile;
  Object.assign(m.userData.u, { uT: { value: 0 }, uR: { value: 1 } });
  m.onBeforeCompile = function gibs(shader) {
    base.call(this, shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aFly; uniform float uT, uR;
        vec3 tumble(vec3 p, float a){ vec3 k=normalize(vec3(aFly.z,.35,-aFly.x)); return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a)); }`)
      .replace('#include <beginnormal_vertex>', `
        float land=aFly.y/9., gt=min(uT,land*1.02), turn=aFly.w*11.*gt;
        vec3 objectNormal=tumble(normal,turn);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed=tumble(transformed,turn)*smoothstep(${(BLAST_END - SWELL).toFixed(2)},${(BLAST_END - SWELL - 0.4).toFixed(2)},uT)*smoothstep(0.,.04,uT);
        transformed+=vec3(aFly.x*uR*gt/land, max(.06,.45+aFly.y*gt-9.*gt*gt), aFly.z*uR*gt/land);`);
  };
  return m;
}

// ---- Vũng thối
const FS_ROT = /* glsl */`
  uniform float uT, uDur, uR, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), n=fbm(vP*2.6+uSeed), n2=fbm(vP*uR*1.5+vec2(uT*.16,-uT*.12)+uSeed);
    if (r>1.) discard;
    float grow=1.-exp(-uT*9.), out1=smoothstep(uDur,uDur+.5,uT);
    float d=grow*.96-out1*.35-r-(n-.5)*.2*smoothstep(.2,1.,r); // d > 0: trong vũng
    float body=smoothstep(0.,.035,d)*(1.-out1*smoothstep(.35,.6,n2+out1*.4));
    float rim=smoothstep(.12,.02,d)*body, vein=smoothstep(.82,.98,1.-abs(n2*2.-1.));
    vec3 c=mix(vec3(.012,.004,.003),vec3(.03,.025,.005),smoothstep(.3,.75,n2));
    c+=vec3(.045,.004,.003)*vein+vec3(.07,.066,.012)*rim*(.3+n)+vec3(.05,.05,.03)*smoothstep(.62,.72,n)*smoothstep(.8,.7,n);
    // Bọt: mỗi ô một cái, phồng dần rồi vỡ thành vòng.
    for (float l=0.;l<2.;l++) {
      vec2 q=vP*uR*(.95+l*1.)+uSeed*(l+1.), id=floor(q);
      float s=h21(id+l*31.), ph=fract(uT*(.55+.6*s)+s*7.); id+=floor(uT*(.55+.6*s)+s*7.)*13.;
      vec2 e=fract(q)-.3-.4*vec2(h21(id+1.),h21(id+2.));
      float R=.29*(.45+.55*h21(id+4.))*sqrt(min(ph/.8,1.)), x=length(e)/max(R,.001), on=step(.35,h21(id+5.))*body*smoothstep(.05,.2,d);
      float live=step(ph,.8), dome=smoothstep(1.,.92,x)*live*on;
      vec2 hl=e/max(R,.001)-vec2(.3,-.42);
      vec3 b=vec3(.075,.068,.012)*(.45+.6*max(0.,dot(e/max(R,.001),vec2(.5,-.7))))*(1.-.35*x*x)+vec3(.4,.38,.2)*smoothstep(.24,.04,length(hl))*.7+vec3(.09,.085,.02)*smoothstep(.75,.98,x);
      c=mix(c,b,dome*.9);
      float pop=(ph-.8)/.2, w=length(e)/.27; c+=vec3(.13,.12,.03)*exp(-pow(abs((w-.7-pop*.6)*9.),2.))*(1.-live)*(1.-pop)*on;
    }
    float a=body*.9*(1.-out1);
    gl_FragColor=vec4(c*(1.-out1)*body,a);
  }`;

// ---- Tua thịt
const TENDRILS = 15;
const VS_TENDRIL = /* glsl */`
  attribute vec4 aRoot; uniform float uK, uR, uTime; varying vec3 vN, vW; varying vec2 vUv2;
  void main(){
    float ang=aRoot.x, seed=aRoot.w, k=uK-aRoot.z;
    vec3 dir=vec3(cos(ang),0.,sin(ang)), side=vec3(-dir.z,0.,dir.x), up=vec3(0.,1.,0.), root=dir*aRoot.y*uR;
    float grow=smoothstep(0.,.17,k), whip=smoothstep(.2,.36,k), drag=smoothstep(.6,.96,uK);
    whip+=.12*sin(clamp((k-.36)/.22,0.,1.)*3.1416); // quất quá đà rồi nẩy lại
    float h=1.7+1.1*seed;
    vec3 a=root-up*.25, b=mix(root+dir*.35+up*h*.95, root*.55+up*h*1.05, whip);
    vec3 c=mix(root+dir*1.15+up*h, dir*(.25+.35*seed)+up*(.35+.3*seed)+side*(seed-.5)*.6, whip);
    // Mọc từ gốc ra ngọn; lúc rút thì gốc bị lôi theo về tâm.
    float t=mix(drag,grow,position.x), u=1.-t;
    float env=sin(t*3.1416)*.5+t*.4, ph=t*6.5-uTime*10.+seed*20.;
    vec3 P=a*u*u+b*2.*u*t+c*t*t+(side*sin(ph)+up*cos(ph*.8)*.4)*env*.24;
    vec3 T=normalize((b-a)*u+(c-b)*t+side*cos(ph)*env*.5+vec3(.0001)), S=normalize(cross(T,side+vec3(0.,.001,0.))), B=cross(T,S);
    float w=(.25*pow(max(1.-position.x,0.),.8)+.06*exp(-position.x*13.)+.004)*(1.+.22*sin(position.x*34.+seed*9.)*(1.-position.x))*smoothstep(.08,.6,grow-drag)*(.8+.5*seed)*mix(1.,smoothstep(0.,.4,position.x),smoothstep(0.,.2,drag)); // gốc bè ra như rễ, ngọn nhọn hoắt
    vN=S*cos(position.y)+B*sin(position.y); vW=(modelMatrix*vec4(P+vN*w,1.)).xyz; vUv2=vec2(position.x,position.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
  }`;
const FS_TENDRIL = /* glsl */`${WET}
  uniform float uTime; varying vec3 vN, vW; varying vec2 vUv2;
  void main(){
    float n=fbm(vec2(vUv2.x*16.,sin(vUv2.y)*1.6)), band=.5+.5*sin(vUv2.x*60.+n*5.);
    vec3 base=mix(vec3(.05,.006,.008),vec3(.24,.045,.035),smoothstep(.3,.75,n)*.7+band*.2)+vec3(.3,.2,.13)*smoothstep(.6,1.,vUv2.x); // nâu đỏ như gân, ngọn ngả màu xương
    vec3 c=wet(normalize(vN),vW,base,.9);
    c*=smoothstep(-.1,.7,vW.y)*.75+.25;
    gl_FragColor=vec4(c,1.);
  }`;
const FS_MAW = /* glsl */`
  uniform float uK, uTime, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x); if (r>1.) discard;
    vec2 dir=vP/max(r,.001);
    float open=smoothstep(0.,.16,uK), end=smoothstep(1.,.78,uK), pull=smoothstep(.2,.4,uK);
    // Vệt máu bị lôi vào tâm: nhiễu theo hướng, trôi vào trong.
    float s=fbm(vec2(vn(dir*9.+uSeed)*9.,r*5.+uTime*3.2*pull)+dir*4.);
    float streak=smoothstep(.46,.72,s)*smoothstep(1.,.75,r)*smoothstep(0.,.3,r)*open;
    float hole=smoothstep(.05+.19*open,.05*open,r+(vn(dir*4.+uTime)-.5)*.07)*open; // hai mốc không được đổi chỗ, đổi là cả đĩa đen kịt
    float cr=1.-abs(fbm(vP*5.+uSeed)*2.-1.), edge=smoothstep(.91,.985,cr)*open*smoothstep(1.,.86,r); // đất nứt tới đúng tầm, không kẻ vành đỏ: vành đỏ là vùng báo đòn của quái
    vec3 c=vec3(.06,.005,.005)*streak+vec3(.012,.006,.005)*edge+vec3(.1,.012,.01)*exp(-pow(abs((r-.17*open)*30.),2.))*open;
    gl_FragColor=vec4(c,max(max(streak*.8,hole*.92),edge*.8))*end;
  }`;

// ---- Sương máu: những cụm khói có khối trôi quanh người ở nhiều tầng cao, sát đất là lớp sương loang mỏng
const PUFFS = 34;
const VS_MIST = /* glsl */`
  attribute vec4 aPuff; uniform float uTime, uK, uR; varying vec2 vP; varying vec3 vQ; varying float vHigh;
  void main(){
    // aPuff = (góc, bán kính, cao, ngẫu nhiên). Trong trôi nhanh hơn ngoài, mỗi cụm nhấp nhô theo nhịp riêng.
    float a=aPuff.x+uTime*(1.5-.8*aPuff.y)*(.8+.4*aPuff.w), d=aPuff.y*uR*(.55+.45*uK)+.18*sin(uTime*1.7+aPuff.w*30.);
    float size=(.62+.55*aPuff.w)*(1.-.25*aPuff.z)*(.6+.4*uK)*1.25;
    vec3 at=modelMatrix[3].xyz+vec3(cos(a)*d,.35+aPuff.z*1.5+.12*sin(uTime*2.1+aPuff.w*17.),sin(a)*d);
    vec4 v=viewMatrix*vec4(at,1.); v.xy+=position.xy*size*vec2(1.25,.9);
    vP=position.xy; vQ=vec3(aPuff.w*40.,aPuff.x*3.,uTime*.55); vHigh=aPuff.z;
    gl_Position=projectionMatrix*v;
  }`;
const FS_MIST = /* glsl */`
  uniform float uTime, uK; varying vec2 vP; varying vec3 vQ; varying float vHigh;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float n=fbm(vP*1.5+vQ.xy+vec2(vQ.z,-vQ.z*.6)), n2=fbm(vP*3.7-vQ.yx+vec2(0.,-vQ.z*1.6)), lump=1.-r*r+(n-.5)*1.5+(n2-.5)*.6;
    float d=smoothstep(.22,.85,lump)*uK*(.62-.2*vHigh);
    // Sáng ở đỉnh cụm, bụng khói đen: nhìn ra khối chứ không ra tờ giấy đỏ.
    float lit=clamp(vP.y*.55+.3+(n-.5)*1.6+(n2-.5)*.5,0.,1.);
    vec3 c=mix(vec3(.007,.002,.004),vec3(.115,.024,.032),lit*lit)+vec3(.17,.075,.07)*pow(lit,5.)*(.4+n2);
    gl_FragColor=vec4(c*d,d);
  }`;
const FS_DAMP = /* glsl */`
  uniform float uTime, uK; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.) discard; vec2 e=vP/max(r,.001);
    float n=fbm(vP*3.1+vec2(uTime*.35,-uTime*.22)), reach=.68+.36*vn(e*3.+uTime*.3), body=smoothstep(reach,reach-.4,r+(n-.5)*.35);
    float drop=smoothstep(.66,.74,fbm(vP*8.+3.))*body;
    gl_FragColor=vec4(vec3(.028,.004,.006)*body+vec3(.06,.008,.008)*drop,body*(.3+.45*n))*uK;
  }`;

// Người tan thành sương: bóng áo trùm bằng khói máu đặc, gấu tước thành dải bay ngược hướng chạy, chỉ còn hai mắt cháy.
const wraithGeometry = () => surf(30, 26, (u, v) => {
  const P = [[0.01, 2.02, -0.24], [0.09, 2.01, -0.12], [0.18, 1.9, -0.02], [0.205, 1.74, 0.03], [0.17, 1.6, 0.01], [0.3, 1.5, 0], [0.42, 1.38, 0], [0.37, 1.1, 0], [0.33, 0.85, 0], [0.42, 0.5, 0], [0.6, 0.2, 0], [0.8, 0.02, 0]];
  const x = v * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), k = x - i, [r, y, z] = P[i].map((a, j) => a + (P[i + 1][j] - a) * k), a = u * TAU;
  return [Math.sin(a) * r, y, z + Math.cos(a) * r * 0.76];
}, true);
const VS_WRAITH = /* glsl */`${NOISE}
  uniform float uTime, uK, uYaw; uniform vec2 uLag; varying vec3 vN, vW, vQ;
  void main(){
    vQ=position; float low=1.-clamp(position.y/2.,0.,1.), c=cos(uYaw), s=sin(uYaw), w=uTime*3.4+position.y*4.;
    vec3 p=position; float a=atan(p.x,p.z), puff=vn(vec2(a*1.9+sin(w)*.4,p.y*3.-uTime*2.6));
    p.xz*=1.+(puff-.45)*(.35+.5*low); p.x+=sin(w)*.09*low; p.z+=cos(w*.8)*.09*low;
    p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); p.xz+=uLag*low*low;
    vN=normalize(mat3(modelMatrix)*vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c));
    vec4 q=vec4(modelMatrix[3].xyz+p*mix(1.35,1.12,uK),1.); vW=q.xyz;
    gl_Position=projectionMatrix*viewMatrix*q;
  }`;
const FS_WRAITH = /* glsl */`
  uniform float uTime, uK; varying vec3 vN, vW, vQ;
  void main(){
    // Đặc ở giữa, tan ở viền như khói thật; sợi khói chạy dọc thân và cuốn ngược lên.
    float a=atan(vQ.x,vQ.z), low=1.-clamp(vQ.y/2.,0.,1.), face=abs(dot(normalize(vN),normalize(cameraPosition-vW)));
    float n=fbm(vec2(a*2.6+sin(vQ.y*3.+uTime*2.)*.5,vQ.y*1.5-uTime*1.9)), f=fbm(vec2(a*6.+n*2.,vQ.y*2.6-uTime*3.1));
    float hold=smoothstep(.02+.2*low,.38,face*.6+(n-.5)*.75+(f-.5)*.4+.3)*smoothstep(.0,.16,vQ.y+n*.2)*smoothstep(0.,.5,uK*1.5-n);
    float hollow=smoothstep(.17,.09,length(vec2(vQ.x,(vQ.y-1.75)*.9)))*step(0.,vQ.z), strand=pow(1.-abs(f*2.-1.),7.);
    vec3 c=mix(vec3(.018,.002,.007),vec3(.09,.006,.018),smoothstep(.35,.75,n))+vec3(.75,.16,.18)*(strand*(.12+.4*n))+vec3(1.5,.62,.55)*pow(1.-face,2.2)*(.25+1.1*n)*(1.-.6*low); // viền sáng để người chơi không lạc mất mình
    c*=1.-hollow; hold=max(hold,hollow*.96*uK);
    float eye=smoothstep(.05,.02,length(vec2(abs(vQ.x)-.075,(vQ.y-1.76+abs(vQ.x)*.3)*1.5)))*step(0.,vQ.z);
    float d=hold*.95; if (d<.03 && eye<.1) discard;
    gl_FragColor=vec4(c*d+vec3(2.8,.7,.35)*eye*uK,max(d,eye*uK));
  }`;

// ---- Sóng máu
const WAVE_H = 1.75, WAVE_OUT = 0.45;
// Mặt cắt sóng đang đổ: [tới trước, cao]; z = 0 là mũi sóng, đúng mép vùng trúng đòn.
const PROFILE = new THREE.SplineCurve([[-2.7, 0], [-1.9, 0.3], [-1.15, 0.78], [-0.6, 1], [-0.14, 0.95], [0, 0.72], [-0.12, 0.6], [-0.4, 0.55], [-0.52, 0.3], [-0.38, 0.08], [-0.08, 0]].map((p) => new THREE.Vector2(...p)));
const VS_WAVE = /* glsl */`${NOISE}
  uniform float uW, uFront, uH, uTime, uSeed; varying vec3 vN, vW; varying vec4 vI;
  float crest(float x){ return .72+.5*vn(vec2(x*.9+uSeed,uTime*2.2))+.75*pow(vn(vec2(x*3.4-uSeed,uTime*4.)),3.); }
  void main(){
    float x=position.x*uW, side=abs(position.x)*2., e=1.-pow(side,2.2), h=crest(x)*uH*e, lag=vn(vec2(x*.8,uSeed+uTime*1.5))*.4*step(.01,position.y);
    lag+=smoothstep(.6,.95,position.y)*.75*(1.-vn(vec2(x*3.+uSeed,uTime*3.))); // ngọn sóng vươn ra thành ngón, không vượt mũi
    lag+=smoothstep(.45,1.,side)*(1.1+1.5*vn(vec2(x*2.3+uSeed,uTime*2.))); // hai bên lùi lại thành cánh cung, mũi vẫn đúng mép trúng đòn
    float slope=(crest(x+.1)-crest(x-.1))*5.*uH*e;
    float born=smoothstep(0.,3.2,uFront); // vừa rời tay thì cả con sóng còn nhỏ: ép lại quanh người thay vì cắt phẳng ở vạch xuất phát
    float z=uFront+max((position.z*mix(.55,1.,uH)-lag)*mix(.18,1.,born),-uFront*.96);
    x*=mix(.3,1.,born); h*=mix(.45,1.,born);
    vN=normalize(mat3(modelMatrix)*vec3(-slope*position.y*${WAVE_H}*normal.y,normal.y,normal.z*max(h,.3)));
    vec4 w=modelMatrix*vec4(x,.05+position.y*h*${WAVE_H},z,1.);
    vW=w.xyz; vI=vec4(x,uv.y,position.y*h,uFront);
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;
const FS_WAVE = /* glsl */`${WET}
  uniform float uTime, uSeed, uH, uW; varying vec3 vN, vW; varying vec4 vI;
  void main(){
    float s=vI.y; vec2 q=vec2(vI.x*2.4+uSeed,s*3.2-uTime*2.6); // thớ máu chạy dọc mặt sóng
    float n=fbm(q), n2=fbm(vec2(vI.x*6.5,s*3.4-uTime*3.6)+uSeed), nx=fbm(q+vec2(.08,0.)), ny=fbm(q+vec2(0.,.08));
    vec3 N=normalize(vN+vec3((n-nx),0.,(n-ny))*7.);
    float top=smoothstep(.45,1.05,vI.z);
    vec3 base=mix(vec3(.05,.002,.003),vec3(.26,.01,.01),smoothstep(.3,.75,n)*.75+top*.2);
    vec3 c=wet(N,vW,base,1.);
    // Bọt máu xé sợi ở đầu ngọn.
    float foam=smoothstep(.5,.78,n2+.16*top-.1)*top;
    c=mix(c,vec3(.27,.05,.036),foam*.75);
    float a=smoothstep(0.,.12,s+(n-.5)*.1)*smoothstep(.0,.35,uH+(n2-.5)*.4*(1.-uH));
    // Chân sóng xé thành lưỡi, ngọn cao thì rách sợi.
    float hem=uW*.5-abs(vI.x), torn=1.5*fbm(vec2(s*5.-uTime*2.,uSeed+sign(vI.x)*3.))+.5*n2; // mép bên rách thành sợi
    if (hem<torn*1.1 || a<.35 || vI.z<.02+.14*n2 || n2<.46*smoothstep(.7,1.25,vI.z)) discard;
    gl_FragColor=vec4(c,1.);
  }`;
const FS_TRACK = /* glsl */`
  uniform float uW, uLen, uFront, uFade, uSeed; varying vec2 vP;
  void main(){
    vec2 p=vec2(vP.x*uW*.5,(vP.y*.5+.5)*uLen); float back=uFront-.35-p.y-.5*vn(vec2(p.x*1.7,uSeed)); if (back<0.) discard;
    float half1=uW*.5*(1.-.85*exp(-p.y*.9)); // vệt máu xòe ra từ chân người tung, không bắt đầu bằng một vạch ngang
    float n=fbm(vec2(p.x*1.7,p.y*.45)+uSeed), n2=fbm(p*2.6+uSeed);
    float edge=smoothstep(0.,.35,half1-abs(p.x)-(n2-.2)*.9-.9*vn(vec2(p.y*1.1,uSeed+sign(p.x)*5.)))*smoothstep(.2,1.6,p.y+n2*.8)*smoothstep(0.,.5,back);
    float dry=.26+back*.022+(1.-uFade)*.55, body=smoothstep(dry,dry+.12,n*.6+n2*.4)*edge;
    vec3 c=mix(vec3(.016,.001,.001),vec3(.07,.003,.003),n2)+vec3(.12,.03,.022)*smoothstep(.66,.74,n2)*smoothstep(.8,.72,n2)*.4;
    gl_FragColor=vec4(c,.88)*body*smoothstep(0.,.35,uFade);
  }`;

// Vũng máu sôi dưới chân Huyết Quỷ, loang theo hình gai.
const FS_POOL = /* glsl */`
  uniform float uTime, uK, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x); if (r>1.) discard;
    float n=fbm(vP*3.2+vec2(uTime*.25,-uTime*.2)+uSeed), ray=vn(vec2(cos(a),sin(a))*3.4+uSeed)*.6+vn(vec2(cos(a),sin(a))*9.+uTime*.5)*.4;
    float reach=uK*(.45+.55*ray), body=smoothstep(reach,reach-.16,r+(n-.5)*.14), vein=smoothstep(.84,.98,1.-abs(n*2.-1.));
    vec3 c=mix(vec3(.03,.001,.002),vec3(.12,.004,.004),n)+vec3(.3,.03,.02)*vein*(.6+.4*sin(uTime*5.+r*9.))*smoothstep(.95,.2,r);
    gl_FragColor=vec4(c,.86)*body*uK;
  }`;

// Phần cố định của hạt nhả liên tục; mỗi khung chỉ ghi đè số đổi.
// ---- Lưỡi hái ném: vệt xoáy bám sau lưỡi, sẫm như máu đặc, chỉ mép ngoài sáng
const FS_WHIRL = /* glsl */`
  uniform float uTime, uSpin, uFade, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), lag=fract((atan(vP.x,vP.y)-uSpin)/-6.28318);
    float n=vn(vec2(lag*9.,r*16.)+uSeed)*.6+vn(vec2(lag*21.,r*40.)+uSeed)*.4;
    float body=smoothstep(.3,.8,r)*smoothstep(1.,.94,r)*pow(max(1.-lag,0.),1.5)*smoothstep(.25,.7,n+(1.-lag)*.3);
    float edge=exp(-pow(abs((r-.93)*30.),2.))*pow(max(1.-lag,0.),2.2);
    gl_FragColor=vec4((vec3(.2,.012,.035)*body+vec3(.62,.3,.25)*edge*(.4+.6*n))*uFade, min(body*1.35+edge*.4,.92)*uFade);
  }`;

// Hái nằm ngang, quay quanh giữa cán: cán xương dọc Z, lưỡi bản rộng cong sang +X, sống lưỡi là xương, đuôi cán có lưỡi phụ.
function sickleGeometry() {
  const k = new Kit(), shaft = mat(0xc9b48c, 0, 0.6), clot = mat(0x4a0a16, 0.1, 0.2), flesh = mat(0x5c0f12, 0.15, 0.32, 0.06);
  const flat = [0, 0, -Math.PI / 2];
  k.add(tube([[0, 0, -1.2], [0.09, 0, -0.3], [-0.06, 0, 0.45], [0, 0, 1.1]], [0.08, 0.11, 0.1, 0.14], 7, 14), shaft);
  k.add(blade([[-0.5, 1.0], [0.3, 1.62], [1.3, 1.42], [2.05, 0.05]], [[-0.25, 0.5], [0.4, 0.78], [1.05, 0.5], [2.05, 0.05]], 0.17, 18), flesh, [0, 0, 0], flat);
  k.add(tube([[-0.5, 0.02, 1.0], [0.3, 0.05, 1.62], [1.3, 0.04, 1.42], [2.05, 0, 0.05]], [0.1, 0.13, 0.1, 0.004], 6, 16), shaft);
  for (let i = 0; i < 4; i++) k.add(tube([[0.1 + i * 0.4, 0.05, 1.5 - i * i * 0.07], [0.22 + i * 0.44, 0.1, 1.8 - i * i * 0.08], [0.14 + i * 0.46, 0.06, 2.02 - i * i * 0.09]], [0.08, 0.06, 0.003], 5, 5), shaft); // gai sống lưỡi
  k.add(blade([[0.25, -1.1], [-0.3, -1.42], [-1.05, -0.75]], [[0.1, -0.8], [-0.3, -0.98], [-1.05, -0.75]], 0.12, 10), flesh, [0, 0, 0], flat);
  k.add(tube([[-0.16, 0, 0.7], [0.16, 0.08, 0.98], [-0.18, 0, 1.2]], [0.08, 0.22, 0.06], 6, 8), clot);
  return k.build();
}

// ---- Hút máu: hai sợi máu đặc xoắn nhau, cục máu dồn từng nhịp từ nạn nhân về người
const VEIN_N = 40, VEIN_S = 6;
const VS_VEIN = /* glsl */`${NOISE}
  uniform vec3 uFrom, uTo; uniform float uTime, uGrow, uGone, uSeed; varying vec3 vN, vW; varying vec2 vI;
  vec3 path(float t, float lane){
    vec3 d=uTo-uFrom, side=normalize(vec3(-d.z,.001,d.x)); float l=length(d), e=sin(t*3.1416), w=t*l*1.5-uTime*4.+uSeed+lane*3.1416;
    return mix(uFrom,uTo,t)+vec3(0.,e*(.35+l*.05),0.)+(side*sin(w)+vec3(0.,cos(w),0.))*.17*smoothstep(0.,.25,e)+side*e*sin(uSeed)*l*.09;
  }
  void main(){
    float t=uGone+(uGrow-uGone)*position.x, l=length(uTo-uFrom), lump=pow(max(.5+.5*sin(t*l*1.9-uTime*13.+uSeed+position.z*1.7),0.),4.);
    vec3 P=path(t,position.z), T=normalize(path(t+.01,position.z)-path(t-.01,position.z)), S=normalize(cross(T,vec3(.02,1.,.03))), B=cross(T,S);
    float ends=smoothstep(0.,.38,position.x)*smoothstep(1.,.62,position.x), warp=vn(vec2(t*l*3.4-uTime*5.+uSeed,position.y*1.3+position.z*9.));
    float w=(.012+.1*ends+.15*lump*sqrt(ends))*(.62+.8*warp)*smoothstep(0.,.03,position.x)*smoothstep(1.,.97,position.x)*(position.z>.5?.45:1.); // hai đầu vuốt nhọn, thân sần chỗ to chỗ nhỏ
    vN=S*cos(position.y)+B*sin(position.y); vW=P+vN*w; vI=vec2(t*l,lump);
    gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
  }`;
const FS_VEIN = /* glsl */`${WET}
  uniform float uTime; varying vec3 vN, vW; varying vec2 vI;
  void main(){
    float n=fbm(vec2(vI.x*5.-uTime*7.,vW.y*6.));
    vec3 c=wet(normalize(vN),vW,mix(vec3(.06,.006,.012),vec3(.27,.028,.04),n*.6+vI.y*.5),1.6);
    float face=abs(dot(normalize(vN),normalize(cameraPosition-vW)));
    float core=smoothstep(.72,.98,face);
    gl_FragColor=vec4((c+vec3(.22,.03,.035)*vI.y*n)*(.08+.92*smoothstep(.25,.7,face))+vec3(.8,.42,.34)*core*(.05+.55*vI.y*n),1.); // lõi sáng chạy theo cục máu, rìa đen tách khỏi đám đông
  }`;

// ---- Thân Huyết Quỷ: từng khối thịt gắn vào một xương của người chơi, dựng ngay trong tư thế nghỉ của khung xương.
// Toạ độ [ngang, cao, trước]; s = -1 là bên phải nhân vật.
function fiendParts() {
  const meat = mat(0x8a231c, 0, 0.32), dark = mat(0x35090c, 0, 0.45), ivory = mat(0xdcc79a, 0, 0.5), ember = mat(0xff5a20, 0, 0.5, 0.95), parts = {};
  const on = (bone) => (parts[bone] ??= new Kit());
  const head = on('head'), chest = on('chest'), hips = on('hips');
  head.add(ball(0.17, 12, 9), dark, [0, 1.79, -0.03], [0, 0, 0], [0.95, 0.95, 1.05]);
  head.add(tube([[-0.13, 1.79, 0.13], [0, 1.83, 0.18], [0.13, 1.79, 0.13]], [0.035, 0.05, 0.035], 6, 8), meat);
  chest.add(ball(1, 14, 10), meat, [0, 1.37, -0.01], [0, 0, 0], [0.27, 0.25, 0.2]);
  chest.add(ball(1, 10, 8), meat, [0, 1.52, -0.1], [0, 0, 0], [0.24, 0.16, 0.16]);
  chest.add(ball(0.085, 8, 6), ember, [0, 1.35, 0.18]);
  on('spine').add(ball(1, 12, 8), dark, [0, 1.12, 0], [0, 0, 0], [0.18, 0.2, 0.14]);
  hips.add(ball(1, 12, 8), meat, [0, 0.95, 0], [0, 0, 0], [0.2, 0.14, 0.17]);
  hips.add(tube([[0, 0.95, -0.12], [0, 0.72, -0.42], [0.1, 0.36, -0.8], [0.34, 0.3, -1.2], [0.42, 0.62, -1.5]], [0.13, 0.1, 0.075, 0.05, 0.02], 7, 16), meat);
  hips.add(blade([[0.5, -1.45], [0.75, -1.62], [1.02, -1.72]], [[0.5, -1.58], [0.72, -1.86], [1.02, -1.72]], 0.05, 6), ivory, [0.42, 0, 0]);
  for (let i = 0; i < 5; i++) chest.add(tube([[0, 1.24 + i * 0.075, -0.17], [0, 1.3 + i * 0.09, -0.32 - 0.03 * i], [0, 1.42 + i * 0.1, -0.4 - 0.04 * i]], [0.045, 0.034, 0.003], 5, 5), ivory);
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    head.add(tube([[s * 0.09, 1.86, 0.03], [s * 0.27, 1.96, -0.05], [s * 0.42, 2.13, 0.02], [s * 0.4, 2.36, 0.2]], [0.075, 0.07, 0.045, 0.003], 7, 14), ivory);
    head.add(tube([[s * 0.15, 1.72, 0.04], [s * 0.24, 1.66, 0.14], [s * 0.2, 1.6, 0.27]], [0.04, 0.03, 0.003], 5, 6), ivory);
    head.add(ball(0.036, 8, 6), ember, [s * 0.052, 1.735, 0.155]);
    for (let i = 0; i < 4; i++) chest.add(tube([[s * 0.05, 1.5 - i * 0.075, 0.17], [s * 0.19, 1.49 - i * 0.08, 0.17], [s * 0.285 - s * i * 0.012, 1.48 - i * 0.08, 0.02]], [0.012, 0.027, 0.02], 5, 6), ivory);
    const arm = on(`arm_${S}`), fore = on(`fore_${S}`), hand = on(`hand_${S}`), thigh = on(`thigh_${S}`), shin = on(`shin_${S}`);
    arm.add(ball(1, 10, 8), meat, [s * 0.22, 1.48, 0], [0, 0, 0], [0.16, 0.15, 0.16]);
    arm.add(tube([[s * 0.2, 1.47, 0], [s * 0.3, 1.38, -0.01], [s * 0.42, 1.25, -0.02]], [0.12, 0.125, 0.085], 8, 6), meat);
    for (let i = 0; i < 3; i++) arm.add(tube([[s * (0.17 + i * 0.075), 1.56 - i * 0.035, -0.03], [s * (0.24 + i * 0.1), 1.72 - i * 0.05, -0.08], [s * (0.27 + i * 0.13), 1.88 - i * 0.09, -0.05]], [0.05, 0.036, 0.003], 5, 6), ivory);
    fore.add(tube([[s * 0.4, 1.27, -0.02], [s * 0.49, 1.18, 0], [s * 0.6, 1.07, 0.01]], [0.085, 0.125, 0.08], 8, 6), dark);
    fore.add(tube([[s * 0.45, 1.25, -0.08], [s * 0.45, 1.34, -0.22], [s * 0.4, 1.46, -0.34]], [0.05, 0.035, 0.003], 5, 6), ivory);
    hand.add(ball(0.095, 8, 6), dark, [s * 0.63, 1.04, 0.015]);
    for (let i = 0; i < 4; i++) { const f = (i - 1.5) * 0.06; hand.add(tube([[s * 0.65, 1.02, f], [s * 0.78, 0.94, f * 1.7], [s * 0.82, 0.74, f * 2.1 + 0.05]], [0.036, 0.034, 0.002], 5, 7), ivory); }
    thigh.add(tube([[s * 0.1, 0.95, 0], [s * 0.115, 0.76, 0.02], [s * 0.115, 0.5, 0.03]], [0.14, 0.145, 0.085], 8, 6), meat);
    shin.add(tube([[s * 0.115, 0.52, 0.02], [s * 0.12, 0.35, -0.02], [s * 0.125, 0.08, -0.02]], [0.085, 0.1, 0.06], 8, 6), dark);
    shin.add(tube([[s * 0.115, 0.52, 0.08], [s * 0.13, 0.6, 0.17], [s * 0.13, 0.72, 0.22]], [0.05, 0.035, 0.003], 5, 5), ivory);
    const foot = on(`foot_${S}`);
    for (let i = 0; i < 3; i++) foot.add(tube([[s * 0.13 + (i - 1) * 0.045, 0.06, 0.1], [s * 0.13 + (i - 1) * 0.075, 0.08, 0.22], [s * 0.13 + (i - 1) * 0.09, 0.01, 0.31]], [0.036, 0.03, 0.003], 5, 5), ivory);
  }
  return Object.fromEntries(Object.entries(parts).map(([bone, k]) => [bone, k.build()]));
}

const FUME = { y: 0.15, color: 0x3a3812, color2: 0x12100a, speed: 0.3, spread: 1, up: 0.9, gravity: -0.3, drag: 0.8, size: 0.6, life: 1.1, blend: 'normal' };
const SPIT = { y: 0.08, color: 0x7a6a1a, color2: 0x241a08, speed: 0.5, spread: 0.7, up: 2.3, gravity: 9, drag: 0.4, size: 0.09, life: 0.6, blend: 'normal' };
const GORE = { color: 0x5a0506, color2: 0x1c0203, spread: 0.6, gravity: 12, drag: 0.5, size: 0.13, life: 0.6, blend: 'normal' };
const HAZE = { color: 0x40060a, color2: 0x120103, spread: 0.1, gravity: -0.5, drag: 1, size: 0.55, life: 0.7, radius: 0.2, blend: 'normal' };

export class BloodFx {
  constructor(scene, particles) {
    Object.assign(this, { scene, particles });
    this.uTime = { value: 0 };
    this.p = { x: 0, y: 0, z: 0, dir: [0, 1, 0] }; // tham số emit dùng lại, tránh cấp phát trong vòng lặp
    this.kinds = [];
    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make(); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = step;
      // Tạo sẵn cho một lượt tung, để shader được biên dịch trước trận; bấm dồn thì pool tự nở.
      for (let i = 0; i < n; i++) pool.acquire();
      while (pool.active.length) pool.release(pool.active[0]);
      this.kinds.push(pool);
      return pool;
    };
    this.blasts = kind(8, () => this.makeBlast(), this.stepBlast);
    this.rots = kind(6, () => this.makeRot(), this.stepRot);
    this.grabs = kind(2, () => this.makeTendrils(), this.stepTendrils);
    this.mists = kind(1, () => this.makeMist(), this.stepMist);
    this.waves = kind(2, () => this.makeWave(), this.stepWave);
    this.fiends = kind(1, () => this.makeFiend(), this.stepFiend);
    this.sickles = kind(1, () => this.makeSickle(), this.stepSickle);
    this.veins = kind(5, () => this.makeVein(), this.stepVein);
  }

  spawn(pool, x, z, duration) {
    const o = pool.acquire();
    o.t = o.drip = 0;
    o.dur = duration;
    o.obj.position.set(x, 0, z);
    o.obj.visible = true;
    if (o.u.uSeed) o.u.uSeed.value = Math.random() * 40;
    return o;
  }

  uniforms(...names) {
    const u = { uTime: this.uTime, uCalm: CALM };
    for (const n of names) u[n] = { value: 0 };
    return u;
  }

  mesh(geo, material, order, solid = false) {
    const m = new THREE.Mesh(geo, material);
    material.depthWrite = solid; // khối đặc phải tự che nhau
    m.renderOrder = order;
    m.frustumCulled = false; // đỉnh dời trong shader, hộp bao gốc không còn đúng
    return m;
  }

  flat(u, fs) {
    const m = this.mesh(FLAT, fxMaterial(u, VS_FLAT, fs), 1);
    m.position.y = 0.05;
    return m;
  }

  // Nạp mẫu hạt và trả hướng về thẳng lên: sương và sóng ghi đè hướng, hiệu ứng sau không được dính.
  grain(preset) {
    const p = Object.assign(this.p, preset);
    p.dir[0] = p.dir[2] = 0; p.dir[1] = 1;
    return p;
  }

  // Số hạt cần nhả khung này với nhịp `rate` hạt mỗi giây.
  drops(o, dt, rate) {
    o.drip += dt * rate;
    const n = Math.floor(o.drip);
    o.drip -= n;
    return n;
  }

  // ---- Nổ xác
  makeBlast() {
    const obj = new THREE.Group(), u = this.uniforms('uT', 'uSeed'), gm = gibMaterial();
    const splat = this.flat(u, FS_SPLAT);
    const crown = this.mesh(this.crownGeo ??= new THREE.CylinderGeometry(1, 0.42, 1, 56, 1, true).translate(0, 0.5, 0),
      fxMaterial(u, 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', FS_CROWN), 3);
    const blob = this.mesh(this.blobGeo ??= new THREE.IcosahedronGeometry(1, 8), fxMaterial(u, VS_BLOB, FS_BLOB), 2, true);
    blob.position.y = 0.35;
    const gibs = this.mesh(this.gibGeo ??= gibGeometry(), gm, 0, true);
    const bm = soften(makeMaterial(0x7a1010)), bloom = new THREE.Mesh(this.bloomGeo ??= bloomGeometry(), bm);
    bloom.castShadow = true;
    obj.add(splat, crown, blob, gibs, bloom);
    return { obj, u, splat, crown, blob, gibs, bloom, bu: bm.userData.u, gu: gm.userData.u, r: 1, burst: false, force: false };
  }

  /** `force`: nổ mạnh của chiêu Nổ Xác, thêm lồng ngực bung và màn máu cao; chỗ khác mượn vụ nổ thì để nhỏ. */
  corpseBlast(x, z, { radius = 3.5, force = false } = {}) {
    const o = this.spawn(this.blasts, x, z, BLAST_END);
    Object.assign(o, { r: radius, force, burst: false });
    o.splat.scale.set(radius, 1, radius);
    o.gu.uR.value = radius;
    o.gibs.rotation.y = o.bloom.rotation.y = Math.random() * TAU;
    this.stepBlast(o);
  }

  stepBlast(o) {
    const { r, u } = o, t = o.t - SWELL, { x, z } = o.obj.position;
    u.uT.value = o.t;
    o.blob.visible = t < 0;
    o.gibs.visible = o.crown.visible = t >= 0;
    o.gu.uT.value = Math.max(0, t);
    const g = 1 - Math.exp(-Math.max(0, t) * 9);
    const wide = r * (0.15 + (o.force ? 0.78 : 0.6) * g);
    o.crown.scale.set(wide, r * (o.force ? 0.9 : 0.62) * g + 0.01, wide);
    o.bloom.visible = o.force && t >= 0 && t < 1;
    if (o.bloom.visible) {
      const pop = clamp01(t / 0.1), k = (pop + 0.22 * Math.sin(pop * Math.PI)) * r * 0.4, sink = clamp01((t - 0.5) / 0.5);
      o.bloom.scale.set(k, k * (1 - 0.45 * sink), k);
      o.bu.uDissolve.value = sink;
    }
    if (t >= 0 && !o.burst) {
      o.burst = true;
      const p = Object.assign(this.grain(GORE), { x, y: 0.5, z, count: o.force ? 90 : 60, speed: r * 2.6, up: o.force ? 6 : 4.2, radius: 0.35, life: 0.85, size: o.force ? 0.22 : 0.16 });
      this.particles.emit(p);
      Object.assign(p, HAZE, { count: 14, speed: r * 1.5, spread: 0.95, up: 1.2, drag: 2.4, size: r * 0.24, life: 0.75, radius: 0.4 });
      this.particles.emit(p);
    }
    return o.t >= o.dur;
  }

  // ---- Vũng thối
  makeRot() {
    const u = this.uniforms('uT', 'uDur', 'uR', 'uSeed'), obj = new THREE.Group();
    obj.add(this.flat(u, FS_ROT));
    return { obj, u };
  }

  rot(x, z, { radius = 3, duration = 3 } = {}) {
    const o = this.spawn(this.rots, x, z, duration);
    o.obj.scale.set(radius, 1, radius);
    o.u.uR.value = radius; o.u.uDur.value = duration;
    this.stepRot(o, 0);
  }

  stepRot(o, dt) {
    const r = o.u.uR.value, { x, z } = o.obj.position, p = this.p;
    o.u.uT.value = o.t;
    if (o.t < o.dur) {
      for (let n = this.drops(o, dt, r * 7); n > 0; n--) {
        this.grain(Math.random() < 0.35 ? FUME : SPIT);
        p.x = x; p.z = z; p.count = 1; p.radius = r * 0.8;
        this.particles.emit(p);
      }
    }
    return o.t >= o.dur + 0.5;
  }

  // ---- Tua thịt
  makeTendrils() {
    if (!this.tendrilGeo) {
      const pos = [], root = [], idx = [], N = 26, S = 8;
      for (let i = 0; i < TENDRILS; i++) {
        const f = (n) => { const s = Math.sin(i * 57.1 + n * 23.9) * 7919.7; return s - Math.floor(s); };
        const a = (i / TENDRILS) * TAU + f(1) * 0.3, d = i % 3 ? 0.72 + 0.2 * f(2) : 0.36 + 0.14 * f(2), delay = 0.09 * f(3), seed = f(4);
        for (let j = 0; j <= N; j++) for (let s = 0; s <= S; s++) {
          const v = pos.length / 3;
          pos.push(j / N, (s / S) * TAU, 0); root.push(a, d, delay, seed);
          if (j < N && s < S) idx.push(v, v + 1, v + S + 1, v + 1, v + S + 2, v + S + 1);
        }
      }
      this.tendrilGeo = new THREE.BufferGeometry().setIndex(idx);
      this.tendrilGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      this.tendrilGeo.setAttribute('aRoot', new THREE.Float32BufferAttribute(root, 4));
    }
    const u = this.uniforms('uK', 'uR', 'uSeed'), obj = new THREE.Group();
    const maw = this.flat(u, FS_MAW), arms = this.mesh(this.tendrilGeo, fxMaterial(u, VS_TENDRIL, FS_TENDRIL), 2, true);
    obj.add(maw, arms);
    return { obj, u, maw, hit: false };
  }

  tendrils(x, z, { radius = 7, duration = 1 } = {}) {
    const o = this.spawn(this.grabs, x, z, duration);
    o.maw.scale.set(radius, 1, radius);
    o.u.uR.value = radius; o.hit = false;
    this.particles.emit({ ...GORE, x, y: 0.1, z, count: 60, speed: 1.6, up: 3.6, radius: radius * 0.85, life: 0.8 });
    this.stepTendrils(o);
  }

  stepTendrils(o) {
    const k = o.u.uK.value = clamp01(o.t / o.dur), { x, z } = o.obj.position;
    if (k > 0.34 && !o.hit) { // các ngọn cùng đập xuống tâm
      o.hit = true;
      this.particles.emit(Object.assign(this.grain(GORE), { x, y: 0.4, z, count: 40, speed: 5, up: 3.5, radius: 0.5, size: 0.15, life: 0.7 }));
    }
    return k >= 1;
  }

  // ---- Sương máu
  makeMist() {
    if (!this.mistGeo) {
      const k = [], puff = [];
      for (let i = 0; i < PUFFS; i++) {
        const f = (n) => (i * n) % 1, at = [i * 2.39996, 0.42 + 0.5 * f(0.618), f(0.382) ** 1.5, f(0.755)]; // chừa giữa để còn thấy người
        for (const [x, y] of [[-1, -1], [1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]]) { k.push(x, y, 0); puff.push(...at); }
      }
      this.mistGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(k, 3)).setAttribute('aPuff', new THREE.Float32BufferAttribute(puff, 4));
    }
    const u = this.uniforms('uK', 'uR');
    const obj = new THREE.Group(), damp = this.flat(u, FS_DAMP), fog = this.mesh(this.mistGeo, fxMaterial(u, VS_MIST, FS_MIST), 3), wu = { ...this.uniforms('uK', 'uYaw'), uLag: { value: new THREE.Vector2() } };
    delete wu.uCalm; // bóng người chơi không mờ theo đám đông
    const wraith = this.mesh(this.wraithGeo ??= wraithGeometry(), fxMaterial(wu, VS_WRAITH, FS_WRAITH, THREE.FrontSide), 4);
    fog.frustumCulled = false; // cụm khói đặt trong shader
    obj.add(damp, fog, wraith);
    return { obj, u, damp, wraith, wu, rig: null, target: null, valid: null, r: 1, out: 0 };
  }

  mist(target, { radius = 3, duration = 2.5, valid = null } = {}) {
    const o = this.spawn(this.mists, target.x, target.z, duration);
    Object.assign(o, { target, valid, r: radius, out: 0, rig: target.rig?.parts && target.rig.wanted ? target.rig : null });
    o.damp.scale.set(radius * 1.1, 1, radius * 1.1);
    o.u.uR.value = radius;
    o.wu.uLag.value.set(0, 0);
    this.stepMist(o, 0);
  }

  stepMist(o, dt) {
    const { target: a, r, obj } = o, p = this.p;
    if (o.out > 0 || o.t >= o.dur || (o.valid && !o.valid())) o.out += dt;
    const lag = o.wu.uLag.value, ease = Math.min(1, dt * 7);
    // Đuôi sương kéo ngược hướng vừa đi.
    if (dt > 0) lag.set(lag.x + (Math.max(-1.1, Math.min(1.1, (obj.position.x - a.x) / dt * 0.16)) - lag.x) * ease, lag.y + (Math.max(-1.1, Math.min(1.1, (obj.position.z - a.z) / dt * 0.16)) - lag.y) * ease);
    obj.position.x = a.x; obj.position.z = a.z;
    const k = o.u.uK.value = o.wu.uK.value = clamp01(o.t / 0.18) * (1 - clamp01(o.out / 0.25));
    o.wu.uYaw.value = a.yaw ?? 0;
    // Thay đồ giữa chừng sẽ bật áo lại nên ẩn mỗi khung. Đang là Huyết Quỷ thì giữ nguyên thân quỷ trong sương.
    const melt = o.rig && !a.demon;
    o.wraith.visible = Boolean(melt);
    if (melt && k > 0.45) for (const part of Object.values(o.rig.parts)) part.visible = false;
    else this.gather(o);
    if (o.out >= 0.25) { o.target = o.valid = null; return true; }
    if (o.out > 0) return false;
    for (let n = this.drops(o, dt, r * 13); n > 0; n--) {
      // Cuộn theo vòng xoáy, thỉnh thoảng nhỏ giọt.
      const t = Math.random() * TAU, d = r * (0.55 + 0.4 * Math.random()), c = Math.cos(t), s = Math.sin(t), drip = Math.random() < 0.3;
      Object.assign(p, drip ? GORE : HAZE);
      p.x = a.x + c * d; p.y = drip ? 0.9 : 0.35; p.z = a.z + s * d; p.count = 1;
      p.dir[0] = s; p.dir[1] = 0.1; p.dir[2] = -c;
      p.speed = drip ? 1.2 : 3; p.up = drip ? 0.5 : 0.7; p.radius = 0.1;
      if (drip) { p.size = 0.1; p.life = 0.5; }
      this.particles.emit(p);
    }
    return false;
  }

  // Tụ sương lại thành người, trả đúng đồ đang mặc.
  gather({ rig }) {
    if (!rig || rig.parts.body.visible) return;
    rig.parts.body.visible = true;
    rig.setOutfit(rig.wanted);
  }

  // ---- Huyết Quỷ: đôi cánh thịt mọc sau lưng và vũng máu sôi, theo người tới khi `valid()` trả false
  makeFiend() {
    const obj = new THREE.Group(), u = this.uniforms('uK', 'uSeed'), pool = this.flat(u, FS_POOL), back = new THREE.Group(), wings = [];
    const m = makeMaterial(0xff1a0a), mu = m.userData.u;
    mu.uTime = this.uTime;
    mu.uTint.value = 1;
    const su = { uTime: this.uTime, uColor: { value: new THREE.Color(0xc01c34).multiplyScalar(1.5) }, uFade: { value: 1 }, uDense: { value: 1 } }, skin = skinMaterial(su);
    this.wingGeo ??= wingBones(mat(0xa8493a, 0, 0.4), mat(0xd8bf94, 0, 0.5));
    this.skinGeo ??= wingSkin();
    for (let i = 0; i < 2; i++) {
      const w = new THREE.Mesh(this.wingGeo, m), film = new THREE.Mesh(this.skinGeo, skin);
      w.frustumCulled = film.frustumCulled = false;
      w.castShadow = true;
      film.renderOrder = 2;
      w.add(film);
      wings.push(w);
    }
    pool.scale.set(2.6, 1, 2.6);
    back.add(...wings);
    obj.add(pool, back);
    const hide = makeMaterial(0xff4a1a), hu = hide.userData.u, flesh = Object.entries(this.fleshGeos ??= fiendParts()).map(([bone, geo]) => {
      const mesh = new THREE.Mesh(geo, hide);
      mesh.castShadow = true;
      mesh.matrixAutoUpdate = mesh.frustumCulled = false;
      mesh.name = bone;
      return mesh;
    });
    hu.uTime = this.uTime;
    hu.uTint.value = 0.5;
    return { obj, u, back, wings, su, flesh, hu, rig: null, target: null, valid: null, out: 0 };
  }

  fiend(target, { valid = null } = {}) {
    const o = this.spawn(this.fiends, target.x, target.z, Infinity);
    Object.assign(o, { target, valid, out: 0 });
    if (target.rig?.skeleton && target.rig.wanted) this.graft(o, target.rig);
    this.stepFiend(o, 0);
  }

  // Khoác thân quỷ lên khung xương. Khối dựng theo tư thế nghỉ nên nhân ma trận nghịch của xương là vào đúng chỗ.
  graft(o, rig) {
    const { bones, boneInverses } = rig.skeleton;
    for (const mesh of o.flesh) {
      const i = bones.findIndex((b) => b.name === mesh.name);
      if (i < 0) continue;
      mesh.matrix.copy(boneInverses[i]);
      bones[i].add(mesh);
    }
    o.rig = rig;
  }

  // Lột thân quỷ, trả lại áo và vũ khí đang mặc.
  shed(o) {
    if (!o.rig) return;
    for (const mesh of o.flesh) mesh.removeFromParent();
    o.rig.setOutfit(o.rig.wanted);
    o.rig = null;
  }

  stepFiend(o, dt) {
    const { target: a, back, wings, obj } = o, p = this.p;
    if (o.out > 0 || (o.valid && !o.valid())) o.out += dt;
    const grown = 1 - (1 - clamp01(o.t / 0.45)) ** 3, k = grown * (1 - clamp01(o.out / 0.3));
    if (o.out >= 0.3) {
      this.shed(o);
      o.target = o.valid = null;
      return true;
    }
    // Thay đồ giữa chừng sẽ bật áo lại nên ẩn mỗi khung.
    if (o.rig) for (const name in o.rig.parts) if (name !== 'body') o.rig.parts[name].visible = false;
    o.hu.uDissolve.value = 1 - k;
    obj.position.set(a.x, a.y ?? 0, a.z);
    o.u.uK.value = k;
    o.su.uFade.value = k * 0.82; // màng hơi trong để thấy vùng báo đòn bên dưới
    // Quạt chậm khi đứng, xòe hẳn lúc ra đòn.
    const swing = a.act ? 0.5 : 0, flap = Math.sin(o.t * (a.act ? 9 : 3.6));
    back.rotation.y = a.yaw ?? 0;
    back.position.set(0, 1.75, 0);
    for (let i = 0; i < 2; i++) {
      const w = wings[i], side = i ? -1 : 1, size = 0.7 * Math.max(k, 0.001);
      w.position.set(side * 0.16, 0.25, -0.32);
      w.rotation.set(-0.95, side * (0.3 - swing * 0.25), side * (0.25 + flap * 0.16)); // màng rủ xuống sau lưng để nhìn từ trên vẫn thấy cả đôi
      w.scale.set(side * size, size, size);
    }
    if (o.out > 0) return false;
    for (let n = this.drops(o, dt, 34); n > 0; n--) {
      const t = Math.random() * TAU, d = 0.4 + Math.random() * 1.6, haze = Math.random() < 0.4;
      this.grain(haze ? HAZE : GORE);
      p.x = a.x + Math.cos(t) * d; p.y = haze ? 0.2 : 1.6; p.z = a.z + Math.sin(t) * d;
      p.count = 1; p.speed = 0.6; p.up = haze ? 1.8 : 0.4; p.radius = 0.1;
      this.particles.emit(p);
    }
    return false;
  }

  // ---- Sóng máu
  makeWave() {
    if (!this.waveGeo) {
      const v = new THREE.Vector2();
      this.waveGeo = surf(72, 30, (s, t) => { PROFILE.getPoint(t, v); return [s - 0.5, Math.max(0, v.y), v.x]; });
      const uv = [];
      for (let j = 0; j <= 30; j++) for (let i = 0; i <= 72; i++) uv.push(i / 72, j / 30);
      this.waveGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    }
    const u = this.uniforms('uW', 'uLen', 'uFront', 'uH', 'uFade', 'uSeed'), obj = new THREE.Group();
    const track = this.flat(u, FS_TRACK), wall = this.mesh(this.waveGeo, fxMaterial(u, VS_WAVE, FS_WAVE), 2, true);
    obj.add(track, wall);
    return { obj, u, track, wall };
  }

  // Bắt đầu ở (x, z), chạy theo yaw như vùng đòn 'line'; mũi sóng đi đều, chạm `length` đúng lúc hết `duration`.
  wave(x, z, yaw, { width = 8, length = 14, duration = 0.8 } = {}) {
    const o = this.spawn(this.waves, x, z, duration), { u } = o;
    o.obj.rotation.y = yaw;
    u.uW.value = width; u.uLen.value = length;
    o.track.scale.set(width / 2, 1, length / 2);
    o.track.position.z = length / 2;
    this.stepWave(o, 0);
  }

  stepWave(o, dt) {
    const { u, obj } = o, k = clamp01(o.t / o.dur), over = Math.max(0, o.t - o.dur), w = u.uW.value;
    const front = u.uFront.value = k * u.uLen.value;
    u.uH.value = clamp01(o.t / 0.14) * (1 - clamp01(over / WAVE_OUT)) ** 1.5;
    u.uFade.value = 1 - clamp01(over / 0.9);
    o.wall.visible = over < WAVE_OUT;
    if (!over) {
      const p = this.p, sin = Math.sin(obj.rotation.y), cos = Math.cos(obj.rotation.y);
      for (let n = this.drops(o, dt, w * 45); n > 0; n--) {
        const s = (Math.random() - 0.5) * w * 0.94, f = Math.max(0, front - 0.3), haze = Math.random() < 0.15;
        Object.assign(p, haze ? HAZE : GORE);
        p.x = obj.position.x + cos * s + sin * f; p.z = obj.position.z - sin * s + cos * f; p.y = haze ? 0.4 : 1.3;
        p.dir[0] = sin; p.dir[1] = 0.35; p.dir[2] = cos;
        p.count = 1; p.speed = 6; p.spread = 0.3; p.up = haze ? 0.6 : 2.8; if (!haze) p.size = 0.2; p.radius = 0.1;
        this.particles.emit(p);
      }
    }
    return over >= 0.9;
  }

  // ---- Lưỡi hái ném: chạy theo `target` do chiêu lái, tan khi `valid()` thôi đúng
  makeSickle() {
    const obj = new THREE.Group(), u = this.uniforms('uSpin', 'uFade', 'uSeed'), m = soften(makeMaterial(0xa02038));
    m.userData.u.uTime = this.uTime;
    m.userData.u.uTint.value = 0.6;
    const whirl = this.flat(u, FS_WHIRL), body = new THREE.Mesh(this.sickleGeo ??= sickleGeometry(), m);
    whirl.position.y = 0.95;
    whirl.renderOrder = 3;
    body.position.y = 1;
    body.castShadow = true;
    obj.add(whirl, body);
    return { obj, u, whirl, body, mu: m.userData.u, target: null, valid: null, out: 0 };
  }

  sickle(target, { radius = 1.9, valid = null } = {}) {
    const o = this.spawn(this.sickles, target.x, target.z, Infinity);
    Object.assign(o, { target, valid, out: 0 });
    o.whirl.scale.setScalar(radius * 1.35);
    o.body.scale.setScalar((radius / 1.85) * 1.35); // to hơn vùng trúng để giữa bầy vẫn thấy lưỡi
    this.stepSickle(o, 0);
  }

  stepSickle(o, dt) {
    const { obj, target: a, u, body } = o, { x, z } = obj.position;
    if (o.out > 0 || (o.valid && !o.valid())) o.out += dt;
    const out = clamp01(o.out / 0.16), spin = o.t * 17;
    obj.position.set(a.x, 0, a.z);
    body.rotation.y = spin;
    u.uSpin.value = spin + 1.3; // vệt bắt đầu từ mũi lưỡi
    u.uFade.value = clamp01(o.t / 0.08) * (1 - out);
    o.mu.uDissolve.value = out;
    if (out >= 1) { o.target = o.valid = null; return true; }
    for (let n = this.drops(o, dt, 70); n > 0; n--) {
      const p = this.grain(Math.random() < 0.25 ? HAZE : GORE), back = Math.random(), t = Math.random() * TAU;
      p.x = a.x + (x - a.x) * back + Math.sin(t) * 1.3; p.z = a.z + (z - a.z) * back + Math.cos(t) * 1.3; p.y = 0.9;
      p.dir[0] = Math.cos(t); p.dir[2] = -Math.sin(t); p.count = 1; p.speed = 4; p.up = 0.8; p.radius = 0.1;
      this.particles.emit(p);
    }
    return false;
  }

  // ---- Mạch máu của Hút Máu: nối nạn nhân với người, cả hai đầu đều chạy theo
  makeVein() {
    if (!this.veinGeo) {
      const pos = [], idx = [];
      for (let lane = 0; lane < 2; lane++) for (let i = 0; i <= VEIN_N; i++) for (let j = 0; j <= VEIN_S; j++) {
        const v = pos.length / 3;
        pos.push(i / VEIN_N, (j / VEIN_S) * TAU, lane);
        if (i < VEIN_N && j < VEIN_S) idx.push(v, v + 1, v + VEIN_S + 1, v + 1, v + VEIN_S + 2, v + VEIN_S + 1);
      }
      this.veinGeo = new THREE.BufferGeometry().setIndex(idx).setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    }
    const u = Object.assign(this.uniforms('uGrow', 'uGone', 'uSeed'), { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() } });
    return { obj: this.mesh(this.veinGeo, fxMaterial(u, VS_VEIN, FS_VEIN), 2, true), u, target: null, valid: null, from: null };
  }

  vein(from, target, { duration = 1.1 } = {}) {
    const o = this.spawn(this.veins, 0, 0, duration); // đỉnh tính thẳng trong toạ độ thế giới
    Object.assign(o, { from, target });
    this.stepVein(o, 0);
  }

  stepVein(o, dt) {
    const { u, from: a, target: b } = o, left = o.dur - o.t;
    u.uFrom.value.set(a.x, (a.y ?? 0) + 1, a.z);
    u.uTo.value.set(b.x, (b.y ?? 0) + 1.25, b.z);
    u.uGrow.value = Math.max(0.02, clamp01(o.t / 0.14));
    u.uGone.value = clamp01(1 - left / 0.2) * 0.98;
    for (let n = this.drops(o, dt, 26); n > 0; n--) {
      const k = Math.random(), p = this.grain(GORE);
      p.x = a.x + (b.x - a.x) * k; p.z = a.z + (b.z - a.z) * k; p.y = 1.3; p.count = 1; p.speed = 0.4; p.up = 0; p.radius = 0.15;
      this.particles.emit(p);
    }
    if (left > 0) return false;
    o.from = o.target = null;
    return true;
  }

  update(dt, time) {
    this.uTime.value = time;
    for (const pool of this.kinds) {
      note(pool.active.length);
      for (let i = pool.active.length - 1; i >= 0; i--) {
        const o = pool.active[i];
        o.t += dt;
        if (pool.step.call(this, o, dt)) { o.obj.visible = false; pool.release(o); }
      }
    }
  }

  // Đổi vùng: hiệu ứng dở dang không được theo sang.
  clear() {
    for (const pool of this.kinds) {
      while (pool.active.length) {
        const o = pool.active[pool.active.length - 1];
        o.obj.visible = false;
        if (o.flesh) this.shed(o);
        if (o.wraith) this.gather(o);
        if (o.from) o.from = null;
        o.target = o.valid = null;
        pool.release(o);
      }
    }
  }
}
