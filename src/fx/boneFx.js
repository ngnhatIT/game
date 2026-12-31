// Hiệu ứng nhánh Hài Cốt và Triệu Hồi. Chỉ hình ảnh, có pool.
import * as THREE from 'three';
import { Pool } from '../core/pool.js';
import { Effects } from './effects.js';
import { fxMaterial } from './particles.js';
import { CALM, soften } from './calm.js';
import { createComet } from './visuals.js';
import { skinMaterial, wingBones, wingSkin } from './wings.js';
import { Kit, makeMaterial, mat, ball, box, cyl, rock, surf, tube } from '../entities/models/kit.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const val = (value) => ({ value });
const SOUL = 0x2ff0a4, SOUL_DEEP = 0x0a4a36, PALE = 0xcfe8d8; // PALE: lửa của Pháp Sư Xương, trắng ngà để không lẫn với Lính Xương
const STUBS = 9, GOUGE_LIFE = 7, WICKS = 5;
const BONE = mat(0xd9caa2, 0, 0.55), OLD_BONE = mat(0xa8966e, 0, 0.7), SOCKET = mat(0x0a0c0a, 0, 1), LIT = mat(0x1c3028, 0, 0.5, 0.95);

// Decal vẽ rộng hơn tầm thật một chút để quầng ở biên không bị cắt vuông; trong shader r = 1 đúng bằng bán kính.
const MARGIN = 1.12;

// Đường thương: hai mép sáng nằm đúng bề rộng chiêu, vệt cày ở giữa nguội dần sau khi mũi thương lướt qua.
const FS_PATH = /* glsl */`
  uniform vec3 uColor; uniform float uT, uHalf, uLen, uFly, uSeed; varying vec2 vP;
  void main(){
    float s=vP.y+uLen*.5, age=uT-s/uLen*uFly;
    float n=fbm(vec2(vP.x*2.6,s*.9)+uSeed), n2=fbm(vec2(vP.x*5.,s*2.2-uT*4.)+uSeed), wide=smoothstep(1.5,3.,uHalf);
    float d=abs(vP.x)-uHalf+mix(.55,.9,wide)*fbm(vec2(s*.8,uSeed+sign(vP.x)*4.)); // mép lượn và đứt quãng, không kẻ vạch
    float on=smoothstep(0.,.02,age)*smoothstep(0.,.5,s)*smoothstep(uLen+.04,uLen-.04,s), cool=exp(-max(age,0.)*5.);
    float inside=smoothstep(.03,-.03,d), edge=exp(-pow(abs((d+.05)*16.),2.))*(.55+.7*n2)*mix(.75,.6,wide)*smoothstep(.42,.62,n);
    float gouge=smoothstep(.3,.0,abs(vP.x+(n-.5)*.7)), ember=smoothstep(.55,.85,n2)*gouge;
    float fade=smoothstep(uFly+.5,uFly+.05,uT);
    float I=edge*(.2+.75*cool)+inside*(.03+.2*n2*n2)*cool+ember*(.3+1.2*cool);
    gl_FragColor=vec4(uColor*I*on*fade*1.35, (gouge*.6+inside*(.2+.25*n))*on*fade);
  }`;

// Nền nứt dùng chung cho ngục xương và tay trồi; uRim bật vòng biên.
const FS_CRACK = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uOpen, uFade, uRim, uSeed, uHot; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x);
    vec2 q=vP*mix(2.4,3.4,uRim)+uSeed; float n=fbm(q), cr=1.-abs(fbm(q+n*.5)*2.-1.);
    float reach=smoothstep(uOpen+.02,uOpen-.25,r+(n-.5)*.4*(1.-uRim)), in1=smoothstep(1.02,.98,r);
    float crack=smoothstep(.9,.99,cr)*reach*in1*mix(1.,smoothstep(.35,.95,r),uRim);
    float pit=(1.-uRim)*smoothstep(.42,.12,r+(n-.5)*.35)*uOpen;
    float line=exp(-pow(abs((r-.985)*46.),2.))+.55*exp(-pow(abs((r-.9)*60.),2.))*step(.3,fract(a*24./6.28318+uTime*.12));
    float torn=smoothstep(.3,.62,vn(vec2(cos(a),sin(a))*5.+uSeed)); // biên đứt quãng như đất nứt, không kẻ vòng tròn
    float rim=uRim*(line*torn*.95+exp(-abs(r-.97)*11.)*.12*(.3+torn))*smoothstep(0.,.4,uOpen);
    float beat=.8+.2*sin(uTime*9.);
    float dark=mix(smoothstep(1.,.2,r+(n-.5)*.5)*.88, smoothstep(.2,1.,r)*in1*.42, uRim)*uOpen;
    gl_FragColor=vec4(uColor*(crack*(.55+.55*uHot)+rim*.85+pit*(.12+.3*uHot))*beat*uFade, dark*uFade);
  }`;

// Hố xoáy của Bão Xương: đất bị khoét thành rãnh xoắn sâu dần vào trong, mép nham nhở, chỉ vài khúc biên bắt sáng.
const FS_VORTEX = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), spin=a+uTime*2.2, b=spin-log(max(r,.05))*2.6;
    float n=fbm(vec2(cos(b),sin(b))*2.6+r*2.5), n2=fbm(vec2(cos(spin),sin(spin))*5.+3.), g=abs(fract(b*5./6.28318+n*.35)-.5)*2.;
    float edge=.985-.05*n2, in1=smoothstep(edge+.015,edge-.03,r), body=smoothstep(.14,.6,r);
    float groove=smoothstep(.42,.12,g)*body, lip=smoothstep(.1,0.,abs(g-.5))*body*(.35+n);
    float rim=smoothstep(.035,0.,abs(r-edge+.02))*smoothstep(.35,.75,n2+.12);
    float fleck=smoothstep(.7,.86,fbm(vec2(cos(b),sin(b))*9.+r*7.))*body;
    gl_FragColor=vec4((uColor*(rim*.42+groove*.1*n+fleck*.35+lip*.12)+vec3(.045,.042,.035)*lip)*in1*uFade, in1*(.2+groove*.62+.2*n)*smoothstep(.05,.3,r)*uFade);
  }`;

// Dấu đất riêng của từng chiêu gọi. `uK` chạy 0 tới 1 trong đời dấu, vP = 1 là bán kính.
const GRAVE_LIFE = 3;
// Đạo Quân: tám huyệt hình quan tài mở lần lượt đúng chỗ lính trồi lên.
const FS_GRAVES = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime, uSeed; varying vec2 vP;
  void main(){
    vec2 p=vP*5.; float r=length(vP), t=uK*${GRAVE_LIFE}., n=fbm(p*1.1+uSeed), n2=fbm(p*3.7+uSeed), sd=9., hot=0.;
    for (float i=0.;i<8.;i++){
      float b=(i<3.?i/3.:(i-3.)/5.+.1)*6.28318, d=i<3.?1.5:3.4, open=1.-pow(1.-clamp((t-i*.07)/.28,0.,1.),3.);
      vec2 u=vec2(sin(b),cos(b)), q=p-u*d, l=vec2(dot(q,vec2(u.y,-u.x)),dot(q,u));
      float e=max(abs(l.x)-(.5-.24*abs(l.y/.95-.25)),abs(l.y)-.95)+(1.-open)*.6+(n2-.5)*.16;
      if (e<sd) { sd=e; hot=exp(-max(t-i*.07,0.)*1.1); }
    }
    float pit=smoothstep(.03,-.05,sd), heap=smoothstep(.42,.08,sd)*(1.-pit), end=smoothstep(1.,.72,uK);
    float cr=1.-abs(fbm(p*.9+uSeed+n*.6)*2.-1.), crack=smoothstep(.93,.985,cr)*smoothstep(1.,.7,r+(n-.5)*.4)*smoothstep(0.,.12,uK)*(1.-pit);
    vec3 soil=mix(vec3(.02,.017,.013),vec3(.12,.1,.075),n2*n2*1.5);
    vec3 c=soil*heap+uColor*(pit*(.1+.75*hot*exp(sd*5.))+crack*.7*hot+heap*.07*hot);
    float ground=smoothstep(1.02,.55,r+(n-.5)*.5)*.42*smoothstep(0.,.1,uK);
    gl_FragColor=vec4(c,max(max(pit*.95,heap*.8),max(crack*.8,ground)))*end*smoothstep(1.1,1.02,r);
  }`;
// Golem: xương bị kéo lê từ quanh về, cày thành rãnh cong đổ vào một hố nén.
const FS_DRAG = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), n=fbm(vP*5.+uSeed), n2=fbm(vP*13.+uSeed), a=(atan(vP.y,vP.x)+r*.8+(n-.5)*.35)*17./6.28318, id=mod(floor(a),17.);
    float from=.6+.4*h21(vec2(id,uSeed)), late=.06*h21(vec2(id,3.)), go=clamp((uK-late)/.16,0.,1.), at=mix(from,.12,go*go), x=abs(fract(a)-.5+.3*(h21(vec2(id,7.))-.5))*r;
    float on=smoothstep(at-.02,at+.03,r)*smoothstep(from+.01,from-.06,r), w=.03+.035*h21(vec2(id,5.));
    float cut=smoothstep(w,w*.35,x+(n2-.5)*.03)*on, lip=smoothstep(w+.05,w,x)*on*(1.-cut);
    float hole=smoothstep(.3,.2,r+(n-.5)*.16)*smoothstep(0.,.1,uK), wall=smoothstep(.09,0.,abs(r+(n-.5)*.16-.27))*smoothstep(0.,.1,uK);
    float cool=exp(-uK*5.), end=smoothstep(1.,.65,uK), lead=exp(-max(r-at,0.)*9.);
    vec3 c=vec3(.11,.095,.07)*(lip*(.4+n2)+wall*.7*n2)+uColor*(cut*(.12+.9*lead*cool)+hole*.22*cool+wall*.3*cool);
    gl_FragColor=vec4(c,max(max(cut*.85,lip*.5),hole*.85))*end*smoothstep(1.02,.98,r);
  }`;
// Thương Xương cày đất: rãnh sâu lượn, đất lật hai bên, vết nứt rẽ ngang. vP là mét, dọc theo đường bay.
const FS_GOUGE = /* glsl */`
  uniform vec3 uColor; uniform float uK, uLen, uSeed; varying vec2 vP;
  void main(){
    float s=vP.y+uLen*.5, x=vP.x+(vn(vec2(s*.55,uSeed))-.5)*.8, n=fbm(vec2(x*2.6,s*1.2)+uSeed), n2=fbm(vec2(x*7.,s*4.5)+uSeed);
    float on=smoothstep(.3,2.2,s)*smoothstep(uLen+.1,uLen-.7,s), w=(.16+.26*vn(vec2(s*1.1,uSeed+3.)))*on+.001;
    float cut=smoothstep(w,w*.4,abs(x)+(n2-.5)*.2)*on, lip=smoothstep(w+.5,w,abs(x)+(n-.5)*.45)*on*(1.-cut);
    float cr=1.-abs(fbm(vec2(vP.x*.9,s*.7)+uSeed+n*.5)*2.-1.), crack=smoothstep(.93,.985,cr)*smoothstep(1.7,.4,abs(x))*on*(1.-cut);
    vec3 c=vec3(.17,.14,.1)*lip*(.15+1.5*n2*n2)*(x>0.?1.15:.55)+vec3(.012,.01,.008)*cut+uColor*(cut*.9*smoothstep(.4,.75,n2)+crack*.4)*exp(-uK*20.);
    gl_FragColor=vec4(c,max(max(cut*.94,lip*.78),crack*.8))*smoothstep(1.,.7,uK+(n-.5)*.2);
  }`;
// Quét Hái cày đất: hai vòng cắt lệch tâm, dày mỏng theo nhát vung, đất hất ra phía ngoài.
const FS_GASH = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vP;
  void main(){
    float n=fbm(vP*5.+uSeed), n2=fbm(vP*16.+uSeed), cut=0., lip=0.;
    for (float i=0.;i<2.;i++){
      vec2 q=vP-vec2(sin(uSeed+i*2.4),cos(uSeed+i*2.4))*.09; float a=fract(atan(q.x,q.y)/6.28318+i*.43), d=length(q)-(.84-.3*i)+a*.16+(n-.5)*.14;
      float body=pow(max(sin(a*3.1416),0.),.6)*smoothstep(.34,.55,vn(vec2(a*9.+i*5.,uSeed))+.06), w=(.05-.014*i)*body+.0005;
      cut=max(cut,smoothstep(w,w*.35,abs(d)+(n2-.5)*.02)*step(.02,body)); lip=max(lip,smoothstep(w+.075,w,d+(n-.5)*.05)*step(0.,d+w)*body); }
    lip*=1.-cut;
    vec3 c=vec3(.17,.14,.1)*lip*(.2+1.4*n2)+vec3(.012,.01,.008)*cut+uColor*cut*smoothstep(.35,.7,n2)*.9*exp(-uK*22.);
    gl_FragColor=vec4(c,max(cut*.94,lip*.75))*smoothstep(1.,.7,uK+(n-.5)*.2)*smoothstep(1.05,1.,length(vP));
  }`;
// Màn hồn dựng đứng theo mũi hái: đầu nhát đặc và cao, đuôi tơi thành sợi.
const FS_REAP = /* glsl */`
  uniform vec3 uColor; uniform float uT, uSeed, uTime; varying vec2 vUv; varying float vF;
  void main(){
    float go=1.-pow(1.-clamp(uT/.26,0.,1.),2.), lag=go*1.08-vUv.x; if (lag<0.) discard;
    float n=fbm(vec2(vUv.x*26.+uTime*2.,vUv.y*2.2)+uSeed), body=exp(-lag*3.4)*smoothstep(.42,.2,uT);
    float top=(.35+.65*exp(-lag*5.)), h=smoothstep(top,top*.35,vUv.y+(n-.5)*.55), edge=smoothstep(.12,0.,abs(vUv.y-.12-.05*n))*exp(-lag*4.);
    float s=h*smoothstep(.34,.7,n+.18)*body, I=s*.42+edge*body*1.1;
    gl_FragColor=vec4(uColor*I+vec3(.02,.05,.04)*s,min(s*.62+edge*body*.4,.85));
  }`;
// Pháp Sư Xương: năm lưỡi lửa hồn chụm vào tâm, tro cuộn theo.
const FS_WICK = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), n=fbm(vP*4.+vec2(0.,-uTime*.9)+uSeed), a=(atan(vP.y,vP.x)+r*1.5-uK*2.2)*5./6.28318, x=abs(fract(a)-.5)*r;
    float l=clamp((r-.24)/.66,0.,1.), wide=.085*pow(max(sin(3.1416*pow(l,.6)),0.),.8), flame=smoothstep(wide,wide*.3,x+(n-.5)*.09)*step(.24,r)*step(r,.95);
    float born=smoothstep(0.,.12,uK), end=smoothstep(1.,.6,uK), core=smoothstep(wide*.55,0.,x)*flame, eye=smoothstep(.07,0.,abs(r-.17))*(.5+n);
    float ash=smoothstep(1.,.35,r+(n-.5)*.7);
    gl_FragColor=vec4(uColor*(flame*.22+core*.3*n+eye*.5),max(flame*.25,ash*.6))*born*end*smoothstep(1.02,.95,r);
  }`;
// Rồng Xương: đất rách một khe dài theo hướng bay, hai mép vểnh lên.
const FS_RIFT = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime, uSeed; varying vec2 vP;
  void main(){
    vec2 p=vP*5.; float r=length(vP), n=fbm(p*1.3+uSeed), n2=fbm(p*4.+uSeed), open=1.-exp(-uK*22.), y=p.y/4.6;
    float w=1.25*open*pow(max(1.-y*y,0.),.7)*(.6+.8*vn(vec2(p.y*1.5,uSeed))), sd=abs(p.x+(vn(vec2(p.y*.9,uSeed+4.))-.5)*1.5)-w+(n2-.5)*.25;
    float inside=smoothstep(.04,-.06,sd)*step(.03,w), lip=smoothstep(.5,.05,sd)*(1.-inside)*smoothstep(1.05,.8,abs(y)), cool=exp(-uK*3.2), end=smoothstep(1.,.7,uK);
    float cr=1.-abs(fbm(p*.8+uSeed)*2.-1.), crack=smoothstep(.93,.985,cr)*smoothstep(.95,.45,r+(n-.5)*.4)*open*(1.-inside);
    vec3 c=vec3(.12,.1,.075)*lip*n2*1.5+uColor*(inside*(.03+cool*(.75*exp(sd*6.)+.16*n*n))+crack*.6*cool+lip*.1*cool);
    gl_FragColor=vec4(c,max(max(inside*.95,lip*.75),crack*.8))*end*smoothstep(1.05,.95,r);
  }`;
// Bóng rồng lướt trên đất: đầu, sống lưng thuôn và đôi cánh quạt; đơn vị mét.
const FS_OMEN = /* glsl */`
  uniform vec3 uColor; uniform float uFade, uFlap, uTime; varying vec2 vP;
  void main(){
    float x=abs(vP.x), z=vP.y, sway=sin(z*.8-uTime*5.)*.3*smoothstep(1.,-7.,z), n=fbm(vP*1.6+uTime*.6);
    float spine=smoothstep(.35,-.15,abs(vP.x-sway)-mix(.05,.62,smoothstep(-9.,-.5,z))*smoothstep(3.4,2.2,z))*step(z,3.6);
    float head=smoothstep(.3,-.2,length(vec2(x/.75,(z-3.6)/1.5))-1.), horn=smoothstep(.2,-.05,abs(x-.55-(3.-z)*.3)-.16)*smoothstep(1.4,1.9,z)*smoothstep(3.4,3.,z);
    float span=4.7*uFlap, u=clamp(x/span,0.,1.), lead=.7+1.3*sin(u*2.4), tail=mix(-2.9+2.6*u+.9*abs(sin(u*9.4)),lead,smoothstep(.62,1.,u));
    float wing=smoothstep(-.15,.3,lead-z)*smoothstep(-.15,.3,z-tail)*smoothstep(1.,.9,x/span);
    float s=max(max(spine,head),max(horn,wing*.92)), rim=s*(1.-s)*4.;
    gl_FragColor=vec4(uColor*rim*.12*n,s*.8)*uFade;
  }`;

// Vách gió: dải bụi xoắn, thưa dần lên trên để không che người và quái bên trong.
const VS_WALL = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FS_WALL = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade; varying vec2 vUv;
  void main(){
    float a=vUv.x*6.28318+uTime*3.4+vUv.y*1.6, n=fbm(vec2(cos(a),sin(a))*3.2+vec2(vUv.y*5.,-vUv.y*2.));
    float h=pow(max(1.-vUv.y,0.),1.6)*smoothstep(0.,.05,vUv.y), s=smoothstep(.5,.82,n)*h*uFade;
    gl_FragColor=vec4(uColor*s*.2+vec3(.03,.05,.045)*s, s*.4);
  }`;

// Miệng mộ dưới đất: hố sụt nham nhở có vách sâu thật (dò sáu lớp theo hướng nhìn chéo của máy quay), ngoài hố chỉ là đất nứt bị hút vào; biên đứt quãng nằm đúng bán kính.
const FS_ABYSS = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade, uOpen; varying vec2 vP;
  float mouth(vec2 q){ vec2 e=q/max(length(q),.001); return length(q)-(.36+.12*(vn(e*4.+3.)*.6+vn(e*12.)*.4))*uOpen; }
  void main(){
    float r=length(vP); if (r>1.06) discard;
    vec2 dir=vP/max(r,.001), q=vP; float m=mouth(vP), n=fbm(vP*5.), n2=fbm(vP*15.), hole=smoothstep(.01,-.01,m), left=1.;
    vec3 pit=vec3(0.);
    for (float i=1.;i<7.;i++){
      q=vP-vec2(.7071)*.052*i*uOpen; float wall=smoothstep(-.012,.012,mouth(q)+.008*i); vec2 e=q/max(length(q),.001);
      pit+=left*wall*(vec3(.15,.12,.09)*(.1+2.*pow(fbm(e*13.+vec2(i*3.7,q.y*9.)),2.))*(1.1-i*.15)+uColor*.009*i);
      left*=1.-wall; }
    float b=atan(q.y,q.x)+uTime*2.4+length(q)*9.;
    pit+=left*uColor*(.03+.5*smoothstep(.46,.8,fbm(vec2(cos(b),sin(b))*2.2+length(q)*4.-uTime*.6))*(.25+1.2*fbm(q*17.+vec2(0.,uTime)))*smoothstep(.02,.16,length(q)));
    float near=smoothstep(.3,0.,m), lip=smoothstep(.09,.0,m)*(1.-hole), cr=1.-abs(fbm(vP*4.5+n*.7)*2.-1.), crack=smoothstep(.955,.995,cr)*smoothstep(.95,.5,r)*(1.-hole);
    float drag1=smoothstep(.5,.74,fbm(vec2(vn(dir*8.)*8.,r*4.5+uTime*1.9)+dir*3.))*smoothstep(1.,.8,r)*(1.-hole); // bụi đất trôi vào hố
    float rim=smoothstep(.016,0.,abs(r-.985+.02*n2))*smoothstep(.42,.72,vn(dir*7.+uTime*.25));
    vec3 c=pit*hole+vec3(.16,.135,.1)*lip*(.3+n2*1.3)*(.75+.35*dot(dir,vec2(-.7071)))+vec3(.075,.066,.05)*drag1*(1.-lip)
      +uColor*(crack*(.08+.4*near*n2)+near*near*(1.-hole)*.1+rim*.42);
    float a=max(max(hole,lip*.85),max(max(crack*.85,drag1*.42),max(near*.55,rim*.3)));
    gl_FragColor=vec4(c,a)*uFade;
  }`;
// Màn hồn giữa hai trụ cổng.
const FS_VEIL = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade, uOpen; varying vec2 vUv;
  void main(){
    vec2 p=(vUv*2.-1.)*vec2(1.,1.); float r=length(p)/max(uOpen,.01), a=atan(p.y,p.x), b=a-uTime*2.2+r*4.;
    float n=fbm(vec2(cos(b),sin(b))*1.8+r*2.-uTime*.4), face=smoothstep(.56,.8,fbm(p*3.+vec2(0.,uTime*.8)));
    float in1=smoothstep(1.,.86,r+(n-.5)*.22), rim=in1*smoothstep(.62,.95,r+(n-.5)*.2);
    gl_FragColor=vec4(uColor*(rim*.7+.4*n*n*smoothstep(.1,.8,r)+face*.3)*in1*uFade, in1*(.85-.4*rim)*uFade);
  }`;

const FS_CURSE = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uK, uSeed; varying vec2 vP;
  float glyph(vec2 q, float id){
    vec2 g=q*vec2(3.,4.), i=floor(g), f=fract(g)-.5; float s=0.;
    if (h21(i+id*7.1)>.42) s=max(s, smoothstep(.22,.1,abs(f.x))*step(abs(f.y),.5));
    if (h21(i+id*3.7+9.)>.62) s=max(s, smoothstep(.22,.1,abs(f.y))*step(abs(f.x),.5));
    return s*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }
  float line(float x,float w){ float e=fwidth(x)+1e-4; return smoothstep(w+e,w-e*.2,abs(x)); }
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), I=0.;
    float t=a/6.28318*20.+uTime*.25, c=floor(t), n=fbm(vP*3.2+uSeed);
    I+=line(r-.79,.005)+line(r-.36,.005);
    I+=glyph(vec2((fract(t)-.18)/.64,(r-.825)/.12), mod(c,20.)+floor(uSeed))*1.15;
    for(int k=0;k<2;k++){ // hai tam giác lệch nhau quay chậm
      float b=a-uTime*.3+float(k)*1.0472, m=mod(b,2.0944)-1.0472;
      I+=line(r*cos(m)-.393,.006)*step(r,.79)*.8; }
    float u=abs(fract(a/6.28318*6.+uTime*.05)-.5)*2.; // sáu gai nhọn chĩa vào tâm
    I+=line(r-mix(.1,.34,pow(u,2.4)),.006)*.9;
    float veins=smoothstep(.9,1.,1.-abs(fbm(vP*4.-uTime*.2+uSeed)*2.-1.))*smoothstep(.95,.3,r);
    float draw=smoothstep(0.,.12,uK*4.4-fract(a/6.28318+.5)-.02); // ấn tự vẽ vòng quanh trong một phần tư đầu
    float front=exp(-pow(abs((r-min(uK*5.,1.))*15.),2.))*smoothstep(.34,.12,uK);
    float melt=smoothstep(.55,1.,uK)*1.25, keep=smoothstep(melt-.12,melt+.02,n+.12), burn=keep*smoothstep(melt+.16,melt,n+.12)*step(.001,melt);
    // Biên tầm hiện ngay từ đầu và tan sau cùng.
    float rim=(line(r-.985,.012)*1.5+exp(-abs(r-.975)*13.)*.32)*smoothstep(0.,.05,uK)*smoothstep(1.,.82,uK);
    float in1=smoothstep(1.005,.985,r), beat=.85+.15*sin(uTime*7.);
    float ink=(I*(.75+.5*n)+veins*.5+burn*.7+.1*n)*draw*keep*in1;
    gl_FragColor=vec4(uColor*(ink*1.35+rim+front*in1*.9)*beat, in1*(.16+.4*smoothstep(1.,.3,r)*draw)*keep*smoothstep(1.,.85,uK));
  }`;

// Nguyền Khuếch Đại: vũng mực tím loang theo mạch, mép xé tua, chỗ đậm chỗ nhạt. Con mắt và hàng gai là khối thật, dựng ở makeHex.
const FS_HEX = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP); vec2 d=vP/max(r,.001); float n=fbm(vP*4.+uSeed), n2=fbm(vP*11.-uTime*.25), ray=vn(d*4.+uSeed)*.55+vn(d*11.+uSeed)*.45;
    float grow=1.-exp(-uK*11.), gone=smoothstep(1.,.7,uK+(n-.5)*.25), reach=grow*(.74+.27*ray), body=smoothstep(reach,reach-.13,r+(n2-.5)*.12);
    float vein=smoothstep(.86,.985,1.-abs(fbm(vec2(vn(d*5.+uSeed)*7.,r*2.6-uTime*.35)+d*2.4)*2.-1.))*smoothstep(.12,.4,r);
    float hem=smoothstep(.17,.03,reach-r)*body*smoothstep(.42,.72,n+.15*ray), pulse=.6+.4*sin(r*9.+uTime*7.);
    vec3 c=mix(vec3(.012,.004,.022),vec3(.05,.018,.09),n)*body+uColor*(vein*.3*pulse*smoothstep(.8,.25,r)+vein*.04+hem*.12)*body; // mực đen là chính: tím sáng cả vòng là vùng báo đòn của quái
    gl_FragColor=vec4(c,body*(.6+.3*n))*gone;
  }`;
// Nhãn cầu: mống mắt ngước về phía máy quay, mí khép mở trong shader. Mặt cong tự chiếu sáng nên còn khối.
const VS_EYE = 'varying vec3 vN, vQ; void main(){ vQ=position; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FS_EYE = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime, uSeed; varying vec3 vN, vQ;
  void main(){
    float look=.2*sin(uTime*2.6+uSeed), open=smoothstep(.05,.16,uK)*(1.-smoothstep(.74,.92,uK));
    vec3 F=normalize(vec3(look,.95,.8)), X=normalize(cross(vec3(0.,1.,0.),F)), Y=cross(F,X), P=normalize(vQ); vec2 q=vec2(dot(P,X),dot(P,Y)); float z=dot(P,F), ir=length(q), ia=atan(q.y,q.x);
    float n=fbm(P.xy*4.+P.z*3.), up=max(dot(vN,normalize(vec3(.35,.85,-.2))),0.)*.7+.3;
    float slit=smoothstep(0.,.035,.1*max(1.-q.y*q.y*7.,0.)-abs(q.x)), fib=.3+.7*vn(vec2(cos(ia),sin(ia))*(6.+ir*10.)+uSeed), iris=smoothstep(.46,.42,ir)*step(0.,z);
    vec3 white=mix(vec3(.26,.18,.34),vec3(.12,.05,.2),smoothstep(.45,1.,ir))+uColor*smoothstep(.8,.97,1.-abs(n*2.-1.))*.5;
    vec3 c=mix(white*up,uColor*(fib*1.15+.7*smoothstep(.3,.42,ir)+.5*smoothstep(.2,.08,ir)),iris)*(1.-slit*iris*.97);
    c+=vec3(.9,.8,1.)*smoothstep(.07,.02,length(q-vec2(.17,.2)))*step(0.,z);
    float lid=smoothstep(-.02,.03,abs(q.y)-open*.62*sqrt(max(1.-q.x*q.x*1.25,0.))); lid=max(lid,step(z,0.));
    vec3 skin=mix(vec3(.05,.022,.075),vec3(.17,.09,.23),n)*up*(.75+.5*sin(q.y*34.+n*7.)*.4)+uColor*.5*smoothstep(.13,0.,abs(q.y)-open*.62*sqrt(max(1.-q.x*q.x*1.25,0.)))*lid*open;
    gl_FragColor=vec4(mix(c,skin,lid),1.);
  }`;

// Nguyền Suy Kiệt: đất kiệt nước ngả xám, nứt rời từng mảng, mép tan vào nền. Phiến đất vênh và rễ héo là khối thật, dựng ở makeWither.
const FS_WITHER = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP); if (r>1.05) discard; float n=fbm(vP*3.+uSeed), n2=fbm(vP*11.+uSeed); vec2 dir=vP/max(r,.001);
    vec2 q=vP*5.+uSeed+(n-.5)*2.6+(n2-.5)*.7, i=floor(q), f=fract(q); float d1=9., d2=9., id=0.;
    for (float x=-1.;x<2.;x++) for (float y=-1.;y<2.;y++) {
      vec2 g=vec2(x,y); float e=length(g+vec2(h21(i+g),h21(i+g+37.))-f);
      if (e<d1) { d2=d1; d1=e; id=h21(i+g+11.); } else if (e<d2) d2=e; }
    float grow=1.-exp(-uK*9.), edge=grow*(.72+.3*(vn(dir*5.+uSeed)*.6+vn(dir*13.+uSeed)*.4)), body=smoothstep(edge,edge-.3,r+(n2-.5)*.22);
    float wide=(.03+.15*smoothstep(.95,.1,r))*(.5+n), crack=smoothstep(wide,wide*.2,d2-d1)*body, drain=.3+.7*smoothstep(.3,1.,sin(r*13.+uTime*6.+n*5.)*.5+.5);
    float gone=smoothstep(1.,.66,uK+(n2-.5)*.3);
    vec3 mud=mix(vec3(.028,.024,.014),vec3(.1,.088,.05),id*.5+n2*.6);
    vec3 c=mud*body*(1.-crack)*(.35+.65*n)+uColor*crack*drain*smoothstep(.95,.2,r)*.95;
    gl_FragColor=vec4(c,max(body*(.38+.45*n),crack*.92))*gone;
  }`;

// Cột hồn của Đổi Hồn: sợi hồn cuộn ngược lên và thắt dần vào tâm.
const VS_SOULS = 'varying vec2 vUv; varying float vF; void main(){ vUv=uv; vF=abs(normalize(normalMatrix*normal).z); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FS_SOULS = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade; varying vec2 vUv; varying float vF;
  void main(){
    float a=vUv.x*6.28318-uTime*2.+vUv.y*4., n=fbm(vec2(cos(a),sin(a))*2.6+vec2(0.,vUv.y*2.5-uTime*2.6));
    float h=smoothstep(0.,.08,vUv.y)*pow(max(1.-vUv.y,0.),1.2), s=smoothstep(.46,.78,n)*h*uFade*smoothstep(0.,.6,vF); // mờ dần ở hai mép trụ
    gl_FragColor=vec4(uColor*s*.95, s*.55);
  }`;

// Vệt gió của Bão Xương: dải cong bám vòng xoáy, đầu dày đuôi mảnh. aOrb như của mảnh xương.
const VS_GUST = /* glsl */`
  attribute vec4 aOrb; uniform float uT, uR, uIn, uOut; varying vec2 vUv; varying float vS;
  void main(){
    float k=position.x, a=aOrb.z*6.28318-uT*(2.7+1.5*(1.-aOrb.x))+k*aOrb.w, r=aOrb.x*uR*(.35+.65*uIn)*(1.+uOut*.25+.05*k);
    float w=.34*sin(3.1416*pow(k,.45))*(.6+aOrb.x);
    vUv=vec2(k,position.y); vS=aOrb.z*37.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*(r+position.y*w*.6),.25+aOrb.y*2.2+position.y*w*.8+k*.25,sin(a)*(r+position.y*w*.6),1.);
  }`;
const FS_GUST = /* glsl */`
  uniform vec3 uColor; uniform float uFade, uT; varying vec2 vUv; varying float vS;
  void main(){
    float n=vn(vec2(vUv.x*5.+uT*3.,vUv.y*2.6+vS))*.6+vn(vec2(vUv.x*11.+uT*5.,vUv.y*7.+vS))*.4;
    float s=smoothstep(.28,.72,n+.15)*smoothstep(1.,.35,abs(vUv.y))*smoothstep(0.,.08,vUv.x)*pow(max(1.-vUv.x,0.),1.3)*uFade;
    gl_FragColor=vec4((uColor*.42+vec3(.1,.17,.15))*s,s*.35);
  }`;

// Đổi Hồn: hai dải hồn đổi chỗ, mỗi dải vòng một phía nên ghép lại thành con mắt khép kín.
const VS_TRADE = /* glsl */`
  uniform vec3 uFrom, uTo; uniform float uK, uWide; varying vec2 vUv; varying float vLane;
  vec3 path(float s, float lane){
    vec3 d=uTo-uFrom, side=normalize(vec3(-d.z,.0001,d.x)); float e=lane>0.?s:1.-s, b=sin(clamp(s,0.,1.)*3.1416);
    return uFrom+d*e+side*lane*b*uWide+vec3(0.,.9+.5*b,0.);
  }
  void main(){
    float lane=position.z, k=position.x, head=1.-pow(1.-clamp(uK*1.35,0.,1.),2.), s=clamp(head-k*.7*(1.-.6*smoothstep(.75,1.,uK)),0.,1.);
    vec3 P=path(s,lane), T=path(s+.02,lane)-path(s-.02,lane), S=normalize(cross(T,cameraPosition-P)+vec3(0.,.0001,0.));
    float w=(.62*pow(max(1.-k,0.),.8)*smoothstep(0.,.07,k)+.02)*smoothstep(1.,.8,uK);
    vUv=vec2(k,position.y); vLane=lane;
    gl_Position=projectionMatrix*viewMatrix*vec4(P+S*position.y*w,1.);
  }`;
const FS_TRADE = /* glsl */`
  uniform vec3 uColor; uniform float uK, uTime; varying vec2 vUv; varying float vLane;
  void main(){
    float n=fbm(vec2(vUv.x*5.-uTime*3.,vUv.y*1.6+vLane*7.)), y=abs(vUv.y), body=smoothstep(1.,.5,y+(n-.5)*.9*(.3+vUv.x)), core=smoothstep(.45,0.,y+vUv.x*.3)*smoothstep(.9,0.,vUv.x);
    float fade=smoothstep(1.,.78,uK)*smoothstep(1.,.75,vUv.x);
    vec3 tone=vLane>0.?uColor:mix(uColor,vec3(.75,.8,.6),.65); // dải của người màu ngọc, dải của lính màu xương
    gl_FragColor=vec4(tone*(body*(.25+.5*n)+core*.8)*fade,body*.55*fade);
  }`;

// Phần cố định của các hạt nhả liên tục; mỗi khung chỉ ghi đè số đổi.
const CHIPS = { color: 0xcabd98, color2: 0x5c5340, spread: 0.8, gravity: 13, drag: 0.8, size: 0.12, life: 0.7, blend: 'normal' };
const WISP = { count: 1, color: SOUL, color2: SOUL_DEEP, speed: 0.5, spread: 1, up: 0.5, gravity: -0.4, drag: 1, size: 0.2, life: 0.55, radius: 0.12, blend: 'add' };
const SMOKE = { count: 1, color: 0x1d4a3a, color2: 0x0a100e, speed: 0.35, spread: 1, up: 0.4, gravity: -0.3, drag: 1, size: 0.8, life: 0.9, radius: 0.12, blend: 'normal' };
const DUST = { count: 1, y: 0.25, color: 0x5a5344, color2: 0x1a1816, spread: 0.15, up: 0.9, gravity: -0.2, drag: 0.9, size: 0.7, life: 0.8, radius: 0.3, blend: 'normal' };
const SPARK = { count: 1, color: SOUL, color2: SOUL_DEEP, spread: 0.1, up: 1.1, gravity: -0.3, drag: 0.5, size: 0.1, life: 0.7, radius: 0.1, blend: 'add' };

// Mỗi đoạn GLSL đặt fR (xoay) và fT (dời) cho cả đỉnh lẫn pháp tuyến, để mảnh xoay vẫn bắt sáng đúng.
const GLSL_TOOLS = /* glsl */`
  uniform float uT;
  float fh(float n){ return fract(sin(n*91.73+3.1)*43758.55); }
  mat3 rX(float a){ float c=cos(a),s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  mat3 rY(float a){ float c=cos(a),s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  mat3 rZ(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }`;

// Vỡ: từng khúc văng quanh tâm riêng. sh là số giây từ lúc vỡ.
const GLSL_BREAK = /* glsl */`
  float id=dot(aMid,vec3(3.1,7.7,5.3))+fSeed; vec3 rnd=vec3(fh(id),fh(id+1.),fh(id+2.))*2.-1.;
  mat3 B=rX(rnd.x*sh*13.)*rZ(rnd.y*sh*11.);`;

const GLSL_SPEAR = /* glsl */`
  float sh=max(uT-uEnd,0.), fSeed=0.; ${GLSL_BREAK}
  fR=B*max(1.-sh*2.2,.001); fT=aMid-fR*aMid+(rnd*vec3(3.2,2.4,2.)+vec3(0.,1.,-1.2))*sh-vec3(0.,7.*sh*sh,0.);`;

// aOrb = (lệch ngang -1..1, vị trí dọc 0..1, ngẫu nhiên, cỡ).
const GLSL_TRAIL = /* glsl */`
  float t=max(uT-aOrb.y*uFly,0.), g=min(t,.32), born=smoothstep(0.,.03,t);
  float gone=smoothstep(uEnd-.25,uEnd,uT);
  fR=rY(aOrb.z*40.)*rX(1.57+(1.-g/.32)*9.*(aOrb.z-.5))*max(aOrb.w*born*(1.-gone),.001);
  fT=vec3(aOrb.x*uHalf*(.25+.75*g/.32), .05+max(0.,.95+1.6*g-14.5*g*g), aOrb.y*uLen);`;

// aOrb = (thứ tự, ngẫu nhiên, trễ, cỡ). Sườn nằm ngả ra ngoài rồi bật khép vào tâm.
const GLSL_CAGE = /* glsl */`
  float sh=max(uT-uEnd,0.), fSeed=aOrb.x*4.7; ${GLSL_BREAK}
  float k=clamp((uT-aOrb.z)/.2,0.,1.), shut=1.-pow(1.-k,3.)+.12*sin(k*3.1416);
  float shake=(exp(-max(uT-.3,0.)*7.)*.07+smoothstep(uEnd-.7,uEnd,uT)*.055)*sin(uT*62.+aOrb.x*2.4);
  mat3 A=rY(-aOrb.x/uCount*6.28318-1.5708)*rX((1.-shut)*-1.25+shake)*rZ((aOrb.y-.5)*.16);
  vec3 size=vec3(1.,aOrb.w,uReach); mat3 Z=mat3(size.x,0.,0., 0.,size.y,0., 0.,0.,size.z);
  mat3 L=B*max(1.-sh*1.6,.001);
  fR=A*L*Z; fT=A*(Z*aMid-L*Z*aMid+rnd*vec3(3.,2.,3.)*sh+vec3(0.,0.,-2.2*sh))-vec3(0.,7.*sh*sh,0.);
  float ang=aOrb.x/uCount*6.28318; fT+=vec3(cos(ang)*uR,-2.6*(1.-min(shut,1.)),sin(ang)*uR);`;

// aOrb = (bán kính 0..1, độ cao 0..1, pha, cỡ). Càng gần tâm quay càng nhanh.
const GLSL_STORM = /* glsl */`
  float a=aOrb.z*6.28318-uT*(1.9+1.7*(1.-aOrb.x))-uOut*1.2, rr=aOrb.x*uR*(.35+.65*uIn)*(1.+uOut*.12);
  float bob=sin(uT*2.1+aOrb.z*30.)*.18, grow=max(aOrb.w*uIn*(1.-uOut),.001);
  mat3 tumble=uUpright<.5 ? rX(uT*(3.+5.*aOrb.z)+aOrb.y*9.)*rZ(uT*4.+aOrb.z*20.) : rX(-.75+sin(uT*3.+aOrb.z*9.)*.3);
  fR=rY(1.5708-a)*tumble*grow;
  fT=vec3(cos(a)*rr, .3+aOrb.y*2.1+bob, sin(a)*rr);`;

// Xương ghép thành Golem. aOrb = (góc, chỗ nằm, trễ, cỡ): lê trên đất vào tâm rồi cuốn lên thành thân.
const GLSL_GATHER = /* glsl */`
  float t=clamp((uT-aOrb.z*.22)/.42,0.,1.), in1=t*t, up=smoothstep(.55,1.,t), a=aOrb.x*6.28318+in1*2.4;
  float rr=mix(uR*(.6+.4*aOrb.y),.45+.35*aOrb.y,in1), gone=smoothstep(.62,.95,uT);
  fR=rY(-a)*rX(1.4+up*4.*aOrb.y)*rZ(t*7.*(aOrb.y-.5))*max(aOrb.w*smoothstep(0.,.08,uT)*(1.-gone),.001);
  fT=vec3(cos(a)*rr,.12+up*(.4+2.5*aOrb.y)+abs(sin(t*9.+aOrb.x*20.))*.18*(1.-up),sin(a)*rr);`;

// Gai mi mắt và gai rìa của Nguyền Khuếch Đại. aOrb = (góc, 0 là quanh mắt còn lại là bán kính rìa, trễ, cỡ); +Z của gai quặp vào tâm.
const GLSL_LASH = /* glsl */`
  float t=max(uT-aOrb.z,0.), k=clamp(t/.16,0.,1.), up=1.-pow(1.-k,3.)+.14*sin(k*3.1416), shut=smoothstep(uEnd*.72,uEnd*.92,uT), sink=smoothstep(uEnd*.86,uEnd,uT);
  float a=aOrb.x*6.28318, rim=step(.01,aOrb.y); vec2 at=mix(vec2(cos(a)*.26,sin(a)*.2),vec2(cos(a),sin(a))*aOrb.y,rim)*uR;
  fR=rY(atan(-at.x,-at.y))*rX(mix(mix(-.45,.75,shut),.25+.35*shut,rim)+.05*sin(uT*7.+a*9.))*max(aOrb.w*up*(1.-sink*.6),.001);
  fT=vec3(at.x,-1.7*(1.-min(up,1.))-1.8*sink,at.y);`;

// Rễ héo của Nguyền Suy Kiệt: bật lên, rồi rũ gục dần từ ngọn. aOrb = (góc, bán kính 0..1, trễ, cỡ).
const GLSL_WILT = /* glsl */`
  float t=max(uT-aOrb.z,0.), k=clamp(t/.2,0.,1.), up=1.-pow(1.-k,3.), age=clamp((t-.22)/max(uEnd-.35,.1),0.,1.), a=aOrb.x*6.28318, sink=smoothstep(uEnd*.8,uEnd,uT);
  float bend=(.1+2.1*age*age)*clamp(position.y/1.6,0.,1.)+.06*sin(uT*9.+aOrb.x*40.)*(1.-age);
  fR=rY(-1.5708-a+(aOrb.w-1.)*1.6)*rX(bend)*max(aOrb.w*(1.-.35*age),.001);
  fT=vec3(cos(a)*aOrb.y*uR,-1.9*(1.-up)-1.*sink,sin(a)*aOrb.y*uR);`;
// Phiến đất khô: một mép vênh lên rồi sụp lại.
const GLSL_SLAB = /* glsl */`
  float t=max(uT-aOrb.z*.6-aOrb.y*.12,0.), k=clamp(t/.18,0.,1.), a=aOrb.x*6.28318, fall=smoothstep(uEnd*.55,uEnd,uT);
  float tip=(.42+.35*fract(aOrb.w*7.))*sin(k*1.5708)*(1.-fall*.8);
  fR=rY(-1.5708-a)*rX(-tip)*rY(aOrb.w*31.)*max(aOrb.w*k,.001);
  fT=vec3(cos(a)*aOrb.y*uR,.02+.2*sin(k*3.1416)-.34*fall,sin(a)*aOrb.y*uR);`;

// Gán tâm của từng khúc cho mọi đỉnh trong khúc, để shader bẻ hình thành mảnh.
function breakable(geo, axis, step) {
  const p = geo.attributes.position, mid = new Float32Array(p.count * 3), sums = new Map();
  const keys = [];
  for (let i = 0; i < p.count; i += 3) {
    const key = Math.floor((p.getComponent(i, axis) + p.getComponent(i + 1, axis) + p.getComponent(i + 2, axis)) / 3 / step);
    if (!sums.has(key)) sums.set(key, [0, 0, 0, 0]);
    const s = sums.get(key);
    for (let j = i; j < i + 3; j++) { s[0] += p.getX(j); s[1] += p.getY(j); s[2] += p.getZ(j); s[3]++; }
    keys.push(key);
  }
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(keys[Math.floor(i / 3)]);
    for (let c = 0; c < 3; c++) mid[i * 3 + c] = s[c] / s[3];
  }
  return geo.setAttribute('aMid', new THREE.BufferAttribute(mid, 3));
}

// Mũi thương: ba sợi xương bện quanh lõi sáng, mũi ở gốc tọa độ, chĩa về +Z, đường kính khoảng 0,6.
function spearGeo() {
  const k = new Kit();
  k.add(tube([[0, 0, -2.9], [0, 0, -1.6], [0, 0, -0.5]], [0.02, 0.09, 0.03], 6), LIT);
  for (let s = 0; s < 3; s++) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, a = (s / 3) * TAU + t * 8.5, r = 0.05 + 0.17 * Math.sin(Math.PI * Math.min(1, t * 1.12 + 0.04)) * (1 - t * 0.35);
      pts.push([Math.cos(a) * r, Math.sin(a) * r, -3.1 + t * 2.5]);
    }
    k.add(tube(pts, [0.012, 0.06, 0.085, 0.09, 0.05], 6, 34), s ? BONE : OLD_BONE);
  }
  k.add(tube([[0, 0, -0.95], [0.02, 0, -0.6], [0, 0.01, 0]], [0.1, 0.135, 0.002], 6), BONE, [0, 0, 0], [0, 0, 0], 1, true);
  for (let i = 0; i < 7; i++) { // ngạnh quặp về sau
    const z = -0.7 - i * 0.29, a = i * 2.1, c = Math.cos(a), s = Math.sin(a), l = 0.36 - i * 0.02;
    k.add(tube([[c * 0.1, s * 0.1, z], [c * (0.1 + l * 0.6), s * (0.1 + l * 0.6), z - 0.12], [c * (0.08 + l * 0.75), s * (0.08 + l * 0.75), z - 0.42]], [0.055, 0.04, 0.002], 5), BONE);
  }
  return breakable(k.build(), 2, 0.34);
}

// Sườn dựng ở gốc, bụng phình ra ngoài (-Z), ngọn móc vào tâm (+Z).
function ribGeo() {
  const k = new Kit();
  k.add(tube([[0, -0.3, 0.1], [0, 0.35, -0.1], [0, 1.1, -0.16], [0, 1.75, 0.12], [0, 2.15, 0.62], [0, 2.2, 1.15]], [0.15, 0.125, 0.115, 0.1, 0.07, 0.004], 7, 18), BONE);
  k.add(ball(0.19, 8, 6), OLD_BONE, [0, 0.02, 0.04], [0, 0, 0], [1, 0.75, 1]);
  k.add(tube([[0, 0.95, -0.18], [0.03, 1.12, -0.38], [0, 1.42, -0.5]], [0.065, 0.045, 0.002], 5), OLD_BONE);
  k.add(tube([[0, 0.5, 0], [0, 1.1, -0.06], [0, 1.65, 0.16]], [0.005, 0.05, 0.005], 5), LIT, [0, 0, 0.085]);
  return breakable(k.build(), 1, 0.42);
}

function chipGeo() {
  const k = new Kit();
  k.add(tube([[0, -0.24, 0], [0.03, 0, 0.02], [0, 0.24, 0]], [0.055, 0.034, 0.05], 5, 6), BONE, [0, 0, 0], [0, 0, 0], 1, true);
  for (const s of [-1, 1]) k.add(ball(0.055, 6, 4), OLD_BONE, [s * 0.035, 0.25, 0]);
  return k.build();
}

// Đầu lâu nhìn về +Z, cao chừng 0,6.
function skullGeo() {
  const k = new Kit();
  k.add(ball(0.27, 16, 12), BONE, [0, 0.1, -0.04], [0, 0, 0], [0.92, 0.95, 1.12]);
  k.add(box(0.3, 0.17, 0.2), BONE, [0, -0.1, 0.13], [-0.1, 0, 0]);
  for (const s of [-1, 1]) {
    k.add(ball(0.085, 10, 8), SOCKET, [s * 0.105, 0.05, 0.205], [0, s * 0.3, s * -0.2], [1, 0.95, 0.7]);
    k.add(ball(0.042, 8, 6), LIT, [s * 0.105, 0.05, 0.262]);
    k.add(tube([[s * 0.03, 0.14, 0.245], [s * 0.11, 0.155, 0.25], [s * 0.2, 0.1, 0.17]], [0.02, 0.034, 0.02], 5), OLD_BONE);
    k.add(tube([[s * 0.1, -0.07, 0.22], [s * 0.2, -0.04, 0.12], [s * 0.22, 0, -0.05]], [0.035, 0.035, 0.02], 5), BONE);
    k.add(tube([[s * 0.2, -0.05, -0.02], [s * 0.17, -0.27, 0.04], [s * 0.06, -0.33, 0.22]], [0.03, 0.045, 0.045], 5), OLD_BONE);
  }
  k.add(ball(0.04, 6, 5), SOCKET, [0, -0.045, 0.245], [0, 0, 0], [0.7, 1.1, 0.5]);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.042;
    k.add(box(0.032, 0.07, 0.03), BONE, [x, -0.2, 0.225 - x * x * 2]);
    k.add(box(0.03, 0.055, 0.03), OLD_BONE, [x, -0.3, 0.235 - x * x * 2]);
  }
  return k.build();
}

// Cẳng tay xương dựng đứng, các ngón xòe rồi quặp về +Z.
function handGeo() {
  const k = new Kit();
  k.add(tube([[-0.05, -0.5, 0], [-0.07, 0, 0.02], [-0.045, 0.42, 0]], [0.055, 0.035, 0.05], 6), BONE);
  k.add(tube([[0.055, -0.5, 0], [0.075, 0, -0.02], [0.045, 0.42, 0]], [0.045, 0.03, 0.045], 6), OLD_BONE);
  // Lòng bàn tay là năm xương bàn xòe quạt; mỗi ngón gập hai khớp, có mấu khớp to.
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, f = thumb ? 2.3 : i - 1.5, l = thumb ? 0.7 : 1 - Math.abs(i - 1.4) * 0.1;
    const base = [f * 0.03, 0.44, 0], knee = [f * 0.1, thumb ? 0.55 : 0.68, 0.01], mid = [f * 0.145, knee[1] + 0.2 * l, 0.07], tip = [f * 0.15, mid[1] - 0.02, 0.07 + 0.24 * l];
    k.add(tube([base, knee], [0.03, 0.022, 0.034], 5, 4), OLD_BONE);
    k.add(tube([knee, mid], [0.036, 0.024, 0.036], 5, 4), BONE);
    k.add(tube([mid, tip], [0.034, 0.024, 0.002], 5, 4), BONE);
    for (const q of [knee, mid]) k.add(ball(0.045, 6, 5), BONE, q);
  }
  return k.build();
}

// Đầu rồng nhìn về +Z, dài chừng 2,2; gáy ở gốc tọa độ.
function wyrmGeo() {
  const k = new Kit();
  k.add(ball(0.5, 14, 10), BONE, [0, 0.1, 0.1], [0, 0, 0], [0.9, 0.75, 1.15]);
  k.add(tube([[0, 0.16, 0.3], [0, 0.12, 0.95], [0, -0.02, 1.75]], [0.4, 0.27, 0.15], 8, 10), BONE, [0, 0, 0], [0, 0, 0], [1, 0.72, 1]);
  k.add(tube([[0, -0.3, 0.1], [0, -0.62, 0.85], [0, -0.72, 1.55]], [0.28, 0.17, 0.09], 7, 8), OLD_BONE, [0, 0, 0], [0, 0, 0], [1.15, 1, 1]);
  k.add(ball(0.2, 8, 6), LIT, [0, -0.2, 0.75], [0, 0, 0], [1, 0.8, 2.4]); // lửa hồn trong họng
  for (const s of [-1, 1]) {
    k.add(ball(0.15, 9, 7), SOCKET, [s * 0.31, 0.22, 0.5], [0, 0, 0], [0.7, 0.9, 1.1]);
    k.add(ball(0.085, 8, 6), LIT, [s * 0.38, 0.23, 0.55]);
    k.add(tube([[s * 0.3, 0.32, 0], [s * 0.6, 0.72, -0.55], [s * 0.72, 0.85, -1.3], [s * 0.6, 1.2, -2]], [0.17, 0.14, 0.09, 0.004], 7, 14), OLD_BONE);
    k.add(tube([[s * 0.4, 0.02, 0], [s * 0.78, 0.05, -0.4], [s * 0.95, 0.2, -0.95]], [0.12, 0.08, 0.004], 6, 8), BONE);
    k.add(tube([[s * 0.2, 0.4, 0.55], [s * 0.36, 0.38, 0.5], [s * 0.44, 0.2, 0.2]], [0.05, 0.09, 0.05], 5, 6), OLD_BONE);
    for (let i = 0; i < 6; i++) {
      const z = 0.7 + i * 0.18, w = 0.27 - i * 0.028;
      k.add(tube([[s * w, 0, z], [s * w * 1.05, -0.14, z + 0.02], [s * w * 0.95, -0.3 + i * 0.015, z + 0.05]], [0.045, 0.035, 0.002], 5, 4), BONE);
      k.add(tube([[s * w * 0.8, -0.6, z], [s * w * 0.85, -0.42, z + 0.03]], [0.04, 0.002], 5, 3), BONE);
    }
  }
  return k.build();
}

// Một đốt sống có gai lưng và đôi sườn ôm xuống, dọc theo Z.
function segmentGeo() {
  const k = new Kit();
  k.add(ball(0.24, 8, 6), BONE, [0, 0, 0], [0, 0, 0], [1, 0.9, 1.25]);
  k.add(tube([[0, 0.1, 0.1], [0, 0.5, -0.05], [0, 0.85, -0.4]], [0.12, 0.08, 0.003], 5, 6), OLD_BONE);
  k.add(ball(0.12, 6, 5), LIT, [0, 0, 0.27]);
  for (const s of [-1, 1]) k.add(tube([[s * 0.12, 0, 0], [s * 0.72, -0.08, -0.06], [s * 0.88, -0.65, -0.14], [s * 0.42, -1.12, -0.1]], [0.09, 0.075, 0.06, 0.004], 6, 12), BONE);
  return k.build();
}

// Cổng Mộ: hai ngà lớn chụm đầu, sọ đính ở đỉnh, gai cắm dọc lưng ngà.
function archGeo() {
  const k = new Kit();
  for (const s of [-1, 1]) {
    k.add(tube([[s * 2, -0.4, 0], [s * 2.45, 1.4, 0], [s * 2.2, 3.1, 0], [s * 1.3, 4.4, 0], [s * 0.35, 4.75, 0]], [0.42, 0.36, 0.3, 0.22, 0.12], 9, 24), BONE);
    k.add(tube([[s * 2.5, -0.3, -0.35], [s * 3.05, 1, -0.3], [s * 2.95, 2.3, -0.1], [s * 2.5, 3.2, 0]], [0.24, 0.2, 0.13, 0.004], 7, 16), OLD_BONE);
    for (let i = 0; i < 6; i++) {
      const y = 0.7 + i * 0.62, x = [2.42, 2.55, 2.5, 2.35, 2, 1.5][i];
      k.add(tube([[s * x, y, 0], [s * (x + 0.45), y + 0.22, 0.05], [s * (x + 0.72), y + 0.62, 0]], [0.13, 0.09, 0.003], 5, 6), i % 2 ? OLD_BONE : BONE);
      k.add(ball(0.07, 6, 5), LIT, [s * (x - 0.3), y, 0.16]);
    }
    k.add(ball(0.5, 8, 6), OLD_BONE, [s * 2.05, 0, 0.05], [0, 0, 0], [1.2, 0.6, 1.2]);
  }
  return k.build();
}

// Ngai: lưng xòe chín ngà nhọn, hai tay vịn là sọ, sọ chúa đính giữa lưng, mặt nhìn về +Z.
const AGED = mat(0x8f8160, 0, 0.6), WORN = mat(0x5e5238, 0, 0.75); // sẫm hơn xương thường: khối lớn đứng yên không được lấn át trận đánh
function throneGeo() {
  const k = new Kit();
  k.add(box(1.25, 0.24, 1.05), WORN, [0, 0.8, 0.05], [0.04, 0, 0]);
  for (let i = 0; i < 5; i++) k.add(tube([[-0.6 + i * 0.3, 0.94, -0.45], [-0.6 + i * 0.3, 0.98, 0.1], [-0.6 + i * 0.3, 0.86, 0.62], [-0.58 + i * 0.29, 0.5, 0.66]], [0.09, 0.1, 0.09, 0.03], 6, 10), i % 2 ? WORN : AGED);
  for (let i = 0; i < 9; i++) {
    const f = (i - 4) / 4, tall = 3.7 - Math.abs(f) * 1.3 - (i % 2) * 0.35;
    k.add(tube([[f * 0.42, 0.7, -0.45], [f * 0.72, 1.5, -0.62], [f * 1.02, tall * 0.8, -0.72], [f * 1.45, tall, -0.55]], [0.13, 0.13, 0.085, 0.003], 7, 14), i % 2 ? WORN : AGED);
  }
  for (const y of [1.25, 1.6]) k.add(tube([[-0.72, y + 0.1, -0.62], [0, y - 0.05, -0.42], [0.72, y + 0.1, -0.62]], [0.05, 0.085, 0.05], 6, 10), AGED);
  for (const s of [-1, 1]) {
    k.add(tube([[s * 0.62, 1.05, -0.5], [s * 0.78, 1.35, -0.05], [s * 0.72, 1.32, 0.55]], [0.1, 0.09, 0.11], 7, 10), AGED);
    k.add(tube([[s * 0.72, 1.3, 0.5], [s * 0.82, 0.7, 0.62], [s * 0.95, -0.25, 0.75]], [0.09, 0.1, 0.15], 7, 10), AGED);
    k.add(tube([[s * 0.55, 0.8, -0.45], [s * 0.75, 0.3, -0.6], [s * 1.05, -0.25, -0.75]], [0.12, 0.11, 0.16], 7, 10), WORN);
    k.add(ball(0.2, 10, 8), AGED, [s * 0.72, 1.46, 0.6], [0, 0, 0], [0.9, 0.95, 1.05]);
    for (const e of [-1, 1]) k.add(ball(0.055, 6, 5), LIT, [s * 0.72 + e * 0.08, 1.48, 0.78]);
  }
  k.add(ball(0.12, 8, 6), LIT, [0, 1.42, -0.38]);
  return k.build();
}

// Dấu trên thân quái. Bán kính 1 là sát hông quái, gốc ở chân; đinh cắm quanh ngực, gông đè ngang vai.
const HEX_NAIL = mat(0x5a3a86, 0.3, 0.4), HEX_HORN = mat(0x2a2036, 0.15, 0.6), HEX_LIT = mat(0x7a3cff, 0, 0.4, 0.95), YOKE = mat(0x59563a, 0, 0.9), YOKE_DARK = mat(0x2c2b1e, 0.2, 0.8), ROT_LIT = mat(0x4a5a14, 0, 0.6, 0.85);
function nailGeo() {
  const k = new Kit();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3, c = Math.cos(a), s = Math.sin(a), y = 1.12 + 0.12 * (i % 2);
    k.add(tube([[c * 1.5, y + 0.55, s * 1.5], [c * 0.95, y + 0.25, s * 0.95], [c * 0.4, y - 0.08, s * 0.4]], [0.12, 0.1, 0.015], 5, 5), HEX_NAIL);
    k.add(ball(0.17, 7, 5), HEX_LIT, [c * 1.54, y + 0.57, s * 1.54]);
  }
  return k.build();
}
function yokeGeo() {
  const k = new Kit();
  k.add(box(3, 0.34, 0.42), YOKE, [0, 1.5, 0], [0, 0, 0.06], 1, true);
  for (const s of [-1, 1]) {
    k.add(box(0.2, 0.46, 0.54), YOKE_DARK, [s * 0.95, 1.5 + s * 0.05, 0], [0, 0, 0.06], 1, true);
    k.add(box(0.1, 0.1, 0.46), ROT_LIT, [s * 0.5, 1.51, 0]);
    for (let i = 0; i < 5; i++) k.add(box(i % 2 ? 0.08 : 0.2, 0.26, i % 2 ? 0.2 : 0.08), YOKE_DARK, [s * 1.38, 1.22 - i * 0.21, 0]);
    k.add(ball(0.3, 7, 5), YOKE, [s * 1.38, 0.18, 0], [0, 0, 0], 1, true);
  }
  return k.build();
}
// Gai mi: gốc bè, thân cong quặp về +Z, sống lưng cháy tím.
function lashGeo() {
  const k = new Kit();
  k.add(tube([[0, -0.4, -0.05], [0, 0.5, -0.22], [0, 1.15, -0.05], [0, 1.55, 0.42]], [0.17, 0.14, 0.085, 0.003], 6, 12), HEX_HORN);
  k.add(tube([[0, 0, 0.1], [0, 0.6, -0.06], [0, 1.1, 0.06], [0, 1.4, 0.3]], [0.01, 0.04, 0.03, 0.002], 5, 10), HEX_LIT);
  k.add(tube([[0.03, 0.35, -0.3], [0.05, 0.62, -0.5], [0.03, 0.98, -0.56]], [0.07, 0.05, 0.002], 5, 5), HEX_HORN);
  return k.build();
}
// Rễ khô như bàn tay già: thân vặn, ba nhánh quặp, vài mụn mủ còn rỉ.
const HUSK = mat(0x4d4430, 0, 0.95), HUSK_DARK = mat(0x2a2418, 0, 1), CLOD = mat(0x3d3728, 0, 1);
function rootGeo() {
  const k = new Kit();
  k.add(tube([[0, -0.4, 0], [0.09, 0.35, -0.06], [-0.07, 0.85, 0.02], [0.04, 1.3, 0.1], [0, 1.65, 0.36]], [0.17, 0.12, 0.095, 0.06, 0.004], 6, 14), HUSK);
  for (const [y, s, l] of [[0.62, 1, 0.62], [0.86, -1, 0.72], [1.14, 1, 0.45]]) k.add(tube([[0, y, 0], [s * l * 0.5, y + 0.3, 0.02], [s * l * 0.72, y + 0.62, 0.18], [s * l * 0.5, y + 0.78, 0.4]], [0.075, 0.055, 0.035, 0.003], 5, 8), s > 0 ? HUSK_DARK : HUSK);
  for (const [x, y, r] of [[0.1, 0.42, 0.075], [-0.12, 0.9, 0.06], [0.06, 1.22, 0.05]]) k.add(ball(r, 7, 5), ROT_LIT, [x, y, 0.09]);
  for (const s of [-1, 1]) k.add(tube([[0, 0, 0], [s * 0.3, 0.08, 0.1], [s * 0.62, -0.12, 0.05]], [0.1, 0.07, 0.01], 5, 5), HUSK_DARK);
  return k.build();
}
function clodGeo() {
  const k = new Kit();
  k.add(rock(0.6), CLOD, [0, 0, 0.3], [0, 0, 0], [1.15, 0.2, 0.85], true);
  return k.build();
}
const LASHES = 13, THORNS = 15, ROOTS = 22, CLODS = 26;
const BRANDS = 48; // shortcut: mỗi lời nguyền vẽ tối đa 48 dấu, bầy quái đông hơn thế trong một vòng thì tăng số này

// Bia mộ mẻ góc, mặt khắc nhìn về +Z.
const STONE = mat(0x4b5450, 0, 0.95), MOSS = mat(0x2c3d30, 0, 1);
function tombGeo() {
  const k = new Kit();
  k.add(box(0.74, 0.95, 0.17), STONE, [0, 0.4, 0], [0, 0, 0], 1, true);
  k.add(cyl(0.37, 0.37, 0.17, 12), STONE, [0, 0.87, 0], [Math.PI / 2, 0, 0], 1, true);
  k.add(box(0.96, 0.18, 0.36), MOSS, [0, 0.04, 0], [0, 0, 0.04], 1, true);
  k.add(rock(0.16), MOSS, [0.3, 1.02, 0], [0.4, 0.3, 0], [1.2, 0.8, 0.9], true);
  k.add(box(0.06, 0.5, 0.03), LIT, [0, 0.72, 0.085]);
  k.add(box(0.3, 0.06, 0.03), LIT, [0, 0.84, 0.085]);
  for (const y of [0.34, 0.24]) k.add(box(0.36, 0.025, 0.02), LIT, [0, y, 0.085]);
  return k.build();
}

// Cọc máu: ba ngạnh xoắn quanh một mũi, gốc nằm ở mặt đất.
const CLOT = mat(0x8a1014, 0, 0.32), GLOW_CLOT = mat(0x2a0406, 0, 0.4, 0.9);
function stakeGeo() {
  const k = new Kit();
  k.add(tube([[0, -0.4, 0], [0.05, 0.9, 0.04], [-0.03, 1.9, 0.02], [0.04, 2.8, 0]], [0.2, 0.17, 0.1, 0.002], 7, 14), CLOT, [0, 0, 0], [0, 0, 0], 1, true);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.2, y = 0.35 + i * 0.3, c = Math.cos(a), s = Math.sin(a);
    k.add(tube([[c * 0.1, y, s * 0.1], [c * 0.38, y + 0.22, s * 0.38], [c * 0.46, y + 0.6, s * 0.46]], [0.075, 0.055, 0.002], 5, 6), i % 2 ? OLD_BONE : CLOT);
  }
  k.add(tube([[0.13, 0, 0.08], [0.1, 1, 0.1], [0.02, 2.1, 0.04]], [0.06, 0.05, 0.002], 5, 8), GLOW_CLOT);
  return k.build();
}

const SPINE = 24, SPINE_GAP = 0.56, SPINE_WING = 6; // số đốt, khoảng cách, đốt mang cánh
const WYRM_Y = 2.3;   // độ cao khi lướt
const WYRM_OUT = 0.8; // bay quá đích rồi tan
const SHARDS = 30;    // mảnh rơi dọc đường thương
const RIBS = 40;
const RIBS_PER_M = 5; // khe giữa hai sườn khoảng 1,25 m
const STORM = 110;
const STORM_SKULLS = 7;
const GUSTS = 16;     // vệt gió giữa đám xương
const GATHER = 60;
const STONE_STAND = 2.2; // bia đứng tới lúc này rồi tụt xuống
const OUT = 0.24;     // tắt trong 0,3 giây kể cả khung hình cuối

export class BoneFx {
  constructor(scene, particles) {
    Object.assign(this, { scene, particles, uTime: val(0), p: { x: 0, y: 0, z: 0, dir: [0, 1, 0] }, kinds: [] });
    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make.call(this); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = step;
      // Tạo sẵn để renderer.compile() biên dịch hết shader trước khi vào trận.
      for (let i = 0; i < n; i++) pool.acquire();
      while (pool.active.length) pool.release(pool.active[0]);
      this.kinds.push(pool);
      return pool;
    };
    const shard = chipGeo(), skull = this.skullGeo = skullGeo(), rnd = Math.random;
    this.spearGeo = spearGeo();
    // Tỉ lệ vàng rải đều cả đường dù thương ngắn chỉ vẽ vài mảnh đầu.
    this.trailGeo = this.scatter(shard, SHARDS, (i) => [rnd() * 2 - 1, (i * 0.618 + 0.5) % 1, rnd(), 0.55 + rnd() * 0.6]);
    this.cageGeo = this.scatter(ribGeo(), RIBS, (i) => [i, rnd(), rnd() * 0.09, 0.88 + rnd() * 0.24]);
    this.stormGeo = this.scatter(shard, STORM, (i) => [0.3 + 0.68 * Math.sqrt((i + 0.5) / STORM), rnd() ** 1.4, rnd(), 0.75 + rnd() * 0.85]);
    this.stormSkullGeo = this.scatter(skull, STORM_SKULLS, (i) => [0.5 + 0.42 * ((i * 0.618) % 1), 0.2 + 0.6 * rnd(), i / STORM_SKULLS, 0.85 + rnd() * 0.25]);
    this.wallGeo = new THREE.CylinderGeometry(0.94, 1, 2.6, 64, 1, true).translate(0, 1.3, 0);
    this.handGeo = handGeo();
    this.spears = kind(8, this.makeSpear, this.stepSpear);
    this.cages = kind(2, this.makeCage, this.stepCage);
    this.spirits = kind(3, this.makeSpirit, this.stepSpirit);
    this.cyclones = kind(1, this.makeCyclone, this.stepCyclone);
    this.graves = kind(12, this.makeGrave, this.stepGrave);
    this.curses = kind(3, this.makeCurse, this.stepCurse);
    this.hexes = kind(1, this.makeHex, this.stepHex);
    this.withers = kind(1, this.makeWither, this.stepWither);
    this.trades = kind(1, this.makeTrade, this.stepTrade);
    this.marks = Object.fromEntries(Object.entries({ graves: FS_GRAVES, wick: FS_WICK, rift: FS_RIFT }).map(([name, fs]) => [name, kind(1, () => this.makeCurse(fs), this.stepMark)]));
    this.gathers = kind(1, this.makeGather, this.stepGather);
    this.brands = { amplify: this.makeBrand(nailGeo(), 0x8a3cff), decrepify: this.makeBrand(yokeGeo(), 0x9acc20) };
    this.wyrms = kind(2, this.makeWyrm, this.stepWyrm); // Lượn Về: con sau hiện khi con trước còn đang tan
    this.gates = kind(1, this.makeGate, this.stepGate);
    this.thrones = kind(1, this.makeThrone, this.stepThrone);
    this.passages = kind(2, this.makePassage, this.stepPassage);
    this.stakes = kind(5, this.makeStake, this.stepStake);
    this.gouges = kind(3, this.makeGouge, this.stepGouge);
    this.reaps = kind(2, this.makeReap, this.stepReap);
    this.seances = kind(2, this.makeSeance, this.stepSeance);
  }

  // Dùng chung vòng đời pool của Effects: cùng dạng `kinds`, `uTime`.
  spawn(pool, duration) { return Effects.prototype.spawn.call(this, pool, duration); }
  update(dt, time) {
    Effects.prototype.update.call(this, dt, time);
    for (const b of Object.values(this.brands)) this.stepBrand(b, dt);
  }
  clear() {
    for (const pool of this.kinds) for (const o of pool.active) o.target = o.to = o.valid = null;
    Effects.prototype.clear.call(this);
    for (const { mesh, list } of Object.values(this.brands)) { list.length = 0; mesh.visible = false; }
  }

  flat(fs, extra) {
    const f = Effects.prototype.flat.call(this, fs, extra);
    f.u.uColor.value.set(SOUL);
    return f;
  }

  scatter(geo, n, fill) {
    const data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) data.set(fill(i), i * 4);
    return geo.clone().setAttribute('aOrb', new THREE.InstancedBufferAttribute(data, 4));
  }

  // Vật liệu xương có thêm đoạn chuyển động riêng; `u` là uniform của đoạn đó.
  boneMaterial(key, decl, code, u) {
    const m = makeMaterial(SOUL), base = m.onBeforeCompile;
    Object.assign(m.userData.u, u, { uTime: this.uTime });
    m.onBeforeCompile = function bone(shader) {
      base.call(this, shader);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${GLSL_TOOLS}\n${decl}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nmat3 fR=mat3(1.); vec3 fT=vec3(0.);\n{ ${code} }\nobjectNormal=fR*objectNormal;`)
        .replace('vPbr = aPbr; vObj = position;', 'vPbr = aPbr; vObj = position; transformed = fR*transformed+fT;');
    };
    // Mọi hàm bone() giống chữ nhau nên three sẽ dùng nhầm chung một program nếu không có khóa riêng.
    m.customProgramCacheKey = () => `bone-${key}`;
    return soften(m);
  }

  swarm(geo, n, material) {
    const mesh = new THREE.InstancedMesh(geo, material, n);
    mesh.frustumCulled = false;
    return mesh;
  }

  comet(size, len) {
    const c = createComet();
    c.u.uTime = c.mesh.material.uniforms.uTime = this.uTime;
    c.u.uSize.value = size; c.u.uLen.value = len;
    return c;
  }

  // ---- Thương Xương: bay hết `length` trong `duration`, rồi vỡ; mảnh vụn nằm lại một nhịp
  makeSpear() {
    const obj = new THREE.Group(), u = { uT: val(0), uFly: val(1), uHalf: val(0.7), uLen: val(13) };
    const end = val(1);
    const path = this.flat(FS_PATH, { uT: u.uT, uHalf: u.uHalf, uLen: u.uLen, uFly: u.uFly, uSeed: val(0) });
    const body = new THREE.Mesh(this.spearGeo, this.boneMaterial('spear', 'attribute vec3 aMid; uniform float uEnd;', GLSL_SPEAR, { uT: u.uT, uEnd: u.uFly }));
    body.frustumCulled = false;
    body.material.userData.u.uGlow.value = 1.3;
    const shards = this.swarm(this.trailGeo, SHARDS, this.boneMaterial('trail', 'attribute vec4 aOrb; uniform float uEnd, uFly, uHalf, uLen;', GLSL_TRAIL, { uT: u.uT, uEnd: end, uFly: u.uFly, uHalf: u.uHalf, uLen: u.uLen }));
    const comet = this.comet(0.3, 8);
    obj.add(path.mesh, body, shards, comet.mesh);
    return { obj, path, body, shards, comet, u, end, size: 1, drip: 0 };
  }

  spear(x, z, yaw, { length = 13, width = 1.4, duration = 0.4 } = {}) {
    const o = this.spawn(this.spears, duration), { u, path } = o, half = width / 2;
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    o.size = width / 1.05; o.drip = 0;
    u.uFly.value = duration; o.end.value = duration + 0.75; u.uHalf.value = half; u.uLen.value = length;
    path.u.uExt.value.set(half + 0.5, length / 2 + 0.3);
    path.mesh.scale.set(half + 0.5, 1, length / 2 + 0.3);
    path.mesh.position.z = length / 2;
    path.u.uSeed.value = Math.random() * 50;
    o.shards.count = Math.min(SHARDS, Math.ceil(length * 2.3));
    o.comet.u.uDir.value.set(Math.sin(yaw), 0, Math.cos(yaw));
    o.comet.u.uSize.value = 0.24 * o.size;
    o.comet.mesh.visible = true;
    this.stepSpear(o, 0);
    if (width > 2) this.gouge(x, z, yaw, length); // gai ngai và mảnh vỡ bắn liên tục, không cày đất
  }

  // ---- Dấu cày của Thương Xương: nằm lại bảy giây, mảnh thương gãy cắm nghiêng dọc rãnh
  makeGouge() {
    const obj = new THREE.Group(), { mesh, u } = this.flat(FS_GOUGE, { uK: val(0), uLen: val(13), uSeed: val(0) }), m = soften(makeMaterial(SOUL));
    const stubs = this.swarm(this.scatter(chipGeo(), STUBS, () => [0, 0, 0, 0]), STUBS, m);
    stubs.castShadow = true;
    obj.add(mesh, stubs);
    return { obj, mesh, u, stubs, at: new THREE.Object3D() };
  }

  gouge(x, z, yaw, length) {
    const o = this.spawn(this.gouges, GOUGE_LIFE), { at, stubs, u, mesh } = o;
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    u.uExt.value.set(1.9, length / 2 + 0.3);
    mesh.scale.set(1.9, 1, length / 2 + 0.3);
    mesh.position.z = length / 2;
    u.uLen.value = length; u.uSeed.value = Math.random() * 50;
    for (let i = 0; i < STUBS; i++) {
      const s = 0.18 + (0.8 * (i + Math.random() * 0.7)) / STUBS;
      at.position.set((i % 2 ? 1 : -1) * (0.25 + Math.random() * 0.6), 0.3, s * length);
      at.rotation.set(0.5 + Math.random() * 0.6, Math.random() * 1.2 - 0.6, Math.random() - 0.5); // ngả theo hướng bay
      at.scale.setScalar(2 + Math.random() * 1.3);
      at.updateMatrix();
      stubs.setMatrixAt(i, at.matrix);
    }
    stubs.instanceMatrix.needsUpdate = true;
    this.stepGouge(o);
  }

  stepGouge(o) {
    const k = o.u.uK.value = clamp01(o.t / o.dur);
    o.stubs.position.y = -0.9 * (1 - clamp01(o.t / 0.16)) - 0.9 * clamp01((k - 0.85) / 0.15);
    return k >= 1;
  }

  // ---- Quét Hái: màn hồn đứng quét một vòng, đất bị cày hai đường
  makeReap() {
    const obj = new THREE.Group(), { mesh, u } = this.flat(FS_GASH, { uK: val(0), uSeed: val(0) }), cu = { uTime: this.uTime, uCalm: CALM, uColor: u.uColor, uSeed: u.uSeed, uT: val(0) };
    const wall = new THREE.Mesh(this.reapGeo ??= new THREE.CylinderGeometry(1, 0.84, 1, 72, 1, true).translate(0, 0.5, 0), fxMaterial(cu, VS_SOULS, FS_REAP));
    wall.renderOrder = 3;
    obj.add(mesh, wall);
    return { obj, mesh, wall, u, cu };
  }

  reap(x, z, yaw, { radius = 4.2 } = {}) {
    const o = this.spawn(this.reaps, GOUGE_LIFE);
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    o.mesh.scale.set(radius, 1, radius);
    o.wall.scale.set(radius, 1.7, radius);
    o.u.uSeed.value = Math.random() * 50;
    this.stepReap(o);
  }

  stepReap(o) {
    o.cu.uT.value = o.t;
    o.wall.visible = o.t < 0.42;
    return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1;
  }

  // ---- Pháp Sư Xương: năm sọ nến quây vòng, lửa hồn trắng ngà cháy trên đỉnh, giữa là cột khói gọi hồn
  makeSeance() {
    const obj = new THREE.Group(), m = soften(makeMaterial(PALE)), fade = val(0), u = { uTime: this.uTime, uCalm: CALM, uColor: val(new THREE.Color(PALE)), uFade: fade };
    m.userData.u.uGlow.value = 2;
    const ring = this.swarm(this.scatter(this.skullGeo, WICKS, () => [0, 0, 0, 0]), WICKS, m), at = new THREE.Object3D();
    for (let i = 0; i < WICKS; i++) {
      const a = (i / WICKS) * TAU;
      at.position.set(Math.sin(a) * 1.5, 0.26, Math.cos(a) * 1.5);
      at.rotation.set(0, a, 0);
      at.scale.setScalar(0.85);
      at.updateMatrix();
      ring.setMatrixAt(i, at.matrix);
    }
    ring.castShadow = true;
    const column = new THREE.Mesh(this.wallGeo, fxMaterial(u, VS_SOULS, FS_SOULS));
    column.renderOrder = 3;
    obj.add(ring, column);
    return { obj, ring, column, fade, drip: 0 };
  }

  seance(x, z, yaw, { duration = 2.6 } = {}) {
    const o = this.spawn(this.seances, duration);
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    o.drip = 0;
    this.stepSeance(o, 0);
  }

  stepSeance(o, dt) {
    const born = 1 - (1 - clamp01(o.t / 0.2)) ** 3, out = clamp01((o.t - o.dur + 0.4) / 0.4), k = clamp01(o.t / 1.1), { x, z } = o.obj.position;
    o.ring.position.y = -0.8 * (1 - born) - 0.8 * out;
    o.fade.value = born * (1 - k) * 1.3;
    o.column.visible = k < 1;
    o.column.scale.set(0.95 - 0.5 * k, 1 + k * 0.5, 0.95 - 0.5 * k);
    for (o.drip += dt * 70 * (1 - out); o.drip >= 1; o.drip--) {
      const a = (Math.floor(Math.random() * WICKS) / WICKS) * TAU + o.obj.rotation.y, p = Object.assign(this.p, SPARK);
      p.color = PALE; p.color2 = 0x3a5a6a; p.size = 0.2; p.life = 0.45; p.speed = 0.2; p.radius = 0.06;
      p.x = x + Math.sin(a) * 1.5; p.y = 0.62; p.z = z + Math.cos(a) * 1.5;
      this.particles.emit(p);
    }
    return o.t >= o.dur;
  }

  stepSpear(o, dt) {
    const { u, body, comet, size, dur } = o, len = u.uLen.value, k = clamp01(o.t / dur), head = len * k;
    const yaw = o.obj.rotation.y, sin = Math.sin(yaw), cos = Math.cos(yaw), { x, z } = o.obj.position;
    u.uT.value = o.t;
    body.position.set(0, 1, head);
    body.rotation.z = Math.min(o.t, dur) * 20;
    // Vừa rời tay thì thương còn ngắn, không thò ra sau lưng người ném.
    body.scale.set(size, size, Math.max(0.05, Math.min(size, head / 3.1)));
    body.visible = o.t < dur + 0.45;
    comet.mesh.position.set(0, 1, Math.max(0, head - 0.5 * size));
    comet.u.uLen.value = Math.min(8, head / (0.24 * size));
    comet.u.uColor.value.set(SOUL).multiplyScalar(0.62 * (1 - clamp01((o.t - dur) / 0.12)));
    comet.mesh.visible = o.t < dur + 0.12;
    if (o.t < dur) {
      const p = Object.assign(this.p, WISP);
      p.size = 0.16; p.y = 1;
      for (o.drip += dt * 110; o.drip >= 1; o.drip--) {
        const s = head - Math.random() * 2 * size;
        if (s < 0) continue;
        p.x = x + sin * s; p.z = z + cos * s;
        this.particles.emit(p);
      }
    } else if (o.t - dt < dur) {
      const p = Object.assign(this.p, CHIPS);
      p.x = x + sin * len; p.y = 1; p.z = z + cos * len; p.count = 16; p.speed = 4; p.up = 2; p.radius = 0.2;
      this.particles.emit(p);
    }
    return o.t >= o.end.value;
  }

  // ---- Ngục Xương: sườn cắm trên đúng đường tròn bán kính, đứng hết `duration` rồi mới vỡ
  makeCage() {
    const obj = new THREE.Group(), { mesh, u } = this.flat(FS_CRACK, { uOpen: val(0), uFade: val(1), uRim: val(1), uSeed: val(0), uHot: val(0) });
    u.uExt.value.setScalar(MARGIN);
    const ru = { uT: val(0), uEnd: val(1), uR: val(1), uCount: val(16), uReach: val(1) };
    const ribs = this.swarm(this.cageGeo, RIBS, this.boneMaterial('cage', 'attribute vec3 aMid; attribute vec4 aOrb; uniform float uEnd, uR, uCount, uReach;', GLSL_CAGE, ru));
    obj.add(mesh, ribs);
    return { obj, mesh, u, ribs, ru, broke: false };
  }

  cage(x, z, { radius = 3.2, duration = 2.5 } = {}) {
    const o = this.spawn(this.cages, duration), n = Math.min(RIBS, Math.max(8, Math.round(radius * RIBS_PER_M)));
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius * MARGIN, 1, radius * MARGIN);
    o.u.uSeed.value = Math.random() * 50;
    o.ribs.count = o.ru.uCount.value = n;
    o.ru.uR.value = radius; o.ru.uEnd.value = duration; o.ru.uReach.value = Math.min(1.25, radius / 3.2);
    o.broke = false;
    this.ringBurst(x, z, radius, 3);
    this.stepCage(o);
  }

  stepCage(o) {
    const { u, dur, t } = o, { x, z } = o.obj.position;
    o.ru.uT.value = t;
    u.uOpen.value = clamp01(t / 0.18) * 1.3;
    u.uHot.value = clamp01((t - dur + 0.7) / 0.7) * 1.2;
    u.uFade.value = 1 - clamp01((t - dur) / 0.4);
    if (!o.broke && t >= dur) { o.broke = true; this.ringBurst(x, z, o.ru.uR.value, 4); }
    return t >= dur + 0.6;
  }

  // Mảnh xương vụn bắn lên quanh vành.
  ringBurst(x, z, radius, count) {
    const p = Object.assign(this.p, CHIPS);
    p.y = 0.3; p.count = count; p.speed = 2.6; p.up = 3.2; p.radius = 0.25;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      p.x = x + Math.cos(a) * radius; p.z = z + Math.sin(a) * radius;
      this.particles.emit(p);
    }
  }

  // ---- Hồn Xương: tới đúng chỗ `to` đang đứng sau `duration`
  makeSpirit() {
    const obj = new THREE.Group(), m = soften(makeMaterial(SOUL));
    m.userData.u.uTime = this.uTime;
    m.userData.u.uGlow.value = 1;
    m.userData.u.uTint.value = 1;
    const skull = new THREE.Mesh(this.skullGeo, m), comet = this.comet(0.55, 6);
    obj.add(skull, comet.mesh);
    return { obj, skull, comet, mu: m.userData.u, to: null, fx: 0, fz: 0, side: 1, drip: 0 };
  }

  spirit(from, to, { duration = 0.6 } = {}) {
    const o = this.spawn(this.spirits, duration);
    // Hai hồn bay cùng lúc thì lượn về hai phía.
    this.side = -(this.side ?? -1);
    Object.assign(o, { to, fx: from.x, fz: from.z, side: this.side, drip: 0 });
    o.obj.position.set(from.x, 1.3, from.z);
    o.skull.rotation.set(0, Math.atan2(to.x - from.x, to.z - from.z), 0);
    o.comet.u.uDir.value.set(0, 0, 0);
    this.stepSpirit(o, 0);
  }

  stepSpirit(o, dt) {
    const { obj, skull, comet, to, dur } = o, q = obj.position, k = clamp01(o.t / dur), e = k * (0.55 + 0.45 * k);
    const dx = to.x - o.fx, dz = to.z - o.fz, l = Math.hypot(dx, dz) || 1, w = Math.sin(k * TAU) * Math.min(1.5, l * 0.16) * o.side;
    const x = o.fx + dx * e + (dz / l) * w, z = o.fz + dz * e - (dx / l) * w, y = 1.3 + Math.sin(k * Math.PI) * 0.45;
    const vx = x - q.x, vy = y - q.y, vz = z - q.z, v = Math.hypot(vx, vy, vz);
    if (v > 1e-4 && k < 1) {
      comet.u.uDir.value.set(vx / v, vy / v, vz / v);
      skull.rotation.set(-0.55 - Math.asin(vy / v) * 0.6, Math.atan2(vx, vz), Math.sin(o.t * 14) * 0.18);
    }
    q.set(x, y, z);
    const out = clamp01((o.t - dur) / 0.16), born = clamp01(o.t / 0.1);
    skull.scale.setScalar(1.45 * (0.3 + 0.7 * born) * (1 + out * 0.5));
    o.mu.uDissolve.value = out;
    comet.u.uColor.value.set(SOUL).multiplyScalar(0.6 * born * (1 - out));
    const p = this.p;
    if (k < 1) {
      for (o.drip += dt * 90; o.drip >= 1; o.drip--) {
        const back = Math.random();
        Object.assign(p, Math.random() < 0.45 ? SMOKE : WISP);
        p.x = x - vx * back; p.y = y - vy * back; p.z = z - vz * back;
        this.particles.emit(p);
      }
    } else if (o.t - dt < dur) {
      Object.assign(p, WISP);
      p.x = x; p.y = y; p.z = z; p.count = 26; p.speed = 5; p.drag = 2.4;
      this.particles.emit(p);
      Object.assign(p, CHIPS);
      p.count = 14; p.speed = 5; p.up = 2; p.radius = 0.2;
      this.particles.emit(p);
    }
    if (out < 1) return false;
    o.to = null;
    return true;
  }

  // ---- Bão Xương: mảnh ngoài cùng và mép đất nằm ở đúng bán kính
  makeCyclone() {
    const obj = new THREE.Group(), { mesh, u } = this.flat(FS_VORTEX, { uFade: val(0) });
    u.uExt.value.setScalar(MARGIN);
    const wall = new THREE.Mesh(this.wallGeo, fxMaterial({ uTime: this.uTime, uCalm: CALM, uColor: u.uColor, uFade: u.uFade }, VS_WALL, FS_WALL));
    wall.renderOrder = 3;
    const su = { uT: val(0), uR: val(1), uIn: val(0), uOut: val(0) };
    const decl = 'attribute vec4 aOrb; uniform float uR, uIn, uOut, uUpright;';
    const bones = this.swarm(this.stormGeo, STORM, this.boneMaterial('storm', decl, GLSL_STORM, { ...su, uUpright: val(0) }));
    const skulls = this.swarm(this.stormSkullGeo, STORM_SKULLS, this.boneMaterial('storm', decl, GLSL_STORM, { ...su, uUpright: val(1) }));
    // Ngả ngọc để không lẫn với quái xương trắng.
    for (const b of [bones, skulls]) { b.material.color.set(0x74cfae); b.material.userData.u.uTint.value = 1; }
    if (!this.gustGeo) {
      this.gustGeo = new THREE.InstancedBufferGeometry();
      const { index, attributes } = surf(28, 2, (u, v) => [u, v * 2 - 1, 0]);
      this.gustGeo.setIndex(index).setAttribute('position', attributes.position);
      this.gustGeo.setAttribute('aOrb', new THREE.InstancedBufferAttribute(Float32Array.from({ length: GUSTS * 4 }, (_, i) => { const n = i >> 2, f = (n * 0.618) % 1; return [0.42 + 0.56 * f, (n * 0.38) % 1, n / GUSTS, 1.1 + 0.8 * f][i % 4]; }), 4));
      this.gustGeo.instanceCount = GUSTS;
    }
    const gusts = new THREE.Mesh(this.gustGeo, fxMaterial({ uCalm: CALM, uColor: u.uColor, uFade: u.uFade, ...su }, VS_GUST, FS_GUST));
    gusts.frustumCulled = false;
    gusts.renderOrder = 4;
    obj.add(mesh, wall, bones, skulls, gusts);
    return { obj, mesh, wall, u, su, target: null, valid: null, r: 1, out: 0, drip: 0 };
  }

  cyclone(target, { radius = 5, duration = 8, valid = null } = {}) {
    const o = this.spawn(this.cyclones, duration);
    Object.assign(o, { target, valid, r: radius, out: 0, drip: 0 });
    o.mesh.scale.set(radius * MARGIN, 1, radius * MARGIN);
    o.wall.scale.set(radius, 1, radius);
    o.su.uR.value = radius;
    this.stepCyclone(o, 0);
  }

  stepCyclone(o, dt) {
    const { obj, target: a, su, r } = o;
    if (o.out > 0 || o.t >= o.dur || (o.valid && !o.valid())) o.out += dt;
    const born = 1 - (1 - clamp01(o.t / 0.35)) ** 3, out = clamp01(o.out / OUT);
    obj.position.set(a.x, 0, a.z);
    su.uT.value = o.t; su.uIn.value = born; su.uOut.value = out;
    o.u.uFade.value = born * (1 - out);
    if (out >= 1) {
      o.target = o.valid = null;
      return true;
    }
    if (o.out > 0) return false;
    const p = this.p;
    for (o.drip += dt * r * 14; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, c = Math.cos(t), s = Math.sin(t), dust = Math.random() < 0.4;
      Object.assign(p, dust ? DUST : SPARK);
      const d = r * (dust ? 0.75 + Math.random() * 0.2 : 0.35 + Math.random() * 0.6);
      if (!dust) p.y = 0.2 + Math.random() * 1.2;
      // Cùng chiều xoáy của mảnh xương, hơi hút vào trong.
      p.dir[0] = s - c * 0.35; p.dir[1] = 0; p.dir[2] = -c - s * 0.35;
      p.x = a.x + c * d; p.z = a.z + s * d; p.speed = d * 1.8;
      this.particles.emit(p);
    }
    return false;
  }

  // ---- Mồ nứt: hai cánh tay bới lên
  makeGrave() {
    const obj = new THREE.Group(), { mesh, u } = this.flat(FS_CRACK, { uOpen: val(0), uFade: val(1), uRim: val(0), uSeed: val(0), uHot: val(0) });
    mesh.scale.set(1.35, 1, 1.35);
    const m = soften(makeMaterial(SOUL)), hands = [];
    m.userData.u.uTime = this.uTime;
    for (let i = 0; i < 2; i++) {
      const h = new THREE.Mesh(this.handGeo, m);
      h.rotation.order = 'YXZ';
      h.castShadow = true;
      hands.push(h);
    }
    const stone = new THREE.Mesh(this.tombGeo ??= tombGeo(), m);
    stone.castShadow = true;
    obj.add(mesh, ...hands, stone);
    return { obj, u, hands, stone, tall: false, drip: 0 };
  }

  /** `stone`: thêm tấm bia trồi lên sau lưng kẻ được gọi. */
  grave(x, z, { duration = 0.9, stone = false } = {}) {
    const o = this.spawn(this.graves, duration);
    o.tall = o.stone.visible = stone;
    o.obj.position.set(x, 0, z);
    const turn = (o.obj.rotation.y = Math.random() * TAU), back = Math.PI * 1.25 - turn; // bia đứng phía xa máy quay để không che lính
    o.stone.position.set(Math.sin(back) * 1.05, 0, Math.cos(back) * 1.05);
    o.stone.rotation.set(-0.14, Math.PI / 4 - turn + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.34, 'YXZ');
    o.u.uSeed.value = Math.random() * 50;
    o.drip = 0;
    o.hands.forEach((h, i) => {
      h.position.set(i ? 0.3 : -0.3, 0, i ? 0.12 : -0.1);
      h.rotation.y = (i ? -0.35 : 0.35) + (Math.random() - 0.5) * 0.6;
      h.scale.set(i ? -1.4 : 1.4, 1.4, 1.4);
    });
    const p = Object.assign(this.p, CHIPS);
    p.x = x; p.y = 0.1; p.z = z; p.count = 18; p.color = 0x4a4034; p.color2 = 0x1c1712; p.speed = 2.4; p.up = 3.6; p.size = 0.17; p.radius = 0.35;
    this.particles.emit(p);
    this.stepGrave(o, 0);
  }

  stepGrave(o, dt) {
    const { u, dur, t } = o, k = t / dur, { x, z } = o.obj.position;
    u.uOpen.value = 1 - (1 - clamp01(k / 0.25)) ** 2;
    u.uHot.value = Math.sin(clamp01(k) * Math.PI);
    u.uFade.value = 1 - clamp01((t - dur) / 0.45);
    for (let i = 0; i < 2; i++) {
      // Tay sau trồi trễ hơn; vươn thẳng lên, quặp xuống cào đất rồi tụt lại.
      const h = o.hands[i], s = k - i * 0.12, up = 1 - (1 - clamp01(s / 0.28)) ** 3, down = clamp01((s - 0.66) / 0.22), claw = Math.sin(clamp01((s - 0.22) / 0.4) * Math.PI * 1.5);
      h.position.y = -1.35 + 1.55 * up - 1.55 * down * down;
      h.rotation.x = 0.1 + 0.42 * claw * up;
      h.rotation.z = Math.sin(t * 21 + i * 2) * 0.07 * up;
      h.visible = k < 1;
    }
    if (o.tall) {
      const up = 1 - (1 - clamp01(t / 0.24)) ** 3, down = clamp01((t - STONE_STAND) / 0.4);
      o.stone.position.y = -1.4 * (1 - up) - 1.5 * down * down + 0.08 * Math.sin(clamp01(t / 0.4) * Math.PI);
    }
    if (k < 0.7) {
      const p = Object.assign(this.p, WISP);
      p.y = 0.1; p.radius = 0.4; p.up = 1.4; p.size = 0.13;
      for (o.drip += dt * 26; o.drip >= 1; o.drip--) { p.x = x; p.z = z; this.particles.emit(p); }
    }
    return t >= Math.max(dur + 0.45, o.tall ? STONE_STAND + 0.4 : 0);
  }

  // ---- Rồng Xương: chui lên từ đất ở `x, z`, mũi bay đều và chạm `length` đúng lúc hết `duration`, rồi vút lên tan
  makeWyrm() {
    const obj = new THREE.Group(), u = { uT: val(0), uFly: val(1), uHalf: val(3.5), uLen: val(20) };
    const path = this.flat(FS_PATH, { ...u, uSeed: val(0) }), m = soften(makeMaterial(SOUL)), mu = m.userData.u;
    mu.uTime = this.uTime;
    mu.uGlow.value = 1.5;
    mu.uTint.value = 1;
    const solid = (geo) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.castShadow = true; return o; };
    const head = solid(this.wyrmGeo ??= wyrmGeo()), spine = this.swarm(this.segmentGeo ??= segmentGeo(), SPINE, m), wings = [];
    spine.castShadow = true;
    const su = { uTime: this.uTime, uColor: val(new THREE.Color(SOUL)), uFade: val(1), uDense: val(0) }, skin = skinMaterial(su);
    this.wingGeo ??= wingBones(BONE, OLD_BONE);
    this.skinGeo ??= wingSkin();
    for (const s of [1, -1]) {
      const w = solid(this.wingGeo), film = new THREE.Mesh(this.skinGeo, skin);
      film.frustumCulled = false;
      film.renderOrder = 3;
      w.add(film);
      w.scale.set(s, 1, 1);
      wings.push(w);
    }
    const comet = this.comet(0.7, 7), omen = this.flat(FS_OMEN, { uFade: su.uFade, uFlap: val(1) });
    omen.u.uExt.value.set(5.4, 8);
    omen.mesh.scale.set(5.4, 1, 8);
    omen.mesh.position.y = 0.07;
    omen.mesh.renderOrder = 2;
    obj.add(path.mesh, omen.mesh, head, spine, ...wings, comet.mesh);
    return { obj, u, path, omen, head, spine, wings, comet, mu, su, valid: null, out: 0, drip: 0, at: new THREE.Vector3(), next: new THREE.Vector3(), m4: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), s: new THREE.Vector3() };
  }

  dragon(x, z, yaw, { length = 20, width = 7, duration = 1.5, valid = null } = {}) {
    const o = this.spawn(this.wyrms, duration), { u, path } = o, half = width / 2;
    Object.assign(o, { valid, out: 0, drip: 0 });
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    u.uFly.value = duration; u.uHalf.value = half; u.uLen.value = length;
    path.u.uExt.value.set(half + 0.5, length / 2 + 0.3);
    path.mesh.scale.set(half + 0.5, 1, length / 2 + 0.3);
    path.mesh.position.z = length / 2;
    path.u.uSeed.value = Math.random() * 50;
    o.comet.u.uDir.value.set(Math.sin(yaw), 0, Math.cos(yaw));
    this.particles.emit({ ...CHIPS, x, y: 0.2, z, count: 70, color: 0x5a4c3c, color2: 0x1c1712, speed: 7, up: 6, size: 0.24, life: 1, radius: 1.6 });
    this.stepWyrm(o, 0);
  }

  // Điểm trên đường bay cách gốc `s` mét, trong hệ của obj.
  wyrmAt(o, s, out) {
    const over = Math.max(0, s - o.u.uLen.value), born = clamp01((s + 5) / 6);
    return out.set(Math.sin(s * 0.42 + 1) * 0.55, WYRM_Y * (born * born * (3 - 2 * born)) - 3.4 * (1 - born) + Math.sin(s * 0.55) * 0.25 + over * 0.55, s);
  }

  // Đặt `q` hướng dọc đường bay tại s.
  wyrmTurn(o, s, roll) {
    this.wyrmAt(o, s, o.at);
    this.wyrmAt(o, s + 0.3, o.next).sub(o.at);
    o.e.set(-Math.atan2(o.next.y, Math.hypot(o.next.x, o.next.z)), Math.atan2(o.next.x, o.next.z), roll);
    o.q.setFromEuler(o.e);
  }

  stepWyrm(o, dt) {
    const { u, dur, head, spine, wings, comet, mu, su } = o, len = u.uLen.value, s = (o.t / dur) * len, front = Math.min(s, len + 7);
    // Bị dọn giữa đường thì tan ngay tại chỗ.
    if (o.t >= dur || (o.valid && !o.valid())) o.out += dt;
    const gone = clamp01(o.out / WYRM_OUT);
    u.uT.value = o.t;
    mu.uDissolve.value = clamp01((gone - 0.25) / 0.75);
    su.uFade.value = clamp01(o.t / 0.25) * (1 - gone);
    this.wyrmTurn(o, front, Math.sin(o.t * 6) * 0.08);
    head.position.copy(o.at);
    head.quaternion.copy(o.q);
    head.scale.setScalar(1.25);
    comet.mesh.position.set(o.at.x, o.at.y - 0.2, o.at.z + 1.2);
    comet.u.uColor.value.set(SOUL).multiplyScalar(0.42 * (1 - gone) * clamp01(o.t / 0.2));
    for (let i = 0; i < SPINE; i++) {
      const at = front - 0.5 - i * SPINE_GAP, k = i / SPINE, size = i < 4 ? 0.7 + i * 0.13 : 1.25 * (1 - ((i - 4) / (SPINE - 4)) ** 1.4 * 0.86);
      this.wyrmTurn(o, at, Math.sin(o.t * 6 - k * 5) * 0.12);
      spine.setMatrixAt(i, o.m4.compose(o.at, o.q, o.s.setScalar(size)));
    }
    spine.instanceMatrix.needsUpdate = true;
    this.wyrmTurn(o, front - 0.5 - SPINE_WING * SPINE_GAP, 0);
    const beat = Math.sin(o.t * 8.5 + 0.6), open = 0.25 + 0.75 * clamp01(o.t / 0.45);
    for (let i = 0; i < 2; i++) {
      const w = wings[i], side = i ? -1 : 1;
      w.position.set(o.at.x + side * 0.3, o.at.y + 0.25, o.at.z);
      w.rotation.set(-0.08 + beat * 0.1, side * 0.12, side * (0.12 + beat * 0.42));
      w.scale.set(side * open * 1.05, open * 1.05, 1.05);
    }
    o.omen.mesh.position.x = o.at.x + 0.9; // bóng đổ lệch khỏi thân để lộ ra dưới cánh
    o.omen.mesh.position.z = o.at.z;
    o.omen.u.uFlap.value = open * (0.86 + 0.14 * beat);
    if (gone >= 1) { o.valid = null; return true; }
    const sin = Math.sin(o.obj.rotation.y), cos = Math.cos(o.obj.rotation.y), { x, z } = o.obj.position, p = this.p;
    for (o.drip += dt * 150 * (1 - gone); o.drip >= 1; o.drip--) {
      const back = front - Math.random() * 9, side = (Math.random() - 0.5) * u.uHalf.value * 1.9;
      if (back < 0) continue;
      Object.assign(p, Math.random() < 0.3 ? SMOKE : WISP);
      p.x = x + sin * back + cos * side; p.z = z + cos * back - sin * side; p.y = 0.3 + Math.random() * 2;
      p.size *= 1.3;
      this.particles.emit(p);
    }
    return false;
  }

  // ---- Cổng Mộ: vành ngoài của xoáy đúng bán kính hút; `target` có thể là người đang đi
  makeGate() {
    const obj = new THREE.Group(), fade = val(0), open = val(0), { mesh, u } = this.flat(FS_ABYSS, { uFade: fade, uOpen: open });
    u.uExt.value.setScalar(MARGIN);
    const m = soften(makeMaterial(SOUL)), mu = m.userData.u, door = new THREE.Group();
    mu.uTime = this.uTime;
    mu.uTint.value = 1;
    const arch = new THREE.Mesh(this.archGeo ??= archGeo(), m), skull = new THREE.Mesh(this.skullGeo, m);
    arch.castShadow = skull.castShadow = true;
    skull.position.set(0, 4.75, 0.15);
    skull.scale.setScalar(2.5);
    skull.rotation.x = 0.35;
    const veil = new THREE.Mesh(this.veilGeo ??= new THREE.PlaneGeometry(4.6, 4.8), fxMaterial({ uTime: this.uTime, uCalm: CALM, uColor: u.uColor, uFade: fade, uOpen: open }, VS_WALL, FS_VEIL));
    veil.position.set(0, 2.15, -0.05);
    veil.renderOrder = 2;
    door.add(arch, skull, veil);
    door.rotation.y = Math.PI / 4; // quay mặt về máy quay
    door.scale.setScalar(0.72); // cổng cao gấp đôi người là đủ, to nữa thì che bầy đang bị hút
    obj.add(mesh, door);
    return { obj, mesh, u, fade, open, door, mu, target: null, valid: null, r: 1, out: 0, drip: 0 };
  }

  gate(target, { radius = 8, duration = 4, valid = null } = {}) {
    const o = this.spawn(this.gates, duration);
    Object.assign(o, { target, valid, r: radius, out: 0, drip: 0 });
    o.mesh.scale.set(radius * MARGIN, 1, radius * MARGIN);
    this.particles.emit({ ...CHIPS, x: target.x - 1, y: 0.2, z: target.z - 1, count: 60, color: 0x5a4c3c, color2: 0x1c1712, speed: 5, up: 6, size: 0.22, life: 1, radius: 2.4 });
    this.stepGate(o, 0);
  }

  stepGate(o, dt) {
    const { obj, target: a, door, r } = o;
    if (o.t >= o.dur || (o.valid && !o.valid())) o.out += dt;
    const born = 1 - (1 - clamp01(o.t / 0.4)) ** 3, out = clamp01(o.out / 0.45);
    obj.position.set(a.x, 0, a.z);
    o.fade.value = born * (1 - out);
    o.open.value = Math.max(0.02, born * (1 - out * 0.9));
    o.mu.uGlow.value = 1.2 + 0.5 * Math.sin(o.t * 7);
    // Trồi lên từ đất, đứng lùi sau tâm để không che đám quái bị hút.
    door.position.set(-1.3 + Math.sin(o.t * 55) * 0.04 * (1 - born + out), -6 * (1 - born) - 6 * out * out, -1.3);
    if (out >= 1) { o.target = o.valid = null; return true; }
    if (o.out > 0) return false;
    const p = this.p;
    for (o.drip += dt * r * 16; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = r * (0.45 + 0.55 * Math.random()), c = Math.cos(t), s = Math.sin(t);
      Object.assign(p, Math.random() < 0.3 ? DUST : WISP);
      p.dir[0] = -c - s * 0.6; p.dir[1] = 0.15; p.dir[2] = -s + c * 0.6;
      p.x = a.x + c * d; p.z = a.z + s * d; p.y = 0.15 + Math.random() * 0.8;
      p.speed = d * 1.9; p.spread = 0.1; p.life = 0.6;
      this.particles.emit(p);
    }
    p.dir[0] = p.dir[2] = 0; p.dir[1] = 1;
    return false;
  }

  // ---- Ngai Xương: vành đất đúng bằng tầm che chở; `seat` có thể đang trôi
  makeThrone() {
    const obj = new THREE.Group(), { mesh, u } = this.flat(FS_CRACK, { uOpen: val(0), uFade: val(1), uRim: val(1), uSeed: val(0), uHot: val(0) });
    u.uExt.value.setScalar(MARGIN);
    const m = soften(makeMaterial(SOUL)), mu = m.userData.u, chair = new THREE.Group();
    mu.uTime = this.uTime;
    const frame = new THREE.Mesh(this.throneGeo ??= throneGeo(), m), skull = new THREE.Mesh(this.skullGeo, m);
    frame.castShadow = skull.castShadow = true;
    skull.position.set(0, 2.2, -0.4);
    skull.scale.setScalar(1.05);
    chair.add(frame, skull);
    chair.rotation.y = Math.PI / 4; // quay mặt về máy quay
    chair.scale.setScalar(1.15);
    obj.add(mesh, chair);
    return { obj, mesh, u, chair, mu, target: null, valid: null, r: 1, out: 0, drip: 0 };
  }

  throne(target, { radius = 4, duration = 8, valid = null } = {}) {
    const o = this.spawn(this.thrones, duration);
    Object.assign(o, { target, valid, r: radius, out: 0, drip: 0 });
    o.mesh.scale.set(radius * MARGIN, 1, radius * MARGIN);
    o.u.uSeed.value = Math.random() * 50;
    this.stepThrone(o, 0);
  }

  stepThrone(o, dt) {
    const { obj, target: a, chair } = o;
    if (o.t >= o.dur || (o.valid && !o.valid())) o.out += dt;
    const born = 1 - (1 - clamp01(o.t / 0.3)) ** 3, out = clamp01(o.out / 0.4);
    obj.position.set(a.x, 0, a.z);
    o.u.uOpen.value = born * 1.3;
    o.u.uFade.value = 0.4 * (1 - out);
    o.mu.uGlow.value = 0.95 + 0.4 * Math.max(0, Math.sin((o.t / 0.6) * TAU + 1.2)); // mắt lóe theo nhịp bắn 0,6 giây
    chair.position.set(Math.sin(o.t * 60) * 0.05 * (1 - born + out), -3.8 * (1 - born) - 3.8 * out * out, 0);
    if (out >= 1) { o.target = o.valid = null; return true; }
    const p = Object.assign(this.p, SPARK);
    for (o.drip += dt * 14; o.drip >= 1; o.drip--) {
      const t = Math.random() * TAU, d = Math.sqrt(Math.random()) * o.r * 0.9;
      p.x = a.x + Math.cos(t) * d; p.y = 0.1; p.z = a.z + Math.sin(t) * d; p.speed = 0.3;
      this.particles.emit(p);
    }
    return false;
  }

  // ---- Đổi Hồn: hố hồn mở rồi khép ở mỗi đầu, giữa là cột khói hồn
  makePassage() {
    const obj = new THREE.Group(), fade = val(0), open = val(0), { mesh, u } = this.flat(FS_ABYSS, { uFade: fade, uOpen: open });
    u.uExt.value.setScalar(MARGIN);
    const column = new THREE.Mesh(this.wallGeo, fxMaterial({ uTime: this.uTime, uCalm: CALM, uColor: u.uColor, uFade: fade }, VS_SOULS, FS_SOULS));
    column.renderOrder = 3;
    obj.add(mesh, column);
    return { obj, mesh, column, fade, open, r: 1 };
  }

  passage(x, z, { radius = 3.5, duration = 0.7 } = {}) {
    const o = this.spawn(this.passages, duration);
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius * MARGIN, 1, radius * MARGIN);
    o.r = radius;
    const p = Object.assign(this.p, WISP);
    p.x = x; p.y = 0.6; p.z = z; p.count = Math.round(radius * 10); p.speed = radius * 1.7; p.drag = 2.2; p.radius = 0.5;
    this.particles.emit(p);
    this.stepPassage(o);
  }

  stepPassage(o) {
    const k = clamp01(o.t / o.dur), born = 1 - (1 - clamp01(k / 0.25)) ** 3, shut = clamp01((k - 0.45) / 0.55);
    o.fade.value = born * (1 - shut * shut);
    o.open.value = Math.max(0.02, born * (1 - shut * 0.85));
    o.column.scale.set(o.r * 0.4 * (1 - k * 0.6), 1.1 + k * 0.9, o.r * 0.4 * (1 - k * 0.6));
    return k >= 1;
  }

  // ---- Cọc Huyết: đâm lên trong nháy mắt, đứng một nhịp rồi tan
  makeStake() {
    const m = soften(makeMaterial(0xff1420)), obj = new THREE.Mesh(this.stakeGeo ??= stakeGeo(), m);
    m.userData.u.uTime = this.uTime;
    m.userData.u.uGlow.value = 1.4;
    obj.castShadow = true;
    return { obj, mu: m.userData.u };
  }

  stake(x, z, { duration = 0.9 } = {}) {
    const o = this.spawn(this.stakes, duration);
    o.obj.position.set(x, -2.8, z);
    o.obj.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * TAU, (Math.random() - 0.5) * 0.35);
    const p = Object.assign(this.p, CHIPS);
    p.x = x; p.y = 0.4; p.z = z; p.count = 14; p.color = 0x9a0c10; p.color2 = 0x240204; p.speed = 4; p.up = 5; p.radius = 0.3;
    this.particles.emit(p);
    this.stepStake(o);
  }

  stepStake(o) {
    const up = clamp01(o.t / 0.09);
    o.obj.position.y = -2.8 * (1 - up) + 0.12 * Math.sin(clamp01(o.t / 0.25) * Math.PI);
    o.mu.uDissolve.value = clamp01((o.t - o.dur + 0.35) / 0.35);
    return o.t >= o.dur;
  }

  // ---- Ấn nguyền: biên hiện ngay, chữ tự vẽ rồi rã
  makeCurse(fs = FS_CURSE) {
    const { mesh, u } = this.flat(fs, { uK: val(0), uSeed: val(0) });
    u.uExt.value.setScalar(MARGIN);
    mesh.position.y = 0.06;
    return { obj: mesh, u, r: 1, color: 0, drip: 0 };
  }

  curse(x, z, { radius = 5, color = 0x9a3aff, duration = 1.2 } = {}) {
    this.engrave(this.curses, x, z, radius, color, duration);
  }

  // Con mắt trồi giữa vũng mực, gai mi quây quanh, gai nhỏ mọc lởm chởm ở rìa vùng yểm.
  makeHex() {
    const o = this.makeCurse(FS_HEX), obj = new THREE.Group(), gu = { uT: val(0), uR: val(5), uEnd: val(1) }, m = this.boneMaterial('lash', 'attribute vec4 aOrb; uniform float uR, uEnd;', GLSL_LASH, gu);
    m.userData.u.uGlowColor.value.set(0x9a4cff);
    const lashes = this.swarm(this.scatter(lashGeo(), LASHES + THORNS, (i) => (i < LASHES
      ? [i / LASHES, 0, 0.03 + (i % 3) * 0.02, 0.6 + 0.2 * Math.abs(Math.sin((i / LASHES) * TAU)) + (i % 2) * 0.22]
      : [(i - LASHES + Math.random() * 0.7) / THORNS, 0.84 + Math.random() * 0.13, 0.08 + Math.random() * 0.1, 0.4 + Math.random() * 0.4])), LASHES + THORNS, m);
    lashes.castShadow = true;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), fxMaterial(o.u, VS_EYE, FS_EYE, THREE.FrontSide));
    eye.material.depthWrite = true;
    eye.renderOrder = 2;
    obj.add(o.obj, eye, lashes);
    return { ...o, obj, disc: o.obj, eye, gu };
  }

  stepHex(o, dt) {
    const k = clamp01(o.t / o.dur), up = 1 - (1 - clamp01((o.t - 0.04) / 0.2)) ** 3, sink = clamp01((k - 0.86) / 0.14), size = o.r * 0.165;
    o.gu.uT.value = o.t; o.gu.uEnd.value = o.dur; o.gu.uR.value = o.r;
    o.eye.position.y = size * (-1.1 + 1.45 * up + 0.12 * Math.sin(up * Math.PI) - 1.5 * sink);
    o.eye.scale.set(size * 1.12, size * 0.92, size);
    return this.stepCurse(o, dt);
  }

  // Rễ khô chọc lên khắp vùng rồi rũ gục, phiến đất vênh quanh chân chúng.
  makeWither() {
    const o = this.makeCurse(FS_WITHER), obj = new THREE.Group(), gu = { uT: val(0), uR: val(5), uEnd: val(1) }, decl = 'attribute vec4 aOrb; uniform float uR, uEnd;';
    const swarm = (key, geo, n, code, fill) => {
      const m = this.boneMaterial(key, decl, code, gu), mesh = this.swarm(this.scatter(geo, n, fill), n, m);
      m.userData.u.uGlowColor.value.set(0xa8d020);
      mesh.castShadow = true;
      return mesh;
    };
    obj.add(o.obj, swarm('wilt', rootGeo(), ROOTS, GLSL_WILT, (i) => [(i * 0.618) % 1, 0.24 + 0.7 * Math.sqrt((i + 0.5) / ROOTS), 0.02 + Math.random() * 0.12, 0.65 + Math.random() * 0.55]),
      swarm('slab', clodGeo(), CLODS, GLSL_SLAB, (i) => [(i * 0.382 + 0.1) % 1, 0.12 + 0.84 * Math.sqrt((i + 0.5) / CLODS), Math.random() * 0.1, 0.6 + Math.random() * 0.6]));
    return { ...o, obj, disc: o.obj, gu };
  }

  stepWither(o, dt) {
    o.gu.uT.value = o.t; o.gu.uEnd.value = o.dur; o.gu.uR.value = o.r;
    return this.stepCurse(o, dt);
  }

  /** Hai lời nguyền của Tử Linh Sư, mỗi lời một hình trên đất. */
  hex(x, z, { radius = 5, duration = 1.7 } = {}) {
    const o = this.engrave(this.hexes, x, z, radius, 0x8a34f0, duration);
    o.obj.rotation.y = Math.PI / 4; // mắt nằm ngang trong khung hình
    const p = Object.assign(this.p, WISP);
    p.x = x; p.y = 0.3; p.z = z; p.count = 26; p.color = 0x8a34f0; p.color2 = 0x1a0830; p.speed = radius; p.drag = 2; p.radius = 0.6;
    this.particles.emit(p);
  }

  wither(x, z, { radius = 5, duration = 1.9 } = {}) {
    this.engrave(this.withers, x, z, radius, 0x9cc030, duration);
    const p = Object.assign(this.p, DUST);
    p.x = x; p.z = z; p.count = 26; p.color = 0x5c5a30; p.speed = 1.2; p.radius = radius * 0.75;
    this.particles.emit(p);
    p.count = 1;
  }

  engrave(pool, x, z, radius, color, duration) {
    const o = this.spawn(pool, duration);
    o.obj.position.x = x; o.obj.position.z = z;
    (o.disc ?? o.obj).scale.set(radius * MARGIN, 1, radius * MARGIN); // khối thật tự nhân bán kính trong shader
    Object.assign(o, { r: radius, color, drip: 0 });
    o.u.uColor.value.set(color);
    o.u.uSeed.value = Math.random() * 50;
    pool.step.call(this, o, 0);
    return o;
  }

  stepCurse(o, dt) {
    const k = o.u.uK.value = clamp01(o.t / o.dur), { x, z } = o.obj.position;
    if (k < 0.75) {
      const p = Object.assign(this.p, SPARK);
      p.y = 0.1; p.color = o.color; p.color2 = 0x0c0610; p.spread = 1; p.speed = 0.4; p.up = 1.9; p.size = 0.13;
      for (o.drip += dt * o.r * 16; o.drip >= 1; o.drip--) {
        const a = Math.random() * TAU, d = o.r * (Math.random() < 0.6 ? 0.97 : Math.sqrt(Math.random()) * 0.9);
        p.x = x + Math.cos(a) * d; p.z = z + Math.sin(a) * d;
        this.particles.emit(p);
      }
    }
    return k >= 1;
  }

  // ---- Dấu nguyền trên thân: đinh từ trên cắm xuống, gông từ trên đè xuống, rụng khi hết hạn hoặc quái chết
  makeBrand(geo, color) {
    const m = soften(makeMaterial(color)), mesh = this.swarm(geo, BRANDS, m);
    m.userData.u.uTime = this.uTime;
    m.userData.u.uGlow.value = 1;
    m.userData.u.uTint.value = 0.7;
    mesh.visible = false;
    this.scene.add(mesh);
    return { mesh, list: [], at: new THREE.Object3D() };
  }

  /** Quái `m` mang dấu `kind` tới khi `valid()` thôi đúng; yểm lại thì dấu cũ được gia hạn. */
  brand(kind, m, valid) {
    const { list } = this.brands[kind], old = list.find((o) => o.m === m);
    if (old) Object.assign(old, { valid, out: 0 });
    else if (list.length < BRANDS) list.push({ m, valid, t: -0.12 * Math.random(), out: 0 });
  }

  stepBrand({ mesh, list, at }, dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.out > 0 || !o.m.alive || !o.valid()) o.out += dt;
      if (o.out >= 0.22) list.splice(i, 1);
    }
    mesh.visible = list.length > 0;
    mesh.count = list.length;
    if (!mesh.visible) return;
    list.forEach(({ m, t, out }, i) => {
      const fall = clamp01(t / 0.16), tall = (m.rig?.height ?? 1.9) / 1.9, wide = Math.max(0.3, (m.r ?? 0.5) * 0.72) * (1 - out / 0.22);
      at.position.set(m.x, (m.y ?? 0) + (1 - fall * fall) * 2.4, m.z);
      at.rotation.y = m.yaw ?? 0;
      at.scale.set(wide, tall * 0.92 * (1 + 0.12 * Math.sin(clamp01(t / 0.3) * Math.PI)), wide).multiplyScalar(t < 0 ? 0.001 : 1);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  // ---- Hai dải hồn của Đổi Hồn lướt qua nhau
  makeTrade() {
    if (!this.tradeGeo) {
      const pos = [], idx = [], N = 40;
      for (const lane of [1, -1]) for (let i = 0; i <= N; i++) for (const y of [-1, 0, 1]) {
        const v = pos.length / 3;
        pos.push(i / N, y, lane);
        if (i < N && y < 1) idx.push(v, v + 1, v + 3, v + 1, v + 4, v + 3);
      }
      this.tradeGeo = new THREE.BufferGeometry().setIndex(idx).setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    }
    const u = { uTime: this.uTime, uCalm: CALM, uColor: val(new THREE.Color(SOUL)), uFrom: val(new THREE.Vector3()), uTo: val(new THREE.Vector3()), uK: val(0), uWide: val(1) };
    const obj = new THREE.Mesh(this.tradeGeo, fxMaterial(u, VS_TRADE, FS_TRADE));
    obj.frustumCulled = false; // đỉnh tính thẳng trong tọa độ thế giới
    obj.renderOrder = 4;
    return { obj, u };
  }

  /** `a` là chỗ người vừa rời đi, `b` là chỗ người vừa tới. */
  trade(a, b, { duration = 0.6 } = {}) {
    const o = this.spawn(this.trades, duration);
    o.u.uFrom.value.set(a.x, 0, a.z);
    o.u.uTo.value.set(b.x, 0, b.z);
    o.u.uWide.value = Math.min(2.4, 0.7 + Math.hypot(b.x - a.x, b.z - a.z) * 0.2);
    this.stepTrade(o);
  }

  stepTrade(o) { return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1; }

  // ---- Dấu đất của các chiêu gọi: 'graves' (Đạo Quân), 'wick' (Pháp Sư Xương), 'rift' (Rồng Xương)
  mark(kind, x, z, yaw, { radius = 5, duration = GRAVE_LIFE, color = kind === 'wick' ? PALE : SOUL } = {}) {
    this.engrave(this.marks[kind], x, z, radius, color, duration).obj.rotation.y = yaw;
  }

  stepMark(o) { return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1; }

  // ---- Xương ghép: rãnh kéo lê trên đất và đống xương cuốn vào tâm
  makeGather() {
    const { mesh, u } = this.flat(FS_DRAG, { uK: val(0), uSeed: val(0) }), obj = new THREE.Group(), gu = { uT: val(0), uR: val(1) };
    u.uExt.value.setScalar(MARGIN);
    const bones = this.swarm(this.scatter(chipGeo(), GATHER, (i) => [i / GATHER, (i * 0.618) % 1, Math.random(), 0.8 + Math.random() * 0.7]), GATHER, this.boneMaterial('gather', 'attribute vec4 aOrb; uniform float uR;', GLSL_GATHER, gu));
    obj.add(mesh, bones);
    return { obj, mesh, u, gu, bones };
  }

  gather(x, z, { radius = 3.4, duration = 2.6 } = {}) {
    const o = this.spawn(this.gathers, duration);
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius * MARGIN, 1, radius * MARGIN);
    o.gu.uR.value = radius;
    o.u.uSeed.value = Math.random() * 50;
    this.stepGather(o);
  }

  stepGather(o) {
    o.gu.uT.value = o.t;
    o.bones.visible = o.t < 1;
    return (o.u.uK.value = clamp01(o.t / o.dur)) >= 1;
  }
}
