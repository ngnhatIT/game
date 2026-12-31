import * as THREE from 'three';
import { Pool } from '../../core/pool.js';
import { createRig } from '../../entities/models.js';
import { Kit, ball, box, cyl, makeMaterial, mat, tube } from '../../entities/models/kit.js';
import { skull } from '../../entities/models/parts.js';
import { NOISE, fxMaterial } from '../../fx/particles.js';
import { CALM, soften } from '../../fx/calm.js';

const TAU = Math.PI * 2, ELDER = 0x5ab4ff;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const VS_FLAT = 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const VS_BODY = 'varying vec2 vUv; varying vec3 vQ, vN, vV; void main(){ vUv=uv; vQ=position; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-w.xyz); gl_Position=projectionMatrix*w; }';

// Tiếng thét: không khí bị ép thành cặp dải sáng tối chạy sát nhau, trông như nhìn qua lớp khí méo. Mỗi tiếng một hình.
// shortcut: méo giả bằng màu, không bẻ cong cảnh phía sau; làm thật khi postfx có lượt khúc xạ.
const AIR = /* glsl */`
  uniform vec3 uColor; uniform float uK, uArc, uSeed, uR; varying vec2 vP;
  float line(float x, float w){ return exp(-x*x*uR*uR*w); }
  float side(float a, float r){ return uArc>6.2?1.:smoothstep(uArc*.5,uArc*.5-.14,abs(a)+(vn(vec2(r*9.-uK*8.,uSeed))-.5)*.14); }
`;
const VOICES = {
  // Khối khí nén quét sát đất, cày bụi thành rãnh.
  air: /* glsl */`${AIR}
  void main(){
    float r=length(vP), a=atan(vP.x,vP.y), k=1.-pow(1.-uK,1.7); if (r>1.) discard;
    float n=fbm(vec2(cos(a),sin(a))*4.+uSeed), x=r-k*.95+(n-.5)*.09, fade=pow(1.-uK,.8)*side(a,r)*smoothstep(1.,.92,r);
    float lit=line(x,9.)+.6*line(x+1.3/uR,4.), dark=line(x-.42/uR,6.)+.8*line(x+.65/uR,5.);
    float furrow=smoothstep(.52,.78,vn(vec2(a*34.+uSeed,r*uR*.35)))*smoothstep(.12,.3,r)*step(r,k*.95), roll=smoothstep(.35,.75,fbm(vec2(a*9.,r*uR*.8-uK*9.)+uSeed))*smoothstep(-.42,-.02,x)*step(x,.05);
    vec3 c=uColor*lit*.42+vec3(.2,.165,.125)*roll*.55+vec3(.07,.055,.04)*furrow*.5;
    gl_FragColor=vec4(c*fade,(lit*.1+dark*.5+roll*.55+furrow*.5)*fade);
  }`,
  // Tiếng hú: từng luồng lưỡi liềm răng cưa phóng về mọi phía, luồng nhanh luồng chậm.
  howl: /* glsl */`${AIR}
  void main(){
    float r=length(vP), a=atan(vP.x,vP.y); if (r>1.) discard;
    float s=a*1.1141+uSeed, id=mod(floor(s),7.), h=h21(vec2(id,floor(uSeed))), f=fract(s)-.5+(vn(vec2(r*5.,id*3.))-.5)*.28, k=(1.-pow(1.-uK,1.6))*(.66+.36*h), I=0., D=0.;
    float jag=(abs(fract(f*7.+h)-.5)-.25)*.07, wide=.2+.26*r;
    for (float i=0.;i<3.;i++) { float x=r-k+i*(.13+.05*h)+f*f*1.5+jag, g=(1.-i*.3)*smoothstep(wide,wide*.55,abs(f)*(1.+i*.25))*step(.05,k-i*.15), n=.35+.8*vn(vec2(f*24.,r*14.-uK*9.)+uSeed); I+=line(x,15.)*g*n; D+=(line(x+.05,5.)+.5*smoothstep(-.12,0.,x)*step(x,0.))*g*n; }
    float gust=smoothstep(.55,.85,vn(vec2(f*30.,r*3.5-uK*5.)+id))*smoothstep(k+.02,k-.3,r)*smoothstep(.45,.2,abs(f))*smoothstep(.1,.25,r);
    float fade=pow(1.-uK,.7)*smoothstep(1.,.9,r);
    gl_FragColor=vec4((uColor*(I*.75+gust*.08)+vec3(.05,.036,.026)*min(D,1.))*fade,(I*.25+min(D*.75,.8)+gust*.3)*fade);
  }`,
  // Khiêu khích: gió và bụi bị hút ngược về chân.
  pull: /* glsl */`${AIR}
  void main(){
    float r=length(vP), a=atan(vP.x,vP.y); if (r>1.) discard;
    float w=a+(1.-r)*1.1, t=smoothstep(.66,.86,vn(vec2(w*42.+uSeed,r*3.4+uK*6.))), g=smoothstep(.45,.85,fbm(vec2(w*11.+uSeed,r*4.+uK*7.)));
    float edge=1.05-uK*1.05, m=smoothstep(edge+.12,edge-.1,r)*smoothstep(.06,.24,r)*smoothstep(0.,.12,uK)*smoothstep(1.,.75,r), tip=smoothstep(edge-.35,edge,r);
    float lump=smoothstep(.35,.75,fbm(vP*uR*.9+uSeed)); t*=.25+lump;
    gl_FragColor=vec4((uColor*t*(.1+.42*tip)+vec3(.15,.115,.08)*g*lump)*m,(t*.35+g*.75*lump)*m);
  }`,
  // Gọi tổ tiên: sương lạnh cuộn thành ba nhánh xoáy.
  soul: /* glsl */`${AIR}
  void main(){
    float r=length(vP), a=atan(vP.x,vP.y); if (r>1.) discard;
    float n=fbm(vP*4.+vec2(uSeed,-uK*1.5)), s=sin(a*3.+r*8.5-uK*4.+(n-.5)*2.2), arm=smoothstep(.1,.95,s), core=smoothstep(.72,1.,s);
    float m=smoothstep(uK*1.9+.08,uK*1.9-.2,r)*smoothstep(1.,.55,r)*smoothstep(1.,.45,uK)*smoothstep(.03,.16,r);
    gl_FragColor=vec4(uColor*(arm*n*.55+core*.42)*m,(arm*.3+.16*n)*m);
  }`,
};
// Vách bụi dựng đứng ở đầu sóng.
const FS_WALL = /* glsl */`
  uniform vec3 uColor; uniform float uK, uArc, uSeed; varying vec2 vUv; varying vec3 vQ;
  void main(){
    float a=atan(vQ.x,vQ.z), side=uArc>6.2?1.:smoothstep(uArc*.5,uArc*.5-.14,abs(a)), h=clamp(vUv.y,0.,1.);
    float n=fbm(vec2(a*7.,h*2.2-uK*3.)+uSeed), m=vn(vec2(a*30.,h*3.-uK*7.)+uSeed), I=smoothstep(h*.62,h*.62+.34,n*.85+m*.25)*pow(1.-uK,.6)*side;
    gl_FragColor=vec4((vec3(.23,.19,.145)*(.45+m*.8)+uColor*.3*(1.-h)*m)*I*.95,I*.72);
  }`;
// Bóng ma đầu sói: lòng sẫm như khói, từng chùm lông viền lửa hổ phách, mắt cháy; tan từ gáy ra mõm.
const FS_GHOST = /* glsl */`
  uniform float uCalm; uniform vec3 uColor; uniform sampler2D uMap, uGlow; uniform float uK, uSeed; varying vec2 vUv; varying vec3 vQ, vN, vV;
  void main(){
    float rim=pow(max(1.-abs(dot(normalize(vN),vV)),0.),1.8), fur=dot(texture2D(uMap,vUv).rgb,vec3(.9)), n=fbm(vec2(vQ.x*14.+vQ.y*9.,vQ.z*7.+uK*4.)+uSeed), eye=smoothstep(.35,.8,texture2D(uGlow,vUv).r);
    float gone=smoothstep(.45,1.,uK)*1.25-vQ.z*.5, m=smoothstep(gone-.25,gone,n)*smoothstep(0.,.1,uK); if (m<.04||texture2D(uMap,vUv).a<.4) discard;
    vec3 N=normalize(vN); float lit=clamp(.4+.6*dot(N,normalize(vec3(.35,.9,.3))),0.,1.);
    vec3 c=vec3(.04,.026,.02)+vec3(.72,.5,.34)*fur*(.15+1.1*fur)*lit*lit*1.2*(.6+.8*n)+uColor*rim*(.5+1.5*n*n)+vec3(3.6,2.4,.8)*eye;
    gl_FragColor=vec4(c*m,.97*m)*max(uCalm,.85);
  }`;
// Vỏ tối bao ngoài khối sáng: lưới phồng theo pháp tuyến, chỉ vẽ mặt sau. Nhờ nó hình tách khỏi bầy quái lẫn nền tuyết.
const VS_HULL = 'uniform float uFat; varying vec2 vUv; varying vec3 vQ, vN, vV; void main(){ vUv=uv; vQ=position; vec4 w=modelViewMatrix*vec4(position+normalize(normal)*uFat,1.); vN=normal; vV=w.xyz; gl_Position=projectionMatrix*w; }';
const FS_HULL = /* glsl */`
  uniform sampler2D uMap; uniform float uK, uSeed, uCalm; varying vec2 vUv; varying vec3 vQ;
  void main(){ if (texture2D(uMap,vUv).a<.4) discard; float n=fbm(vec2(vQ.x*14.+vQ.y*9.,vQ.z*7.+uK*4.)+uSeed), gone=smoothstep(.45,1.,uK)*1.25-vQ.z*.5, m=smoothstep(gone-.25,gone,n)*smoothstep(0.,.1,uK); gl_FragColor=vec4(vec3(.012,.008,.006)*m,.92*m)*max(uCalm,.85); }`;
// Lửa và thép có khối: thân đặc, mặt sáng mặt tối, rã từ đuôi (vUv.x = 0) lên đầu, mép rã cháy sáng, rìa khối sẫm hẳn để tách khỏi bầy quái.
const FS_MOLTEN = /* glsl */`
  uniform vec3 uDeep, uMid, uTop; uniform float uK, uT, uSeed, uCalm; varying vec2 vUv; varying vec3 vQ, vN, vV;
  void main(){
    float s=clamp(vUv.x,0.,1.), n=fbm(vec2(s*5.-uT*3.,vUv.y*4.)+uSeed), m=vn(vec2(s*5.-uT*9.,vUv.y*38.)+uSeed)*.65+vn(vec2(s*13.-uT*9.,vUv.y*80.)+uSeed)*.35;
    float gone=mix(.78,-.1,smoothstep(0.,.75,s))+uK*1.25, left=n*.5+m*.5-gone; if (left<0.) discard;
    float lit=clamp(.5+.5*dot(normalize(vN),normalize(vec3(.25,.85,.45))),0.,1.), rim=1.-abs(dot(normalize(vN),vV)), heat=lit*.7+(n-.45)*.6+(m-.5)*.75+s*.15-uK*.4;
    vec3 c=mix(uDeep,uMid,smoothstep(.2,.62,heat)); c=mix(c,uTop,smoothstep(.62,1.05,heat)); c+=uTop*smoothstep(.09,0.,left)*.8; c*=mix(1.,.08,smoothstep(.62,.9,rim));
    gl_FragColor=vec4(c,1.)*mix(.9,1.,s)*max(uCalm,.92); // thân thép giữ độ đặc cả giữa bầy đông
  }`;
// Dấu còn lại dưới đất. Mỗi hình chỉ khai độ sâu `deep(p)` (mét); phần chung dựng vách, gờ đất hắt sáng và than nguội dần theo giây, còn vết thì nằm lại tới lúc `uOut` tắt.
// `vL` là hướng trăng chiếu ngang, tính trong hệ của vết: xoay vết kiểu gì thì vách sáng vẫn đúng phía.
const VS_SCAR = 'uniform vec2 uSize; varying vec2 vM, vL; void main(){ vM=position.xz*uSize; vec3 l=vec3(.63,0.,-.777); vL=vec2(dot(normalize(modelMatrix[0].xyz),l),dot(normalize(modelMatrix[2].xyz),l)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const SCAR = (deep, heat = 1) => /* glsl */`
  uniform vec3 uColor; uniform vec2 uSize; uniform float uT, uOut, uSeed; varying vec2 vM, vL;
  float groove(vec2 p, float len, float wide){ float t=p.y/len, w=wide*(1.-t*t)*(.65+.7*vn(vec2(p.y*3.1,uSeed)))+.001; return t*t>1.?0.:max(0.,1.-abs(p.x+(vn(vec2(p.y*2.3,uSeed+9.))-.5)*.22+(vn(vec2(p.y*9.,uSeed))-.5)*.12)/w); }
  float zig(float x, float id){ float i=floor(x); return mix(h21(vec2(i,id)),h21(vec2(i+1.,id)),fract(x))-.5; } // gãy khúc như đất nứt, không uốn mềm như sâu
  ${deep}
  void main(){
    float grit=vn(vM*11.+uSeed), n=fbm(vM*1.7+uSeed), d=deep(vM), up=deep(vM+vL*.09), down=deep(vM-vL*.09), wall=up-down;
    float cut=smoothstep(.02,.2,d+(grit-.5)*.12), glow=smoothstep(.62,1.05,d*.75+n*.5)*cut*pow(max(1.-uT*.55,0.),1.6)*${heat.toFixed(2)}, out_=uOut*smoothstep(-.03,.05,uT);
    // Rãnh lõm: vách phía trăng nằm trong bóng, vách đối diện hứng sáng, đáy đen; ngoài miệng chỉ một mép đất mỏng.
    float sun=clamp(wall*1.7,0.,1.)*cut, shade=clamp(-wall*1.5,0.,1.), lip=clamp(max(up,down)*1.6,0.,1.)*(1.-cut);
    vec3 c=mix(vec3(.05,.036,.028),vec3(.012,.008,.007),smoothstep(.15,.7,d))*(.6+.8*grit)*cut+vec3(.17,.13,.095)*sun*(.3+.9*grit)*smoothstep(.6,.12,d)+vec3(.1,.078,.058)*(.3+grit)*lip*(1.-shade);
    c+=uColor*glow*1.5+vec3(1.4,1.,.5)*glow*glow*.7;
    c+=vec3(1.,.3,.06)*smoothstep(.55,1.,d*.8+n*.45)*cut*(.13+.1*sin(uT*2.6+n*19.))*${Math.min(1, heat * 0.9 + 0.1).toFixed(2)}; // than âm ỉ dưới đáy khe
    gl_FragColor=vec4(c*out_,(cut*.94+lip*.4)*out_);
  }`;
const SCARS = {
  // Hai vết rìu lửa bắt chéo.
  cross: SCAR('float deep(vec2 p){ vec2 a=vec2(p.x-p.y,p.x+p.y)*.7071; return max(groove(a,uSize.y*.97,.46),groove(a.yx,uSize.y*.9,.42)); }', 1.5),
  // Rãnh cày chạy dài theo vật kéo qua, hiện dần từ chân ra.
  furrow: SCAR('float deep(vec2 p){ float front=uSize.y*(-1.+uT*26./uSize.y); return max(groove(p,uSize.y,uSize.x*.5),.7*groove(p+vec2(uSize.x*.42,.3),uSize.y*.86,uSize.x*.2))*smoothstep(front,front-.5,p.y); }', .55),
  // Đất toác hình nón: các khe tỏa từ chân, càng xa càng nhiều nhánh.
  cone: SCAR('float deep(vec2 p){ vec2 q=p+vec2(0.,uSize.y); float r=length(q), a=atan(q.x,q.y)+(vn(vec2(r*1.7,uSeed))-.5)*.3+(vn(q*4.+uSeed)-.5)*.09, f=smoothstep(.62,.5,abs(a))*smoothstep(uSize.y*2.,uSize.y*1.55,r)*smoothstep(.3,1.,r); float b=abs(fract(a*2.4+.5)-.5)/2.4*r, c=abs(fract(a*4.8+uSeed)-.5)/4.8*r; float ring=abs(fract(r*.62+vn(vec2(a*7.,uSeed))*.8)-.5)*1.6; return f*max(max(1.-b/.2,(1.-c/.12)*step(uSize.y*.8,r)),max(0.,1.-ring/.13)*.75); }', .22),
  // Ba vuốt sói cào tỏa năm hướng, vết dài vết ngắn.
  rake: SCAR('float deep(vec2 p){ float r=length(p), k=r/uSize.x, s=atan(p.x,p.y)*.7958+uSeed, id=floor(s), h=h21(vec2(mod(id,5.),floor(uSeed))), x=(fract(s)-.5)*1.2566*r+sin(r*.8+h*6.)*.22+(vn(p*2.6+uSeed)-.5)*.16, c=abs(x)-.52, w=.24*smoothstep(1.3,2.4,r)*smoothstep(.98-.3*h,.55-.3*h,k)*(.6+.7*vn(p*1.3+uSeed)); return smoothstep(uT*26.,uT*26.-1.,r)*max(max(0.,1.-abs(x)/(w*1.25+.001)),max(0.,1.-abs(c)/(w+.001))*step(1.7,r)); }', .5),
  // Hàng ngũ: đất nứt thành từng mũi giáo so le hướng ra ngoài, chỗ sứt chỗ mất.
  ranks: SCAR('float deep(vec2 p){ float r=length(p), s=atan(p.x,p.y)*1.7507+(vn(p*1.1+uSeed)-.5)*.1, id=mod(floor(s),11.), h=h21(vec2(id,floor(uSeed))), f=abs(fract(s)-.5), q=r*.62+f*1.35+h*.45+(vn(p*3.1+uSeed)-.5)*.14, row=floor(q), c=abs(fract(q)-.5)/.62, w=(.13+.1*vn(p*1.9+uSeed))*smoothstep(.47,.3,f)*step(.2,h21(vec2(id+7.,row))); float in_=smoothstep(1.1,1.7,r)*smoothstep(uSize.x,uSize.x*.8,r)*smoothstep(uT*11.,uT*11.-1.,r); return in_*max(0.,1.-c/(w+.001)); }', .22),
  // Lưỡi rìu quay cày đất: chín cung trầy mảnh, đứt quãng, cùng chiều xoáy.
  swirl: SCAR('float deep(vec2 p){ float r=length(p), k=r/uSize.x, s=(atan(p.x,p.y)+r*.8)*1.4324+uSeed+(vn(p*2.1+uSeed)-.5)*.16, id=mod(floor(s),9.), x=abs(fract(s)-.5)*.698*r, on=smoothstep(.42,.62,vn(vec2(r*1.7+id*7.3,uSeed+id))), w=(.05+.13*vn(p*1.6+uSeed))*on*smoothstep(.25,.5,k)*smoothstep(1.,.8,k); return max(0.,1.-x/(w+.001))*step(.01,w); }', .3),
  // Nện: khe tỏa từ tâm, dài ngắn không đều, nửa đường thì rẽ nhánh.
  burst: SCAR('float deep(vec2 p){ float r=length(p), k=r/uSize.x, a=atan(p.x,p.y), q=r/uSize.x*7., s=a*1.4324+uSeed, id=mod(floor(s),9.), h=h21(vec2(id,floor(uSeed))), x=abs(fract(s)-.5+zig(q,id+uSeed)*.62+zig(q*3.1,id+5.)*.16)*.698*r, z=a*2.8648+uSeed*2.+.5, j=mod(floor(z),18.), g=h21(vec2(j,floor(uSeed)+3.)), y=abs(fract(z)-.5+zig(q*1.6,j+40.)*.6)*.349*r, w=(.02+.075*uSize.x*(1.-k)*h*h)*step(.28,h)*smoothstep(1.,.75,k/(.25+.75*h))*(.45+1.1*vn(p*2.6+uSeed)), v=(.015+.022*uSize.x*(1.-k))*step(.5,g)*smoothstep(.3,.42,k)*smoothstep(1.,.7,k/(.6+.4*g)); return max(max(max(0.,1.-x/(w+.001)),.8*max(0.,1.-y/(v+.001))),smoothstep(.16,.04,k+(vn(p*3.+uSeed)-.5)*.16)*.8); }', .5),
  // Dậm: hai vành đất sụt vỡ khúc quanh bàn chân.
  sunk: SCAR('float deep(vec2 p){ float r=length(p)+(vn(p*1.9+uSeed)-.5)*.5, a=atan(p.x,p.y), k=length(p)/uSize.x, o=abs(r-uSize.x*.44), i=abs(r-uSize.x*.86), b=smoothstep(.25,.5,vn(vec2(a*3.+uSeed,1.))), c=smoothstep(.3,.55,vn(vec2(a*5.+uSeed,4.))), s=abs(fract(a*2.0690+uSeed)-.5)*.483*length(p), w=.1*smoothstep(.4,.55,k)*smoothstep(.9,.75,k); return max(max(max(0.,1.-o/(.3*b+.001)),max(0.,1.-i/(.24*c+.001))),.8*max(0.,1.-s/(w*vn(p*1.3+uSeed)*1.6+.001))); }', .25),
  // Thét: luồng khí rạch đất thành hàng trăm vệt mảnh thổi ra ngoài.
  blown: SCAR('float deep(vec2 p){ float r=length(p), k=r/uSize.x, s=atan(p.x,p.y)*7.0028+(vn(p*2.3+uSeed)-.5)*.35+uSeed, id=mod(floor(s),44.), h=h21(vec2(id,floor(uSeed))), x=abs(fract(s)-.5)*.1428*r, on=smoothstep(.5,.75,vn(vec2(r*1.3+h*20.,id))), w=(.03+.07*h)*on*smoothstep(.1+.2*h,.3+.2*h,k)*smoothstep(1.,.75,k); return smoothstep(uT*24.,uT*24.-1.,r)*max(0.,1.-x/(w+.001)); }', .15),
  // Ngoạm: hai hàng lỗ nanh khép hình hàm thú, mỗi lỗ kéo một vệt vào trong.
  bite: SCAR('float deep(vec2 p){ float r=length(p*vec2(1.,.88)), a=atan(p.x,p.y), s=a*2.0690+uSeed, id=mod(floor(s),13.), h=h21(vec2(id,floor(uSeed))), x=(fract(s)-.5)*.483*r+(vn(p*3.+uSeed)-.5)*.1, y=r-uSize.x*(.74+.1*h), drag=step(y,0.)*smoothstep(-.9-.5*h,0.,y); return max(max(0.,1.-length(vec2(x,y*.7))/(.17+.16*h)),max(0.,1.-abs(x)/(.12*drag+.001))*.8)*smoothstep(.15,.4,abs(p.x)/uSize.x+h*.2); }', .1),
  // Lòng hố: than đen, khe nung chằng chịt.
  pit: SCAR('float deep(vec2 p){ float r=length(p)/uSize.x, a=atan(p.x,p.y), n=fbm(p*1.3+uSeed); float ray=smoothstep(.45,.85,vn(vec2(a*9.+uSeed,r*2.)))*smoothstep(1.,.6,r)*.4; float v=smoothstep(.8,.99,1.-abs(n*2.-1.)); return max(smoothstep(.78,.55,r+(n-.5)*.2)*(.42+.6*v),ray); }', 1.),
};
// Thú máu: thịt sẫm chảy như máu đặc, nanh ngà, mắt hổ phách; tan từ bờm ra mõm.
const VS_BEAST = 'attribute vec3 color, aPbr; varying vec3 vC, vQ, vN, vV; varying float vE; void main(){ vC=color; vE=aPbr.z; vQ=position; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-w.xyz); gl_Position=projectionMatrix*w; }';
const FS_BEAST = /* glsl */`
  uniform float uK, uT, uSeed, uCalm; varying vec3 vC, vQ, vN, vV; varying float vE;
  void main(){
    float n=fbm(vec2(vQ.x*3.+vQ.z*1.6,vQ.y*3.+uT*1.7)+uSeed), left=n+vQ.z*.18-uK*1.5; if (left<0.) discard;
    float hair=vn(vec2(vQ.x*26.+vQ.y*17.,vQ.z*5.-uT*2.)+uSeed), clot=smoothstep(.35,.75,fbm(vec2(vQ.x*5.+vQ.y*4.,vQ.z*2.2-uT*1.1)+uSeed));
    vec3 N=normalize(vN+(hair-.5)*.9*(1.-smoothstep(.12,.3,vC.g))), H=normalize(vec3(.3,.9,.4)+vV); float lit=clamp(.45+.55*dot(N,normalize(vec3(.3,.9,.35))),0.,1.), bone=smoothstep(.12,.3,vC.g), rim=pow(max(1.-abs(dot(N,vV)),0.),2.2), wet=pow(max(dot(N,H),0.),26.);
    vec3 c=vC*(.25+1.1*lit)*mix((.25+1.1*hair)*(.35+.9*clot),1.,bone)+vec3(1.15,.34,.12)*rim*(1.-bone)*(.45+.8*hair)*(.35+.65*lit)+vec3(.5,.62,.8)*pow(rim,1.5)*bone*.5+vec3(.9,.6,.45)*wet*mix(.3,.6,bone)+vec3(3.2,1.7,.35)*vE+vec3(.5,.03,.01)*smoothstep(.1,0.,left);
    gl_FragColor=vec4(c,1.)*max(uCalm,.95);
  }`;
// Vệt gió sau rìu ném.
const FS_STREAK = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut; varying vec2 vP;
  void main(){
    float t=clamp(vP.y*.5+.5,0.,1.), x=abs(vP.x)/mix(.25,1.,t), n=vn(vec2(vP.x*9.,t*3.-uT*9.)); if (x>1.) discard;
    float I=t*t*smoothstep(1.,.2,x)*smoothstep(.25,.8,n+.25*t)*smoothstep(0.,.1,uT);
    gl_FragColor=vec4((uColor*.6*I+vec3(.1,.08,.06)*I)*uOut,I*.4*uOut);
  }`;
// Lá cờ trận: vải vàng nghệ no gió, nếp chạy từ hai quai xuống gấu rách, in sọ sừng. Pháp tuyến lấy từ chính mặt vải đang bay nên nếp có sáng có tối.
const VS_FLAG = /* glsl */`
  uniform float uT; varying vec2 vUv; varying vec3 vW;
  void main(){
    vUv=uv; vec3 p=position; float d=1.-uv.y, x=uv.x-.5, gust=.7+.3*sin(uT*1.7);
    p.z+=d*gust*(.5*sin(d*4.2-uT*6.)+.26*sin(x*9.+d*5.-uT*8.5))+.12*sin(uv.x*18.85)*(1.-d*.6)+.55*d*(1.-4.*x*x)*gust*.5;
    p.x*=1.-.16*d*gust; p.x+=d*d*.3*sin(uT*2.3); p.y+=.3*d*d*gust+.1*4.*x*x*(1.-d)-.1*(1.-d);
    vec4 w=modelViewMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*w;
  }`;
const FS_FLAG = /* glsl */`
  uniform float uSeed, uCalm; varying vec2 vUv; varying vec3 vW;
  void main(){
    vec2 q=vec2((vUv.x-.5)*1.25,vUv.y-.55); q.x=abs(q.x);
    float hem=.05+.2*abs(fract(vUv.x*2.5+.2)-.5)*(.5+vn(vec2(vUv.x*5.,uSeed)))+.07*vn(vec2(vUv.x*26.,uSeed)), hole=vn(vUv*vec2(9.,13.)+uSeed); if (vUv.y<hem||hole>.93) discard;
    float skull=min(length(q*vec2(1.,.85))-.15,max(q.x-.075,abs(q.y+.17)-.1)), eye=length((q-vec2(.065,-.01))*vec2(1.,1.3))-.042, horn=max(abs(length(q-vec2(.13,.2))-.17)-.03,q.y-.23);
    horn=max(horn,-(q.x-.13)*1.2-.03);
    float worn=fbm(vUv*vec2(11.,8.)+uSeed), ink=smoothstep(.015,0.,min(max(skull,-eye),horn))*smoothstep(.22,.42,worn), weave=.78+.22*vn(vUv*vec2(120.,160.)), stain=fbm(vUv*3.+uSeed), trim=smoothstep(.07,.05,min(vUv.x,1.-vUv.x)), stitch=trim*step(.5,fract(vUv.y*26.));
    vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); if (N.z<0.) N=-N;
    float lit=clamp(dot(N,normalize(vec3(-.55,.55,.62))),0.,1.), sheen=pow(1.-abs(N.z),2.);
    vec3 c=mix(vec3(.62,.3,.045)*(.45+.8*stain),vec3(.05,.027,.018),ink); c=mix(c,mix(vec3(.11,.03,.018),vec3(.5,.36,.16),stitch),trim); c*=mix(.55,1.,smoothstep(hem,hem+.13,vUv.y));
    float line=smoothstep(.022,.012,min(min(vUv.x,1.-vUv.x),vUv.y-hem)); // mép vải sẫm hẳn cho lá cờ tách khỏi bầy quái
    gl_FragColor=vec4((c*weave*(.22+1.45*lit*lit)+vec3(.3,.17,.05)*sheen*.35)*(1.-.92*line),1.)*max(uCalm,.97);
  }`;

// Làn gió sau lưỡi rìu: s dọc cung (1 là chỗ lưỡi), v từ trong ra mép. Đầu trắng nóng, đuôi vót nhọn, rã thành từng sợi khói sẫm.
const FS_WAKE = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut, uHeat, uSeed, uCalm; varying vec2 vUv;
  void main(){
    float s=clamp(vUv.x,0.,1.), v=clamp(vUv.y,0.,1.), in_=mix(.86,.12,smoothstep(0.,.95,s)), w=clamp((v-in_)/(1.-in_),0.,1.); if (v<in_) discard;
    float n=vn(vec2(s*2.6-uT*2.,v*34.+uSeed))*.62+vn(vec2(s*6.-uT*4.,v*90.)+uSeed)*.38, cut=smoothstep(.56-.4*s,.82-.34*s,n+.2*w), nose=smoothstep(1.,.9,s+(1.-w)*.16);
    float tail=s*s*nose, body=cut*smoothstep(0.,.35,w)*smoothstep(1.,.96,v)*tail, edge=exp(-pow((v-.955)*30.,2.))*s*s*s*nose;
    float shade=smoothstep(0.,.3,w)*smoothstep(1.,.97,v)*tail; // lớp khói sẫm lót dưới, để trên nền muối trắng vẫn đọc ra vòng xoáy
    vec3 c=mix(vec3(.11,.075,.05),mix(vec3(.5,.42,.35),uColor,uHeat*smoothstep(.35,.9,w)),smoothstep(.3,.95,s)), low=vec3(.05,.035,.026)*shade*(1.-body);
    gl_FragColor=vec4((low+c*body*(.75+.8*n)+mix(vec3(.9,.8,.68),vec3(1.5,1.05,.6),uHeat)*edge)*uOut,max(body*.95+edge*.35,shade*.86)*uOut)*max(uCalm,.82);
  }`;
// Vệt thép quay: đuôi mờ dần theo chiều quay, mép ngoài nóng đỏ.
const FS_BLADE = /* glsl */`
  uniform vec3 uColor; uniform float uT, uSeed, uOut, uArms; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float a=atan(vP.x,vP.y)/6.28318, s=fract(a*uArms+uT*3.1*uArms/2.+uSeed);
    float n=vn(vec2(r*24.,a*6.+uSeed)), tail=pow(s,2.2)*smoothstep(1.,.965,s);
    float band=smoothstep(.34,.72,r)*smoothstep(1.,.95,r), edge=exp(-pow((r-.93)*22.,2.));
    float I=tail*band*(.35+.65*n)+edge*tail*1.4;
    gl_FragColor=vec4(mix(vec3(.62,.56,.5),uColor,smoothstep(.55,.95,r))*I*uOut,I*.3*uOut);
  }`;
const FS_FUNNEL = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut, uCalm; varying vec2 vUv;
  void main(){
    float n=fbm(vec2(vUv.x*9.+uT*6.+vUv.y*2.5,vUv.y*3.-uT*1.2)), s=smoothstep(.5,.78,n)*smoothstep(0.,.2,vUv.y)*smoothstep(1.,.55,vUv.y);
    gl_FragColor=vec4((vec3(.17,.125,.09)+uColor*.3*smoothstep(.7,.85,n))*s*uOut,s*.8*uOut)*max(uCalm,.75);
  }`;

// Lửa giận quấn thân.
const FS_WRATH = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut; varying vec2 vUv; varying vec3 vN, vV;
  void main(){
    float n=fbm(vec2(vUv.x*12.,vUv.y*2.6-uT*2.6)), m=fbm(vec2(vUv.x*22.+3.,vUv.y*4.-uT*3.8));
    float f=smoothstep(.36+.5*vUv.y,.62+.5*vUv.y,n*.7+m*.45), rim=1.-abs(dot(normalize(vN),vV));
    float I=f*smoothstep(0.,.08,vUv.y)*(.25+.75*rim);
    gl_FragColor=vec4(mix(uColor,vec3(1.,.72,.3),smoothstep(.3,.9,f*(1.-vUv.y)))*I*.9*uOut,0.);
  }`;
const FS_EMBER = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float n=fbm(vP*4.), c=smoothstep(.86,.99,1.-abs(n*2.-1.)), h=fbm(vP*3.+vec2(uT*.5,-uT*.3));
    float I=c*(.5+h)*smoothstep(1.,.35,r)+.18*h*smoothstep(1.,.1,r);
    gl_FragColor=vec4(uColor*I*uOut,.3*smoothstep(1.,.3,r)*uOut);
  }`;

// Đất đang rung: vài khe chính toác rộng từ tâm, quanh đó là khe mảnh lúc hở lúc khép; vách sâu tối, chỉ đáy khe rộng mới ánh vàng. Tránh hẳn cam đỏ kẻo lẫn vùng báo đòn của quái.
const FS_QUAKE = /* glsl */`
  uniform vec3 uColor; uniform float uT, uOut, uR, uSeed; varying vec2 vP;
  // Khoảng cách tới ranh giữa hai ô gần nhất, chia cho khoảng cách hai tâm: hai tâm sát nhau cũng không thành vũng vàng phẳng.
  float gap(vec2 p){ vec2 i=floor(p), f=fract(p), A=vec2(9.), B=vec2(9.); float a=99., b=99.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=g+vec2(h21(i+g),h21(i+g+31.7))-f; float d=dot(o,o); if(d<a){b=a;B=A;a=d;A=o;} else if(d<b){b=d;B=o;} }
    return (b-a)/max(length(B-A),.12); }
  float zig(float x, float id){ float i=floor(x); return mix(h21(vec2(i,id+floor(uSeed))),h21(vec2(i+1.,id+floor(uSeed))),fract(x))-.5; }
  // Độ sâu tại p (mét): dương là trong khe.
  float pitAt(vec2 p, float r, float open){
    float s=atan(p.x,p.y)*1.1141+uSeed, id=mod(floor(s),7.), h=h21(vec2(id,floor(uSeed))), k=r/uR, q=r*1.15;
    float main_=((.04+.3*(1.-k)*h)*step(.22,h)*smoothstep(-.1,.22,k)*(.4+1.1*vn(vec2(r*1.3+h*9.,uSeed)))*smoothstep(1.,.8,k/(.6+.4*h))*open)-abs(fract(s)-.5+zig(q,id)*.7+zig(q*2.7,id+4.)*.2)*.8976*r;
    float patch_=smoothstep(.42,.68,fbm(p*.28+uSeed+3.)), fine=.11*patch_*open-gap(p*.62+uSeed+(vn(p*2.3)-.5)*.35)*.8;
    return max(main_,fine)*smoothstep(1.,.86,k); }
  void main(){
    vec2 p=vP*uR; float r=length(p), n=fbm(vP*3.+uSeed); if (r>uR) discard;
    float beat=fract(uT*2.), wave=exp(-pow((r/uR-beat*1.1)*5.,2.)), grit=vn(p*9.+uSeed), wide=.8+.35*wave;
    float d=pitAt(p,r,wide), e=pitAt(p+vec2(.16,.16),length(p+vec2(.16,.16)),wide), l=pitAt(p+vec2(.07,-.09),length(p+vec2(.07,-.09)),wide);
    float open=smoothstep(-.01,.03,d), floor_=open*smoothstep(.02,.14,e), core=floor_*smoothstep(.06,.24,min(d,e)), rim=smoothstep(-.12,-.02,d)*(1.-open), lit=clamp(.5+(d-l)*5.,0.,1.);
    float mask=smoothstep(1.,.86,r/uR+(n-.5)*.22)*uOut*smoothstep(0.,.12,uT), strata=.6+.6*vn(vec2(p.x*2.+p.y*2.,e*26.));
    vec3 col=vec3(.13,.085,.05)*strata*open*(1.-floor_)*(.5+lit)+vec3(.02,.013,.009)*floor_+uColor*vec3(1.,.72,.6)*core*(.3+.6*wave)*(.2+1.2*n*grit)+vec3(1.3,.8,.3)*core*core*core*(.05+.5*wave)*smoothstep(.1,.35,r/uR)+vec3(.12,.09,.065)*rim*(.3+1.1*lit)*(.6+.7*grit);
    gl_FragColor=vec4(col*mask,(open*.97+rim*.45)*mask);
  }`;

// Vạt sáng phủ dọc đường rơi và bóng phủ lớn dần dưới đất.
const FS_FALL = /* glsl */`
  uniform vec3 uColor; uniform float uK; varying vec2 vUv;
  void main(){
    float x=abs(fract(vUv.x*2.)-.5)*2., n=smoothstep(.5,.9,vn(vec2(vUv.x*70.,vUv.y*2.-uK*9.)));
    gl_FragColor=vec4(uColor*smoothstep(0.,.8,x)*n*pow(max(vUv.y,0.),.6)*smoothstep(1.,.7,vUv.y)*uK*.7,0.);
  }`;
// Bóng đổ đúng hình hai lưỡi phủ, lớn dần khi phủ tới gần.
const FS_SHADE = /* glsl */`
  uniform float uK; varying vec2 vP;
  void main(){ vec2 q=abs(vP)/(.35+.6*uK); float d=max(length(q)-.95,q.y-.2-q.x*q.x*.95), soft=.28-.2*uK; gl_FragColor=vec4(0.,0.,0.,smoothstep(soft,-soft,min(d,max(q.x-.1,q.y-.3)))*.78*uK); }`;

const ROCKS = 26, FLUNG = 16, LINKS = 46, LEAVES = 44, PLATES = 5;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const TONE = new THREE.Color(), GREY = [1, 1, 1], IVORY = [1, 0.94, 0.8], CLAY = [1, 0.84, 0.68], BASALT = [0.62, 0.6, 0.68];
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// Mỏm đá nhọn sứt sẹo, chân nung đỏ.
function rockGeometry() {
  const g = new THREE.ConeGeometry(0.42, 2, 6, 4).translate(0, 1, 0).toNonIndexed(), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], h = (n) => { const s = Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7 + n) * 43758.5; return s - Math.floor(s) - 0.5; };
    p.setXYZ(i, x * (1 + h(1) * 0.6) + y * 0.08, y + (y < 1.9 ? h(2) * 0.25 : 0), z * (1 + h(3) * 0.6));
    const heat = Math.max(0, 1 - y / 0.7), v = 0.75 + h(4) * 0.4;
    col.push(0.3 * v + heat * 1.5, 0.26 * v + heat * 0.32, 0.225 * v + heat * 0.03);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Cung khối hình lưỡi liềm trong mặt XY, đầu ở góc 0, đuôi vót nhọn về phía góc dương; bán kính ngoài bằng 1.
function tailGeometry(span) {
  const g = new THREE.PlaneGeometry(1, 1, 40, 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) + 0.5, b = (p.getY(i) + 0.5) * TAU, a = (1 - s) * span, fat = s ** 0.8 * Math.min(1, (1 - s) * 6 + 0.04), r = 0.82 - 0.05 * (1 - s) + Math.cos(b) * 0.18 * fat;
    p.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * 0.075 * fat);
  }
  g.computeVertexNormals();
  return g;
}
// Đầu thú: hàm trên hoặc hàm dưới, khớp hàm ở gốc, mõm hướng +z.
function beastGeometry(upper) {
  const k = new Kit(), flesh = mat(0x5e0d08), dark = mat(0x2c0504), ivory = mat(0xfff2d8), eye = mat(0xffc060, 0, 0.5, 1);
  const fangs = (y, down, reach) => { for (let i = -5; i <= 5; i++) { const t = i / 5, size = Math.abs(i) === 2 ? 0.62 : 0.3 - 0.08 * Math.abs(t); k.add(new THREE.ConeGeometry(0.075 + size * 0.07, size, 6), ivory, [t * 0.36, y + (down ? -1 : 1) * size * 0.4, reach - t * t * 1.1], [down ? Math.PI : 0, 0, 0]); } };
  if (upper) {
    k.add(ball(1, 14, 10), flesh, [0, 0.42, 0.2], [0, 0, 0], [0.64, 0.5, 0.8]).add(ball(1, 14, 10), flesh, [0, 0.3, 1.02], [0.12, 0, 0], [0.42, 0.3, 0.86]).add(ball(0.17, 8, 6), dark, [0, 0.4, 1.82], [0, 0, 0], [1.2, 0.8, 0.8]);
    for (const s of [-1, 1]) {
      k.add(ball(1, 9, 7), dark, [s * 0.32, 0.78, 0.62], [0.45, s * 0.3, s * -0.5], [0.22, 0.08, 0.36]).add(ball(1, 8, 6), eye, [s * 0.4, 0.64, 0.84], [0.3, s * 0.5, s * -0.35], [0.13, 0.07, 0.15]).add(ball(1, 9, 7), flesh, [s * 0.46, 0.18, 0.35], [0, 0, 0], [0.24, 0.34, 0.46]);
      k.add(new THREE.ConeGeometry(0.2, 0.85, 5), dark, [s * 0.46, 1, -0.2], [-0.9, 0, s * -0.4]);
      for (let i = 0; i < 6; i++) k.add(new THREE.ConeGeometry(0.17, 1.2 - i * 0.08, 5), i % 2 ? dark : flesh, [s * (0.12 + i * 0.11), 0.85 - i * 0.17, -0.5 - (i % 2) * 0.12], [-1.5 + i * 0.05, 0, s * (-0.1 - i * 0.1)]);
    }
    for (let i = 0; i < 4; i++) k.add(ball(1, 8, 5), dark, [0, 0.56 - i * 0.02, 1.0 + i * 0.18], [0, 0, 0], [0.3 - i * 0.03, 0.06, 0.05]); // nếp nhăn sống mũi
    fangs(0.14, true, 1.72);
  } else {
    k.add(ball(1, 14, 8), flesh, [0, -0.16, 0.92], [-0.05, 0, 0], [0.38, 0.17, 0.92]).add(ball(1, 10, 7), dark, [0, -0.12, 0.15], [0, 0, 0], [0.5, 0.28, 0.5]);
    fangs(-0.04, false, 1.6);
  }
  return k.build();
}
// Búa đá của núi: cán chạy từ gốc xuống -y, đầu búa nằm dọc z.
const MAUL = 2.4;
function maulGeometry() {
  const k = new Kit(), rough = (x, y, z) => { const g = new THREE.BoxGeometry(x, y, z, 3, 3, 4).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)], edge = 1 - 0.14 * ((Math.abs(a) > x * 0.49) + (Math.abs(b) > y * 0.49) + (Math.abs(c) > z * 0.49) - 1); p.setXYZ(i, a * edge + chip(a, b, c, 1) * 0.13, b * edge + chip(a, b, c, 2) * 0.13, c * edge + chip(a, b, c, 3) * 0.16); } return g; };
  const stone = mat(0x9a8c7a, 0, 0.95), iron = mat(0x4a3f38, 0.5, 0.55), hot = mat(0xffa040, 0, 0.6, 0.9);
  k.add(rough(1.15, 1.1, 2), stone, [0, -MAUL, 0], [0, 0, 0], 1, true);
  for (const z of [-0.5, 0.5]) k.add(box(1.2, 1.16, 0.18), iron, [0, -MAUL, z]);
  for (const s of [-1, 1]) for (const [a, b] of [[0.32, 0.5], [-0.28, -0.6]]) k.add(box(0.06, 0.5, 0.08), hot, [s * 0.6, -MAUL + 0.06, a * 0.6], [b, 0, 0]);
  k.add(cyl(0.12, 0.17, MAUL - 0.4, 7), mat(0x5a4636, 0, 0.9), [0, -(MAUL - 0.4) / 2, 0]);
  for (const y of [-0.5, -1.1, -1.7]) k.add(cyl(0.2, 0.2, 0.12, 8), iron, [0, y, 0]);
  return k.build();
}
// Vành đất hất lên quanh hố: dốc thoải vào lòng, gãy răng cưa ở đỉnh. Bán kính đỉnh bằng 1.
function rimGeometry() {
  const n = 44, rows = [[0.62, -0.04], [0.8, 0.34], [0.95, 0.78], [1.06, 0.62], [1.2, 0.2], [1.36, -0.08]], pos = [];
  const at = (i, j) => { const a = ((i % n) / n) * TAU, [r, y] = rows[j], h = 0.55 + 0.9 * (chip(i % n, j, 1, 3) + 0.5) * (j > 0 && j < 5), w = r + chip(i % n, j, 2, 5) * 0.13; return [Math.sin(a) * w, y * h, Math.cos(a) * w]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) pos.push(...at(i, j), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i + 1, j + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const chip = (x, y, z, n) => { const s = Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7 + n) * 43758.5; return s - Math.floor(s) - 0.5; };
// Đá nguội, mỗi chiêu một loại: plate khối vỏ đất dày, slab phiến mỏng, shard mỏm gãy đầu, boulder tảng tròn, column cụm cột lục lăng.
const STONES = {
  plate: [() => new THREE.CylinderGeometry(0.92, 0.74, 0.5, 7, 2), 0.42, 0.14],
  slab: [() => new THREE.CylinderGeometry(1, 0.86, 0.3, 7, 2), 0.4, 0.13],
  shard: [() => new THREE.CylinderGeometry(0.13, 0.46, 1.9, 6, 4).translate(0, 0.95, 0), 0.55, 0.34, 0.1],
  boulder: [() => new THREE.IcosahedronGeometry(0.5, 1), 0.34, 0.16],
  meteor: [() => new THREE.IcosahedronGeometry(0.5, 1).translate(0, 0.75, 0), 0.5, 0.2], // nhấc lên để chỉ nửa đáy nung đỏ
};
function stoneGeometry(kind) {
  if (kind === 'column') {
    const pos = [];
    for (const [x, z, r, y] of [[0, 0, 0.36, 1.25], [0.6, 0.1, 0.33, 0.95], [-0.36, 0.5, 0.33, 0.8], [-0.4, -0.46, 0.34, 1.05], [0.3, -0.56, 0.31, 0.62]]) pos.push(...new THREE.CylinderGeometry(r, r * 1.04, 2, 6, 1).toNonIndexed().rotateX(chip(x, z, 1, 1) * 0.12).translate(x, y - 1, z).attributes.position.array);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }
  const [make, rim, rough, lean = 0] = STONES[kind], src = make(), g = src.index ? src.toNonIndexed() : src, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    p.setXYZ(i, x * (1 + chip(x, y, z, 1) * rim) + y * lean, y + chip(x, y, z, 2) * rough, z * (1 + chip(x, y, z, 3) * rim));
  }
  g.computeVertexNormals();
  return g;
}
// Vân đá: lớp trầm tích, hạt, khe nứt sẫm, mặt trên còn dính đất.
function stoneMaterial(hot = false) {
  const m = new THREE.MeshStandardMaterial({ color: 0x8d8478, flatShading: true, roughness: 0.96 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRk; varying float vHot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRk = (instanceMatrix*vec4(position,1.)).xyz + position*.35;' + (hot ? 'vHot = 1.-position.y;' : ''));
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRk; varying float vHot;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float rn=fbm(vRk.xy*2.6)*.5+fbm(vRk.zy*2.6+7.)*.5, bed=vn(vec2(vRk.y*7.+rn*3.,2.)), grit=vn(vRk.xz*26.+vRk.y*19.), gap=smoothstep(.93,.985,1.-abs(fbm(vRk.xy*1.5+3.)+fbm(vRk.zy*1.5+9.)-1.));
      diffuseColor.rgb*=(.45+.75*rn)*(.72+.45*bed)*(.8+.35*grit)*(1.-.4*gap);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.062,.043)*(.6+.8*grit),smoothstep(.55,.35,rn)*.7);`);
    if (hot) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat vein=smoothstep(.92,.985,1.-abs(fbm(vRk.xy*2.1)+fbm(vRk.zy*2.1+5.)-1.)), root=smoothstep(.55,1.,vHot+rn*.3-.15); diffuseColor.rgb*=.6; totalEmissiveRadiance+=vec3(1.5,.32,.03)*(vein*smoothstep(-.7,.7,vHot)*1.1+root*root*(.15+.4*grit));');
  };
  m.customProgramCacheKey = () => `bar-stone-${hot}`;
  return soften(m); // phiến đá to không được che quái và người chơi giữa đám đông
}
// Ngà và xương cắm trên đất: trơn bóng, thớ chạy dọc, gốc nhuốm nâu; sáng hơn hẳn đất đá chung quanh.
function ivoryMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xf6e6c4, roughness: 0.42 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRk = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRk;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float thew=vn(vec2(atan(vRk.x,vRk.z)*7.,vRk.y*1.4)), nick=smoothstep(.75,.95,vn(vec2(atan(vRk.x,vRk.z)*16.,vRk.y*2.2)));
      diffuseColor.rgb*=(.72+.4*thew)*(1.-.45*nick); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.085,.04),smoothstep(.55,-.1,vRk.y+thew*.3)*.85);`);
  };
  m.customProgramCacheKey = () => 'bar-ivory';
  return soften(m);
}
// Lưới lấy từ model về thành vật rời: vị trí trong GLB nén 16 bit nên phải bung ra số thực trước khi nhân ma trận.
function loose(part, matrix) {
  const g = part.geometry.clone(), p = g.attributes.position;
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]).flat(), 3));
  g.applyMatrix4(matrix);
  g.deleteAttribute('skinIndex');
  g.deleteAttribute('skinWeight');
  return g;
}
// Đầu sói hay cái sọ cắt từ mảnh trang phục: các tam giác gắn trọn vào xương `name`. Mặt hướng +z, tâm ở gốc.
function carve(part, skeleton, name) {
  const at = skeleton.bones.findIndex((b) => b.name === name), { skinIndex, skinWeight } = part.geometry.attributes, { index } = part.geometry, own = [];
  const on = (v) => { for (let c = 0; c < 4; c++) if (skinIndex.getComponent(v, c) === at && skinWeight.getComponent(v, c) > 0.98) return true; return false; };
  for (let i = 0; i < index.count; i += 3) {
    const f = [0, 1, 2].map((c) => index.getX(i + c));
    if (f.every(on)) own.push(...f);
  }
  return loose(part, M.multiplyMatrices(skeleton.bones[at].matrixWorld, skeleton.boneInverses[at])).setIndex(own).toNonIndexed().center();
}
// Tấm khiên đồng cong, đinh tán, mặt hướng +z.
function shieldGeometry() {
  const k = new Kit(), bronze = mat(0xd89244, 0.35, 0.4, 0.12), dark = mat(0x4a2a12, 0.3, 0.6), gold = mat(0xffc46a, 0.4, 0.35, 0.3);
  k.add(new THREE.CylinderGeometry(1, 0.94, 1.3, 9, 3, true, -0.36, 0.72), bronze, [0, 0, -1]);
  k.add(new THREE.CylinderGeometry(0.93, 0.87, 1.26, 7, 1, true, -0.36, 0.72), dark, [0, 0, -1]);
  const edge = (y) => [-0.36, -0.18, 0, 0.18, 0.36].map((a) => [Math.sin(a) * 0.98, y + (y > 0 ? 0.08 : -0.08) * Math.cos(a * 4.3), Math.cos(a) * 0.98 - 0.98]);
  for (const y of [-0.62, 0.62]) k.add(tube(edge(y), [0.05, 0.065, 0.05], 6, 10), gold);
  for (const s of [-1, 1]) k.add(tube([[s * 0.345, -0.62, -0.06], [s * 0.36, 0, -0.05], [s * 0.345, 0.62, -0.06]], [0.05, 0.055, 0.05], 6, 6), gold).add(tube([[s * 0.06, 0.1, 0.03], [s * 0.2, 0.2, 0.04], [s * 0.23, 0.42, 0]], [0.04, 0.034, 0.008], 5, 6), gold); // sừng chạm nổi
  k.add(ball(0.17, 10, 7), gold, [0, 0, 0.02], [0, 0, 0], [1, 1, 0.7]).add(new THREE.ConeGeometry(0.07, 0.24, 7), dark, [0, 0, 0.2], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) for (const y of [-0.42, -0.2, 0.5]) k.add(ball(0.04, 6, 4), dark, [s * 0.25, y, 0]);
  return k.build();
}

/** Tô sắt rèn theo đỉnh: xám loang vết búa, `heat(p)` từ 0 tới 1 ngả dần sang đỏ nung. */
function forge(geo, heat) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), cold = new THREE.Color(), hot = new THREE.Color(0xff7a1c);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.abs(Math.sin(v.x * 91 + v.y * 57) * Math.sin(v.z * 73 - v.y * 39));
    cold.setHex(0xb4aca2).multiplyScalar(0.45 + 0.75 * n).lerp(hot, clamp01(heat(v) * (0.6 + 0.6 * n))).toArray(c, i * 3);
  }
  return geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

/** Độ đậm của dấu đất: đặc tới `win` giây cuối thì mờ dần. */
export const scarOut = (o) => clamp01((o.dur - o.t) / o.win);
/** Dấu đất có giới hạn: quá `cap` vết thì vết nằm lâu nhất bắt đầu mờ sớm chứ không tắt phụt; vết cùng hình ngay chỗ đó cũng nhường, kẻo chém một chỗ là đất đen kịt. */
export function giveWay(scars, { x, z, form }, cap = 9) {
  const staying = scars.filter((o) => o.dur - o.t > o.win), oldest = staying.length >= cap && staying.reduce((a, b) => (b.t > a.t ? b : a));
  for (const o of staying) if (o === oldest || (o.form === form && Math.hypot(o.x - x, o.z - z) < 1.3)) o.dur = o.t + o.win;
}

/**
 * Hiệu ứng riêng của Man Tộc. Pool gắn vào `effects.kinds` nên Effects lo cả bước mỗi khung lẫn dọn khi đổi vùng.
 * Dựng trước postfx.warm() để mọi shader được biên dịch lúc nạp.
 */
export class BarFx {
  constructor({ scene, effects, particles }) {
    this.particles = particles;
    this.p = { x: 0, y: 0, z: 0, dir: [0, 1, 0] };
    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make(); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = (o, dt) => step.call(this, o, dt); // Effects gọi step với `this` của nó
      for (let i = 0; i < n; i++) pool.acquire();
      while (pool.active.length) pool.release(pool.active[0]);
      effects.kinds.push(pool);
      return pool;
    };
    const { parts, skeleton, group } = createRig('barbarian');
    group.updateMatrixWorld(true);
    this.forged = [this.#forge(parts.weapon0, skeleton), this.#forge(parts.weapon3 ?? parts.weapon0, skeleton)];
    this.howler = { geo: carve(parts.armorbit_wolf, skeleton, 'head'), map: parts.armorbit_wolf.material.map, glow: parts.armorbit_wolf.material.emissiveMap };
    this.trophy = { geo: carve(parts.armor0, skeleton, 'head'), material: this.forged[0].material.clone() };
    this.trophy.material.color.multiplyScalar(1.8); // sọ bay giữa đám quái phải trắng hơn cái đang đội
    this.rock = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
    this.rockGeo = rockGeometry();
    this.tubeGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 6, true).translate(0, 0.5, 0);
    this.stone = stoneMaterial();
    this.lava = stoneMaterial(true);
    this.ivory = ivoryMaterial();
    this.shardGeo = stoneGeometry('shard');
    this.plateGeo = stoneGeometry('plate');
    this.slabGeo = stoneGeometry('slab');
    this.boulderGeo = stoneGeometry('boulder');
    this.meteorGeo = stoneGeometry('meteor');
    this.columnGeo = stoneGeometry('column');
    this.fangGeo = tube([[0, -0.2, 0], [0, 0.5, 0.12], [0, 1, 0.02], [0, 1.4, -0.3]], [0.27, 0.22, 0.13, 0.008], 9, 12);
    this.ribGeo = tube([[0, -0.2, 0], [0, 0.55, 0.4], [0, 1.3, 0.38], [0, 1.85, -0.2]], [0.1, 0.12, 0.09, 0.015], 8, 14);
    this.tailGeo = tailGeometry(1.9);
    this.shouts = kind(6, () => this.#makeShout(), this.stepShout);
    this.rocks = kind(7, () => this.#makeRocks(), this.stepRocks);
    this.gales = kind(4, () => this.#makeGale(), this.stepGale);
    this.flings = kind(3, () => this.#makeFling(), this.stepFling);
    this.scars = kind(4, () => this.#makeScar(), this.stepScar);
    this.chops = kind(4, () => this.#makeChop(), this.stepChop);
    this.mauls = kind(1, () => this.#makeMaul(), this.stepMaul);
    this.pits = kind(1, () => this.#makePit(), this.stepPit);
    this.beasts = kind(1, () => this.#makeBeast(), this.stepBeast);
    this.wolves = kind(1, () => this.#makeWolf(), this.stepWolf);
    this.flags = kind(1, () => this.#makeFlag(), this.stepFlag);
    this.whirls = kind(1, () => this.#makeWhirl(), this.stepWhirl);
    this.wraths = kind(1, () => this.#makeWrath(), this.stepWrath);
    this.axes = kind(8, () => this.#makeAxe(), this.stepAxe);
    this.tosses = kind(4, () => this.#makeToss(), this.stepToss);
    this.chains = kind(3, () => this.#makeChain(), this.stepChain);
    this.quakes = kind(1, () => this.#makeQuake(), this.stepQuake);
    this.titans = kind(1, () => this.#makeTitan(), this.stepTitan);
    this.shells = kind(1, () => this.#makeShell(), this.stepShell);
    this.elders = kind(3, () => this.#makeElder(), this.stepElder);
  }

  // Lấy rìu ngay trong model: đưa lưới về hệ của xương vũ khí rồi bỏ phần gắn xương, dời gốc về giữa cán.
  #forge(part, skeleton) {
    const bone = skeleton.bones.findIndex((b) => b.name === 'weapon'), g = loose(part, skeleton.boneInverses[bone]).translate(0, -0.35, 0);
    const m = part.material;
    return { geo: g, material: new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, emissiveMap: m.emissiveMap, emissive: m.emissive.clone(), emissiveIntensity: 2.4, color: m.color.clone(), alphaTest: m.alphaTest, side: THREE.DoubleSide }) };
  }

  #solid(geo, material, scale = 1) {
    const o = new THREE.Mesh(geo, material);
    o.scale.setScalar(scale);
    o.castShadow = true;
    o.frustumCulled = false;
    return o;
  }
  // Viền đen quanh khối đặc.
  #rim(geo, fat) {
    this.dark ??= new THREE.MeshBasicMaterial({ color: 0x080504, side: THREE.BackSide });
    const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * fat, p.getY(i) + n.getY(i) * fat, p.getZ(i) + n.getZ(i) * fat);
    const o = new THREE.Mesh(g, this.dark);
    o.frustumCulled = false;
    return o;
  }
  #sheet(geo, u, fs, order = 2, vs = VS_BODY) {
    const o = new THREE.Mesh(geo, fxMaterial(Object.assign(u, { uCalm: CALM }), vs, fs));
    o.renderOrder = order;
    o.frustumCulled = false;
    return o;
  }
  #flat(u, fs, y = 0.06) {
    const o = this.#sheet(FLAT, u, fs, 1, VS_FLAT);
    o.position.y = y;
    return o;
  }
  #spawn(pool, x, z, duration, more) {
    const o = pool.acquire();
    Object.assign(o, { t: 0, dur: duration, out: 0, drip: 0 }, more);
    o.obj.position.set(x, 0, z);
    o.obj.visible = true;
    if (o.u?.uSeed) o.u.uSeed.value = Math.random() * 40;
    if (o.u?.uT) o.u.uT.value = 0;
    return o;
  }
  // Thứ bám theo người: sống tới khi `valid` sai rồi mờ trong `fade` giây. Trả về độ hiện, âm là xong.
  #linger(o, dt, fade) {
    if (o.out || !o.valid()) o.out += dt || 1e-4;
    o.u.uT.value = o.t;
    o.u.uOut.value = clamp01(o.t / 0.12) * (1 - clamp01(o.out / fade));
    return o.out < fade;
  }
  #emit(x, y, z, count, color, color2, more) { this.particles.emit(Object.assign(this.p, { x, y, z, count, color, color2, radius: 0.2, spread: 0.8, speed: 1, up: 1, gravity: 0, drag: 1, size: 0.12, life: 0.6, blend: 'add' }, more)); }

  // ---- Sóng thét
  #makeShout() {
    const u = { uColor: { value: new THREE.Color() }, uK: { value: 0 }, uArc: { value: 7 }, uSeed: { value: 0 }, uR: { value: 1 } }, obj = new THREE.Group();
    const forms = {}, wall = this.#sheet(this.tubeGeo, u, FS_WALL, 3);
    for (const kind in VOICES) obj.add(forms[kind] = this.#flat(u, VOICES[kind]));
    obj.add(wall);
    return { obj, u, forms, wall };
  }
  /** `kind` chọn hình trong VOICES; `arc` radian quanh `yaw`, bỏ trống là tỏa tròn. `strong` dựng vách bụi cao. */
  shout(x, z, { radius, kind = 'air', yaw = 0, arc = 7, color = 0xffb52e, duration = 0.5, strong = false }) {
    const o = this.#spawn(this.shouts, x, z, duration, { r: radius, tall: strong ? 3 : 0.8 });
    o.obj.rotation.y = yaw;
    for (const id in o.forms) o.forms[id].visible = id === kind;
    o.forms[kind].scale.set(radius, 1, radius);
    o.wall.visible = kind === 'air';
    o.u.uColor.value.set(color);
    o.u.uArc.value = arc;
    o.u.uR.value = radius;
    this.stepShout(o);
  }
  stepShout(o) {
    const k = clamp01(o.t / o.dur), r = o.r * Math.max(0.05, 1 - (1 - k) ** 1.7) * 0.95;
    o.u.uK.value = k;
    o.wall.scale.set(r, o.tall * Math.sin(Math.min(1, k * 1.6 + 0.15) * Math.PI * 0.5), r);
    return k >= 1;
  }

  // ---- Lá khô, đất vụn bị thổi bạt
  #makeGale() {
    this.leafGeo ??= new THREE.CircleGeometry(0.15, 5).scale(0.62, 1.35, 1);
    this.leaf ??= new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
    const obj = new THREE.InstancedMesh(this.leafGeo, this.leaf, LEAVES), c = new THREE.Color();
    for (let i = 0; i < LEAVES; i++) obj.setColorAt(i, c.set([0x7a4e22, 0x5a4426, 0x8f6a2c, 0x4a3524][i % 4]));
    obj.frustumCulled = false;
    return { obj, list: Array.from({ length: LEAVES }, () => ({ a: 0, r: 0, go: 0, y: 0, up: 0, spin: 0, size: 1 })) };
  }
  /** `pull`: bị hút ngược về tâm thay vì thổi ra. */
  gale(x, z, { radius, yaw = 0, arc = TAU, pull = false }) {
    const o = this.#spawn(this.gales, x, z, 1.25);
    for (const l of o.list) Object.assign(l, { a: yaw + (Math.random() - 0.5) * arc, r: 0.7 + Math.random() * radius * 0.45, go: radius * (0.35 + Math.random() * 0.5), y: 0.1 + Math.random() * 0.5, up: 0.6 + Math.random() * 1.7, spin: 5 + Math.random() * 9, size: 0.7 + Math.random() * 0.9 });
    if (pull) for (const l of o.list) { l.r += l.go; l.go = 1.1 - l.r; }
    this.stepGale(o);
  }
  stepGale(o) {
    const k = clamp01(o.t / o.dur), push = 1 - (1 - k) ** 3, shrink = 1 - clamp01((k - 0.75) / 0.25);
    o.list.forEach((l, i) => {
      const r = l.r + l.go * push, a = l.a + Math.sin(o.t * 5 + i) * 0.05;
      E.set(o.t * l.spin + i, a, o.t * l.spin * 0.7);
      o.obj.setMatrixAt(i, M.compose(P.set(Math.sin(a) * r, l.y + 4 * l.up * k * (1 - k), Math.cos(a) * r), Q.setFromEuler(E), S.setScalar(l.size * shrink)));
    });
    o.obj.instanceMatrix.needsUpdate = true;
    return k >= 1;
  }

  // ---- Đá văng theo vòng cầu, rơi xuống nảy một nhịp rồi nằm lại
  #makeFling() {
    this.hurled = (this.hurled ?? 0) + 1;
    const obj = new THREE.InstancedMesh(this.boulderGeo, this.hurled % 2 ? this.lava : this.stone, FLUNG);
    for (let i = 0; i < FLUNG; i++) obj.setColorAt(i, TONE.setRGB(1, 1, 1));
    obj.castShadow = obj.receiveShadow = true;
    obj.frustumCulled = false;
    return { obj, n: 0, list: Array.from({ length: FLUNG }, () => ({})) };
  }
  fling(x, z, { n = FLUNG, radius, high = 2.5, size = 0.6, y = 0.2, from = 0.4, yaw = 0, arc = TAU, hot = false, dur = 2 }) {
    const o = this.#spawn(this.flings, x, z, dur, { n }), R = Math.random;
    o.obj.material = hot ? this.lava : this.stone;
    o.obj.geometry = hot ? this.meteorGeo : this.boulderGeo;
    for (let i = 0; i < n; i++) {
      const a = yaw + ((i + R() * 0.8) / n - 0.5) * arc, top = high * (0.45 + R() * 0.75);
      Object.assign(o.list[i], { s: Math.sin(a), c: Math.cos(a), from: from * (0.5 + R()), go: radius * (0.5 + R() * 0.6), y, top, size: size * (0.45 + R() * 0.85), spin: 4 + R() * 7, time: 0.3 + 0.2 * Math.sqrt(top) });
    }
    this.stepFling(o);
  }
  stepFling(o) {
    const sink = clamp01((o.t - o.dur + 0.4) / 0.4);
    for (let i = 0; i < FLUNG; i++) {
      if (i >= o.n) { o.obj.setMatrixAt(i, ZERO); continue; }
      const l = o.list[i], k = clamp01(o.t / l.time), b = clamp01((o.t - l.time) / 0.24), d = l.from + (l.go - l.from) * (k * 0.86 + b * 0.14), turn = l.spin * (o.t < l.time ? o.t : l.time + b * 0.1);
      E.set(turn, i, turn * 0.6);
      o.obj.setMatrixAt(i, M.compose(P.set(l.s * d, l.y * (1 - k) + 4 * l.top * k * (1 - k) + l.top * 0.4 * b * (1 - b) + l.size * (0.22 - sink), l.c * d), Q.setFromEuler(E), S.setScalar(l.size)));
    }
    o.obj.instanceMatrix.needsUpdate = true;
    return o.t >= o.dur;
  }

  // ---- Dấu dưới đất: hình trong SCARS
  #makeScar() {
    const u = { uColor: { value: new THREE.Color() }, uSize: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uOut: { value: 1 }, uSeed: { value: 0 } }, obj = new THREE.Group(), forms = {};
    for (const form in SCARS) obj.add(forms[form] = this.#sheet(FLAT, u, SCARS[form], 0, VS_SCAR));
    obj.position.y = 0.05;
    return { obj, u, forms };
  }
  /** Tâm vết ở (x, z), nửa rộng và nửa dài `size` tính bằng mét, chiều dài theo `yaw`. */
  scar(x, z, { form, size, yaw = 0, color = 0xff6a1a, dur = 7 }) {
    giveWay(this.scars.active, { x, z, form });
    const o = this.#spawn(this.scars, x, z, dur, { x, z, form, win: Math.min(2.2, dur * 0.35) });
    o.obj.position.y = 0.05 + Math.random() * 0.02;
    o.obj.rotation.y = yaw;
    for (const id in o.forms) o.forms[id].visible = id === form;
    o.forms[form].scale.set(size[0], 1, size[1]);
    o.u.uSize.value.set(...size);
    o.u.uColor.value.set(color);
    this.stepScar(o);
  }
  stepScar(o) {
    o.u.uT.value = o.t;
    o.u.uOut.value = scarOut(o);
    return o.t >= o.dur;
  }

  #molten(geo, u, { deep = [0.16, 0.016, 0.003], mid = [0.75, 0.11, 0.008], top = [1.6, 0.6, 0.09] } = {}, order = 4) {
    const v = (c) => ({ value: new THREE.Vector3(...c) }), o = this.#sheet(geo, { uK: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 }, ...u, uDeep: v(deep), uMid: v(mid), uTop: v(top) }, FS_MOLTEN, order);
    o.material.depthWrite = true;
    return o;
  }
  // ---- Rìu lửa chém chéo: mặt chém luôn quay về máy quay nên hai nhát lúc nào cũng thành chữ X
  #makeChop() {
    const u = { uK: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 } }, obj = new THREE.Group(), slant = new THREE.Group(), spin = new THREE.Group();
    const axe = this.#solid(this.forged[1].geo, this.forged[1].material), tail = this.#molten(this.tailGeo, u);
    axe.quaternion.setFromRotationMatrix(M.makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)));
    spin.add(axe, tail);
    slant.add(spin);
    obj.add(slant);
    obj.rotation.set(-0.85, Math.PI / 4, 0, 'YXZ');
    return { obj, u, slant, spin, axe, tail };
  }
  /** `side` 1 hoặc -1: chém từ trên phải hay trên trái xuống. */
  chop(x, z, { side, size = 3 }) {
    const o = this.#spawn(this.chops, x, z, 0.56, { side, size });
    o.obj.position.y = 1.5;
    o.slant.scale.set(side, 1, 1);
    o.slant.rotation.z = side * 0.6;
    o.spin.position.x = -0.82 * size;
    o.tail.scale.setScalar(size);
    o.size = size * 0.72;
    o.axe.position.x = size * 0.42;
    this.stepChop(o);
  }
  stepChop(o) {
    const k = clamp01(o.t / 0.2);
    o.u.uT.value = o.t;
    o.u.uK.value = clamp01((o.t - 0.24) / 0.32) * 0.9;
    o.axe.scale.setScalar(o.size * (1 - clamp01((o.t - 0.38) / 0.16)) + 1e-3);
    o.spin.rotation.z = 0.95 - 1.75 * (1 - (1 - k) ** 2);
    return o.t >= o.dur;
  }

  // ---- Búa đá móc từ sau lưng qua mặt đất rồi hất lên, hết đà thì vỡ vụn
  #makeMaul() {
    const obj = new THREE.Group(), arm = this.#solid(maulGeometry(), makeMaterial(0xff8a2a));
    obj.add(arm);
    return { obj, arm };
  }
  maul(target, { delay, valid }) { this.stepMaul(this.#spawn(this.mauls, target.x, target.z, delay + 0.42, { target, delay, valid }), 0); }
  stepMaul(o, dt) {
    const k = o.t / o.delay, up = clamp01((o.t - o.delay) / 0.42);
    if (k < 1) {
      if (!o.valid()) return true;
      Object.assign(o, { x: o.target.x, z: o.target.z, yaw: o.target.yaw });
    }
    const a = k < 1 ? -1.6 + 2.1 * k * k : 0.5 + 1.75 * (1 - (1 - up) ** 2), s = Math.sin(o.yaw), c = Math.cos(o.yaw), d = 0.5 + Math.sin(a) * MAUL, y = 2.1 - Math.cos(a) * MAUL;
    o.obj.position.set(o.x + s * 0.5, 2.1, o.z + c * 0.5);
    o.obj.rotation.y = o.yaw;
    o.arm.rotation.x = -a;
    o.arm.scale.setScalar(0.4 + 0.6 * clamp01(k * 2.5));
    if (k > 0.8 && (o.drip -= dt) <= 0) {
      o.drip = 0.02;
      this.#emit(o.x + s * d, Math.max(0.2, y), o.z + c * d, 5, 0x9a8468, 0x241a12, { radius: 0.5, speed: 1.6, up: 0.6, gravity: 5, size: 0.5, life: 0.6, blend: 'normal' });
    }
    if (up < 1) return false;
    this.fling(o.x + s * d, o.z + c * d, { n: 12, radius: 2.7, high: 0.6, size: 0.6, y, from: 0.8, dur: 1.5 });
    this.#emit(o.x + s * d, y, o.z + c * d, 18, 0x9a8468, 0x241a12, { radius: 0.6, speed: 2.4, up: 0.8, gravity: 3, size: 0.7, life: 0.8, blend: 'normal' });
    return true;
  }

  // ---- Hố thiên thạch: vành đất hất lên quanh lòng hố cháy
  #makePit() {
    const obj = new THREE.InstancedMesh(rimGeometry(), this.stone, 1);
    obj.setColorAt(0, TONE.setRGB(0.95, 0.72, 0.5));
    obj.castShadow = obj.receiveShadow = true;
    obj.frustumCulled = false;
    return { obj };
  }
  pit(x, z, { radius, dur = 2 }) {
    this.stepPit(this.#spawn(this.pits, x, z, dur, { radius, yaw: Math.random() * TAU }));
    this.scar(x, z, { form: 'pit', size: [radius * 1.25, radius * 1.25], dur: dur + 10 });
    this.fling(x, z, { radius: radius * 1.55, high: 3.2, size: 0.85, from: radius * 0.4, hot: true, dur });
  }
  stepPit(o) {
    const k = clamp01(o.t / 0.14) - 1, up = 1 + 2.2 * k ** 3 + 1.2 * k ** 2, sink = clamp01((o.t - o.dur + 0.45) / 0.45);
    E.set(0, o.yaw, 0);
    o.obj.setMatrixAt(0, M.compose(P.set(0, -sink * sink * 1.2, 0), Q.setFromEuler(E), S.set(o.radius * (0.8 + 0.2 * up), 1.05 * up, o.radius * (0.8 + 0.2 * up))));
    o.obj.instanceMatrix.needsUpdate = true;
    return o.t >= o.dur;
  }

  // ---- Thú máu ngoạm con mồi
  #makeBeast() {
    const u = { uK: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 } }, obj = new THREE.Group(), [upper, lower] = [true, false].map((top) => this.#sheet(beastGeometry(top), u, FS_BEAST, 4, VS_BEAST));
    for (const m of [upper, lower]) Object.assign(m.material, { side: THREE.FrontSide, depthWrite: true });
    obj.add(upper, lower);
    return { obj, u, upper, lower };
  }
  /** Lơ lửng há hàm suốt `delay` giây rồi sập đúng nhịp trúng. Đầu luôn nghiêng mặt cho máy quay thấy nanh. */
  beast(prey, { yaw, delay, valid = () => true }) {
    const side = Math.sin(yaw - Math.PI / 4) >= 0 ? 1 : -1, o = this.#spawn(this.beasts, prey.x, prey.z, delay + 0.95, { prey, delay, valid });
    o.obj.rotation.set(0.5, Math.PI / 4 + side * 1.15, 0, 'YXZ');
    this.stepBeast(o, 0);
  }
  stepBeast(o, dt) {
    const k = clamp01(o.t / o.delay), past = o.t - o.delay, snap = k ** 5, size = 1.5 * (0.55 + 0.45 * clamp01(k * 2)), y = o.obj.rotation.y;
    if (past < 0) {
      if (!o.valid()) return true;
      Object.assign(o, { x: o.prey.x, z: o.prey.z });
    }
    const worry = past > 0 ? Math.sin(past * 34) * 0.12 * Math.exp(-past * 5) : 0, back = (1.25 + 0.7 * (1 - snap)) * size; // ngoạm rồi giật lắc
    o.obj.scale.setScalar(size);
    o.obj.position.set(o.x - Math.sin(y) * back * 0.88, 1.75 + 1.5 * (1 - snap), o.z - Math.cos(y) * back * 0.88);
    o.obj.rotation.z = worry;
    o.upper.rotation.x = -0.12 - 0.6 * Math.sin(k * Math.PI * 0.5) * (1 - snap);
    o.lower.rotation.x = 0.1 + 0.95 * Math.sin(k * Math.PI * 0.5) * (1 - snap);
    o.u.uT.value = o.t;
    o.u.uK.value = past < 0 ? 0.5 * (1 - clamp01(k * 3)) : clamp01((past - 0.42) / 0.53);
    if (past > -0.05 && (o.drip -= dt) <= 0) { // máu nhỏ thành dòng từ kẽ nanh
      o.drip = 0.03;
      this.#emit(o.x, 1.1, o.z, 5, 0x7a0a06, 0x1c0202, { radius: 0.7, spread: 0.6, speed: 1.6, gravity: 12, size: 0.24, life: 0.7, blend: 'normal' });
    }
    return o.t >= o.dur;
  }

  // ---- Hồn sói hú trên đầu
  #makeWolf() {
    const { geo, map, glow } = this.howler, u = { uColor: { value: new THREE.Color(0xff9a34) }, uMap: { value: map }, uGlow: { value: glow }, uK: { value: 0 }, uSeed: { value: 0 } }, obj = new THREE.Group();
    const head = this.#sheet(geo, u, FS_GHOST, 4);
    head.material.side = THREE.FrontSide;
    head.material.depthWrite = true; // chỉ hiện lớp vỏ gần mắt nhất, khỏi lộ khối bên trong
    const hull = this.#sheet(geo, { uFat: { value: 0.022 }, uK: u.uK, uSeed: u.uSeed, uMap: u.uMap }, FS_HULL, 3, VS_HULL);
    hull.material.side = THREE.BackSide;
    head.add(hull);
    obj.add(head);
    return { obj, u, head };
  }
  wolf(target) {
    const o = this.#spawn(this.wolves, target.x, target.z, 1.35, { target }), side = Math.sin(target.yaw - Math.PI / 4) >= 0 ? 1 : -1;
    o.obj.rotation.y = Math.PI / 4 + side * 1.1; // luôn nghiêng mặt cho máy quay thấy mõm ngửa lên
    this.stepWolf(o);
  }
  stepWolf(o) {
    const k = clamp01(o.t / o.dur), out = 1 - (1 - k) ** 3;
    o.u.uK.value = k;
    o.obj.position.set(o.target.x, 3.5 + out * 1.1, o.target.z); // hẳn trên đầu người, không dính vào thân
    o.head.position.z = 0.2 + out * 0.8;
    o.head.rotation.x = -0.25 - 0.6 * out; // ngửa cổ dần
    o.head.scale.setScalar(4 + 2.8 * out);
    return k >= 1;
  }

  // ---- Cờ trận cắm sau lưng
  #makeFlag() {
    const u = { uT: { value: 0 }, uSeed: { value: 3 } }, obj = new THREE.Group(), k = new Kit(), wood = mat(0x4a3220, 0, 0.9), iron = mat(0x6a6460, 0.6, 0.5), bone = mat(0xcdbb94, 0, 0.7);
    k.add(cyl(0.05, 0.065, 4.3, 7), wood, [0, 2.15, 0]);
    k.add(cyl(0.035, 0.035, 1.7, 6).rotateZ(Math.PI / 2), wood, [0, 3.65, 0.05]);
    k.add(new THREE.ConeGeometry(0.11, 0.55, 6), iron, [0, 4.55, 0]);
    for (const s of [-1, 1]) k.add(tube([[s * 0.06, 4.05, 0], [s * 0.4, 4.1, 0], [s * 0.55, 4.5, 0]], [0.07, 0.055, 0.005], 6, 8), bone);
    skull(k, bone, mat(0x1a120c, 0, 1), [0, 4.02, 0.06], 0.17);
    const cloth = this.#sheet(new THREE.PlaneGeometry(1.65, 2.6, 22, 26).translate(0, 2.35, 0.1), u, FS_FLAG, 0, VS_FLAG);
    cloth.material.depthWrite = true;
    obj.add(this.#solid(k.build(), makeMaterial(0xffb52e)), cloth);
    return { obj, u };
  }
  flag(x, z, yaw) {
    const o = this.#spawn(this.flags, x, z, 7);
    o.obj.scale.setScalar(1.2);
    o.obj.rotation.y = yaw;
    this.stepFlag(o);
  }
  stepFlag(o) {
    const k = clamp01(o.t / 0.16), sink = clamp01((o.t - o.dur + 0.35) / 0.35);
    o.u.uT.value = o.t;
    o.obj.position.y = -5 * (1 - k) ** 2 - 6 * sink * sink;
    o.obj.rotation.z = Math.exp(-o.t * 7) * Math.sin(o.t * 40) * 0.09;
    return o.t >= o.dur;
  }

  // ---- Đá nhọn: miệng hố tròn hoặc sống đá chạy dọc khe nứt
  #makeRocks() {
    this.made = (this.made ?? 0) + 1; // bản dựng sẵn mang đủ ba chất đá để postfx.warm() biên dịch hết từ lúc nạp
    const obj = new THREE.InstancedMesh(this.rockGeo, [this.rock, this.stone, this.lava, this.ivory][this.made % 4], ROCKS);
    for (let i = 0; i < ROCKS; i++) obj.setColorAt(i, TONE.setRGB(1, 1, 1));
    obj.castShadow = obj.receiveShadow = true;
    obj.frustumCulled = false;
    return { obj, n: 0, list: Array.from({ length: ROCKS }, () => ({ x: 0, z: 0, yaw: 0, tilt: 0, h: 1, at: 0 })) };
  }
  #paint(o, tone) {
    for (let i = 0; i < ROCKS; i++) o.obj.setColorAt(i, TONE.setRGB(...tone).multiplyScalar(0.82 + Math.random() * 0.36));
    o.obj.instanceColor.needsUpdate = true;
  }
  // `list(i)` trả về chỗ đứng của từng tảng; `geo` là loại đá, `hot` là đá nung, `tone` nhân vào màu đá.
  #pile(x, z, dur, n, geo, list, hot = false, tone = GREY) {
    const o = this.#spawn(this.rocks, x, z, dur, { n });
    o.obj.geometry = geo;
    o.obj.material = hot ? this.lava : tone === IVORY ? this.ivory : this.stone;
    this.#paint(o, tone);
    for (let i = 0; i < n; i++) Object.assign(o.list[i], { y: 0, w: 0, ebb: 0, deep: 0 }, list(i));
    this.stepRocks(o);
  }
  /** Vật trồi lên quanh cú nện. `form`: ring vành mỏm nhọn, stomp cụm cột đá gợn thành sóng, rage cột đá nung, cone phiến đất bật hình nón, fangs hai hàng nanh cắm lại, ribs lồng xương bung ra, ranks ba hàng mũi giáo đất, quake phiến đất nâu mỏng, titan vỏ đất vỡ toác. */
  crater(x, z, { radius, form = 'ring', yaw = 0, hot = false }) {
    const R = Math.random, at = (a, r) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a });
    const spikes = (n, near, far, size, tilt, late = 0.05) => this.#pile(x, z, 1.5, n, this.shardGeo, (i) => ({ ...at((i / n) * TAU + R() * 0.4, radius * (near + R() * (far - near))), tilt: tilt + R() * 0.35, h: size * (0.55 + R() * 0.6), at: R() * late }), hot);
    if (form === 'stomp') {
      this.#pile(x, z, 1.7, 22, this.columnGeo, (i) => {
        const inner = i < 8, a = inner ? i / 8 : (i - 8) / 14, r = radius * (inner ? 0.44 : 0.86) * (0.95 + R() * 0.1);
        return { ...at(a * TAU + R() * 0.12, r), tilt: 0.14 + R() * 0.16, h: (inner ? 0.62 : 0.95) * (0.75 + R() * 0.5), w: (inner ? 0.72 : 0.98) * (0.9 + R() * 0.25), deep: 1.5, at: inner ? 0.02 : 0.13 + R() * 0.03, ebb: inner ? 0.34 : 0.62 };
      }, false, BASALT);
    } else if (form === 'rage') {
      this.#pile(x, z, 2, 13, this.shardGeo, (i) => ({ ...at((i / 13) * TAU + R() * 0.3, i % 2 ? 2.5 + R() * 0.5 : 4.2 + R()), tilt: 0.3 + R() * 0.25, h: (i % 2 ? 1.6 : 0.85) * (0.75 + R() * 0.45), w: i % 2 ? 1.5 : 1.15, at: i % 2 ? R() * 0.04 : 0.1 + R() * 0.06 }), true);
    } else if (form === 'cone') { // phiến đất dựng dần về phía xa như sóng trước mũi thuyền
      this.#pile(x, z, 1.75, 14, this.slabGeo, (i) => {
        const row = i < 2 ? 0 : i < 5 ? 1 : i < 9 ? 2 : 3, n = row + 2, first = [0, 2, 5, 9][row], a = yaw + ((i - first + 0.5) / n - 0.5) * 1.15 + (R() - 0.5) * 0.12;
        return { ...at(a, radius * (0.36 + row * 0.21) * (0.95 + R() * 0.1)), tilt: -0.45 - row * 0.2 - R() * 0.25, h: 1.1 + row * 0.25, w: (0.4 + row * 0.13) * (0.85 + R() * 0.35), y: 0.1 + row * 0.1, deep: 1.3, at: row * 0.035 };
      }, false, CLAY);
    } else if (form === 'fangs') {
      this.#pile(x, z, 3.3, 14, this.fangGeo, (i) => {
        const side = i % 2 ? 1 : -1, t = (i >> 1) / 3 - 1, a = yaw + side * Math.PI / 2 + t * 0.95 * side, big = Math.abs(t) < 0.4;
        return { ...at(a, radius * (0.95 + R() * 0.1)), tilt: -0.05 - R() * 0.25, h: (big ? 1 : 0.62) * (0.85 + R() * 0.3), w: big ? 0.95 : 0.7, deep: 1.7, at: R() * 0.05 };
      }, false, IVORY);
    } else if (form === 'ribs') {
      this.#pile(x, z, 4.2, 10, this.ribGeo, (i) => {
        const side = i % 2 ? 1 : -1, d = ((i >> 1) - 2) * 0.5, size = 1 - Math.abs(d) * 0.35;
        return { x: Math.sin(yaw) * d + Math.cos(yaw) * side * 0.58, z: Math.cos(yaw) * d - Math.sin(yaw) * side * 0.58, yaw: yaw + side * Math.PI / 2, tilt: 0.42 + R() * 0.2, h: 1.4 * size, w: 1.35, deep: 2.8, at: (i >> 1) * 0.03 };
      }, false, IVORY);
    } else if (form === 'ranks') { // ba hàng mũi đất nhọn chĩa ra ngoài, trồi lên rồi thụt xuống lần lượt như quân dậm bước
      this.#pile(x, z, 2.2, 24, this.shardGeo, (i) => {
        const row = i % 3;
        return { ...at((i / 24) * TAU + R() * 0.12, radius * (0.36 + row * 0.24) * (0.95 + R() * 0.1)), tilt: 0.75 + R() * 0.2, h: (0.55 + row * 0.16) * (0.8 + R() * 0.4), w: 0.7 + row * 0.12, deep: 1.6, at: row * 0.13 + R() * 0.03, ebb: 0.5 };
      }, false, CLAY);
    } else if (form === 'quake') { // tảng đất nâu đội nghiêng suốt lúc rung
      this.#pile(x, z, 5, 22, this.slabGeo, (i) => { const big = i % 3 === 0; return { ...at((i / 22) * TAU * 3 + R() * 0.5, radius * (0.28 + 0.62 * Math.sqrt((i % 11) / 10)) * (0.9 + R() * 0.16)), tilt: (big ? -0.7 : -0.3) - R() * 0.5, h: big ? 2 + R() : 1.1 + R() * 0.5, w: big ? 0.8 + R() * 0.45 : 0.3 + R() * 0.35, y: big ? 0.3 : 0.1, deep: 1.7, at: (i % 11) * 0.02 + R() * 0.05 }; }, false, CLAY);
    } else if (form === 'titan') {
      this.#pile(x, z, 3, 12, this.plateGeo, (i) => ({ ...at((i / 12) * TAU + R() * 0.25, radius * (i % 2 ? 0.76 : 0.42)), tilt: -(i % 2 ? 0.5 : 0.95) - R() * 0.2, h: 1.5 + R() * 0.8, w: (i % 2 ? 1.25 : 1.45) * (0.8 + R() * 0.45), y: i % 2 ? 0.25 : 0.65, deep: 3, at: (i % 2) * 0.05 }));
      spikes(14, 0.88, 1.05, 0.85, 0.55, 0.1);
    } else spikes(Math.min(ROCKS, Math.round(7 + radius * 2.6)), 0.72, 0.97, Math.min(1.25, 0.45 + radius * 0.16), 0.45);
  }
  ridge(x, z, yaw, { length, width, duration }) {
    const o = this.#spawn(this.rocks, x, z, 1.4 + duration, { n: ROCKS });
    o.obj.geometry = this.rockGeo;
    o.obj.material = this.rock;
    this.#paint(o, GREY);
    for (let i = 0; i < ROCKS; i++) {
      const s = (i + 0.5) / ROCKS, side = (i % 2 ? 1 : -1) * (0.12 + Math.random() * 0.3) * width, d = s * length, mid = 1 - Math.abs(side) / width;
      Object.assign(o.list[i], { x: Math.sin(yaw) * d + Math.cos(yaw) * side, z: Math.cos(yaw) * d - Math.sin(yaw) * side, y: 0, w: 0, ebb: 0, deep: 0, yaw: yaw + (side > 0 ? 1 : -1) * (0.7 + Math.random() * 0.5), tilt: 0.25 + Math.random() * 0.4, h: (0.45 + 0.75 * mid * (0.6 + Math.random() * 0.6)) * (0.7 + 0.5 * s), at: s * duration });
    }
    this.stepRocks(o);
  }
  stepRocks(o) {
    const sink = clamp01((o.t - o.dur + 0.5) / 0.5);
    for (let i = 0; i < ROCKS; i++) {
      const r = o.list[i], k = i < o.n ? clamp01((o.t - r.at) / 0.13) : 0;
      if (!k) { o.obj.setMatrixAt(i, ZERO); continue; }
      const back = r.ebb ? clamp01((o.t - r.at - r.ebb) / 0.3) * 0.8 : 0, up = (1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2) * (1 - back), deep = r.deep || 2.2 * r.h, w = r.w || r.h * 1.15; // vọt quá đà rồi lún lại
      E.set(r.tilt, r.yaw, 0, 'YXZ');
      o.obj.setMatrixAt(i, M.compose(P.set(r.x, r.y - deep * (1 - up) - sink * sink * deep, r.z), Q.setFromEuler(E), S.set(w, r.h, w)));
    }
    o.obj.instanceMatrix.needsUpdate = true;
    return o.t >= o.dur;
  }

  // ---- Lốc rìu: làn gió xoáy dính đúng đầu rìu, vểnh như cánh hoa, đá vụn bị cuốn theo
  #makeWhirl() {
    const obj = new THREE.Group(), u = { uColor: { value: new THREE.Color(0xff8a34) }, uT: { value: 0 }, uOut: { value: 1 } };
    const wake = (span, r0, lift) => { // cung `span` radian, mép ngoài vểnh `lift`
      const g = new THREE.PlaneGeometry(1, 1, 56, 6), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const s = p.getX(i) + 0.5, v = p.getY(i) + 0.5, a = (1 - s) * span, r = r0 + (1 - r0) * v;
        p.setXYZ(i, Math.sin(a) * r, lift * v * v + 0.3 * (1 - s) * v, Math.cos(a) * r);
      }
      return g;
    };
    const wakes = [[3.3, 0.4, 0.16, 1.08, 1, 1.0, 0], [2.3, 0.4, 0.34, 0.9, 0.35, 0.62, 2.6], [1.8, 0.35, 0.6, 0.7, 0, 0.3, 4.4]].map(([span, r0, lift, size, heat, y, turn], i) => {
      const m = this.#sheet(wake(span, r0, lift), { ...u, uHeat: { value: heat }, uSeed: { value: i * 7.3 } }, FS_WAKE, 3);
      m.scale.set(size, 1, size);
      m.position.y = y;
      obj.add(m);
      return { m, turn };
    });
    obj.add(this.#sheet(new THREE.CylinderGeometry(1.08, 0.5, 2.7, 40, 6, true).translate(0, 1.35, 0), u, FS_FUNNEL, 2));
    // Hai lưỡi thép đặc bám đầu rìu và phía đối diện: thứ giữ cho vòng xoáy có khối trên mọi nền.
    const long = tailGeometry(2.7), arcs = [0, 1].map((i) => {
      const m = this.#molten(long, { uT: u.uT }, { deep: [0.035, 0.026, 0.022], mid: i ? [0.24, 0.2, 0.17] : [0.4, 0.2, 0.09], top: i ? [0.95, 0.84, 0.72] : [1.7, 0.75, 0.2] }, 3), turn = new THREE.Group();
      m.rotation.x = Math.PI / 2;
      m.scale.set(i ? 0.84 : 1.04, i ? 0.84 : 1.04, 3); // obj giãn theo bán kính ở x và z nên bề dày (thành trục y) phải tự nhân
      turn.position.y = i ? 0.62 : 1.05;
      turn.add(m);
      obj.add(turn);
      return { m, turn, at: i * Math.PI };
    });
    const blades = [Math.PI * 0.66, Math.PI * 1.33].map((at) => { // hai bóng rìu thép bay cùng vòng với rìu trên tay
      const turn = new THREE.Group(), lay = new THREE.Group(), axe = this.#solid(this.forged[0].geo, this.forged[0].material, 1.9);
      axe.rotation.y = -Math.PI / 2; // lưỡi nằm ngang, nhìn từ trên xuống thấy trọn má rìu
      lay.rotation.set(Math.PI / 2, 0, Math.PI, 'YXZ');
      lay.add(axe);
      turn.add(lay);
      obj.add(turn);
      return { turn, lay, at };
    });
    const grit = new THREE.InstancedMesh(this.boulderGeo, this.stone, 16);
    grit.frustumCulled = false;
    grit.castShadow = true;
    obj.add(grit);
    return { obj, u, wakes, arcs, blades, grit };
  }
  whirl(target, { radius, valid }) {
    const o = this.#spawn(this.whirls, target.x, target.z, 0, { target, valid });
    o.obj.scale.set(radius, 1, radius);
    o.grit.scale.set(1 / radius, 1, 1 / radius); // đá không méo theo vòng
    for (const { turn } of o.blades) turn.scale.set(1 / radius, 1, 1 / radius);
    this.stepWhirl(o, 0);
  }
  stepWhirl(o, dt) {
    const { target: a } = o, live = this.#linger(o, dt, 0.22), r = o.obj.scale.x;
    o.obj.position.set(a.x, 0, a.z);
    a.rig.weaponTip.getWorldPosition(P);
    const at = Math.atan2(P.x - a.x, P.z - a.z); // đầu làn gió dính đúng đầu rìu
    for (const { m, turn } of o.wakes) m.rotation.set(0.1 * Math.sin(o.t * 5 + turn), at + turn, 0.1 * Math.cos(o.t * 5 + turn), 'YXZ');
    const out = o.u.uOut.value;
    for (const { m, turn, at: off } of o.arcs) {
      turn.rotation.set(0.09 * Math.sin(o.t * 5 + off), at + off - Math.PI / 2, 0.09 * Math.cos(o.t * 5 + off), 'YXZ');
      m.material.uniforms.uK.value = 1 - out;
    }
    for (const { turn, lay, at: off } of o.blades) {
      const a2 = at + off;
      turn.rotation.y = a2;
      turn.position.set(0, 0.85 + 0.12 * Math.sin(o.t * 5 + off), 0);
      lay.position.set(0, 0, r * 0.62);
      lay.scale.setScalar(Math.max(out, 1e-3));
    }
    for (let i = 0; i < 16; i++) { // đá xoáy lên theo hình trôn ốc rồi rơi về đất
      const k = (o.t * (0.7 + (i % 5) * 0.12) + i * 0.37) % 1, ang = at + i * 2.4 - k * 5, d = 0.5 + 0.55 * k, size = (0.2 + (i % 4) * 0.085) * Math.sin(k * Math.PI) * out;
      E.set(o.t * 9 + i, i, o.t * 7);
      o.grit.setMatrixAt(i, M.compose(P.set(Math.sin(ang) * d * r, 0.15 + 1.5 * Math.sin(k * Math.PI) * (0.5 + (i % 3) * 0.3), Math.cos(ang) * d * r), Q.setFromEuler(E), S.setScalar(size)));
    }
    o.grit.instanceMatrix.needsUpdate = true;
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.05;
      const s = Math.sin(at), c = Math.cos(at), edge = r * 0.95;
      this.#emit(a.x + s * edge, 0.2, a.z + c * edge, 6, 0x6a5a48, 0x1c1712, { speed: 2, up: 2.4, gravity: 3, size: 0.62, life: 0.8, blend: 'normal' });
      this.#emit(a.x + s * edge, 1.1, a.z + c * edge, 3, 0xffd8a0, 0xff6a1a, { speed: 6, gravity: 9, size: 0.08, life: 0.4 });
    }
    return !live;
  }

  // ---- Nộ Thần
  #makeWrath() {
    const u = { uColor: { value: new THREE.Color(0xff7a18) }, uT: { value: 0 }, uOut: { value: 1 } }, obj = new THREE.Group();
    const flame = this.#sheet(this.tubeGeo, u, FS_WRATH, 3), ground = this.#flat(u, FS_EMBER);
    flame.scale.set(0.95, 3.4, 0.95);
    ground.scale.set(2.6, 1, 2.6);
    obj.add(flame, ground);
    return { obj, u };
  }
  wrath(target, { valid }) { this.stepWrath(this.#spawn(this.wraths, target.x, target.z, 0, { target, valid }), 0); }
  stepWrath(o, dt) {
    const { target: a } = o, live = this.#linger(o, dt, 0.4);
    o.obj.position.set(a.x, a.y ?? 0, a.z);
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.07;
      this.#emit(a.x, 0.4, a.z, 3, 0xff8a2a, 0x7a1402, { radius: 0.8, spread: 0.3, speed: 1.4, up: 3, gravity: -1.5, size: 0.13, life: 0.9 });
    }
    return !live;
  }

  // ---- Rìu bay và rìu cắm đất
  #makeAxe() {
    const u = { uColor: { value: new THREE.Color(0xffa050) }, uT: { value: 0 }, uOut: { value: 1 }, uSeed: { value: 0 }, uArms: { value: 2 } }, obj = new THREE.Group();
    const axe = new THREE.Group().add(this.#solid(this.forged[0].geo, this.forged[0].material, 2.3)), swoosh = this.#flat(u, FS_BLADE, 1.05), streak = this.#flat(u, FS_STREAK, 0.95);
    swoosh.scale.setScalar(1.75);
    streak.scale.set(0.6, 1, 2.6);
    swoosh.renderOrder = 3;
    const wings = new THREE.Group();
    for (const s of [1, -1]) {
      const m = this.#molten(this.wingGeo ??= tailGeometry(0.95), { uT: u.uT }, { deep: [0.07, 0.05, 0.045], mid: [0.55, 0.42, 0.33], top: [1.7, 0.95, 0.42] }, 3);
      m.scale.set(s * 1.75, s * 1.75, 0.9);
      wings.add(m);
    }
    obj.add(axe, swoosh, streak, wings);
    return { obj, u, axe, swoosh, streak, wings };
  }
  axe(at, { valid }) {
    const o = this.#spawn(this.axes, at.x, at.z, 0, { target: at, valid, still: false });
    o.axe.children[0].rotation.y = Math.PI / 2; // má rìu nằm ngang: từ trên nhìn xuống thấy cả hai lưỡi quay chứ không thấy sống
    o.swoosh.visible = o.streak.visible = o.wings.visible = true;
    this.stepAxe(o, 0);
  }
  stuck(at, { valid }) {
    const o = this.#spawn(this.axes, at.x, at.z, 0, { target: at, valid, still: true });
    o.swoosh.visible = o.streak.visible = o.wings.visible = false;
    o.axe.children[0].rotation.y = 0;
    o.axe.position.set(0, 0.62, 0);
    o.axe.rotation.set(2.55, at.yaw ?? 0, 0, 'YXZ');
    this.stepAxe(o, 0);
  }
  stepAxe(o, dt) {
    const { target: a, still } = o, live = this.#linger(o, dt, still ? 0.12 : 0.05);
    o.obj.position.set(a.x, 0, a.z);
    if (!still) {
      o.axe.position.set(0, 1.05, 0);
      o.axe.rotation.set(Math.PI / 2, 0, -o.t * 26, 'YXZ');
      o.wings.position.y = 1.05;
      o.wings.rotation.set(Math.PI / 2, 0, -o.t * 26 + Math.PI / 2, 'YXZ');
      o.streak.position.set(-Math.sin(a.yaw) * 2.2, 0.95, -Math.cos(a.yaw) * 2.2);
      o.streak.rotation.y = a.yaw;
    }
    if ((o.drip -= dt) <= 0) {
      o.drip = still ? 0.16 : 0.035;
      if (still) this.#emit(a.x, 0.5, a.z, 2, 0xffc48a, 0xff5a10, { radius: 0.35, spread: 0.2, speed: 0.4, up: 1.6, size: 0.1, life: 0.8 });
      else this.#emit(a.x, 1, a.z, 2, 0xffc48a, 0xff4a0a, { radius: 0.5, speed: 1.2, gravity: 5, size: 0.09, life: 0.35 });
    }
    return !live;
  }

  // ---- Vật ném vòng cầu tới một con quái
  #makeToss() {
    const obj = new THREE.Group(), head = this.#solid(this.trophy.geo, this.trophy.material, 3.7), axe = this.#solid(this.forged[0].geo, this.forged[0].material);
    obj.add(head, axe);
    return { obj, head, axe };
  }
  toss(from, to, { duration, kind, color = 0xff8a2a }) {
    const o = this.#spawn(this.tosses, from.x, from.z, duration, { fx: from.x, fz: from.z, to, color });
    o.head.visible = kind === 'skull';
    o.axe.visible = kind === 'axe';
    this.stepToss(o, 0);
  }
  stepToss(o, dt) {
    const k = clamp01(o.t / o.dur), x = o.fx + (o.to.x - o.fx) * k, z = o.fz + (o.to.z - o.fz) * k, y = 0.9 + 0.3 * k + 4 * (o.head.visible ? 1.9 : 1.1) * k * (1 - k);
    o.obj.position.set(x, y, z);
    if (o.axe.visible) o.obj.rotation.set(o.t * 17, Math.atan2(o.to.x - o.fx, o.to.z - o.fz), 0, 'YXZ');
    else o.obj.rotation.set(-0.55, Math.PI / 4 + Math.sin(o.t * 9) * 0.45, o.t * 9, 'YXZ'); // sọ lăn nghiêng mà mặt vẫn hướng về máy quay, không chìa gáy trơn
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.03;
      this.#emit(x, y, z, 3, o.color, 0x3a2410, { speed: 0.5, size: 0.12, life: 0.45 });
    }
    return k >= 1;
  }

  // ---- Xích móc
  #makeChain() {
    this.linkGeo ??= forge(new THREE.TorusGeometry(0.1, 0.036, 6, 12).scale(0.8, 1.55, 1), () => 0.12);
    if (!this.iron) { // sắt rèn: chỗ nào đỉnh ngả cam thì chỗ đó còn nung đỏ
      this.iron = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.5, emissive: 0xff5a10, emissiveIntensity: 2.2 });
      this.iron.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=smoothstep(.12,.75,vColor.r-vColor.b);'); };
    }
    const links = new THREE.InstancedMesh(this.linkGeo, this.iron, LINKS), obj = new THREE.Group();
    links.castShadow = true;
    links.frustumCulled = false;
    this.hookGeo ??= [0, 1, 2].map((i) => forge(tube([[0, 0, 0], [0, 0.12, 0.34], [0, 0.4, 0.44], [0, 0.6, 0.2], [0, 0.56, 0.02]], [0.07, 0.078, 0.062, 0.04, 0.003], 8, 20), (p) => (p.y - 0.3) * 3.2).rotateX(Math.PI / 2).rotateZ((i / 3) * TAU));
    const claw = new THREE.Group();
    for (const g of this.hookGeo) claw.add(this.#solid(g, this.iron));
    claw.add(this.#solid(this.collarGeo ??= forge(new THREE.CylinderGeometry(0.13, 0.17, 0.24, 9, 1).rotateX(Math.PI / 2), () => 0.1), this.iron)); // khâu sắt ôm gốc ba vuốt
    const u = { uColor: { value: new THREE.Color(0xffa050) }, uT: { value: 0 }, uOut: { value: 1 } }, streak = this.#flat(u, FS_STREAK, 1.05);
    obj.add(links, claw, streak);
    return { obj, links, claw, streak, u };
  }
  chain(from, tip, { valid }) { this.stepChain(this.#spawn(this.chains, 0, 0, 0, { from, tip, valid }), 0); }
  // Kéo xong thì dây chùng, quăng dài ra đất nằm một lát rồi lún mất.
  #slack(o, dt) {
    o.out += dt;
    const k = clamp01(o.out / 0.18), drop = 1 - (1 - k) ** 2, gone = 1 - clamp01((o.out - 0.85) / 0.3), y = 1.15 * (1 - drop) + 0.09, c = Math.cos(o.yaw), s = Math.sin(o.yaw), step = 0.36 * (0.4 + 0.6 * drop);
    for (let i = 0; i < LINKS; i++) {
      if (i >= 13) { o.links.setMatrixAt(i, ZERO); continue; }
      const d = i * step, side = Math.sin(i * 0.62) * 0.62 * drop;
      E.set(Math.PI / 2, o.yaw + Math.cos(i * 0.62) * 0.9 * drop, i % 2 ? 1.1 : 0.15, 'YXZ');
      o.links.setMatrixAt(i, M.compose(P.set(o.sx + s * d + c * side, y * gone, o.sz + c * d - s * side), Q.setFromEuler(E), S.setScalar(2.3 * gone)));
    }
    o.links.instanceMatrix.needsUpdate = true;
    o.claw.position.set(o.sx + s * 13.6 * step, y + 0.12, o.sz + c * 13.6 * step);
    o.claw.rotation.set(0.35, o.yaw + 0.5, 0.4, 'YXZ');
    o.claw.scale.setScalar(2.4 * gone);
    o.u.uOut.value = 0;
    return o.out >= 1.15;
  }
  stepChain(o, dt) {
    const { from: a, tip: b } = o;
    if (o.out || !o.valid()) return this.#slack(o, dt);
    const y = a.yaw ?? 0, sx = a.x + Math.sin(y) * 0.6, sz = a.z + Math.cos(y) * 0.6, dx = b.x - sx, dz = b.z - sz, d = Math.max(0.01, Math.hypot(dx, dz)), yaw = Math.atan2(dx, dz), n = Math.min(LINKS, Math.ceil(d / 0.49)), high = Math.min(1.1, d * 0.14); // dây võng lên trên đầu bầy quái
    Object.assign(o, { sx, sz, yaw });
    for (let i = 0; i < LINKS; i++) {
      if (i >= n) { o.links.setMatrixAt(i, ZERO); continue; }
      const s = i / n, wave = Math.sin(s * 9 - o.t * 38) * 0.13 * Math.sin(s * Math.PI);
      E.set(Math.PI / 2, yaw, i % 2 ? Math.PI / 2 : 0, 'YXZ');
      o.links.setMatrixAt(i, M.compose(P.set(sx + dx * s + Math.cos(yaw) * wave, 1.25 + high * Math.sin(s * Math.PI) + wave * 0.5, sz + dz * s - Math.sin(yaw) * wave), Q.setFromEuler(E), S.setScalar(2.35)));
    }
    o.links.instanceMatrix.needsUpdate = true;
    o.claw.position.set(b.x, 1.25, b.z);
    o.claw.rotation.set(0, yaw, o.t * 9, 'YXZ');
    o.claw.scale.setScalar(2.7);
    o.streak.position.set((sx + b.x) / 2, 1.2, (sz + b.z) / 2); // vệt nóng dọc dây xích, chói nhất ở đầu móc
    o.streak.rotation.y = yaw;
    o.streak.scale.set(1.25, 1, d / 2 + 0.3);
    o.u.uT.value = 0.1 + o.t;
    o.u.uOut.value = Math.max(0.25, 1.5 - o.t * 5);
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.03;
      const s = Math.random();
      this.#emit(sx + dx * s, 0.9, sz + dz * s, 2, 0xffd8a0, 0xff6a1a, { speed: 2, gravity: 10, size: 0.08, life: 0.4 });
      this.#emit(b.x, 0.25, b.z, 2, 0x8a7a68, 0x1c1712, { speed: 1.4, up: 1.4, gravity: 3, size: 0.4, life: 0.6, blend: 'normal' });
    }
    return false;
  }

  // ---- Động đất
  #makeQuake() {
    const u = { uColor: { value: new THREE.Color(0xffa81e) }, uT: { value: 0 }, uOut: { value: 1 }, uSeed: { value: 0 }, uR: { value: 1 } }, obj = new THREE.Group();
    obj.add(this.#flat(u, FS_QUAKE, 0.055));
    return { obj, u };
  }
  quake(target, { radius, valid }) {
    const o = this.#spawn(this.quakes, target.x, target.z, 0, { target, valid });
    o.obj.scale.set(radius * 1.08, 1, radius * 1.08);
    o.u.uR.value = radius;
    this.stepQuake(o, 0);
  }
  stepQuake(o, dt) {
    o.obj.position.set(o.target.x, 0, o.target.z);
    return !this.#linger(o, dt, 0.6);
  }

  // ---- Đại phủ của thần núi
  #makeTitan() {
    const u = { uColor: { value: new THREE.Color(0xffa040) }, uK: { value: 0 } }, obj = new THREE.Group();
    const axe = this.#solid(this.forged[1].geo, this.forged[1].material, 4.4), beam = this.#sheet(this.tubeGeo, u, FS_FALL, 3), shade = this.#flat({ uK: { value: 0 } }, FS_SHADE, 0.05);
    beam.scale.set(2.2, 16, 2.2);
    const cu = { uColor: { value: new THREE.Color(0xffa040) }, uT: { value: 0 }, uOut: { value: 0 }, uSeed: { value: 0 }, uR: { value: 1 } }, cracks = this.#flat(cu, FS_QUAKE, 0.055); // đất rạn dần dưới bóng phủ
    obj.add(axe, beam, shade, cracks);
    return { obj, u, axe, beam, shade, cracks, cu };
  }
  titan(x, z, { yaw, delay, stay, radius, valid }) {
    const o = this.#spawn(this.titans, x, z, delay + stay, { delay, valid });
    o.obj.rotation.y = yaw;
    o.shade.scale.set(radius, 1, radius);
    o.cracks.scale.set(radius, 1, radius);
    o.cu.uR.value = radius;
    o.cu.uSeed.value = Math.random() * 40;
    this.stepTitan(o, 0);
  }
  stepTitan(o, dt) {
    if (!o.valid()) return true;
    const k = clamp01(o.t / o.delay), hit = o.t - o.delay, rise = clamp01((o.t - o.dur + 0.4) / 0.4), ring = hit > 0 ? Math.exp(-hit * 6) * Math.sin(hit * 55) : 0;
    o.axe.position.set(ring * 0.1 + (k < 0.6 ? Math.sin(o.t * 47) * 0.05 : 0), 3.7 + (1 - k ** 3) * 5.2 + rise * rise * 16, 0); // lơ lửng rung ngay trong khung hình rồi mới bổ xuống
    o.axe.scale.setScalar(4.4 * (0.55 + 0.45 * Math.min(1, k * 2.4)));
    o.axe.rotation.set(Math.PI - 0.22 + ring * 0.07, 0, ring * 0.05);
    o.u.uK.value = k * (1 - clamp01(hit / 0.3)) + rise * 0.8;
    o.shade.material.uniforms.uK.value = (0.35 + 0.65 * k * k) * clamp01(o.t / 0.08) * (1 - clamp01(hit / 0.25));
    o.cu.uT.value = 0.2 + o.t;
    o.cu.uOut.value = hit > 0 ? 1 - clamp01((hit - 0.6) / 1.2) : clamp01(k * 1.5) * 0.9;
    if (hit < 0 && (o.drip -= dt) <= 0) { // sỏi bụi quanh chỗ sắp rơi nhảy lên từng đợt
      o.drip = 0.06;
      this.#emit(o.obj.position.x, 0.15, o.obj.position.z, 4 + Math.round(8 * k), 0x9a8468, 0x241a12, { radius: 4.5, spread: 0.3, speed: 0.8, up: 1.5 + 3 * k, gravity: 9, size: 0.22 + 0.2 * k, life: 0.5, blend: 'normal' });
    }
    if (hit > 0 && (o.drip -= dt) <= 0) {
      o.drip = 0.08;
      this.#emit(o.obj.position.x, 0.2, o.obj.position.z, 3, 0xff8a2a, 0x5a1402, { radius: 1.3, spread: 0.3, speed: 0.6, up: 3, gravity: -0.6, size: 0.14, life: 1 });
    }
    return o.t >= o.dur;
  }

  // ---- Da Đồng: vòng khiên đồng ráp quanh người, hết giờ thì bung ra
  #makeShell() {
    const obj = new THREE.Group(), geo = shieldGeometry(), skin = Object.assign(makeMaterial(0xffa040), { side: THREE.DoubleSide }), plates = Array.from({ length: PLATES }, () => this.#solid(geo, skin)), rim = this.#rim(geo, 0.018);
    for (const m of plates) m.add(rim.clone());
    obj.add(...plates);
    return { obj, plates, u: { uT: { value: 0 }, uOut: { value: 1 } } };
  }
  shell(target, { valid }) { this.stepShell(this.#spawn(this.shells, target.x, target.z, 0, { target, valid }), 0); }
  stepShell(o, dt) {
    const live = this.#linger(o, dt, 0.26), close = 1 - (1 - clamp01(o.t / 0.22)) ** 3, r = 1.75 + (1 - close) * 2.6 + o.out * 13;
    o.obj.position.set(o.target.x, 0, o.target.z);
    o.plates.forEach((m, i) => {
      const a = (i / PLATES) * TAU + o.t * 0.9 + (1 - close) * 2;
      m.position.set(Math.sin(a) * r, 0.9 + Math.sin(o.t * 2.4 + i * 2) * 0.06 + o.out * 3, Math.cos(a) * r);
      m.rotation.set(-0.1 - o.out * 5, a, o.out * (i % 2 ? 7 : -7), 'YXZ');
      m.scale.setScalar(1.42 * (0.3 + 0.7 * close) * (1 - clamp01(o.out / 0.26) * 0.6));
    });
    return !live;
  }

  // ---- Tổ Tiên: đúng bộ xương của người chơi, khoác giáp quý, trong mờ
  #makeElder() {
    const rig = createRig('barbarian');
    rig.setOutfit({ armor: 3, weapon: 3, ring: null });
    for (const m of [rig.material, ...rig.cloths]) {
      m.transparent = true;
      m.color.set(0x4a86c8).multiplyScalar(1.5);
      m.userData.edge.value.set(ELDER).multiplyScalar(1.6);
    }
    rig.setTint(ELDER);
    rig.setGlow(1.6);
    return { obj: rig.group, rig, anim: { state: 'idle', clip: null, t: 0, speed: 1.2 } };
  }
  elder(e, { valid }) {
    const o = this.#spawn(this.elders, e.x, e.z, 0, { e, valid });
    o.rig.cloth.fresh = true;
    this.stepElder(o, 0);
  }
  stepElder(o, dt) {
    const { e, rig, anim } = o;
    if (o.out || !o.valid()) o.out += dt || 1e-4;
    const k = clamp01(o.t / 0.4) * (1 - clamp01(o.out / 0.4));
    for (const m of rig.cloths) m.opacity = 0.72 * k;
    rig.material.opacity = 0.72 * k;
    rig.group.position.set(e.x, e.y + o.out * 2.5, e.z);
    rig.group.rotation.y = e.yaw;
    rig.group.scale.setScalar(1.12);
    Object.assign(anim, { state: e.state, clip: e.clip, t: e.state === 'spawn' ? 0.5 + 0.5 * clamp01(o.t / 0.5) : e.t });
    rig.update(dt, anim);
    if ((o.drip -= dt) <= 0) {
      o.drip = 0.1;
      this.#emit(e.x, 0.3 + e.y, e.z, 2, 0x9ad4ff, 0x0a3a6a, { radius: 0.5, spread: 0.2, speed: 0.5, up: 1.4, size: 0.14, life: 0.9 });
    }
    return o.out >= 0.4;
  }
}
