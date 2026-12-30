// Tám hào quang của Thánh Kỵ Sĩ: mỗi cái một vật, một chuyển động và một mặt đất riêng.
// Vật mọc từ đất đứng yên tại chỗ: người đi tới đâu thì phía trước nhú lên, phía sau rụt xuống, không trượt theo chân.
import * as THREE from 'three';
import { CALM, soften } from '../../fx/calm.js';
import { fxMaterial } from '../../fx/particles.js';
import { Kit, ball, box, cyl, makeMaterial, mat, ring, surf, tube } from '../../entities/models/kit.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const back = (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2; // vọt quá rồi lắng lại
const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---- Mặt đất: vW là mét ngoài đời nên hoa văn không trượt theo người; r tính bằng mét từ người.
const GROUND = {
  pal_fire: /* glsl */`
    float n=fbm(vW*.9), cr=1.-abs(fbm(vW*1.3+4.)*2.-1.), pulse=.6+.4*sin(uTime*2.2-r*1.6+n*5.);
    float vein=smoothstep(.92,.995,cr)*pulse*smoothstep(.35,.7,n), bed=smoothstep(.45,.8,n)*in1;
    col=uColor*vein*.6*in1+vec3(1.,.42,.08)*bed*(.05+.07*pulse); al=in1*(.22+.4*bed); // đất cháy đen, than hồng trong kẽ`,
  pal_might: /* glsl */`
    float t=mod(a+uTime*.05,1.570796)-.785398; vec2 q=vec2(r*sin(t),r*cos(t)); // bốn thanh gươm khổng lồ khắc xuống đất, mũi chĩa ra bốn phía
    float n=fbm(vW*2.2), x=abs(q.x)+(n-.5)*.06, tip=uR*.86, w=.3*min(1.,max(0.,tip-q.y)*.9);
    float blade=smoothstep(.03,-.03,x-w)*step(2.15,q.y), rim=smoothstep(.07,.0,abs(x-w))*step(2.15,q.y)*step(q.y,tip), fuller=smoothstep(.06,.02,x)*step(2.15,q.y)*step(q.y,tip-1.2);
    float guard=smoothstep(.04,-.02,max(x-.78,abs(q.y-2.02-x*x*.25)-.1)), grip=smoothstep(.03,-.03,max(x-.09,abs(q.y-1.62)-.34)), knob=smoothstep(.03,-.03,length(vec2(q.x,q.y-1.2))-.16);
    float beat=fract(uTime*1.1), run=smoothstep(.9,0.,abs(q.y-1.2-beat*(uR+.6)))*(1.-beat*.6), gold=max(max(guard,grip),max(knob,max(rim,fuller*.6)));
    col=uColor*(gold*(.34+.3*n+run*.6)+blade*(.05+.1*n+run*.4))*in1; al=max(gold,blade)*(.34+.2*run)*in1;`,
  pal_freeze: /* glsl */`
    vec2 c=floor(vW*1.15), f=fract(vW*1.15); float d1=9., d2=9.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), q=g+vec2(h21(c+g),h21(c+g+7.7))-f; float d=dot(q,q); if(d<d1){d2=d1;d1=d;} else d2=min(d2,d); }
    float crack=smoothstep(.09,.0,sqrt(d2)-sqrt(d1)), fr=fbm(vW*3.4), rime=smoothstep(uR*.35,uR,r+fr*1.6);
    float glit=step(.985,h21(floor(vW*16.)))*(.5+.5*sin(uTime*5.+h21(floor(vW*16.)+3.)*40.));
    col=(uColor*(.05+.12*fr+crack*.32*rime)+vec3(.7,.9,1.)*(rime*fr*.2+glit*.5))*in1; al=in1*(.16+.34*rime*fr);`,
  pal_conviction: /* glsl */`
    float b=a-uTime*.35, two=abs(sin(b)); // hai luồng soi đối nhau quét chậm, bụi trôi trong luồng
    float beam=smoothstep(.9,.985,two)*smoothstep(.7,1.8,r), n=fbm(vec2(two*14.,r*.8-uTime*.5)), dust=fbm(vW*2.4-uTime*.3);
    col=uColor*beam*(.16+.55*n*dust+.12*exp(-r*.5))*in1*(1.15-r/uR*.6); al=beam*.3*in1*(.4+.6*n);`,
  pal_vigor: /* glsl */`
    float n=fbm(vW*1.1), s=a*2.+r*1.15-uTime*1.9, arc=pow(max(0.,.5+.5*sin(s)),26.)*smoothstep(.8,2.4,r)*smoothstep(.35,.75,fbm(vec2(a*3.-uTime,r*2.2)));
    float moss=smoothstep(.42,.75,n)*in1;
    col=(vec3(.75,.95,.6)*arc*.42+vec3(.05,.095,.02)*moss)*in1; al=in1*(moss*.5+arc*.12);`,
  pal_thorns: /* glsl */`
    float x1=1.-abs(fbm(vW*.8+2.)*2.-1.), x2=1.-abs(fbm(vW*1.05+11.)*2.-1.); // rễ bò chằng chịt
    float root=max(smoothstep(.87,.95,x1),smoothstep(.9,.97,x2)), lit=max(smoothstep(.955,.99,x1),smoothstep(.965,.995,x2));
    col=(vec3(.1,.062,.03)*root+uColor*lit*max(0.,.24+.16*sin(uTime*1.6-r*1.3)))*in1; al=root*.78*in1;`,
  pal_prayer: /* glsl */`
    float R=r/uR*7.; // hoa kính nhà thờ in xuống đất, xoay rất chậm
    float b=a+uTime*.06, p8=abs(fract(b/6.28318*8.)-.5)*2., p16=abs(fract(b/6.28318*16.+.5)-.5)*2.;
    float pet=1.4+2.1*sqrt(max(0.,1.-p8*p8)), pet2=4.1+1.7*sqrt(max(0.,1.-p16*p16));
    float in8=smoothstep(.06,-.06,R-pet), in16=smoothstep(.06,-.06,R-pet2)*(1.-in8);
    float lead=smoothstep(.1,.03,abs(R-pet))+smoothstep(.1,.03,abs(R-pet2))+smoothstep(.09,.03,abs(R-1.25))+smoothstep(.05,.015,(1.-p8)*R*.4)*in8*step(1.25,R)+smoothstep(.06,.02,(1.-p16)*R*.2)*in16;
    float n=.55+.6*fbm(vW*2.+uTime*.1), id=mod(floor(b/6.28318*8.),8.), id2=mod(floor(b/6.28318*16.+.5),16.); // cánh to tâm ở n+.5, cánh nhỏ tâm ở n; cánh vàng nằm giữa hai cánh to nên không bị cắt màu
    vec3 g1=mix(vec3(.12,.3,1.),vec3(.45,.75,1.),h21(vec2(id,3.))), g2=mix(vec3(.1,.22,.8),vec3(1.4,1.,.42),step(3.,mod(id2+1.,4.)));
    col=(g1*in8*.17+g2*in16*.1)*n*smoothstep(1.,1.3,R)*(.65+.35*fbm(vW*5.))+uColor*min(lead,1.)*.07; al=(in8+in16)*.2+min(lead,1.)*.3;
    col*=in1; al*=in1;`,
  pal_redeem: /* glsl */`
    float n=fbm(vW*.55+vec2(uTime*.12,0.)), pool=smoothstep(.5,.78,n), m=fbm(vW*2.2-vec2(0.,uTime*.4)); // vũng trăng loang, sương lững lờ
    col=uColor*(pool*.03+pool*m*m*.16)*in1; al=in1*pool*.06;`,
};
const groundShader = (body) => /* glsl */`
  uniform vec3 uColor; uniform vec2 uAt; uniform float uTime, uFade, uR; varying vec2 vP;
  void main(){
    float r=length(vP)*uR, a=atan(vP.y,vP.x), al=0.; vec2 vW=vP*uR+uAt; vec3 col=vec3(0.);
    float rag=fbm(vW*1.7)*1.1, in1=smoothstep(uR-.1,uR-1.3,r+rag*.7)*smoothstep(0.,1.4,uFade*(uR+1.4)-r); // mép rách, không thành vòng
    ${body}
    gl_FragColor=vec4(col,al)*uFade;
  }`;

// ---- Thẻ đứng xoay mặt về máy quay: lửa, hồn, lông vũ. aAt = chỗ và độ rõ; aSz = rộng, cao, nghiêng, hạt giống.
const VS_CARD = /* glsl */`
  attribute vec4 aAt, aSz; uniform float uRoot; varying vec2 vUv; varying float vA, vS;
  void main(){ vUv=uv; vA=aAt.w; vS=aSz.w; vec3 s=normalize(cross(vec3(0.,1.,0.),cameraPosition-aAt.xyz)), t=mix(normalize(cross(normalize(cameraPosition-aAt.xyz),s)),vec3(0.,1.,0.),uRoot);
    vec2 q=vec2(uv.x-.5,uv.y-.5*(1.-uRoot))*aSz.xy; float c=cos(aSz.z), n=sin(aSz.z); q=vec2(q.x*c-q.y*n,q.x*n+q.y*c);
    gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xyz+s*q.x+t*q.y,1.); }`;
const FS_TONGUE = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vA, vS;
  void main(){ // một cụm ba lưỡi lửa, chân phình, thân uốn, ngọn đứt thành mẩu
    float y=clamp(vUv.y,0.,1.), hot=0., all=0.;
    for (int i=0;i<3;i++){
      float f=float(i), h=(i==0?1.:.62-.1*f)*(.82+.18*sin(uTime*(5.+f)+vS*30.+f*2.)), q=y/h;
      float bend=(vn(vec2(q*1.7-uTime*2.4,vS*13.+f*5.))-.5)*1.1*q+sin(q*4.-uTime*6.+f*2.+vS*9.)*.09*q;
      float x=(vUv.x-.5)*2.4-(i==0?0.:(f*2.-3.)*.4)+bend, w=(.5-.07*f)*pow(max(0.,1.-q),.8)*(.8+.35*sin(q*5.+f-uTime*7.+vS*8.)*q);
      float n=fbm(vec2(x*3.,q*2.6-uTime*3.+f*7.+vS*5.)), b=smoothstep(w,w*.15,abs(x)+(n-.4)*.34*q)*step(q,1.)*smoothstep(.12,.62,n+.6-q*.85);
      all=max(all,b); hot=max(hot,b*smoothstep(w*.75,0.,abs(x))*smoothstep(.75,.05,q));
    }
    float foot=smoothstep(0.,.16,y+.1*(1.-abs(vUv.x-.5)*2.)); all*=foot; hot*=foot;
    vec3 c=mix(vec3(.9,.26,.02),uColor,smoothstep(.8,.05,y))*all*.72+vec3(1.,.74,.3)*hot*hot*.6;
    gl_FragColor=vec4(c,all*.42)*vA;
  }`;
const FS_SOUL = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vA, vS;
  void main(){ // bóng người trùm khăn chắp tay, tà áo tan thành sương
    float y=vUv.y, x=(vUv.x-.5)*2.; x+=sin(y*6.+uTime*1.8+vS*20.)*.16*(1.-y)*(1.-y);
    float robe=mix(.85,.46,smoothstep(.1,.6,y)), w=y<.62?robe:mix(.46,.12,smoothstep(.62,.76,y)), rag=fbm(vec2(x*4.+vS*9.,y*3.+uTime*.7));
    float body=smoothstep(w,w-.16,abs(x))*smoothstep(.0,.38,y+(rag-.5)*.5)*step(y,.8);
    vec2 h=vec2(x*.55,(y-.8)*2.); float hr=length(h*vec2(1.+max(0.,h.y)*3.2,.85)-vec2(0.,.03)), hood=smoothstep(.2,.17,hr), face=smoothstep(.125,.07,length((h+vec2(0.,.04))*vec2(1.2,.75)));
    float hands=smoothstep(.09,.03,length(vec2(x*.55*1.4,(y-.56)*1.1))), fold=.6+.4*sin(x*17.+rag*5.);
    float b=max(body*mix(.35,1.,y)*fold,hood), edge=body*smoothstep(w-.2,w-.04,abs(x))+smoothstep(.13,.18,hr)*hood;
    b*=1.-face*.75;
    float ha=length((h-vec2(0.,.31))*vec2(1.,3.2)), halo=smoothstep(.035,.0,abs(ha-.17)); // vầng thánh nghiêng trên đỉnh khăn
    gl_FragColor=vec4((uColor*(b*.62+edge*.55)+vec3(1.,.95,.8)*hands*.7+vec3(1.,.8,.4)*halo*.5)*vA,(b*.62+face*hood*.35)*vA);
  }`;
const FS_PLUME = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vA, vS;
  void main(){
    float y=vUv.y, x=(vUv.x-.5)*2.+(y-.5)*(y-.5)*.9-.1, w=.62*smoothstep(.06,.4,y)*sqrt(max(0.,1.-y*y*y*.96));
    float vane=smoothstep(w,w-.12,abs(x)), slit=smoothstep(.0,.06,abs(fract(y*7.-abs(x)*1.6+vS)-.5)-.04), quill=smoothstep(.07,.02,abs(x))*smoothstep(1.,.9,y);
    float b=vane*mix(.55,1.,slit);
    gl_FragColor=vec4((mix(vec3(.32,.42,.62),vec3(.95,.97,1.),b)*b*.62+vec3(1.,.9,.7)*quill*.5)*vA,max(b*.85,quill)*vA);
  }`;

// Dải gió: lụa mỏng cuốn từ chân lên quanh người.
const VS_WIND = /* glsl */`
  uniform float uTime, uFade; varying vec2 vUv; varying float vI;
  void main(){ float i=position.z, u=uv.x; vUv=uv; vI=i; float a=u*4.2+i*1.571-uTime*(2.6+.3*i), r=(1.1+1.3*u+.5*mod(i,2.))*mix(.3,1.,uFade);
    vec3 p=vec3(cos(a)*r,.12+u*(1.1+.35*mod(i,3.))+(uv.y-.5)*(.62-.2*u),sin(a)*r); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const FS_WIND = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade; varying vec2 vUv; varying float vI;
  void main(){ float v=abs(vUv.y-.5)*2., n=vn(vec2(vUv.x*5.+uTime*1.5+vI*9.,vUv.y*7.));
    float I=smoothstep(1.,.2,v)*smoothstep(0.,.25,vUv.x)*smoothstep(1.,.45,vUv.x)*smoothstep(.25,.8,n);
    gl_FragColor=vec4(mix(uColor,vec3(.9,1.,.8),.35)*I*.75,I*.4)*uFade; }`;

// ---- Vật thể
const GILT = mat(0xc9862a, 0.85, 0.32, 0.12), LIT = mat(0x6a4a18, 0, 0.4, 1);
function iceGeo() {
  const k = new Kit(), B = mat(0x6fb4e6, 0.1, 0.16, 0.42), D = mat(0x2f6cae, 0.1, 0.2, 0.2);
  for (const [x, z, h, r, lx, lz] of [[0, 0, 1, 0.15, 0.06, -0.05], [0.2, 0.06, 0.62, 0.1, 0.32, 0.08], [-0.17, 0.11, 0.7, 0.11, -0.28, 0.18], [0.03, -0.19, 0.5, 0.09, 0.05, -0.34]]) {
    k.add(cyl(r * 0.8, r, h * 0.7, 6), h > 0.65 ? B : D, [x + lx * h * 0.35, h * 0.35, z + lz * h * 0.35], [lz, 0, -lx], 1, true);
    k.add(cyl(0.001, r * 0.8, h * 0.36, 6), B, [x + lx * h * 0.87, h * 0.87, z + lz * h * 0.87], [lz, 0, -lx], 1, true);
  }
  return k.build();
}
function thornGeo() {
  const k = new Kit(), V = mat(0xa8824c, 0.35, 0.45, 0.22), T = mat(0xffe2a6, 0.4, 0.35, 0.75);
  for (let i = 0; i < 3; i++) { // ba thân gai cong như vuốt, chĩa ra ngoài
    const a = i * 2.1, c = Math.cos(a), s = Math.sin(a), h = 1 - i * 0.22;
    const at = (r, y) => [c * r, y * h, s * r], pts = [at(0.05, -0.05), at(0.3, 0.34), at(0.34, 0.72), at(0.12, 1.05)];
    k.add(tube(pts, [0.1, 0.085, 0.055, 0.002], 6, 9), V, [0, 0, 0], [0, 0, 0], 1, true);
    for (const [r, y, q] of [[0.27, 0.27, 1], [0.35, 0.5, -1], [0.32, 0.72, 1]]) k.add(tube([at(r, y), [c * (r + 0.1) - s * 0.1 * q, (y + 0.08) * h, s * (r + 0.1) + c * 0.1 * q], [c * (r + 0.22) - s * 0.2 * q, (y + 0.2) * h, s * (r + 0.22) + c * 0.2 * q]], [0.045, 0.03, 0.002], 5, 4), T, [0, 0, 0], [0, 0, 0], 1, true);
  }
  return k.build();
}
function grassGeo() {
  const k = new Kit(), G = [mat(0x4f8a2c, 0, 0.8, 0.12), mat(0x86b944, 0, 0.8, 0.25)], P = mat(0xf2ecc4, 0, 0.6, 0.45);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.05 + 0.028 * i, h = 0.42 + 0.3 * rnd(i, 1), c = Math.cos(a), s = Math.sin(a);
    k.add(surf(2, 3, (u, v) => [c * (r + v * v * 0.24) - s * (u - 0.5) * 0.1 * (1 - v), h * v, s * (r + v * v * 0.24) + c * (u - 0.5) * 0.1 * (1 - v)], true), G[i % 2]);
  }
  for (let i = 0; i < 5; i++) k.add(ball(0.055, 6, 4), P, [Math.cos(i * 1.257) * 0.075, 0.6, Math.sin(i * 1.257) * 0.075], [0, 0, 0], [1, 0.45, 1]);
  k.add(ball(0.05, 6, 4), GILT, [0, 0.61, 0]);
  return k.build();
}
function bannerGeo() {
  const k = new Kit(), C = mat(0xe8dcc0, 0, 0.85, 0.12), E = mat(0xc98a2a, 0.5, 0.4, 0.4);
  k.add(tube([[0, 0, 0], [0, 1.6, 0], [0, 3.1, 0]], [0.035, 0.035, 0.03], 6, 4), GILT);
  k.add(tube([[-0.05, 2.75, 0], [0.5, 2.78, 0], [1.0, 2.74, 0]], [0.028, 0.028, 0.02], 5, 4), GILT);
  k.add(tube([[0, 3.05, 0], [0, 3.22, 0], [0, 3.5, 0]], [0.075, 0.06, 0.002], 4, 3), LIT, [0, 0, 0], [0, 0, 0], [1, 1, 0.4], true);
  const wave = (x, y) => 0.13 * Math.sin(x * 4.4 + y * 1.3) * (0.3 + x);
  k.add(surf(8, 7, (u, v) => { const x = 0.04 + u * 0.94, y = 2.72 - v * (1.45 + (Math.abs(u - 0.5) < 0.13 ? -0.3 : 0)); return [x, y, wave(x, y)]; }, true), C);
  for (let i = 0; i < 8; i++) { // mặt trời thêu
    const a = (i / 8) * TAU, l = i % 2 ? 0.22 : 0.34;
    for (const q of [0.02, -0.02]) k.add(surf(1, 1, (u, v) => { const r = v * l, w = (u - 0.5) * 0.11 * (1 - v), x = 0.51 + Math.cos(a) * r - Math.sin(a) * w, y = 2.18 + Math.sin(a) * r + Math.cos(a) * w; return [x, y, wave(x, y) + q]; }, true), E);
  }
  return k.build();
}
function beamGeo() {
  const k = new Kit(), M = mat(0x9a8ac8, 0.75, 0.32, 0.2);
  k.add(tube([[-1.25, 0.02, 0], [-0.7, 0.14, 0], [0, 0.04, 0], [0.7, 0.14, 0], [1.25, 0.02, 0]], [0.035, 0.06, 0.09, 0.06, 0.035], 6, 14), M);
  for (const s of [-1, 1]) k.add(ring(0.08, 0.025, 10), GILT, [s * 1.27, -0.03, 0]);
  k.add(ball(0.13, 10, 8), LIT, [0, 0.05, 0]);
  return k.build();
}
function postGeo() { // thanh kiếm dựng làm trụ cân
  const k = new Kit(), M = mat(0xb0a4d8, 0.8, 0.28, 0.25);
  k.add(tube([[0, -1.75, 0], [0, -1.4, 0], [0, -0.1, 0]], [0.002, 0.11, 0.13], 4, 5), M, [0, 0, 0], [0, 0, 0], [1, 1, 0.35], true);
  k.add(tube([[-0.3, -0.06, 0], [0, -0.12, 0], [0.3, -0.06, 0]], [0.04, 0.06, 0.04], 6, 6), GILT);
  k.add(tube([[0, 0, 0], [0, 0.3, 0], [0, 0.6, 0]], [0.04, 0.035, 0.04], 6, 4), GILT);
  k.add(ball(0.09, 8, 6), LIT, [0, 0.66, 0]);
  return k.build();
}
function panGeo() {
  const k = new Kit(), M = mat(0x9a8ac8, 0.8, 0.3, 0.25);
  for (let i = 0; i < 3; i++) k.add(tube([[0, 0, 0], [Math.cos(i * 2.094) * 0.24, -0.45, Math.sin(i * 2.094) * 0.24], [Math.cos(i * 2.094) * 0.46, -0.9, Math.sin(i * 2.094) * 0.46]], [0.014, 0.014, 0.014], 4, 2), GILT);
  k.add(surf(14, 4, (u, v) => [Math.cos(u * TAU) * 0.48 * v, -1.12 + 0.22 * v * v, Math.sin(u * TAU) * 0.48 * v], true), M);
  k.add(ring(0.48, 0.03, 18), GILT, [0, -0.9, 0], [Math.PI / 2, 0, 0]);
  k.add(ball(0.17, 8, 6), LIT, [0, -0.98, 0], [0, 0, 0], [1, 0.8, 1]);
  return k.build();
}
function beadGeo() { return new Kit().add(ball(0.5, 9, 7), mat(0xbfd4f2, 0.2, 0.22, 0.4)).add(ring(0.42, 0.09, 10), GILT, [0, 0, 0.0], [0, 0, 0]).build(); }
function crossGeo() {
  const k = new Kit();
  k.add(box(0.13, 0.86, 0.09), GILT, [0, -0.5, 0]); k.add(box(0.52, 0.13, 0.09), GILT, [0, -0.34, 0]);
  k.add(box(0.05, 0.7, 0.11), LIT, [0, -0.5, 0]); k.add(ball(0.1, 8, 6), LIT, [0, -0.34, 0]); k.add(ring(0.2, 0.03, 14), GILT, [0, -0.34, 0]);
  return k.build();
}

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
function put(mesh, i, x, y, z, rx, ry, rz, s, sy = s) {
  mesh.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, sy, s)));
}

/** Nhiều bản của một vật đặc, sáng theo màu hào quang. */
function many(geo, n, color, glow = 1) {
  const m = makeMaterial(color), mesh = new THREE.InstancedMesh(geo, soften(m), n);
  m.userData.u.uGlow.value = glow;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.userData.u = m.userData.u;
  return mesh;
}

const CARD = new THREE.PlaneGeometry(1, 1);
function cards(fs, n, color, uTime, root) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = CARD.index; g.attributes.position = CARD.attributes.position; g.attributes.uv = CARD.attributes.uv;
  const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), sz = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  at.setUsage(THREE.DynamicDrawUsage); sz.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aAt', at); g.setAttribute('aSz', sz);
  g.instanceCount = n;
  const mesh = new THREE.Mesh(g, fxMaterial({ uTime, uRoot: { value: root }, uColor: { value: new THREE.Color(color) }, uCalm: CALM }, VS_CARD, fs));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.set = (i, x, y, z, a, w, h, roll, seed) => { at.array.set([x, y, z, a], i * 4); sz.array.set([w, h, roll, seed], i * 4); };
  mesh.done = () => { at.needsUpdate = sz.needsUpdate = true; };
  return mesh;
}

const wrap = (v, t) => ((v % t) + t) % t;
/** Đi qua n chỗ cố định ngoài đời quanh người: gọi each(i, x, z, d, mọc 0..1). */
function field(n, a, R, k, each) {
  const T = (R + 0.6) * 2;
  for (let i = 0; i < n; i++) {
    const x = wrap(rnd(i, 1) * T - a.x, T) - T / 2, z = wrap(rnd(i, 2) * T - a.z, T) - T / 2, d = Math.hypot(x, z);
    each(i, a.x + x, a.z + z, d, clamp01((R - d) / 0.9) * clamp01((k * (R + 1.5) - d) / 1.5) * clamp01((d - 1) / 0.5));
  }
}

/** Mỗi hào quang: `make` dựng vật, `step(o, a, k, kick, t)` đặt lại mỗi khung. Vật nằm ở hệ tọa độ ngoài đời. */
export const KINDS = {
  pal_fire: {
    make: (f) => ({ tongue: cards(FS_TONGUE, 58, 0xffa928, f.uTime, 1) }),
    step({ tongue }, a, k, kick, t, R) {
      field(58, a, R, k, (i, x, z, d, up) => {
        const lick = 0.55 + 0.45 * Math.sin(t * (2 + rnd(i, 3) * 2) + i * 1.7), big = 0.75 + 0.6 * (d / R);
        tongue.set(i, x, 0, z, up * (0.55 + 0.45 * lick), (1.15 + 0.5 * rnd(i, 4)) * big, (0.85 + 0.6 * lick) * big * up * (1 + kick), 0, rnd(i, 5));
      });
      tongue.done();
    },
    mote: { color: 0xffa030, color2: 0x5a1c04, up: 2.2, size: 0.11, life: 1.2, speed: 0.7 }, rate: 16,
  },
  pal_might: {
    make: () => ({ flags: many(bannerGeo(), 4, 0xffc040, 1.6) }),
    step({ flags }, a, k, kick, t) {
      for (let i = 0; i < 4; i++) { // bốn lá cờ đi tuần quanh người, dộng cán xuống theo nhịp trống
        const g = i / 4 * TAU + t * 0.32 + 0.6, r = 3.3, beat = Math.max(0, 1 - ((t * 1.1 + i * 0.25) % 1) * 5), q = clamp01(k * 1.5 - i * 0.12); // cờ rơi từ trên xuống, cắm phập
        put(flags, i, a.x + Math.sin(g) * r, 5 * (1 - q * q) + (q < 1 ? 0 : 0.12 * (1 - beat) + kick * 0.4), a.z + Math.cos(g) * r, Math.cos(g) * 0.1, g + Math.PI + 0.25 * Math.sin(t * 2.3 + i), Math.sin(t * 1.7 + i) * 0.05, clamp01(k * 9));
      }
      flags.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xffc850, color2: 0x5a3408, up: 2.6, size: 0.09, life: 0.8, speed: 0.2 }, rate: 8, near: 0.25,
  },
  pal_freeze: {
    make: () => ({ ice: many(iceGeo(), 52, 0x58b4ff, 1.1) }),
    step({ ice }, a, k, kick, t, R) {
      field(52, a, R, k, (i, x, z, d, up) => {
        const h = (0.5 + 0.75 * rnd(i, 3) * (d / R) + 0.15) * (1 + kick * 0.9);
        put(ice, i, x, -0.12 - (1 - up) * 0.9, z, 0, rnd(i, 4) * TAU, 0, (0.75 + 0.4 * rnd(i, 5)) * Math.max(0.01, up), Math.max(0.01, back(up)) * h);
      });
      ice.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xcfeaff, color2: 0x2a5c96, up: -0.3, gravity: 0.5, y: 2.1, size: 0.09, life: 1.9, speed: 0.5 }, rate: 24,
  },
  pal_conviction: {
    make: () => ({ post: many(postGeo(), 1, 0xb070ff, 1.4), beam: many(beamGeo(), 1, 0xb070ff, 1.4), pans: many(panGeo(), 2, 0xb070ff, 1.6) }),
    step({ post, beam, pans }, a, k, kick, t) {
      const y = 4.35 - 1.2 * (1 - k) + 0.08 * Math.sin(t * 1.4), tilt = 0.24 * Math.sin(t * 0.9) + 0.07 * Math.sin(t * 2.7), s = Math.max(0.01, back(k)), yaw = Math.PI / 4, c = Math.cos(yaw), n = Math.sin(yaw);
      // Cân treo trên đầu, luôn bày mặt ra máy quay.
      put(post, 0, a.x, y, a.z, 0, yaw, 0, s);
      put(beam, 0, a.x, y, a.z, 0, yaw, tilt, s);
      for (const q of [-1, 1]) {
        const w = q * 1.27 * s * Math.cos(tilt), h = q * 1.27 * s * Math.sin(tilt);
        put(pans, q < 0 ? 0 : 1, a.x + c * w, y + h - 0.05, a.z - n * w, 0.1 * Math.sin(t * 2 + q), t * 0.5 * q, 0.12 * Math.cos(t * 1.8), s);
      }
      for (const m of [post, beam, pans]) m.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xb98aff, color2: 0x2a1450, up: 1.1, size: 0.09, life: 1.4, speed: 0.2 }, rate: 7,
  },
  pal_vigor: {
    make(f) {
      const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [], N = 36;
      for (let s = 0; s < 4; s++) for (let i = 0; i <= N; i++) { const b = pos.length / 3; pos.push(0, 0, s, 0, 0, s); uv.push(i / N, 0, i / N, 1); if (i < N) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const uFade = { value: 1 }, wind = new THREE.Mesh(g, fxMaterial({ uTime: f.uTime, uFade, uColor: { value: new THREE.Color(0x8fe060) }, uCalm: CALM }, VS_WIND, FS_WIND));
      wind.frustumCulled = false; wind.renderOrder = 4; wind.userData.uFade = uFade;
      return { grass: many(grassGeo(), 72, 0x9fe060, 0.8), wind };
    },
    step({ grass, wind }, a, k, kick, t, R) {
      wind.position.set(a.x, 0, a.z); wind.userData.uFade.value = k;
      field(72, a, R, k, (i, x, z, d, up) => { // cỏ rạp theo gió xoáy quanh người
        const g = Math.atan2(x - a.x, z - a.z), bend = 0.3 + 0.18 * Math.sin(t * 5 - d * 1.4 + i), s = Math.max(0.01, back(up)) * (0.75 + 0.6 * rnd(i, 3)) * (1 + kick * 0.4);
        put(grass, i, x, 0, z, -Math.sin(g) * bend, rnd(i, 4) * TAU, -Math.cos(g) * bend, s);
      });
      grass.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xa8d850, color2: 0x3a5a14, up: 0.9, gravity: 0.5, y: 0.5, size: 0.13, life: 1.3, speed: 1.6, blend: 'normal' }, rate: 9,
  },
  pal_thorns: {
    make: () => ({ briar: many(thornGeo(), 44, 0xe0a850, 1) }),
    step({ briar }, a, k, kick, t, R) {
      field(44, a, R, k, (i, x, z, d, up) => {
        const g = Math.atan2(x - a.x, z - a.z), s = (0.7 + 0.45 * (d / R) + 0.25 * rnd(i, 3)), w = 0.05 * Math.sin(t * 1.8 + i); // ngả ra ngoài, hễ bị đánh là vọt lên
        put(briar, i, x, -1.1 * (1 - up) - 0.05, z, Math.cos(g) * (0.28 + w), rnd(i, 4) * TAU, -Math.sin(g) * (0.28 + w), s * Math.max(0.01, up), s * Math.max(0.01, back(up)) * (1 + kick * 1.1));
      });
      briar.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xd8a860, color2: 0x3a2408, up: 0.8, size: 0.08, life: 0.9, speed: 0.4 }, rate: 5,
  },
  pal_prayer: {
    make: (f) => ({ beads: many(beadGeo(), 34, 0x6a9cff, 0.55), cross: many(crossGeo(), 1, 0xffd890, 1.5), plume: cards(FS_PLUME, 16, 0xffffff, f.uTime, 0) }),
    step({ beads, cross, plume }, a, k, kick, t, R) {
      const n = 34, turn = t * 0.45, r = 1.75 * (0.6 + 0.4 * k), at = (u) => { const g = u * TAU + turn; return [a.x + Math.sin(g) * r, 1.15 + 0.34 * Math.sin(g + t * 0.3) + kick * 0.5, a.z + Math.cos(g) * r]; };
      for (let i = 0; i < n; i++) { // chuỗi hạt quanh người, từng hạt lần lượt phồng lên như đang lần chuỗi
        const u = (i + 1) / (n + 1), lit = Math.max(0, 1 - Math.abs(wrap(t * 5 - i, n) - 2) / 2), [x, y, z] = at(u);
        put(beads, i, x, y, z, 0, u * TAU + turn, 0, Math.max(0.01, k * ((i % 8 === 4 ? 0.32 : 0.2) + 0.1 * lit)));
      }
      const [x, y, z] = at(0);
      put(cross, 0, x, y + 0.05, z, 0.12 * Math.sin(t * 2), Math.PI / 4, 0.14 * Math.sin(t * 1.6), Math.max(0.01, k * 0.95));
      for (let i = 0; i < 16; i++) { // lông vũ đung đưa rơi rồi tan ngay trên mặt đất
        const c = (t * (0.16 + 0.06 * rnd(i, 1)) + rnd(i, 2)) % 1, g = rnd(i + Math.floor(t * (0.16 + 0.06 * rnd(i, 1)) + rnd(i, 2)) * 31, 3) * TAU, d = 1.6 + (R - 2.2) * rnd(i, 4), sw = Math.sin(t * 1.9 + i * 2);
        plume.set(i, a.x + Math.sin(g) * d + sw * 0.35, 4.2 * (1 - c) + 0.15, a.z + Math.cos(g) * d - sw * 0.35, k * Math.min(1, c * 8) * clamp01((1 - c) * 7), 0.3, 0.78, 1.2 + sw * 0.8, rnd(i, 5));
      }
      plume.done();
      beads.instanceMatrix.needsUpdate = cross.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xbcd8ff, color2: 0x24406e, up: 0.5, size: 0.08, life: 1.5, speed: 0.2 }, rate: 5,
  },
  pal_redeem: {
    make: (f) => ({ souls: cards(FS_SOUL, 13, 0xffe9c4, f.uTime, 0) }),
    step({ souls }, a, k, kick, t, R) {
      for (let i = 0; i < 13; i++) { // hồn rời mặt đất, vừa xoáy vừa bay lên rồi tan
        const v = 0.2 + 0.09 * rnd(i, 1), c = (t * v + rnd(i, 2)) % 1, life = Math.floor(t * v + rnd(i, 2)), g = rnd(i + life * 17, 3) * TAU + c * 1.3, d = 1.4 + (R - 1.9) * Math.sqrt(rnd(i + life * 13, 4)) * (1 - 0.35 * c), s = 0.85 + 0.4 * rnd(i, 5);
        souls.set(i, a.x + Math.sin(g) * d, 0.9 + c * c * 3.4 + c * 1.2, a.z + Math.cos(g) * d, clamp01(k * 1.6) * clamp01(c * 7) * clamp01((1 - c) * 2.6) * (1 + kick * 0.5), 1.45 * s, 2.6 * s, 0.1 * Math.sin(t * 1.5 + i), rnd(i, 6));
      }
      souls.done();
    },
    mote: { color: 0xffe8c0, color2: 0x5a4020, up: 2, size: 0.09, life: 1.6, speed: 0.15 }, rate: 14,
  },
};
for (const id in KINDS) KINDS[id].ground = groundShader(GROUND[id]);
