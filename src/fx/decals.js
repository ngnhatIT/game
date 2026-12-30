import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { fxMaterial } from './particles.js';
import { scarOf } from './scars.js';

const MAX = 96, Y = 0.02;
const LIVE = 72, LEAVE = 1.2, LONGEST = 15, SHORTEST = 6, FLICKER = 2; // quá LIVE dấu thì dấu cũ nhất mờ nốt trong LEAVE giây, nhường chỗ chứ không tắt phụt; vết nứt, cháy, máu sống ít nhất SHORTEST giây, trừ vệt chớp dưới FLICKER giây gọi liên tục
const BRIEF = 4; // dấu ngắn hơn chừng này tự tan sớm, khỏi giục
// Thứ tự khớp nhánh trong shader; `life` là giây, vết nóng nguội xong từ sớm rồi mới mờ hẳn.
const KINDS = {
  crack: { id: 0, color: 0xff6a1a, life: 8 },
  scorch: { id: 1, color: 0xff5a14, life: 11 },
  blood: { id: 2, color: 0x5c0305, life: 16 },
  rune: { id: 3, color: 0x3dffb0, life: 2.5 },
};
// Vết nứt có bốn dáng theo hệ: rễ than hồng (mặc định khi màu là lửa hay máu), đá vỡ phiến, băng rạn, khía thánh. Lớp nào muốn chọn thẳng thì truyền `way`.
const WAYS = { root: 0, stone: 1, ice: 2, holy: 3 }, WAY_OF = { burn: 'root', blood: 'root', frost: 'ice', shock: 'ice', holy: 'holy' };
const C = new THREE.Color();
const TAU = Math.PI * 2;

// Khoảng cách có dấu được nén vào 8 bit: 0.5 là đúng mép, dương là bên trong.
const RANGE = { crack: 0.06, blood: 0.12 };

// Đoạn thẳng thuôn dần, từ (ax, ay) rộng `wa` tới (bx, by) rộng `wb`; giữ giá trị lớn nhất nên các nét tự hợp lại. `pad`: vẽ quá mép bao xa.
const stroker = (n) => (field, pad, ax, ay, bx, by, wa, wb) => {
  const px = (v) => ((v + 1) / 2) * n, m = pad + Math.max(wa, wb), dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const x0 = Math.max(0, Math.floor(px(Math.min(ax, bx) - m))), x1 = Math.min(n - 1, Math.ceil(px(Math.max(ax, bx) + m)));
  const y0 = Math.max(0, Math.floor(px(Math.min(ay, by) - m))), y1 = Math.min(n - 1, Math.ceil(px(Math.max(ay, by) + m)));
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const x = ((i + 0.5) / n) * 2 - 1, y = ((j + 0.5) / n) * 2 - 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l2));
    const d = wa + (wb - wa) * t - Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d > field[j * n + i]) field[j * n + i] = d;
  }
};

// Nhiễu bốn tầng, 0 tới 1.
const noiser = (rng) => {
  const lattice = new Float32Array(64 * 64);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rng.next();
  const vn = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const at = (i, j) => lattice[((iy + j) & 63) * 64 + ((ix + i) & 63)];
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  };
  return (x, y) => (vn(x, y) * 8 + vn(x * 2.1 + 9, y * 2.1) * 4 + vn(x * 4.3, y * 4.3 + 5) * 2 + vn(x * 8.7 + 3, y * 8.7)) / 15;
};

/** Một ảnh n x n chứa cả ba hoa văn: R nứt, G máu, B cháy, A nhiễu. Nướng sẵn để mỗi pixel chỉ tốn 1-2 lần đọc. */
export function bakeMarks(n) {
  const rng = makeRng(90210), crack = new Float32Array(n * n).fill(-1), blood = new Float32Array(n * n).fill(-1);
  const stroke = stroker(n);
  const branch = (x, y, a, w, reach, depth) => {
    const home = a;
    while (w > 0.004) {
      a += (rng.chance(0.5) ? 1 : -1) * rng.range(0.15, 0.75) + (home - a) * 0.7; // gãy góc như đá, không uốn như rễ cây
      const s = rng.range(0.07, 0.17), nx = x + Math.cos(a) * s, ny = y + Math.sin(a) * s;
      if (Math.hypot(nx, ny) > reach) return;
      const next = w * rng.range(0.74, 0.9);
      stroke(crack, RANGE.crack, x, y, nx, ny, w, next);
      x = nx; y = ny; w = next;
      if (depth < 2 && rng.chance(0.36)) branch(x, y, a + (rng.chance(0.5) ? 1 : -1) * rng.range(0.6, 1.2), w * 0.6, reach, depth + 1);
    }
  };
  for (let i = 0; i < 7; i++) branch(0, 0, (i / 7) * TAU + rng.range(-0.3, 0.3), rng.range(0.032, 0.05), rng.range(0.66, 0.93), 0);
  // Vài đường cung nối các nhánh để mặt đá vỡ thành phiến.
  for (let i = 0; i < 7; i++) {
    const r = rng.range(0.16, 0.5), a = rng.range(0, TAU), arc = rng.range(0.5, 1.1);
    for (let k = 0; k < 4; k++) {
      const p = (q) => { const b = a + (arc * q) / 4, e = r * (1 + 0.14 * Math.sin(b * 17 + i)); return [Math.cos(b) * e, Math.sin(b) * e]; };
      stroke(crack, RANGE.crack, ...p(k), ...p(k + 1), 0.011 - k * 0.002, 0.009 - k * 0.002);
    }
  }

  for (let i = 0; i < 22; i++) {
    const a = rng.range(0, TAU), r = 0.42 * Math.sqrt(rng.next());
    stroke(blood, RANGE.blood, Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2, rng.range(0.08, 0.17), 0.08);
  }
  // Tia bắn: cuống mảnh, giọt tròn ở đầu, kèm giọt rời phía trước.
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, TAU), c = Math.cos(a), s = Math.sin(a), r = rng.range(0.5, 0.78), w = rng.range(0.01, 0.034);
    if (rng.chance(0.6)) stroke(blood, RANGE.blood, c * 0.22, s * 0.22, c * r, s * r, w * 1.6, w * 0.45);
    stroke(blood, RANGE.blood, c * r, s * r, c * (r + w * 1.4), s * (r + w * 1.4), w, w * 0.75);
    const f = Math.min(0.93, r + rng.range(0.06, 0.2));
    stroke(blood, RANGE.blood, c * f, s * f, c * (f + w), s * (f + w), w * 0.5, w * 0.3);
  }

  const fbm = noiser(rng);
  const out = new Uint8Array(n * n * 4), sdf = (d, range) => Math.round(255 * Math.min(1, Math.max(0, 0.5 + d / (2 * range))));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const o = j * n + i, x = ((i + 0.5) / n) * 2 - 1, y = ((j + 0.5) / n) * 2 - 1, r = Math.hypot(x, y) || 1e-6;
    const noise = fbm(x * 7 + 20, y * 7 + 20);
    // Vệt muội kéo dài theo tia nổ: nhiễu lấy theo hướng, gần như không đổi theo bán kính.
    const ray = fbm((x / r) * 5 + 20 + r, (y / r) * 5 + 40);
    const soot = 1 - THREE.MathUtils.smoothstep(r, 0.3 + ray * 0.5, 0.52 + ray * 0.95);
    const rim = 1 - THREE.MathUtils.smoothstep(r, 0.8, 0.98);
    out[o * 4] = sdf(crack[o], RANGE.crack);
    out[o * 4 + 1] = sdf(blood[o], RANGE.blood);
    out[o * 4 + 2] = Math.round(255 * soot * rim * (0.72 + 0.28 * noise));
    out[o * 4 + 3] = Math.round(255 * noise);
  }
  return out;
}

/** Ảnh thứ hai cho ba dáng nứt còn lại: R đá vỡ phiến, G băng rạn, B khía thánh, A sắc riêng của từng phiến đá; cùng cách nén khoảng cách với kênh nứt. */
export function bakeWays(n) {
  const rng = makeRng(4417), stroke = stroker(n), field = () => new Float32Array(n * n).fill(-1), stone = field(), ice = field(), holy = field();
  const draw = (f, ax, ay, bx, by, wa, wb) => stroke(f, RANGE.crack, ax, ay, bx, by, wa, wb), at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  // Đá: ô vỡ không đều, càng gần tâm càng vụn; khe hở ở giữa rồi khép dần, đứt quãng ra ngoài. A giữ độ nghiêng riêng của từng phiến.
  const fbm = noiser(rng), seeds = Array.from({ length: 34 }, (_, i) => [...at(i * 2.4 + rng.range(-0.5, 0.5), 0.98 * ((i + 0.6) / 34) ** 0.72), rng.next()]), tilt = new Float32Array(n * n), cells = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x0 = ((i + 0.5) / n) * 2 - 1, y0 = ((j + 0.5) / n) * 2 - 1, x = x0 + (fbm(x0 * 5 + 20, y0 * 5 + 20) - 0.5) * 0.16, y = y0 + (fbm(x0 * 5 + 40, y0 * 5 + 30) - 0.5) * 0.16;
    let near = 9, next = 9, who = 0;
    for (const [sx, sy, id] of seeds) { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d < near) { next = near; near = d; who = id; } else if (d < next) next = d; }
    const o = j * n + i, r = Math.hypot(x0, y0), gap = fbm(x0 * 4 + 50, y0 * 4 + 10);
    cells[o] = (Math.sqrt(next) - Math.sqrt(near)) / 2;
    stone[o] = 0.042 * (1 - r * 0.9) - 0.05 * Math.max(0, r - 0.45 - gap * 0.4) - 0.022 * gap - cells[o];
    tilt[o] = who;
  }
  // Băng: vài tia dài gãy khúc như mặt hồ nứt, mảnh và gắt, lẫn mạng rạn mờ giữa các tia.
  for (let i = 0; i < 7; i++) {
    let a = (i / 7) * TAU + rng.range(-0.38, 0.38), [x, y] = [0, 0], w = rng.range(0.011, 0.021);
    for (const reach = rng.range(0.55, 0.93); Math.hypot(x, y) < reach && w > 0.002;) {
      const s = rng.range(0.1, 0.24), [dx, dy] = at(a, s), m = w * rng.range(0.62, 0.85);
      if (Math.hypot(x + dx, y + dy) > 0.94) break;
      draw(ice, x, y, x + dx, y + dy, w, m);
      if (rng.chance(0.6)) { const [bx, by] = at(a + (rng.chance(0.5) ? 1 : -1) * rng.range(0.45, 1.15), rng.range(0.08, 0.26)); if (Math.hypot(x + dx + bx, y + dy + by) < 0.94) draw(ice, x + dx, y + dy, x + dx + bx, y + dy + by, m * 0.7, 0.001); }
      x += dx; y += dy; w = m; a += rng.range(-0.3, 0.3);
    }
  }
  for (let o = 0; o < n * n; o++) { const r = Math.hypot(((o % n) + 0.5) / n * 2 - 1, (Math.floor(o / n) + 0.5) / n * 2 - 1); ice[o] = Math.max(ice[o], 0.006 - 0.03 * Math.max(0, r - 0.5) - cells[o]); }
  // Khía thánh: nhát đục hình nêm rời nhau tỏa như mặt trời, dài ngắn xen kẽ, chừa lòng.
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + rng.range(-0.13, 0.13), long = i % 3 === 0, from = rng.range(0.1, 0.3), to = long ? rng.range(0.78, 0.92) : rng.range(0.4, 0.66), mid = from + (to - from) * rng.range(0.15, 0.4), w = (long ? 0.036 : 0.022) * rng.range(0.75, 1.2), lean = a + rng.range(-0.06, 0.06);
    draw(holy, ...at(a, from), ...at(a, mid), 0.003, w);
    draw(holy, ...at(a, mid), ...at(lean, to), w, 0.001);
    if (rng.chance(0.55)) draw(holy, ...at(lean, mid), ...at(lean + rng.range(-0.22, 0.22), mid + rng.range(0.1, 0.2)), w * 0.45, 0.001); // mẻ cạnh
  }
  const out = new Uint8Array(n * n * 4).fill(255);
  tilt.forEach((v, i) => { out[i * 4 + 3] = 255 * v; });
  [stone, ice, holy].forEach((f, c) => f.forEach((d, i) => { out[i * 4 + c] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + d / (2 * RANGE.crack)))); }));
  return out;
}

const VS = /* glsl */`
  attribute vec4 aInfo; attribute vec4 aTint; uniform float uTime;
  varying vec2 vP; varying vec4 vInfo; varying vec3 vTint; varying float vR, vFade, vWay;
  void main(){
    float age=uTime-aInfo.y;
    if (aInfo.z <= 0. || age < 0. || age >= aInfo.z) { gl_Position=vec4(2.,2.,2.,1.); return; }
    vP=position.xz; vInfo=vec4(aInfo.x, age, age/aInfo.z, fract(aInfo.w)); vTint=aTint.rgb; vWay=aTint.a; vR=length(instanceMatrix[0].xyz);
    vFade=smoothstep(0.,floor(aInfo.w)*.1,aInfo.z-age); // phần nguyên của seed: mờ trong mấy phần mười giây
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`;

const FS = /* glsl */`
  uniform sampler2D uMarks, uWays; uniform float uTime;
  varying vec2 vP; varying vec4 vInfo; varying vec3 vTint; varying float vR, vFade, vWay;
  float line(float x, float w){ float e=fwidth(x)+1e-4; return smoothstep(w+e, w-e*.2, abs(x)); }
  float glyph(vec2 q, float id){
    vec2 g=q*vec2(3.,4.), i=floor(g), f=fract(g)-.5; float s=0.;
    if (h21(i+id*7.1)>.42) s=max(s, smoothstep(.2,.1,abs(f.x)));
    if (h21(i+id*3.7+9.)>.62) s=max(s, smoothstep(.2,.1,abs(f.y)));
    return s*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }
  float star(float a, float r){ // sao bảy cánh bán kính 1: mỗi cung chạm hai cạnh kề
    float m=abs(mod(a,.897598)-.448799);
    return min(abs(r*cos(m)-.62349), abs(r*cos(.897598-m)-.62349)); }
  void main(){
    float r=length(vP); if (r>1.) discard;
    float kind=vInfo.x, age=vInfo.y, k=vInfo.z, seed=vInfo.w;
    // Lật gương theo seed: cùng một ảnh nhưng hai vết cạnh nhau không trùng hình.
    vec2 uv=vec2(vP.x*(fract(seed*7.3)>.5?-1.:1.), vP.y)*.5+.5;
    vec4 m=texture2D(uMarks, uv);
    float fade=vFade, a=0.; vec3 c=vec3(0.);
    if (kind < .5) {
      float grow=1.-pow(max(1.-age/.22,0.),3.), open=smoothstep(grow*1.05, grow*1.05-.18, r);
      float stone=step(.5,vWay)*step(vWay,1.5), ice=step(1.5,vWay)*step(vWay,2.5), holy=step(2.5,vWay); vec4 w=texture2D(uWays, uv+(m.a-.5)*vec2(.05,-.04)*step(1.5,vWay)); // mép rung theo vân, không thẳng tắp như hình vẽ
      float d=(mix(m.r,dot(w.rgb,vec3(stone,ice,holy)),step(.5,vWay))-.5)*${(RANGE.crack * 2).toFixed(3)}, aa=fwidth(d)+.0008;
      d-=(1.-open)*.05+(1.-vFade)*.02+smoothstep(2.5,8.,vR)*.013*(1.-r); // khép dần từ nhánh mảnh vào; vết to thì khe không phình theo
      float gap=smoothstep(-aa,aa,d), near=exp(min(d,0.)*42.);
      // Lõi nguội từ đầu nhánh vào tâm; phần sâu nhất còn đỏ lâu nhất.
      float heat=exp(-age*(.32+r*1.1))*open, pulse=.8+.35*sin(uTime*2.6+m.a*14.);
      float deep=smoothstep(.003,.026,d);
      vec2 tl=vec2(dFdx(d),dFdy(d))/aa; float lip=max(0.,dot(tl,vec2(.7,-.7)))*near*(1.-gap);
      vec3 hot=mix(vTint*.55, vTint+vec3(.25,.2,.16), heat*heat);
      c=hot*gap*heat*(.12+2.6*deep)*pulse + vTint*near*near*(1.-gap)*heat*.16 + vec3(.05,.052,.06)*lip*open;
      a=max(gap*.94, near*.6*open*(.6+.6*m.a)+smoothstep(.6,0.,r)*.38*open);
      if (stone > .5) { // phiến đá vênh: mỗi phiến nghiêng một phía nên sáng tối khác nhau, ít than
        float dust=smoothstep(.92,.3,r+(m.a-.5)*.8)*open;
        c=c*.6+vec3(.095,.09,.084)*w.a*w.a*(.6+.8*m.a)*dust*(1.-gap)+vec3(.16,.155,.15)*lip*open*dust; a=max(gap*.96, dust*(.62-.4*w.a));
      } else if (ice > .5) { // sương đóng trắng quanh khe, khe hắt lạnh rồi đục dần
        float rime=smoothstep(.95,.1,r+(m.a-.5)*.9)*open*smoothstep(0.,.35,age+.1); vec3 cold=mix(vTint,vec3(.62,.8,.95),.6);
        c=cold*(gap*(.16+.9*exp(-age*.7))+near*near*(1.-gap)*.2+rime*(.05+.3*m.a*m.a+.16*w.a*m.a))+vTint*exp(-age*7.)*smoothstep(.9,0.,r)*.5; a=max(gap*.4, rime*.45);
      } else if (holy > .5) { // nhát đục cháy cạnh: lòng còn sáng vàng rất lâu, mép sém nâu
        float glow=exp(-age*(.16+.25*r))*(.8+.2*sin(uTime*2.+m.a*9.));
        c=(vTint+vec3(.2,.16,.08))*gap*open*glow*(.12+1.3*deep)*(.35+1.1*m.a)+vTint*near*near*(1.-gap)*glow*.22+vec3(.09,.06,.03)*lip*open; a=max(gap*.9, near*.62*open+smoothstep(.45,0.,r)*.3*open);
      }
      c+=vTint*exp(-age*9.)*exp(-r*2.6)*smoothstep(.95,.2,r)*.8;
    } else if (kind < 1.5) {
      float heat=exp(-age*.55), n=vn(vP*vR*5.+seed*40.);
      float soot=m.b*smoothstep(0.,.12,age+.05);
      vec2 q=vP*vR*3.4+seed*40.+n*.8;
      float vein=1.-abs(vn(q)*2.-1.), fine=1.-abs(vn(q*2.7+9.)*2.-1.);
      // Than hồng chạy theo khe, không loang thành mảng.
      float ember=(smoothstep(.8,.98,vein)+smoothstep(.86,1.,fine)*.7)*smoothstep(.35,.62,m.a+heat*.2)*smoothstep(.72,.1,r)*heat;
      float glint=.55+.6*vn(vec2(n*9.+uTime*1.7, seed*30.+m.a*20.));
      // Tro xám ở tâm nguội, viền muội đen hơn.
      float ash=smoothstep(.45,.05,r)*(1.-heat)*smoothstep(.45,.7,n)*.6;
      c=mix(vTint*.8, vTint+vec3(.3,.16,.05), heat)*ember*glint*1.9 + vTint*exp(-age*5.)*smoothstep(.75,0.,r)*.9 + vec3(.022,.021,.02)*ash;
      a=min(1.,soot*1.25)*(.9-.3*ash);
    } else if (kind < 2.5) {
      float grow=1.-pow(max(1.-age/.35,0.),3.), d=(m.g-.5)*${(RANGE.blood * 2).toFixed(3)};
      d-=(1.-grow)*.1+smoothstep(grow*1.05-.1,grow*1.05,r)*.3*step(grow,.999);
      float aa=fwidth(d)+.001, wet=exp(-age*.28), body=smoothstep(-aa,aa,d);
      float rim=smoothstep(.03,0.,d); // máu khô sẫm ở mép
      vec2 g=vec2(dFdx(d),dFdy(d))/aa;
      float gloss=pow(max(0.,dot(g,vec2(.6,-.6))),3.)*smoothstep(0.,.015,d)*smoothstep(.05,.02,d);
      float sheen=smoothstep(.5,.75,m.a)*smoothstep(.02,.06,d);
      c=vTint*body*(.16+.12*wet)*(1.-.55*rim) + vec3(.17,.15,.15)*(gloss*.5+sheen*.1)*wet*body;
      a=body*(.8+.12*rim);
    } else {
      float ang=atan(vP.y,vP.x), spin=uTime*.22, draw=clamp(age/.35,0.,1.);
      float t=ang/6.28318*21.+spin*2., id=floor(t);
      float band=line(r-.95,.011)+line(r-.75,.007)+line(r-.27,.007);
      band+=glyph(vec2((fract(t)-.2)/.6,(r-.78)/.14), mod(id,21.)+floor(seed*50.))*1.15;
      band+=line(star(ang-spin,r/.735),.009)*step(r,.735)*.95;
      band+=line(star(ang+spin+.45,r/.27),.02)*step(r,.27)*.7;
      // Nét được khắc quanh vòng, đầu bút sáng rực.
      float turn=fract(ang/6.28318+.5+seed), pen=exp(-abs(turn-draw)*26.)*step(draw,.999);
      band*=smoothstep(draw+.004,draw-.004,turn*.999);
      float burn=smoothstep(k*1.5-.62,k*1.5-.42,m.a), edge=burn*smoothstep(k*1.5-.22,k*1.5-.42,m.a)*step(.3,k);
      float mist=smoothstep(1.,.2,r)*m.a*.2+exp(-pow((r-.95)*13.,2.))*.22;
      c=vTint*((band*(1.35+edge*2.+exp(-age*4.)*1.6)+mist*draw)*burn+band*pen*2.)*(.88+.12*sin(uTime*5.));
      a=smoothstep(1.,.45,r)*.34*burn*draw; fade=smoothstep(1.,.8,k);
    }
    gl_FragColor=vec4(c, a)*fade*smoothstep(1.,.96,r);
  }`;

export class Decals {
  constructor(scene) {
    this.time = 0;
    const texture = (data, n) => {
      const t = new THREE.DataTexture(data, n, n);
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    };
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const attr = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * size), size).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    };
    this.info = attr('aInfo', 4); // loại, lúc sinh, tuổi thọ (0 = trống), seed kèm giờ mờ
    this.color = attr('aTint', 4); // màu, dáng nứt
    this.uniforms = { uTime: { value: 0 }, uMarks: { value: texture(bakeMarks(512), 512) }, uWays: { value: texture(bakeWays(256), 256) } };
    const material = fxMaterial(this.uniforms, VS, FS);
    material.polygonOffset = true;
    material.polygonOffsetFactor = material.polygonOffsetUnits = -2;
    const mesh = this.mesh = new THREE.InstancedMesh(geo, material, MAX);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 0; // dưới mọi hiệu ứng đất (1 trở lên) và sương (11)
    scene.add(mesh);
  }

  // Chỗ trống, không có thì dấu sắp hết hạn nhất. Đông quá thì giục dấu cũ nhất mờ đi trước.
  slot() {
    const a = this.info.array, now = this.time;
    let free = -1, soon = 0, least = Infinity, live = 0, old = -1, born = Infinity;
    for (let i = 0; i < MAX; i++) {
      const j = i * 4, left = a[j + 1] + a[j + 2] - now;
      if (!a[j + 2] || left <= 0) { if (free < 0) free = i; continue; }
      live++;
      if (left < least) { least = left; soon = i; }
      if (a[j + 2] >= BRIEF && left > Math.floor(a[j + 3]) / 10 && a[j + 1] < born) { born = a[j + 1]; old = j; } // còn nguyên đậm mới giục: đang mờ thì đã sắp đi rồi
    }
    if (live >= LIVE && old >= 0 && now + LEAVE < a[old + 1] + a[old + 2]) {
      a[old + 3] = LEAVE * 10 + (a[old + 3] % 1);
      a[old + 2] = now - a[old + 1] + LEAVE;
    }
    return free < 0 ? soon : free;
  }

  /** `way`: dáng nứt trong WAYS (root, stone, ice, holy), chỉ cho `crack`; bỏ trống thì đoán theo màu, màu lạ là đá vỡ phiến. `life`: giây, chiêu nhỏ 6 tới 8, chiêu lớn 12 tới 15; hơn một phần ba cuối mờ dần. */
  add(x, z, { kind = 'scorch', radius = 2, color, life, way, yaw = Math.random() * TAU } = {}) {
    const K = KINDS[kind], i = this.slot(), m = this.mesh.instanceMatrix.array, o = i * 16;
    const c = Math.cos(yaw) * radius, s = Math.sin(yaw) * radius;
    m[o] = c; m[o + 2] = -s; m[o + 5] = 1; m[o + 8] = s; m[o + 10] = c;
    m[o + 12] = x; m[o + 13] = Y; m[o + 14] = z; m[o + 15] = 1;
    const a = this.info.array, j = i * 4;
    a[j] = K.id; a[j + 1] = this.time; a[j + 2] = Math.min(LONGEST, Math.max(life ?? K.life, kind !== 'rune' && !(life < FLICKER) ? SHORTEST : 0)); a[j + 3] = Math.ceil(a[j + 2] * 3.8) + Math.random() * 0.99;
    C.set(color ?? K.color).toArray(this.color.array, i * 4);
    this.color.array[i * 4 + 3] = WAYS[way ?? WAY_OF[scarOf(color ?? K.color)] ?? 'stone'];
    this.mesh.instanceMatrix.needsUpdate = this.info.needsUpdate = this.color.needsUpdate = true;
  }

  update(time) {
    if (time < this.time) this.clear(); // hết màn hình chờ, đồng hồ game chạy lại từ 0
    this.time = this.uniforms.uTime.value = time;
  }

  clear() {
    this.info.array.fill(0);
    this.info.needsUpdate = true;
  }
}
