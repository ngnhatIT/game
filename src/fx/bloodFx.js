import * as THREE from 'three';
import { Pool } from '../core/pool.js';
import { NOISE, fxMaterial } from './particles.js';
import { CALM, note, soften } from './calm.js';
import { skinMaterial, wingBones, wingSkin } from './wings.js';
import { Kit, blade, makeMaterial, mat, rock, surf, tube } from '../entities/models/kit.js';

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

const VS_FLAT = 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

// Thịt ướt: tán xạ mềm, mép ửng đỏ, bóng loáng hẹp. Tự chiếu sáng vì shader hiệu ứng không nhận đèn.
const WET = /* glsl */`
  vec3 wet(vec3 N, vec3 W, vec3 base, float gloss){
    vec3 V=normalize(cameraPosition-W), L=normalize(vec3(.55,.8,-.25)); N=faceforward(N,-V,N);
    float d=dot(N,L)*.5+.5, s=max(dot(N,normalize(L+V)),0.), rim=pow(1.-max(dot(N,V),0.),2.5);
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
    float k=clamp((uT-${SWELL})/.5,0.,1.);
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
    const from = k.sway.length, s = 0.08 + 0.09 * f(1);
    if (i % 3 === 2) k.add(tube([[-0.24, 0, 0.09], [-0.08, 0, -0.05], [0.1, 0, -0.04], [0.24, 0, 0.09]], [0.036, 0.04, 0.032, 0.008], 5, 6), bone, [0, 0, 0], [0, 0, 0], 0.8 + 0.5 * f(2));
    else k.add(rock(1), i % 4 ? meat : fat, [0, 0, 0], [f(3) * 6, f(4) * 6, 0], [s * (1.1 + 1.6 * f(9)), s * (0.5 + 0.5 * f(10)), s * 1.15], true);
    const a = (i / GIBS) * TAU + f(5) * 0.5, out = 0.3 + 0.6 * f(6);
    for (let v = from; v < k.sway.length; v++) fly.push(Math.cos(a) * out, 3.2 + 4.2 * f(7), Math.sin(a) * out, 0.5 + f(8));
  }
  return k.build().setAttribute('aFly', new THREE.Float32BufferAttribute(fly, 4));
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
      float pop=(ph-.8)/.2, w=length(e)/.27; c+=vec3(.13,.12,.03)*exp(-pow((w-.7-pop*.6)*9.,2.))*(1.-live)*(1.-pop)*on;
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
    float w=(.23-.15*position.x)*(1.+.2*sin(position.x*34.+seed*9.))*smoothstep(.08,.6,grow-drag)*(.8+.5*seed)*sqrt(max(1.-position.x*position.x*.94,0.));
    vN=S*cos(position.y)+B*sin(position.y); vW=(modelMatrix*vec4(P+vN*w,1.)).xyz; vUv2=vec2(position.x,position.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
  }`;
const FS_TENDRIL = /* glsl */`${WET}
  uniform float uTime; varying vec3 vN, vW; varying vec2 vUv2;
  void main(){
    float n=fbm(vec2(vUv2.x*16.,sin(vUv2.y)*1.6)), band=.5+.5*sin(vUv2.x*60.+n*5.);
    vec3 base=mix(vec3(.12,.008,.012),vec3(.42,.055,.05),smoothstep(.3,.75,n)*.7+band*.2);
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
    float hole=smoothstep(.24*open,.05,r+(vn(dir*4.+uTime)-.5)*.07);
    float edge=exp(-pow((r-.965)*45.,2.))*open*(.55+.45*vn(dir*14.-uTime));
    vec3 c=vec3(.075,.003,.003)*streak+vec3(.5,.03,.014)*edge*.5+vec3(.12,.005,.004)*exp(-pow((r-.17*open)*30.,2.))*open;
    gl_FragColor=vec4(c,max(max(streak*.8,hole*.92),edge*.4))*end;
  }`;

// ---- Sương máu: các lớp xoáy chồng nhau thành khối
const LAYERS = 10;
const VS_MIST = /* glsl */`
  varying vec2 vP; varying float vL;
  void main(){ vP=position.xz; vL=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*(1.-vL*.14),.06+vL*1.5,position.z*(1.-vL*.14),1.); }`;
const FS_MIST = /* glsl */`
  uniform float uTime, uK; varying vec2 vP; varying float vL;
  void main(){
    float r=length(vP); if (r>1.) discard;
    // Xoáy vi sai: trong quay nhanh hơn ngoài, nên khói cuộn thành dải.
    float w=uTime*(1.5-vL*.4)+2.6*log(r+.12), s=sin(w), c=cos(w); vec2 q=mat2(c,-s,s,c)*vP;
    float n=fbm(q*2.7+vL*.5+vec2(0.,uTime*.25)), f=fbm(q*6.1-vL*.9+uTime*.3), lump=n*.72+f*.34, cut=.36+.36*vL;
    float d=smoothstep(cut,cut+.13,lump+.1*r);
    float shape=smoothstep(1.,.84,r+(f-.5)*.16)*mix(smoothstep(.08,.62,r),1.,.22); // thưa ở giữa để còn thấy người
    float a=d*shape*uK*.42;
    vec3 col=mix(vec3(.012,.001,.002),vec3(.21,.011,.013),clamp(vL*1.1+(f-.5)*1.1,0.,1.));
    float rim=vL<.01?exp(-pow((r-.955)*34.,2.))*(.4+.8*n)*uK:0.;
    gl_FragColor=vec4(col*a+vec3(.3,.014,.01)*rim*.5,a+rim*.3*(1.-a));
  }`;

// ---- Sóng máu
const WAVE_H = 1.75, WAVE_OUT = 0.45;
// Mặt cắt sóng đang đổ: [tới trước, cao]; z = 0 là mũi sóng, đúng mép vùng trúng đòn.
const PROFILE = new THREE.SplineCurve([[-2.7, 0], [-1.9, 0.3], [-1.15, 0.78], [-0.6, 1], [-0.14, 0.95], [0, 0.72], [-0.12, 0.6], [-0.4, 0.55], [-0.52, 0.3], [-0.38, 0.08], [-0.08, 0]].map((p) => new THREE.Vector2(...p)));
const VS_WAVE = /* glsl */`${NOISE}
  uniform float uW, uFront, uH, uTime, uSeed; varying vec3 vN, vW; varying vec4 vI;
  float crest(float x){ return .72+.5*vn(vec2(x*.9+uSeed,uTime*2.2))+.75*pow(vn(vec2(x*3.4-uSeed,uTime*4.)),3.); }
  void main(){
    float x=position.x*uW, e=1.-pow(abs(position.x)*2.,5.), h=crest(x)*uH*e, lag=vn(vec2(x*.8,uSeed+uTime*1.5))*.4*step(.01,position.y);
    lag+=smoothstep(.6,.95,position.y)*.75*(1.-vn(vec2(x*3.+uSeed,uTime*3.))); // ngọn sóng vươn ra thành ngón, không vượt mũi
    float slope=(crest(x+.1)-crest(x-.1))*5.*uH*e;
    float z=max(position.z*mix(.55,1.,uH)-lag+uFront,0.);
    vN=normalize(mat3(modelMatrix)*vec3(-slope*position.y*${WAVE_H}*normal.y,normal.y,normal.z*max(h,.3)));
    vec4 w=modelMatrix*vec4(x,.05+position.y*h*${WAVE_H},z,1.);
    vW=w.xyz; vI=vec4(x,uv.y,position.y*h,uFront);
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;
const FS_WAVE = /* glsl */`${WET}
  uniform float uTime, uSeed, uH; varying vec3 vN, vW; varying vec4 vI;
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
    if (a<.35 || vI.z<.02+.14*n2 || n2<.46*smoothstep(.7,1.25,vI.z)) discard;
    gl_FragColor=vec4(c,1.);
  }`;
const FS_TRACK = /* glsl */`
  uniform float uW, uLen, uFront, uFade, uSeed; varying vec2 vP;
  void main(){
    vec2 p=vec2(vP.x*uW*.5,(vP.y*.5+.5)*uLen); float back=uFront-.35-p.y-.5*vn(vec2(p.x*1.7,uSeed)); if (back<0.) discard;
    float n=fbm(vec2(p.x*1.7,p.y*.45)+uSeed), n2=fbm(p*2.6+uSeed);
    float edge=smoothstep(0.,.35,uW*.5-abs(p.x)-(n2-.35)*.5)*smoothstep(0.,.5,p.y+n2*.4);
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
    vec3 c=mix(vec3(.03,.001,.002),vec3(.12,.004,.004),n)+vec3(.55,.03,.012)*vein*(.6+.4*sin(uTime*5.+r*9.))*smoothstep(.95,.2,r);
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
    float edge=exp(-pow((r-.93)*30.,2.))*pow(max(1.-lag,0.),2.2);
    gl_FragColor=vec4((vec3(.75,.015,.025)*body+vec3(2.1,.07,.06)*edge)*uFade, body*.6*uFade);
  }`;

// Hái nằm ngang, quay quanh giữa cán: cán xương dọc Z, lưỡi cong sang +X.
function sickleGeometry() {
  const k = new Kit(), shaft = mat(0xc9b48c, 0, 0.6), clot = mat(0x7a0c12, 0.1, 0.25), edge = mat(0xa01018, 0.2, 0.2, 0.9);
  k.add(tube([[0, 0, -1.15], [0.07, 0, -0.3], [-0.05, 0, 0.45], [0, 0, 1.05]], [0.05, 0.075, 0.07, 0.09], 7, 16), shaft);
  k.add(blade([[-0.35, 1.0], [0.3, 1.32], [1.05, 1.1], [1.75, 0.2]], [[-0.2, 0.82], [0.35, 0.9], [0.95, 0.68], [1.75, 0.2]], 0.07, 18), edge, [0, 0, 0], [0, 0, -Math.PI / 2]);
  k.add(tube([[-0.1, 0, 0.72], [0.12, 0.05, 0.95], [-0.12, 0, 1.12]], [0.05, 0.15, 0.04], 6, 8), clot);
  k.add(tube([[0, 0, -1.1], [0.12, 0, -1.35], [0.02, 0, -1.6]], [0.07, 0.05, 0.003], 5, 6), clot);
  return k.build();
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
    obj.add(splat, crown, blob, gibs);
    return { obj, u, splat, crown, blob, gibs, gu: gm.userData.u, r: 1, burst: false };
  }

  corpseBlast(x, z, { radius = 3.5 } = {}) {
    const o = this.spawn(this.blasts, x, z, BLAST_END);
    o.r = radius; o.burst = false;
    o.splat.scale.set(radius, 1, radius);
    o.gu.uR.value = radius;
    o.gibs.rotation.y = Math.random() * TAU;
    this.stepBlast(o);
  }

  stepBlast(o) {
    const { r, u } = o, t = o.t - SWELL, { x, z } = o.obj.position;
    u.uT.value = o.t;
    o.blob.visible = t < 0;
    o.gibs.visible = o.crown.visible = t >= 0;
    o.gu.uT.value = Math.max(0, t);
    const g = 1 - Math.exp(-Math.max(0, t) * 9);
    o.crown.scale.set(r * (0.15 + 0.6 * g), r * 0.62 * g + 0.01, r * (0.15 + 0.6 * g));
    if (t >= 0 && !o.burst) {
      o.burst = true;
      const p = Object.assign(this.grain(GORE), { x, y: 0.5, z, count: 60, speed: r * 2.6, up: 4.2, radius: 0.35, life: 0.85, size: 0.16 });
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
      const k = [];
      for (let l = 0; l < LAYERS; l++) for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) k.push(x, l / (LAYERS - 1), z);
      this.mistGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(k, 3));
    }
    const u = this.uniforms('uK');
    return { obj: this.mesh(this.mistGeo, fxMaterial(u, VS_MIST, FS_MIST), 3), u, target: null, valid: null, r: 1, out: 0 };
  }

  mist(target, { radius = 3, duration = 2.5, valid = null } = {}) {
    const o = this.spawn(this.mists, target.x, target.z, duration);
    Object.assign(o, { target, valid, r: radius, out: 0 });
    o.obj.scale.set(radius, 1, radius);
    this.stepMist(o, 0);
  }

  stepMist(o, dt) {
    const { target: a, r, obj } = o, p = this.p;
    if (o.out > 0 || o.t >= o.dur || (o.valid && !o.valid())) o.out += dt;
    obj.position.x = a.x; obj.position.z = a.z;
    o.u.uK.value = clamp01(o.t / 0.18) * (1 - clamp01(o.out / 0.25));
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

  // ---- Huyết Quỷ: đôi cánh thịt mọc sau lưng và vũng máu sôi, theo người tới khi `valid()` trả false
  makeFiend() {
    const obj = new THREE.Group(), u = this.uniforms('uK', 'uSeed'), pool = this.flat(u, FS_POOL), back = new THREE.Group(), wings = [];
    const m = makeMaterial(0xff1a0a), mu = m.userData.u;
    mu.uTime = this.uTime;
    mu.uTint.value = 1;
    const su = { uTime: this.uTime, uColor: { value: new THREE.Color(0xff1408) }, uFade: { value: 1 }, uDense: { value: 1 } }, skin = skinMaterial(su);
    this.wingGeo ??= wingBones(mat(0x4a0d0e, 0, 0.35), mat(0x23080a, 0, 0.4));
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
    return { obj, u, back, wings, su, target: null, valid: null, out: 0 };
  }

  fiend(target, { valid = null } = {}) {
    const o = this.spawn(this.fiends, target.x, target.z, Infinity);
    Object.assign(o, { target, valid, out: 0 });
    this.stepFiend(o, 0);
  }

  stepFiend(o, dt) {
    const { target: a, back, wings, obj } = o, p = this.p;
    if (o.out > 0 || (o.valid && !o.valid())) o.out += dt;
    const grown = 1 - (1 - clamp01(o.t / 0.45)) ** 3, k = grown * (1 - clamp01(o.out / 0.3));
    if (o.out >= 0.3) {
      o.target = o.valid = null;
      return true;
    }
    obj.position.set(a.x, a.y ?? 0, a.z);
    o.u.uK.value = k;
    o.su.uFade.value = k;
    // Quạt chậm khi đứng, xòe hẳn lúc ra đòn.
    const swing = a.act ? 0.5 : 0, flap = Math.sin(o.t * (a.act ? 9 : 3.6));
    back.rotation.y = a.yaw ?? 0;
    back.position.set(0, 1.75, 0);
    for (let i = 0; i < 2; i++) {
      const w = wings[i], side = i ? -1 : 1, size = 0.6 * Math.max(k, 0.001);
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
    const obj = new THREE.Group(), u = this.uniforms('uSpin', 'uFade', 'uSeed'), m = makeMaterial(0xff1a24);
    m.userData.u.uTime = this.uTime;
    m.userData.u.uGlow.value = 1.2;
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
    o.whirl.scale.setScalar(radius);
    o.body.scale.setScalar(radius / 1.85);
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
        o.target = o.valid = null;
        pool.release(o);
      }
    }
  }
}
