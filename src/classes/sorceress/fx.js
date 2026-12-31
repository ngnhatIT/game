import * as THREE from 'three';
import { Pool } from '../../core/pool.js';
import { NOISE, fxMaterial } from '../../fx/particles.js';
import { CALM, note } from '../../fx/calm.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createComet } from '../../fx/visuals.js';
import { Kit, blade, makeMaterial, mat, rock, tube } from '../../entities/models/kit.js';

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;
const rand = (a, b) => a + Math.random() * (b - a);

const VS_FLAT = 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// Lửa: đỏ thẫm, cam, vàng; `f` là độ nóng 0 tới 1. Vàng chỉ ở lõi nên chồng nhiều lớp vẫn không trắng.
const RAMP = /* glsl */`
  vec3 ramp(float f){ return mix(mix(vec3(.05,.006,.003),vec3(.62,.065,.006),smoothstep(0.,.42,f)),mix(vec3(1.05,.26,.02),vec3(1.25,.72,.16),smoothstep(.72,1.05,f)),smoothstep(.36,.78,f)); }`;

// ---- Lưỡi lửa: tấm quay mặt về máy ảnh, mỗi lưỡi một nhịp cháy riêng
const VS_FLAME = /* glsl */`
  attribute vec3 aAt; attribute vec4 aFlame; uniform float uT, uOut; varying vec2 vUv; varying float vS;
  void main(){
    vUv=uv; vS=aFlame.y;
    float g=smoothstep(0.,.22,uT-aFlame.x)*(1.-smoothstep(aFlame.y*.4,aFlame.y*.4+.6,uOut));
    vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up=normalize(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*.7+vec3(0.,1.,0.));
    vec3 w=(modelMatrix*vec4(aAt,1.)).xyz+right*(uv.x-.5)*aFlame.z*(.5+.5*g)+up*(uv.y-.06)*aFlame.w*g;
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }`;
const FS_FLAME = /* glsl */`${RAMP}
  uniform float uTime; varying vec2 vUv; varying float vS;
  void main(){
    float y=vUv.y, x=(vUv.x-.5)*2., side=x*x, t=uTime*(1.5+vS*.5)+vS*31.;
    float n=fbm(vec2(x*1.3+vS*9.,y*1.5-t)), m=fbm(vec2(x*3.1-vS*5.,y*3.-t*1.75));
    x+=(n-.5)*1.5*y;
    float f=1.05-abs(x)/mix(.78,.1,pow(max(y,0.),.75))*.8+(m-.5)*1.5-y*.75;
    // Mặt đất cắt ngang tấm ở y=.06: chân lửa phải tắt hẳn trước chỗ đó và trước hai cạnh bên, không thì lộ hình chữ nhật.
    float foot=.07+.16*side+(m-.5)*.12, a=smoothstep(.02,.24,f)*smoothstep(foot,foot+.2,y)*smoothstep(1.,.6,side)*smoothstep(1.,.86,y);
    gl_FragColor=vec4(ramp(f*.95)*a*.85,a*.72);
  }`;

// ---- Cầu lửa cuộn: khối cầu phồng theo nhiễu, nguội dần thành khói
const VS_BOOM = /* glsl */`${NOISE}
  uniform float uT, uSeed; varying vec3 vN, vQ;
  void main(){
    vQ=position; float n=vn(vQ.xy*2.6+vQ.z*2.+uT*2.6+uSeed)+.5*vn(vQ.zy*6.-uT*3.+uSeed);
    vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(.5+n*.62),1.);
  }`;
const FS_BOOM = /* glsl */`${RAMP}
  uniform float uT, uSeed; varying vec3 vN, vQ;
  void main(){
    vec2 q=vQ.xy*2.2+vQ.z*1.7+uSeed; q+=vec2(fbm(q+uT*1.3),fbm(q+5.-uT))*1.4; // xoắn nhiễu cho lửa cuộn
    float n=fbm(q-vec2(0.,uT*1.8)), f=abs(vN.z);
    float m=fbm(q*2.7+3.), curd=smoothstep(.22,.55,fbm(q*2.6-uT*1.2+9.)), heat=(.74-uT*.85+(n-.5)*1.9+(m-.5)*1.5+(f-.7)*.4)*mix(.35,1.,curd),  a=smoothstep(uT*1.3-.25,uT*1.3+.02,n+f*.25)*smoothstep(.12,.62,f+(m-.5)*.9);
    vec3 c=mix(vec3(.022,.017,.016),ramp(heat),smoothstep(.02,.3,heat))*mix(.5,1.,smoothstep(.15,.5,f));
    gl_FragColor=vec4(c*a,a*smoothstep(1.,.55,uT)*.95);
  }`;
// Vòng nhiệt quét ra mặt đất lúc nổ.
const FS_HEAT = /* glsl */`${RAMP}
  uniform float uT, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float k=1.-exp(-uT*9.), n=fbm(vP*4.+uSeed), x=r+(n-.5)*.16-k*.93, fade=exp(-uT*4.5)*smoothstep(1.,.94,r);
    float ring=exp(-x*x*(160.+900.*n))*smoothstep(.34,.72,vn(vP*3.4+uSeed)+(n-.5)*.5), wake=smoothstep(-.7,0.,x)*step(x,0.)*n;
    gl_FragColor=vec4(ramp(ring*.8+wake*.7)*(ring+wake*.7)*fade,(wake*.5+ring*.3)*fade);
  }`;
// Bóng chim lửa lớn dần dưới đất trước khi phượng hoàng đáp.
const FS_OMEN = /* glsl */`
  uniform float uT, uTime; varying vec2 vP;
  void main(){
    vec2 p=vP/mix(.3,.8,uT); float x=abs(p.x), n=fbm(p*6.+vec2(0.,uTime*1.5));
    // Cánh cong vuốt nhọn, lông cánh xòe thành thùy mềm; đuôi ba dải thuôn: mọi nét tắt trước mép tấm.
    float mid=.3-.55*(x-.5)*(x-.5)*2.2, lobe=.09*abs(sin(x*13.))*smoothstep(.15,.5,x), wide=.27*pow(max(1.-x,0.),.55)+lobe;
    float wing=max(abs(p.y-mid)-wide*(p.y<mid?1.:.55),x-1.), body=length(p*vec2(1.,.45)+vec2(0.,.03))-.16;
    float down=clamp((-p.y-.2)/.8,0.,1.), tail=min(abs(p.x)-.075*(1.-down),abs(x-.3*down)-.06*(1.-down)); tail=max(tail,max(p.y+.15,-p.y-1.));
    float d=min(min(wing,body),tail)+(n-.5)*.07, a=smoothstep(.09,-.09,d), edge=exp(-abs(d+.03)*16.);
    float ash=smoothstep(.35,.7,n), clip=smoothstep(1.,.82,max(abs(vP.x),abs(vP.y)));
    vec3 gold=mix(vec3(.16,.05,.006),vec3(1.,.5,.1),clamp(edge*(.25+.9*ash),0.,1.)); // vàng kim: màu đỏ để dành cho vùng báo đòn của quái
    gl_FragColor=vec4(gold*a*(edge*.75+ash*.45),a*.8)*uT*clip;
  }`;
const FS_HEART = 'varying vec3 vN, vQ; void main(){ float f=abs(vN.z); gl_FragColor=vec4(vec3(1.2,.6,.1)*pow(f,3.)*.22+vec3(1.,.85,.5)*pow(f,9.)*.5,0.); }';
// Than hồng dưới chân tường lửa, Hydra: dải hình chữ nhật hoặc cả vòng.
const FS_COAL = /* glsl */`${RAMP}
  uniform float uT, uOut, uTime, uRing; uniform vec2 uHalf; varying vec2 vP;
  void main(){
    vec2 p=vP*uHalf; float r=length(p), n=fbm(p*1.4+3.), vein=1.-abs(fbm(p*2.1+vec2(0.,uTime*.12))*2.-1.);
    vec2 q=abs(p)-uHalf+.7; float d=uRing>.5?r-uHalf.x+.6:length(max(q,0.))+min(max(q.x,q.y),0.);
    float body=smoothstep(.5,-.35,d+(n-.5)*1.1)*smoothstep(0.,.3,uT)*(1.-uOut);
    float rim=uRing>.5?exp(-pow(abs(r-uHalf.x+.75+(n-.5)*1.3)*1.5,2.))*smoothstep(.3,.65,vn(p*1.3+7.)):1., hot=smoothstep(.8,1.,vein)*(.7+.3*sin(uTime*5.+n*20.));
    gl_FragColor=vec4((ramp(hot*.8+n*.18)*(hot*.8+.1))*body*mix(.7,1.,rim),body*.72);
  }`;

// ---- Hỏa Diệm: các lớp quạt chồng nhau, nhiễu chảy từ tay ra xa
const VS_BREATH = /* glsl */`
  uniform float uArc, uR; varying vec3 vP;
  void main(){
    vP=position; float r=position.x*uR, a=position.y*uArc*.5*(.55+.45*smoothstep(0.,.35,position.x)), h=position.z-.5;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,1.15-position.x*.35+h*(.2+r*.3),cos(a)*r,1.);
  }`;
const FS_BREATH = /* glsl */`${RAMP}
  uniform float uTime, uT, uOut; varying vec3 vP;
  void main(){
    float r=vP.x, v=vP.y, h=vP.z, w=r*6.;
    vec2 q=vec2(v*(.7+r*2.4)+h*2.7,w-uTime*8.5); q+=vec2(fbm(q*.8+uTime),fbm(q*.8+7.))*.95;
    float n=fbm(q*vec2(1.5,.8)), m=fbm(q*vec2(3.7,1.9)+h*9.);
    float reach=min(1.,uT*4.5), tail=smoothstep(uOut-.12,uOut+.12,r+.001);
    float side=smoothstep(1.,.55,abs(v)+(n-.5)*.75), f=1.12-r*.95+(n-.5)*1.7+(m-.5)*.5-abs(h-.4)*.5-abs(v)*.3;
    float a=smoothstep(.16,.52,f)*side*smoothstep(reach,reach-.16,r+(n-.5)*.2)*smoothstep(0.,.07,r)*mix(1.,tail,step(.001,uOut));
    gl_FragColor=vec4(ramp(f*.82)*a*.42,a*.4);
  }`;

// Lưỡi lửa phun: mỗi tấm nằm dọc hướng phun, lớn dần rồi rách ở cuối tầm. aAt là (góc -1..1, pha, độ cao).
const VS_TONGUE = /* glsl */`
  attribute vec3 aAt; attribute vec4 aFlame; uniform float uT, uOut, uArc, uR; varying vec2 vUv; varying float vS;
  void main(){
    vUv=uv; float f=fract(uT*(1.5+aFlame.y*.5)+aAt.y), born=step(f,uT*4.5); vS=aFlame.y+floor(uT*(1.5+aFlame.y*.5)+aAt.y)*.37;
    float a=aAt.x*uArc*.46*(.6+.4*f), r=(.05+.72*f)*uR, grow=smoothstep(0.,.3,f)*smoothstep(1.,.7,f)*(1.-uOut)*born;
    vec3 dir=normalize(mat3(modelMatrix)*vec3(sin(a),.1+aAt.z*.3,cos(a))), w=(modelMatrix*vec4(sin(a)*r,1.15-f*.35+aAt.z*f*.9,cos(a)*r,1.)).xyz;
    vec3 side=normalize(cross(dir,cameraPosition-w));
    w+=side*(uv.x-.5)*aFlame.z*(.35+f)*grow+dir*(uv.y-.25)*aFlame.w*(.5+f*.7)*grow;
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }`;

// ---- Tinh thể băng: tự chiếu sáng, mặt phẳng lấy từ đạo hàm màn hình nên cạnh nào cũng sắc
const VS_ICE = /* glsl */`
  attribute vec3 aGrow; uniform float uT, uOut, uFall; varying vec3 vW, vQ; varying vec2 vE; varying float vS;
  void main(){
    float k=clamp((uT-aGrow.x)/.17,0.,1.), g=(1.-pow(1.-k,3.))*(1.+.22*sin(k*3.1416))*(1.-smoothstep(aGrow.y*.35,aGrow.y*.35+.65,uOut));
    vQ=position; vS=aGrow.y; vE=uv;
    vec4 w=modelMatrix*instanceMatrix*vec4(position*vec3(mix(.3,1.,g),g,mix(.3,1.,g))*step(.001,g),1.);
    if (uFall>0.) { float f=fract(uT*(.95+vS*.5)+aGrow.z); w.xyz+=vec3(-3.2,9.,2.2)*(1.-f)*uFall; }
    vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
  }`;
const FS_ICE = /* glsl */`
  uniform float uTone, uCalm, uClear; uniform vec3 uTint; varying vec3 vW, vQ; varying vec2 vE; varying float vS;
  void main(){
    vec3 V=normalize(cameraPosition-vW), N=normalize(cross(dFdx(vW),dFdy(vW))); if (dot(N,V)<0.) N=-N;
    vec3 L=normalize(vec3(.42,1.,-.5)); float d=dot(N,L)*.5+.5, rim=pow(max(1.-max(dot(N,V),0.),0.),2.2), s=pow(max(dot(N,normalize(L+V)),0.),46.);
    float n=fbm(vQ.xy*vec2(6.,2.4)+vQ.z*5.+vS*40.), crack=smoothstep(.9,1.,1.-abs(fbm(vQ.xy*4.+vQ.zy*3.+vS*20.)*2.-1.));
    vec3 c=mix(vec3(.012,.055,.17),vec3(.15,.43,.7),clamp(d*d*.95+(n-.5)*.4,0.,1.));
    c=mix(c,vec3(.42,.72,.88),smoothstep(.45,1.,vQ.y)*.45*d);
    c+=vec3(.12,.36,.62)*rim*.6+vec3(.75,.9,1.)*s*.55+vec3(.3,.55,.72)*crack*.22*d;
    float a=1.;
    if (uClear>.5) { // băng trong: ruột sâu xanh thẫm, vết rạn hai lớp trôi theo góc nhìn, cạnh vát bắt sáng, chóp phủ sương
      vec3 q=vQ*vec3(3.4,2.2,3.4)+vS*17.; float i1=fbm(q.xy+q.z*.7-V.xy*1.1), i2=fbm(q.zy*1.7+q.x-V.zy*2.2+4.);
      float v1=smoothstep(.9,1.,1.-abs(i1*2.-1.)), v2=smoothstep(.88,1.,1.-abs(i2*2.-1.)), face=max(dot(N,V),0.);
      vec2 e=min(vE,1.-vE), fw=fwidth(vE)+1e-4; float line=1.-smoothstep(.6,1.9,min(e.x/fw.x,e.y/fw.y)), bevel=exp(-min(e.x,e.y)*15.);
      float cap=smoothstep(.6,1.02,vQ.y+(n-.5)*.7);
      c=mix(vec3(.006,.03,.1),vec3(.05,.27,.5),clamp(d*d*.8+(i2-.45)*.9,0.,1.));
      c+=vec3(.16,.55,.8)*pow(face,2.)*smoothstep(.35,.75,i1)*.45*smoothstep(1.1,.1,vQ.y);
      c+=vec3(.5,.85,1.)*v1*.32+vec3(.2,.5,.75)*v2*.28+vec3(.3,.62,.85)*(rim*.75+bevel*.4*d);
      c=mix(c,vec3(.62,.78,.88)*(.35+.65*d)*(.75+.5*n),cap*.75);
      c=c*.72+vec3(.6,.86,1.)*(line*.34*(.3+d)+s*.55);
      a=clamp(.64+.36*rim+.3*bevel+.25*v1+.3*cap,0.,1.);
    }
    a*=mix(.3+.5*rim,1.,uCalm); // đông thì ruột băng trong lại, chỉ còn cạnh: thấy được con đứng sau
    gl_FragColor=vec4(c*uTint*uTone*(.55+.45*smoothstep(-.05,.4,vQ.y))*a,a);
  }`;
// Sương giá trên đất: lông vũ băng tỏa từ tâm.
const FS_FROST = /* glsl */`
  uniform float uT, uDur, uSeed, uGrow, uThin; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x); if (r>1.) discard;
    float n=fbm(vP*3.+uSeed), k=uGrow>0.?min(1.,uT/uGrow):1., reach=1.-pow(max(1.-k,0.),1.8);
    float arm=abs(fract(a*9./6.2832+n*.45)-.5)*2., barb=abs(fract(r*11.-arm*2.6+n*1.2)-.5)*2.;
    float fern=smoothstep(.86,1.,1.-arm*.9)+smoothstep(.72,1.,barb)*smoothstep(.95,.25,arm)*.6;
    float body=smoothstep(reach,reach-.22,r+(n-.5)*.75)*smoothstep(.3,.72,n+fern*.3+(1.-r)*.3), front=exp(-pow(abs(r-reach*.96)*22.,2.))*(1.-k);
    float fade=smoothstep(uDur,uDur*.55,uT)*mix(1.,.6,smoothstep(.6,3.,uT)*step(uDur,99.)); // xong đòn thì dịu lại, chỉ còn dấu
    vec3 c=vec3(.05,.13,.22)*(.5+n)+vec3(.2,.44,.62)*fern*.55*smoothstep(1.,.3,r)+vec3(.3,.65,.95)*front*1.3;
    gl_FragColor=vec4(c*max(body,front)*fade,(body*.55+front*.3)*fade)*(1.-uThin*(1.-.75*fern));
  }`;
// Tuyết cuốn: các lớp xoáy chồng nhau thành khối, thưa ở giữa.
const VS_SWIRL = /* glsl */`uniform float uHigh, uBase; varying vec2 vP; varying float vL;
  void main(){ vP=position.xz; vL=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,uBase+vL*uHigh,position.z,1.); }`;
const FS_SWIRL = /* glsl */`
  uniform float uTime, uK, uFlash; uniform vec3 uLow, uTop; varying vec2 vP; varying float vL;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float w=uTime*(1.1-vL*.35)+2.3*log(r+.15), s=sin(w), c=cos(w); vec2 q=mat2(c,-s,s,c)*vP;
    float n=fbm(q*3.+vL*.8), f=fbm(q*vec2(9.,5.)-vL+uTime*.4), d=smoothstep(.46,.72,n*.7+f*.36)*smoothstep(1.,.72,r+(f-.5)*.2)*smoothstep(.1,.75,r);
    float a=d*uK;
    gl_FragColor=vec4((mix(uLow,uTop,clamp(vL*.8+(f-.4),0.,1.))+uTop*uFlash*smoothstep(.5,.9,f)*2.)*a,a*.8);
  }`;

// ---- Tia sét: sống chính gãy khúc theo nút, các nhánh con tách ra giữa đường; hình đổi 18 lần mỗi giây
const STRIPS = 10, KNOTS = 24;
const VS_BOLT = /* glsl */`${NOISE}
  uniform vec3 uFrom, uTo; uniform float uTime, uSeed, uWide, uFade, uArch; varying vec2 vUv; varying float vB;
  float jit(float i,float s){ return h21(vec2(i*3.7+uSeed*17.,s*7.3+floor(uTime*18.)*1.7))-.5; }
  vec3 D, S, U; float L;
  vec3 knot(float i,float s){ return S*jit(i,s)+U*jit(i,s+31.); }
  vec3 zig(float x,float s){ float i=floor(x); return mix(knot(i,s),knot(i+1.,s),fract(x)); }
  vec3 spine(float t){ return uFrom+D*L*t+vec3(0.,uArch*4.*t*(1.-t),0.)+(zig(t*13.,1.)*min(.3+L*.05,L*.22)+zig(t*31.,9.)*min(.12+L*.012,L*.08)+zig(t*4.,5.)*L*.11)*smoothstep(0.,.05,t)*smoothstep(1.,.95,t); } // hai đầu gần nhau thì bớt gãy, không thì thành một cục
  vec3 path(float t,float s){
    if (s<.5) return spine(t);
    float at=.08+.8*fract(s*.618+uSeed+floor(uTime*18.)*.37), l=L*(.1+.2*h21(vec2(s,uSeed)));
    vec3 dir=normalize(D*.75+S*jit(s,51.)*2.4+U*jit(s,61.)*1.8);
    return spine(at)+dir*l*t+zig(t*6.,10.+s)*l*.45*smoothstep(0.,.2,t);
  }
  void main(){
    float t=uv.x, s=position.z; vUv=uv; vB=s;
    vec3 d=uTo-uFrom; L=length(d)+.001; D=d/L; S=normalize(cross(D,vec3(.13,1.,.21))); U=cross(S,D);
    vec3 p=path(t,s), q=path(t+.012,s), w=normalize(cross(q-p+vec3(.00001),cameraPosition-p));
    // Dày mỏng theo từng khúc và thuôn về hai đầu: một sợi sống, không phải cái ống.
    float body=.62+.75*h21(vec2(floor(t*9.),uSeed*7.+s))*fract(t*9.)+.35*(1.-t);
    float width=(s<.5?.2*body*smoothstep(-.03,.08,t)*smoothstep(1.06,.86,t):.12*(1.-t)*(.6+.8*h21(vec2(s,uSeed*3.))))*uWide*(.45+.55*uFade);
    gl_Position=projectionMatrix*viewMatrix*vec4(p+w*(uv.y-.5)*2.*width,1.);
  }`;
const HOT = 'vec3(1.,.95,.74)';
const FS_BOLT = /* glsl */`
  uniform vec3 uColor; uniform float uFade, uFork; varying vec2 vUv; varying float vB;
  void main(){
    // Lõi trắng dày và phẳng, quầng chàm mỏng, ngoài cùng là vỏ xanh tối: giữa bầy đông hay trên muối, tuyết đều có viền cắt khỏi nền.
    float v=abs(vUv.y-.5)*2., core=smoothstep(.34,.08,v), halo=smoothstep(.72,.16,v), shade=smoothstep(1.,.6,v);
    float dim=(vB<.5?1.:.7*(1.-vUv.x*.6)*uFork)*uFade;
    gl_FragColor=vec4((uColor*(halo*.95*(1.-core)+shade*.1)+vec3(1.12,1.1,1.02)*core)*dim,max(shade*.86,core)*dim);
  }`;
// Vết sét cháy trên đất: cành than đen, mép đất nung bạc, tàn chàm rút dần từ ngọn về gốc. Hình cành lấy từ ảnh dấu đất nướng sẵn (R nứt, B cháy, A nhiễu).
const FS_SCAR = /* glsl */`
  uniform sampler2D uMarks; uniform float uT, uDur, uSeed, uTime; uniform vec3 uColor; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float a=uSeed*9., c=cos(a), s=sin(a), n0=vn(vP*5.+uSeed)-.5; vec2 q=mat2(c,-s,s,c)*vP; q+=vec2(n0,vn(vP*5.-uSeed)-.5)*.09;
    if (fract(uSeed*3.7)>.5) q.x=-q.x;
    vec4 m=texture2D(uMarks,q*.5+.5), m2=texture2D(uMarks,q.yx*.86+.5);
    float d=max(m.r-.5,(m2.r-.5)*.8-.04), open=smoothstep(0.,.1,uT)*smoothstep(1.,.86,r), wide=.05*(1.-r);
    float fray=(m.a-.5)*.1, limb=smoothstep(-.03-wide,.05-wide,d+fray)*open, lip=smoothstep(-.2-wide,-.03-wide,d+fray)*(1.-limb)*open;
    float soot=smoothstep(.12,.7,m.b)*open, heat=exp(-uT*(.9+r*1.6)), fade=smoothstep(uDur,uDur*.5,uT), crawl=.55+.45*sin(uTime*7.+m.a*22.+r*9.);
    vec3 glow=uColor*(1.2*heat+.16*exp(-uT*.5)*crawl*crawl*smoothstep(.5,.05,r))+vec3(.9,.95,1.)*heat*heat*.9;
    vec3 col=limb*glow*smoothstep(-.02,.1,d)+vec3(.085,.08,.085)*lip*smoothstep(.35,.75,m.a)*(.3+.7*soot);
    gl_FragColor=vec4(col*fade,max(max(limb*.9,lip*.42),soot*.6)*fade);
  }`;
// Điện bò trên đất: mạch gãy tỏa từ tâm và vành chập chờn.
const FS_VOLT = /* glsl */`
  uniform float uT, uDur, uSeed, uTime, uHollow; uniform vec3 uColor; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.) discard;
    float tick=floor(uTime*16.); vec2 q=vP+(vec2(vn(vP*13.+tick),vn(vP.yx*13.-tick))-.5)*.13;
    float n=fbm(q*4.5+uSeed+tick*.13), vein=smoothstep(.93,1.,1.-abs(n*2.-1.)), fine=smoothstep(.94,1.,1.-abs(fbm(q*9.-uSeed-tick*.21)*2.-1.));
    float k=1.-exp(-uT*12.), fade=smoothstep(uDur,uDur*.35,uT), body=smoothstep(k,k-.1,r);
    float x=r-k*.95+(n-.5)*.22, ring=exp(-x*x*1500.)*smoothstep(.35,.7,vn(vP*7.+tick))*exp(-uT*5.); // vành đứt đoạn, tắt nhanh: để mạch điện kể chuyện
    float open=mix(1.,.3+.7*smoothstep(.45,.85,r),uHollow), dim=mix(smoothstep(1.,.35,r),smoothstep(1.,.85,r),uHollow)*open; // uHollow: rộng cả sân thì giữ rìa, giữa thưa cho thấy quái
    float I=(vein*1.1+fine*.5)*dim*body+ring*(1.+uHollow);
    // Đất cháy sẫm bên dưới mạch sáng: nền tối thì chìm, nền tuyết thì thành khung đen cho tia điện.
    gl_FragColor=vec4((uColor*(I+.05*body)+${HOT}*vein*vein*.55*dim*body)*fade,(body*(.52+.2*vein)*smoothstep(1.,.62,r)*open+ring*.3)*fade);
  }`;
// Chớp sao: nhân nóng, tám tia dài ngắn so le, mỗi lần xoay một góc.
const FS_STAR = /* glsl */`
  uniform float uT, uSeed, uCalm; uniform vec2 uCard; uniform vec3 uColor; varying vec2 vP;
  void main(){
    vec2 p=vP/uCard.y*2.-vec2(0.,1.); float r=length(p); if (r>1.) discard;
    float a=(atan(p.y,p.x)+uSeed)*4./3.1416, i=floor(a+.5), off=abs(a-i)*r, far=(mod(i,2.)<.5?1.:.55)*(.75+.25*h21(vec2(mod(i+80.,8.),uSeed)))*(.55+.45*smoothstep(0.,.25,uT));
    float ray=smoothstep(.13*(1.-r/far),0.,off)*step(r,far), core=exp(-r*r*26.), halo=pow(1.-r,3.), k=(1.-uT*uT)*mix(.55,1.,uCalm);
    gl_FragColor=vec4((uColor*(halo*.75+ray*.8)+${HOT}*(core*1.4+ray*ray*1.1*(1.-r)))*k,min(1.,ray*.75+core*.8+smoothstep(.75,.2,r)*.5)*k);
  }`;
// Bóng điện để lại chỗ vừa đứng: dáng người áo choàng cầm trượng, viền sét, rã dần từ chân lên.
const VS_CARD = 'uniform vec2 uCard; varying vec2 vP; void main(){ vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); vP=vec2(uv.x-.5,uv.y)*uCard; gl_Position=projectionMatrix*viewMatrix*vec4(modelMatrix[3].xyz+r*vP.x+vec3(0.,vP.y,0.),1.); }';
const FS_SHELL = 'varying vec3 vN, vQ; void main(){ float f=abs(vN.z); gl_FragColor=vec4(vec3(.01,.05,.13)*f,smoothstep(.05,.8,f)*.7); }'; // quầng tối ôm cầu băng cho nổi khỏi bầy quái
const FS_RIM = 'uniform float uFade; void main(){ gl_FragColor=vec4(.055,.012,.006,1.)*uFade; }';
const VS_RIM = 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.05,1.); }';
const FS_GHOST = /* glsl */`
  uniform float uTime, uT, uSeed; uniform vec3 uColor; varying vec2 vP;
  float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
  void main(){
    vec2 p=vP; float tick=floor(uTime*20.); float rim=smoothstep(.95,.68,abs(vP.x))*smoothstep(2.5,2.28,vP.y); p.x+=(vn(vec2(p.y*5.,tick+uSeed))-.5)*.045*(1.+3.*uT);
    float w=mix(mix(.52,.17,smoothstep(0.,1.05,p.y)),.23,smoothstep(1.05,1.4,p.y))*(1.-smoothstep(1.4,1.62,p.y)*.75)+.025*sin(p.x*26.)*smoothstep(.3,0.,p.y);
    float d=max(abs(p.x)-w,p.y-1.6)*.8, hair=length((p-vec2(-.03,1.72))*vec2(1.,.82))-.155; d=min(d,hair);
    d=min(d,min(seg(p,vec2(.17,1.4),vec2(.45,1.18))-.085,seg(p,vec2(-.17,1.4),vec2(-.4,1.05))-.09));
    d=min(d,min(seg(p,vec2(.47,.04),vec2(.47,2.02))-.022,length((p-vec2(.47,2.16))*vec2(1.,.6))-.07));
    float n=fbm(p*vec2(6.,2.2)+uSeed+tick*.17), vein=smoothstep(.8,1.,1.-abs(n*2.-1.)), in1=smoothstep(.02,-.04,d), edge=exp(-d*d*1500.)*smoothstep(.3,.6,vn(p*7.+tick)), halo=exp(-max(d,0.)*7.)*.3;
    float gone=smoothstep(uT*2.9-1.,uT*2.9-.45,p.y+n*.5), k=gone*(1.-uT*uT)*smoothstep(0.,.3,p.y)*rim;
    gl_FragColor=vec4((uColor*(edge*.9+halo+in1*(.22+vein*.8))+vec3(.75,.7,1.)*(edge*.4+in1*vein*.25))*k,(in1*.7+edge*.2)*k);
  }`;
// Dịch Chuyển: không gian nứt gãy theo đường chớp, mép răng cưa không đều, trong là khoảng tối có vụn sáng bị hút. `uOpen` 1 là khe mở ra nhả người, 0 là khe khép sau lưng.
const FS_RIFT = /* glsl */`
  uniform float uTime, uT, uSeed, uOpen; uniform vec3 uColor; varying vec2 vP;
  float saw(float y,float f,float s){ float i=floor(y*f), k=fract(y*f); return mix(h21(vec2(i,s)),h21(vec2(i+1.,s)),k)-.5; }
  void main(){
    float y=(vP.y-1.55)/1.5, bow=pow(max(1.-abs(y),0.),.62), side=sign(vP.x);
    float w=mix(pow(1.-smoothstep(0.,.75,uT),1.4),smoothstep(0.,.12,uT)*(1.-smoothstep(.35,.9,uT)),uOpen);
    float mid=(saw(y,3.3,uSeed)*.8+saw(y,8.,uSeed+3.)*.22)*bow, x=vP.x-mid;
    float jag=(saw(y,5.,uSeed+7.+sign(x))*.7+saw(y,17.,uSeed+11.*sign(x))*.34)*bow;
    float e=abs(x)-(.62*bow*w*(1.+jag)+.03*bow), inside=smoothstep(.02,-.02,e);
    // Vết rạn nhỏ nứt ngang từ mép ra ngoài.
    float hair=0.; for (int i=0;i<5;i++) { float f=float(i), y0=(h21(vec2(f,uSeed))-.5)*1.5, l=.25+.5*h21(vec2(f,uSeed+5.)), sd=h21(vec2(f,uSeed+9.))>.5?1.:-1., dx=x*sd; hair+=smoothstep(.03,.006,abs(y-y0-dx*(.5-h21(vec2(f,2.)))-saw(dx,9.,f)*.09))*step(0.,dx)*smoothstep(l,l*.4,dx); }
    float edge=exp(-abs(e)*34.)*(.35+.65*vn(vec2(y*9.,uTime*7.)))*smoothstep(0.,.1,bow), halo=exp(-max(e,0.)*6.)*(1.-inside)*bow;
    vec2 q=vec2(x,y*1.5); float l=length(q), sw=fbm(vec2(atan(q.y,q.x)*1.4+l*3.-uTime*1.5,l*5.-uTime*2.5*(uOpen*2.-1.))), star=smoothstep(.64,.82,sw);
    float k=(1.-smoothstep(.75,1.,uT))*smoothstep(0.,.12,vP.y)*smoothstep(1.48,1.2,abs(vP.x));
    vec3 c=uColor*(halo*.35+inside*(.05+star*.7)+hair*.6*w)+${HOT}*(edge*1.1+hair*.5*w)+vec3(.8,.85,1.)*inside*star*star*.4;
    gl_FragColor=vec4(c,clamp(inside*.95+edge*.7+halo*.4+hair*.6*w,0.,1.))*k;
  }`;
// Bụi và đất bị hất ra (hoặc hút vào) quanh khe: tia xòe dài ngắn không đều, không có vành.
const FS_GATE = /* glsl */`
  uniform float uT, uTime, uOpen, uSeed; uniform vec3 uColor; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x); if (r>1.) discard;
    vec2 d=vP/max(r,.001); float far=.38+.6*vn(d*3.1+uSeed), fine=vn(d*11.+uSeed*3.);
    float go=mix(1.-.7*smoothstep(0.,.8,uT),1.-exp(-uT*9.),uOpen), reach=far*go, flow=fbm(vec2(fine*4.+a,r*5.-uTime*3.*(uOpen*2.-1.)));
    float ray=smoothstep(.42,.8,fine+(flow-.5)*.7)*smoothstep(reach,reach*.55,r), dust=smoothstep(reach,reach*.3,r+(flow-.5)*.3), fade=1.-smoothstep(.35,1.,uT);
    float hot=ray*smoothstep(.7,.1,r)*exp(-uT*3.);
    gl_FragColor=vec4((uColor*(ray*.5+hot*.8)+vec3(.05,.055,.085)*dust+${HOT}*hot*hot*.7)*fade,(dust*.55+ray*.25)*fade);
  }`;
// Cầu sét: nhân trắng tím xoáy, sáu tia uốn từ nhân ra vỏ, vỏ rách chập chờn.
const FS_PLASMA = /* glsl */`
  uniform float uTime, uFade, uSeed; uniform vec3 uColor; varying vec2 vP;
  void main(){
    vec2 p=vP-vec2(0.,uCardR); p/=uCardR; float r=length(p), a=atan(p.y,p.x), tick=floor(uTime*22.);
    if (r>1.) discard;
    float arcs=0.;
    for (int i=0;i<6;i++) {
      float s=float(i)*2.13+uSeed, at=s+uTime*(1.6-.5*mod(float(i),3.))+(vn(vec2(r*6.+s*3.,tick*.7+s))-.5)*2.4*r, da=abs(mod(a-at+3.1416,6.2832)-3.1416)*r;
      arcs+=(exp(-da*da*900.)+.35*exp(-da*da*90.))*step(.25,h21(vec2(s,tick)))*smoothstep(.98,.6,r);
    }
    float n=fbm(p*3.+vec2(uTime*2.,-uTime)+uSeed), shell=exp(-pow(abs(r-.66-(n-.5)*.16)*12.,2.))*(.35+.65*smoothstep(.35,.62,n)), core=exp(-r*r*17.)*(.8+.4*n), glow=pow(max(1.-r,0.),2.2);
    float ball=smoothstep(.74,.6,r);
    vec3 c=uColor*(glow*.18+ball*.04+shell*.9+arcs*1.1)+mix(uColor,vec3(1.),.88)*(smoothstep(.36,.2,r+(n-.5)*.16)*1.05+core*.5+arcs*.5*smoothstep(.75,.1,r));
    gl_FragColor=vec4(c,clamp(ball*.88+core*.4+smoothstep(.95,.7,r)*.3,0.,.96))*uFade;
  }`;
// Mây dông: từng cụm mây trôi theo người, dồn ở mép trên khung hình để không che trận; chớp sáng từ trong ruột.
const VS_PUFF = /* glsl */`
  attribute vec3 aAt; attribute vec4 aFlame; uniform float uTime; varying vec2 vUv; varying float vS, vTop;
  void main(){
    vUv=uv; vS=aFlame.y; float x=mod(aAt.x+uTime*.018*(.6+aAt.z)+1.4,2.8)-1.4; // đặt thẳng theo khung hình, trôi chậm sang phải
    vTop=smoothstep(.05,.4,uv.y)*smoothstep(1.4,1.1,abs(x));
    gl_Position=vec4(x+(uv.x-.5)*aFlame.z,aAt.y+(uv.y-.5)*aFlame.w,0.,1.);
  }`;
const FS_PUFF = /* glsl */`
  uniform float uTime, uK, uFlash; uniform vec3 uColor; varying vec2 vUv; varying float vS, vTop;
  void main(){
    vec2 p=(vUv-.5)*2.; float r=length(p); if (r>.98||vTop<.01) discard; // mây phủ nhiều lớp nửa trên màn hình: bỏ sớm điểm trống, chỉ một lần fbm
    float n=fbm(p*1.7+vS*40.+uTime*.1), m=vn(p*5.-vS*23.-uTime*.2)*.65+n*.35;
    float body=smoothstep(1.,.35,r+(n-.5)*1.1+(m-.5)*.35)*smoothstep(1.,.85,r), lit=clamp(n*.9+m*.6-.35+p.y*.4,0.,1.);
    float inner=uFlash*smoothstep(.45,.75,m)*smoothstep(.25,.6,fract(vS*7.+floor(uTime*9.)*.37));
    vec3 c=mix(vec3(.012,.012,.022),vec3(.5,.52,.68),lit*lit*1.5)+uColor*inner*.8;
    float a=body*vTop*uK; gl_FragColor=vec4(c*a,a);
  }`;
// Quả cầu điện, lõi cầu băng: viền sáng theo góc nhìn, lõi xoáy.
const VS_ORB = 'varying vec3 vN, vQ; void main(){ vQ=position; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FS_ORB = /* glsl */`
  uniform float uTime, uFade; uniform vec3 uColor; varying vec3 vN, vQ;
  void main(){
    float f=abs(vN.z), t=floor(uTime*15.)*.31, n=fbm(vQ.xy*2.7+vQ.z*2.+t), vein=smoothstep(.88,1.,1.-abs(n*2.-1.)), rim=pow(max(1.-f,0.),2.);
    vec3 c=uColor*(.12+rim*.9+vein*1.1)+mix(uColor,vec3(1.),.5)*pow(f,9.)*.7;
    gl_FragColor=vec4(c,.72)*uFade;
  }`;

const FLAME_P = { color: 0xff7a1c, color2: 0x5a0c02, spread: 0.7, speed: 1.6, up: 2.4, gravity: -1.5, drag: 1.4, size: 0.34, life: 0.5, radius: 0.3 };
const SOOT_P = { color: 0x2e2522, color2: 0x0c0a0a, spread: 0.8, speed: 1.2, up: 2, gravity: -0.5, drag: 1.6, size: 0.8, life: 1.1, radius: 0.5, blend: 'normal' };
const SPARK_P = { color: 0xffa040, color2: 0x9a1a02, spread: 0.9, speed: 7, up: 3.5, gravity: 13, drag: 1.2, size: 0.1, life: 0.7, radius: 0.2 };
const SNOW_P = { color: 0xb8e2ff, color2: 0x1c4a80, spread: 1, speed: 2.4, up: 0.8, gravity: 2, drag: 2, size: 0.1, life: 0.7, radius: 0.4 };
const FOG_P = { color: 0x9ab8cc, color2: 0x3a5468, spread: 0.9, speed: 1.8, up: 0.5, gravity: 0, drag: 2, size: 0.8, life: 0.9, radius: 0.5, blend: 'normal' };
const VOLT_P = { color: 0xfff0b8, color2: 0x2a3cff, spread: 1, speed: 6, up: 2, gravity: 8, drag: 2, size: 0.11, life: 0.4, radius: 0.15 };
const VOLT = 0x4a62ff; // xanh chàm: tím để cho tà giáo đồ, xanh lơ để cho băng

// Tinh thể sáu cạnh cao 1, hai đầu nhọn, hơi lệch tâm.
function crystalGeometry() {
  const at = (y, r, i, dx = 0) => { const a = (i / 6) * TAU, k = r * (i % 2 ? 1 : 0.8); return [Math.cos(a) * k + dx, y, Math.sin(a) * k]; }, pos = [], uv = [];
  for (let i = 0; i < 6; i++) {
    const a = at(0, 0.36, i), b = at(0, 0.36, i + 1), c = at(0.62 + 0.07 * (i % 3), 0.44, i, 0.03), d = at(0.62 + 0.07 * ((i + 1) % 6 % 3), 0.44, i + 1, 0.03);
    pos.push(...a, ...c, ...b, ...b, ...c, ...d, ...c, 0.1, 1, 0.04, ...d, ...a, ...b, 0, -0.3, 0);
    uv.push(0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0.5, 1, 1, 0, 0, 0, 1, 0, 0.5, 1);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}
// Khối băng nhiều tầng: mỗi hàng là [y, bán kính x, bán kính z, lệch x, xoay]; bán kính 0 thì chụm thành chóp. `jag` làm mép tầng cuối lởm chởm.
function prismGeometry(rows, n, jag = 0) {
  const pos = [], uv = [], at = ([y, rx, rz, dx = 0, turn = 0], i) => { const a = ((i % n) / n) * TAU + turn; return [Math.cos(a) * rx + dx, y + (rx && y > 0.7 ? jag * (((i % n) * 5) % 7 / 3 - 1) : 0), Math.sin(a) * rz]; };
  for (let k = 1; k < rows.length; k++) for (let i = 0; i < n; i++) {
    const a = at(rows[k - 1], i), b = at(rows[k - 1], i + 1), c = at(rows[k], i), d = at(rows[k], i + 1);
    pos.push(...a, ...c, ...b, ...b, ...c, ...d);
    uv.push(0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1); // mép mặt nằm ở 0 và 1: FS_ICE vẽ cạnh vát theo đó
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}
// Ba chiêu băng ba dáng: mũi lao xoắn thon dài, tảng băng dẹt vỡ mép, phiến giáp sáu cạnh. Tinh thể gốc để cho Vành Tuyết Tang.
const needleGeometry = () => prismGeometry([[-0.3, 0, 0], [0, 0.17, 0.17], [0.26, 0.3, 0.3, 0, 0.5], [0.6, 0.15, 0.15, 0.02, 1.1], [1, 0, 0]], 5);
const slabGeometry = () => prismGeometry([[-0.3, 0.6, 0.2, 0, TAU / 8], [0.45, 0.7, 0.2, 0.03, TAU / 8 + 0.12], [0.82, 0.6, 0.12, 0.08, TAU / 8 + 0.2], [0.8, 0, 0, 0.08]], 4, 0.2);
const plateGeometry = () => prismGeometry([[-0.07, 0, 0], [-0.07, 0.38, 0.38], [0, 0.5, 0.5], [0.07, 0.36, 0.36], [0.13, 0.16, 0.16], [0.13, 0, 0]], 6).rotateX(Math.PI / 2).translate(0, 0.5, 0);
function boltGeometry() {
  const pos = [], uv = [], idx = [], N = KNOTS * 3;
  for (let s = 0; s < STRIPS; s++) for (let i = 0; i <= N; i++) {
    const b = pos.length / 3;
    pos.push(0, 0, s, 0, 0, s); uv.push(i / N, 0, i / N, 1);
    if (i < N) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry().setIndex(idx).setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}
function fanGeometry(layers = 7, nr = 10, na = 10) {
  const pos = [], idx = [];
  for (let l = 0; l < layers; l++) for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
    const v = pos.length / 3;
    pos.push(i / nr, (j / na) * 2 - 1, l / (layers - 1));
    if (i < nr && j < na) idx.push(v, v + 1, v + na + 1, v + 1, v + na + 2, v + na + 1);
  }
  return new THREE.BufferGeometry().setIndex(idx).setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
function layerGeometry(layers) {
  const pos = [];
  for (let l = 0; l < layers; l++) for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) pos.push(x, l / (layers - 1), z);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
// Rắn lửa: cổ cong chữ S, đầu có sừng, hàm há; nhìn về +z, gốc ở (0,0,0).
function serpentGeometry() {
  const k = new Kit(), hide = mat(0x7a1c08, 0, 0.5, 0.34), belly = mat(0xffa030, 0, 0.5, 1.1), horn = mat(0x1c0f0c, 0, 0.4), fire = mat(0xffb03a, 0, 0.4, 1.2);
  const neck = [[0, -0.2, 0], [0, 0.45, -0.28], [0, 1, -0.36], [0, 1.5, -0.1], [0, 1.78, 0.28]];
  k.add(tube(neck, [0.3, 0.27, 0.22, 0.18, 0.2], 9, 16), hide);
  k.add(tube(neck.map(([x, y, z]) => [x, y, z + 0.13]), [0.2, 0.18, 0.14, 0.11, 0.1], 7, 14), belly);
  for (let i = 0; i < 6; i++) { const t = i / 5; k.add(new THREE.ConeGeometry(0.07, 0.34 - t * 0.08, 4), horn, [0, 0.35 + t * 1.3, -0.5 + Math.abs(t - 0.45) * 0.25 + t * 0.2], [-1.1 + t * 0.5, 0, 0], 1, true); }
  k.add(rock(0.24, 1), hide, [0, 1.86, 0.36], [0.1, 0, 0], [0.95, 0.72, 1.35], true);
  k.add(rock(0.15, 1), hide, [0, 1.87, 0.7], [0.1, 0, 0], [0.95, 0.55, 1.4], true);
  k.add(rock(0.14, 1), hide, [0, 1.66, 0.6], [0.45, 0, 0], [0.95, 0.4, 1.7], true);
  k.add(rock(0.12, 1), fire, [0, 1.76, 0.58], [0.2, 0, 0], [0.9, 0.45, 1.6]);
  for (const s of [-1, 1]) {
    k.add(tube([[s * 0.13, 1.98, 0.25], [s * 0.26, 2.12, 0], [s * 0.24, 2.3, -0.26]], [0.065, 0.05, 0.008], 5, 6), horn);
    k.add(rock(0.045), fire, [s * 0.15, 1.96, 0.55]);
    for (const z of [0.66, 0.78]) k.add(new THREE.ConeGeometry(0.022, 0.1, 4), mat(0xd8c49a), [s * 0.08, 1.77, z], [Math.PI, 0, 0]);
  }
  return k.build();
}
// Vỏ ngoài phồng nhẹ của rắn: vẽ mặt sau thành viền vàng kim, giữa đám đông vẫn thấy ba cái đầu.
function hullOf(geometry) {
  const g = mergeVertices(new THREE.BufferGeometry().setIndex(geometry.index).setAttribute('position', geometry.attributes.position), 1e-3);
  g.computeVertexNormals();
  return g;
}
// Cánh phượng: ba tầng lông vũ xòe từ vai, sải theo +x; mép lông sáng rực.
function wingGeometry() {
  const k = new Kit(), tones = [mat(0xe06a08, 0, 0.5, 0.62), mat(0xffa21e, 0, 0.5, 0.85), mat(0xffd870, 0, 0.5, 1.1)];
  k.add(tube([[0, 0, 0], [0.7, 0.16, 0.12], [1.5, 0.1, 0.02], [2.3, 0, -0.2]], [0.13, 0.11, 0.07, 0.02], 6, 12), tones[1]);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row; i++) {
    const t = (i + 0.4) / (9 - row), long = (0.75 + 1.15 * t) * (1 - row * 0.28), lean = 0.12 + t * 1.15;
    k.add(blade([[0, 0.09], [long * 0.6, 0.13], [long, 0]], [[0, -0.09], [long * 0.6, -0.12], [long, 0]], 0.02, 5), tones[row], [0.12 + t * 2.1, 0.03 + row * 0.035, 0.05 - t * 0.16], [-Math.PI / 2, 0, -lean, 'XYZ'], 1);
  }
  return k.build();
}
function birdGeometry() {
  const k = new Kit(), red = mat(0xe0660a, 0, 0.5, 0.5), gold = mat(0xffdc78, 0, 0.5, 1.15), beak = mat(0x2a1408, 0, 0.3);
  k.add(tube([[0, 0, -0.65], [0, 0.02, -0.2], [0, 0.1, 0.35], [0, 0.3, 0.72], [0, 0.46, 0.95]], [0.05, 0.26, 0.28, 0.14, 0.12], 9, 16), red);
  k.add(rock(0.17, 1), gold, [0, 0.5, 1.02], [0, 0, 0], [0.9, 0.9, 1.2], true);
  k.add(new THREE.ConeGeometry(0.07, 0.3, 5), beak, [0, 0.45, 1.3], [Math.PI / 2 + 0.25, 0, 0]);
  for (let i = -1; i <= 1; i++) k.add(new THREE.ConeGeometry(0.03, 0.42, 4), gold, [i * 0.06, 0.72, 0.86], [-0.7, 0, -i * 0.3]);
  for (let row = 0; row < 5; row++) for (let i = -2; i <= 2; i++) { // lông lưng xếp lớp cho thân đỡ trơn
    const a = i * 0.5 + (row % 2) * 0.25, z = 0.5 - row * 0.24;
    k.add(blade([[0, 0.05], [0.2, 0.075], [0.36, 0]], [[0, -0.05], [0.2, -0.075], [0.36, 0]], 0.015, 3), row % 2 ? gold : red, [Math.sin(a) * 0.24, 0.1 + z * 0.14 + Math.cos(a) * 0.2, z], [-Math.PI / 2 - 0.12, 0, 0], 1);
  }
  for (let i = -2; i <= 2; i++) {
    const long = 2.3 - Math.abs(i) * 0.35;
    k.add(blade([[0, 0.07], [long * 0.7, 0.16], [long, 0]], [[0, -0.07], [long * 0.7, -0.16], [long, 0]], 0.025, 6), i % 2 ? red : gold, [i * 0.06, 0, -0.5], [-Math.PI / 2, 0, i * 0.17], 1);
  }
  return k.build();
}

// Một chiêu sét bung cả chục tia, dấu đất thì nằm lại nhiều giây: đếm đủ vào calm.js thì chính nó tự mờ đi. Mỗi mảnh chỉ tính bằng này phần.
const LIGHT = { Bolt: 0.2, Volt: 0.25, Star: 0.3, Shard: 0.2, Sprout: 0.2, Frost: 0.1, Glass: 0.5, Gate: 0.5, Scar: 0 };
const SCARS = 16; // vết sét cũ nhất nhường chỗ

// Vệt đầu trượng: nét chổi thuôn hai đầu, xé sợi, lõi nóng, thay cho dải phẳng dùng chung. uv.x là tuổi, uv.y dọc đầu trượng.
const FS_SWISH = /* glsl */`
  uniform vec3 uColor; varying vec2 vUv;
  void main(){
    float age=clamp(vUv.x,0.,1.), v=(vUv.y-.56)*2.2, life=1.-age, thin=.12+.88*pow(life,1.3)*smoothstep(0.,.18,age+.05);
    float n=vn(vec2(age*4.,vUv.y*16.)), m=vn(vec2(age*11.+3.,vUv.y*44.)), y=abs(v+(n-.5)*.35)/thin;
    float body=smoothstep(1.,.15,y)*smoothstep(.2,.62,n*.55+m*.45+life*.28)*smoothstep(0.,.25,life)*smoothstep(0.,.09,vUv.y)*smoothstep(1.,.91,vUv.y), core=body*smoothstep(.42,.05,y)*life*life;
    gl_FragColor=vec4(uColor*body*1.05+mix(uColor,vec3(1.,.97,.9),.6)*core*1.1,body*.5);
  }`;

/** Hiệu ứng của Phù Thủy. Các pool cắm vào `game.effects.kinds` nên cập nhật và dọn khi đổi vùng đi chung một đường. */
export class SorceressFx {
  constructor(game, scene) {
    Object.assign(this, { game, scene, particles: game.particles, uTime: game.effects.uTime, p: { dir: [0, 1, 0] }, m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3() });
    this.geo = { ice: crystalGeometry(), needle: needleGeometry(), slab: slabGeometry(), plate: plateGeometry(), bolt: boltGeometry(), fan: fanGeometry(), mist: layerGeometry(7), ball: new THREE.IcosahedronGeometry(1, 10), card: new THREE.PlaneGeometry(1, 1), orb: new THREE.SphereGeometry(1, 20, 14), serpent: serpentGeometry(), wing: wingGeometry(), bird: birdGeometry() };
    for (const kind of ['Boom', 'Blast', 'Ball', 'Breath', 'Wall', 'Hydra', 'Bird', 'Torch', 'Case', 'Lance', 'Sprout', 'Shard', 'Burst', 'Ring', 'Coat', 'Frost', 'Ridge', 'Orb', 'Hail', 'Snow', 'Bolt', 'Volt', 'Star', 'Ghost', 'Rift', 'Gate', 'Glass', 'Scar', 'Balls', 'Cloud']) {
      const pool = this[`pool${kind}`] = new Pool(() => {
        const o = this[`make${kind}`]();
        Object.assign(o, { t: 0, dur: 1, drip: 0, out: 0 }).obj.visible = false;
        scene.add(o.obj);
        return o;
      });
      const light = LIGHT[kind] ?? 1;
      pool.step = (o, dt) => { if (light < 1) note(light - 1); return this[`step${kind}`](o, dt); }; // Effects.update gọi với `this` của nó
      pool.release(pool.acquire()); // dựng sẵn một bản để postfx.warm() vẽ thử
      game.effects.kinds.push(pool);
    }
  }

  // ---- Đồ nghề chung
  spawn(pool, x, z, duration) {
    const o = pool.acquire();
    Object.assign(o, { t: 0, dur: duration, drip: 0, out: 0 }).obj.visible = true;
    o.obj.position.set(x, 0, z);
    if (o.u?.uSeed) o.u.uSeed.value = Math.random() * 40;
    if (o.u?.uOut) o.u.uOut.value = 0;
    if (o.u?.uT) o.u.uT.value = 0;
    return o;
  }

  uniforms(...names) {
    const u = { uTime: this.uTime };
    for (const n of names) u[n] = { value: 0 };
    return u;
  }

  mesh(geo, u, vs, fs, order = 3) {
    const m = new THREE.Mesh(geo, fxMaterial(Object.assign(u, { uCalm: CALM }), vs, fs));
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  }

  flat(u, fs) { const m = this.mesh(FLAT, u, VS_FLAT, fs, 1); m.position.y = 0.05; return m; }

  // Cụm `n` tinh thể. `put` đặt từng cái: nghiêng theo (lx, lz), mọc sau `delay` giây.
  ice(n, tone = 1, shape = 'ice', solid = false, clear = shape !== 'ice') { // `clear`: băng trong; Vành Tuyết Tang giữ băng đục phiến lớn
    const u = this.uniforms('uT', 'uOut', 'uFall', 'uTone', 'uClear'), geo = this.geo[shape].clone(), grow = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    u.uTint = { value: new THREE.Color(1, 1, 1) };
    u.uTone.value = tone; u.uClear.value = clear ? 1 : 0; u.uCalm = solid ? { value: 1 } : CALM; // `solid`: chiêu nhỏ, giữa đông vẫn phải đặc
    geo.setAttribute('aGrow', grow);
    const mat3 = fxMaterial(u, VS_ICE, FS_ICE), mesh = new THREE.InstancedMesh(geo, mat3, n);
    mat3.depthWrite = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return { mesh, u, grow, n };
  }

  put({ mesh, grow }, i, x, y, z, w, h, lx = 0, lz = 0, delay = 0) {
    this.v.set(lx, 1, lz).normalize();
    this.q.setFromUnitVectors(this.s.set(0, 1, 0), this.v).multiply(this.spin ??= new THREE.Quaternion());
    this.spin.setFromAxisAngle(this.s, i * 2.4);
    mesh.setMatrixAt(i, this.m.compose(this.v.set(x, y, z), this.q, this.s.set(w, h, w)));
    grow.setXYZ(i, delay, Math.random(), Math.random());
  }

  // Như `put` nhưng cho khối dẹt: `yaw` là hướng mặt phẳng nhìn ra, `lean` là ngả về phía đó.
  lay({ mesh, grow }, i, x, y, z, [w, h, d], yaw, lean, delay = 0) {
    mesh.setMatrixAt(i, this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(lean, yaw, 0, 'YXZ')), this.s.set(w, h, d)));
    grow.setXYZ(i, delay, Math.random(), Math.random());
  }

  sent({ mesh, grow }, count = mesh.count) { mesh.count = count; mesh.instanceMatrix.needsUpdate = grow.needsUpdate = true; }

  flames(n, u = this.uniforms('uT', 'uOut'), vs = VS_FLAME, fs = FS_FLAME) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex([0, 1, 2, 1, 3, 2]);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), flame = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    geo.setAttribute('aAt', at);
    geo.setAttribute('aFlame', flame);
    geo.instanceCount = n;
    return { mesh: this.mesh(geo, u, vs, fs, 4), u, at, flame, put(i, x, y, z, w, h, delay = 0) { at.setXYZ(i, x, y, z); flame.setXYZW(i, delay, Math.random(), w, h); at.needsUpdate = flame.needsUpdate = true; } };
  }

  grain(kind, x, y, z, count, extra) {
    const { dir } = this.p;
    dir[0] = dir[2] = 0; dir[1] = 1;
    this.particles.emit(Object.assign(this.p, { blend: undefined }, kind, { x, y, z, count }, extra));
  }

  drops(o, dt, rate) { o.drip += dt * rate; const n = Math.floor(o.drip); o.drip -= n; return n; }

  // Đang tắt dần chưa: trả về 0 tới 1 trong `fade` giây sau khi `valid()` thôi đúng hoặc hết giờ.
  leaving(o, dt, fade) {
    if (o.out > 0 || o.t >= o.dur || (o.valid && !o.valid())) o.out += dt;
    return clamp01(o.out / fade);
  }

  // ==================== HỎA ====================
  makeBoom() {
    const obj = new THREE.Group(), u = this.uniforms('uT', 'uSeed'), hu = { ...u, uT: { value: 0 } };
    const ball = this.mesh(this.geo.ball, u, VS_BOOM, FS_BOOM, 3), heat = this.flat(hu, FS_HEAT);
    ball.material.side = THREE.FrontSide;
    obj.add(ball, heat);
    return { obj, u, hu, ball, heat, r: 1 };
  }

  boom(x, z, { radius = 2.4 } = {}) {
    const o = this.spawn(this.poolBoom, x, z, 0.5 + radius * 0.05);
    o.r = radius;
    o.heat.scale.setScalar(radius * 1.35);
    this.grain(SPARK_P, x, 0.7, z, Math.round(10 + radius * 7), { speed: radius * 3.6 });
    if (radius > 1.5) {
      this.blast(x, z, { radius: radius * 0.95, tall: 0.75, core: 0, n: 16, hold: 0.3 }); // lưỡi lửa liếm ra quanh cầu nổ
      this.grain(SOOT_P, x, radius * 0.5, z, Math.round(radius * 3), { size: radius * 0.38, radius: radius * 0.4 });
    }
    this.stepBoom(o);
  }

  stepBoom(o) {
    const k = clamp01(o.t / o.dur);
    o.u.uT.value = k; o.hu.uT.value = o.t;
    o.ball.scale.setScalar(o.r * (0.36 + 0.62 * easeOut(k * 1.4)));
    o.ball.position.y = o.r * (0.25 + 0.4 * k);
    o.ball.visible = k < 1;
    return o.t > o.dur + 0.3;
  }

  // Lửa phun từ đất: lõi nổ nhỏ rồi các lưỡi lửa tỏa ra thành sóng, chừa khe cho thấy quái.
  makeBlast() {
    const obj = new THREE.Group(), fire = this.flames(44), hu = this.uniforms('uT', 'uSeed'), bu = this.uniforms('uT', 'uSeed'), heat = this.flat(hu, FS_HEAT), ball = this.mesh(this.geo.ball, bu, VS_BOOM, FS_BOOM, 3);
    ball.material.side = THREE.FrontSide;
    obj.add(heat, ball, fire.mesh);
    return { obj, u: fire.u, fire, hu, bu, heat, ball, r: 1, core: 1 };
  }

  blast(x, z, { radius = 2.4, tall = 1, core = 0.36, n = 20, hold = 0.24 } = {}) {
    const o = this.spawn(this.poolBlast, x, z, hold + 0.16);
    Object.assign(o, { r: radius, core });
    o.bu.uSeed.value = Math.random() * 40;
    o.heat.scale.setScalar(radius);
    o.fire.mesh.geometry.instanceCount = n;
    for (let i = 0; i < n; i++) { // xoắn ốc hoa hướng dương: thưa đều, càng xa mọc càng muộn và càng thấp
      const k = Math.sqrt((i + 0.4) / n), a = i * 2.4 + rand(-0.2, 0.2), d = radius * 0.92 * k, big = (1.15 - 0.6 * k) * radius ** 0.6 * tall;
      o.fire.put(i, Math.sin(a) * d, 0, Math.cos(a) * d, big * rand(0.6, 0.85), big * rand(1.2, 1.9), k * 0.16);
    }
    this.grain(SPARK_P, x, 0.6, z, Math.round(12 + radius * 8), { speed: radius * 4, up: 5 });
    if (radius > 1.5) this.grain(SOOT_P, x, 0.6, z, Math.round(radius * 3), { size: radius * 0.24, radius: radius * 0.5, up: 3 });
    this.stepBlast(o, 0);
  }

  // Bấm mà không có gì để cháy: vài lưỡi lửa con xì lên rồi tắt thành khói.
  fizzle(x, z, radius = 1.8) {
    this.blast(x, z, { radius, tall: 0.55, core: 0, n: 22, hold: 0.6 });
    this.grain(SPARK_P, x, 0.4, z, 26, { speed: 3.2, up: 4.5, radius: 1, life: 0.9 });
    this.grain(SOOT_P, x, 0.5, z, 12, { size: 0.75, radius: 1.1, up: 2.2, life: 1.5 });
  }

  stepBlast(o, dt) {
    const out = this.leaving(o, dt, 0.32), k = clamp01(o.t / 0.3);
    o.u.uT.value = o.t; o.u.uOut.value = out; o.hu.uT.value = o.t; o.bu.uT.value = 0.15 + 0.85 * k;
    o.ball.visible = k < 1 && o.core > 0;
    o.ball.scale.setScalar(Math.max(0.001, o.r * o.core * (0.4 + 0.7 * easeOut(k))));
    o.ball.position.y = o.r * o.core * (0.6 + 0.9 * k);
    return out >= 1;
  }

  // Cầu lửa bay theo `at`; `arc` có thì tự bay từ `from` tới `to`.
  makeBall() {
    const obj = new THREE.Group(), u = this.uniforms('uT', 'uSeed'), ball = this.mesh(this.geo.ball, u, VS_BOOM, FS_BOOM, 3), comet = createComet();
    ball.material.side = THREE.FrontSide;
    comet.u.uTime = comet.mesh.material.uniforms.uTime = this.uTime;
    comet.u.uColor.value.set(0xff5a10);
    obj.add(ball, comet.mesh);
    return { obj, u, ball, comet, at: null, to: null, valid: null, size: 1, fx: 0, fz: 0 };
  }

  fireball(at, { valid = null, size = 1.45 } = {}) {
    const o = this.spawn(this.poolBall, at.x, at.z, 3);
    Object.assign(o, { at, valid, size, to: null });
    o.comet.u.uSize.value = 0.42 * size; o.comet.u.uLen.value = 5.2;
    o.comet.u.uDir.value.set(Math.sin(at.yaw ?? 0), 0, Math.cos(at.yaw ?? 0));
    this.stepBall(o, 0);
  }

  ember(from, to, seconds) {
    const o = this.spawn(this.poolBall, from.x, from.z, seconds);
    Object.assign(o, { at: null, valid: null, size: 0.5, to, fx: from.x, fz: from.z });
    o.comet.u.uSize.value = 0.2; o.comet.u.uLen.value = 3;
    this.stepBall(o, 0);
  }

  stepBall(o, dt) {
    const { obj, at, to } = o, k = clamp01(o.t / o.dur);
    if (o.t >= o.dur || (o.valid && !o.valid())) { o.at = o.to = o.valid = null; return true; }
    if (to) {
      obj.position.set(o.fx + (to.x - o.fx) * k, 0.6 + Math.sin(k * Math.PI) * 1.6, o.fz + (to.z - o.fz) * k);
      o.comet.u.uDir.value.set(to.x - o.fx, Math.cos(k * Math.PI) * 4, to.z - o.fz).normalize();
    } else obj.position.set(at.x, 1.15, at.z);
    o.u.uT.value = 0.12 + 0.1 * Math.sin(o.t * 30);
    o.ball.rotation.set(o.t * 13, o.t * 5, 0);
    o.ball.scale.setScalar(0.52 * o.size);
    for (let n = this.drops(o, dt, 90 * o.size); n > 0; n--) this.grain(n % 4 ? FLAME_P : SPARK_P, obj.position.x, obj.position.y, obj.position.z, 1, { radius: 0.2, up: 0.8, ...(n % 4 ? null : { speed: 2 }) });
    return false;
  }

  makeBreath() {
    const u = this.uniforms('uT', 'uOut', 'uArc', 'uR');
    const obj = new THREE.Group(), fire = this.flames(38, u, VS_TONGUE);
    for (let i = 0; i < 38; i++) fire.put(i, ((i * 0.618) % 1) * 2 - 1, (i * 0.381) % 1, Math.random() - 0.2, rand(1, 1.5), rand(2, 3));
    fire.mesh.material.side = THREE.DoubleSide;
    obj.add(this.mesh(this.geo.fan, u, VS_BREATH, FS_BREATH, 3), fire.mesh);
    return { obj, u, cone: null, valid: null };
  }

  breath(cone, { radius, arc, valid }) {
    const o = this.spawn(this.poolBreath, cone.x, cone.z, 9);
    Object.assign(o, { cone, valid });
    o.u.uR.value = radius * 1.08; o.u.uArc.value = arc * 1.15;
    this.stepBreath(o, 0);
  }

  stepBreath(o, dt) {
    const { cone, obj, u } = o, out = this.leaving(o, dt, 0.35), R = u.uR.value;
    u.uT.value = o.t; u.uOut.value = out;
    obj.position.x = cone.x; obj.position.z = cone.z; obj.rotation.y = cone.yaw;
    if (out >= 1) { o.cone = o.valid = null; return true; }
    for (let n = out > 0 ? 0 : this.drops(o, dt, 110); n > 0; n--) {
      const a = cone.yaw + rand(-0.5, 0.5) * cone.arc, d = Math.random() ** 0.6 * R * 0.9, c = [Math.sin(a), 0.12, Math.cos(a)];
      this.grain(n % 3 ? SPARK_P : SOOT_P, cone.x + c[0] * d, 0.9, cone.z + c[2] * d, 1, { dir: c, spread: 0.2, speed: 8, gravity: n % 3 ? 5 : -1, life: 0.5, size: n % 3 ? 0.11 : 0.7 });
    }
    return false;
  }

  makeWall() {
    const obj = new THREE.Group(), fire = this.flames(64), cu = { ...fire.u, uHalf: { value: new THREE.Vector2(1, 1) }, uRing: { value: 0 } }, coal = this.flat(cu, FS_COAL);
    obj.add(coal, fire.mesh);
    return { obj, u: fire.u, fire, coal, cu, ring: 0, half: 1 };
  }

  wall(x, z, yaw, { length = 0, ring = 0, duration = 5 }) {
    const o = this.spawn(this.poolWall, x, z, duration), hx = ring ? ring + 0.6 : 1.35, hz = ring ? hx : length / 2 + 0.5, n = 64;
    Object.assign(o, { ring, half: length / 2 });
    o.obj.rotation.y = yaw;
    o.cu.uHalf.value.set(hx, hz); o.cu.uRing.value = ring ? 1 : 0;
    o.coal.scale.set(hx, 1, hz);
    for (let i = 0; i < n; i++) {
      if (ring) {
        const a = (i / n) * TAU, inner = i % 4 === 0, r = inner ? rand(0.4, ring - 1) : ring + rand(-0.25, 0.25);
        o.fire.put(i, Math.sin(a) * r, 0, Math.cos(a) * r, rand(1, 1.5) * (inner ? 0.8 : 1), rand(1.9, 2.9) * (inner ? 0.55 : 1), rand(0, 0.12) + i * 0.003);
      } else {
        const t = (i / (n - 1)) * 2 - 1;
        o.fire.put(i, rand(-0.55, 0.55), 0, t * length / 2, rand(1.1, 1.7), rand(2, 3.4) * (1 - 0.25 * t * t), Math.abs(t) * 0.25);
      }
    }
    this.stepWall(o, 0);
  }

  stepWall(o, dt) {
    const out = this.leaving(o, dt, 0.7), { x, z } = o.obj.position, yaw = o.obj.rotation.y;
    o.u.uT.value = o.t; o.u.uOut.value = out;
    for (let n = out > 0 ? 0 : this.drops(o, dt, 34); n > 0; n--) {
      const a = Math.random() * TAU, s = o.ring ? o.ring : rand(-o.half, o.half), dx = Math.sin(o.ring ? a : yaw) * s, dz = Math.cos(o.ring ? a : yaw) * s;
      this.grain(n % 4 ? SPARK_P : SOOT_P, x + dx, 1, z + dz, 1, { speed: 1.4, up: 3.2, gravity: -0.6, radius: 0.5, life: 1.1 });
    }
    return out >= 1;
  }

  makeHydra() {
    const obj = new THREE.Group(), fire = this.flames(14), cu = { ...fire.u, uHalf: { value: new THREE.Vector2(2, 2) }, uRing: { value: 1 } }, coal = this.flat(cu, FS_COAL), heads = [];
    const m = makeMaterial(0xff6a14), ru = this.uniforms('uFade'), hull = this.geo.hull ??= hullOf(this.geo.serpent);
    m.userData.u.uTime = this.uTime;
    m.userData.u.uGlow.value = 1.3;
    for (let i = 0; i < 4; i++) { const h = new THREE.Mesh(this.geo.serpent, m); h.castShadow = true; const rim = this.mesh(hull, ru, VS_RIM, FS_RIM, 3); rim.material.side = THREE.BackSide; h.add(rim); const stem = new THREE.Group(); stem.add(h); obj.add(stem); heads.push(Object.assign(h, { aim: 0, spat: 1 })); }
    coal.scale.set(2, 1, 2);
    obj.add(coal, fire.mesh);
    const o = { obj, u: fire.u, ru, fire, heads, mu: m.userData.u, valid: null, n: 3 };
    o.view = { spit: (i, yaw) => { const h = heads[i]; h.aim = yaw; h.spat = 0; } };
    return o;
  }

  hydra(x, z, { heads = 3, duration = 9, valid = null } = {}) {
    const o = this.spawn(this.poolHydra, x, z, duration);
    Object.assign(o, { valid, n: heads });
    o.mu.uDissolve.value = 0;
    o.heads.forEach((h, i) => { const a = (i / heads) * TAU + 3.93; h.visible = i < heads; h.parent.position.set(Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72); h.parent.rotation.set(Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4); // góc 3.93 hợp với máy quay: một đầu đứng sau, hai đầu hai bên. Cổ ngả ra ba phía nên cùng nhắm một con vẫn thấy đủ từng đầu
      h.aim = h.rotation.y = a; h.spat = 1; });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, r = i % 2 ? 0.7 : 1.35; o.fire.put(i, Math.sin(a) * r, 0, Math.cos(a) * r, rand(0.7, 1.1), rand(0.5, 0.95), rand(0, 0.15)); } // lửa thấp dưới cổ, không che đầu
    this.stepHydra(o, 0);
    return o.view;
  }

  stepHydra(o, dt) {
    const out = this.leaving(o, dt, 0.5), { x, z } = o.obj.position;
    o.u.uT.value = o.t; o.u.uOut.value = out; o.mu.uDissolve.value = out; o.ru.uFade.value = 1 - out;
    o.heads.forEach((h, i) => {
      if (i >= o.n) return;
      h.spat += dt;
      // Ngóc đầu ra sau rồi bổ tới lúc khạc.
      const s = h.spat, lunge = s < 0.4 ? Math.sin((s / 0.4) * Math.PI) : 0, rise = easeOut((o.t - i * 0.08) / 0.45);
      let d = h.aim + (s < 0.6 ? 0 : [0.5, -0.5, 0, 0.9][i]) - h.rotation.y; // lúc chờ thì mỗi đầu ngó một phía
      d = Math.atan2(Math.sin(d), Math.cos(d));
      h.rotation.y += d * Math.min(1, dt * 11);
      h.rotation.x = lunge * 0.42 + Math.sin(o.t * 2.1 + i * 2) * 0.07;
      h.rotation.z = Math.sin(o.t * 1.6 + i * 1.7) * 0.12;
      h.scale.setScalar(Math.max(0.001, [1.5, 1.12, 1.32, 1.05][i] * rise * (1 - out * 0.4)));
    });
    for (let n = out > 0 ? 0 : this.drops(o, dt, 16); n > 0; n--) this.grain(SPARK_P, x, 1.4, z, 1, { speed: 1, up: 2, gravity: -1, radius: 1 });
    if (out < 1) return false;
    o.valid = null;
    return true;
  }

  makeBird() {
    const obj = new THREE.Group(), body = new THREE.Group(), fire = this.flames(10), m = makeMaterial(0xffa630), wings = [];
    m.userData.u.uTime = this.uTime;
    m.userData.u.uGlow.value = 1.15;
    m.side = THREE.DoubleSide;
    for (const s of [1, -1]) { const w = new THREE.Mesh(this.geo.wing, m); w.scale.x = s; w.position.set(s * 0.12, 0.12, 0.25); wings.push(w); }
    body.add(new THREE.Mesh(this.geo.bird, m), ...wings);
    for (const c of body.children) { c.frustumCulled = false; c.castShadow = true; }
    for (let i = 0; i < 10; i++) { const s = (i / 9) * 2 - 1; fire.put(i, s * 2.6, -0.1, -0.2 - Math.abs(s) * 0.5, 1, rand(0.9, 1.5)); }
    const heart = this.mesh(this.geo.orb, this.uniforms(), VS_ORB, FS_HEART, 4); // lõi trắng vàng trong ngực, quầng loang ra khỏi thân
    heart.scale.set(0.5, 0.45, 0.95); heart.position.set(0, 0.15, 0.2);
    body.add(fire.mesh, heart);
    const ou = this.uniforms('uT'), omen = this.flat(ou, FS_OMEN);
    obj.add(body, omen);
    return { obj, body, omen, ou, wings, u: fire.u, mu: m.userData.u, nest: null, valid: null, r: 5, dive: 1 };
  }

  phoenix(nest, { from = nest, radius = 5, dive = 0.75, duration = 6, valid = null } = {}) {
    const o = this.spawn(this.poolBird, nest.x, nest.z, duration);
    Object.assign(o, { nest, valid, r: radius, dive });
    o.omen.scale.setScalar(radius);
    o.fx = from.x - nest.x; o.fz = from.z - nest.z;
    o.way = Math.hypot(o.fx, o.fz) > 1 ? Math.atan2(-o.fx, -o.fz) : Math.PI / 4;
    o.omen.rotation.y = o.way + Math.PI;
    this.grain(FLAME_P, from.x, 2, from.z, 46, { radius: 0.8, speed: 5, up: 3, size: 0.5 });
    this.grain(SPARK_P, from.x, 2, from.z, 40, { speed: 9 });
    this.stepBird(o, 0);
  }

  stepBird(o, dt) {
    const { obj, body, wings, nest, dive } = o, out = this.leaving(o, dt, 0.45), k = clamp01(o.t / dive), p = body.position;
    obj.position.x = nest.x; obj.position.z = nest.z;
    let flap;
    o.omen.visible = k < 1 || o.t < dive + 0.2;
    o.ou.uT.value = k < 1 ? easeOut(k * 1.3) : 1 - clamp01((o.t - dive) / 0.2);
    if (k < 1) { // vút lên từ đầu trượng, xòe cánh ở đỉnh rồi khép lại lao xuống: lúc nào cũng nằm trong khung hình
      const rise = Math.min(1, k / 0.5), fall = Math.max(0, (k - 0.5) / 0.5), go = k < 0.5 ? 0.45 * k / 0.5 : 0.45 + 0.55 * fall ** 1.6;
      p.set(o.fx * (1 - go), 0.8 + (1 + 2.3 * easeOut(rise)) * (1 - fall ** 2.2), o.fz * (1 - go));
      body.rotation.set(-0.75 * (1 - rise) + 1.15 * Math.min(1, fall * 2), o.way, 0, 'YXZ');
      flap = fall > 0 ? -0.5 + 1.2 * easeOut(fall) : -0.5 + 0.9 * Math.cos(rise * Math.PI * 1.5) ** 2;
    } else { // lượn vòng, nghiêng vào trong
      const t = o.t - dive, a = t * 2.1, r = o.r * 0.55 * easeOut(t / 0.7);
      p.set(Math.sin(a) * r, 0.8 + 2.3 * easeOut(t / 0.8) + Math.sin(t * 3) * 0.25 + out * 3, Math.cos(a) * r);
      body.rotation.set(-0.25 * (1 - clamp01(t)), a + Math.PI / 2, -0.38, 'YXZ');
      flap = Math.sin(t * 7.5) * 0.5 - 0.12;
    }
    wings[0].rotation.z = -flap; wings[1].rotation.z = flap;
    body.scale.setScalar((1.25 + 0.35 * (1 - clamp01((o.t - dive) / 0.6))) * (0.25 + 0.75 * easeOut(o.t / 0.16)) * (1 - out * 0.3));
    o.u.uT.value = 1; o.u.uOut.value = k < 1 ? 1 : out; o.mu.uDissolve.value = out;
    if (out >= 1) { o.nest = o.valid = null; return true; }
    const x = nest.x + p.x, z = nest.z + p.z;
    for (let n = this.drops(o, dt, k < 1 ? 220 : 80); n > 0; n--) this.grain(n % 5 ? FLAME_P : SPARK_P, x, p.y, z, 1, { radius: 1.4, up: 0.2, size: n % 5 ? 0.42 : 0.12 });
    if (k >= 1) for (let n = Math.random() < dt * 30 ? 2 : 0; n > 0; n--) { // lông lửa rơi khắp vùng
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * o.r;
      this.grain(SPARK_P, nest.x + Math.sin(a) * d, 2.8, nest.z + Math.cos(a) * d, 2, { speed: 0.6, up: -1.5, gravity: 5, size: 0.24, life: 0.9 });
      this.grain(FLAME_P, nest.x + Math.sin(a) * d, 0.2, nest.z + Math.cos(a) * d, 2);
    }
    return false;
  }

  // Khoác nét chổi riêng của lớp lên dải vệt vũ khí dùng chung.
  swish(mesh) {
    if (mesh.userData.swish) return;
    mesh.userData.swish = true;
    mesh.material.dispose();
    mesh.material = fxMaterial({ uColor: { value: new THREE.Color(VOLT) } }, 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', FS_SWISH);
  }

  // Hạt nguyên tố rụng khỏi đầu trượng lúc vung.
  shed(tip, branch) {
    tip.getWorldPosition(this.v);
    const { x, y, z } = this.v;
    if (branch === 'fire') { this.grain(FLAME_P, x, y, z, 2, { size: 0.26, radius: 0.12 }); this.grain(SPARK_P, x, y, z, 1, { speed: 2.5 }); }
    else if (branch === 'ice') { this.grain(SNOW_P, x, y, z, 3, { radius: 0.15, speed: 1.2 }); this.grain(FOG_P, x, y, z, 1, { size: 0.35, life: 0.45, radius: 0.1 }); }
    else this.grain(VOLT_P, x, y, z, 3, { speed: 2.4, radius: 0.12 });
  }

  // Lửa bám trên quái đang cháy, gọi lại mỗi nửa giây.
  makeTorch() {
    const fire = this.flames(4);
    return { obj: fire.mesh, u: fire.u, fire, who: null };
  }

  lick(m) {
    const o = this.spawn(this.poolTorch, m.x, m.z, 0.6);
    o.who = m;
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + m.x, h = (m.rig.height ?? 1.9) * (0.1 + i * 0.2); o.fire.put(i, Math.sin(a) * m.r * 0.6, h, Math.cos(a) * m.r * 0.6, 0.62, rand(0.7, 1.1)); }
    this.stepTorch(o);
  }

  stepTorch(o) {
    o.obj.position.x = o.who.x; o.obj.position.z = o.who.z;
    o.u.uT.value = 1; o.u.uOut.value = clamp01((o.t - 0.42) / 0.18);
    if (o.t < 0.6) return false;
    o.who = null;
    return true;
  }

  // ==================== BĂNG ====================
  shards(x, y, z, { count = 12, speed = 5 } = {}) {
    this.game.debris?.burst(x, y, z, { kind: 'ice', count: Math.ceil(count / 2), speed, up: speed * 0.7, color: 0x9ad8ff });
    this.grain(SNOW_P, x, y, z, count, { speed: speed * 0.9 });
  }

  // Băng khóa quanh quái: vòng tinh thể ôm lấy chân và thân.
  makeCase() {
    const ice = this.ice(9, 1, 'ice', false, true);
    return { obj: ice.mesh, u: ice.u, ice, who: null };
  }

  encase(m, seconds) {
    const o = this.spawn(this.poolCase, m.x, m.z, seconds), h = m.rig.height ?? 1.9;
    o.who = m;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rand(-0.2, 0.2), r = m.r * rand(0.75, 1.1), tall = i % 3 === 0; this.put(o.ice, i, Math.sin(a) * r, 0, Math.cos(a) * r, tall ? 0.55 : 0.45, h * (tall ? rand(0.75, 1) : rand(0.35, 0.6)), Math.sin(a) * (tall ? -0.12 : 0.35), Math.cos(a) * (tall ? -0.12 : 0.35), rand(0, 0.06)); }
    this.sent(o.ice);
    this.grain(SNOW_P, m.x, 1, m.z, 8);
    this.stepCase(o, 0);
  }

  stepCase(o, dt) {
    const { who } = o;
    if (who) { o.obj.position.x = who.x; o.obj.position.z = who.z; if (!who.alive) o.t = Math.max(o.t, o.dur); }
    const out = this.leaving(o, dt, 0.14);
    o.u.uT.value = o.t; o.u.uOut.value = out;
    if (out < 1) return false;
    this.shards(o.obj.position.x, 0.9, o.obj.position.z, { count: 6, speed: 3.5 });
    o.who = null;
    return true;
  }

  // Trụ băng bay ngang, mảnh con bám theo sau.
  makeLance() {
    const ice = this.ice(6, 1.15, 'needle', true), obj = new THREE.Group();
    ice.mesh.rotation.x = Math.PI / 2;
    ice.mesh.scale.setScalar(1.4);
    this.put(ice, 0, 0, -0.9, 0, 1.05, 2.9);
    for (let i = 1; i < 6; i++) { const a = i * 1.257; this.put(ice, i, Math.sin(a) * 0.22, -1.1 - (i % 2) * 0.3, Math.cos(a) * 0.22, 0.38, 1.5, Math.sin(a) * 0.16, Math.cos(a) * 0.16); }
    this.sent(ice);
    obj.add(ice.mesh);
    return { obj, ice, at: null, valid: null };
  }

  spike(at, { valid = null } = {}) {
    const o = this.spawn(this.poolLance, at.x, at.z, 3);
    Object.assign(o, { at, valid, left: 0 });
    o.obj.rotation.y = at.yaw;
    o.ice.u.uT.value = 1;
    this.stepLance(o, 0);
  }

  stepLance(o, dt) {
    const { at, obj } = o;
    if (o.t >= o.dur || !o.valid()) { o.at = o.valid = null; return true; }
    obj.position.set(at.x, 1.1, at.z);
    obj.children[0].rotation.y = o.t * 9;
    if ((o.left -= dt) <= 0) { // gai con mọc dọc đường bay
      o.left = 0.05;
      this.frost(at.x, at.z, { radius: 1.2, duration: 3, grow: 0.08 });
      this.sprout(at.x, at.z, at.yaw);
    }
    for (let n = this.drops(o, dt, 80); n > 0; n--) this.grain(n % 3 ? SNOW_P : FOG_P, at.x - Math.sin(at.yaw) * 0.6, 1.1, at.z - Math.cos(at.yaw) * 0.6, 1, { speed: 0.8, up: 0, radius: 0.25, ...(n % 3 ? null : { size: 0.5, life: 0.5 }) });
    return false;
  }

  makeSprout() {
    const ice = this.ice(5, 1.15, 'needle', true);
    for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; this.put(ice, i, s * rand(0.1, 0.35), -0.05, i * 0.26 - 0.5, rand(0.24, 0.34), rand(0.7, 1.3), s * 0.45, 1.5, i * 0.015); }
    this.sent(ice);
    return { obj: ice.mesh, u: ice.u, ice };
  }

  sprout(x, z, yaw, duration = 0.5) {
    const { obj } = this.spawn(this.poolSprout, x, z, duration);
    obj.rotation.y = yaw;
    obj.scale.setScalar(duration > 1 ? 1.7 : 1);
  }

  stepSprout(o, dt) { return this.stepBurst(o, dt); }

  makeShard() {
    const ice = this.ice(1, 1.1, 'ice', false, true), obj = new THREE.Group();
    ice.mesh.rotation.x = Math.PI / 2;
    this.put(ice, 0, 0, -0.3, 0, 0.3, 0.95);
    this.sent(ice);
    ice.u.uT.value = 1;
    obj.add(ice.mesh);
    return { obj, ice, x: 0, z: 0, far: 1, y: 1 };
  }

  shard(x, z, yaw, far = 5, { y = 1, seconds = 0.26 } = {}) {
    const o = this.spawn(this.poolShard, x, z, seconds);
    Object.assign(o, { x, z, far, y });
    o.obj.rotation.y = yaw;
    this.stepShard(o);
  }

  stepShard(o) {
    const k = clamp01(o.t / o.dur), yaw = o.obj.rotation.y, d = 0.4 + (o.far - 0.4) * k;
    o.obj.position.set(o.x + Math.sin(yaw) * d, o.y * (1 - k * 0.35), o.z + Math.cos(yaw) * d);
    o.ice.u.uOut.value = clamp01((k - 0.75) * 4);
    return k >= 1;
  }

  // Trụ băng nổ: chùm dằm dài phóng theo đà bay; không có `yaw` thì xòe đều thành bông.
  makeBurst() {
    const ice = this.ice(18, 1.25, 'needle', true);
    return { obj: ice.mesh, u: ice.u, ice };
  }

  burst(x, z, { radius = 2.3, yaw = null } = {}) {
    const o = this.spawn(this.poolBurst, x, z, 0.62);
    for (let i = 0; i < 18; i++) {
      const front = yaw !== null && i < 12, a = front ? yaw + ((i % 6) / 5 - 0.5) * 1.9 + rand(-0.1, 0.1) : i * 1.05 + rand(-0.2, 0.2), far = front && i > 5, r = radius * (far ? 0.42 : 0.12);
      const flat = front ? (far ? 1.7 : 1) : 1.2; // hàng xa nằm rạp về phía trước, hàng gần dựng hơn
      this.put(o.ice, i, Math.sin(a) * r, 0, Math.cos(a) * r, radius * rand(0.27, 0.36), radius * (front ? rand(0.85, 1.15) : rand(0.6, 0.85)), Math.sin(a) * flat, Math.cos(a) * flat, r * 0.03);
    }
    this.sent(o.ice);
    this.frost(x, z, { radius: radius * 1.15, duration: 7 });
    this.shards(x, 0.8, z, { count: 14, speed: radius * 2.4 });
    this.grain(FOG_P, x, 0.4, z, 7, { speed: radius * 1.6 });
    this.stepBurst(o, 0);
  }

  stepBurst(o, dt) {
    const out = this.leaving(o, dt, 0.3);
    o.u.uT.value = o.t; o.u.uOut.value = out;
    return out >= 1;
  }

  // Vành băng: ba vòng tinh thể mọc đúng nhịp vùng đòn lan ra.
  makeRing() {
    const ice = this.ice(84);
    return { obj: ice.mesh, u: ice.u, ice };
  }

  nova(x, z, { radius = 6, duration = 0.3, stay = 0 } = {}) {
    const o = this.spawn(this.poolRing, x, z, 0.62 + duration + stay);
    let i = 0;
    for (const [share, tall] of [[0.34, 0.65], [0.66, 0.95], [0.95, 1.35]]) {
      const r = radius * share, n = Math.min(84 - i, Math.round(r * 6.2));
      for (let j = 0; j < n; j++, i++) { const a = (j / n) * TAU + rand(-0.06, 0.06), d = r + rand(-0.3, 0.3), big = j % 3 === 0; this.put(o.ice, i, Math.sin(a) * d, -0.1, Math.cos(a) * d, tall * rand(0.36, 0.5), tall * (big ? rand(1.1, 1.4) : rand(0.55, 0.85)), Math.sin(a) * 0.75, Math.cos(a) * 0.75, duration * (1 - (1 - share) ** 0.55)); }
    }
    this.sent(o.ice, i);
    this.frost(x, z, { radius: radius * 1.08, duration: 13, grow: duration });
    this.grain(FOG_P, x, 0.4, z, 26, { speed: radius * 2.6, spread: 0.95, up: 0.3, size: 1, drag: 2.6 });
    this.grain(SNOW_P, x, 0.7, z, 50, { speed: radius * 3, drag: 2.4 });
    this.stepRing(o, 0);
  }

  stepRing(o, dt) { return this.stepBurst(o, dt); }

  // Giáp băng: phiến tinh thể quay quanh người, sương giá dưới chân.
  makeCoat() {
    const obj = new THREE.Group(), ice = this.ice(11, 1.15, 'plate', true), u = this.uniforms('uT', 'uDur', 'uSeed', 'uGrow', 'uThin'), rime = this.flat(u, FS_FROST);
    for (let i = 0; i < 11; i++) { // hai tầng phiến giáp lơ lửng xếp so le, chừa khe để thấy người bên trong
      const low = i < 6, a = low ? (i / 6) * TAU : ((i - 5.5) / 5) * TAU, d = low ? 1.02 : 0.98;
      this.lay(ice, i, Math.sin(a) * d, low ? 0.12 : 1.02, Math.cos(a) * d, low ? [0.86, 1.02, 0.9] : [0.72, 0.84, 0.8], a, low ? -0.2 : 0.16, i * 0.025);
    }
    this.sent(ice);
    rime.scale.setScalar(2.7);
    u.uDur.value = 1e4;
    obj.add(ice.mesh, rime);
    return { obj, ice, who: null, valid: null };
  }

  armor(who, { valid = null } = {}) {
    const o = this.spawn(this.poolCoat, who.x, who.z, Infinity);
    Object.assign(o, { who, valid });
    this.stepCoat(o, 0);
  }

  stepCoat(o, dt) {
    const { who, ice } = o, out = this.leaving(o, dt, 0.12);
    o.obj.position.set(who.x, who.y ?? 0, who.z);
    ice.mesh.rotation.y = o.t * 1.1 + 2.4 * (1 - easeOut(o.t / 0.4));
    ice.mesh.scale.set(1 + 1.6 * (1 - easeOut(o.t / 0.32)), 1, 1 + 1.6 * (1 - easeOut(o.t / 0.32)));
    ice.u.uT.value = o.t; ice.u.uOut.value = out;
    if (out >= 1) { o.who = o.valid = null; return true; }
    for (let n = this.drops(o, dt, 9); n > 0; n--) this.grain(SNOW_P, who.x, rand(0.3, 1.7), who.z, 1, { speed: 0.4, up: 0.1, gravity: 0.6, radius: 0.8, life: 0.9 });
    return false;
  }

  makeFrost() {
    const u = this.uniforms('uT', 'uDur', 'uSeed', 'uGrow', 'uThin');
    return { obj: this.flat(u, FS_FROST), u };
  }

  frost(x, z, { radius = 3, duration = 2, grow = 0.15 } = {}) {
    const o = this.spawn(this.poolFrost, x, z, duration);
    o.obj.position.y = 0.05;
    o.obj.scale.setScalar(radius);
    o.u.uDur.value = duration; o.u.uGrow.value = grow;
  }

  stepFrost(o) { o.u.uT.value = o.t; return o.t >= o.dur; }

  // Sống băng: những tảng băng dẹt bị xô gối lên nhau, chồm về phía trước.
  makeRidge() {
    const ice = this.ice(40, 1.05, 'slab');
    return { obj: ice.mesh, u: ice.u, ice, x: 0, z: 0, yaw: 0, long: 1, n: 0 };
  }

  ridge(x, z, yaw, { length = 12, width = 2.6, duration = 0.4, stand = 1.7 } = {}) {
    const o = this.spawn(this.poolRidge, x, z, stand), n = Math.min(40, Math.round(length * 2 * Math.sqrt(width / 2.6)));
    o.obj.rotation.y = yaw;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, s = i % 2 ? 1 : -1, big = i % 3 === 0, rise = 0.7 + 0.45 * Math.sin(t * 2.6);
      this.lay(o.ice, i, s * width * (big ? 0.08 : rand(0.2, 0.32)), -0.2, 0.7 + t * (length - 0.9), [width * (big ? rand(0.6, 0.72) : rand(0.38, 0.52)), (big ? rand(1.9, 2.5) : rand(0.9, 1.5)) * rise, rand(1.4, 2)], s * rand(0.15, 0.55), rand(0.35, 0.62), t * duration);
    }
    this.sent(o.ice, n);
    for (let d = 1.5; d < length; d += 2.4) this.frost(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, { radius: width * 0.85, duration: stand + 7, grow: 0.3 + (d / length) * duration });
    Object.assign(o, { x, z, yaw, long: length, n: 0 });
    this.stepRidge(o, 0);
  }

  stepRidge(o, dt) {
    const out = this.leaving(o, dt, 0.18), front = Math.min(o.long, (o.t / 0.42) * o.long);
    o.u.uT.value = o.t; o.u.uOut.value = out;
    for (; o.n < front; o.n += 1) this.grain(FOG_P, o.x + Math.sin(o.yaw) * o.n, 0.3, o.z + Math.cos(o.yaw) * o.n, 3, { up: 1.6, size: 0.9 });
    return out >= 1;
  }

  // Cầu băng: lõi sáng, vỏ gai, và những mảnh văng ra theo đường xoắn.
  makeOrb() {
    const obj = new THREE.Group(), ice = this.ice(22, 1.05, 'needle', true), hull = this.mesh(this.geo.orb, this.uniforms(), VS_ORB, FS_SHELL, 1), u = this.uniforms('uFade'), core = this.mesh(this.geo.orb, Object.assign(u, { uColor: { value: new THREE.Color(0x2f8cff) } }), VS_ORB, FS_ORB, 2);
    for (let i = 0; i < 22; i++) { const y = 1 - ((i + 0.5) / 22) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, x = Math.sin(a) * r, z = Math.cos(a) * r; this.put(ice, i, x * 0.42, y * 0.42, z * 0.42, 0.42, rand(0.62, 1), x / Math.max(0.12, Math.abs(y)), z / Math.max(0.12, Math.abs(y))); if (y < 0) this.flip(ice, i); }
    this.sent(ice);
    core.scale.setScalar(0.62); hull.scale.setScalar(1.5);
    obj.add(hull, core, ice.mesh);
    return { obj, ice, u, core, at: null, valid: null, turn: 0 };
  }

  // Nửa dưới quả cầu: tinh thể chĩa xuống.
  flip({ mesh }, i) {
    mesh.getMatrixAt(i, this.m);
    this.m.decompose(this.v, this.q, this.s);
    const up = new THREE.Vector3(0, 1, 0), out = this.v.clone().normalize();
    mesh.setMatrixAt(i, this.m.compose(this.v, this.q.setFromUnitVectors(up, out), this.s));
  }

  orb(at, { valid = null } = {}) {
    const o = this.spawn(this.poolOrb, at.x, at.z, 9);
    Object.assign(o, { at, valid, turn: Math.random() * TAU });
    this.frost(at.x, at.z, { radius: 2.4, duration: 5, grow: 0.12 }); // khung đầu đã phải thấy cầu ra đời
    this.shards(at.x, 1.3, at.z, { count: 10, speed: 4 });
    this.stepOrb(o, 0);
  }

  stepOrb(o, dt) {
    const { at, obj, ice } = o;
    if (o.t >= o.dur || !o.valid()) { o.at = o.valid = null; return true; }
    const g = easeOut(o.t / 0.3);
    obj.position.set(at.x, 1.35 + Math.sin(o.t * 4) * 0.08, at.z);
    obj.scale.setScalar(0.8 + 0.5 * g);
    ice.mesh.rotation.set(o.t * 1.7, o.t * 4.2, 0);
    ice.u.uT.value = 1; o.u.uFade.value = 1;
    for (let n = this.drops(o, dt, 24); n > 0; n--) {
      o.turn += 1.95;
      this.shard(at.x, at.z, o.turn, 3.8, { y: 1.35, seconds: 0.34 });
      this.grain(n % 2 ? FOG_P : SNOW_P, at.x, 0.5, at.z, 2, { radius: 0.9 });
    }
    if (Math.floor(o.t * 3) !== Math.floor((o.t - dt) * 3)) { // đường cầu lăn qua còn đóng băng lâu, gai băng mọc hai bên: cầu nổ ở xa, ngoài khung hình
      this.frost(at.x, at.z, { radius: 2.3, duration: 4 });
      this.sprout(at.x + rand(-0.9, 0.9), at.z + rand(-0.9, 0.9), Math.random() * TAU, 2.6);
    }
    return false;
  }

  makeHail() {
    const ice = this.ice(3, 1.05, 'ice', false, true);
    for (let i = 0; i < 3; i++) this.put(ice, i, i ? (i - 1.5) * 0.4 : 0, i * 0.12, i * 0.1, i ? 0.4 : 0.6, i ? 0.9 : 1.3, i ? (i - 1.5) * 0.5 : 0, 0.1);
    this.sent(ice);
    ice.u.uT.value = 1;
    return { obj: ice.mesh, ice, size: 1, x: 0, z: 0 };
  }

  hail(x, z, { delay = 0.4, size = 2 } = {}) {
    const o = this.spawn(this.poolHail, x, z, delay);
    Object.assign(o, { size, x, z });
    this.stepHail(o);
  }

  stepHail(o) {
    const f = 1 - clamp01(o.t / o.dur) ** 1.3;
    o.obj.position.set(o.x + 4 * f, 11 * f, o.z - 3 * f);
    o.obj.rotation.set(Math.PI - 0.3, o.t * 5, 0.3);
    o.obj.scale.setScalar(o.size * 0.75);
    return o.t >= o.dur;
  }

  swirl(low, top, high, base) {
    const u = Object.assign(this.uniforms('uK', 'uFlash'), { uLow: { value: new THREE.Color(low) }, uTop: { value: new THREE.Color(top) }, uHigh: { value: high }, uBase: { value: base } });
    return { mesh: this.mesh(this.geo.mist, u, VS_SWIRL, FS_SWIRL, 4), u };
  }

  // Bão tuyết: mảnh băng rơi chéo liên tục, tuyết cuốn, đất đóng băng.
  makeSnow() {
    const obj = new THREE.Group(), ice = this.ice(54, 1.05, 'ice', false, true), mist = this.swirl(0x0c2036, 0x6a9cc0, 2.4, 0.2), u = this.uniforms('uT', 'uDur', 'uSeed', 'uGrow', 'uThin'), rime = this.flat(u, FS_FROST);
    for (let i = 0; i < 54; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 54); this.put(ice, i, Math.sin(a) * r, 0.1, Math.cos(a) * r, 0.055, 0.17, 0.36, -0.25); }
    this.sent(ice);
    ice.u.uT.value = 1;
    u.uThin.value = 0.72;
    obj.add(ice.mesh, mist.mesh, rime);
    return { obj, ice, mist, u, at: null, valid: null, r: 6 };
  }

  blizzard(at, { radius = 6.5, duration = 8, valid = null } = {}) {
    const o = this.spawn(this.poolSnow, at.x, at.z, duration);
    Object.assign(o, { at, valid, r: radius });
    o.obj.scale.set(radius, 1, radius);
    o.ice.mesh.scale.set(1, radius, 1);
    o.u.uDur.value = 1e4; o.u.uGrow.value = 0.8;
    this.stepSnow(o, 0);
  }

  stepSnow(o, dt) {
    const { at, obj, ice, mist, r } = o, out = this.leaving(o, dt, 0.6), k = clamp01(o.t / 0.5) * (1 - out);
    obj.position.x = at.x; obj.position.z = at.z;
    ice.u.uT.value = 1 + o.t; ice.u.uFall.value = 1; ice.u.uOut.value = Math.max(out, 1 - clamp01(o.t / 0.4));
    mist.u.uK.value = 0.15 * k;
    o.u.uT.value = o.t; o.u.uDur.value = out > 0 ? o.t * (1 + 0.8 * (1 - out)) : 1e4;
    if (out >= 1) { this.frost(at.x, at.z, { radius: r * 0.95, duration: 12, grow: 0 }); o.at = o.valid = null; return true; }
    for (let n = out > 0 ? 0 : this.drops(o, dt, 130); n > 0; n--) {
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d;
      if (n % 3) this.grain(SNOW_P, x - 1.2, 3.6, z + 0.9, 1, { dir: [0.5, -1, -0.35], spread: 0.08, speed: 8, up: 0, gravity: 4, drag: 0.3, size: 0.12, life: 0.55 });
      else this.grain(SNOW_P, x, 0.15, z, 3, { speed: 1.8, up: 1.4, radius: 0.1, life: 0.35 });
    }
    return false;
  }

  // ==================== LÔI ====================
  makeBolt() {
    const u = Object.assign(this.uniforms('uSeed', 'uWide', 'uFade', 'uArch', 'uFork'), { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(VOLT) } });
    return { obj: this.mesh(this.geo.bolt, u, VS_BOLT, FS_BOLT, 5), u };
  }

  // Hai đầu là actor hoặc điểm; `y1`, `y2` ghi đè độ cao.
  bolt(from, to, { width = 1, duration = 0.24, color = VOLT, y1, y2, arch = 0, fork = 1, over = true } = {}) {
    const o = this.spawn(this.poolBolt, 0, 0, duration);
    const tip = y1 === undefined && from.rig?.weaponTip; // sét rời đầu trượng, không rời bụng
    if (tip) tip.getWorldPosition(o.u.uFrom.value);
    else o.u.uFrom.value.set(from.x, y1 ?? 1.25, from.z);
    o.u.uTo.value.set(to.x, y2 ?? 1, to.z);
    o.u.uWide.value = width; o.u.uArch.value = arch; o.u.uFork.value = fork;
    o.u.uColor.value.set(color);
    o.obj.material.depthTest = !over; // tia vồng qua đầu bầy quái thì không để vai con nào cắt đứt; lồng sét kín sân thì người và quái phải che nó
    this.stepBolt(o);
  }

  stepBolt(o) {
    const k = clamp01(o.t / o.dur);
    o.u.uFade.value = (1 - k * k) * (0.75 + 0.25 * Math.sin(o.t * 90));
    return k >= 1;
  }

  // Điện còn bò quanh chỗ trúng: vết nứt nhỏ và hai tia nhảy sát đất.
  linger(x, z, r = 1.2) {
    this.ground(x, z, r, 0.5);
    for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, b = a + rand(1.4, 2.6); this.bolt({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }, { x: x + Math.sin(b) * r, z: z + Math.cos(b) * r }, { y1: 0.1, y2: 0.1, width: 0.4, duration: rand(0.3, 0.5) }); }
  }

  makeScar() {
    const u = Object.assign(this.uniforms('uT', 'uDur', 'uSeed'), { uColor: { value: new THREE.Color(VOLT) }, uMarks: this.game.decals?.uniforms.uMarks ?? { value: null } }), obj = this.flat(u, FS_SCAR);
    obj.renderOrder = 0;
    return { obj, u };
  }

  // Vết cháy hình cành nằm lại sau khi sét tắt.
  scar(x, z, radius = 1.5, duration = 7) {
    const { active } = this.poolScar;
    if (active.length >= SCARS) { let old = active[0]; for (const o of active) if (o.dur - o.t < old.dur - old.t) old = o; old.obj.visible = false; this.poolScar.release(old); }
    const o = this.spawn(this.poolScar, x, z, duration);
    o.obj.position.y = 0.035;
    o.obj.scale.setScalar(radius);
    o.u.uDur.value = duration;
  }

  stepScar(o) { o.u.uT.value = o.t; return o.t >= o.dur; }

  spark(x, z, count = 8) { this.grain(VOLT_P, x, 1, z, count); }

  // Chớp sao ngay trên con bị sét đánh.
  makeStar() {
    const u = Object.assign(this.uniforms('uT', 'uSeed'), { uColor: { value: new THREE.Color(VOLT) }, uCard: { value: new THREE.Vector2(1, 1) }, uCalm: CALM });
    return { obj: this.mesh(this.geo.card, u, VS_CARD, FS_STAR, 6), u };
  }

  star(x, z, { size = 4.6, y = 1.3, duration = 0.42 } = {}) {
    const o = this.spawn(this.poolStar, x, z, duration);
    o.u.uCard.value.setScalar(size);
    o.obj.position.y = y - size / 2;
  }

  stepStar(o) { o.u.uT.value = clamp01(o.t / o.dur); return o.t >= o.dur; }

  // Nhịp sét của đòn thường: tia ngắn giáng từ trên đầu, chớp sao, điện bò dưới chân.
  jolt(x, z) {
    this.bolt({ x: x - 0.6, z: z - 1 }, { x, z }, { y1: 4, y2: 0.1, width: 0.75, duration: 0.24 });
    this.star(x, z, { size: 2.3, duration: 0.3 });
    this.spark(x, z, 14);
    this.linger(x, z, 1.4);
    this.scar(x, z, 1.15, 6);
  }

  makeVolt() {
    const u = Object.assign(this.uniforms('uT', 'uDur', 'uSeed', 'uHollow'), { uColor: { value: new THREE.Color() } });
    return { obj: this.flat(u, FS_VOLT), u };
  }

  ground(x, z, radius, duration, color = VOLT, hollow = 0) {
    const o = this.spawn(this.poolVolt, x, z, duration);
    o.obj.position.y = 0.06;
    o.obj.scale.setScalar(radius);
    o.u.uDur.value = duration; o.u.uHollow.value = hollow;
    o.u.uColor.value.set(color);
  }

  stepVolt(o) { o.u.uT.value = o.t; return o.t >= o.dur; }

  sky(x, z, { radius = 2, color = VOLT } = {}) {
    const top = { x: x + rand(-2, 2), z: z - rand(1, 4) };
    this.bolt(top, { x, z }, { y1: 13, y2: 0.05, width: 2.3, duration: 0.5, color });
    this.star(x, z, { size: radius * 2.2, y: 0.5, duration: 0.3 });
    for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, d = radius * rand(0.7, 1.2); this.bolt({ x: x + (top.x - x) * 0.4, z: z + (top.z - z) * 0.4 }, { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d }, { y1: 5.2, y2: 0.05, width: 0.75, duration: rand(0.25, 0.4), color }); }
    this.ground(x, z, radius * 1.15, 0.9, color);
    this.scar(x, z, radius * 1.05, 8);
    this.grain(VOLT_P, x, 0.3, z, 16, { color, speed: 6, up: 4 });
    if (color !== VOLT) this.boom(x, z, { radius });
  }

  // Dáng người bằng điện đứng lại ở (x, z) rồi rã.
  makeGhost() {
    const u = Object.assign(this.uniforms('uT', 'uSeed'), { uColor: { value: new THREE.Color(VOLT) }, uCard: { value: new THREE.Vector2(1.9, 2.5) } });
    return { obj: this.mesh(this.geo.card, u, VS_CARD, FS_GHOST, 5), u };
  }

  ghost(x, z, duration = 0.8) { this.spawn(this.poolGhost, x, z, duration); }

  stepGhost(o) { o.u.uT.value = clamp01(o.t / o.dur); return o.t >= o.dur; }

  // Một chặng của Hóa Sét: bóng ở chỗ rời đi, vệt sáng tới chỗ đứng mới còn nguyên cho tới khi chiêu dứt.
  dart(from, to, first) {
    if (first) this.ghost(from.x, from.z, 1.3);
    this.bolt(from, to, { y1: 1.1, y2: 1.1, width: 2, duration: 0.7, arch: 0.35 });
    this.star(to.x, to.z, { size: 3.4, duration: 0.3 });
    this.ground((from.x + to.x) / 2, (from.z + to.z) / 2, 1.1, 1.1);
    this.scar(to.x, to.z, 1.5, 8);
    this.ghost(to.x, to.z, 0.8);
    this.ghost((from.x + to.x) / 2, (from.z + to.z) / 2, 0.45); // bóng nối bóng cho thấy đường đi
    for (let i = 1; i < 5; i++) this.grain(VOLT_P, from.x + (to.x - from.x) * i / 5, 1.1, from.z + (to.z - from.z) * i / 5, 5, { speed: 2, up: 1, life: 0.6 });
  }

  // Hiện hình: các tia chụm từ ngoài vào người, một cột sét dựng lên, đất còn rạn điện.
  arrive({ x, z }) {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + rand(-0.3, 0.3), r = rand(2.2, 3); this.bolt({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }, { x, z }, { y1: 0.1, y2: rand(0.6, 1.5), width: 0.6, duration: rand(0.4, 0.75) }); }
    this.bolt({ x: x - 0.3, z: z - 0.6 }, { x, z }, { y1: 9, y2: 0.1, width: 2.2, duration: 0.45 });
    this.star(x, z, { size: 5.5, y: 1, duration: 0.38 });
    this.game.debris?.burst(x, 0.2, z, { kind: 'stone', count: 9, speed: 6, up: 5, color: 0x5a5a66 });
    this.game.decals?.add(x, z, { kind: 'crack', radius: 2.3, color: VOLT, life: 13 });
    this.ground(x, z, 2.8, 2.4);
    this.scar(x, z, 2.7, 13);
    this.grain(VOLT_P, x, 1, z, 34, { speed: 7, radius: 0.4, life: 0.7 });
  }

  makeRift() {
    const u = Object.assign(this.uniforms('uT', 'uSeed', 'uOpen'), { uColor: { value: new THREE.Color(VOLT) }, uCard: { value: new THREE.Vector2(3, 3) } });
    return { obj: this.mesh(this.geo.card, u, VS_CARD, FS_RIFT, 5), u };
  }

  stepRift(o) { o.u.uT.value = clamp01(o.t / o.dur); return o.t >= o.dur; }

  makeGate() {
    const u = Object.assign(this.uniforms('uT', 'uOpen', 'uSeed'), { uColor: { value: new THREE.Color(VOLT) } });
    return { obj: this.flat(u, FS_GATE), u };
  }

  // Mảnh không gian vỡ như kính tối, dựng quanh khe: bung ra ở chỗ tới, sập vào ở chỗ đi.
  makeGlass() {
    const ice = this.ice(16, 0.8, 'slab', true);
    ice.u.uTint.value.setRGB(0.55, 0.6, 1.5);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.75 + 0.55 * ((i * 7) % 5) / 4, h = 0.35 + 2.1 * ((i * 5) % 16) / 16; this.lay(ice, i, Math.sin(a) * r, h, Math.cos(a) * r, [rand(0.1, 0.24), rand(0.25, 0.7), 0.12], a + rand(-0.6, 0.6), rand(-0.7, 0.7), 0); }
    this.sent(ice);
    return { obj: ice.mesh, u: ice.u, ice, open: 1 };
  }

  stepGlass(o) {
    const k = clamp01(o.t / o.dur), e = easeOut(k);
    o.u.uT.value = 1; o.u.uOut.value = clamp01((k - 0.45) / 0.55);
    o.obj.scale.set(o.open ? 0.35 + 1.05 * e : 1.35 - 1.15 * k * k, o.open ? 0.8 + 0.3 * e : 1 - 0.3 * k, o.open ? 0.35 + 1.05 * e : 1.35 - 1.15 * k * k);
    o.obj.position.y = o.open ? 0.25 * Math.sin(k * 3.14) : 0.5 * k;
    o.obj.rotation.y = (o.open ? 0.9 : -2.2) * k;
    return k >= 1;
  }

  stepGate(o) { o.u.uT.value = clamp01(o.t / o.dur); return o.t >= o.dur; }

  // Dịch Chuyển: khe khép lại ở chỗ cũ, khe khác mở sau lưng ở chỗ mới. Không có sét nối: đó là dấu riêng của Hóa Sét.
  blink(from, to) {
    this.ghost(from.x, from.z, 0.9);
    this.star(to.x, to.z, { size: 5, duration: 0.3 });
    for (const [open, { x, z }, seconds, radius] of [[0, from, 1.3, 3], [1, to, 1.05, 4]]) {
      const rift = this.spawn(this.poolRift, x - 0.45 * open, z - 0.45 * open, seconds), gate = this.spawn(this.poolGate, x, z, seconds + 0.25); // lùi xa máy quay để người bước ra đứng trước khe
      rift.u.uOpen.value = gate.u.uOpen.value = open;
      gate.obj.position.y = 0.06;
      this.spawn(this.poolGlass, x - 0.35 * open, z - 0.35 * open, open ? 0.85 : 0.75).open = open;
      this.scar(x, z, open ? 2.5 : 1.8, open ? 9 : 7);
      gate.obj.scale.setScalar(radius);
      this.grain(VOLT_P, x, 1.3, z, 26, open ? { speed: 9, up: 1, radius: 0.5 } : { speed: 2, up: 3, gravity: -3, radius: 0.9, life: 0.7 });
    }
  }

  // Trường điện: tia bò sát đất ra rìa rồi dựng thành lồng sét, cột nọ phóng sang cột kia.
  field({ x, z }, { radius = 7, duration = 0.7 } = {}) {
    this.ground(x, z, radius, duration + 0.3, VOLT, 1);
    this.ground(x, z, radius * 0.97, duration + 1.8, VOLT, 1); // đất còn rạn điện sau khi lồng sét tắt
    for (let i = 0; i < 9; i++) { // nhiều cụm cành vừa phải: một hình phóng to cả sân thì nét to như dây thừng
      const a = i * 2.4 + rand(-0.3, 0.3), d = radius * 0.88 * Math.sqrt(i / 9);
      this.scar(x + Math.sin(a) * d, z + Math.cos(a) * d, i ? rand(1.4, 2.1) : 2.6, 13);
    }
    const n = 9, at = (i, r = radius * 0.94) => ({ x: x + Math.sin((i / n) * TAU) * r, z: z + Math.cos((i / n) * TAU) * r });
    for (let i = 0; i < n; i++) {
      const to = at(i + rand(-0.2, 0.2)); // tỏa từ ngoài chân người ra, chừa chỗ đứng cho thấy người
      if (i % 2) this.bolt({ x: x + (to.x - x) * 0.17, z: z + (to.z - z) * 0.17 }, to, { over: false, y1: 0.15, y2: 0.1, width: 0.55, duration: duration * rand(0.45, 0.75) });
      this.bolt(at(i), at(i), { y1: 0, y2: rand(2.2, 3.2), over: false, width: 1.25, duration: duration * rand(0.8, 1.1) });
      this.bolt(at(i), at(i + 1), { y1: rand(0.8, 2), y2: rand(0.8, 2), over: false, width: 0.85, duration: duration * rand(0.7, 1.1) });
    }
  }

  makeBalls() {
    const obj = new THREE.Group(), orbs = [];
    for (let i = 0; i < 4; i++) {
      const u = Object.assign(this.uniforms('uFade', 'uSeed'), { uColor: { value: new THREE.Color(VOLT) }, uCard: { value: new THREE.Vector2(1, 1) } }), m = this.mesh(this.geo.card, u, VS_CARD, FS_PLASMA.replaceAll('uCardR', '(uCard.x*.5)').replace('uniform float', 'uniform vec2 uCard; uniform float'), 4);
      u.uSeed.value = i * 1.7;
      obj.add(m); orbs.push(m);
    }
    return { obj, orbs, list: [], valid: null };
  }

  balls(list, { valid = null } = {}) {
    const o = this.spawn(this.poolBalls, 0, 0, Infinity);
    Object.assign(o, { list, valid });
    o.last = list.map(({ x, z }) => ({ x, z }));
    for (const { x, z } of list.slice(0, 1)) { this.ground(x, z, 3, 0.7); this.grain(VOLT_P, x, 1.1, z, 26, { speed: 7 }); }
    this.stepBalls(o, 0);
  }

  stepBalls(o, dt) {
    const out = this.leaving(o, dt, 0.15), { list } = o, tick = Math.floor(o.t * 9) !== Math.floor((o.t - dt) * 9);
    o.orbs.forEach((m, i) => {
      const b = list[i], u = m.material.uniforms;
      m.visible = Boolean(b);
      if (!b) return;
      const size = 2.7 * (0.35 + 0.65 * easeOut(o.t / 0.22)) * (1 + 0.06 * Math.sin(o.t * 31 + i * 2)), y = 1.2 + Math.sin(o.t * 5 + i * 2) * 0.12;
      u.uFade.value = 1 - out;
      u.uCard.value.setScalar(size);
      m.position.set(b.x, y - size / 2, b.z);
      if (!tick || out > 0) return;
      this.grain(VOLT_P, b.x, y, b.z, 2, { speed: 1.6, up: 0 });
      const a = o.t * 7 + i * 2, next = list[(i + 1) % list.length], was = o.last[i];
      this.bolt(was, b, { y1: y, y2: y, width: 0.6, duration: 0.3, fork: 0 }); // đuôi sét theo đường quay
      was.x = b.x; was.z = b.z;
      if (Math.floor(o.t * 9) % 12 === i * 4) this.scar(b.x, b.z, rand(0.85, 1.25), 6.5); // quả này rồi tới quả kia, không cào nát cả vòng
      if ((Math.floor(o.t * 9) + i) % 3) { const at = { x: b.x + Math.sin(a) * 0.9, z: b.z + Math.cos(a) * 0.9 }; this.bolt(b, at, { y1: y, y2: 0.05, width: 0.45, duration: 0.16 }); this.ground(at.x, at.z, 0.6, 0.45); }
      else this.bolt(b, next, { y1: y, y2: 1.2, width: 0.45, duration: 0.16 });
    });
    if (out < 1) return false;
    o.list = []; o.valid = null;
    return true;
  }

  // Mây dông: các cụm mây lơ lửng trên đầu, sương tối sát rìa tầm sét, mưa xiên; giữa các tia chính là tia phụ chỉ để nhìn.
  makeCloud() {
    const obj = new THREE.Group(), sky = this.swirl(0x07060f, 0x3a2f66, 1.5, 0.5), n = 12;
    const u = Object.assign(this.uniforms('uK', 'uFlash'), { uColor: { value: new THREE.Color(VOLT) } }), puffs = this.flames(n, u, VS_PUFF, FS_PUFF);
    for (let i = 0; i < n; i++) { const low = i % 2; puffs.put(i, (i / n) * 2.8 - 1.4, low ? rand(0.7, 0.82) : rand(0.88, 1.05), Math.random(), rand(0.85, 1.15), low ? rand(0.42, 0.6) : rand(0.55, 0.8)); }
    puffs.mesh.material.depthTest = false;
    puffs.mesh.renderOrder = 6;
    obj.add(sky.mesh, puffs.mesh);
    return { obj, sky, pu: u, who: null, valid: null, beat: 0, r: 9 };
  }

  clouds(who, { radius = 9, duration = 16, valid = null } = {}) {
    const o = this.spawn(this.poolCloud, who.x, who.z, duration);
    Object.assign(o, { who, valid, beat: 1, r: radius });
    o.sky.mesh.scale.set(radius, 1, radius);
    this.stepCloud(o, 0);
  }

  stepCloud(o, dt) {
    const { who, sky, pu, r } = o, out = this.leaving(o, dt, 0.8), k = clamp01(o.t / 0.12) * (1 - out);
    o.obj.position.x = who.x; o.obj.position.z = who.z;
    sky.u.uK.value = 0.1 * k; pu.uK.value = 0.95 * k;
    if (Math.random() < dt * 4) o.beat = 1;
    o.beat = Math.max(0, o.beat - dt * 5);
    sky.u.uFlash.value = pu.uFlash.value = o.beat;
    if (out >= 1) { o.who = o.valid = null; return true; }
    if (out > 0) return false;
    const spot = (far) => { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * far; return { x: who.x + Math.sin(a) * d, z: who.z + Math.cos(a) * d }; };
    for (let n = this.drops(o, dt, 9 + 14 * CALM.value); n > 0; n--) {
      const at = spot(r * 0.85), top = { x: at.x + rand(-1.5, 1.5), z: at.z - rand(0.5, 2) };
      if (Math.random() < 0.6) { this.bolt(top, at, { y1: 11, y2: 0.05, width: rand(0.7, 1.35), duration: rand(0.32, 0.55) }); this.ground(at.x, at.z, rand(0.8, 1.4), 1.1); this.grain(VOLT_P, at.x, 0.2, at.z, 5); }
      else { const b = { x: at.x + rand(-4, 4), z: at.z + rand(-2, 2) }; this.bolt(at, b, { y1: rand(4.4, 5.6), y2: rand(4.4, 5.6), width: 0.6, duration: 0.3 }); }
    }
    o.rain = (o.rain ?? 0) + dt * 70 * CALM.value;
    for (; o.rain >= 1; o.rain--) { const at = spot(r); this.grain(SNOW_P, at.x - 1, 5, at.z + 0.8, 1, { color: 0x9a9adf, color2: 0x2a2a6a, dir: [0.18, -1, -0.12], spread: 0.02, speed: 15, up: 0, gravity: 4, drag: 0.1, size: 0.07, life: 0.32 }); }
    return false;
  }

  // Sốc nhiệt: hơi nước trắng đục bung ra giữa lửa và băng.
  steam(x, z, { radius = 5 } = {}) {
    this.nova(x, z, { radius: radius * 0.8, duration: 0.15 });
    this.boom(x, z, { radius: radius * 0.55 });
    this.grain(FOG_P, x, 0.6, z, 46, { color: 0xc8d4da, color2: 0x4a565e, speed: radius * 2.6, up: 1.6, size: 1.5, life: 1.3 });
  }
}
