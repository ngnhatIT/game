import * as THREE from 'three';
import { Pool } from '../core/pool.js';
import { NOISE, fxMaterial } from './particles.js';
import { CALM, HERO, note, settle, soften } from './calm.js';
import { createComet } from './visuals.js';
import { inShape } from '../combat/shapes.js';
import { Kit, makeMaterial, mat, tube } from '../entities/models/kit.js';

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Decal nằm trên đất, vP là tọa độ cục bộ [-1,1] nhân uExt.
const VS_FLAT = /* glsl */`
  uniform vec2 uExt; varying vec2 vP;
  void main(){ vP=position.xz*uExt; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

// Như VS_FLAT, thêm chỗ đứng trong thế giới: chấm của mọi vùng báo đòn cùng nằm trên một lưới nên chồng nhau thì trùng nhau, không dày thêm.
const VS_TELEGRAPH = /* glsl */`
  uniform vec2 uExt; varying vec2 vP, vW;
  void main(){ vP=position.xz*uExt; vec4 w=modelMatrix*vec4(position,1.); vW=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }`;

const FS_TELEGRAPH = /* glsl */`
  uniform vec3 uColor; uniform vec4 uShape; uniform float uType, uK, uFade, uFlash, uFill, uMinor, uRim, uLoud, uBeat; varying vec2 vP, vW;
  void main(){
    vec2 p=vP; float d, f, unit, r=length(p);
    if (uType < .5) { d=r-uShape.x; f=r/uShape.x; unit=uShape.x; }
    else if (uType < 1.5) {
      vec2 q=vec2(abs(p.x),p.y), c=vec2(sin(uShape.y),cos(uShape.y));
      float m=length(q-c*clamp(dot(q,c),0.,uShape.x));
      d=max(r-uShape.x, m*sign(c.y*q.x-c.x*q.y)); f=r/uShape.x; unit=uShape.x; }
    else if (uType < 2.5) { vec2 q=abs(p)-uShape.xy*.5; d=length(max(q,0.))+min(max(q.x,q.y),0.); f=p.y/uShape.y+.5; unit=uShape.y; }
    else { float mid=(uShape.x+uShape.y)*.5, h=(uShape.y-uShape.x)*.5; d=abs(r-mid)-h; f=(r-uShape.x)/(uShape.y-uShape.x); unit=h*2.; }
    float aa=fwidth(d)+.001, in1=smoothstep(aa,-aa,d), boss=1.-uMinor;
    float thin=uType < 1.5 ? 9. : uType < 2.5 ? uShape.x : unit, w=min(mix(.026+.016*uLoud,.065,boss),.08*thin); // vệt mảnh thì viền cũng mảnh, không thì hai viền dính thành thanh đặc
    // Viền hai lớp: nét màu sáng đọc trên nền tối, nét gần đen kẹp ngoài đọc trên tuyết và muối.
    float near=uK*uK, worn=mix(.62+.38*smoothstep(.25,.6,fbm(vW*1.7)),1.,max(near,boss)); // viền mòn không đều, sắp nổ thì liền lại
    float line=smoothstep(w+aa,w-aa,abs(d+w))*worn, casing=smoothstep(w*2.6+aa,w*1.3,abs(d+w));
    // Lòng chỉ có chấm thưa so le; mép quét chạy tới viền đúng lúc bổ xuống, phần đã quét thì chấm rõ hơn.
    vec2 g=vW*1.9, cell=fract(vec2(g.x+.5*floor(g.y),g.y))-.5; float dots=smoothstep(.2,.13,length(cell))*in1;
    float swept=smoothstep(aa/unit,-aa/unit,f-uK), back=max(0.,uK-f)*unit;
    float front=in1*swept*step(uK,.995)*(smoothstep(w*1.6+aa,w*1.6-aa,back)*.75+exp(-back*5.)*.16);
    float full=mix(.22*uLoud,1.3,boss)*sqrt(uFill); // riêng boss còn tô lòng; đòn thường gần như chỉ có viền
    float hatch=dots*mix(.12,.34,swept)*(.7+.6*near)*full, wash=in1*(.07+.16*swept+.12*near)*full;
    float hit=in1*(exp(d*4.)*uFlash*.55+exp(d*7.)*uBeat*.5); // nhịp sáng ngay trước lúc nổ và lúc bổ xuống: chỉ mép trong lóe, không ngập cả lòng
    if (uRim > .5) front=hatch=wash=hit=0.; else line=casing=0.; // viền vẽ riêng trên chiêu, lòng nằm dưới
    float ink=max(max(line*mix(.6+.4*near,.78+.2*near,boss),front*mix(sqrt(uFill)*.55,1.,boss)),max(max(hatch,wash),hit));
    float A=max(ink,casing*mix(.42,.55,boss));
    float safe=uRim > .5 ? 0. : uType > 2.5 ? step(r,uShape.x)*exp((r-uShape.x)*1.8)*.16*step(2.5,uShape.x)*smoothstep(5.,11.,uShape.y) : 0.; // vành lớn: ruột an toàn viền xanh, chạy vào đó
    vec3 dark=uColor*.05, lit=uColor*(mix(.72,1.,boss)+.6*line*near+(.5*uFlash+.9*uBeat)*line);
    gl_FragColor=vec4((mix(dark,lit,ink/max(A,.001))*A+vec3(.12,1.,.62)*safe)*uFade*uLoud, A*uFade*uLoud);
  }`;

const FS_SHOCK = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), k=1.-pow(max(1.-uK,0.),2.6);
    float n=fbm(vec2(cos(a),sin(a))*3.+uSeed), wob=(n-.5)*.13;
    float x=(r+wob)-k*.93, fade=pow(max(1.-uK,0.),1.3);
    float rim=exp(-x*x*1500.)+.18*exp(-abs(x)*20.);
    float wake=smoothstep(-.6,0.,x)*step(x,0.)*pow(fbm(vec2(a*5.,r*5.-k*4.)+uSeed),2.)*1.5;
    vec2 q=vP*4.5+uSeed; float cr=1.-abs(fbm(q)*2.-1.);
    float cracks=smoothstep(.93,1.,cr)*step(r,k)*smoothstep(1.,.2,r)*1.1;
    float m=smoothstep(1.,.94,r);
    gl_FragColor=vec4((uColor*(rim*1.25+wake+cracks))*fade*m, wake*.25*fade*m);
  }`;

const FS_WALL = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed; varying vec2 vUv;
  void main(){
    float n=fbm(vec2(vUv.x*42.,vUv.y*2.5-uK*5.)+uSeed);
    float I=pow(max(1.-vUv.y,0.),2.)*smoothstep(.25,.75,n+.25*(1.-vUv.y))*pow(max(1.-uK,0.),1.5);
    gl_FragColor=vec4(uColor*I*1.7,0.);
  }`;

// uv.x chạy theo cung (phải sang trái, cùng chiều vung), uv.y từ trong ra mép.
const VS_SLASH = /* glsl */`
  uniform float uR, uArc; varying vec2 vUv;
  void main(){
    vUv=uv; float a=(uv.x-.5)*uArc, w=mix(uR*.38,uR,uv.y), bow=(uv.y-.5)*(uv.y-.5); // lòng máng: nhìn từ trên thấy hai mặt nghiêng khác nhau
    gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*w, .82+bow*.9+sin(uv.x*3.14)*.12+(uv.x-.5)*uv.y*(uArc > 5. ? 0. : -.35), cos(a)*w, 1.);
  }`;
const FS_SLASH = /* glsl */`
  uniform vec3 uColor; uniform float uK, uSeed, uR, uArc; varying vec2 vUv;
  void main(){
    float head=(1.-pow(max(1.-uK,0.),2.2))*1.3, run=(head-vUv.x)/.95, v=vUv.y;
    if (run<0. || run>1.) discard;
    // Liềm thuôn hai đầu, bụng dày lệch về phía mũi vì chỗ đó lưỡi chạy nhanh nhất; mép ngoài luôn bám cung của mũi vũ khí.
    float belly=pow(max(sin(3.14159*pow(run,.55)),0.),.8)*smoothstep(0.,.16,vUv.x)*smoothstep(1.,.86,vUv.x)*(1.-.45*uK), along=vUv.x*abs(uArc)*uR;
    float ragged=vn(vec2(along*1.3,v*5.)+uSeed)-.5, inner=1.-belly*(.8+.35*ragged), top=.985-.05*(1.-belly);
    float t=(v-inner)/max(top-inner,.001); // 0 mép trong tới 1 mép lưỡi
    float grain=vn(vec2(along*.9-uK*5.,v*34.)+uSeed)*.6+vn(vec2(along*2.6-uK*9.,v*80.)+uSeed)*.4;
    float torn=smoothstep(uK*.75-.05,uK*.75+.3,grain+t*.45); // tan theo thớ, không mờ đều cả tấm
    float body=smoothstep(0.,.5,t)*smoothstep(1.02,.94,t)*torn, ridge=smoothstep(.42,.6,t)*smoothstep(.78,.62,t)*grain;
    float edge=exp(-pow((t-.94)*mix(26.,11.,belly),2.))*step(.02,belly)*(.55+.6*grain), fade=smoothstep(1.,.6,uK);
    float lane=smoothstep(.3,.62,vn(vec2(along*.35+uSeed,v*17.))); // luồng gió tách dải thành nhiều lớp
    vec3 c=uColor*body*(.1+.5*t*t+.75*grain*t)*(.45+.75*lane)+mix(uColor,vec3(1.),.28)*(edge*1.5+ridge*.35*torn);
    gl_FragColor=vec4(c*fade, body*fade*(.2+.4*(1.-lane)-.12*t)); // phần bụng che nền chút ít cho có bề dày
  }`;

const VS_BEAM = /* glsl */`
  uniform vec3 uFrom, uTo; uniform float uTime, uFade, uWide; varying vec2 vUv; varying float vS, vPulse;
  vec3 path(float t, float s){
    vec3 d=uTo-uFrom; float L=length(d)+.001; vec3 side=normalize(cross(d,vec3(0.,1.,0.))+vec3(.0001,0.,0.));
    float env=sin(t*3.14159), ph=t*L*1.5-uTime*7.+s*1.571;
    return uFrom+d*t+vec3(0.,1.,0.)*env*(.35+L*.07)+side*env*sin(uTime*2.3+s*2.)*.3
      +(side*cos(ph)+vec3(0.,1.,0.)*sin(ph))*(.2+.08*sin(uTime*5.+s*3.))*uWide*env*(s<.5?.2:1.);
  }
  void main(){
    float t=uv.x, s=floor(position.z+.5); vUv=uv; vS=s;
    vec3 p=path(t,s), q=path(t+.02,s);
    vec3 w=normalize(cross(q-p, cameraPosition-p));
    vPulse=pow(.5+.5*sin(t*11.-uTime*14.+s*1.7),4.); // cục máu phình lên, chạy về phía người hút
    float width=(s<.5?.24+.3*vPulse:.09+.08*vPulse)*uWide*uFade*(.3+.7*smoothstep(0.,.08,t)*(1.-smoothstep(.92,1.,t)));
    gl_Position=projectionMatrix*viewMatrix*vec4(p+w*(uv.y-.5)*2.*width,1.);
  }`;
const FS_BEAM = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uFade; varying vec2 vUv; varying float vS, vPulse;
  void main(){
    float v=abs(vUv.y-.5)*2., n=fbm(vec2(vUv.x*9.-uTime*4.5+vS*7.,vUv.y*3.));
    float core=exp(-v*v*20.), body=smoothstep(1.,0.,v)*smoothstep(.2,.7,n+.2);
    float clot=vPulse*exp(-v*v*6.);
    gl_FragColor=vec4(uColor*(body*.4+core*.75+clot*.8)*uFade, (body*.6+core*.3)*uFade);
  }`;

const FS_GROUNDFIRE = /* glsl */`
  uniform vec3 uColor; uniform float uK, uT, uTime; varying vec2 vP;
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x);
    if (uT < 0.) { // chờ rơi: vòng khép dần báo điểm chạm
      float ringO=exp(-pow((r-.92)*38.,2.)), ringC=exp(-pow((r-mix(1.,.06,uK))*26.,2.));
      float tick=step(.55,fract(a*12./6.2832+uTime*.15))*smoothstep(.03,.0,abs(r-.82));
      float heat=pow(uK,3.)*smoothstep(.9,0.,r)*(.4+fbm(vP*3.-uTime));
      gl_FragColor=vec4(uColor*(ringO*.26+ringC*.3*uK+tick*.18+heat*.55), smoothstep(1.,.2,r)*.45*uK);
      return;
    }
    float n=fbm(vP*4.+7.), edge=smoothstep(1.,.45,r+(n-.5)*.55);
    float cr=1.-abs(fbm(vP*5.+3.)*2.-1.), cool=exp(-uT*1.7);
    float lava=smoothstep(.8,1.,cr)*edge*cool*3.2+edge*exp(-uT*9.)*1.5*(.4+n);
    gl_FragColor=vec4(uColor*lava+uColor*pow(lava,2.)*.05, edge*.72*smoothstep(2.4,1.3,uT));
  }`;

const VS_FIRE = /* glsl */`${NOISE}
  uniform float uT, uTime; varying vec3 vN; varying vec3 vQ;
  void main(){
    vQ=normalize(position); float n=vn(vQ.xy*3.+vQ.z*2.+uT*3.)+.5*vn(vQ.zy*7.-uT*4.);
    vN=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(.72+n*.42),1.);
  }`;
const FS_FIRE = /* glsl */`
  uniform vec3 uColor; uniform float uT, uTime; varying vec3 vN; varying vec3 vQ;
  void main(){
    float n=fbm(vQ.xy*3.5+vQ.z*3.+vec2(0.,-uT*2.5)), f=abs(vN.z);
    float heat=(1.-uT)*.75+(n-.5)*2.1+(f-.6)*.35, a=smoothstep(uT*1.5-.15,uT*1.5+.1,n+f*.3)*smoothstep(0.,.35,f);
    vec3 col=mix(vec3(.03,.024,.024),uColor*1.2,smoothstep(.05,.95,heat));
    col+=uColor*vec3(.35,1.6,.9)*smoothstep(.75,1.3,heat);
    gl_FragColor=vec4(col*a,a*smoothstep(1.,.6,uT));
  }`;

const FS_AURA = /* glsl */`
  uniform vec3 uColor; uniform float uTime; varying vec2 vP;
  float glyph(vec2 q, float id){ // chữ rune từ lưới 3x4 nét ngẫu nhiên
    vec2 g=q*vec2(3.,4.), i=floor(g), f=fract(g)-.5; float s=0.;
    if (h21(i+id*7.1)>.42) s=max(s, smoothstep(.2,.1,abs(f.x))*step(abs(f.y),.5));
    if (h21(i+id*3.7+9.)>.62) s=max(s, smoothstep(.2,.1,abs(f.y))*step(abs(f.x),.5));
    return s*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }
  float line(float x,float w){ float e=fwidth(x); return smoothstep(w+e,w-e*.2,abs(x)); }
  void main(){
    float r=length(vP), a=atan(vP.y,vP.x), I=0.;
    I+=line(r-.95,.012)+line(r-.72,.008)+line(r-.4,.007)*.7;
    float t=a/6.28318*18.+uTime*.35, c=floor(t);
    I+=glyph(vec2((fract(t)-.2)/.6,(r-.76)/.15), mod(c,18.))*1.2;
    for(int k=0;k<2;k++){ // hai tam giác lệch 60 độ thành sao sáu cánh
      float b=a-uTime*.25+float(k)*1.047, m=mod(b,2.0944)-1.0472;
      I+=line(r*cos(m)-.355,.008)*step(r,.72)*.8; }
    float mist=fbm(vP*3.+vec2(uTime*.3,-uTime*.2));
    I=I*(.75+.45*mist)+smoothstep(1.,.3,r)*mist*.28+exp(-pow((r-.95)*14.,2.))*.25;
    I*=smoothstep(1.,.975,r)*(.85+.15*sin(uTime*2.2));
    gl_FragColor=vec4(uColor*I*.85, smoothstep(1.,.5,r)*.22);
  }`;

// ---- Lấy đà: mỗi lớp một kiểu, xem CHARGE
const CHARGE = { necromancer: 0, barbarian: 1, sorceress: 2, paladin: 3, amazon: 4 };
// Dấu dưới đất. +y của vP là phía trước mặt, uK 0 tới 1 là lấy đà tới đâu, uSeed đổi mỗi lần.
const FS_CHARGE = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uK, uFade, uSeed, uStyle, uR; varying vec2 vP;
  float line(float x,float w){ float e=fwidth(x); return smoothstep(w+e,w-e*.2,abs(x)); }
  float glyph(vec2 q, float id){
    vec2 g=q*vec2(3.,4.), i=floor(g), f=fract(g)-.5; float s=0.;
    if (h21(i+id*7.1)>.42) s=max(s, smoothstep(.2,.1,abs(f.x))*step(abs(f.y),.5));
    if (h21(i+id*3.7+9.)>.62) s=max(s, smoothstep(.2,.1,abs(f.y))*step(abs(f.x),.5));
    return s*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }
  // Nhánh gãy tỏa từ tâm: n hướng, khúc khuỷu dần ra xa. Trả khoảng cách ngang tới nhánh gần nhất, theo mét.
  float rays(vec2 p, float n, float jag, float grit, out float id){
    float r=length(p), a=atan(p.y,p.x)/6.28318*n; a+=(fbm(vec2(r*grit, floor(a+.5)*7.)+uSeed)-.5)*jag*smoothstep(0.,.5,r);
    id=mod(floor(a+.5),n); return abs(fract(a+.5)-.5)*6.28318/n*r*uR; }
  void main(){
    float r=length(vP), a=atan(vP.x,vP.y), m=smoothstep(1.,.8,r), dark=0., id=0.; vec3 c=vec3(0.);
    if (uStyle < .5) { // Tử Linh Sư: hai đàn chữ rune rời trôi ngược nhau, sáng dần từng chữ, sương hồn cuộn vào chân; không vành không sao
      float turn=a/6.28318, g=0., arm=fract(turn*2.+r*1.15+uK*.7+uTime*.08);
      for(float i=0.;i<2.;i++){ float n=i<.5?18.:11., x=turn*n+(i-.5)*(uTime*1.4+uK*2.), cell=mod(floor(x),n), at=i<.5?.76:.47;
        g+=glyph(vec2((fract(x)-.17)/.66,(r-at-.05*h21(vec2(cell,i)))/.15),cell+i*31.)*step(.3,h21(vec2(cell,uSeed+i)))*smoothstep(0.,.18,uK+.12-h21(vec2(uSeed-i,cell))*.75); }
      float mist=fbm(vec2(arm*3.,r*4.+uTime*1.6)+uSeed)*smoothstep(.62,.1,abs(arm-.5));
      c=uColor*(g*1.25+mist*.24+exp(-r*6.)*uK*.6); dark=mist*.4;
    } else if (uStyle < 1.5) { // Man Tộc: đất nứt toác từ gót, than đỏ hé trong khe, mép đất vênh
      float grow=.25+.8*pow(uK,.7), d=rays(vP,7.,1.5,5.,id), l=grow*(.55+.45*h21(vec2(id,uSeed)));
      float w=.13*(1.-r/l)*step(r,l), e=.02; float gap=smoothstep(w+e,w-e,d)*smoothstep(.0,.03,w)*smoothstep(.04,.17,r);
      float lip=smoothstep(w+.07,w,d)*smoothstep(.0,.06,w)*(1.-gap), d2=rays(vP*1.7+.3,11.,2.2,8.,id), fine=smoothstep(.045,.0,d2)*smoothstep(l*.8,.1,r);
      float dust=fbm(vP*4.-uTime*.5+uSeed)*smoothstep(grow,.1,r);
      float hot=gap*smoothstep(.06,.0,d)*smoothstep(l*.6,.0,r)*smoothstep(.35,.65,fbm(vP*8.+uSeed));
      c=vec3(.95,.26,.05)*hot*(.2+.7*uK)+vec3(.3,.25,.2)*(dust*.4+lip*smoothstep(-.2,.6,vP.y/max(r,.05))*.35); dark=max(max(gap*.95,max(lip*.55,fine*.5)),dust*.3);
    } else if (uStyle < 2.5) { // Phù Thủy: nguyên tố bò trên đất. Lửa liếm, băng kết nhánh, sét phóng
      float fire=step(uColor.b,uColor.r)*step(uColor.b*1.4,uColor.r), volt=(1.-fire)*step(uColor.g,uColor.r*1.9);
      if (fire > .5) { float n=fbm(vec2(a*2.2,r*5.-uTime*2.4)+uSeed), m=fbm(vP*7.+vec2(uSeed,-uTime*1.5)), on=smoothstep(.2+.75*uK,.05,r), lick=smoothstep(.09,.0,abs(n-.5+.16*r))*on, vein=smoothstep(.05,.0,abs(m-.5))*on; c=uColor*(lick*.8+vein*.5)+vec3(1.,.72,.25)*lick*lick*.45; dark=on*smoothstep(.3,.6,n+.2)*.55; }
      else if (volt > .5) { float t=floor(uTime*22.), d=rays(vP+vec2(vn(vec2(t,r*9.)),vn(vec2(r*8.,t)))*.12-.06,5.,1.6,7.,id); float on=step(.35,h21(vec2(id,t)))*smoothstep(.3+.7*uK,.1,r); c=uColor*exp(-d*13.)*.7*on+vec3(.8,.75,1.)*exp(-d*70.)*on; }
      else { float d=rays(vP,6.,.25,3.,id), l=.3+.7*uK, vein=smoothstep(.05,.0,d)*step(r,l);
        float tw=abs(fract(r*7.-d*1.6/uR*7.)-.5), twig=smoothstep(.13,.05,tw)*smoothstep(.34*(1.-r/l),.0,d-.02)*step(r,l)*step(d,.42*(1.-r/l));
        float rime=smoothstep(l,.0,r)*smoothstep(.5,.8,fbm(vP*9.+uSeed)); c=mix(uColor,vec3(.8,.93,1.),.35)*(vein*.9+twig*.6+rime*.28); dark=(vein+twig)*.4+rime*.3; }
    } else if (uStyle < 3.5) { // Thánh Kỵ: mặt trời khắc trên đất, tia thẳng và tia lượn xen nhau
      vec3 gold=mix(uColor,vec3(1.,.72,.26),.65); float k=a/6.28318*12., wavy=step(.5,fract(k*.5+.25));
      float bend=wavy*sin(r*14.)*.13*smoothstep(.2,.35,r), q=abs(fract(k+.5+bend)-.5), tip=mix(.94,.7,wavy)*(.35+.65*uK);
      float w=.34*(1.-(r-.2)/(tip-.2)), ray=smoothstep(w,w-.09,q)*step(.24,r)*step(r,tip), rim=smoothstep(w-.17,w-.1,q)*ray;
      float disc=smoothstep(.2,.185,r), face=line(r-.14,.012)+smoothstep(.075,.06,r);
      c=gold*(rim*.95+ray*.16+disc*.22+face*.8+smoothstep(.75,.0,r)*.16*uK); dark=(ray+disc)*.22;
    } else { // Nữ Chiến Binh: làn ngắm phía trước và gió rẽ hai bên chân
      float z=vP.y, x=vP.x, len=.35+.63*uK, lane=step(.1,z)*smoothstep(len,len-.12,z);
      float v=abs(x)*1.5+z*3.2-uTime*2.2, chev=smoothstep(.36,.28,fract(v))*smoothstep(.105,.085,abs(x))*lane*smoothstep(.1,.3,z);
      float edge=line(abs(x)-.13*(1.-z*.5),.004)*lane;
      float s=length(vec2(x*1.25,z+.12)), gust=0.; for(float i=0.;i<3.;i++){ float h=a*.5+i*2.1-uTime*(1.3+i*.3); gust+=line(s-(.24+i*.13)-.05*sin(a*2.+i),.006)*smoothstep(.35,1.,sin(h*2.)); }
      m=1.; c=uColor*(chev*.75+edge*.8+gust*.55)+vec3(.9,1.,.8)*gust*.2; dark=chev*.2;
    }
    gl_FragColor=vec4(c*m*uFade, clamp(dark*m*uFade,0.,1.));
  }`;

// Vật bay quanh người, một lưới cho cả năm kiểu: hồn, đá vụn, mảnh nguyên tố, cột nắng và tia vàng, lá và lông vũ.
const MOTES = 16;
const VS_MOTE = /* glsl */`${NOISE}
  attribute float aId; uniform float uTime, uK, uSeed, uStyle, uR; uniform vec3 uTip;
  varying vec2 vQ; varying float vI, vL;
  void main(){
    float h=h21(vec2(aId,uSeed)), h2=h21(vec2(uSeed,aId+3.)), an=aId*2.399+uSeed, k=uK; vec3 c; vec2 s; float roll=0.;
    vI=aId; vL=1.;
    if (uStyle < .5) { an+=k*2.4; float r=mix(uR*.75,.45,k*k); c=vec3(sin(an)*r,.25+k*(.5+1.5*h),cos(an)*r); s=vec2(.2,.5)*(.7+.5*h); roll=.35*sin(uTime*4.+aId); vL=step(aId,8.)*smoothstep(0.,.25,k); }
    else if (uStyle < 1.5) { float t=clamp(k*1.25-h*.25,0.,1.), r=.5+uR*.55*h2; c=vec3(sin(an)*r,(.2+1.1*h)*sin(t*2.2)*t,cos(an)*r); s=vec2(.09+.1*h2); roll=uTime*(h-.5)*9.+aId; vL=step(.02,t); }
    else if (uStyle < 2.5) { an+=uTime*(2.+k*5.); float r=mix(1.15,.16,k*k)*(.6+.6*h), q=aId*1.7; c=uTip+vec3(sin(an)*r,cos(q+uTime*2.)*r*.7,cos(an)*r); s=vec2(.12,.26)*(.65+.5*h); roll=atan(sin(an),.4); vL=smoothstep(0.,.2,k); }
    else if (uStyle < 3.5) {
      if (aId < 4.) { c=vec3((aId-1.5)*.42,2.7,sin(aId*2.)*.3); s=vec2(.16+.12*h,2.7); roll=(aId-1.5)*.05; vL=smoothstep(0.,.5,k)*(.6+.4*sin(uTime*3.+aId*2.)); }
      else { float y=fract(h+uTime*.55); c=vec3(sin(an)*(.35+.8*h2),3.2-y*3.,cos(an)*(.35+.8*h2)); s=vec2(.1+.08*h2)*(1.+.4*sin(uTime*9.+aId)); vL=sin(y*3.14159)*smoothstep(0.,.3,k); }
    } else { an+=uTime*(3.2+h)+k*2.; float r=mix(uR*.6,.7,k)*(.7+.5*h2); c=vec3(sin(an)*r,.2+1.7*fract(h+k*.7),cos(an)*r); s=vec2(.075,.19)*(1.+.5*h)*vec2(.35+.65*abs(cos(uTime*5.+aId)),1.); roll=an*1.3; vL=smoothstep(0.,.2,k); }
    vQ=position.xz; float cs=cos(roll), sn=sin(roll); vec2 q=vQ*s; q=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs);
    vec4 v=modelViewMatrix*vec4(c,1.);
    if (uStyle > 2.5 && uStyle < 3.5 && aId < 4.) { vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); v.xyz+=vec3(q.x,0.,0.)+up*q.y; } else v.xy+=q;
    gl_Position=projectionMatrix*v;
  }`;
const FS_MOTE = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uK, uFade, uSeed, uStyle; varying vec2 vQ; varying float vI, vL;
  void main(){
    vec2 q=vQ; float a=0., h=h21(vec2(vI,uSeed)); vec3 c=uColor;
    if (uStyle < .5) { // đầu hồn hai hốc mắt, đuôi khói
      float w=.12+.75*smoothstep(-1.,.55,q.y); q.x+=sin(q.y*4.+uTime*6.+vI)*.22*(1.-smoothstep(-.6,.5,q.y));
      float body=smoothstep(w,w*.35,abs(q.x))*smoothstep(1.,.7,length(vec2(q.x,max(0.,q.y-.35)*1.6)));
      float eye=length((vec2(abs(q.x)-.27,q.y-.42-.25*abs(q.x)))*vec2(1.,.8));
      a=body*smoothstep(-1.,-.1,q.y)*mix(.25,1.,smoothstep(.1,.2,eye))*(.55+.6*fbm(q*2.2-vec2(0.,uTime*2.)+vI)); c=mix(uColor,vec3(.75,1.,.88),.35*smoothstep(0.,.8,q.y))*.8; gl_FragColor=vec4(c*a,a*.35)*vL*uFade;
    } else if (uStyle < 1.5) { // đá vụn hất khỏi mặt đất, dưới hắt than
      float t=atan(q.y,q.x), r=length(q)*(1.05+.1*sin(t*3.+vI)+.07*sin(t*5.+h*9.)); a=smoothstep(.86,.78,r);
      c=vec3(.075,.062,.055)*(.45+.6*step(.1,q.y+.5*q.x)+.7*step(.45,q.y-.3*q.x))+vec3(.9,.22,.03)*smoothstep(-.1,-.9,q.y)*uK*.4; gl_FragColor=vec4(c*a,a)*vL*uFade;
    } else if (uStyle < 2.5) {
      float fire=step(uColor.b*1.4,uColor.r), volt=(1.-fire)*step(uColor.g,uColor.r*1.9);
      if (fire > .5) { float w=.7*(1.-smoothstep(-.7,1.,q.y))*smoothstep(-1.,-.6,q.y); a=smoothstep(w,w*.2,abs(q.x+sin(q.y*4.-uTime*14.+vI)*.2*(q.y+1.)*.5)); c=mix(uColor*vec3(.85,.55,.5),vec3(1.,.82,.38),a*a*smoothstep(.7,-.7,q.y)); gl_FragColor=vec4(c*a,a*.25)*vL*uFade; }
      else if (volt > .5) { float t=floor(uTime*24.), z=(vn(vec2(q.y*3.5+vI*5.,t))-.5)*1.1; float d=abs(q.x-z); a=smoothstep(1.,.6,abs(q.y)); gl_FragColor=vec4((uColor*exp(-d*5.)*.8+vec3(.85,.8,1.)*exp(-d*26.))*a,0.)*vL*uFade; }
      else { float d=abs(q.x)*1.25+abs(q.y+.15*step(0.,-q.y)); a=smoothstep(1.,.93,d); c=mix(uColor*.45,vec3(.8,.94,1.),.15+.55*step(0.,q.x)*smoothstep(-.6,.6,q.y)+.3*smoothstep(.8,.95,d)); gl_FragColor=vec4(c*a,a*.75)*vL*uFade; }
    } else if (uStyle < 3.5) {
      vec3 gold=mix(uColor,vec3(1.,.78,.36),.5);
      if (vI < 4.) { a=smoothstep(1.,.0,abs(q.x))*smoothstep(1.,.2,q.y)*smoothstep(-1.,-.75,q.y); gl_FragColor=vec4(gold*a*.42,a*.06)*vL*uFade; }
      else { a=exp(-abs(q.x*q.y)*26.)*smoothstep(1.,.1,length(q)); gl_FragColor=vec4(gold*a,0.)*vL*uFade; }
    } else { // lá có gân; cứ ba chiếc lá một chiếc lông vũ
      float quill=step(2.,mod(vI,3.)), w=mix((1.-q.y*q.y)*.85, .62*smoothstep(-1.,-.5,q.y)*sqrt(max(0.,1.-q.y)), quill);
      a=smoothstep(w,w-.1,abs(q.x)); if (quill > .5) a*=1.-.75*step(.7,fract(q.y*4.+abs(q.x)*1.6)); float rib=smoothstep(.13,.05,abs(q.x));
      c=mix(mix(vec3(.16,.34,.09),uColor*.75,.35+.4*h),vec3(.9,.88,.78),quill)*(.62+.38*step(0.,q.x))+rib*.18; a=max(a,rib*step(abs(q.y),1.)); gl_FragColor=vec4(c*a,a*.95)*vL*uFade;
    }
  }`;

// Phần cố định của các hạt nhả liên tục; mỗi khung hình chỉ ghi đè số đổi, không tạo object mới.
const DRIP = { spread: 0.14, up: 0, gravity: 1, drag: 0.8, size: 0.15, life: 0.45, radius: 0.25, blend: 'add' };
const TAIL = { color2: 0x3a0a04, speed: 1.6, spread: 1, up: 0, gravity: -0.5, drag: 1, life: 0.7, blend: 'add' };
const EMBER = { y: 0.1, color2: 0x3a0a04, speed: 0.8, spread: 1, up: 1.8, gravity: -0.6, drag: 0.8, size: 0.11, life: 1.1, blend: 'add' };
const SUCK_LIFE = 0.3;
const SUCK = { count: 1, spread: 0, up: 0, gravity: 0, drag: 0.5, size: 0.13, life: SUCK_LIFE, radius: 0, blend: 'add' };
const DUST = { y: 0.12, count: 1, color: 0x6a5c4c, color2: 0x201c18, speed: 1.1, spread: 0.9, up: 0.9, gravity: 0.4, drag: 1.6, size: 0.55, life: 0.8, radius: 0.2, blend: 'normal' };
const BREATH = { count: 1, color: 0xb8bcc0, color2: 0x50565c, speed: 2.6, spread: 0.12, up: 0.1, gravity: -0.5, drag: 3.2, size: 0.2, life: 0.55, radius: 0.04, blend: 'normal' };
const SUNFALL = { y: 3, count: 1, color2: 0x6a3a08, speed: 4.5, spread: 0.04, up: 0, gravity: 0, drag: 0.6, size: 0.08, life: 0.6, radius: 0.2, blend: 'add' };
const GUST = { count: 1, color: 0xdfeccf, color2: 0x4a6a3a, speed: 3.4, spread: 0.08, up: 0, gravity: 0, drag: 1.8, size: 0.07, life: 0.45, radius: 0.1, blend: 'add' };
const FLAME = { y: 0.1, color2: 0x4a0c02, speed: 0.6, spread: 1, up: 2.6, gravity: -0.8, drag: 0.9, size: 0.42, life: 0.7, blend: 'add' };
const SOOT = { y: 0.8, count: 1, color: 0x2c2420, color2: 0x0e0c0b, up: 1.8, size: 1, life: 1.4, blend: 'normal' };

const SOON = 0.5, BEAT = 0.16; // giây trước lúc nổ: vùng đậm hẳn lên, rồi lóe một nhịp
const SPIKES = 90;
const SPIKE_H = 1.5;

export class Effects {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.uTime = { value: 0 };
    this.p = { x: 0, y: 0, z: 0, dir: [0, 1, 0] }; // tham số emit dùng lại, tránh cấp phát trong vòng lặp
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
    this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.kinds = [];
    const kind = (n, make, step) => {
      const pool = new Pool(() => { const o = make(); o.obj.visible = false; scene.add(o.obj); return o; });
      pool.step = step;
      // Tạo sẵn để renderer.compile() biên dịch hết shader trước khi vào trận.
      for (let i = 0; i < n; i++) pool.acquire();
      while (pool.active.length) pool.release(pool.active[0]);
      this.kinds.push(pool);
      return pool;
    };
    this.shocks = kind(12, () => this.makeShock(), this.stepShock);
    this.slashes = kind(8, () => this.makeSlash(), this.stepSlash);
    this.spikes = kind(4, () => this.makeSpikes(), this.stepSpikes);
    this.beams = kind(16, () => this.makeBeam(), this.stepBeam);
    this.meteors = kind(10, () => this.makeMeteor(), this.stepMeteor);
    this.tells = kind(10, () => this.makeTelegraph(), this.stepTelegraph);
    this.charges = kind(2, () => this.makeCharge(), this.stepCharge);
    this.wards = kind(2, () => this.makeWard(), this.stepWard);
    this.burns = kind(2, () => this.makeBurn(), this.stepBurn);
  }

  spawn(pool, duration) {
    const o = pool.acquire();
    o.t = 0;
    o.dur = duration;
    o.obj.visible = true;
    return o;
  }

  flat(fs, extra, vs = VS_FLAT) {
    const u = { uTime: this.uTime, uExt: { value: new THREE.Vector2(1, 1) }, uColor: { value: new THREE.Color() }, uCalm: CALM, ...extra };
    const mesh = new THREE.Mesh(FLAT, fxMaterial(u, vs, fs));
    mesh.position.y = 0.05;
    mesh.renderOrder = 1;
    return { mesh, u };
  }

  // ---- Sóng xung kích
  makeShock() {
    const obj = new THREE.Group();
    const { mesh, u } = this.flat(FS_SHOCK, { uK: { value: 0 }, uSeed: { value: 0 } });
    const wall = new THREE.Mesh(this.wallGeo ??= new THREE.CylinderGeometry(1, 0.93, 1, 64, 1, true).translate(0, 0.5, 0),
      fxMaterial({ uK: u.uK, uSeed: u.uSeed, uColor: u.uColor, uCalm: CALM }, 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', FS_WALL));
    wall.renderOrder = 3;
    obj.add(mesh, wall);
    return { obj, mesh, wall, u, r: 1 };
  }

  shockwave(x, z, { radius = 4, color = 0xffffff, duration = 0.6 } = {}) {
    const o = this.spawn(this.shocks, duration);
    o.obj.position.set(x, 0, z);
    o.mesh.scale.set(radius, 1, radius);
    o.r = radius;
    o.u.uColor.value.set(color);
    o.u.uSeed.value = Math.random() * 50;
    const p = this.particles;
    p.emit({ x, y: 0.2, z, count: 26, color: 0x4a4540, color2: 0x1a1816, speed: radius * 1.9, spread: 0.96, up: 0.5, gravity: 0.5, drag: 2.6, size: 0.75, life: 0.9, radius: radius * 0.25, blend: 'normal' });
    p.emit({ x, y: 0.2, z, count: 34, color, speed: radius * 2.6, spread: 1, up: 2.2, gravity: 9, drag: 1.8, size: 0.13, life: 0.75, radius: radius * 0.2 });
  }

  stepShock(o) {
    const k = clamp01(o.t / o.dur), e = 1 - (1 - k) ** 2.6;
    o.u.uK.value = k;
    o.wall.scale.set(o.r * e * 0.93 + 0.01, 0.9 * (1 - k * 0.5), o.r * e * 0.93 + 0.01);
    return k >= 1;
  }

  // ---- Vệt chém
  makeSlash() {
    const u = { uK: { value: 0 }, uSeed: { value: 0 }, uR: { value: 1 }, uArc: { value: 1 }, uColor: { value: new THREE.Color() }, uCalm: CALM };
    const obj = new THREE.Mesh(this.slashGeo ??= new THREE.PlaneGeometry(1, 1, 48, 5), fxMaterial(u, VS_SLASH, FS_SLASH));
    obj.frustumCulled = false;
    obj.renderOrder = 4;
    return { obj, u };
  }

  slash(x, z, yaw, { radius = 3, arc = 2.4, color = 0x40ffc0, duration = 0.32 } = {}) {
    const o = this.spawn(this.slashes, duration);
    o.obj.position.set(x, 0, z);
    o.obj.rotation.y = yaw;
    o.u.uR.value = radius; o.u.uArc.value = arc;
    o.u.uColor.value.set(color);
    o.u.uSeed.value = Math.random() * 50;
    const p = this.p;
    Object.assign(p, { y: 0.95, count: 2, color, color2: undefined, speed: 3.5, spread: 0.35, up: 0.8, gravity: 5, drag: 3, size: 0.13, life: 0.45, radius: 0.1, blend: 'add' });
    for (let i = 0; i < 12; i++) {
      const a = yaw + (i / 11 - 0.5) * arc;
      p.x = x + Math.sin(a) * radius * 0.88; p.z = z + Math.cos(a) * radius * 0.88;
      p.dir[0] = Math.cos(a); p.dir[1] = 0.2; p.dir[2] = -Math.sin(a);
      this.particles.emit(p);
    }
  }

  stepSlash(o) {
    o.u.uK.value = clamp01(o.t / o.dur);
    return o.t >= o.dur;
  }

  // ---- Gai xương
  makeSpikes() {
    this.spikeGeo ??= (() => {
      const k = new Kit(), B = mat(0xf2e8cc, 0, 0.5);
      k.add(tube([[0, 0, 0], [0.03, 0.55, 0.03], [-0.02, 1.05, 0.06], [0.05, SPIKE_H, 0.02]], [0.15, 0.125, 0.075, 0.002], 6, 9), B, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[0.05, 0.1, 0], [0.2, 0.4, 0.05], [0.24, 0.78, 0.02]], [0.075, 0.055, 0.002], 5, 6), B, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[-0.05, 0.1, 0], [-0.17, 0.3, -0.06], [-0.19, 0.55, -0.02]], [0.07, 0.045, 0.002], 5, 6), B, [0, 0, 0], [0, 0, 0], 1, true);
      return k.build();
    })();
    const geo = this.spikeGeo.clone();
    const delay = new THREE.InstancedBufferAttribute(new Float32Array(SPIKES), 1);
    geo.setAttribute('aDelay', delay);
    const m = makeMaterial(0x2affc0), base = m.onBeforeCompile;
    m.userData.u.uT = { value: 0 };
    m.userData.u.uEnd = { value: 1 };
    m.onBeforeCompile = function spikes(shader) {
      base.call(this, shader);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aDelay; uniform float uT, uEnd;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float rk = clamp((uT-aDelay)/.13, 0., 1.), rise = 1.-pow(max(1.-rk,0.),3.)+.16*sin(rk*3.1416);
          rise -= smoothstep(uEnd-.35, uEnd, uT+aDelay*.4);
          transformed.y -= (1.-rise)*${(SPIKE_H * 1.1).toFixed(2)};
          vPbr = vec3(0., .55, smoothstep(.7, 0., transformed.y)*.85); vObj = position;`)
        .replace('vPbr = aPbr; vObj = position;', '');
    };
    const obj = new THREE.InstancedMesh(geo, soften(m), SPIKES);
    obj.frustumCulled = false;
    obj.receiveShadow = true;
    return { obj, delay, u: m.userData.u };
  }

  // crowns > 0: xếp thành từng vành ngả ra ngoài, vành sau trồi trễ 0,09 giây, chân gai không lấp mặt sàn.
  boneSpikes(x, z, { radius = 5, duration = 1.3, crowns = 0 } = {}) {
    const o = this.spawn(this.spikes, duration);
    let n = Math.min(SPIKES, Math.round(radius * radius * 2 + 16));
    const spread = Math.min(0.28, duration * 0.3);
    o.obj.position.set(x, 0, z);
    if (crowns) n = this.placeCrowns(o, radius, crowns);
    else for (let i = 0; i < n; i++) {
      // Xoắn hướng dương phủ đều hình tròn; chừa tâm cho người đứng
      const k = Math.sqrt((i + 0.5) / n), r = 0.75 + (radius - 0.75) * k, a = i * 2.39996 + Math.random() * 0.4;
      const c = Math.cos(a), s = Math.sin(a), h = (0.8 + Math.random() * 0.6) * (0.6 + 0.5 * k);
      this.placeSpike(o, i, c * r, s * r, 0.5, 1.35, h, k * spread);
    }
    o.obj.count = n;
    o.obj.instanceMatrix.needsUpdate = o.delay.needsUpdate = true;
    o.u.uEnd.value = duration;
    this.particles.emit({ x, y: 0.15, z, count: 46, color: 0xcabd98, color2: 0x6d6350, speed: 3.2, spread: 0.5, up: 3.6, gravity: 13, drag: 0.6, size: 0.12, life: 0.9, radius: radius * 0.9, blend: 'normal' });
  }

  placeSpike(o, i, x, z, lean, width, height, delay) {
    const r = Math.hypot(x, z) || 1;
    this.e.set((z / r) * lean, Math.random() * TAU, (-x / r) * lean, 'XZY');
    this.m.compose(this.v.set(x, -0.05, z), this.q.setFromEuler(this.e), this.s.set(width, height, width));
    o.obj.setMatrixAt(i, this.m);
    o.delay.array[i] = delay;
  }

  placeCrowns(o, radius, crowns) {
    let i = 0;
    for (let c = 0; c < crowns; c++) {
      const r = radius * (c + 0.7) / crowns, n = Math.round(r * 5.6), turn = Math.random() * TAU;
      for (let k = 0; k < n && i < SPIKES; k++, i++) {
        const a = turn + ((k + Math.random() * 0.35) / n) * TAU, tall = k % 2 === 0;
        const d = r + (tall ? 0 : 0.5) + Math.random() * 0.25, h = (tall ? 1.05 + c * 0.22 : 0.6) + Math.random() * 0.25;
        this.placeSpike(o, i, Math.cos(a) * d, Math.sin(a) * d, tall ? 0.42 : 0.75, tall ? 1.45 : 1.1, h, c * 0.09 + Math.random() * 0.04);
      }
    }
    return i;
  }

  stepSpikes(o) {
    o.u.uT.value = o.t;
    o.u.uTime.value = this.uTime.value;
    return o.t >= o.dur;
  }

  // ---- Tia hút máu, chảy từ `from` sang `to`
  makeBeam() {
    if (!this.beamGeo) {
      const pos = [], uv = [], idx = [], N = 40;
      for (let s = 0; s < 5; s++) for (let i = 0; i <= N; i++) {
        const b = pos.length / 3;
        pos.push(0, 0, s, 0, 0, s); uv.push(i / N, 0, i / N, 1);
        if (i < N) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      this.beamGeo = new THREE.BufferGeometry().setIndex(idx);
      this.beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      this.beamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    }
    const u = { uTime: this.uTime, uFade: { value: 0 }, uWide: { value: 1 }, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() }, uCalm: CALM };
    const obj = new THREE.Mesh(this.beamGeo, fxMaterial(u, VS_BEAM, FS_BEAM));
    obj.frustumCulled = false;
    obj.renderOrder = 4;
    return { obj, u, from: null, to: null, drip: 0, color: 0, color2: 0 };
  }

  // Mặc định mảnh: tia của quái giăng cả chục sợi một lúc. Hút Máu truyền `width` 1 để vẫn dày.
  beam(from, to, { color = 0xff1a30, color2 = 0x500008, duration = 0.6, width = 0.45 } = {}) {
    const o = this.spawn(this.beams, duration);
    o.from = from; o.to = to; o.drip = 0; o.color = color; o.color2 = color2;
    o.u.uColor.value.set(color);
    o.u.uWide.value = width;
    this.stepBeam(o, 0);
  }

  stepBeam(o, dt) {
    const { from, to, u } = o, y = (from.rig?.height ?? 2.1) * 0.55;
    // Một đầu chết thì tia đứt, không hút tiếp từ xác.
    if (from.alive === false || to.alive === false) o.dur = Math.min(o.dur, o.t + 0.15);
    u.uFrom.value.set(from.x, y, from.z);
    u.uTo.value.set(to.x, 1.25, to.z);
    u.uFade.value = clamp01(o.t / 0.08) * clamp01((o.dur - o.t) / 0.15);
    o.drip += dt * 60 * u.uWide.value;
    const n = Math.floor(o.drip);
    if (n > 0) {
      o.drip -= n;
      const p = this.p, dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1;
      p.dir[0] = dx / l; p.dir[1] = 0.25; p.dir[2] = dz / l;
      Object.assign(p, DRIP);
      p.x = from.x; p.y = y; p.z = from.z; p.count = n; p.color = o.color; p.color2 = o.color2; p.speed = l * 2.2;
      this.particles.emit(p);
    }
    if (o.t < o.dur) return false;
    o.from = o.to = null;
    return true;
  }

  // ---- Thiên thạch
  makeMeteor() {
    const obj = new THREE.Group();
    const { mesh: ground, u } = this.flat(FS_GROUNDFIRE, { uK: { value: 0 }, uT: { value: -1 } });
    this.rockGeo ??= (() => {
      const g = new THREE.IcosahedronGeometry(1, 3), a = g.attributes.position, v = this.v;
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i);
        const n = Math.sin(v.x * 5.1 + v.y * 2.3) * Math.sin(v.y * 4.7 + v.z * 3.1) + 0.5 * Math.sin(v.z * 9.7 + v.x * 8.3);
        v.multiplyScalar(1 + n * 0.16).toArray(a.array, i * 3);
      }
      return new Kit().add(g, mat(0x5a4238, 0, 0.9, 0.12), [0, 0, 0], [0, 0, 0], 1, true).build();
    })();
    const rockMat = makeMaterial(0xff5510), ru = rockMat.userData.u;
    ru.uGlow.value = 3;
    const rock = new THREE.Mesh(this.rockGeo, rockMat);
    const comet = createComet();
    comet.u.uTime = comet.mesh.material.uniforms.uTime = this.uTime;
    const fu = { uTime: this.uTime, uT: { value: 0 }, uColor: u.uColor, uCalm: CALM };
    const fire = new THREE.Mesh(this.fireGeo ??= new THREE.IcosahedronGeometry(1, 12), fxMaterial(fu, VS_FIRE, FS_FIRE, THREE.FrontSide));
    fire.renderOrder = 3;
    obj.add(ground, rock, comet.mesh, fire);
    return { obj, ground, rock, comet, fire, u, fu, ru, r: 1, drip: 0, hit: false, smoked: false, color: 0, from: new THREE.Vector3() };
  }

  meteor(x, z, { delay = 0.8, radius = 3.5, color = 0xff5a14 } = {}) {
    const o = this.spawn(this.meteors, delay);
    o.obj.position.set(x, 0, z);
    o.r = radius; o.color = color; o.hit = o.smoked = false; o.drip = 0;
    o.ground.scale.set(radius * 1.05, 1, radius * 1.05);
    o.u.uColor.value.set(color); o.comet.u.uColor.value.set(color); o.ru.uGlowColor.value.set(color);
    // Rơi chéo từ phía trên bên phải màn hình
    o.from.set(7, 22, -9);
    o.comet.u.uDir.value.copy(o.from).normalize().negate();
    const s = radius * 0.27;
    o.rock.scale.setScalar(s);
    o.comet.u.uSize.value = s * 1.55; o.comet.u.uLen.value = 6.5;
    o.rock.visible = o.comet.mesh.visible = true;
    o.fire.visible = false;
    this.stepMeteor(o, 0);
  }

  stepMeteor(o, dt) {
    const { r, u, dur } = o, x = o.obj.position.x, z = o.obj.position.z, p = this.p;
    if (o.t < dur) {
      const k = o.t / dur, f = 1 - k ** 1.35;
      u.uK.value = k; u.uT.value = -1;
      o.rock.position.copy(o.from).multiplyScalar(f);
      o.rock.position.y += r * 0.12;
      o.comet.mesh.position.copy(o.rock.position);
      o.rock.rotation.set(o.t * 5, o.t * 3, 0);
      o.ru.uTime.value = this.uTime.value;
      o.drip += dt * 200;
      const n = Math.floor(o.drip);
      if (n > 0) {
        o.drip -= n;
        const q = o.rock.position;
        Object.assign(p, TAIL);
        p.x = x + q.x; p.y = q.y; p.z = z + q.z; p.count = n; p.color = o.color; p.size = r * 0.14; p.radius = r * 0.2;
        this.particles.emit(p);
      }
      return false;
    }
    const t = o.t - dur;
    if (!o.hit) {
      o.hit = true;
      o.rock.visible = o.comet.mesh.visible = false;
      o.fire.visible = true;
      this.shockwave(x, z, { radius: r * 1.35, color: o.color, duration: 0.6 });
      const P = this.particles;
      P.emit({ x, y: 0.4, z, count: 70, color: 0xff9038, color2: o.color, speed: r * 4.2, spread: 0.85, up: 4.5, gravity: 14, drag: 1.3, size: 0.16, life: 0.9, radius: r * 0.3 });
      P.emit({ x, y: 0.3, z, count: 34, color: 0x3a2c26, color2: 0x1a1412, speed: r * 2.6, spread: 0.7, up: 5.5, gravity: 17, drag: 0.4, size: 0.24, life: 1.2, radius: r * 0.3, blend: 'normal' });
    }
    u.uT.value = t;
    const b = clamp01(t / 0.5), g = 1 - (1 - b) ** 3;
    o.fu.uT.value = b;
    o.fire.scale.setScalar(r * (0.25 + 0.55 * g));
    o.fire.position.y = r * 0.22 + b * r * 0.35;
    o.fire.visible = b < 1;
    if (!o.smoked && b > 0.4) { // khói đến sau để không che quả cầu lửa
      o.smoked = true;
      this.particles.emit({ x, y: r * 0.4, z, count: 40, color: 0x5a4a42, color2: 0x141212, speed: r * 1.3, spread: 0.8, up: 2.2, gravity: -0.4, drag: 1.7, size: r * 0.42, life: 1.7, radius: r * 0.5, blend: 'normal' });
    }
    if (t > 0.3 && t < 1.8) { // than hồng bốc lên khi hố nguội dần
      o.drip += dt * r * 9;
      const n = Math.floor(o.drip);
      o.drip -= n;
      if (n > 0) {
        Object.assign(p, EMBER);
        p.x = x; p.z = z; p.count = n; p.color = o.color; p.radius = r * 0.8;
        this.particles.emit(p);
      }
    }
    return t >= 2.4;
  }

  // ---- Lấy đà: dấu dưới đất, vật bay quanh người và hạt, mỗi lớp một kiểu
  makeCharge() {
    const obj = new THREE.Group();
    const { mesh: mark, u } = this.flat(FS_CHARGE, { uK: { value: 0 }, uFade: { value: 1 }, uSeed: { value: 0 }, uStyle: { value: 0 }, uR: { value: 1 }, uTip: { value: new THREE.Vector3() } });
    mark.position.y = 0.06;
    if (!this.moteGeo) {
      this.moteGeo = new THREE.InstancedBufferGeometry();
      this.moteGeo.index = FLAT.index;
      this.moteGeo.setAttribute('position', FLAT.attributes.position);
      this.moteGeo.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: MOTES }, (_, i) => i), 1));
      this.moteGeo.instanceCount = MOTES;
    }
    const motes = new THREE.Mesh(this.moteGeo, fxMaterial(u, VS_MOTE, FS_MOTE));
    motes.frustumCulled = false;
    motes.renderOrder = 4;
    obj.add(mark, motes);
    return { obj, mark, motes, u, target: null, valid: null, lean: null, style: 0, r: 1, drip: 0, color: 0, color2: 0, out: 0 };
  }

  // `valid()` trả false thì tắt ngay; dùng khi chiêu bị ngắt hoặc đã tung. `style`: id lớp, bỏ trống thì theo lớp của `target`, không biết thì kiểu rune.
  // Ba kiểu gọn: 'none' không vẽ gì (chiêu tự lo), 'small' chỉ giữ dấu dưới đất thu còn nửa, 'tip' chỉ tụ hạt sáng về đầu vũ khí.
  charge(target, { radius = 3, color = 0x2ff0a4, color2 = 0x06382c, duration = 0.3, valid = null, style } = {}) {
    if (style === 'none') return;
    const o = this.spawn(this.charges, duration), { u } = o, lean = style === 'small' || style === 'tip' ? style : null;
    if (lean) style = null;
    Object.assign(o, { target, valid, r: radius * (lean === 'small' ? 0.5 : 1), drip: 0, color, color2, out: 0, lean, style: CHARGE[style ?? target.cls?.rig ?? target.def?.type] ?? 0 });
    o.mark.visible = lean !== 'tip';
    o.motes.visible = !lean;
    u.uStyle.value = o.style;
    u.uSeed.value = Math.random() * 40;
    u.uColor.value.set(color);
    this.stepCharge(o, 0);
  }

  stepCharge(o, dt) {
    const { target: a, obj, u, style } = o, k = clamp01(o.t / o.dur), yaw = a.yaw ?? 0;
    if (o.out > 0 || k >= 1 || (o.valid && !o.valid())) o.out += dt;
    const fade = 1 - clamp01(o.out / 0.12), size = o.r * (style ? 1 : 1 - 0.45 * k * k);
    obj.position.set(a.x, 0, a.z);
    obj.rotation.y = style === 4 && o.lean !== 'tip' ? yaw : 0; // chỉ làn ngắm quay theo người
    o.mark.scale.set(size, 1, size);
    u.uR.value = size;
    u.uK.value = k;
    u.uFade.value = fade * clamp01(o.t / 0.05 + 0.35);
    if ((style === 2 || o.lean === 'tip') && a.rig?.weaponTip?.isObject3D) obj.worldToLocal(a.rig.weaponTip.getWorldPosition(u.uTip.value));
    else u.uTip.value.set(0, 1.7, 0);
    if (style === 1 && !o.out) a.rig?.heat?.(0.25 + 0.6 * k);
    if (o.out > 0) {
      if (fade > 0) return false;
      o.target = o.valid = null;
      return true;
    }
    o.drip += dt * 60;
    for (; o.drip >= 1; o.drip--) if (o.lean !== 'small') this.chargeMote(o, a, k, yaw);
    return false;
  }

  // Một nhịp hạt trong 1/60 giây.
  chargeMote(o, a, k, yaw) {
    const p = this.p, t = Math.random() * TAU, d = o.r * (0.5 + 0.4 * Math.random()), c = Math.cos(t), s = Math.sin(t), sin = Math.sin(yaw), cos = Math.cos(yaw);
    p.color = o.color; p.color2 = o.color2; p.x = a.x; p.z = a.z;
    const tipped = o.lean === 'tip' || o.style === 2;
    if (!tipped && o.style === 1) {
      Object.assign(p, DUST);
      p.x += c * d * 0.7; p.z += s * d * 0.7;
      if (Math.random() < 0.55) this.particles.emit(p);
      if (Math.random() < 0.3 + 0.4 * k) { // hơi thở trắng phì ra trước mặt
        Object.assign(p, BREATH);
        p.x = a.x + sin * 0.35; p.y = (a.rig?.height ?? 2) * 0.86; p.z = a.z + cos * 0.35;
        p.dir[0] = sin; p.dir[1] = -0.12; p.dir[2] = cos;
        this.particles.emit(p);
      }
    } else if (!tipped && o.style === 3) {
      if (Math.random() > 0.5) return;
      Object.assign(p, SUNFALL);
      p.x += c * 0.7; p.z += s * 0.7;
      p.dir[0] = 0; p.dir[1] = -1; p.dir[2] = 0;
      this.particles.emit(p);
    } else if (!tipped && o.style === 4) {
      Object.assign(p, GUST);
      p.x += c * d * 0.6; p.y = 0.15 + Math.random() * 1.3; p.z += s * d * 0.6;
      p.dir[0] = -s - c * 0.3; p.dir[1] = 0.25; p.dir[2] = c - s * 0.3;
      if (Math.random() < 0.7) this.particles.emit(p);
    } else { // hồn hoặc nguyên tố bị hút về người, về đầu trượng
      Object.assign(p, SUCK);
      const tip = o.u.uTip.value, reach = tipped ? 0.9 + 0.5 * Math.random() : d, y = tipped ? tip.y + (Math.random() - 0.5) : 0.2 + Math.random() * 0.7;
      if (tipped) { p.x += tip.x; p.z += tip.z; }
      p.dir[0] = -c - s * 0.45; p.dir[1] = tipped ? (tip.y - y) / reach : 0.35; p.dir[2] = -s + c * 0.45;
      p.x += c * reach; p.y = y; p.z += s * reach; p.speed = (reach / SUCK_LIFE) * 1.3;
      this.particles.emit(p);
    }
  }

  // ---- Lá chắn: mảnh xương xoay quanh người
  makeWard() {
    const obj = new THREE.Group(), m = makeMaterial(0x2affc0), bones = [];
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(this.spikeGeo, m), a = (i / 8) * TAU;
      b.position.set(Math.cos(a) * 0.95, i % 2 ? 0.35 : 0.75, Math.sin(a) * 0.95);
      b.scale.setScalar(0.62);
      b.rotation.y = -a;
      bones.push(b);
    }
    const aura = this.createAura(0x2ff0a4, 1.5);
    obj.add(aura, ...bones);
    return { obj, aura, mu: m.userData.u, target: null, valid: null, color: 0, out: 0 };
  }

  ward(target, { color = 0x2ff0a4, duration = Infinity, valid = null } = {}) {
    const o = this.spawn(this.wards, duration);
    Object.assign(o, { target, valid, color, out: 0 });
    o.mu.uGlowColor.value.set(color);
    o.aura.material.uniforms.uColor.value.set(color).multiplyScalar(0.55);
    this.stepWard(o, 0);
  }

  stepWard(o, dt) {
    const { obj, target: a } = o;
    if (!o.out && (o.t >= o.dur || (o.valid && !o.valid()))) {
      o.out = 1e-4;
      this.particles.emit(Object.assign(this.p, { x: a.x, y: 1, z: a.z, count: 30, color: 0xd9ceb0, color2: 0x5c5340, speed: 5, spread: 1, up: 2, gravity: 13, drag: 1, size: 0.13, life: 0.8, radius: 0.9, blend: 'normal' }));
    }
    if (o.out) o.out += dt;
    const k = Math.min(1 - (1 - clamp01(o.t / 0.25)) ** 3, 1 - clamp01(o.out / 0.2));
    obj.position.set(a.x, 0, a.z);
    obj.rotation.y = o.t * 2.6;
    obj.scale.setScalar(Math.max(k, 0.001));
    o.mu.uTime.value = this.uTime.value;
    if (k > 0 || o.out < 0.2) return false;
    o.target = o.valid = null;
    return true;
  }

  // ---- Đất cháy
  makeBurn() {
    const { mesh, u } = this.flat(FS_GROUNDFIRE, { uK: { value: 1 }, uT: { value: 0 } });
    return { obj: mesh, u, r: 1, drip: 0, color: 0 };
  }

  burn(x, z, { radius = 5, color = 0xff6a1a, duration = 5 } = {}) {
    const o = this.spawn(this.burns, duration);
    o.r = radius; o.color = color; o.drip = 0;
    o.obj.position.x = x; o.obj.position.z = z;
    o.obj.scale.set(radius * 1.15, 1, radius * 1.15);
    o.u.uColor.value.set(color);
    this.stepBurn(o, 0);
  }

  stepBurn(o, dt) {
    const over = o.t - o.dur, { x, z } = o.obj.position, p = this.p;
    // Giữ nham thạch ở đoạn còn nóng của hố va chạm, hết giờ mới cho nguội.
    o.u.uT.value = over > 0 ? 0.25 + over * 1.6 : 0.25 + 0.08 * Math.sin(o.t * 9) + 0.05 * Math.sin(o.t * 23);
    if (over < 0) {
      o.drip += dt * o.r * 16;
      const n = Math.floor(o.drip);
      o.drip -= n;
      if (n > 0) {
        Object.assign(p, FLAME);
        p.x = x; p.z = z; p.count = n; p.color = o.color; p.radius = o.r * 0.9;
        this.particles.emit(p);
        if (Math.random() < 0.2) this.particles.emit(Object.assign(p, SOOT));
      }
    }
    return over >= 1.4;
  }

  // ---- Vùng cảnh báo
  makeTelegraph() {
    const { mesh, u } = this.flat(FS_TELEGRAPH, { uShape: { value: new THREE.Vector4() }, uType: { value: 0 }, uK: { value: 0 }, uFade: { value: 1 }, uFlash: { value: 0 }, uFill: { value: 1 }, uMinor: { value: 0 }, uRim: { value: 0 }, uLoud: { value: 1 }, uBeat: { value: 0 }, uCalm: { value: 1 } }, VS_TELEGRAPH); // báo đòn không bao giờ mờ theo chiêu
    mesh.position.y = 0.07;
    // Viền luôn thấy: cùng hình, vẽ sau mọi chiêu của mình.
    const rim = new THREE.Mesh(FLAT, fxMaterial({ ...u, uRim: { value: 1 } }, VS_TELEGRAPH, FS_TELEGRAPH));
    rim.renderOrder = 6;
    mesh.add(rim);
    return { obj: mesh, u, gen: 0, cancelT: -1 };
  }

  /** `minor`: mọi đòn không phải của boss, vẽ nhẹ hơn một bậc. Màu mặc định đỏ thẫm lạnh, khác hẳn cam lửa của chiêu người chơi. */
  telegraph(shape, duration, color = 0xe0103c, minor = false) {
    const o = this.spawn(this.tells, duration), { obj, u } = o, S = u.uShape.value;
    const gen = ++o.gen;
    o.cancelT = -1;
    u.uColor.value.set(color);
    u.uMinor.value = minor ? 1 : 0;
    obj.renderOrder = minor ? 0.5 : 2.5; // lòng vùng: trên dấu đất, dưới chiêu của mình; của boss còn trên cả lớp chiêu sát đất
    let ex, ez, x = shape.x, z = shape.z;
    obj.rotation.y = shape.yaw ?? 0;
    if (shape.type === 'line') {
      u.uType.value = 2; S.set(shape.width, shape.length, 0, 0);
      ex = shape.width / 2 + 1; ez = shape.length / 2 + 1;
      // Hình bắt đầu tại x,z nên tâm decal lùi nửa chiều dài
      x += Math.sin(shape.yaw) * shape.length / 2; z += Math.cos(shape.yaw) * shape.length / 2;
    } else {
      if (shape.type === 'cone') { u.uType.value = 1; S.set(shape.radius, shape.arc / 2, 0, 0); }
      else if (shape.type === 'ring') { u.uType.value = 3; S.set(shape.inner, shape.outer, 0, 0); }
      else { u.uType.value = 0; S.set(shape.radius, 0, 0, 0); }
      ex = ez = (shape.outer ?? shape.radius) + 1;
    }
    obj.position.x = x; obj.position.z = z;
    obj.scale.set(ex, 1, ez);
    u.uExt.value.set(ex, ez);
    o.reach = shape.type === 'line' ? shape.length / 2 : ex - 1;
    o.shape = shape;
    u.uLoud.value = 1; // hiện ra thì rõ một nhịp rồi mới lùi
    this.stepTelegraph(o, 0);
    // gen chống việc hủy nhầm khi decal đã được cấp cho đòn khác
    return { cancel: () => { if (o.gen === gen && o.cancelT < 0) o.cancelT = o.t; } };
  }

  // Vùng nào chồng lên nhau thì chia nhau độ đậm của lõi; `crowd`: đang chồng với mấy vùng, kể cả mình.
  thinTells() {
    const { active } = this.tells;
    for (const a of active) {
      let n = 0;
      const p = a.obj.position;
      for (const b of active) if (Math.hypot(p.x - b.obj.position.x, p.z - b.obj.position.z) < a.reach + b.reach) n++;
      a.crowd = n;
      a.u.uFill.value = a.u.uMinor.value ? 1 / n : n ** -0.7;
    }
  }

  // Đậm khi là đòn của boss, sắp nổ, hoặc người chơi đang đứng trong; không thì lùi, càng chồng nhau càng mờ.
  loud(o) {
    const { x, z } = HERO.value;
    return !o.u.uMinor.value || o.dur - o.t < SOON || inShape(o.shape, x, z, 0.45) ? 1 : o.crowd > 1 ? 0.24 : 0.7;
  }

  stepTelegraph(o, dt) {
    const { u } = o;
    u.uLoud.value += (this.loud(o) - u.uLoud.value) * Math.min(1, dt * 14);
    u.uBeat.value = o.t < o.dur ? clamp01(1 - (o.dur - o.t) / BEAT) ** 2 : 0;
    if (o.cancelT >= 0) {
      u.uFade.value = 1 - clamp01((o.t - o.cancelT) / 0.15);
      return u.uFade.value <= 0;
    }
    const over = Math.max(0, o.t - o.dur) / 0.2;
    u.uK.value = clamp01(o.t / o.dur);
    u.uFlash.value = over > 0 ? 1 - over : 0;
    u.uFade.value = clamp01(o.t / 0.08 + 0.3) * (1 - clamp01(over));
    return over >= 1;
  }

  // ---- Vòng rune
  createAura(color, radius) {
    const { mesh, u } = this.flat(FS_AURA);
    mesh.scale.set(radius, 1, radius);
    u.uColor.value.set(color);
    return mesh;
  }

  // Đổi vùng: hai vùng chung hệ tọa độ nên hiệu ứng dở dang không được theo sang.
  clear() {
    for (const pool of this.kinds) {
      while (pool.active.length) {
        const o = pool.active[pool.active.length - 1];
        o.obj.visible = false;
        pool.release(o);
      }
    }
  }

  update(dt, time) {
    this.uTime.value = time;
    if (this.tells) { this.thinTells(); settle(dt); } // bộ chung chạy đầu khung; các lớp mượn hàm này chỉ góp số
    for (const pool of this.kinds) {
      if (pool !== this.tells) note(pool.active.length);
      for (let i = pool.active.length - 1; i >= 0; i--) {
        const o = pool.active[i];
        o.t += dt;
        if (pool.step.call(this, o, dt)) { o.obj.visible = false; pool.release(o); }
      }
    }
  }
}
