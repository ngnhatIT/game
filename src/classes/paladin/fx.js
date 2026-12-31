// Hiệu ứng của Thánh Kỵ Sĩ: hào quang, cột sáng, búa, kiếm trời, khiên, cánh, vòm. Chỉ hình ảnh, có pool.
import * as THREE from 'three';
import { Pool } from '../../core/pool.js';
import { Effects } from '../../fx/effects.js';
import { fxMaterial } from '../../fx/particles.js';
import { CALM, soften } from '../../fx/calm.js';
import { Kit, ball, box, cyl, makeMaterial, mat, ring, tube } from '../../entities/models/kit.js';
import { KINDS, many, put } from './auras.js';
import { FS_WASH, FURROW, bulwarkGeo, furrowMesh, shafts, slabGeo } from './relics.js';

const TAU = Math.PI * 2, GOLD = 0xffa632;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const val = (value) => ({ value });
// Đòn cận chiến nằm lẫn trong bầy: vẫn dịu theo đám đông nhưng không chìm hẳn.
const NEAR = { get value() { return Math.max(0.72, CALM.value); } };
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

// pow() của số âm là NaN và bloom loang nó thành mảng trắng, nên bình phương thì nhân thẳng.
const SQ = 'float sq(float x){ return x*x; }';
const GLYPH = /* glsl */`${SQ}
  float line(float x,float w){ float e=fwidth(x)+1e-4; return smoothstep(w+e,w-e*.2,abs(x)); }
  float glyph(vec2 q, float id){
    vec2 g=q*vec2(3.,4.), i=floor(g), f=fract(g)-.5; float s=0.;
    if (h21(i+id*7.1)>.42) s=max(s, smoothstep(.2,.1,abs(f.x))*step(abs(f.y),.5));
    if (h21(i+id*3.7+9.)>.62) s=max(s, smoothstep(.2,.1,abs(f.y))*step(abs(f.x),.5));
    return s*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }`;

// Ấn thánh dưới chân: tính bằng mét (uR) để nét luôn mảnh dù vòng rộng; giữa để trống cho dễ nhìn trận đánh.
const FS_SIGIL = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade, uR, uSign; varying vec2 vP; ${GLYPH}
  void main(){
    float r=length(vP)*uR, a=atan(vP.y,vP.x), I=0.;
    I+=line(r-uR+.1,.035)*1.1+line(r-uR+.78,.022)*.7;
    float cells=floor(uR*5.), t=a/6.28318*cells+uTime*.22, c=mod(floor(t),cells);
    I+=glyph(vec2((fract(t)-.2)/.6,(r-uR+.68)/.46),c)*.85;
    float b=a-uTime*.14, n=uSign<.5?16.:uSign<1.5?8.:12., w=abs(fract(b/6.28318*n)-.5)*2.;
    I+=line(r-mix(1.05,uSign<.5?1.95:uSign<1.5?2.3:1.75,pow(max(w,0.),uSign<.5?1.4:uSign<1.5?3.4:.7)),.03)*.9+line(r-.95,.022)*.8;
    float spoke=line(sin((a+uTime*.05)*2.)*r*.5,.016)*step(2.4,r)*step(r,uR-.78); // bốn nan tạo hình thập tự
    float mist=fbm(vP*4.+vec2(uTime*.12,-uTime*.09));
    float wave=exp(-sq((r-fract(uTime*.3)*uR)*2.2))*(1.-fract(uTime*.3))*.13;
    float glow=exp(-abs(r-uR+.1)*2.4)*.13+exp(-r*.9)*.1;
    float worn=smoothstep(.34,.6,fbm(vP*uR*.75+7.)), lay=.35+1.1*fbm(vP*uR*.4+vec2(uTime*.1,3.)); // nét khắc mòn, chỗ rõ chỗ mất
    float cut=clamp(I,0.,1.)*worn;
    I=((I*(.6+.6*mist)+spoke*.35)*worn*lay+wave*worn+glow*lay)*(.88+.12*sin(uTime*2.));
    I*=smoothstep(uR+.02,uR-.03,r);
    gl_FragColor=vec4(uColor*I*.5*uFade, min(.75,(.05+.12*lay*smoothstep(uR*.35,uR*.8,r))*smoothstep(uR,uR-1.4,r+mist)+cut*.6)*uFade); // lòng nét tối như rãnh đục
  }`;

const FS_PULSE = /* glsl */`
  uniform vec3 uColor; uniform float uK, uR; varying vec2 vP; ${GLYPH}
  void main(){
    float r=length(vP)*uR, a=atan(vP.y,vP.x), e=1.-pow(max(1.-uK,0.),2.4), f=e*uR, x=r-f, cells=floor(uR*4.);
    float n=fbm(vec2(cos(a),sin(a))*3.+uK), rag=smoothstep(.32,.62,fbm(vP*uR*1.3)); x+=(n-.5)*.9; float rim=exp(-x*x*16.)*(.3+1.3*n)*rag, tail=smoothstep(-1.6,0.,x)*step(x,0.)*.3*n;
    float t=a/6.28318*cells; float g=glyph(vec2((fract(t)-.2)/.6,(x+.95)/.7),mod(floor(t),cells));
    gl_FragColor=vec4(uColor*(rim+tail+g*.7*rag)*pow(max(1.-uK,0.),1.2)*smoothstep(uR,uR-.1,r), tail*.4*(1.-uK));
  }`;

// Cột sáng: tấm dựng đứng luôn xoay mặt về camera quanh trục dọc. uJag 1 là tia sét.
const VS_COLUMN = /* glsl */`
  uniform float uW, uH; varying vec2 vUv;
  void main(){ vUv=uv; vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 s=normalize(cross(vec3(0.,1.,0.),cameraPosition-c));
    gl_Position=projectionMatrix*viewMatrix*vec4(c+s*(uv.x-.5)*uW+vec3(0.,uv.y*uH,0.),1.); }`;
const FS_COLUMN = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed, uJag, uW, uH; varying vec2 vUv;
  float bolt(float x,float y,float s,float amp){ return abs(x-(vn(vec2(y*1.1+s,s))-.5)*amp-(vn(vec2(y*4.3,s+9.))-.5)*amp*.35); }
  void main(){
    float x=(vUv.x-.5)*2., y=vUv.y*uH, drop=smoothstep(1.-uK*9.,1.-uK*9.+.12,vUv.y);
    float fade=pow(max(1.-uK,0.),1.3), slim=mix(1.,.35,uK), v=abs(x)/slim;
    float streak=fbm(vec2(x*7.+uSeed,y*.35+uK*5.)), body=smoothstep(1.,.1,v)*(.25+.75*streak), core=exp(-v*v*22.);
    float I=(body*.55+core*.75)*(1.-uJag*.72), top=smoothstep(1.,.45,vUv.y);
    float flick=step(.25,fract(uK*7.3)), d=bolt(x*uW*.5,y,uSeed+floor(uK*7.),1.1), d2=bolt(x*uW*.5,y,uSeed+31.,2.2);
    I+=uJag*(exp(-d*22.)*2.1+exp(-d*4.5)*.45+exp(-d2*26.)*.6)*mix(.45,1.,flick);
    I*=smoothstep(1.,.75,abs(x))*mix(top,1.,uJag*.6)*smoothstep(1.,.9,vUv.y);
    gl_FragColor=vec4((uColor*I+core*core*uColor*uColor*.35)*fade*drop, body*.16*fade*drop*top);
  }`;
const FS_BURST = /* glsl */`${SQ}
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), n=vn(vec2(a*6.+uSeed,uSeed)), e=1.-pow(max(1.-uK,0.),3.);
    float ray=smoothstep(.35+n*.6,.1,r/max(e,.01))*pow(abs(cos(a*6.+uSeed)),5.)*.9;
    float w=fbm(vP*4.+uSeed), rim=exp(-sq((r-e*(.7+.45*w))*13.))*smoothstep(.38,.65,w), pool=exp(-r*r*5.)*(.5+w); ray*=smoothstep(.3,.6,w);
    gl_FragColor=vec4(uColor*(ray+rim*.8+pool*.55)*pow(max(1.-uK,0.),1.4)*smoothstep(1.,.94,r), pool*.25*(1.-uK));
  }`;

const FS_CRESCENT = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vP;
  void main(){
    float x=vP.x, y=vP.y, bow=.62-.95*x*x, d=y-bow, taper=smoothstep(1.,.35,abs(x));
    float edge=exp(-d*d*260.)*taper, tail=smoothstep(-1.15,0.,d)*step(d,0.)*taper;
    float n=vn(vec2(x*13.+uSeed,y*2.5+uK*7.));
    float I=edge*1.7+tail*tail*(.2+.7*n)*.75, f=smoothstep(0.,.08,uK)*smoothstep(1.,.75,uK);
    gl_FragColor=vec4(uColor*I*f, tail*.12*f);
  }`;

// Nắng tỏa: cánh hoa ánh sáng mở ra (chuông nguyện, bình minh) hoặc cánh quạt gió xoáy (Cường Kiện).
const FS_RAYS = /* glsl */`
  uniform vec3 uColor; uniform float uK, uN, uTwist; varying vec2 vP;
  void main(){
    float r=length(vP), e=1.-(1.-uK)*(1.-uK)*(1.-uK), a=atan(vP.y,vP.x)+uTwist*(r*3.4-e*3.), w=abs(fract(a/6.28318*uN)-.5)*2.;
    float len=e*(.6+.4*step(.5,fract(floor(a/6.28318*uN)*.5+.25))), q=clamp(r/max(len,.01),0.,1.), edge=sqrt(max(0.,q*(1.-q)))*1.75, d=w-edge;
    float pet=smoothstep(.12,-.12,d)*step(r,len), line=smoothstep(.16,.03,abs(d))*step(r,len)*smoothstep(.0,.2,q), n=fbm(vP*6.+uK*2.);
    float f=(1.-uK)*smoothstep(1.,.95,r);
    float rag=smoothstep(.36,.62,fbm(vP*5.+3.)); // mép cánh rách, không viền đều
    gl_FragColor=vec4(uColor*(pet*(.1+.45*n*n)+line*rag*(.3+.9*n))*f, pet*.26*n*f);
  }`;
// Nhát chém có bề dày: một dải lưỡi trăng cong lòng máng và một sống dựng đứng ở mép. position = (dọc cung 0..1, ngang 0..1, số lớp).
const VS_CUT = /* glsl */`
  varying vec2 vP; varying float vF;
  void main(){ float a=mix(-1.8,1.65,position.x), v=position.y, r=mix(mix(.42,1.,v),.965,position.z), swell=sin(3.14159*position.x);
    vP=vec2(sin(a),cos(a))*r; vF=position.z>.5?v*2.-1.:-9.;
    vec3 p=vec3(vP.x,mix(.2*sin(v*3.14159)*swell,(v-.5)*.3*swell,position.z),vP.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const FS_CUT = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vP; varying float vF;
  void main(){
    float r=length(vP), a=atan(vP.x,vP.y), sweep=mix(-1.6,1.45,1.-(1.-uK)*(1.-uK)), lag=sweep-a, on=smoothstep(0.,.22,lag)*smoothstep(2.3,.35,lag), tip1=smoothstep(.02,.6,lag); // bám sát lưỡi kiếm, thon dần về đuôi
    float n=vn(vec2(r*30.+uSeed,a*2.2)), wide=vn(vec2(a*3.1+uSeed,uSeed)), f=smoothstep(1.,.55,uK), head=smoothstep(.9,.0,lag)*on;
    if(vF>-2.){ float e=1.-abs(vF), I=smoothstep(0.,.9,e)*on; gl_FragColor=vec4((uColor*I*.8+vec3(1.,.95,.82)*I*I*(.35+.9*head))*f,min(.95,I*1.1)*f); return; }
    float w=(.2+.34*wide)*on*tip1+.004, d=.965-r, blade=smoothstep(-.01,.02,d)*smoothstep(w,w*.25,d)*tip1*on, hot=smoothstep(.09,.0,abs(d-.015))*on*tip1, silk=smoothstep(.3,.75,n);
    float dark=smoothstep(.035,-.0,-d)*smoothstep(w+.12,w,d)*on*tip1*tip1; // bao tối ngoài lưỡi: tách khỏi bầy quái và nền muối
    gl_FragColor=vec4((uColor*blade*(.3+1.05*silk+.5*head)+vec3(1.,.94,.78)*hot*(.7+.6*head))*f, min(.95,max(blade*(.5+.4*silk)+hot*.4,dark*.7))*f);
  }`;
// Tia chạm của cú húc: thẻ quay mặt về máy quay, tia nhọn dài ngắn khác nhau trong vành tối.
const VS_CLANG = /* glsl */`
  uniform float uSize; varying vec2 vUv;
  void main(){ vUv=uv; vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz, v=normalize(cameraPosition-c), s=normalize(cross(vec3(0.,1.,0.),v)), t=cross(v,s);
    gl_Position=projectionMatrix*viewMatrix*vec4(c+v*.7+(s*(uv.x-.5)+t*(uv.y-.5))*uSize*2.,1.); }`;
const FS_CLANG = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vUv;
  void main(){
    vec2 p=(vUv-.5)*2.; float r=length(p), a=atan(p.y,p.x), e=1.-pow(max(1.-uK,0.),4.), fade=pow(max(1.-uK,0.),1.2);
    a+=.34*sin(a*3.+uSeed)+.2*sin(a*5.+uSeed*2.3)+uSeed; // tia dồn chỗ dày chỗ thưa, không đều như nan hoa
    float g=a/6.28318*12., w=abs(fract(g)-.5)*2., id=mod(floor(g),12.), h=h21(vec2(id,floor(uSeed))), len=e*(.28+.7*h*h), q=r/max(len,.01);
    float spike=smoothstep(.12,-.1,w-.62*(1.-q))*step(q,1.), shade=smoothstep(.4,.0,w-.68*(1.15-q))*step(q,1.15), core=exp(-r*r*46.)*smoothstep(.5,.0,uK), puff=smoothstep(.62,.1,r/max(e,.01))*smoothstep(.35,.7,fbm(p*4.+uSeed))*(1.-uK);
    gl_FragColor=vec4((uColor*(spike*1.15+puff*.4)+vec3(1.,.94,.8)*(core*.9+spike*smoothstep(.6,.05,q)*.7))*fade, min(.95,max(spike*.8+core,shade*.6))*fade)*smoothstep(1.,.92,r);
  }`;
// Vệt kéo theo vật bay; vUv.x là tuổi, vUv.y ngang vệt.
const FS_RIBBON = /* glsl */`
  uniform vec3 uColor; uniform float uFade, uTime; varying vec2 vUv;
  void main(){
    float v=abs(vUv.y-.5)*2., a=clamp(1.-vUv.x,0.,1.), n=vn(vec2(vUv.y*11.,vUv.x*3.+uTime*2.)), body=smoothstep(1.,.35,v+(1.-a)*.5)*a, rim=smoothstep(.2,.02,abs(v-.72*a-.1))*a;
    gl_FragColor=vec4((uColor*(body*(.3+.55*n)+rim*.55)*smoothstep(0.,.07,vUv.x)+vec3(1.,.9,.65)*smoothstep(.4,0.,v)*a*a*a*.35)*uFade, body*.7*smoothstep(0.,.07,vUv.x)*uFade);
  }`;

// Lông cánh: mỗi lông một dải uv riêng; aRow là lớp lông.
const VS_WING = /* glsl */`
  attribute vec2 aRow; uniform float uOpen, uTime; varying vec2 vUv; varying vec2 vR;
  void main(){ vUv=uv; vR=aRow; vec3 p=position; float s=sign(p.x);
    float fold=.2+(1.-uOpen)*1.2+sin(uTime*2.4-abs(p.x)*.7)*.09; float c=cos(fold), q=sin(fold);
    p=vec3(s*(abs(p.x)*c), p.y+(.12+sin(uTime*2.4-abs(p.x))*.05)*abs(p.x), p.z-abs(p.x)*q-p.y*.45); // dang rộng hai bên, hơi ngả ra sau cho máy quay nhìn thẳng mặt lông
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p*mix(.4,1.,uOpen),1.); }`;
const FS_WING = /* glsl */`${SQ}
  uniform vec3 uColor; uniform float uTime, uOpen; varying vec2 vUv; varying vec2 vR;
  void main(){ // lông đặc: gốc ngà, ngọn vàng, viền sáng, rãnh tơ; lớp trong đậm hơn để thấy từng hàng
    float x=(vUv.x-.5)*2., y=vUv.y, w=smoothstep(-.02,.1,y)*sqrt(max(0.,1.-pow(clamp(y,0.,1.),4.))), d=abs(x)-w;
    float in1=smoothstep(.05,-.05,d), quill=smoothstep(.1,.03,abs(x))*smoothstep(1.,.5,y), barb=.82+.18*sin(y*46.-abs(x)*9.);
    float edge=smoothstep(-.3,-.06,d)*in1, shade=mix(.55,1.,smoothstep(-.9,.7,x))*mix(1.,.78,vR.x);
    vec3 c=mix(vec3(1.,.86,.6),uColor,smoothstep(.15,1.,y))*barb*shade;
    float glow=.8+.2*sin(uTime*2.6+vR.y*.7-y*3.);
    gl_FragColor=vec4((c*.62*glow+uColor*edge*.42+vec3(1.,.9,.7)*quill*.22)*in1, in1*.88)*uOpen;
  }`;

// Vòm: viền sáng khi nhìn xiên, vân kính màu nhà thờ chạy theo kinh tuyến.
const VS_DOME = 'varying vec3 vN; varying vec3 vO; varying vec3 vV; void main(){ vO=position; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }';
const FS_DOME = /* glsl */`${SQ}
  uniform vec3 uColor; uniform float uTime, uFade, uRise, uSpin; varying vec3 vN; varying vec3 vO; varying vec3 vV;
  float line(float x,float w){ float e=fwidth(x)+1e-4; return smoothstep(w+e,w-e*.2,abs(x)); }
  void main(){
    float f=pow(max(0.,1.-abs(dot(normalize(vN),normalize(vV)))),2.4), h=vO.y, a=fract(atan(vO.z,vO.x)/6.28318+uTime*uSpin);
    float m=abs(fract(a*12.)-.5), arch=line(m-.5*sqrt(max(0.,1.-pow(clamp(h/.82,0.,1.),2.))),.012);
    float band=line(h-.82,.006)+line(h-.06,.006), n=fbm(vec2(a*20.,h*4.-uTime*.5));
    float up=smoothstep(uRise+.03,uRise-.03,h), front=exp(-sq((h-uRise)*22.))*step(uRise,.99);
    float fall=h-1.+fract(uTime*.55+(uSpin<0.?.5:0.))*1.15, wash=exp(-sq(fall*9.))*(.3+n), lace=line(abs(fract(a*24.+h*3.)-.5)-.46*(1.-h),.02)*smoothstep(.75,.2,h);
    float near=smoothstep(.1,.5,f+h*.25); // lòng vòm trong để thấy trận đánh, vân chỉ đậm ở mép và gần đỉnh
    float I=f*.42+(arch*.5+band*.42+lace*.2)*(.35+.65*near)*(.55+n)+wash*.32*near+front;
    gl_FragColor=vec4(uColor*I*up*uFade, (f*.16+arch*.18*near+.012)*up*uFade);
  }`;

const LIGHT = mat(0x5a3a10, 0, 0.4, 1), GILT = mat(0xd9962e, 0.85, 0.3, 0.12), PEARL = mat(0xe6d9bd, 0.15, 0.4, 0.1);

function hammerGeo() {
  // Đầu búa thép sẫm vát cạnh, đai vàng, thập tự nổi bốn mặt; chỉ khe hẹp phát sáng để khối không cháy.
  const k = new Kit(), STEEL = mat(0x7a808c, 0.65, 0.36), DARK = mat(0x23262e, 0.5, 0.55), GOLD2 = mat(0xb9761c, 0.85, 0.3), WOOD = mat(0x3a1f12, 0, 0.7), z8 = [Math.PI / 2, Math.PI / 8, 0];
  k.add(tube([[0, -0.75, 0], [0, 0, 0], [0, 0.4, 0]], [0.05, 0.042, 0.05], 7), WOOD);
  for (const y of [-0.6, -0.35, -0.1, 0.15]) k.add(ring(0.048, 0.014, 10), GOLD2, [0, y, 0], [Math.PI / 2, 0, 0]);
  k.add(cyl(0.235, 0.235, 0.5, 8), STEEL, [0, 0.5, 0], z8, 1, true);
  k.add(cyl(0.255, 0.255, 0.07, 8), GOLD2, [0, 0.5, 0], z8, 1, true);
  for (const s of [-1, 1]) {
    k.add(cyl(0.2, 0.2, 0.05, 8), LIGHT, [0, 0.5, s * 0.265], z8, 1, true); // khe sáng giữa thân và mặt búa
    k.add(cyl(0.29, 0.29, 0.13, 8), STEEL, [0, 0.5, s * 0.35], z8, 1, true);
    k.add(cyl(s > 0 ? 0.23 : 0.29, s > 0 ? 0.29 : 0.23, 0.07, 8), GOLD2, [0, 0.5, s * 0.45], z8, 1, true);
    k.add(cyl(0.2, 0.2, 0.03, 8), DARK, [0, 0.5, s * 0.485], z8, 1, true);
    k.add(box(0.05, 0.3, 0.03), GOLD2, [0, 0.5, s * 0.505]); k.add(box(0.3, 0.05, 0.03), GOLD2, [0, 0.5, s * 0.505]);
    k.add(box(0.03, 0.05, 0.4), GOLD2, [s * 0.225, 0.5, 0]); k.add(box(0.03, 0.17, 0.05), GOLD2, [s * 0.235, 0.5, 0.13]); k.add(box(0.03, 0.17, 0.05), GOLD2, [s * 0.235, 0.5, -0.13]);
  }
  k.add(ball(0.08, 8, 6), GOLD2, [0, -0.8, 0]);
  k.add(tube([[0, 0.66, 0], [0, 0.8, 0], [0, 0.98, 0]], [0.09, 0.05, 0.002], 6), GILT);
  return k.build();
}

// Kiếm trời: mũi ở gốc tọa độ, dài chừng 6,4 mét.
function swordGeo() {
  const k = new Kit();
  const edge = (w, t, m, z) => k.add(tube([[0, 0, 0], [0, 0.7, 0], [0, 4.2, 0]], [0.002, w, w * 1.12], 4, 6), m, [0, z, 0], [0, 0, 0], [1, 1, t], true);
  edge(0.36, 0.3, PEARL, 0);
  k.add(box(0.1, 3.3, 0.26), LIGHT, [0, 2.4, 0]);
  k.add(tube([[-1.15, 4.65, 0], [-0.6, 4.3, 0], [0, 4.25, 0], [0.6, 4.3, 0], [1.15, 4.65, 0]], [0.05, 0.13, 0.2, 0.13, 0.05], 7, 18), GILT);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.add(tube([[s * 0.25, 4.35 + i * 0.05, 0], [s * (0.7 + i * 0.12), 4.65 + i * 0.16, 0], [s * (0.95 + i * 0.1), 5.1 + i * 0.22, 0]], [0.07, 0.1, 0.004], 5, 6), GILT, [0, 0, 0], [0, 0, 0], [1, 1, 0.5]);
  k.add(ring(0.36, 0.05, 20), GILT, [0, 4.35, 0]);
  k.add(ball(0.2, 10, 8), LIGHT, [0, 4.35, 0]);
  k.add(cyl(0.1, 0.1, 1.2, 8), mat(0x4a1410, 0, 0.7), [0, 5.1, 0]);
  k.add(ball(0.2, 10, 8), GILT, [0, 5.8, 0]);
  return k.build();
}

// Nắm tay thép giáng xuống, ngả ra sau để máy quay thấy bốn ngón cuộn và ngón cái khóa ngang; gốc tọa độ ở đốt ngón chạm đất.
function fistGeo() {
  const k = new Kit(), S = mat(0xb4b6bc, 0.55, 0.36), P = mat(0x8b8b92, 0.6, 0.4), D = mat(0x1e2436, 0.4, 0.65), G = mat(0xb98a34, 0.85, 0.3), L = mat(0x9cc4ff, 0, 0.4, 1), T = -0.75, c = Math.cos(T), n = Math.sin(T);
  const add = (g, m, [x, y, z], r = [0, 0, 0], s = 1) => k.add(g, m, [x, y * c - z * n, y * n + z * c], [r[0] + T, r[1], r[2]], s);
  const O = [0, 0, 0];
  add(ball(1, 16, 12), D, [0, 1.02, 0], O, [0.98, 0.78, 0.56]); // lòng tay bọc da
  add(ball(1, 16, 12), P, [0, 1.12, -0.2], O, [1.06, 0.86, 0.52]); // giáp mu bàn tay
  for (let i = 0; i < 4; i++) { // ngón tròn cuộn từ khớp gốc xuống đất rồi gập vào lòng tay
    const x = -0.76 + i * 0.5, h = [0.1, 0, 0.02, 0.14][i], w = [0.25, 0.27, 0.265, 0.225][i];
    add(tube([[x, 0.62 + h, -0.42], [x, 0.24 + h, -0.12], [x, 0.24 + h, 0.32], [x, 0.62 + h, 0.6], [x, 0.98 + h, 0.54], [x, 1.06 + h, 0.26]], [w, w * 1.08, w * 1.04, w, w * 0.9, w * 0.5], 10, 16), S, O);
    add(ball(1, 12, 8), P, [x, 0.27 + h, 0.42], [0.75, 0, 0], [w * 1.12, w * 0.95, w * 0.8]); // chụp khớp
    add(ball(1, 12, 8), P, [x, 0.74 + h, 0.68], [-0.15, 0, 0], [w * 0.98, w * 1.05, w * 0.62]); // lá giáp đốt giữa
    add(ring(w * 0.98, 0.026, 16), G, [x, 0.53 + h, 0.57], [1.0, 0, 0]);
    add(ball(0.07, 8, 6), L, [x, 0.27 + h, 0.42 + w * 0.8]);
  }
  add(tube([[1.0, 1.5, -0.12], [1.14, 1.2, 0.4], [0.82, 1.06, 0.84], [0.3, 1.02, 0.94], [0.02, 1.02, 0.84]], [0.3, 0.32, 0.27, 0.25, 0.14], 10, 16), S, O);
  add(ball(1, 12, 8), P, [0.86, 1.1, 0.88], [0, 0.6, 0], [0.32, 0.27, 0.22]);
  // Cẳng tay bọc giáp: cổ tay thắt, bao tay gô tích xòe nhọn, lá thép xếp chồng rồi vỡ dần thành mảnh sáng lên trời.
  add(tube([[0, 1.5, -0.2], [0, 1.95, -0.22], [0, 2.7, -0.28], [0, 3.5, -0.34], [0, 4.3, -0.4]], [0.6, 0.47, 0.5, 0.4, 0.15], 14, 16), D, O);
  add(ring(0.5, 0.075, 24), G, [0, 1.93, -0.22], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) { // cánh bao tay, mỗi cánh một mũi nhọn
    const g = i / 9 * TAU + 0.35, x = Math.sin(g), z = Math.cos(g), h = 2.62 + 0.25 * Math.max(0, z);
    add(tube([[x * 0.46, 1.95, z * 0.46 - 0.22], [x * 0.62, 2.3, z * 0.62 - 0.24], [x * 0.74, h, z * 0.74 - 0.28]], [0.16, 0.23, 0.015], 6, 6), i % 2 ? P : S, O);
  }
  for (let j = 0; j < 4; j++) { // bốn lá giáp cẳng tay, mép vát lệch nhau
    const y = 2.7 + j * 0.4, r = 0.74 - j * 0.06;
    add(cyl(r * 0.84, r, 0.46, 14), j % 2 ? P : S, [0.02 * j, y, -0.28 - j * 0.03], [0.1, j * 0.7, j % 2 ? 0.09 : -0.07]);
  }
  for (let i = 0; i < 11; i++) { // mảnh vỡ sáng
    const g = i * 2.4, y = 4.05 + i * 0.13, r = 0.42 - i * 0.02;
    add(tube([[Math.sin(g) * r, y - 0.35, Math.cos(g) * r - 0.4], [Math.sin(g) * r * 1.1, y, Math.cos(g) * r * 1.1 - 0.4], [Math.sin(g) * r * 0.8, y + 0.45, Math.cos(g) * r * 0.8 - 0.42]], [0.01, 0.11, 0.002], 4, 3), i % 3 ? L : S, O);
  }
  return k.build();
}

// Cán cân phán xét: trụ là thanh gươm cắm mũi xuống đất, hai đĩa đựng sáng. Trắng ngà và vàng, cao chừng 5 mét.
const SNOW = mat(0xf2e8d0, 0.4, 0.3, 0.3), SUN = mat(0xe8b04a, 0.8, 0.28, 0.3), CORE = mat(0xffe2a0, 0, 0.4, 1);
function verdictGeo() {
  const k = new Kit();
  k.add(tube([[0, 0, 0], [0, 0.6, 0], [0, 3.5, 0]], [0.002, 0.24, 0.27], 4, 6), SNOW, [0, 0, 0], [0, 0, 0], [1, 1, 0.34], true);
  k.add(box(0.06, 2.7, 0.21), CORE, [0, 2, 0]);
  k.add(tube([[0, 3.5, 0], [0, 4.1, 0], [0, 4.7, 0]], [0.08, 0.07, 0.08], 7, 4), SUN);
  k.add(tube([[0, 4.7, 0], [0, 4.95, 0], [0, 5.4, 0]], [0.17, 0.13, 0.002], 4, 3), CORE, [0, 0, 0], [0, 0, 0], [1, 1, 0.5], true);
  k.add(tube([[-1.75, 3.62, 0], [-0.95, 3.88, 0], [0, 3.6, 0], [0.95, 3.88, 0], [1.75, 3.62, 0]], [0.06, 0.1, 0.17, 0.1, 0.06], 7, 18), SUN);
  k.add(ring(0.34, 0.05, 20), SUN, [0, 3.62, 0]); k.add(ball(0.17, 9, 7), CORE, [0, 3.62, 0]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; k.add(tube([[s * 1.75, 3.6, 0], [s * 1.75 + Math.cos(a) * 0.34, 3, Math.sin(a) * 0.34], [s * 1.75 + Math.cos(a) * 0.6, 2.4, Math.sin(a) * 0.6]], [0.022, 0.022, 0.022], 4, 2), SUN); }
    k.add(cyl(0.64, 0.3, 0.26, 14), SNOW, [s * 1.75, 2.28, 0]);
    k.add(ring(0.64, 0.045, 20), SUN, [s * 1.75, 2.41, 0], [Math.PI / 2, 0, 0]);
    k.add(ball(0.32, 9, 7), CORE, [s * 1.75, 2.42, 0], [0, 0, 0], [1, 0.8, 1]);
  }
  return k.build();
}

// Gươm sáng nhỏ của mỗi nhánh thập tự, cao chừng 2,6 mét.
function lancetGeo() {
  const k = new Kit();
  k.add(tube([[0, 0, 0], [0, 0.4, 0], [0, 1.8, 0]], [0.002, 0.15, 0.17], 4, 3), SNOW, [0, 0, 0], [0, 0, 0], [1, 1, 0.34], true);
  k.add(box(0.045, 1.25, 0.14), CORE, [0, 1.05, 0]);
  k.add(tube([[-0.46, 1.98, 0], [0, 1.82, 0], [0.46, 1.98, 0]], [0.03, 0.075, 0.03], 5, 6), SUN);
  k.add(cyl(0.045, 0.045, 0.5, 6), SUN, [0, 2.1, 0]); k.add(ball(0.09, 7, 5), CORE, [0, 2.4, 0]);
  return k.build();
}

function shieldGeo() {
  const k = new Kit();
  k.add(cyl(0.5, 0.42, 0.07, 6), PEARL, [0, 0, 0], [0, 0, 0], 1, true);
  k.add(ring(0.47, 0.045, 24), GILT, [0, 0, 0], [Math.PI / 2, 0, 0]);
  k.add(box(0.1, 0.1, 0.8), LIGHT, [0, 0.02, 0]);
  k.add(box(0.8, 0.1, 0.1), LIGHT, [0, 0.02, 0]);
  return k.build();
}

function cutGeo() {
  const g = new THREE.BufferGeometry(), pos = [], idx = [];
  for (const [layer, rows] of [[0, 6], [1, 2]]) for (let j = 0; j <= rows; j++) for (let i = 0; i <= 44; i++) {
    if (j < rows && i < 44) { const b = pos.length / 3; idx.push(b, b + 1, b + 45, b + 1, b + 46, b + 45); }
    pos.push(i / 44, j / rows, layer);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function wingGeo() {
  const pos = [], uv = [], row = [], idx = [];
  for (const s of [-1, 1]) for (const [r, count, l0, l1, w] of [[0, 11, 3.1, 1.25, 0.42], [0.5, 9, 2.0, 0.85, 0.4], [1, 7, 1.15, 0.55, 0.36]]) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), a = 1.25 - t * 2.15, l = l0 + (l1 - l0) * t, bx = 0.14 + (1 - t) * 0.42, by = (1 - t) * 0.38, dx = Math.cos(a), dy = Math.sin(a), at = pos.length / 3, z = -r * 0.05 - i * 0.004;
      for (const [u, v] of [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1]]) {
        const side = (u - 0.5) * w, bend = v * v * 0.22 * l; // ngọn lông trĩu xuống
        pos.push(s * (bx + dx * l * v - dy * side), by + dy * l * v + dx * side - bend * 0.5, z - v * 0.12);
        uv.push(u, v); row.push(r, i);
      }
      idx.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4, at + 3, at + 5, at + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aRow', new THREE.Float32BufferAttribute(row, 2));
  g.setIndex(idx);
  return g;
}

const MOTE = { count: 1, y: 0.8, color: GOLD, color2: 0x3a1c04, speed: 0.6, spread: 1, up: 0.4, gravity: -0.3, drag: 1, size: 0.17, life: 0.45, radius: 0.16, blend: 'add' };

export class HolyFx {
  constructor(game, scene) {
    Object.assign(this, { game, scene, particles: game.particles, map: game.dungeon, uTime: val(0), p: { x: 0, y: 0, z: 0, dir: [0, 1, 0] }, kinds: [] });
    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make.call(this); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = step;
      // Tạo sẵn để postfx.warm() vẽ thử được hết trước khi vào trận.
      for (let i = 0; i < n; i++) pool.acquire();
      while (pool.active.length) pool.release(pool.active[0]);
      this.kinds.push(pool);
      return pool;
    };
    this.quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.geo = { hammer: hammerGeo(), sword: swordGeo(), shield: shieldGeo(), fist: fistGeo(), verdict: verdictGeo(), lancet: lancetGeo(), wing: wingGeo(), cut: cutGeo(), guard: bulwarkGeo(), slab: slabGeo(), card: new THREE.PlaneGeometry(1, 1), dome: new THREE.SphereGeometry(1, 40, 16, 0, TAU, 0, Math.PI / 2) };
    this.auras = {};
    for (const id in KINDS) this.auras[id] = kind(1, () => this.makeAura(id), this.stepAura);
    this.rays = kind(3, this.makeRays, this.stepRays);
    this.cones = kind(3, this.makeCone, this.stepCone);
    this.cuts = kind(7, this.makeCut, this.stepCut);
    this.ribbons = kind(6, this.makeRibbon, this.stepRibbon);
    this.poises = kind(1, this.makePoise, this.stepPoise);
    this.rushes = kind(1, this.makeRush, this.stepRush);
    this.pulses = kind(5, this.makePulse, this.stepPulse);
    this.pillars = kind(14, this.makePillar, this.stepPillar);
    this.flashes = kind(2, this.makeFlash, this.stepFlash);
    this.clangs = kind(3, this.makeClang, this.stepClang);
    this.rings = kind(1, this.makePlates, this.stepPlates);
    this.crescents = kind(6, this.makeCrescent, this.stepCrescent);
    this.hammers = kind(8, () => this.makeFlyer(this.geo.hammer, 0.8, 0.22), this.stepHammer);
    this.discs = kind(1, () => this.makeFlyer(this.geo.shield), this.stepDisc);
    this.swords = kind(3, this.makeSword, this.stepSword);
    this.fists = kind(2, () => this.makeFaller(this.geo.fist, 0x6aa0ff, 0.25), this.stepFaller);
    this.verdicts = kind(1, () => this.makeFaller(this.geo.verdict, 0xffd890, 1.2), this.stepFaller);
    this.lancets = kind(12, () => this.makeFaller(this.geo.lancet, 0xffd890, 1.3), this.stepFaller);
    this.pairs = kind(1, this.makeWings, this.stepWings);
    this.domes = kind(1, this.makeDome, this.stepDome);
    this.seals = kind(1, this.makeSeal, this.stepSeal);
    // Dấu đất nằm lâu nên để riêng: tính vào số chiêu đang hiện thì cả trận bị làm dịu oan.
    const shown = this.kinds;
    this.kinds = this.marks = [];
    this.craters = kind(4, this.makeCrater, this.stepCrater);
    this.furrows = kind(3, () => { const { mesh, u } = furrowMesh(this.uTime); return { obj: mesh, u }; }, this.stepFurrow);
    this.kinds = shown;
  }

  // Các vùng chung hệ tọa độ: sang vùng khác thì dọn hết, kể cả khi hiệu ứng mới sinh ngay lúc vừa tới nơi.
  sweep() {
    if (this.map === this.game.dungeon) return;
    this.map = this.game.dungeon;
    this.clear();
  }

  spawn(pool, duration, own) {
    this.sweep();
    return Object.assign(Effects.prototype.spawn.call(this, pool, duration), { target: null, valid: null, out: 0, drip: 0 }, own);
  }

  update(dt, time) {
    this.sweep();
    Effects.prototype.update.call(this, dt, time);
    for (const pool of this.marks) for (let i = pool.active.length - 1; i >= 0; i--) {
      const o = pool.active[i];
      o.t += dt;
      if (pool.step.call(this, o, dt)) { o.obj.visible = false; pool.release(o); }
    }
  }
  clear() {
    for (const pool of this.kinds) for (const o of pool.active) o.target = o.valid = null;
    Effects.prototype.clear.call(this);
    Effects.prototype.clear.call({ kinds: this.marks });
  }

  // ---- Dấu đất có khối
  /** Đất vỡ quanh chỗ nện: phiến đá trồi lên, nằm lại rồi chìm xuống. */
  makeCrater() {
    const obj = many(this.geo.slab, 13, 0xffb040, 0.2);
    return { obj, at: Array.from({ length: 13 }, () => [0, 0, 0, 1]) };
  }

  crater(x, z, { radius = 2, last = 8, height = 0.55, yaw = null } = {}) {
    if (this.craters.active.length >= 14) this.craters.active.reduce((a, o) => (a.t / a.dur > o.t / o.dur ? a : o)).t = 1e3;
    const o = this.spawn(this.craters, last, { x, z });
    o.at.forEach((q, i) => { // có hướng `yaw` thì đất chỉ vỡ thành nửa vành phía trước
      const a = yaw === null ? ((i + Math.random() * 0.8) / 13) * TAU : yaw + ((i + Math.random()) / 13 - 0.5) * 2.7, d = radius * (0.72 + 0.4 * Math.random());
      q[0] = a; q[1] = d; q[2] = Math.random() * 0.7 - 0.35; q[3] = height * (0.45 + 0.75 * Math.random());
    });
    this.stepCrater(o);
  }

  stepCrater(o) {
    const up = clamp01(o.t / 0.12), rise = up * (1 + 0.5 * Math.sin(up * Math.PI)), sink = clamp01((o.t - o.dur + 1.6) / 1.6);
    o.at.forEach(([a, d, twist, h], i) => put(o.obj, i, o.x + Math.sin(a) * d * (0.7 + 0.3 * up), -h * (0.12 + sink * sink * 1.1), o.z + Math.cos(a) * d * (0.7 + 0.3 * up), Math.cos(a) * 0.75, a + twist, -Math.sin(a) * 0.75, h * 1.9 * Math.max(0.01, rise), h * 1.45 * Math.max(0.01, rise)));
    o.obj.instanceMatrix.needsUpdate = true;
    return o.t >= o.dur;
  }

  /** Rãnh cháy theo đường bay của `target`. */
  furrow(target, { width = 1.1, color = GOLD, valid = null } = {}) {
    if (this.furrows.active.length >= 5) this.furrows.active.reduce((a, o) => (a.t > o.t ? a : o)).t = 1e3;
    const o = this.spawn(this.furrows, Infinity, { target, valid, width, n: 0, ended: 0 });
    o.obj.geometry.attributes.aBorn.array.fill(-1);
    o.u.uColor.value.set(color);
    this.stepFurrow(o, 0);
  }

  stepFurrow(o, dt) {
    if (o.target && (o.t > 100 || (o.valid && !o.valid()) || o.n >= FURROW.points)) o.target = o.valid = null;
    if (!o.target) return o.t > 100 || (o.ended += dt) > FURROW.last;
    const { x, z } = o.target, far = o.n ? Math.hypot(x - o.px, z - o.pz) : 1;
    if (far < FURROW.step) return false;
    const { position: P, aBorn: B } = o.obj.geometry.attributes, i = o.n++ * 2, h = o.width / 2, nx = o.n > 1 ? (o.pz - z) / far * h : 0, nz = o.n > 1 ? (x - o.px) / far * h : 0;
    P.setXYZ(i, x + nx, 0.03, z + nz); P.setXYZ(i + 1, x - nx, 0.03, z - nz);
    B.setX(i, this.uTime.value); B.setX(i + 1, this.uTime.value);
    if (o.n < FURROW.points) for (const j of [2, 3]) P.setXYZ(i + j, x, 0.03, z); // đỉnh kế chưa ghi còn nằm ở gốc bản đồ hay chỗ cũ, kéo về đây kẻo thành vệt dài
    P.needsUpdate = B.needsUpdate = true;
    o.px = x; o.pz = z;
    return false;
  }

  // ---- Ấn phán xét khắc xuống đất
  makeSeal() {
    const { mesh, u } = this.flat(FS_SIGIL, { uFade: val(0), uR: val(6), uSign: val(2) });
    return { obj: mesh, u };
  }

  seal(x, z, { radius = 6.5, color = GOLD, duration = 2.6 } = {}) {
    const o = this.spawn(this.seals, duration);
    o.obj.position.x = x; o.obj.position.z = z;
    o.obj.scale.set(radius, 1, radius);
    o.u.uR.value = radius; o.u.uColor.value.set(color);
    this.stepSeal(o, 0);
  }

  stepSeal(o, dt) { const k = this.life(o, dt, 0.4, 0.8); o.u.uFade.value = k ?? 0; return k === null; }

  /** Khiên thép sáng: `fade` 0 tới 1 là rã dần. */
  makeGuard() {
    const m = soften(makeMaterial(0xffb040)), mesh = new THREE.Mesh(this.geo.guard, m);
    m.userData.u.uGlow.value = 1;
    mesh.frustumCulled = false;
    mesh.fade = (q) => { m.userData.u.uDissolve.value = clamp01(q); mesh.visible = q < 1; };
    return mesh;
  }

  flat(fs, extra) { return Effects.prototype.flat.call(this, fs, extra); }

  /** Độ rõ 0..1 của hiệu ứng sống theo `valid`; null là đã tan hết. */
  life(o, dt, rise, fall) {
    if (o.out || o.t >= o.dur || (o.valid && !o.valid())) o.out += dt;
    if (o.out >= fall) { o.target = o.valid = null; return null; }
    return Math.min(clamp01(o.t / rise), 1 - o.out / fall);
  }

  /** Vật đã hiện từ lúc lấy đà của `target`: đổi sang luật sống mới thay vì dựng cái thứ hai. */
  adopt(pool, target, own) {
    const o = pool.active.find((q) => q.target === target && !q.out);
    return o && Object.assign(o, own);
  }

  mote(x, y, z, color, more) {
    const p = Object.assign(this.p, MOTE, more);
    p.x = x; p.y = y; p.z = z; p.color = color;
    this.particles.emit(p);
  }

  // ---- Hào quang: mặt đất và vật riêng của từng cái, xem auras.js
  makeAura(id) {
    const kind = KINDS[id], obj = new THREE.Group(), { mesh, u } = this.flat(kind.ground, { uFade: val(0), uR: val(7), uAt: { value: new THREE.Vector2() }, uDir: kind.dir ?? { value: new THREE.Vector2(1, 0) } }), parts = kind.make(this);
    mesh.position.y = 0.055;
    obj.add(mesh, ...Object.values(parts));
    return { obj, mesh, u, parts, kind, kick: 0 };
  }

  aura(target, id, { radius = 7, color = GOLD, valid = null, duration = Infinity } = {}) {
    if (this.adopt(this.auras[id], target, { valid, r: radius, kick: 1 })) return;
    const o = this.spawn(this.auras[id], duration, { target, valid, r: radius, kick: 0, foes: [] });
    o.u.uColor.value.set(color);
    this.lit = o;
    this.stepAura(o, 0);
  }

  /** Quái đang ở trong vòng: hào quang Kết Tội đóng dấu lên từng con. */
  accuse(foes) { if (this.lit) this.lit.foes = foes; }

  /** Hào quang đang bật giật lên một nhịp: đợt đóng băng, gai phản đòn, chuông cầu nguyện, xác được siêu độ. */
  flare(k = 1) { if (this.lit?.target) this.lit.kick = Math.max(this.lit.kick, k); }

  stepAura(o, dt) {
    const k = this.life(o, dt, 0.55, 0.35), { target: a, kind, r } = o, { near = 1, rate, mote } = kind;
    if (k === null) return true;
    o.kick *= Math.exp(-dt * 4.5);
    o.u.uR.value = r;
    o.u.uFade.value = k;
    o.u.uAt.value.set(a.x, a.z);
    o.mesh.position.x = a.x; o.mesh.position.z = a.z;
    o.mesh.scale.set(r, 1, r);
    for (const m of Object.values(o.parts)) if (m.userData.u) m.userData.u.uTime.value = this.uTime.value;
    kind.step(o.parts, a, o.out ? k : Math.max(k, clamp01(o.t / 0.17)), o.kick, this.uTime.value, r, o.t, o.foes); // vật nhú nhanh hơn mặt đất
    for (o.drip += dt * rate; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = near < 1 ? r * near * Math.random() : r * (0.2 + 0.75 * Math.sqrt(Math.random()));
      Object.assign(this.p, MOTE, { spread: 1 }, mote);
      this.p.x = a.x + Math.cos(t) * d; this.p.y = mote.y ?? 0.15; this.p.z = a.z + Math.sin(t) * d;
      this.particles.emit(this.p);
    }
    return false;
  }

  // ---- Sóng tỏa
  makePulse() {
    const { mesh, u } = this.flat(FS_PULSE, { uK: val(0), uR: val(5) });
    mesh.position.y = 0.07;
    return { obj: mesh, u };
  }

  pulse(x, z, { radius = 5, color = GOLD, duration = 0.65 } = {}) {
    const o = this.spawn(this.pulses, duration);
    o.obj.position.x = x; o.obj.position.z = z;
    o.obj.scale.set(radius, 1, radius);
    o.u.uColor.value.set(color); o.u.uR.value = radius; o.u.uK.value = 0;
  }

  stepPulse(o) { return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1; }

  // ---- Cột sáng và tia sét
  makePillar() {
    const obj = new THREE.Group(), { mesh, u } = this.flat(FS_BURST, { uK: val(0), uSeed: val(0) });
    const cu = { uK: u.uK, uSeed: u.uSeed, uColor: u.uColor, uJag: val(0), uW: val(2), uH: val(9), uCalm: CALM }, column = new THREE.Mesh(this.quad, fxMaterial(cu, VS_COLUMN, FS_COLUMN));
    column.frustumCulled = false;
    column.renderOrder = 4;
    obj.add(mesh, column);
    return { obj, mesh, u, cu };
  }

  pillar(x, z, { radius = 2, color = GOLD, jag = 0, girth = 1.5, duration = 0.65 } = {}) {
    const o = this.spawn(this.pillars, duration, { r: radius, color });
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius * 1.15, 1, radius * 1.15);
    o.u.uColor.value.set(color); o.u.uSeed.value = Math.random() * 40; o.u.uK.value = 0;
    o.cu.uJag.value = jag; o.cu.uW.value = jag ? 3.4 : radius * girth; o.cu.uH.value = jag ? 11 : 6 + radius * 1.6;
  }

  stepPillar(o, dt) {
    const k = o.u.uK.value = clamp01(o.t / o.dur), { x, z } = o.obj.position;
    if (k < 0.5) for (o.drip += dt * 26 * o.r; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = o.r * 0.7 * Math.sqrt(Math.random());
      this.mote(x + Math.cos(t) * d, 0.2, z + Math.sin(t) * d, o.color, { speed: 0.4, up: 3.6, size: 0.12, life: 0.7 });
    }
    return k >= 1;
  }

  // ---- Húc khiên: khiên thép tống ra trước mặt, bóng thứ hai đuổi theo, chùm sáng bung ra
  makeFlash() {
    const obj = new THREE.Group(), guards = [this.makeGuard(), this.makeGuard()];
    obj.add(...guards);
    return { obj, guards };
  }

  bash(x, z, yaw, { radius = 2, duration = 0.75 } = {}) {
    const o = this.spawn(this.flashes, duration, { r: radius });
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    this.stepFlash(o);
    this.cone(x - Math.sin(yaw) * 0.9, z - Math.cos(yaw) * 0.9, yaw, { radius: radius * 1.75 });
    this.clang(x + Math.sin(yaw) * radius * 0.45, 1.6, z + Math.cos(yaw) * radius * 0.45, { radius: radius * 1.15, duration: 0.42 });
    const p = Object.assign(this.p, { x, y: 1, z, count: 22, color: 0xffd070, color2: 0x6a3408, speed: 13, spread: 0.32, up: 0.6, gravity: 5, drag: 3.4, size: 0.15, life: 0.55, radius: 0.5, blend: 'add' });
    p.dir[0] = Math.sin(yaw); p.dir[1] = 0.12; p.dir[2] = Math.cos(yaw);
    this.particles.emit(p);
    this.particles.emit(Object.assign(p, { y: 0.2, count: 9, color: 0x5a5046, color2: 0x1c1a17, speed: 7, spread: 0.45, up: 1.2, gravity: 0.6, drag: 2.6, size: 0.85, life: 0.9, blend: 'normal' }));
    p.dir[0] = p.dir[2] = 0; p.dir[1] = 1;
  }

  /** Tia chạm chỗ khiên gặp địch, ở độ cao `y`. */
  makeClang() {
    const u = { uK: val(0), uSeed: val(0), uSize: val(2), uColor: { value: new THREE.Color(GOLD) }, uCalm: NEAR }, obj = new THREE.Mesh(this.geo.card, fxMaterial(u, VS_CLANG, FS_CLANG));
    obj.frustumCulled = false; obj.renderOrder = 5;
    return { obj, u };
  }

  clang(x, y, z, { radius = 2, color = 0xffb648, duration = 0.34 } = {}) {
    const o = this.spawn(this.clangs, duration);
    o.obj.position.set(x, y, z);
    o.u.uColor.value.set(color); o.u.uSize.value = radius; o.u.uSeed.value = Math.random() * 40; o.u.uK.value = 0.12;
  }

  stepClang(o) { return (o.u.uK.value = clamp01(0.12 + 0.88 * o.t / o.dur)) >= 1; }

  stepFlash(o) {
    const k = clamp01(o.t / o.dur);
    o.guards.forEach((m, i) => { // tấm đầu đâm tới rồi khựng, tấm sau tới muộn và rã sớm
      const q = clamp01(k * 1.15 - i * 0.1), e = 1 - (1 - q) ** 4, jolt = Math.exp(-q * 9) * Math.sin(q * 50) * 0.12;
      m.position.set(0, 1.5 + 0.35 * e, 0.1 + e * o.r * (0.62 - 0.3 * i));
      m.rotation.set(-0.5 + jolt, 0, jolt * 0.6);
      m.scale.setScalar(o.r * (i ? 0.36 : 0.44 + 0.14 * e));
      m.fade(q <= 0 ? 1 : i ? 0.35 + q * 1.3 : (q - 0.5) * 2);
    });
    return k >= 1;
  }

  /** Chùm sáng bung: `arc` là góc mở, đủ vòng thì tỏa khắp phía. */
  makeCone() {
    const obj = new THREE.Group(), u = { uK: val(0), uArc: val(2.3), uR: val(4), uColor: { value: new THREE.Color(GOLD) }, uCalm: NEAR }, { mesh, u: wash } = this.flat(FS_WASH, { uK: u.uK, uSeed: val(0), uArc: u.uArc, uColor: u.uColor, uCalm: NEAR });
    obj.add(shafts(34, u), mesh);
    return { obj, mesh, u, wash };
  }

  cone(x, z, yaw, { radius = 4, arc = 2.3, duration = 0.55, color = GOLD } = {}) {
    const o = this.spawn(this.cones, duration);
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    o.mesh.scale.set(radius, 1, radius);
    o.u.uColor.value.set(color); o.u.uArc.value = arc; o.u.uR.value = radius; o.wash.uSeed.value = Math.random() * 40; o.u.uK.value = 0;
  }

  stepCone(o) { return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1; }

  // ---- Nắng tỏa hình hoa, `twist` là gió xoáy
  makeRays() {
    const { mesh, u } = this.flat(FS_RAYS, { uK: val(0), uN: val(8), uTwist: val(0) });
    mesh.position.y = 0.08;
    return { obj: mesh, u };
  }

  bloom(x, z, { radius = 6, color = GOLD, petals = 8, twist = 0, duration = 0.7 } = {}) {
    const o = this.spawn(this.rays, duration);
    o.obj.position.x = x; o.obj.position.z = z;
    o.obj.scale.set(radius, 1, radius);
    o.u.uColor.value.set(color); o.u.uN.value = petals; o.u.uTwist.value = twist; o.u.uK.value = 0;
  }

  stepRays(o) { return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1; }

  // ---- Nhát chém nghiêng
  makeCut() {
    const u = { uK: val(0), uSeed: val(0), uColor: { value: new THREE.Color(GOLD) }, uCalm: NEAR }, mesh = new THREE.Mesh(this.geo.cut, fxMaterial(u, VS_CUT, FS_CUT)), obj = new THREE.Group();
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    obj.position.y = 1.75; // trên vai quái: giữa bầy vẫn thấy trọn lưỡi
    obj.add(mesh);
    return { obj, mesh, u };
  }

  cut(x, z, yaw, { radius = 3, tilt = 0, flip = false, color = GOLD, duration = 0.26 } = {}) {
    const o = this.spawn(this.cuts, duration);
    o.obj.position.x = x; o.obj.position.z = z;
    o.obj.rotation.y = yaw;
    o.mesh.rotation.z = tilt;
    o.mesh.scale.set(flip ? -radius : radius, radius, radius);
    o.u.uColor.value.set(color); o.u.uSeed.value = Math.random() * 40; o.u.uK.value = 0;
  }

  stepCut(o) { return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1; }

  // ---- Vệt kéo
  makeRibbon() {
    const N = 26, g = new THREE.BufferGeometry(), idx = [], uv = [];
    for (let i = 0; i < N; i++) { uv.push(i / (N - 1), 0, i / (N - 1), 1); if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const u = { uTime: this.uTime, uFade: val(0), uColor: { value: new THREE.Color(GOLD) }, uCalm: CALM }, obj = new THREE.Mesh(g, fxMaterial(u, VS, FS_RIBBON));
    obj.frustumCulled = false;
    obj.renderOrder = 3;
    return { obj, u, N, trace: [] };
  }

  /** Vệt sáng nằm ngang ở độ cao `y`, theo sau `target` trong `length` giây. */
  ribbon(target, { width = 1, y = 1, length = 0.35, color = GOLD, valid = null, duration = Infinity, from = null } = {}) {
    const o = this.spawn(this.ribbons, duration, { target, valid, width, y, length });
    o.trace.length = 0;
    if (from) for (let i = 1; i < 9; i++) o.trace.push([target.x + from.x * i / 8, target.z + from.z * i / 8, length * i / 10]); // vệt có sẵn sau lưng: lao ngắn vẫn thấy đà
    o.u.uColor.value.set(color);
    this.stepRibbon(o, 0);
  }

  stepRibbon(o, dt) {
    const k = this.life(o, dt, 0.06, o.length), { target: a, trace, N } = o;
    if (k === null) return true;
    for (const q of trace) q[2] += dt;
    while (trace.length > 1 && trace[trace.length - 1][2] > o.length) trace.pop();
    if (!o.out) trace.unshift([a.x, a.z, 0]);
    o.u.uFade.value = k;
    const P = o.obj.geometry.attributes.position, n = trace.length;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1) * (n - 1), j = Math.min(n - 1, Math.floor(f)), q = trace[j], w = trace[Math.min(n - 1, j + 1)], t = f - j, x = q[0] + (w[0] - q[0]) * t, z = q[1] + (w[1] - q[1]) * t;
      const u = trace[Math.max(0, j - 1)], dx = u[0] - w[0], dz = u[1] - w[1], l = Math.hypot(dx, dz) || 1, h = o.width / 2;
      P.setXYZ(i * 2, x - dz / l * h, o.y, z + dx / l * h);
      P.setXYZ(i * 2 + 1, x + dz / l * h, o.y, z - dx / l * h);
    }
    P.needsUpdate = true;
    return false;
  }

  // ---- Lấy đà riêng của bốn chiêu cận chiến: mỗi chiêu một vật, hiện ngay khung đầu
  makePoise() {
    const shield = this.makeGuard(), swords = many(this.geo.lancet, 5, 0xffd890, 1.1), m = makeMaterial(0xffb040), hammer = new THREE.Mesh(this.geo.hammer, m), bows = new THREE.Group(), us = [];
    m.userData.u.uGlow.value = 0.8;
    for (let i = 0; i < 3; i++) {
      const { mesh, u: bu } = this.flat(FS_CRESCENT, { uK: val(0.3), uSeed: val(i * 7), uCalm: NEAR });
      mesh.renderOrder = 4;
      bu.uColor.value.set(0xffb648);
      us.push(bu);
      bows.add(mesh);
    }
    const parts = { pal_smite: shield, pal_zeal: swords, pal_charge: bows, pal_hammer: hammer }, obj = new THREE.Group();
    obj.add(...Object.values(parts));
    return { obj, parts, us };
  }

  poise(target, id, { fall = 0.17, valid = null } = {}) {
    const o = this.spawn(this.poises, Infinity, { target, valid, id, fall });
    for (const k in o.parts) o.parts[k].visible = k === id;
    this.stepPoise(o, 0);
  }

  stepPoise(o, dt) {
    const k = this.life(o, dt, 0.05, 0.12), { target: a, parts, id } = o;
    if (k === null) return true;
    const q = clamp01(o.t / o.fall), e = 1 - (1 - q) ** 3, sin = Math.sin(a.yaw), cos = Math.cos(a.yaw), at = parts[id];
    o.obj.position.set(0, 0, 0);
    if (id === 'pal_zeal') { // năm thanh gươm xòe quạt sau lưng, mỗi thanh một nhát sắp chém
      for (let i = 0; i < 5; i++) {
        const g = (i - 2) * 0.46 * e, r = 1.2 + 1.35 * e, s = Math.max(0.01, k * (0.62 + 0.1 * (i % 2)));
        put(at, i, a.x + (Math.sin(g) * r - 0.35) * Math.SQRT1_2, 1.25 + Math.cos(g) * r, a.z - (Math.sin(g) * r + 0.35) * Math.SQRT1_2, 0, Math.PI / 4, Math.PI - g, s); // mũi gươm chĩa ra ngoài
      }
      at.instanceMatrix.needsUpdate = true;
      return false;
    }
    o.obj.position.set(a.x, 0, a.z);
    if (id === 'pal_smite') { // khiên thép lớn thu về tay khiên
      at.fade(1 - k * (0.35 + 0.65 * q));
      const far = 1.75 - 0.75 * e;
      at.position.set(sin * far, 1.3, cos * far);
      at.rotation.set(-0.35, a.yaw, 0.5 * (1 - e), 'YXZ');
      at.scale.setScalar(1.9 - 0.75 * e);
    } else if (id === 'pal_hammer') { // búa thánh hiện trên đầu, vừa lớn vừa ngả ra sau lấy đà
      at.position.set(-sin * 0.5 * e, 2.7 + 0.5 * e, -cos * 0.5 * e);
      at.rotation.set(0, Math.PI / 4, 0.5 + 0.9 * e);
      at.scale.setScalar(o.out ? 0.001 : 0.9 + 0.75 * e); // buông tay là búa thật bay ra thay chỗ
    } else { // ba cánh cung dồn từ sau lưng vào gót, bụi tung ngược
      at.children.forEach((m, i) => {
        const d = -(1.1 + i * 1.15) * (1.25 - 0.75 * e), s = 1.9 - 0.4 * i;
        m.position.set(sin * d, 0.35 + 0.35 * (2 - i), cos * d);
        m.rotation.y = a.yaw;
        m.scale.set(s, 1, s);
        o.us[i].uK.value = 0.12 + 0.5 * (1 - k) + 0.1 * i;
        o.us[i].uColor.value.set(0xffb648).multiplyScalar(k * (1 - 0.22 * i));
      });
      for (o.drip += dt * 70; o.drip >= 1; o.drip--) this.mote(a.x - sin * 0.6, 0.2, a.z - cos * 0.6, 0x6a5c4a, { color2: 0x1c1814, radius: 0.5, speed: 2.4, spread: 0.8, up: 1, drag: 2, size: 0.6, life: 0.6, blend: 'normal' });
    }
    return false;
  }

  // ---- Xung phong: khiên sáng dựng chắn trước mặt, hai cánh sóng rẽ sang hai bên
  makeRush() {
    const obj = new THREE.Group(), plate = this.makeGuard();
    const { mesh, u: cu } = this.flat(FS_CRESCENT, { uK: val(0.4), uSeed: val(3), uCalm: NEAR });
    plate.position.set(0, 1.05, 2.15); plate.rotation.x = -0.4; plate.scale.setScalar(1.15);
    mesh.position.set(0, 1.1, 0.9); mesh.scale.set(2.7, 1, 2.7);
    mesh.renderOrder = 4;
    cu.uColor.value.set(GOLD);
    obj.add(mesh, plate);
    return { obj, plate, cu };
  }

  rush(target, { yaw = 0, valid = null, duration = Infinity } = {}) {
    const o = this.spawn(this.rushes, duration, { target, valid });
    o.obj.rotation.y = yaw;
    this.stepRush(o, 0);
    const from = { x: -Math.sin(yaw) * 3.2, z: -Math.cos(yaw) * 3.2 };
    this.ribbon(target, { width: 2.6, y: 0.12, length: 0.6, color: 0xffa838, valid, duration, from });
    this.ribbon(target, { width: 1.3, y: 1.1, length: 0.4, color: 0xffd48a, valid, duration, from });
  }

  stepRush(o, dt) {
    const k = this.life(o, dt, 0.08, 0.1), { target: a } = o;
    if (k === null) return true;
    o.obj.position.set(a.x, 0, a.z);
    o.plate.fade(1 - k);
    o.cu.uK.value = 0.1 + 0.6 * k * (0.5 + 0.1 * Math.sin(o.t * 40));
    return false;
  }

  // ---- Vành khiên quanh người: lá chắn của lớp
  makePlates() {
    const obj = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const s = this.makeGuard(), a = (i / 4) * TAU;
      s.position.set(Math.sin(a) * 1.75, 1.25, Math.cos(a) * 1.75);
      s.rotation.set(-0.16, a, 0, 'YXZ');
      s.scale.setScalar(1.6);
      obj.add(s);
    }
    return { obj };
  }

  plates(target, { valid = null, duration = Infinity } = {}) {
    if (this.adopt(this.rings, target, { valid })) return;
    this.stepPlates(this.spawn(this.rings, duration, { target, valid, fell: false }), 0);
  }

  stepPlates(o, dt) {
    const k = this.life(o, dt, 0.25, 0.25), { target: a } = o;
    if (k === null) return true;
    // Bốn tấm giáng từ trên xuống, dộng đất rồi mới bắt đầu đi vòng.
    const q = clamp01(o.t / 0.28), drop = o.out ? 0 : (1 - q * q) * 2.6;
    o.obj.position.set(a.x, drop, a.z);
    o.obj.rotation.y = Math.max(0, o.t - 0.28) * 1.15 + 0.785;
    o.obj.scale.setScalar(o.out ? 1 + (1 - k) * 0.7 : 1);
    for (const s of o.obj.children) { s.fade(1 - k * 1.05); s.material.userData.u.uGlow.value = 1 + 3 * Math.exp(-Math.max(0, o.t - 0.28) * 5); }
    if (!o.fell && q >= 1) { o.fell = true; this.crater(a.x, a.z, { radius: 1.9, last: 7, height: 0.4 }); this.particles.emit({ x: a.x, y: 0.15, z: a.z, count: 16, color: 0x5a5046, color2: 0x1c1a17, radius: 1.6, speed: 3.4, spread: 0.9, up: 0.8, drag: 2.2, size: 0.7, life: 0.8, blend: 'normal' }); }
    return false;
  }

  // ---- Lưỡi sáng bay thẳng
  makeCrescent() {
    const { mesh, u } = this.flat(FS_CRESCENT, { uK: val(0), uSeed: val(0) });
    mesh.position.y = 0.9;
    mesh.renderOrder = 4;
    return { obj: mesh, u };
  }

  crescent(x, z, yaw, { width = 3, length = 8, duration = 0.35, color = GOLD } = {}) {
    const o = this.spawn(this.crescents, Math.max(duration, 0.05), { x, z, yaw, length, color });
    o.obj.rotation.y = yaw;
    o.obj.scale.set(width * 0.62, 1, width * 0.7);
    o.u.uColor.value.set(color); o.u.uSeed.value = Math.random() * 40;
    this.stepCrescent(o, 0);
  }

  stepCrescent(o, dt) {
    const k = o.u.uK.value = clamp01(o.t / o.dur), d = k * o.length, x = o.x + Math.sin(o.yaw) * d, z = o.z + Math.cos(o.yaw) * d;
    o.obj.position.x = x; o.obj.position.z = z;
    for (o.drip += dt * 60; o.drip >= 1; o.drip--) this.mote(x, 0.8, z, o.color, { radius: 0.9, size: 0.11 });
    return k >= 1;
  }

  // ---- Vật bay bám theo điểm `at` do chiêu dời: búa và khiên
  makeFlyer(geo, glow = 2.2, disc = 0.55) {
    const m = makeMaterial(0xffb040), obj = new THREE.Group(), body = new THREE.Mesh(geo, m), { mesh, u } = this.flat(FS_BURST, { uK: val(0.25), uSeed: val(1) });
    m.userData.u.uGlow.value = glow;
    u.uColor.value.set(GOLD).multiplyScalar(disc);
    body.position.y = 1;
    mesh.scale.set(1.2, 1, 1.2);
    obj.add(body, mesh);
    return { obj, body };
  }

  hammer(at, { valid = null, duration = Infinity } = {}) {
    this.stepHammer(this.spawn(this.hammers, duration, { target: at, valid }), 0);
    this.furrow(at, { valid });
    this.ribbon(at, { width: 1.15, y: 1.5, length: 0.3, color: 0xffc060, valid, duration });
  }

  disc(at, { valid = null, duration = Infinity } = {}) {
    this.stepDisc(this.spawn(this.discs, duration, { target: at, valid }), 0);
    this.ribbon(at, { width: 1.1, y: 1, length: 0.25, color: 0xffcf86, valid, duration });
  }

  stepHammer(o, dt) {
    const k = this.life(o, dt, 0.12, 0.18), { target: a, body } = o;
    if (k === null) return true;
    o.obj.position.set(a.x, 0.5, a.z); // bay ngang vai: đầu búa nhô trên đám quái
    body.rotation.set(Math.PI / 2 - 0.35, 0, -o.t * 11); // nghiêng về máy quay cho thấy đầu búa
    body.scale.setScalar(Math.max(0.01, k * 2.3));
    for (o.drip += dt * 34; o.drip >= 1; o.drip--) this.mote(a.x, 1, a.z, GOLD, { size: 0.16, life: 0.6, speed: 1.4, radius: 0.5 });
    return false;
  }

  stepDisc(o, dt) {
    const k = this.life(o, dt, 0.08, 0.12), { target: a, body } = o;
    if (k === null) return true;
    o.obj.position.set(a.x, 0, a.z);
    body.rotation.set(0.25, o.t * 22, 0);
    body.scale.setScalar(Math.max(0.01, k * 1.7));
    for (o.drip += dt * 80; o.drip >= 1; o.drip--) this.mote(a.x, 1, a.z, GOLD, { size: 0.2, life: 0.4 });
    return false;
  }

  // ---- Kiếm trời
  makeSword() {
    const obj = new THREE.Group(), m = makeMaterial(0xffb040), body = new THREE.Mesh(this.geo.sword, m), { mesh, u } = this.flat(FS_SIGIL, { uFade: val(0), uR: val(4.5), uSign: val(1) });
    u.uColor.value.set(GOLD);
    m.userData.u.uGlow.value = 1.7;
    body.frustumCulled = false;
    obj.add(body, mesh);
    return { obj, body, mesh, u, m };
  }

  /** Kiếm kết hình lơ lửng trong `hang` giây lấy đà, rồi giáng xuống trong `fall` giây và cắm lại `stay` giây. */
  sword(x, z, { hang = 0, fall = 0.55, stay = 5, radius = 4.5, valid = null } = {}) {
    const o = this.spawn(this.swords, hang + fall + stay, { hang, fall, valid, r: radius });
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius, 1, radius);
    o.u.uR.value = radius;
    o.body.rotation.set(0.1, 0.785, 0.07); // bản kiếm quay mặt về camera
    this.stepSword(o, 0);
  }

  stepSword(o, dt) {
    const land = o.hang + o.fall, late = o.t - land;
    if (late >= 0) o.valid = null; // đã cắm thì ngắt chiêu cũng không mất
    const k = this.life(o, dt, 0.12, 0.45), { x, z } = o.obj.position;
    if (k === null) return true;
    const f = clamp01((o.t - o.hang) / o.fall), form = clamp01(o.t / Math.max(0.05, o.hang)), jolt = late > 0 ? Math.exp(-late * 9) * Math.sin(late * 60) * 0.05 : 0;
    o.m.userData.u.uDissolve.value = late < 0 ? (1 - form) * 0.35 : 0;
    o.m.userData.u.uGlow.value = 1.7 * (late < 0 ? 0.75 + 0.6 * form : 1 + 1.6 * Math.exp(-late * 6));
    o.body.position.y = (0.9 + 1.3 * Math.sin(form * Math.PI / 2)) * (1 - f ** 3) - 0.75 * f; // nhấc lên lấy đà rồi mới giáng
    o.body.rotation.z = 0.07 + jolt;
    o.body.scale.setScalar(o.out ? Math.max(0.01, k) : 0.8 + 0.2 * form);
    o.u.uFade.value = k * (0.35 + 0.65 * f);
    for (o.drip += dt * (f < 1 ? 70 : 16); o.drip >= 1; o.drip--) this.mote(x, f < 1 ? o.body.position.y + 1 : Math.random() * 4, z, GOLD, { radius: 0.4, size: f < 1 ? 0.3 : 0.12, life: 0.7 });
    return false;
  }

  // ---- Vật giáng từ trời rồi đứng lại: nắm tay thép, cán cân, gươm nhỏ. Chạm đất đúng lúc `fall` hết.
  makeFaller(geo, color, glow) {
    const m = makeMaterial(color), obj = new THREE.Group(), body = new THREE.Mesh(geo, soften(m));
    m.userData.u.uGlow.value = glow;
    body.frustumCulled = false;
    obj.add(body);
    return { obj, body, m };
  }

  #fall(pool, at, { fall, stay, valid = null, scale = 1, from = 12, sink = 0, ease = 2, color = GOLD, yaw = Math.PI / 4, melt = 0, hold = 0.14 }) {
    const o = this.spawn(pool, fall + stay, { target: at, fall, valid, scale, from, sink, ease, color, melt, hold });
    o.obj.rotation.y = yaw; // mặt vật bày ra máy quay
    this.stepFaller(o, 0);
  }

  fist(at, { fall = 0.22, valid = null } = {}) { this.#fall(this.fists, at, { fall, valid, stay: 1.3, scale: 1.12, from: 9, sink: 0.15, color: 0x6aa0ff, melt: 0.4, hold: 0.85 }); }
  /** Cán cân hiện lơ lửng trên chỗ phán xét từ lúc lấy đà, tới hạn mới sập xuống. */
  verdict(at, { fall = 1, stay = 2.3, valid = null } = {}) { this.#fall(this.verdicts, at, { fall, stay, valid, scale: 1.15, from: 2.2, ease: 7, sink: 0.5, color: 0xffe0a0 }); }
  lancet(x, z, { fall = 0.18, stay = 1.7 } = {}) { this.#fall(this.lancets, { x, z }, { fall, stay, from: 8, sink: 0.22, color: 0xffe0a0 }); }

  stepFaller(o, dt) {
    const landed = o.t >= o.fall;
    if (landed) o.valid = null; // đã chạm đất thì ngắt chiêu cũng không biến mất
    else o.obj.position.set(o.target.x, 0, o.target.z); // đang rơi thì bám theo con mồi
    const k = this.life(o, dt, 0.18, 0.3), { x, z } = o.obj.position;
    if (k === null) return true;
    const f = clamp01(o.t / o.fall), late = o.t - o.fall, jolt = landed ? Math.exp(-late * 11) * Math.sin(late * 55) * 0.06 : 0;
    o.body.position.y = o.from * (1 - f ** o.ease) - o.sink - (1 - (o.out ? k : 1)) * 2.4 * o.scale;
    if (o.melt) { // giáng xong thì nảy lên và rã thành sáng, trả lại chỗ nhìn mục tiêu
      const q = clamp01((late - o.hold) / o.melt);
      o.m.userData.u.uDissolve.value = q;
      o.body.position.y += q * 1.1;
    }
    o.body.rotation.z = jolt;
    o.body.scale.setScalar(o.scale * (0.3 + 0.7 * k)); // hết giờ thì vừa thu lại vừa lún xuống đất
    o.m.userData.u.uGlow.value = (o.glow ??= o.m.userData.u.uGlow.value) * (1 + 1.4 * Math.exp(-Math.max(0, late) * 7) * (landed ? 1 : 0));
    for (o.drip += dt * (landed ? 10 : 60); o.drip >= 1; o.drip--) this.mote(x, landed ? 0.3 + Math.random() * 2 : o.body.position.y + 1.5, z, o.color, { radius: 0.45 * o.scale, size: landed ? 0.11 : 0.24, life: 0.5 });
    return false;
  }

  // ---- Đôi cánh Sứ Giả
  makeWings() {
    const obj = new THREE.Group(), u = { uTime: this.uTime, uOpen: val(0), uColor: { value: new THREE.Color(0xffb84a) } }, mesh = new THREE.Mesh(this.geo.wing, fxMaterial(u, VS_WING, FS_WING));
    mesh.position.set(0, 1.55, 0);
    mesh.scale.setScalar(0.74);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    obj.add(mesh);
    return { obj, u };
  }

  wings(target, { valid = null, duration = Infinity } = {}) { this.stepWings(this.spawn(this.pairs, duration, { target, valid }), 0); }

  stepWings(o, dt) {
    const k = this.life(o, dt, 0.4, 0.35), { target: a } = o;
    if (k === null) return true;
    o.u.uOpen.value = 1 - (1 - k) ** 3;
    // Đôi cánh mọc sau lưng nhưng luôn bày mặt ra máy quay, chỉ nghiêng nhẹ theo thân: nhìn hướng nào cũng đủ hai bên.
    const c = Math.SQRT1_2, yaw = Math.PI / 4;
    o.obj.position.set(a.x - Math.sin(a.yaw) * 0.2, a.y ?? 0, a.z - Math.cos(a.yaw) * 0.2);
    o.obj.rotation.y = yaw + 0.16 * Math.sin(a.yaw - yaw);
    for (o.drip += dt * 14; o.drip >= 1; o.drip--) {
      const w = (Math.random() - 0.5) * 3.4;
      this.mote(a.x + c * w, 1.4 + Math.random(), a.z - c * w, GOLD, { up: -0.4, gravity: 0.6, size: 0.12, life: 1.3 });
    }
    return false;
  }

  // ---- Vòm Cứu Rỗi
  makeDome() {
    const obj = new THREE.Group(), u = { uTime: this.uTime, uFade: val(0), uRise: val(0), uSpin: val(0.018), uColor: { value: new THREE.Color(0xffb65a) }, uCalm: CALM }, shell = new THREE.Mesh(this.geo.dome, fxMaterial(u, VS_DOME, FS_DOME));
    const inner = new THREE.Mesh(this.geo.dome, fxMaterial({ ...u, uSpin: val(-0.03), uColor: { value: new THREE.Color(0x4f6288) } }, VS_DOME, FS_DOME)), stakes = many(this.geo.lancet, 8, 0xffd890, 1.1);
    inner.renderOrder = 3;
    const { mesh, u: gu } = this.flat(FS_SIGIL, { uFade: u.uFade, uR: val(5.5), uSign: val(1) });
    gu.uColor.value.set(GOLD);
    shell.renderOrder = 4;
    obj.add(mesh, shell, inner, stakes);
    return { obj, u, gu, mesh, shell, inner, stakes };
  }

  dome(target, { radius = 5.5, valid = null, duration = Infinity } = {}) {
    const o = this.spawn(this.domes, duration, { target, valid, r: radius });
    o.mesh.scale.set(radius, 1, radius);
    o.shell.scale.set(radius, radius * 0.72, radius);
    o.inner.scale.set(radius * 0.9, radius * 0.6, radius * 0.9);
    o.gu.uR.value = radius;
    this.stepDome(o, 0);
  }

  stepDome(o, dt) {
    const k = this.life(o, dt, 0.3, 0.3), { target: a } = o;
    if (k === null) return true;
    o.u.uFade.value = k;
    o.u.uRise.value = clamp01(o.t / 0.5) * 1.05;
    for (let i = 0; i < 8; i++) { // tám gươm sáng cắm quanh chân vòm, lần lượt giáng xuống
      const g = (i + 0.5) / 8 * TAU, q = clamp01(o.t * 5 - i * 0.22);
      put(o.stakes, i, Math.sin(g) * o.r, 5 * (1 - q * q) - 0.2 - (o.out ? (1 - k) * 2.4 : 0), Math.cos(g) * o.r, 0, Math.PI / 4, 0.12 * Math.sin(i * 5), Math.max(0.01, clamp01(q * 8)) * (0.92 + 0.12 * (i % 2)));
    }
    o.stakes.instanceMatrix.needsUpdate = true;
    o.obj.position.set(a.x, 0, a.z);
    for (o.drip += dt * 16; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = o.r * Math.sqrt(Math.random()) * 0.95;
      this.mote(a.x + Math.cos(t) * d, 0.1, a.z + Math.sin(t) * d, GOLD, { up: 1.8, size: 0.11, life: 1.2 });
    }
    return false;
  }
}
