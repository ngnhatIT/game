// Tám hào quang của Thánh Kỵ Sĩ: mỗi cái một vật, một chuyển động và một mặt đất riêng.
// Bốn cái lấy cấu trúc làm hình: lửa là vành lưỡi lửa, băng là bánh xe tuyết sáu nan, gai là tổ bện, cường kiện là luồng gió một phía.
import * as THREE from 'three';
import { CALM, soften } from '../../fx/calm.js';
import { fxMaterial } from '../../fx/particles.js';
import { Kit, ball, box, cyl, makeMaterial, mat, ring, robe, surf, tube } from '../../entities/models/kit.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const back = (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2; // vọt quá rồi lắng lại
const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---- Mặt đất: vW là mét ngoài đời nên hoa văn không trượt theo người; r tính bằng mét từ người.
const GROUND = {
  pal_fire: /* glsl */`
    float n=fbm(vW*.9), g=fbm(vW*3.1), r0=uR*FIRE_AT, out1=r-r0; // trong vành là tro, ngoài vành cỏ cháy lan ra từng đợt
    float ash=smoothstep(2.6,.0,abs(out1+.5)+n*1.4-.5), spread=fract(uTime*.32+n*.9), front=out1+(n-.5)*1.6-spread*(uR-r0+.5);
    float line=smoothstep(.17,.02,abs(front))*step(0.,out1+.2)*(1.-spread*.7)*smoothstep(0.,.25,spread), ember=smoothstep(.62,.8,g)*smoothstep(1.5,0.,abs(out1))*(.6+.4*sin(uTime*4.+n*30.));
    float warm=exp(-out1*out1*1.1);
    col=(vec3(1.,.36,.05)*(line*1.1+ember*.55)+uColor*warm*.07)*in1; al=in1*min(.8,ash*.72+line*.3);`,
  pal_might: /* glsl */`
    vec2 v=vP*uR; float n=fbm(vW*1.7), m=fbm(vW*4.1), d=99., th=0.; // đất trồi nứt quanh bốn thanh gươm cắm, vòng trống lan từ chân người ra
    for(int i=0;i<4;i++){ float g=.35+float(i)*1.570796; vec2 o=v-vec2(sin(g),cos(g))*uR*SWORD_AT; if(length(o)<d){ d=length(o); th=atan(o.y,o.x)+g; } }
    float lane=abs(fract(th/6.28318*9.+(vn(vW*2.6)-.5)*.55+(m-.5)*.22)-.5)*d*.7, rub=smoothstep(1.7,.4,d+(n-.5)*1.5), crack=smoothstep(.1*smoothstep(2.6,.2,d),.0,lane)*smoothstep(2.5,1.2,d+(n-.5)*1.6)*step(d,2.6); // khe tỏa thẳng từ chân kiếm, càng xa càng mảnh
    float beat=fract(uTime*1.1), wave=smoothstep(.45,.0,abs(r-beat*(uR+.4)+(n-.5)*.9))*(1.-beat)*smoothstep(.38,.6,m);
    col=uColor*(crack*(.45+.9*(1.-beat))+wave*.5+rub*.04)*in1; al=in1*max(rub*(.45+.4*m),max(crack*.7,wave*.3));`,
  pal_freeze: /* glsl */`
    float u=uR/7., f=mod(a+.2618,1.047198)-.523599, grow=uFade*(uR+1.); vec2 q=vec2(cos(f),abs(sin(f)))*r/u; // bông tuyết sáu nan, gập về một nửa nan
    float n=fbm(vW*2.6), w=q.y+(n-.5)*.07, rib=smoothstep(.2,.03,w*(1.+q.x*.12))*step(q.x,6.4), barb=0.;
    for(int i=0;i<3;i++){ float o=1.9+float(i)*1.25, L=i==0?1.:i==1?1.75:1.3; vec2 g=vec2(q.x-o,q.y); float t=dot(g,vec2(.5,.866)), d=abs(dot(g,vec2(.866,-.5)));
      barb=max(barb,smoothstep(.15,.03,d+(n-.5)*.05)*smoothstep(-.1,.1,t)*smoothstep(L+.1,L-.35,t));
      barb=max(barb,smoothstep(.55*(1.-t/L)+.02,.0,d)*step(0.,t)*step(t,L)*smoothstep(.35,.1,abs(fract(t*3.4-d*2.)-.5))*.55); }
    float vane=smoothstep(.75,.1,w)*smoothstep(.3,.12,abs(fract(q.x*2.1-q.y*1.2)-.5))*smoothstep(1.1,1.7,q.x)*step(q.x,6.3)*.2;
    float plate=smoothstep(.09,.02,abs(q.x-1.45))*.6, shape=max(max(rib,barb),max(vane,plate)), halo=smoothstep(1.1,.0,w)*smoothstep(6.8,5.,q.x);
    float glit=step(.985,h21(floor(vW*16.)))*(.5+.5*sin(uTime*5.+h21(floor(vW*16.)+3.)*40.))*halo;
    in1=smoothstep(grow,grow-1.2,r)*smoothstep(uR+.1,uR-.5,r);
    col=(mix(uColor,vec3(.72,.92,1.),.45)*shape*(.34+.3*n)+uColor*halo*.05+glit*.5)*in1; al=in1*max(shape*.5,halo*.34);`,
  pal_conviction: /* glsl */`
    vec2 v=vP*uR, o=vec2(cos(uTime*.35),sin(uTime*.35))*uR*.6; float d=min(length(v-o),length(v+o)), n=fbm(vW*1.9), m=fbm(vW*5.+uTime*.2); // hai vũng sáng dưới chân luồng soi, bụi lăn trong vũng
    float pool=smoothstep(2.1,.3,d+(n-.5)*1.7), rim=smoothstep(.3,.0,abs(d-1.55+(n-.5)*1.5))*smoothstep(.45,.65,m), vein=smoothstep(.1,.0,abs(n-.5))*pool;
    col=uColor*(pool*pool*(.1+.4*m*n)+vein*.34+rim*.2)*in1; al=in1*pool*(.34+.3*m);`,
  pal_vigor: /* glsl */`
    vec2 v=vP*uR; float s=-dot(v,uDir), l=dot(v,vec2(-uDir.y,uDir.x)), n=fbm(vec2(s*.55+uTime*1.5,l*2.6)), m=fbm(vW*1.4), g=fbm(vec2(dot(vW,uDir)*1.3,dot(vW,vec2(-uDir.y,uDir.x))*7.)); // vệt cỏ rạp loe dần sau lưng, mọc thành từng đám
    float wide=1.2+.42*max(s,0.), body=smoothstep(wide,wide*.45,abs(l)+(m-.5)*1.6)*smoothstep(-1.3,.2,s)*smoothstep(uR,uR*.45,s+(m-.5)*2.)*smoothstep(.38,.6,m);
    float blade=smoothstep(.45,.62,g)*body, lit=smoothstep(.6,.72,g)*body, comb=smoothstep(.62,.9,n)*body;
    in1=smoothstep(uR,uR-.4,r); col=(vec3(.05,.11,.018)*blade+vec3(.2,.34,.08)*lit*(.5+.8*n)+vec3(.5,.8,.3)*comb*.1)*in1*min(1.,uFade*1.5); al=in1*(body*.24+blade*.42);`,
  pal_thorns: /* glsl */`
    float u=r/uR*7., n=fbm(vW*1.6), t=(a-(u-2.3)*.27)*3., d=abs(sin(t))*u/3.+(n-.5)*.3; // đất nứt dọc sáu dây gai bò xoáy ra
    float arm=smoothstep(.5*(1.-(u-2.3)/5.2)+.06,.0,d)*smoothstep(1.9,2.5,u)*smoothstep(6.7,5.6,u), sap=smoothstep(.1,.01,d)*smoothstep(2.,2.6,u)*smoothstep(6.6,5.,u);
    float nest=smoothstep(1.15,.2,abs(u-2.1)+(n-.5)*.7);
    col=(vec3(.05,.028,.012)*(arm+nest)+uColor*sap*max(0.,.3+.2*sin(uTime*2.4-u*1.6)))*in1; al=in1*min(.82,arm*.75+nest*.7);`,
  pal_prayer: /* glsl */`
    float R=r/uR*7.; // nắng qua hoa kính nhà thờ rọi xuống đất: chỗ đậm chỗ tắt theo mặt đất, càng xa càng nhòe
    float b=a+uTime*.06, blur=.1+.05*R, wob=(fbm(vW*1.3)-.5)*.16, p8=abs(fract(b/6.28318*8.+wob*.4)-.5)*2., p16=abs(fract(b/6.28318*16.+.5+wob*.5)-.5)*2.;
    R+=wob*3.; float pet=1.4+2.1*sqrt(max(0.,1.-p8*p8)), pet2=4.1+1.7*sqrt(max(0.,1.-p16*p16));
    float in8=smoothstep(blur,-blur,R-pet), in16=smoothstep(blur*1.4,-blur*1.4,R-pet2)*smoothstep(-.05,.35,R-pet);
    float id=mod(floor(b/6.28318*8.),8.), id2=mod(floor(b/6.28318*16.+.5),16.), n=fbm(vW*.8+uTime*.05), g=fbm(vW*3.7);
    vec3 g1=mix(vec3(.12,.3,1.),vec3(.45,.75,1.),h21(vec2(id,3.))), g2=mix(vec3(.1,.22,.8),vec3(1.5,1.02,.4),step(3.,mod(id2+1.,4.)));
    float dapple=smoothstep(.3,.62,n+(g-.5)*.4), gone=smoothstep(6.4,3.4,R+(n-.5)*4.);
    col=(g1*in8*.3+g2*in16*.24*gone)*(.15+1.05*dapple)*(.45+1.1*g)*smoothstep(1.,1.5,R); al=(in8*.4+in16*.3*gone)*(.35+.65*dapple);
    col*=in1; al*=in1;`,
  pal_redeem: /* glsl */`
    float n=fbm(vW*.55+vec2(uTime*.12,0.)), pool=smoothstep(.5,.78,n), m=fbm(vW*2.2-vec2(0.,uTime*.4)); // vũng trăng loang, sương lững lờ
    col=uColor*(pool*.05+pool*m*m*.3)*in1; al=in1*pool*(.12+.3*m);`,
};
const groundShader = (body) => /* glsl */`
  #define FIRE_AT .74
  #define SWORD_AT .62
  uniform vec3 uColor; uniform vec2 uAt, uDir; uniform float uTime, uFade, uR; varying vec2 vP;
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
// Lưỡi lửa: loạn lưu bẻ lửa, gốc nóng vàng trắng, mép và ngọn đỏ sẫm rồi tắt. Phần nguyên của vS (chia 8) là độ sáng, phần lẻ là hạt giống.
const FS_TONGUE = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vA, vS;
  vec3 ramp(float f){ return mix(mix(vec3(.05,.006,.003),vec3(.66,.075,.006),smoothstep(0.,.42,f)),mix(vec3(1.05,.3,.02),vec3(1.25,.8,.22),smoothstep(.72,1.05,f)),smoothstep(.36,.78,f)); }
  void main(){
    float s=fract(vS), lit=floor(vS)/8., y=vUv.y, x=(vUv.x-.5)*2., side=abs(x), t=uTime*(1.25+s*.5)+s*40.;
    float n=fbm(vec2(x*1.3+s*9.,y*1.5-t)), m=fbm(vec2(x*3.1-s*5.,y*3.-t*1.75)); x+=(n-.5)*1.5*y;
    float f=1.12-abs(x)/mix(.8,.1,pow(max(y,0.),.75))*.8+(m-.5)*1.5-y*.75, foot=.05+.16*side+(m-.5)*.12, a=smoothstep(.02,.24,f)*smoothstep(foot,foot+.18,y)*smoothstep(1.,.6,side)*smoothstep(1.,.86,y);
    gl_FragColor=vec4((ramp(f*.95)+vec3(.35,.42,.3)*smoothstep(1.02,1.35,f))*a*lit,a*.78)*vA;
  }`;
// Hồn người siêu độ: thân có khối, gấu áo tan thành khói. aInfo = độ rõ, hạt giống, độ kéo dài khi bay lên.
const VS_GHOST = /* glsl */`
  attribute vec3 color, aPbr, aInfo; uniform float uTime; varying vec3 vN, vV, vP, vC; varying vec2 vI; varying float vG;
  void main(){ vec3 p=position; p.y*=1.2; float low=max(0.,1.05-p.y), s=aInfo.y*40.; vP=position; vC=color; vG=aPbr.z; vI=aInfo.xy;
    p.xz*=1.-.5*low*low; p.x+=sin(p.y*3.1+uTime*1.9+s)*.24*low*low; p.z-=(.42+.12*cos(uTime*1.6+s))*low*low; p.y-=low*low*(.25+1.6*aInfo.z);
    vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vN=mat3(instanceMatrix)*normal; vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS_GHOST = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec3 vN, vV, vP, vC; varying vec2 vI; varying float vG;
  void main(){
    vec3 n=normalize(vN), v=normalize(vV); if(dot(n,v)<0.) n=-n;
    float f=1.-dot(n,v), key=clamp(.45+.6*dot(n,normalize(vec3(.75,.7,.1))),0.,1.), fog=fbm(vec2(vP.x*3.5+vP.z*2.+vI.y*30.,vP.y*2.6-uTime*.7)), foot=smoothstep(.12,.72,vP.y+(fog-.5)*.75);
    vec3 cool=vec3(.09,.13,.27); // bóng xanh lạnh giữ khối trên nền tuyết và muối
    vec3 c=vC*mix(cool,uColor*.8,key*key)*(.6+.6*fog)+uColor*(f*f*f*.3+vG*.42);
    float a=foot*mix(.66,.94,max(f*f,1.-smoothstep(.02,.2,vC.g)))*vI.x; if(a<.03) discard;
    gl_FragColor=vec4(c*foot*vI.x,a);
  }`;
// Dấu kết tội cháy trên ngực từng con: vành khuyết và cán cân.
const FS_BRAND = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vA, vS;
  float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
  void main(){ vec2 p=(vUv-.5)*2.; float r=length(p), n=fbm(p*3.+vS*20.), x=abs(p.x);
    float d=min(seg(p,vec2(0.,-.48),vec2(0.,.46)),seg(vec2(x,p.y),vec2(0.,.3),vec2(.44,.22))); d=min(d,seg(vec2(x,p.y),vec2(0.,-.48),vec2(.2,-.52)));
    d=min(d,p.y<.0?abs(length(vec2(x-.44,p.y))-.19):9.); d=min(d,seg(vec2(x,p.y),vec2(.25,0.),vec2(.63,0.))); d=min(d,min(seg(vec2(x,p.y),vec2(.44,.22),vec2(.26,0.)),seg(vec2(x,p.y),vec2(.44,.22),vec2(.62,0.)))+.02);
    d=min(d,abs(r-.84)+smoothstep(.55,.4,n)*.2); d+=(n-.5)*.05;
    float line=smoothstep(.07,.025,d), hot=smoothstep(.035,.0,d), halo=smoothstep(.3,.0,d)*.3, char1=smoothstep(.17,.06,d);
    gl_FragColor=vec4(uColor*(line*(.75+.35*sin(uTime*5.+vS*30.))+halo)+vec3(1.,.97,.85)*hot*.6,max(line,char1*.75))*vA*smoothstep(1.,.93,r); }`;
// Cột nắng xiên từ trên cao, bụi bay trong cột.
const FS_COLUMN = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vA, vS;
  void main(){ float y=vUv.y, x=(vUv.x-.5)*2./(1.05-.45*y), n=fbm(vec2(x*2.+vS*30.,y*1.6-uTime*.12)), m=vn(vec2(x*7.+vS*50.,y*.8+uTime*.1));
    float I=smoothstep(1.,.05,abs(x))*smoothstep(1.,.25,y)*smoothstep(0.,.22+.12*n,y)*(.2+.9*n*m+.3*exp(-x*x*7.)), mote=step(.992,h21(floor(vec2(x*16.,y*46.-uTime*1.5))+vS*90.))*smoothstep(1.,.4,abs(x));
    gl_FragColor=vec4(uColor*(I*.62+mote*.6*smoothstep(.95,.3,y)*smoothstep(0.,.2,y)),I*.1)*vA; }`;
// Luồng soi đi từ đĩa cân xuống vũng sáng: position = (dọc 0..1, ngang 0..1, số thứ tự).
const VS_BEAM = /* glsl */`
  uniform vec3 uFrom[2], uTo[2]; varying vec2 vUv; varying float vI;
  void main(){ vUv=uv; vI=position.z; vec3 a=position.z<.5?uFrom[0]:uFrom[1], b=position.z<.5?uTo[0]:uTo[1], p=mix(a,b,uv.x), s=normalize(cross(b-a,cameraPosition-p));
    gl_Position=projectionMatrix*viewMatrix*vec4(p+s*(uv.y-.5)*mix(.35,3.1,uv.x),1.); }`;
const FS_BEAM = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade; varying vec2 vUv; varying float vI;
  void main(){ float x=abs(vUv.y-.5)*2., y=vUv.x, n=fbm(vec2(vUv.y*5.+vI*9.,y*1.5-uTime*.35)), m=fbm(vec2(vUv.y*3.-uTime*.1,y*5.+uTime*.4+vI*5.));
    float I=smoothstep(1.,.12,x+(n-.5)*.35)*smoothstep(0.,.06,y)*smoothstep(1.,.72,y)*(.12+.95*n*m*1.6+.42*exp(-x*x*14.)*(1.-y*.6));
    gl_FragColor=vec4(uColor*I*1.1,I*.3)*uFade; }`;
const FS_PLUME = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vA, vS;
  void main(){
    float y=vUv.y, x=(vUv.x-.5)*2.+(y-.5)*(y-.5)*.9-.1, w=.62*smoothstep(.06,.4,y)*sqrt(max(0.,1.-y*y*y*.96));
    float vane=smoothstep(w,w-.12,abs(x)), slit=smoothstep(.0,.06,abs(fract(y*7.-abs(x)*1.6+vS)-.5)-.04), quill=smoothstep(.07,.02,abs(x))*smoothstep(1.,.9,y);
    float b=vane*mix(.55,1.,slit), rim=smoothstep(w+.34,w+.05,abs(x))*smoothstep(0.,.08,y)*smoothstep(1.,.93,y); // viền xanh đen
    gl_FragColor=vec4((mix(vec3(.32,.42,.62),vec3(.95,.97,1.),b)*b*.62+vec3(1.,.9,.7)*quill*.5)*vA,max(max(b*.85,quill),rim*.75)*vA);
  }`;

// Luồng gió: mười dải rẽ quanh người rồi kéo dài sau lưng. position = (dọc dải 0..1, 0, số thứ tự).
const VS_WIND = /* glsl */`
  uniform float uTime, uFade; uniform vec2 uDir; varying vec2 vUv; varying float vI;
  void main(){ float i=position.z, u=uv.x, j=floor(i*.5), q=mod(i,2.)*2.-1.; vUv=uv; vI=i;
    float f=2.1-.3*j-u*(5.4+.45*mod(i*3.,5.))*uFade, l=q*((.7+.3*j)*smoothstep(0.,.24,u)+(.3+.42*j)*u+sin(u*7.-uTime*4.+i*1.7)*.3*u), e=(uv.y-.5)*(.85-.35*u)*(1.-.09*j), h=.3+.42*mod(j*2.,5.)*(.55+.45*u)+.3*u*sin(u*5.-uTime*2.+i);
    vec2 d=uDir*f+vec2(-uDir.y,uDir.x)*l; vec4 m=modelMatrix*vec4(d.x,h,d.y,1.);
    m.xyz+=normalize(cross(vec3(uDir.x,0.,uDir.y),cameraPosition-m.xyz))*e; m.y=max(m.y,.04); // bản dải luôn hướng ra máy quay
    gl_Position=projectionMatrix*viewMatrix*m; }`;
const FS_WIND = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade; varying vec2 vUv; varying float vI;
  void main(){ float v=abs(vUv.y-.5)*2., n=vn(vec2(vUv.x*4.-uTime*2.6+vI*9.,vUv.y*6.));
    float I=smoothstep(1.,.15,v+vUv.x*.35)*smoothstep(0.,.12,vUv.x)*smoothstep(1.,.35,vUv.x)*smoothstep(.12,.75,n);
    gl_FragColor=vec4(mix(uColor,vec3(.92,1.,.75),.4*I)*I,I*.5)*uFade; }`;
// Dấu giày sáng in trên đất: aSz = rộng, dài, hướng, chân trái hay phải.
const VS_PRINT = /* glsl */`
  attribute vec4 aAt, aSz; varying vec2 vUv; varying float vA, vS;
  void main(){ vUv=uv; vA=aAt.w; vS=aSz.w; vec2 q=(uv-.5)*aSz.xy; float c=cos(aSz.z), n=sin(aSz.z);
    gl_Position=projectionMatrix*viewMatrix*vec4(aAt.x+q.x*c+q.y*n,aAt.y,aAt.z-q.x*n+q.y*c,1.); }`;
const FS_PRINT = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vA, vS;
  void main(){ vec2 p=(vUv-.5)*2.; p.x=(p.x+(vS-.5)*.3*(p.y+.2)*(p.y+.2))*1.1; // đế giày hiệp sĩ lún xuống bùn: mũi nhọn, eo thắt, gót rời, vành bùn đùn lên, rêu sáng mọc trong lòng
    float n=fbm(vUv*vec2(7.,11.)+vS*9.), m=fbm(vUv*vec2(16.,24.)), y=p.y, w=y>.15?.5*sqrt(max(0.,1.-(y-.15)*(y-.15)/.6)):mix(.27,.5,smoothstep(-.35,.15,y)), d=max(abs(p.x)-w,max(-.32-y,y-.93)), h=(length(vec2(p.x/.3,(y+.62)/.24))-1.)*.25; d=min(d,h)+(n-.5)*.16;
    float in1=smoothstep(.04,-.05,d), wall=smoothstep(.14,.0,abs(d+.05)), up=smoothstep(.2,-.3,p.x+p.y*.4), berm=smoothstep(.17,.02,abs(d-.09))*smoothstep(.35,.6,n), moss=smoothstep(.46,.62,m)*in1;
    gl_FragColor=vec4(uColor*(moss*.42+wall*in1*(1.-up)*.34)+vec3(.085,.075,.05)*berm*up,min(.9,in1*.72+berm*.5))*vA; }`;

// ---- Vật thể
const GILT = mat(0xc9862a, 0.85, 0.32, 0.12), LIT = mat(0x6a4a18, 0, 0.4, 1);
function iceGeo() { // một tinh thể nằm dọc +y, dài 1
  const k = new Kit(), B = mat(0xb4e2fa, 0.1, 0.14, 0.38), D = mat(0x4f93cc, 0.1, 0.2, 0.2);
  k.add(cyl(0.15, 0.09, 0.62, 6), D, [0, 0.31, 0], [0, 0, 0], 1, true);
  k.add(cyl(0.001, 0.15, 0.38, 6), B, [0, 0.81, 0], [0, 0, 0], 1, true);
  return k.build();
}
// Bánh xe tuyết: mỗi tinh thể là [góc quanh người, cách người, lệch ngang, hướng ngả, độ ngả, dài, to], tính cho bán kính 7 mét.
const WHEEL = [];
for (let arm = 0; arm < 6; arm++) {
  const g = (15 + arm * 60) * Math.PI / 180, add = (d, side, g2, lean, len, fat) => WHEEL.push([g, d, side, g2, lean, len, fat]);
  for (let i = 0; i < 9; i++) add(1.15 + i * 0.52, (i % 2 - 0.5) * 0.12, g, 1.12 - 0.04 * i, 0.72 + 0.07 * i, 0.95 + 0.4 * Math.sin(i / 8 * Math.PI) - 0.02 * i);
  add(5.75, 0, g, 0.62, 1.5, 1.35);
  for (const q of [-1, 1]) for (const [d, n] of [[1.9, 1], [3.15, 3], [4.4, 2]]) for (let j = 0; j < n; j++) {
    const o = 0.25 + j * 0.5; // nhánh chẻ 60 độ như lông chim
    add(d + o * 0.5, q * o * 0.866, g + q * Math.PI / 3, j === n - 1 ? 0.75 : 1.1, 0.75 + 0.12 * j, 0.75 + 0.1 * j);
  }
}
function thornGeo() { // tổ gai: năm dây bện quanh người, sáu dây bò xoáy ra tới mép hào quang
  const k = new Kit(), V = mat(0x5a3a1e, 0.2, 0.55, 0.05), W = mat(0x8a6230, 0.35, 0.45, 0.15), T = mat(0xffdc98, 0.4, 0.35, 0.72);
  const thorn = (x, y, z, dx, dy, dz, w) => k.add(tube([[x, y, z], [x + dx * 0.5, y + dy * 0.35, z + dz * 0.5], [x + dx, y + dy, z + dz]], [w, w * 0.6, 0.002], 5, 3), T, [0, 0, 0], [0, 0, 0], 1, true);
  for (let i = 0; i < 5; i++) {
    const p = i * TAU / 5, at = (g) => { const r = 2.15 + 0.4 * Math.sin(3 * g + p), y = 0.5 + 0.42 * Math.sin(4 * g + p * 2); return [Math.cos(g) * r, y, Math.sin(g) * r]; };
    k.add(tube(Array.from({ length: 25 }, (_, j) => at(j / 24 * TAU)), [0.1, 0.15, 0.1, 0.14, 0.1], 6, 72), i % 2 ? V : W);
    for (let j = 0; j < 13; j++) {
      const g = (j + rnd(i, j)) / 13 * TAU, [x, y, z] = at(g), l = 0.35 + 0.3 * rnd(j, i), q = g + (rnd(i, j + 9) - 0.5) * 1.6;
      thorn(x, y, z, Math.cos(q) * l, 0.15 + 0.35 * rnd(i + 3, j), Math.sin(q) * l, 0.06);
    }
  }
  for (let i = 0; i < 9; i++) { // vuốt lớn chĩa ra như vương miện
    const g = i / 9 * TAU + 0.2, c = Math.cos(g), s = Math.sin(g), h = 1 + 0.35 * rnd(i, 2);
    k.add(tube([[c * 2.2, 0.1, s * 2.2], [c * 2.75, 0.55 * h, s * 2.75], [c * 2.8, 1.15 * h, s * 2.8], [c * 2.55, 1.7 * h, s * 2.55]], [0.15, 0.13, 0.08, 0.002], 6, 9), i % 2 ? W : V);
    thorn(c * 2.78, 0.7 * h, s * 2.78, c * 0.42 - s * 0.2, 0.25, s * 0.42 + c * 0.2, 0.06); thorn(c * 2.8, 1.05 * h, s * 2.8, c * 0.3 + s * 0.2, 0.25, s * 0.3 - c * 0.2, 0.05);
  }
  for (let i = 0; i < 6; i++) {
    const at = (u) => { const r = 2.3 + 4 * u, g = i * TAU / 6 + (r - 2.3) * 0.27; return [Math.cos(g) * r, Math.abs(Math.sin(u * Math.PI * 2.5 + 0.25)) * (0.75 - 0.35 * u) - 0.08, Math.sin(g) * r]; };
    k.add(tube(Array.from({ length: 15 }, (_, j) => at(j / 14)), [0.14, 0.12, 0.09, 0.06, 0.004], 6, 30), i % 2 ? V : W);
    for (let j = 1; j < 9; j++) { const [x, y, z] = at(j / 9), q = j * 2.4 + i, l = 0.42 - 0.02 * j; thorn(x, y, z, Math.cos(q) * l, 0.32, Math.sin(q) * l, 0.055); }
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
  const k = new Kit(), M = mat(0xe6d6b0, 0.75, 0.32, 0.2);
  k.add(tube([[-1.25, 0.02, 0], [-0.7, 0.14, 0], [0, 0.04, 0], [0.7, 0.14, 0], [1.25, 0.02, 0]], [0.035, 0.06, 0.09, 0.06, 0.035], 6, 14), M);
  for (const s of [-1, 1]) k.add(ring(0.08, 0.025, 10), GILT, [s * 1.27, -0.03, 0]);
  k.add(ball(0.13, 10, 8), LIT, [0, 0.05, 0]);
  return k.build();
}
function postGeo() { // thanh kiếm dựng làm trụ cân
  const k = new Kit(), M = mat(0xe6d6b0, 0.8, 0.28, 0.25);
  k.add(tube([[0, -1.75, 0], [0, -1.4, 0], [0, -0.1, 0]], [0.002, 0.11, 0.13], 4, 5), M, [0, 0, 0], [0, 0, 0], [1, 1, 0.35], true);
  k.add(tube([[-0.3, -0.06, 0], [0, -0.12, 0], [0.3, -0.06, 0]], [0.04, 0.06, 0.04], 6, 6), GILT);
  k.add(tube([[0, 0, 0], [0, 0.3, 0], [0, 0.6, 0]], [0.04, 0.035, 0.04], 6, 4), GILT);
  k.add(ball(0.09, 8, 6), LIT, [0, 0.66, 0]);
  return k.build();
}
function panGeo() {
  const k = new Kit(), M = mat(0xe6d6b0, 0.8, 0.3, 0.25);
  for (let i = 0; i < 3; i++) k.add(tube([[0, 0, 0], [Math.cos(i * 2.094) * 0.24, -0.45, Math.sin(i * 2.094) * 0.24], [Math.cos(i * 2.094) * 0.46, -0.9, Math.sin(i * 2.094) * 0.46]], [0.014, 0.014, 0.014], 4, 2), GILT);
  k.add(surf(14, 4, (u, v) => [Math.cos(u * TAU) * 0.48 * v, -1.12 + 0.22 * v * v, Math.sin(u * TAU) * 0.48 * v], true), M);
  k.add(ring(0.48, 0.03, 18), GILT, [0, -0.9, 0], [Math.PI / 2, 0, 0]);
  k.add(ball(0.17, 8, 6), LIT, [0, -0.98, 0], [0, 0, 0], [1, 0.8, 1]);
  return k.build();
}
function beadGeo() { return new Kit().add(ball(0.5, 9, 7), mat(0x4a7ce6, 0.25, 0.2, 0.3)).add(ring(0.42, 0.09, 10), mat(0x6a430e, 0.8, 0.35), [0, 0, 0], [0, 0, 0]).build(); }
function crossGeo() {
  const k = new Kit();
  k.add(box(0.13, 0.86, 0.09), GILT, [0, -0.5, 0]); k.add(box(0.52, 0.13, 0.09), GILT, [0, -0.34, 0]);
  k.add(box(0.05, 0.7, 0.11), LIT, [0, -0.5, 0]); k.add(ball(0.1, 8, 6), LIT, [0, -0.34, 0]); k.add(ring(0.2, 0.03, 14), GILT, [0, -0.34, 0]);
  return k.build();
}

/** Đại kiếm cắm mũi xuống đất, cao chừng 3,4 mét, sống kiếm là một rãnh sáng liền. */
function plantedGeo() {
  const k = new Kit(), A = mat(0xa89a80, 0.7, 0.38, 0.02), G = mat(0xb07a24, 0.85, 0.34, 0.04), D = mat(0x3a2416, 0.1, 0.75);
  k.add(surf(4, 12, (u, v) => { const i = Math.round(u * 4) % 4, chip = 1 - 0.13 * rnd(i, Math.round(v * 12)) * (i % 2 ? 0 : 1), w = (0.2 + 0.17 * Math.min(1, v * 1.5)) * chip; return [[w, 0, -w, 0][i], -0.35 + 2.65 * v, [0, 0.11, 0, -0.11][i]]; }), A, [0, 0, 0], [0, 0, 0], 1, true);
  k.add(box(0.085, 2.1, 0.235), LIT, [0, 1.18, 0]);
  k.add(tube([[-0.82, 2.62, 0], [-0.62, 2.42, 0], [0, 2.32, 0], [0.62, 2.42, 0], [0.82, 2.62, 0]], [0.05, 0.12, 0.17, 0.12, 0.05], 7, 18), G);
  for (const q of [-1, 1]) k.add(tube([[q * 0.2, 2.22, 0], [q * 0.42, 1.95, 0], [q * 0.4, 1.66, 0]], [0.08, 0.07, 0.004], 5, 6), G);
  k.add(ball(0.13, 9, 7), LIT, [0, 2.34, 0.1]);
  k.add(tube([[0, 2.4, 0], [0, 2.7, 0], [0, 3.02, 0]], [0.085, 0.07, 0.08], 7, 6), D);
  for (const y of [2.52, 2.68, 2.84]) k.add(ring(0.085, 0.022, 10), G, [0, y, 0], [Math.PI / 2, 0, 0]);
  k.add(ring(0.15, 0.055, 16), G, [0, 3.2, 0]); k.add(ball(0.09, 8, 6), LIT, [0, 3.2, 0]);
  return k.build();
}
/** Cánh hoa kính dày, khung vàng, mọc theo +y và cong ra +z. */
function petalGeo() {
  const k = new Kit(), B = mat(0x1f4fc4, 0.15, 0.18, 0.34), L = mat(0xffc060, 0.1, 0.2, 0.6), G = mat(0xa87630, 0.85, 0.32, 0.1);
  const wide = (v) => (v < 0.55 ? 0.24 + 0.2 * Math.sin(v / 0.55 * Math.PI / 2) : 0.44 * (1 - ((v - 0.55) / 0.45) ** 1.9)) + 0.004, bow = (v) => 0.42 * v * v; // ô cửa vòm nhọn
  k.add(surf(10, 14, (u, v) => { const a = u * TAU, w = wide(v); return [Math.cos(a) * w, 1.6 * v, bow(v) + Math.sin(a) * 0.075 * (w / 0.44)]; }), B);
  for (const q of [-1, 1]) k.add(tube(Array.from({ length: 13 }, (_, i) => [q * wide(i / 12), 1.6 * i / 12, bow(i / 12)]), [0.04, 0.055, 0.055, 0.05, 0.03], 6, 22), G);
  k.add(tube([[0, 0, 0.09], [0, 0.45, 0.13], [0, 0.88, 0.2]], [0.035, 0.03, 0.025], 5, 6), G);
  for (const v of [0.2, 0.42]) k.add(box(wide(v) * 2, 0.045, 0.05), G, [0, 1.6 * v, bow(v) + 0.075]);
  k.add(ring(0.19, 0.035, 16), G, [0, 1.06, bow(0.66) + 0.075], [-0.5, 0, 0]);
  k.add(ball(0.15, 10, 7), L, [0, 1.06, bow(0.66) + 0.03], [-0.5, 0, 0], [1, 1, 0.45]);
  return k.build();
}
/** Hồn đội mũ trùm, mặt có hốc mắt, mũi, miệng. Ba dáng: chắp tay, giang tay, với lên trời. */
function ghostGeo(pose) {
  const k = new Kit(), R = mat(0xb9b6c2), H = mat(0x6c6a86), F = mat(0xfff0d4, 0, 0.8, 0.3), X = mat(0x05070c), T = mat(0xffd890, 0, 0.4, 0.9);
  k.add(robe([[1.46, 0.13, 0.11], [1.34, 0.25, 0.16], [1.05, 0.23, 0.17], [0.6, 0.33, 0.27], [0, 0.5, 0.42]], { seg: 26, rows: 9, folds: 7, depth: 0.16, tatter: 0.2, seed: pose + 2 }), R);
  const up = pose === 2 ? 0.05 : pose ? 0.03 : -0.03, at = (x, y, z) => [x, 1.62 + y + up, 0.03 + z - up * 0.6];
  k.add(ball(0.21, 14, 10), H, at(0, 0.02, -0.05), [0.1, 0, 0], [1, 1.18, 1.02]);
  k.add(tube([at(0, 0.2, -0.1), at(0, 0.24, -0.24), at(0, 0.12, -0.4)], [0.12, 0.08, 0.004], 7, 6), H);
  k.add(ring(0.165, 0.04, 18), R, at(0, 0, 0.09), [-0.1, 0, 0], [1, 1.22, 1]);
  k.add(ball(0.145, 14, 10), F, at(0, -0.01, 0.07), [0, 0, 0], [0.95, 1.22, 0.85]);
  for (const q of [-1, 1]) k.add(ball(0.036, 8, 6), X, at(q * 0.056, 0.025, 0.178), [0, 0, q * 0.25], [1.05, 0.85, 0.6]);
  k.add(tube([at(0, 0.05, 0.19), at(0, -0.005, 0.215), at(0, -0.03, 0.195)], [0.012, 0.018, 0.014], 5, 4), F);
  k.add(ball(0.03, 8, 6), X, at(0, -0.09, 0.172), [0, 0, 0], [0.9, pose === 0 ? 0.5 : 1.35, 0.6]);
  k.add(ring(0.25, 0.018, 24), T, at(0, 0.34, -0.06), [Math.PI / 2 - 0.35, 0, 0]);
  const arm = (q, e, h) => { k.add(tube([[q * 0.19, 1.36, 0], e, h], [0.07, 0.085, 0.13], 8, 9), R); k.add(ball(0.042, 8, 6), F, [h[0] + (h[0] - e[0]) * 0.16, h[1] + (h[1] - e[1]) * 0.16, h[2] + (h[2] - e[2]) * 0.16], [0, 0, 0], [0.85, 1.25, 0.85]); };
  if (pose === 0) for (const q of [-1, 1]) arm(q, [q * 0.31, 1.06, 0.16], [q * 0.06, 1.2, 0.33]);
  else if (pose === 1) for (const q of [-1, 1]) arm(q, [q * 0.5, 1.3, 0.1], [q * 0.76, 1.56, 0.2]);
  else { arm(-1, [-0.3, 1.02, 0.1], [-0.08, 1.12, 0.29]); arm(1, [0.36, 1.62, 0.1], [0.32, 2.02, 0.2]); }
  return k.build();
}

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export function put(mesh, i, x, y, z, rx, ry, rz, s, sy = s) {
  mesh.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, sy, s)));
}

/** Đặt vật quay mặt về hướng `yaw` rồi ngả ra phía ấy một góc `lean`. */
const Y = new THREE.Euler(0, 0, 0, 'YXZ');
function fan(mesh, i, x, y, z, yaw, lean, s) { mesh.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromEuler(Y.set(lean, yaw, 0)), S.set(s, s, s))); }

/** Đặt vật dài theo +y ngả một góc `lean` về hướng g (cos g theo x, sin g theo z). */
function tip(mesh, i, x, y, z, g, lean, s, sy) {
  const n = Math.sin(lean);
  put(mesh, i, x, y, z, Math.atan2(Math.sin(g) * n, Math.cos(lean)), 0, -Math.asin(Math.cos(g) * n), s, sy);
}

/** Lưới dải: `rows` dải, mỗi dải n đoạn; shader tự đặt đỉnh. */
function strips(rows, n, at) {
  const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  for (let s = 0; s < rows; s++) for (let i = 0; i <= n; i++) { const b = pos.length / 3; pos.push(...at(i / n, 0, s), ...at(i / n, 1, s)); uv.push(i / n, 0, i / n, 1); if (i < n) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
function sheet(geo, u, vs, fs) {
  const mesh = new THREE.Mesh(geo, fxMaterial(u, vs, fs));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.userData.fx = u;
  return mesh;
}

/** Nhiều bản của một vật đặc, sáng theo màu hào quang. */
export function many(geo, n, color, glow = 1) {
  const m = makeMaterial(color), mesh = new THREE.InstancedMesh(geo, soften(m), n);
  m.userData.u.uGlow.value = glow;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.userData.u = m.userData.u;
  return mesh;
}

const CARD = new THREE.PlaneGeometry(1, 1);
function cards(fs, n, color, uTime, root, vs = VS_CARD) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = CARD.index; g.attributes.position = CARD.attributes.position; g.attributes.uv = CARD.attributes.uv;
  const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), sz = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  at.setUsage(THREE.DynamicDrawUsage); sz.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aAt', at); g.setAttribute('aSz', sz);
  g.instanceCount = n;
  const mesh = new THREE.Mesh(g, fxMaterial({ uTime, uRoot: { value: root }, uColor: { value: new THREE.Color(color) }, uCalm: CALM }, vs, fs));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.set = (i, x, y, z, a, w, h, roll, seed) => { at.array.set([x, y, z, a], i * 4); sz.array.set([w, h, roll, seed], i * 4); };
  mesh.done = () => { at.needsUpdate = sz.needsUpdate = true; };
  return mesh;
}

const SHADES = 4; // mỗi dáng bốn hồn, sau mỗi hồn một bóng mờ trễ nhịp
function ghosts(pose, uTime) {
  const g = ghostGeo(pose), info = new THREE.InstancedBufferAttribute(new Float32Array(SHADES * 6), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aInfo', info);
  const mesh = new THREE.InstancedMesh(g, fxMaterial({ uTime, uColor: { value: new THREE.Color(0xffe2b4) }, uCalm: CALM }, VS_GHOST, FS_GHOST), SHADES * 2);
  mesh.material.depthWrite = true; // mặt trước che mặt sau, không thành hình rỗng xuyên thấu
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}

const wrap = (v, t) => ((v % t) + t) % t;
const TONGUES = 64, BRANDS = 24, PRINTS = 7, STRIDE = 1, TUFTS = 7;
/** Hàng dấu chân [x, z, hướng, chân], mới nhất đứng đầu. Vừa bật hay vừa dịch chuyển thì rải sẵn một hàng sau lưng. */
export function tread(trail, a) {
  const step = (x, z, yaw, left) => { const q = left ? 0.36 : -0.36; return [x + Math.cos(yaw) * q, z - Math.sin(yaw) * q, yaw, left, x, z]; };
  const [last] = trail ?? [], gap = last ? Math.hypot(a.x - last[4], a.z - last[5]) : Infinity;
  if (gap > STRIDE * 4) return Array.from({ length: PRINTS }, (_, i) => step(a.x - Math.sin(a.yaw) * STRIDE * (i + 0.8), a.z - Math.cos(a.yaw) * STRIDE * (i + 0.8), a.yaw, i % 2));
  if (gap > STRIDE * 1.6) trail = [step(a.x - (a.x - last[4]) / gap * STRIDE * 0.6, a.z - (a.z - last[5]) / gap * STRIDE * 0.6, Math.atan2(a.x - last[4], a.z - last[5]), 1 - last[3]), ...trail.slice(0, PRINTS - 1)];
  return trail;
}

/** Mỗi hào quang: `make` dựng vật, `step(o, a, k, kick, t)` đặt lại mỗi khung. Vật nằm ở hệ tọa độ ngoài đời. */
export const KINDS = {
  pal_fire: {
    make: (f) => ({ tongues: cards(FS_TONGUE, TONGUES, 0xffa838, f.uTime, 1) }),
    step({ tongues }, a, k, kick, t, R) {
      for (let i = 0; i < TONGUES; i++) { // xếp từ sau ra trước theo hướng máy quay để lưỡi trước đè lưỡi sau
        const far = (i + 0.5) / TONGUES, g = Math.PI * (1.25 + (i % 2 ? far : -far)) + (rnd(i, 1) - 0.5) * 0.12, row = i % 3 === 0;
        const surge = 0.5 + 0.5 * Math.cos(g * 2 - t * 1.7), h = (row ? 2.7 : 1.5 + 0.9 * rnd(i, 2)) * (0.65 + 0.55 * surge) * (1 + kick * 0.4) * (0.35 + 0.65 * k), r = R * 0.74 * (0.2 + 0.8 * k) + (row ? 0.3 : -0.1) + 0.35 * (rnd(i, 3) - 0.5);
        tongues.set(i, a.x + Math.sin(g) * r, -0.06, a.z + Math.cos(g) * r, k, 1 + 0.36 * h, h, 0, Math.floor(8 * (0.62 + 0.38 * far)) + 0.98 * rnd(i, 4));
      }
      tongues.done();
    },
    mote: { color: 0xffa030, color2: 0x5a1c04, up: 2.2, size: 0.11, life: 1.2, speed: 0.7 }, rate: 16,
  },
  pal_might: {
    make: () => ({ flags: many(bannerGeo(), 4, 0xffc040, 1.6), blades: many(plantedGeo(), 4, 0xffb030, 0.9) }),
    step({ flags, blades }, a, k, kick, t, R) {
      const drum = Math.max(0, 1 - ((t * 1.1) % 1) * 3);
      blades.userData.u.uGlow.value = 0.8 + 1.5 * drum + kick; // rãnh kiếm bừng theo nhịp trống
      for (let i = 0; i < 4; i++) { // bốn đại kiếm giáng xuống cắm quanh người, bản kiếm luôn bày ra máy quay
        const g = 0.35 + i * TAU / 4, d = R * 0.62, q = clamp01(k * 1.5 - i * 0.12), s = R / 7 * (0.96 + 0.1 * rnd(i, 11));
        put(blades, i, a.x + Math.sin(g) * d, 7 * (1 - q * q) + 0.04 * drum * q, a.z + Math.cos(g) * d, 0.1 * (rnd(i, 12) - 0.5), Math.PI / 4 + 0.7 * (rnd(i, 13) - 0.5), 0.22 * (rnd(i, 14) - 0.5), s * clamp01(k * 9 + 0.01));
      }
      blades.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 4; i++) { // bốn lá cờ đi tuần quanh người, dộng cán xuống theo nhịp trống
        const g = i / 4 * TAU + t * 0.32 + 0.6, r = 2.9, beat = Math.max(0, 1 - ((t * 1.1 + i * 0.25) % 1) * 5), q = clamp01(k * 1.5 - i * 0.12); // cờ rơi từ trên xuống, cắm phập
        put(flags, i, a.x + Math.sin(g) * r, 5 * (1 - q * q) + (q < 1 ? 0 : 0.12 * (1 - beat) + kick * 0.4), a.z + Math.cos(g) * r, Math.cos(g) * 0.1, g + Math.PI + 0.25 * Math.sin(t * 2.3 + i), Math.sin(t * 1.7 + i) * 0.05, clamp01(k * 9) * 0.86);
      }
      flags.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xffc850, color2: 0x5a3408, up: 2.6, size: 0.09, life: 0.8, speed: 0.2 }, rate: 8, near: 0.25,
  },
  pal_freeze: {
    make: () => ({ ice: many(iceGeo(), WHEEL.length, 0x58b4ff, 0.9) }),
    step({ ice }, a, k, kick, t, R) {
      const m = R / 7;
      WHEEL.forEach(([g, d, side, g2, lean, len, fat], i) => { // nan mọc từ chân ra; mỗi đợt đóng băng chạy một nhịp vọt dọc nan
        const up = clamp01((k * 8.2 - d) / 1.6), c = Math.cos(g), s = Math.sin(g), jump = 1 + kick * (0.35 + 0.3 * Math.sin(d * 1.6 - t * 9));
        tip(ice, i, a.x + (c * d - s * side) * m, -0.06, a.z + (s * d + c * side) * m, g2, lean, fat * Math.max(0.01, up), len * Math.max(0.01, back(up)) * jump);
      });
      ice.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xcfeaff, color2: 0x2a5c96, up: -0.3, gravity: 0.5, y: 2.1, size: 0.09, life: 1.9, speed: 0.5 }, rate: 24,
  },
  pal_conviction: {
    make: (f) => ({ post: many(postGeo(), 1, 0xffdc96, 1.4), beam: many(beamGeo(), 1, 0xffdc96, 1.4), pans: many(panGeo(), 2, 0xffdc96, 1.6), light: sheet(strips(2, 6, (u, v, s) => [u, v, s]), { uTime: f.uTime, uFade: { value: 0 }, uFrom: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uTo: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uColor: { value: new THREE.Color(0xffdc96) }, uCalm: CALM }, VS_BEAM, FS_BEAM), brands: cards(FS_BRAND, BRANDS, 0xffc860, f.uTime, 0) }),
    step({ post, beam, pans, light, brands }, a, k, kick, t, R, age, foes = []) {
      for (let i = 0; i < BRANDS; i++) { // dấu đóng trên ngực từng con trong vòng, nhích về phía máy quay cho khỏi lút vào thân
        const m = foes[i], on = m?.alive ? k : 0;
        brands.set(i, (m?.x ?? 0) + 0.5, (m?.y ?? 0) + (m?.rig?.height ?? 2) * 0.62, (m?.z ?? 0) + 0.5, on, 0.95, 0.95, 0.08 * Math.sin(t * 2 + i), rnd(i, 21));
      }
      brands.done();
      const l = light.userData.fx;
      l.uFade.value = k;
      const y = 4.35 - 1.2 * (1 - k) + 0.08 * Math.sin(t * 1.4), tilt = 0.24 * Math.sin(t * 0.9) + 0.07 * Math.sin(t * 2.7), s = Math.max(0.01, back(k)), yaw = Math.PI / 4, c = Math.cos(yaw), n = Math.sin(yaw);
      // Cân treo trên đầu, luôn bày mặt ra máy quay.
      put(post, 0, a.x, y, a.z, 0, yaw, 0, s);
      put(beam, 0, a.x, y, a.z, 0, yaw, tilt, s);
      for (const q of [-1, 1]) {
        const w = q * 1.27 * s * Math.cos(tilt), h = q * 1.27 * s * Math.sin(tilt);
        put(pans, q < 0 ? 0 : 1, a.x + c * w, y + h - 0.05, a.z - n * w, 0.1 * Math.sin(t * 2 + q), t * 0.5 * q, 0.12 * Math.cos(t * 1.8), s);
        const i = q < 0 ? 0 : 1, cs = Math.cos(t * 0.35), sn = Math.sin(t * 0.35), side = cs * c - sn * n >= 0 ? 1 : -1; // đĩa bên nào soi vũng bên ấy
        l.uFrom.value[i].set(a.x + c * w, y + h - 1.05 * s, a.z - n * w);
        l.uTo.value[i].set(a.x + q * side * cs * R * 0.6, 0.05, a.z + q * side * sn * R * 0.6);
      }
      for (const m of [post, beam, pans]) m.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xffdc9a, color2: 0x5a3c10, up: 1.1, size: 0.09, life: 1.4, speed: 0.2 }, rate: 7,
  },
  pal_vigor: {
    dir: { value: new THREE.Vector2(1, 0) }, // hướng luồng gió, mặt đất dùng chung
    make: (f) => ({
      grass: many(grassGeo(), PRINTS * TUFTS, 0x9fe060, 0.8),
      prints: cards(FS_PRINT, PRINTS, 0x8fe04a, f.uTime, 0, VS_PRINT),
      wind: sheet(strips(10, 36, (u, v, s) => [u, 0, s]), { uTime: f.uTime, uFade: { value: 1 }, uDir: KINDS.pal_vigor.dir, uColor: { value: new THREE.Color(0x8fe060) }, uCalm: CALM }, VS_WIND, FS_WIND),
    }),
    step({ grass, prints, wind }, a, k, kick, t) {
      const o = prints.userData, dir = this.dir.value;
      o.trail = tread(k === 0 ? null : o.trail, a);
      // Gió thổi ngược hướng đi: đứng yên thì theo mặt người, xoay êm chứ không giật.
      const g = Math.atan2(dir.x, dir.y), turn = Math.atan2(Math.sin(a.yaw - g), Math.cos(a.yaw - g)), yaw = k === 0 ? a.yaw : g + turn * 0.12;
      dir.set(Math.sin(yaw), Math.cos(yaw));
      wind.position.set(a.x, 0, a.z); wind.userData.fx.uFade.value = k;
      o.trail.forEach(([x, z, y, left], i) => { // cũ nhất ở cuối; ánh sáng chạy dọc hàng dấu chân tới chỗ người
        const old = 1 - i / PRINTS, beat = Math.max(0, 1 - Math.abs(wrap(-t * 5 - i, PRINTS + 3) - 2) / 2), up = clamp01(k * 2.2 - i * 0.12), q = left ? 1 : -1;
        prints.set(i, x, 0.075, z, up * (0.35 + 0.65 * old) * (0.8 + 0.5 * beat + kick * 0.5), 0.95, 1.5, y + (left ? 0.16 : -0.16), left);
        for (let j = 0; j < TUFTS; j++) { // cỏ hoa trổ bên mép dấu chân
          const w = q * (0.35 + 1.25 * rnd(i * 5 + j, 1) ** 1.6) * (j % 4 === 3 ? -1.6 : 1), l = (rnd(i * 5 + j, 7) - 0.5) * 1.5, s = Math.max(0.01, back(clamp01(up * 1.6 - 0.2 * j))) * (0.35 + 0.35 * old + 0.55 * rnd(j, i)) * (1 + 0.15 * beat + kick * 0.4);
          put(grass, i * TUFTS + j, x + Math.cos(y) * w + Math.sin(y) * l, 0, z - Math.sin(y) * w + Math.cos(y) * l, -dir.y * (0.25 + 0.1 * Math.sin(t * 5 + i + j)), rnd(i, j + 4) * TAU, dir.x * 0.25, s);
        }
      });
      prints.done();
      grass.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xa8d850, color2: 0x3a5a14, up: 0.9, gravity: 0.5, y: 0.5, size: 0.13, life: 1.3, speed: 1.6, blend: 'normal' }, rate: 9, near: 0.5,
  },
  pal_thorns: {
    make: () => ({ nest: many(thornGeo(), 1, 0xe0a850, 0.9) }),
    step({ nest }, a, k, kick, t, R) { // dây siết xoáy vào người khi hiện, hễ bị đánh là bung gai ra
      const up = Math.max(0.01, back(k)), s = R / 7 * (0.35 + 0.65 * up) * (1 + kick * 0.14 + 0.012 * Math.sin(t * 2.2));
      put(nest, 0, a.x, -0.9 * (1 - k), a.z, 0, (1 - k) * 2.4 + kick * 0.12, 0, s, up * (1 + kick * 0.5));
      nest.instanceMatrix.needsUpdate = true;
    },
    mote: { color: 0xd8a860, color2: 0x3a2408, up: 0.8, size: 0.08, life: 0.9, speed: 0.4 }, rate: 5,
  },
  pal_prayer: {
    make: (f) => ({ beads: many(beadGeo(), 34, 0x6a9cff, 0.55), cross: many(crossGeo(), 1, 0xffd890, 1.5), plume: cards(FS_PLUME, 16, 0xffffff, f.uTime, 0), petals: many(petalGeo(), 16, 0x6a9cff, 0.8), gold: cards(FS_COLUMN, 4, 0xffd898, f.uTime, 1), blue: cards(FS_COLUMN, 4, 0x5a8cff, f.uTime, 1) }),
    step({ beads, cross, plume, petals, gold, blue }, a, k, kick, t, R) {
      for (let i = 0; i < 16; i++) { // hoa kính hai lớp quanh người: thở chậm khi nghỉ, mỗi hồi chuông thì khép đứng dậy rồi nở ra
        const outer = i > 7, g = (i % 8 + (outer ? 0.5 : 0)) / 8 * TAU + t * 0.06, q = clamp01(k * 1.7 - (i % 8) * 0.05 - (outer ? 0.3 : 0)), wave = Math.sin(t * 1.3 - i * 0.8 + (outer ? 1.5 : 0)), d = (outer ? 4.3 : 2.45) * R / 7;
        fan(petals, i, a.x + Math.sin(g) * d, 0.1 + 0.16 * (wave + 1) + kick * 0.7 - 0.8 * (1 - q), a.z + Math.cos(g) * d, g, (outer ? 1.02 : 0.72) + 0.12 * wave - kick * 0.65 - 0.6 * (1 - q), Math.max(0.01, back(q)) * (outer ? 0.85 : 1.05) * (1 + kick * 0.2));
      }
      petals.userData.u.uGlow.value = 0.8 + kick * 1.4;
      petals.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 4; i++) { // cột nắng rọi qua ô kính: vàng ở vòng ngoài, xanh ở vòng trong
        const g = (i * 4 + 2) / 16 * TAU - t * 0.06, h = g + 0.6, d = R * 0.7, e = R * 0.37;
        gold.set(i, a.x + Math.cos(g) * d, 0.03, a.z + Math.sin(g) * d, k * (0.75 + 0.25 * Math.sin(t * 0.9 + i * 2) + kick), 1.7, 6.2 * (0.4 + 0.6 * k), 0.16, rnd(i, 8));
        blue.set(i, a.x + Math.cos(h) * e, 0.03, a.z + Math.sin(h) * e, k * (0.6 + 0.3 * Math.sin(t * 0.7 + i * 1.7) + kick), 1.5, 5.4 * (0.4 + 0.6 * k), 0.16, rnd(i, 9));
      }
      gold.done(); blue.done();
      const n = 34, turn = t * 0.45, r0 = 1.75 * (0.6 + 0.4 * k), at = (u) => { const g = u * TAU + turn; const r = r0 * (1 + 0.1 * Math.sin(g * 2 + t * 0.7)); return [a.x + Math.sin(g) * r, 1.15 + 0.34 * Math.sin(g + t * 0.3) + 0.13 * Math.sin(g * 3 - t * 1.1) + kick * 0.5, a.z + Math.cos(g) * r]; };
      for (let i = 0; i < n; i++) { // chuỗi hạt quanh người, từng hạt lần lượt phồng lên như đang lần chuỗi
        const u = (i + 1) / (n + 1), lit = Math.max(0, 1 - Math.abs(wrap(t * 5 - i, n) - 2) / 2), [x, y, z] = at(u);
        put(beads, i, x, y, z, 0, u * TAU + turn, 0, Math.max(0.01, k * ((i % 8 === 4 ? 0.4 : 0.17 + 0.12 * rnd(i, 41)) + 0.1 * lit)));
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
    make: (f) => ({ pray: ghosts(0, f.uTime), open: ghosts(1, f.uTime), reach: ghosts(2, f.uTime) }),
    step({ pray, open, reach }, a, k, kick, t, R, age) {
      const fold = clamp01((age - 0.2) / 0.45), wide = 1 - (1 - fold) ** 3, sets = [pray, open, reach]; // lấy đà: hồn co cụm sát người, rồi bung ra cả vòng
      for (let j = 0; j < SHADES * 6; j++) { // mỗi hồn một dáng, một nhịp: nhô khỏi đất, xoáy lên, cuối đường kéo dài thành khói
        const i = j % 12, echo = j > 11, mesh = sets[i % 3], n = Math.floor(i / 3) + (echo ? SHADES : 0), when = Math.max(0, age - (echo ? 0.28 : 0));
        const v = 0.13 + 0.09 * rnd(i, 1), run = when * v + rnd(i, 2) * 0.6 * wide, c = run % 1, life = Math.floor(run), g = i / 12 * TAU + rnd(i + life * 17, 3) * 0.8 + c * 1.1 + (1 - wide) * 2.2;
        const out = 2.5 + (R - 3.3) * Math.sqrt(rnd(i + life * 13, 4)) * (1 - 0.25 * c), d = 1.25 + (out - 1.25) * wide, gone = clamp01((c - 0.7) / 0.3), born = clamp01(c * 5 + (1 - wide)), s = 1.05 + 0.3 * rnd(i, 5);
        fan(mesh, n, a.x + Math.sin(g) * d, -0.5 * (1 - born) + 0.25 + (c * c * 2.2 + c * 0.6) * wide, a.z + Math.cos(g) * d, Math.PI / 4 + 1.1 * (rnd(i + life, 8) - 0.5) + 0.2 * Math.sin(t * 0.9 + i), 0.08 * Math.sin(t * 1.5 + i) - 0.12 * gone, s * (1 - 0.45 * gone) * (echo ? 1.07 : 1));
        mesh.geometry.attributes.aInfo.setXYZ(n, clamp01(k * 1.6) * born * (1 - gone) * (echo ? 0.22 : 1) * (1 + kick * 0.3), rnd(i, 6), gone * gone);
      }
      for (const m of sets) m.instanceMatrix.needsUpdate = m.geometry.attributes.aInfo.needsUpdate = true;
    },
    mote: { color: 0xffe8c0, color2: 0x5a4020, up: 2, size: 0.09, life: 1.6, speed: 0.15 }, rate: 14,
  },
};
for (const id in KINDS) KINDS[id].ground = groundShader(GROUND[id]);
