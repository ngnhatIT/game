// Tranh bóng cho ký ức, vẽ bằng SVG 1600 x 900. Chữ nằm ở phần dưới nên hình dồn vào khoảng y < 640.
// `data-b="n"`: hiện từ câu thứ n; `data-x="n"`: tắt từ câu thứ n. Lớp `far`, `mid`, `near` trôi chậm khác nhau.
const INK = '#07080b';
let uid = 0; // mỗi tranh một bộ id gradient, vì sổ và cảnh kể có thể cùng nằm trong trang

const g = (attrs, ...inner) => `<g ${attrs}>${inner.join('')}</g>`;
const at = (x, y, s, ...inner) => `<g transform="translate(${x} ${y}) scale(${Array.isArray(s) ? s.join(' ') : s})">${inner.join('')}</g>`;
const from = (n, ...inner) => g(`data-b="${n}"`, ...inner);
const until = (n, ...inner) => g(`data-x="${n}"`, ...inner);
const path = (d, fill = INK, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, color, w, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const rect = (x, y, w, h, fill = INK, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const dot = (x, y, r, fill = INK, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
/** Dãy số giả ngẫu nhiên cố định, để tranh lần nào mở cũng giống nhau. */
const noise = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

class Plate {
  constructor() { this.n = ++uid; this.defs = []; }
  /** Vầng sáng tròn mềm. */
  glow(x, y, r, color, k = 1, cls = 'lamp') {
    const id = `p${this.n}g${this.defs.length}`;
    this.defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${k}"/><stop offset=".35" stop-color="${color}" stop-opacity="${k * 0.38}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`);
    return dot(x, y, r, `url(#${id})`, `class="${cls}"`);
  }
  fade(stops, x2 = 0, y2 = 1) {
    const id = `p${this.n}g${this.defs.length}`;
    this.defs.push(`<linearGradient id="${id}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`);
    return `url(#${id})`;
  }
  sky(...stops) { return rect(-100, -60, 1800, 1020, this.fade(stops)); }
  mist(y, color, k = 0.5, h = 190) { return rect(-100, y, 1800, h, this.fade([[0, color, 0], [0.5, color, k], [1, color, 0]]), 'class="mist"'); }
  /** Quầng đèn đặt sau lưng người thì phải vẽ trước; `lamp` chỉ là thân đèn. */
  halo(x, y, r = 210) { return this.glow(x, y, r, '#ffb050', 0.85); }
  lantern(x, y, r, s) { return this.halo(x, y, r) + lamp(x, y, s); }
}
const lamp = (x, y, s = 1) => at(x, y, s, line('M-7 -13A7 7 0 0 1 7 -13', '#1a120a', 2.5), path('M-9 -12H9L7 12H-7Z', '#1a120a'), rect(-5, -8, 10, 16, '#ffdc90'));

const snow = (seed, n = 90, color = '#dfe9f5') => { const r = noise(seed); return g('class="snow"', ...[0, -900].map((dy) => g('', ...Array.from({ length: n }, () => dot((r() * 1700 - 50) | 0, (r() * 900 + dy) | 0, (1 + r() * 2.6).toFixed(1), color, `opacity="${(0.25 + r() * 0.6).toFixed(2)}"`))))); };
const hill = (y, amp, seed, fill) => {
  const r = noise(seed), a = r() * 6, b = r() * 6, pts = [];
  for (let x = -100; x <= 1700; x += 50) pts.push(`${x} ${(y + amp * Math.sin(x / 260 + a) + amp * 0.45 * Math.sin(x / 95 + b)).toFixed(0)}`);
  return path(`M${pts.join('L')}L1700 960L-100 960Z`, fill);
};
const tomb = (x, y, s, fill = INK, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})">${path('M-20 6V-42A20 20 0 0 1 20 -42V6Z', fill)}</g>`;
const cross = (x, y, s, fill = INK, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})">${path('M-5 6V-44H-20V-54H-5V-74H5V-54H20V-44H5V6Z', fill)}</g>`;
const bare = (x, y, s, fill = INK) => at(x, y, s, line('M0 8C-4 -60 6 -110 -2 -170C-4 -200 10 -230 6 -262M-1 -120C-30 -150 -52 -160 -70 -196M-44 -160C-58 -160 -76 -158 -92 -166M0 -150C26 -176 46 -186 58 -226M34 -186C50 -188 68 -186 84 -196M4 -206C-8 -226 -24 -236 -30 -258M5 -226C16 -240 30 -246 36 -262', fill, 7), line('M0 8C-4 -60 6 -110 -2 -160', fill, 15));

// Người: chân ở (0,0), cao chừng 190, quay mặt sang phải; lật bằng tỉ lệ x âm.
const keeper = (more = '') => path('M-38 2C-44 -52 -44 -108 -30 -136C-24 -148 -12 -156 0 -157C-6 -168 -4 -188 13 -191C30 -193 37 -180 34 -170L41 -163L34 -160C33 -153 27 -150 22 -149C35 -140 40 -118 41 -92C43 -58 45 -26 50 2C36 -4 28 4 16 0C4 -4 -8 4 -18 0Z') + more;
const armOut = (x, y) => line(`M12 -128C24 -112 ${x - 14} ${y + 8} ${x} ${y}`, INK, 15);
const kid = (more = '') => path('M-20 1C-25 -28 -23 -52 -12 -64C-19 -72 -19 -96 2 -98C21 -98 23 -76 15 -66C25 -54 27 -28 26 1C16 -3 6 3 -4 0Z') + more;
const sitting = () => path('M-34 0C-38 -34 -32 -66 -14 -78C-22 -88 -20 -112 2 -113C22 -112 24 -90 14 -80C24 -72 28 -58 30 -44C48 -46 60 -30 64 0Z');
const shovel = (len = 120) => line(`M0 0V${-len}M-10 ${-len}H10`, INK, 6) + path('M-14 -6H14V22C14 34 0 42 0 42C0 42 -14 34 -14 22Z');
const bell = (color = INK) => path('M-22 18C-16 10 -16 -8 -12 -18C-8 -28 8 -28 12 -18C16 -8 16 10 22 18Z', color) + dot(0, 23, 6, color) + line('M0 -26V-36', color, 4);
const rings = (x, y, color = '#ffe2a0') => g('class="rings"', ...[46, 78, 112].map((r) => line(`M${x - r} ${y - r * 0.5}A${r * 1.12} ${r * 1.12} 0 0 0 ${x - r} ${y + r * 0.5}M${x + r} ${y - r * 0.5}A${r * 1.12} ${r * 1.12} 0 0 1 ${x + r} ${y + r * 0.5}`, color, 2.5)));
const house = (x, y, w, h, fill, lit) => path(`M${x} ${y}V${y - h}L${x + w / 2} ${y - h - w * 0.55}L${x + w} ${y - h}V${y}Z`, fill) + (lit ? rect(x + w * 0.36, y - h * 0.72, w * 0.2, h * 0.3, '#ffc26a', 'class="pane"') : '');
const town = (y, fill, lit = 5) => { const r = noise(21); return Array.from({ length: 17 }, (_, i) => house(330 + i * 56 + r() * 18, y, 50 + r() * 34, 40 + r() * 74, fill, i % Math.ceil(17 / lit) === 2)).join('') + path(`M770 ${y}V${y - 210}L800 ${y - 280}L830 ${y - 210}V${y}Z`, fill); };
const dead = (x, y, s) => at(x, y, s, path('M-24 2C-30 -50 -34 -100 -18 -126C-26 -134 -24 -160 -4 -162C14 -162 18 -142 10 -130C24 -120 26 -96 24 -70L34 -28L22 -30C24 -18 22 -8 26 2Z'), dot(2, -146, 2.6, '#9fe8c8'), dot(-7, -146, 2.6, '#9fe8c8'));
const icicles = (x0, x1, y, seed) => { const r = noise(seed); return path(`M${x0} ${y}${Array.from({ length: ((x1 - x0) / 22) | 0 }, (_, i) => `L${x0 + i * 22 + 11} ${(y + 10 + r() * 30) | 0}L${x0 + i * 22 + 22} ${y}`).join('')}Z`, '#bfe0f5', 'opacity=".75"'); };

/** Mặt cắt lòng đất: huyệt nhỏ, hòm, sợi dây lên cái chuông. */
function underground(p, { cold }) {
  const soil = cold ? ['#141b26', '#0a0d13'] : ['#1c1510', '#0c0806'], r = noise(cold ? 5 : 9);
  return g('class="mid"',
    path('M-100 330C200 318 420 336 640 326C860 318 1200 336 1700 324V960H-100Z', p.fade([[0, soil[0]], [0.7, soil[1]]])),
    ...Array.from({ length: 46 }, () => { const x = r() * 1700 - 50, y = 360 + r() * 520; return `<ellipse cx="${x | 0}" cy="${y | 0}" rx="${(6 + r() * 20) | 0}" ry="${(4 + r() * 9) | 0}" fill="${cold ? '#222c3a' : '#2b2119'}" opacity=".7"/>`; }),
    // lòng hòm
    p.glow(800, 540, 330, cold ? '#6fb4e8' : '#d8954a', cold ? 0.3 : 0.34),
    path('M540 470H1060L1084 520L1052 602H548L516 520Z', cold ? '#1d2836' : '#2f2116'),
    path('M560 484H1040L1062 522L1034 588H566L538 522Z', cold ? '#070b11' : '#0a0604'),
    line('M540 470H1060L1084 520L1052 602H548L516 520Z', cold ? '#51708c' : '#6b4a2c', 3),
    // đứa trẻ nằm, đầu bên trái, tay đặt trên bụng
    path('M602 586C598 566 612 548 634 548C654 548 664 560 666 570C720 548 790 552 850 566C910 572 960 574 992 566C1002 564 1006 572 1002 586Z', cold ? '#2c4258' : '#4a3220'),
    line('M760 560C770 546 786 540 798 536', cold ? '#2c4258' : '#4a3220', 13));
}
const string = (color, taut) => line(taut ? 'M800 534V250' : 'M800 534C792 500 812 470 800 440C790 400 808 350 800 250', color, 2.6);
const post = (x, y, color = INK) => line(`M${x - 44} ${y}V${y - 118}H${x + 12}`, color, 8) + g('class="swing" style="transform-origin:' + `${x}px ${y - 118}px"`, at(x, y - 78, 1, bell(color)));

/** Bàn tay giơ lên, ngón trỏ có vết hằn. */
const hand = (skin, mark) => path('M700 640C706 560 690 520 672 470C660 436 668 418 684 420C700 424 712 452 724 476C722 400 716 300 720 236C722 206 758 206 760 238C762 300 764 360 768 398C770 372 812 370 814 402C822 380 860 384 860 414C872 396 902 406 902 434C906 500 892 560 896 640Z', skin)
  + line('M768 398V452M814 402V456M860 414V462', '#0006', 3) + line('M719 300C732 308 748 308 762 300M719 309C732 317 748 317 763 309', mark, 4);

// ---- Hồi Hai: sông, đò, người ngồi đò
const RIVER = '#070b10';
const hull = (fill = '#04060a') => path('M-430 -58C-392 2 -262 32 0 34C262 32 392 2 440 -72C392 -34 334 -22 284 -20H-284C-334 -22 -386 -32 -430 -58Z', fill);
/** Người lái: áo trùm, sào chống bên hông, đèn treo đầu sào nếu `lit`. Quầng sáng đặt riêng vì phải nằm sau lưng ông. */
const ferryman = (lit = true) => g('', line('M60 -236L30 74', INK, 7), lit ? line('M60 -234L74 -228V-222', INK, 4) + lamp(74, -206, 1) : '', path('M-34 2C-42 -62 -40 -128 -22 -156C-34 -176 -24 -208 4 -210C30 -210 38 -184 27 -160C46 -134 46 -60 38 2Z'), line('M14 -128C32 -118 42 -116 52 -122M8 -96C26 -84 36 -82 47 -88', INK, 14));
const adult = (more = '') => path('M-27 2C-33 -48 -32 -104 -19 -124C-28 -136 -24 -162 0 -163C23 -162 28 -138 17 -125C32 -104 34 -50 29 2Z') + more;
/** Người ngồi trong đò, chỉ thấy từ ngực; `up` là đang ngẩng lên. */
const rider = (up = false) => path(up ? 'M-21 0C-24 -26 -16 -40 -10 -45C-20 -55 -18 -72 -2 -75C15 -77 22 -62 13 -47C22 -38 27 -24 25 0Z' : 'M-21 0C-23 -26 -17 -40 -9 -46C-17 -58 -9 -73 4 -73C19 -73 23 -56 14 -46C23 -38 27 -24 25 0Z');
/** Dãy người ngồi từ `x0`, bỏ trống các chỗ trong `gaps`. */
/** Con đò không với người lái, cho màn chuyển hồi. */
export const ferry = (x, y, s) => at(x, y, s, rect(-44, -52, 88, 9, INK), rect(-34, -48, 8, 32, INK), rect(26, -48, 8, 32, INK), at(330, -20, 1.12, ferryman()), hull());
const riders = (x0, n, gaps = [], up = false) => Array.from({ length: n }, (_, i) => (gaps.includes(i) ? '' : at(x0 + i * 46, -18, i % 4 === 2 ? 0.8 : 0.96 + (i % 3) * 0.06, rider(up)))).join('');
const glints = (y0, y1, seed, color = '#6f8a9c', n = 26) => { const r = noise(seed); return line(Array.from({ length: n }, () => { const k = r(), y = y0 + (y1 - y0) * k; return `M${(r() * 1700 - 80) | 0} ${y | 0}h${(30 + k * 120) | 0}`; }).join(''), color, 2, 'opacity=".28"'); };
const river = (p, y, top = '#16222c') => rect(-100, y, 1800, 960 - y, p.fade([[0, top], [0.5, RIVER], [1, '#030508']]));
/** Hàng đèn bến: cột thấp, đèn giấy. */
const quay = (p, x0, n, y, step, s = 1) => Array.from({ length: n }, (_, i) => { const x = x0 + i * step; return p.glow(x, y - 62 * s, 74 * s, '#ffb050', 0.6) + line(`M${x} ${y}V${y - 50 * s}`, INK, 5 * s) + rect(x - 7 * s, y - 72 * s, 14 * s, 22 * s, '#ffdc90'); }).join('');
const rain = (seed, n = 110) => { const r = noise(seed); return g('class="snow"', ...[0, -900].map((dy) => line(Array.from({ length: n }, () => `M${(r() * 1750 - 50) | 0} ${(r() * 900 + dy) | 0}l-9 34`).join(''), '#b9cfdd', 1.6, 'opacity=".4"'))); };
const coin = (x, y, s = 1) => at(x, y, s, dot(0, 0, 13, '#8a6a34'), dot(0, 0, 10.5, '#d8b061'), line('M-5 -4L5 5M4 -7L8 -3', '#5e431a', 2.4));
const beacon = (x, y, s) => at(x, y, s, path('M-34 0L-20 -190H20L34 0Z'), path('M-28 -190H28V-200H-28ZM-18 -200V-236H18V-200ZM-26 -236L0 -266L26 -236Z'));
/** Tay chìa ra khỏi nước, lòng tay giơ đồng xu. */
const plea = (x, y, s, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})">${path('M-15 90C-17 40 -20 14 -18 -8C-26 -16 -30 -30 -24 -34C-18 -34 -16 -24 -12 -20L-12 -50C-10 -56 -4 -56 -3 -50L-2 -26L0 -56C2 -62 9 -61 9 -55L8 -26L13 -50C16 -55 22 -52 21 -46L17 -20C22 -28 28 -28 28 -22C26 -8 20 4 15 14C14 40 16 60 18 90Z', '#0a0f14')}${coin(2, -64, 0.8)}</g>`;

/** Hai kết cục của Sang Sông. */
const FATHER = (p) => [
  p.sky([0, '#0d1a2a'], [0.42, '#33506a'], [0.62, '#6c7f88']), from(3, p.glow(1130, 470, 760, '#ffcf98', 0.62)),
  g('class="far"', path('M-100 520C200 470 420 500 700 512C1000 520 1300 476 1700 500V560H-100Z', '#142230'), p.mist(420, '#a9c0cc', 0.32, 170)), river(p, 530, '#2a3f4c'), glints(560, 760, 91, '#a9c4d0'),
  until(3, g('class="mid"', p.halo(1259, 341, 260), at(800, 596, 1.12, riders(-330, 14, [7, 8]), g('', at(18, -22, 1.32, path('M-34 0C-38 -34 -32 -66 -14 -78C-22 -88 -20 -112 2 -113C22 -112 24 -90 14 -80C24 -72 28 -58 30 -44C48 -46 60 -30 64 0Z', '#05070b'), path('M12 -84L20 -58L4 -72Z', '#8f9aa0'))), rect(48, -74, 62, 30, '#3a2a1a'), rect(48, -74, 62, 6, '#6b4c2c'), line('M79 -74V-44', '#1c120a', 3), at(330, -20, 1.1, ferryman()), hull()),
    from(1, p.glow(812, 512, 150, '#ffcf90', 0.55), at(700, 594, 1.15, adult(line('M10 -112C34 -96 56 -84 84 -78', INK, 14))), dot(806, 506, 9, '#7a4f2a'), dot(803, 503, 1.8, '#1c0f06'), dot(809, 509, 1.8, '#1c0f06'), line('M806 506C780 480 770 470 796 462', '#e8dcc0', 2)),
    from(2, rings(1222, 606, '#ffe2a0')))),
  from(3, g('class="mid"', p.halo(1080, 420, 180), at(900, 520, 0.44, riders(-330, 14, [7]), at(0, -20, 1.3, sitting()), at(330, -20, 1.1, ferryman()), hull())),
    from(4, p.glow(420, 520, 460, '#ffdcae', 0.6)), g('class="near"', path('M-100 700C160 660 420 690 640 740L720 960H-100Z', '#05080c'), at(420, 722, 1.75, adult())))];
const FERRY = (p) => [
  p.sky([0, '#0b1524'], [0.45, '#2a4258'], [0.64, '#4e6675']), from(2, p.sky([0, '#33475c'], [0.42, '#a88a7c'], [0.62, '#f0c08a']), p.glow(1240, 480, 640, '#fff0c8', 0.75), dot(1240, 486, 46, '#fff4d8')),
  g('class="far"', path('M-100 526C240 480 480 510 760 516C1060 522 1360 484 1700 506V560H-100Z', '#1a2836'), p.mist(430, '#c0ccd0', 0.3, 170)), river(p, 534, '#2f4351'), glints(566, 780, 93, '#c9d2cc'),
  until(3, g('class="mid"', p.halo(358, 402, 230), at(800, 600, 1.12, line('M-395 -40V-206H-388', INK, 6), lamp(-388, -188, 1.1), until(2, riders(-280, 13, [11, 12])), from(2, ...Array.from({ length: 10 }, (_, i) => at(-262 + i * 47, -18, [i % 3 ? 0.86 : 0.8, i % 4 === 2 ? 0.62 : 0.84 + (i % 3) * 0.05], i % 4 === 2 ? kid() : adult()))), at(258, -20, 1.2, g('transform="rotate(9)"', sitting())), from(1, at(-330, -20, 1.12, adult(line('M8 -118C28 -112 40 -108 54 -116M6 -88C24 -80 34 -78 46 -84', INK, 13)), line('M62 -226L22 84', INK, 8))), until(1, line('M-360 -30L-150 -190', INK, 9)), hull()))),
  from(2, g('class="near"', path('M1120 640L1700 590V960H1040Z', '#0a0c10'), rect(1130, 634, 260, 12, '#1c1610'))),
  from(4, p.glow(770, 520, 460, '#fff0cc', 0.75)), from(3, g('class="near"', path('M-100 690C300 656 900 664 1700 640V960H-100Z', '#07090c'), p.halo(900, 506, 300), at(560, 690, 1.75, adult()), line('M640 340L604 700', INK, 11), at(1010, 684, [-1.62, 1.62], keeper(armOut(52, -92))), lamp(900, 520, 1.7))),
  from(4, dot(948, 560, 10, '#7a4f2a'), ...[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([x, y]) => dot(948 + x, 560 + y, 1.4, '#1c0f06')))];

const PLATES = {
  intro: (p) => [
    p.sky([0, '#0b1220'], [0.55, '#1d2a3c'], [0.75, '#2a3240']), p.glow(1180, 170, 260, '#c9d8ee', 0.35), dot(1180, 170, 46, '#dfe8f4', 'opacity=".9"'),
    until(4,
      g('class="far"', hill(520, 34, 3, '#121a26'), p.mist(420, '#5a708c', 0.3)),
      g('class="mid"', town(560, '#090d14', 6), path('M250 560V424H300V400H340V424H372V560Z', '#090d14'), path('M1240 560L1252 470L1290 452L1302 396L1340 410L1352 560Z', '#090d14'), hill(566, 10, 8, '#06080c')),
      from(1, g('class="near"', p.mist(470, '#7f98b6', 0.55, 210), path('M-100 668C300 640 900 660 1700 640V960H-100Z', '#04060a'), dead(300, 664, 1.6), dead(500, 656, 1.35), dead(1130, 660, 1.5), dead(1320, 662, 1.75), dead(700, 656, 1.15), dead(930, 656, 1.1))),
      from(2, p.glow(800, 660, 460, '#ff4a22', 0.4))),
    from(4, rect(-100, -60, 1800, 1020, '#05070a'), p.glow(800, 330, 620, '#8fb0d0', 0.42), `<g transform="translate(800 330) rotate(-9) scale(1.75) translate(-742 -320)">${hand(p.fade([[0, '#6d7d8c'], [0.35, '#3a4653'], [1, '#141a21']]), '#f0e4c8')}</g>`),
    snow(4)],
  knock: (p) => [
    p.sky([0, '#0a0f18'], [0.4, '#1a2230']), from(2, snow(8, 60)),
    underground(p, { cold: false }),
    from(1, string('#e8d4a4')),
    from(2, g('class="mid"', p.glow(800, 250, 300, '#ffdf9a', 0.4), post(800, 330, '#0a0a0c'), tomb(700, 330, 1.2), tomb(980, 330, 0.9, INK, 6), cross(560, 332, 1, INK, -5), rings(800, 252))),
    until(2, rect(-100, -60, 1800, 420, p.fade([[0, '#000'], [0.85, '#000'], [1, '#000', 0]])))],
  gate: (p) => [
    rect(-100, -60, 1800, 1020, '#040303'),
    from(1,
      path('M420 60H1180L1090 560H510Z', p.fade([[0, '#22344c'], [1, '#48617e']])), p.glow(800, 250, 420, '#ffb050', 0.62),
      // người đàn ông cúi xuống miệng huyệt, đèn ngậm giữa hai hàm răng
      path('M520 60C560 200 640 230 700 232C676 180 700 104 800 100C900 104 924 180 900 232C960 230 1040 200 1080 60Z', '#0b0a0c'),
      path('M716 226C704 150 744 110 800 110C856 110 896 150 884 226C876 292 840 326 800 326C760 326 724 292 716 226Z', p.fade([[0, '#1a1310'], [0.55, '#4a2d18'], [1, '#c07a34']])),
      path('M748 236C758 228 776 228 784 236M816 236C824 228 842 228 852 236', 'none', 'stroke="#120a06" stroke-width="7"'), dot(766, 244, 5, '#ffe9c0'), dot(834, 244, 5, '#ffe9c0'),
      path('M790 240L782 276H806', 'none', 'stroke="#2a170c" stroke-width="5"'), line('M772 300H828', '#160c07', 6),
      g('class="swing" style="transform-origin:800px 300px"', p.lantern(800, 340, 260, 1.9)),
      ...[-1, 1].map((s) => at(800 + s * 236, 420, [s, 1], path('M20 -60C-14 -58 -40 -30 -44 0C-46 16 -34 20 -28 8C-36 34 -24 40 -14 14C-18 44 -4 46 2 18C4 42 18 40 18 12C28 20 34 8 34 -8V-60Z', '#3a2416')))),
    g('class="near"', path('M-100 -60H420L510 560L460 960H-100ZM1180 -60H1700V960H1140L1090 560ZM510 560H1090L1140 960H460Z', p.fade([[0, '#120d0a'], [1, '#060403']])), line('M420 60L510 560H1090L1180 60', '#4a3424', 3)),
    until(1, rect(-100, -60, 1800, 1020, '#040303'), ...[[430, 180, 780], [470, 330, 700], [510, 470, 640]].map(([x, y, w]) => line(`M${x} ${y}H${x + w}`, '#3a4a5e', 3, 'opacity=".7"'))),
    from(2, p.glow(800, 470, 420, '#e8924a', 0.42), at(800, 520, 1.5, dot(0, 0, 25, '#7a4f2a'), dot(0, 0, 19, '#8f6034'), ...[[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([x, y]) => dot(x, y, 3, '#2a1709')), line('M-6 -6L6 6M6 -6L-6 6', '#d8c090', 2)))],
  mire: (p) => [
    p.sky([0, '#0c1420'], [0.3, '#26374c']), snow(12, 40),
    g('class="mid"', bare(210, 262, 0.9), bare(1420, 260, 0.75), ...[[420, 1], [520, 0.8], [1010, 1], [1130, 0.9], [1240, 1.1]].map(([x, s], i) => (i % 2 ? cross : tomb)(x, 258, s, INK, i * 3 - 5)),
      from(1, p.halo(742, 200, 150), at(700, 260, 0.78, keeper(armOut(44, -84)), `<g transform="translate(-14 -120) rotate(-52)">${shovel(120)}</g>`), lamp(742, 200, 0.8)),
      path('M-100 256C300 248 800 262 1700 252V960H-100Z', p.fade([[0, '#1a1410'], [1, '#080504']])),
      path('M470 612V430C470 350 640 330 800 330C960 330 1130 350 1130 430V612Z', p.fade([[0, '#3a2414'], [1, '#6a4020']])), p.glow(830, 440, 400, '#ffa648', 0.6), line('M470 612V430C470 350 640 330 800 330C960 330 1130 350 1130 430V612Z', '#8a5a30', 4),
      line('M800 330V372', INK, 3), p.lantern(800, 392, 160, 1.2), line('M690 540H930M712 540V612M908 540V612', INK, 9), rect(560, 604, 480, 10, '#1c100a'),
      at(630, 610, 0.95, keeper(armOut(58, -78))), at(968, 612, [-0.98, 0.98], kid(line('M8 -52C24 -50 34 -56 44 -68', INK, 10))),
      from(2, ...Array.from({ length: 9 }, (_, i) => at(716 + i * 23, 536, 1, line('M0 0V-22M-5 -22H5', '#ffe2a8', 3.4)))))],
  kiln: (p) => [
    until(1, p.sky([0, '#150d08'], [1, '#2a180c']), p.glow(980, 330, 620, '#ffa648', 0.55), g('class="mid"', rect(-100, 604, 1800, 400, '#080504'), p.lantern(1080, 380, 230, 2), line('M1080 200V350', INK, 4), at(690, 606, 1.75, keeper(line('M16 -128C40 -126 62 -112 84 -106', INK, 17)), at(80, -100, 1, line('M0 0H18M2 0V12M7 0V12M12 0V12M17 0V12', '#e8dcc0', 3))), rect(800, 540, 130, 14), line('M816 550V606M914 550V606', INK, 9), at(862, 544, 1.6, kid()))),
    from(1, p.sky([0, '#0a111c'], [0.7, '#1f2d40']), g('class="far"', town(600, '#0d131c', 4)),
      g('class="mid"', path('M900 640V190L1160 60L1420 190V640Z', '#0c0a0b'), p.glow(1130, 380, 420, '#ffb862', 0.6), rect(1040, 280, 180, 190, '#ffcf85'), line('M1130 280V470M1040 370H1220', '#0c0a0b', 7),
        from(2, at(1080, 470, 0.95, kid()), at(1130, 470, 0.8, kid()), at(1178, 470, 0.9, kid())),
        at(640, 640, 1.5, keeper(armOut(40, -140))), at(640, 372, 1.15, path('M-24 28C-20 -8 -18 -40 -8 -50C-16 -62 -12 -84 6 -84C24 -84 27 -62 17 -52C28 -40 30 -10 26 28Z')),
        rect(-100, 636, 1800, 400, '#07080b')), snow(17, 60))],
  bells: (p) => [
    p.sky([0, '#0c1726'], [0.36, '#33506e']), snow(23, 80),
    g('class="far"', path('M1130 330V120L1190 30L1250 120V330ZM1250 330V210L1420 180V330Z', '#101a28'), rect(1172, 130, 36, 60, '#bcd8ee', 'opacity=".5"'), p.glow(1190, 160, 170, '#d8ecff', 0.35)),
    underground(p, { cold: true }), icicles(470, 1140, 330, 31), icicles(560, 1040, 484, 7),
    string('#d9f0ff', true), post(800, 330, '#0a0f16'),
    from(1, g('class="tug"', line('M800 534V250', '#fff', 4)), rings(800, 252, '#d9f0ff')),
    from(2, rect(-100, 336, 1800, 640, '#02060c', 'opacity=".5"'), p.glow(634, 560, 130, '#cfe8ff', 0.5))],
  malgrath: (p) => [
    until(4, p.sky([0, '#140b0a'], [0.7, '#46210f'], [1, '#1c100c']),
      g('class="far"', path('M620 600V210L700 60L800 20L900 60L980 210V600Z', '#120b0a'), path('M560 600V150H600V600ZM1000 600V150H1040V600Z', '#120b0a'), p.glow(800, 300, 640, '#ff6a2a', 0.5), p.mist(430, '#e08048', 0.45, 220)),
      g('class="mid"', rect(-100, 596, 1800, 400, '#060404'),
        // ông quỳ gục, vương miện lăn ra một bên
        path('M520 602C520 520 548 440 620 404C650 390 690 386 716 396C720 366 752 352 778 366C800 380 800 414 780 428C792 446 800 470 806 500L880 588C886 600 872 606 862 602L790 560C780 574 776 590 780 602Z'),
        path('M640 404L620 340L664 384L676 318L700 386L742 336L728 398Z', '#0a0606'), at(988, 590, 1, path('M-34 10L-40 -26L-20 -8L-8 -34L6 -8L26 -30L30 10Z', '#8a5a2a')),
        // tay không móng
        p.glow(890, 590, 170, '#ffc890', 0.5), ...[0, 1, 2, 3, 4].map((i) => line(`M${868 + i * 3} ${584 + i * 3}L${902 + i * 9} ${574 + i * 9}`, '#c9a184', 9)),
        from(1, p.glow(676, 520, 80, '#ffd9a0', 0.55), dot(676, 520, 4, '#ffe9c8'), line('M676 520C684 530 680 540 690 548', '#e8dcc0', 2.4)),
        at(1140, 600, 1.35, path('M-24 2C-30 -52 -28 -104 -14 -122C-20 -134 -16 -158 3 -159C22 -158 24 -134 16 -124C30 -104 32 -54 30 2Z')))),
    from(4, p.sky([0, '#0b1524'], [0.6, '#30475f'], [0.8, '#40566c']), g('class="far"', town(470, '#121c2a', 5), hill(480, 26, 5, '#101927')), g('class="mid"', path('M560 470C700 540 820 560 1000 640H1300C1100 560 860 520 640 468Z', '#8fa6bd', 'opacity=".2"'), hill(610, 14, 12, '#070a10'), p.halo(1000, 530, 300), at(940, 632, 1.2, keeper(armOut(46, -92))), lamp(1000, 530, 1.4), at(1060, 634, 1.15, kid()), line('M984 536L1046 566', INK, 11)), snow(29))],
  debt: (p) => [
    p.sky([0, '#0d0a18'], [0.6, '#2b2140'], [0.8, '#3a3050']), p.glow(800, 270, 620, '#a066ff', 0.4),
    g('class="far"', path('M-100 520V360H120V330H170V360H420V330H470V360H760V330H810V360H1100V330H1150V360H1700V520Z', '#120e1e'), p.mist(380, '#8a78b8', 0.35)),
    g('class="mid"', bare(250, 580, 1.4), ...[[380, 1.2], [500, 1], [620, 1.15], [1130, 1.1], [1250, 1.3], [1370, 1]].map(([x, s], i) => (i % 3 ? tomb : cross)(x, 566, s, '#0a0812', i * 2 - 5)), hill(576, 8, 6, '#08070c'),
      path('M700 586L920 586L950 624H670Z', '#000'), line('M700 586H920L950 624H670Z', '#5a4a80', 3), path('M960 622C990 580 1040 576 1080 624Z', '#141018'), tomb(810, 582, 1.35, '#1c1730'),
      at(1010, 570, 1.25, shovel(130)), from(2, p.glow(1030, 596, 130, '#ffcf90', 0.35))),
    from(2, at(810, 190, 1.3, bell('#e9d9ff')), rings(810, 190, '#e9d9ff')),
    // mép vết nứt
    g('class="near"', path('M-100 -60H440L330 120L410 260L270 420L370 600L230 960H-100ZM1700 -60H1210L1290 110L1190 270L1350 430L1230 610L1380 960H1700Z', '#05030a'), line('M440 -60L330 120L410 260L270 420L370 600L230 960M1210 -60L1290 110L1190 270L1350 430L1230 610L1380 960', '#b98aff', 4, 'class="lamp"')), snow(41, 40, '#d9c8ff')],
  winter: (p) => [
    p.sky([0, '#10151f'], [0.6, '#33425a'], [1, '#141a24']), g('class="far"', path('M600 470V120L690 10H910L1000 120V470Z', '#141a26'), p.glow(800, 200, 460, '#ff7a3a', 0.4), p.mist(330, '#8aa2c0', 0.4)),
    until(1, rect(-100, -60, 1800, 1020, '#07080c'), p.glow(800, 370, 460, '#ffbf78', 0.42),
      // bàn tay ông xòe ra, năm ngón không móng
      ...[['#a87a50', 66], ['#3c281a', 60]].map(([c, w]) => line('M760 640V560M690 520C672 440 662 380 660 322M752 500C748 420 746 350 748 286M820 504C826 420 834 356 844 300M878 530C896 460 914 410 932 366M664 600C620 560 590 520 566 474', c, w) + path('M640 640C640 560 650 500 700 486H850C910 500 920 560 900 640L872 960H690Z', c)),
      `<g transform="translate(668 572) rotate(-14)">${path('M0 -8H196L232 0L196 8H0Z', '#d6dce4')}${path('M-14 -24H2V24H-14Z', '#eef2f6')}</g>`),
    from(1, g('class="mid"', path('M-100 470H1700V960H-100Z', '#0a0c11'), path('M560 500H1040L1130 640H470Z', '#000'), line('M560 500H1040L1130 640H470Z', '#7d8ea6', 3), path('M560 500H1040L1020 640H580Z', p.fade([[0, '#1a212c'], [1, '#030405']])), p.halo(1170, 440, 330), at(1240, 560, [-1.7, 1.7], keeper()), line('M1226 350L1178 420', INK, 22), lamp(1170, 446, 1.6)),
      from(2, ...Array.from({ length: 24 }, (_, i) => line(`M${272 + (i % 12) * 16} ${200 + ((i / 12) | 0) * 60}v36`, '#c9d4e2', 4, 'opacity=".8"')))),
    from(3, p.glow(800, 330, 230, '#ffcf90', 0.5), at(772, 330, 1.5, dot(0, 0, 25, '#7a4f2a'), ...[[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([x, y]) => dot(x, y, 3, '#1c0f06'))), `<g transform="translate(822 364) rotate(-72)">${path('M0 -4H64L78 0L64 4H0Z', '#d6dce4')}${rect(-6, -11, 7, 22, '#eef2f6')}</g>`), snow(47, 50)],
  sleep: (p) => [
    p.sky([0, '#0b1526'], [0.5, '#2b415c'], [0.75, '#4b6078']),
    g('class="far"', path('M-100 520V240H60V200H130V240H330V200H400V240H610V520Z', '#101a28'), path('M420 520V150H470V120H530V150H580V520Z', '#0d1622'), hill(520, 18, 7, '#142031'), p.mist(430, '#9db4cc', 0.35)),
    g('data-w="keeper"', p.lantern(500, 116, 230, 1.7)),
    g('class="mid"', hill(590, 9, 14, '#c3d3e2'), ...[[660, 0.9], [1190, 1], [1320, 1.2], [1440, 0.9]].map(([x, s], i) => (i % 2 ? cross : tomb)(x, 588, s, '#131c28', i * 3 - 4)), tomb(960, 600, 2.2, '#0c121b', 2), `<ellipse cx="930" cy="616" rx="190" ry="24" fill="#241a14"/>`,
      until(1, at(800, 616, 1.35, keeper(line('M16 -126C34 -108 46 -96 52 -84', INK, 15)), `<g transform="translate(62 -66) rotate(24)">${shovel(110)}</g>`)),
      from(1, at(900, 610, 1.45, sitting()), at(1080, 604, 1.1, shovel(120)))),
    g('data-w="bell"', g('class="near"', ...Array.from({ length: 11 }, (_, i) => { const x = 60 + i * 74 + (i % 2) * 20, y = 620 + (i % 3) * 14; return at(x, y, [i % 2 ? 0.72 : -0.72, 0.72 + (i % 3) * 0.06], i % 4 ? keeper() : kid()) + p.lantern(x + 26, y - 64, 92, 0.8); }))),
    from(3, rect(-100, -60, 1800, 1020, '#04070d', 'opacity=".55"')), snow(53, 110)],
  coda: (p) => [
    p.sky([0, '#5a7290'], [0.4, '#c69a7c'], [0.62, '#f2c78c']), p.glow(560, 500, 640, '#fff0c8', 0.8), dot(560, 500, 62, '#fff6de'),
    g('class="far"', town(530, '#6a5a5c', 9), hill(530, 14, 7, '#5a4f56')),
    g('class="mid"', hill(596, 9, 14, '#e6d8cc'), tomb(1000, 604, 2.2, '#2b2630', 2), at(930, 612, 1.5, sitting()), path('M876 612C868 548 880 494 914 486C950 484 978 520 990 612Z', '#4a3426'), dot(946, 540, 5, '#d9b27a'),
      from(1, at(700, 614, 1.45, path('M-34 2C-40 -52 -38 -104 -24 -128C-16 -138 -8 -142 0 -143C-8 -152 -8 -170 -2 -176L-22 -178L-20 -184L-6 -186L0 -204H22L28 -186L42 -184L42 -178L22 -176C28 -164 24 -150 14 -143C28 -138 34 -118 36 -92C38 -60 40 -28 44 2Z'), path('M-60 -140H-26V-60H-60Z')))),
    from(2, p.glow(930, 430, 520, '#fff2d0', 0.55))],
  // Bến đá: nước ngang ngực, hàng người đợi, bàn tay dắt qua ván.
  coins: (p) => [
    p.sky([0, '#0a111a'], [0.45, '#22364a'], [0.62, '#4a6472']),
    until(1, p.glow(800, 250, 520, '#8fb0c4', 0.4), river(p, 430, '#1a2a34'), glints(450, 640, 71, '#8fb0c4', 34),
      at(800, 476, 2.5, path('M-30 8C-30 -20 -22 -38 -10 -44C-20 -54 -20 -82 2 -84C24 -82 24 -54 14 -44C26 -38 34 -20 34 8Z')), ...[70, 130, 200].map((r, i) => `<ellipse cx="805" cy="498" rx="${r * 1.5}" ry="${r * 0.22}" fill="none" stroke="#8fb0c4" stroke-width="2.500" opacity="${0.6 - i * 0.16}"/>`), rect(700, 497, 220, 20, '#0d161d'), p.glow(822, 356, 70, '#ffd88a', 0.8), dot(822, 356, 6, '#ffe2a0')),
    from(1, until(2, g('class="far"', path('M-100 470L200 380L420 440L760 360L1080 450L1380 372L1700 440V600H-100Z', '#0e1820'), p.mist(400, '#7f9cab', 0.4)), river(p, 520),
      g('class="mid"', path('M-100 606H1030L1070 640H1010V700H-100Z', '#07090d'), quay(p, 90, 6, 606, 170), p.halo(970, 410, 210), ...[[60, 1.1, 0], [150, 1.2, 1], [245, 0.95, 2], [330, 1.15, 0], [420, 1.22, 1], [512, 1.1, 0], [604, 1.05, 1], [690, 1.18, 0]].map(([x, k, i]) => at(x, 608, i === 2 ? 1.05 : k, i === 2 ? kid() : i ? keeper() : adult())), at(790, 608, 1.12, kid()),
        path('M1000 604L1160 622V630L1000 614Z', '#2a2016'), at(1330, 640, 0.86, riders(-250, 9), at(-330, -20, [-1.2, 1.2], ferryman()), hull())))),
    from(2, rect(-100, -60, 1800, 1020, '#05080c'), p.glow(800, 340, 640, '#6f94a8', 0.42),
      path('M1700 60L1180 190C1090 196 1010 214 950 246C900 268 846 286 806 300C790 310 796 330 818 328L888 312C850 340 812 362 784 384C772 398 786 414 804 406L880 366C850 396 824 420 808 442C802 458 820 466 834 454L916 390C896 420 884 440 880 460C882 474 898 474 906 462C940 420 980 390 1040 374C1100 366 1160 372 1210 372L1700 420Z', p.fade([[0, '#6d8390'], [0.45, '#2c3b45'], [1, '#0a0e13']], 1, 0)),
      path('M-100 700L420 470C480 442 540 424 600 418C640 398 690 380 740 378C764 380 764 398 746 406L700 420C740 414 790 414 818 422C832 432 824 446 806 446L742 444C770 450 790 458 800 468C802 482 786 486 772 480L712 466C690 494 650 516 604 520C540 540 480 570 430 606L-100 900Z', p.fade([[0, '#05080b'], [1, '#33434d']], 1, 0)), line('M600 418C640 398 690 380 740 378', '#a9c4d2', 3, 'opacity=".5"'),
      p.glow(772, 402, 130, '#ffd88a', 0.75), coin(772, 402, 1.5))],
  lamp: (p) => [
    p.sky([0, '#0e1826'], [0.5, '#2c4256'], [0.66, '#46606f']), g('class="far"', path('M-100 540L120 500L300 512L380 548V600H-100Z', '#0a1118'), beacon(210, 512, 1.15)),
    from(1, until(2, p.glow(210, 262, 330, '#ffe6ac', 0.9), path('M210 250L1700 330V800H500L206 276Z', p.fade([[0, '#ffe9b8', 0.85], [0.6, '#ffe9b8', 0.28], [1, '#ffe9b8', 0.05]], 1, 0), 'class="lamp"'), dot(210, 262, 15, '#fff6da'))),
    until(1, p.glow(210, 262, 130, '#ffe6ac', 0.7), dot(210, 262, 8, '#ffe9b8')), river(p, 560, '#1c2c36'), glints(590, 800, 73),
    g('class="mid"', at(960, 640, 1.22, riders(-300, 13, [], true), hull(), at(350, -20, [-1.12, 1.12], ferryman(false))), from(1, until(2, at(960, 640, 1.22, ...Array.from({ length: 13 }, (_, i) => (i % 4 === 2 ? '' : line(`M${-311 + i * 46} -88C${-317 + i * 46} -82 ${-317 + i * 46} -74 ${-312 + i * 46} -68`, '#ffe6ac', 3))))))),
    from(2, rect(-100, -60, 1800, 1020, '#020407', 'opacity=".56"'), rings(1384, 402, '#7f98a6')), rain(75)],
  hope: (p) => [
    p.sky([0, '#101926'], [0.45, '#31475a'], [0.6, '#5a6c74']), p.glow(1090, 360, 420, '#ffb466', 0.35),
    // con tàu chúi mũi, cửa sổ còn sáng
    g('class="far"', `<g transform="translate(1080 520) rotate(17)">${path('M-430 -60L-380 60C-200 110 200 110 330 60L420 -110L300 -84H-300Z', '#0b1119')}${rect(-200, -160, 330, 82, '#0b1119')}${line('M-90 -160V-400M110 -160V-370M-90 -330H-190M-90 -330H10M110 -310H40M110 -310H190', '#0b1119', 9)}${line('M-90 -400L-300 -84M110 -370L300 -84M-90 -400L110 -160', '#0b1119', 3)}${path('M-86 -322L6 -324L-10 -230L-80 -214Z', '#1b2732')}${Array.from({ length: 9 }, (_, i) => rect(-270 + i * 62, -20, 18, 18, '#ffc26a', 'class="pane"')).join('')}${Array.from({ length: 5 }, (_, i) => rect(-180 + i * 64, -132, 22, 26, '#ffc26a', 'class="pane"')).join('')}</g>`),
    river(p, 520, '#24343e'), glints(545, 800, 77, '#c59a6a'),
    until(1, g('class="mid"', plea(300, 600, 1.2, -8), plea(430, 580, 0.95, 5), plea(560, 612, 1.3, -3), plea(720, 588, 1, 9), plea(870, 616, 1.35, 4), plea(1030, 590, 0.95, -7), plea(1170, 612, 1.2, 8), plea(1330, 596, 1, -4))),
    from(1, g('class="near"', until(2, plea(180, 560, 0.8, -8), plea(1420, 566, 0.85, 6)), p.halo(1280, 326, 260), from(2, p.glow(782, 560, 200, '#ffe0a8', 0.95)), at(720, 640, 1.36, riders(-330, 13, [6, 7, 8]), until(2, at(0, -20, 1.02, sitting())), from(2, at(-34, -20, 0.92, sitting()), rect(22, -32, 48, 7, '#d8b26c')), at(330, -20, 1.12, ferryman()), hull())))],
  vorr: (p) => [
    p.sky([0, '#121c28'], [0.42, '#3a4f5e'], [0.6, '#76888c']), g('class="far"', path('M-100 500L240 440L520 486L820 470L1200 492L1700 440V600H-100Z', '#141f28'), p.mist(410, '#a7b8bc', 0.4)), river(p, 510, '#2b3c45'), glints(540, 800, 79, '#a7b8bc'),
    until(2, g('class="mid"', ...[[180, 640, 1.5], [310, 600, 1.15], [430, 652, 1.65], [560, 606, 1.2], [690, 640, 1.45]].map(([x, y, k], i) => at(x, y, [i % 2 ? k : -k, k], rider()) + `<ellipse cx="${x}" cy="${y}" rx="${46 * k}" ry="${7 * k}" fill="#0c141a"/><ellipse cx="${x}" cy="${y}" rx="${58 * k}" ry="${9 * k}" fill="none" stroke="#8fa6ae" stroke-width="2" opacity=".4"/>`),
      p.halo(832, 384, 230), at(1230, 610, 0.96, riders(-250, 12), at(-330, -20, [-1.15, 1.15], ferryman()), hull()), from(1, line('M930 474C962 448 974 414 976 372', INK, 16), dot(977, 362, 12), line('M971 360L966 342M977 358V338M983 360L988 343', INK, 5)))),
    from(2, g('class="mid"', p.halo(784, 479, 130), at(620, 570, 0.4, riders(-330, 14), at(330, -20, 1.1, ferryman()), hull())),
      g('class="near"', path('M1700 560L1240 640C1120 664 1060 700 1000 960H1700Z', '#05080b'), p.halo(1290, 452, 330), at(1390, 640, [-1.6, 1.6], keeper(armOut(56, -112))), lamp(1290, 460, 1.7), rings(1290, 452)))],
  shoe: (p) => [
    p.sky([0, '#3c5664'], [0.18, '#1d303c'], [0.7, '#0a1118']), path('M560 -60H1040L1300 640H300Z', p.fade([[0, '#cfe6ee', 0.55], [0.7, '#cfe6ee', 0.12], [1, '#cfe6ee', 0]]), 'class="lamp"'), p.glow(800, 20, 460, '#e6f4f8', 0.5), rings(800, 60, '#e6f4f8'), river(p, 570, '#16242d'), glints(600, 800, 81),
    g('class="mid"', until(1, at(800, 640, 1.36, riders(-330, 15, [7], true), at(0, -20, 1.05, sitting()))), from(1, until(2, p.glow(800, 500, 260, '#ffe0a8', 0.85)), at(800, 640, 1.36, riders(-330, 15, [7], true)), until(2, at(800, 640, 1.9, kid(line('M12 -52C22 -70 26 -86 26 -104', INK, 10))))), at(800, 640, 1.36, at(372, -20, 1.05, ferryman(false)), hull()),
      from(2, p.glow(800, 560, 200, '#ffe0a8', 0.85), rect(764, 586, 74, 9, '#c9a56a'), ...[230, 330, 440].map((r, i) => `<path d="M${800 - r * 1.5} ${676 + i * 12}Q800 ${712 + i * 26} ${800 + r * 1.5} ${676 + i * 12}" fill="none" stroke="#9fb8c4" stroke-width="3" opacity="${0.6 - i * 0.15}"/>`)))],
  // Câu 1 hoặc 2 là câu riêng của từng lớp nên chiếc ghế trống ở lại suốt hai câu ấy.
  seat: (p) => [
    until(3, p.sky([0, '#0e1826'], [0.42, '#2d4559'], [0.6, '#587080']), g('class="far"', path('M-100 520L300 430L640 490L1000 440L1360 494L1700 430V600H-100Z', '#0d161e'), quay(p, 980, 7, 516, 100, 0.55), p.mist(430, '#8ba3b0', 0.35)), river(p, 520, '#1d2e39'), glints(550, 800, 83)),
    until(1, g('class="near"', path('M-100 660H760L820 700L760 960H-100Z', '#05070a'), p.glow(1010, 628, 190, '#ffd88a', 0.95), at(1160, 700, 1.3, riders(-60, 10), hull()), coin(1010, 660, 1.6), path('M700 650L930 676V688L700 664Z', '#241a11'), at(430, 662, [-1.9, 1.9], kid(line('M14 -50C24 -44 30 -36 32 -24', INK, 10))), ...Array.from({ length: 4 }, (_, i) => `<ellipse cx="${520 + i * 52}" cy="${668 + (i % 2) * 8}" rx="13" ry="4" fill="#5c7480" opacity=".6"/>`))),
    from(1, until(3, g('class="mid"', p.halo(1350, 300, 280), at(800, 612, 1.3, riders(-330, 14, [7]), at(340, -20, 1.14, ferryman()), hull()), p.glow(806, 536, 170, '#ffe0a8', 0.85), rect(772, 566, 70, 9, '#c9a56a'), from(2, rings(1284, 620, '#ffe2a0'))))),
    from(3, rect(-100, -60, 1800, 1020, '#030303'), path('M470 40H1130L1050 520H550Z', p.fade([[0, '#1a2a40'], [1, '#3d5672']])), snow(85, 60), p.glow(800, 200, 420, '#ffb050', 0.7),
      path('M560 40C590 170 660 206 716 212C690 160 716 92 800 88C884 92 910 160 884 212C940 206 1010 170 1040 40Z', '#0a090b'), path('M728 206C716 140 748 106 800 106C852 106 884 140 872 206C866 262 836 292 800 292C764 292 734 262 728 206Z', p.fade([[0, '#1a1310'], [0.6, '#4a2d18'], [1, '#b87434']])), dot(772, 214, 4.500, '#ffe9c0'), dot(828, 214, 4.500, '#ffe9c0'), path('M790 214L784 242H804', 'none', 'stroke="#2a170c" stroke-width="4"'), line('M780 262C792 268 808 268 820 262', '#160c07', 5),
      line('M924 214C944 270 926 330 892 374', '#0a090b', 42), at(884, 392, 0.9, path('M-26 -10C-12 -22 14 -20 24 -4L16 42C12 50 6 44 8 34L6 8L2 50C-2 58 -9 54 -8 44L-8 8L-16 44C-20 50 -27 46 -24 36L-20 4L-32 24C-38 28 -42 20 -38 12Z', '#7a4a28')),
      g('class="near"', path('M-100 -60H470L550 520L500 960H-100ZM1130 -60H1700V960H1100L1050 520ZM550 520H1050L1100 960H500Z', p.fade([[0, '#120d0a'], [1, '#050302']])), line('M470 40L550 520H1050L1130 40', '#4a3424', 4), path('M1130 40L1420 -40L1380 470L1050 520Z', '#241810'), line('M1130 40L1420 -40M1210 20L1130 500M1310 -10L1230 486', '#4a3424', 4)))],
  crossing: (p) => [
    ...[p.sky([0, '#0b1420'], [0.55, '#2a3f56'], [0.78, '#4a6076']), g('class="far"', town(480, '#111b28', 3), p.mist(390, '#8aa4bc', 0.35))],
    until(2, g('class="mid"', bare(250, 590, 1.3), hill(592, 10, 14, '#0a0f16'), ...[[430, 0.9], [1180, 1.1], [1310, 0.9], [1430, 1.2]].map(([x, k], i) => (i % 2 ? cross : tomb)(x, 590, k, '#0a0f16', i * 4 - 6)), path('M880 604L1060 604L1088 636H856Z', '#000'), line('M880 604H1060L1088 636H856Z', '#50677e', 3), path('M1070 632C1100 590 1160 588 1200 634Z', '#0b0f15'))),
    until(1, p.halo(640, 366, 310), at(760, 616, 1.7, keeper(), path('M-6 -118C20 -128 62 -122 84 -104C94 -94 86 -78 70 -80C48 -72 14 -72 -4 -84Z', '#1b2530'), path('M66 -116C78 -128 98 -122 98 -106C98 -92 82 -86 72 -94Z', '#1b2530'), line('M4 -128C30 -88 60 -84 86 -88', INK, 13)), lamp(640, 376, 1.7), line('M640 330L700 400', INK, 9)),
    from(1, until(2, p.halo(560, 470, 250), at(480, 616, [-1.55, 1.55], keeper(line('M14 -126C32 -112 40 -96 38 -78', INK, 14))), lamp(560, 470, 1.5), line('M520 446L560 440', INK, 8), at(770, 612, 1.45, kid()))),
    // ngoài cổng thành: nửa ổ bánh cho con bé ngồi tựa tường
    from(2, g('class="mid"', path('M860 640V120H900V84H950V120H1010V84H1060V120H1120V84H1170V120H1700V640Z', '#22324a'), path('M1230 640V350A130 130 0 0 1 1490 350V640Z', '#05080c'), line('M1295 640V262M1360 640V222M1425 640V262M1230 440H1490M1230 540H1490', '#35485f', 9), line('M880 230H960M1010 300H1110M900 390H1000M1090 470H1190M920 560H1040M1530 260H1640M1540 420H1620', '#31445c', 3), rect(-100, 630, 1800, 330, '#070b10'),
      p.halo(520, 470, 320), at(960, 634, [-1.32, 1.32], sitting()), at(600, 634, 1.62, keeper(line('M14 -124C40 -116 62 -100 88 -92', INK, 15))), p.glow(752, 486, 110, '#ffcf90', 0.7), path('M732 486C732 464 772 460 778 482C778 496 736 500 732 486Z', '#c98f4e'), line('M744 474L750 484M756 470L762 482', '#7a4c22', 3), lamp(520, 476, 1.5), line('M520 440L560 412', INK, 8))),
    // Chưa chọn ngả nào thì cảnh trước cổng thành ở lại; tranh hai ngả có trời riêng nên phủ kín.
    snow(87, 80), from(3, g('data-w="father"', ...FATHER(p)), g('data-w="ferry"', ...FERRY(p)))],
  'coda-father': FATHER,
  'coda-ferry': FERRY,
  'own-necromancer': (p) => [
    p.sky([0, '#101a1c'], [0.6, '#33504c'], [0.8, '#4b665e']), g('class="far"', hill(500, 40, 9, '#16262a'), bare(180, 540, 1.2, '#101c1e'), bare(1440, 530, 1.3, '#101c1e'), p.mist(400, '#8fb8a8', 0.35)),
    g('class="mid"', hill(604, 8, 5, '#070b0b'),
      path('M640 520H1120L1140 440L1080 400C1000 380 900 372 800 396L650 440Z'), rect(600, 516, 560, 16), ...[740, 1050].map((x) => dot(x, 560, 56, 'none', `stroke="${INK}" stroke-width="11"`) + line(`M${x - 50} 560H${x + 50}M${x} 510V610M${x - 36} 524L${x + 36} 596M${x + 36} 524L${x - 36} 596`, INK, 5)),
      p.halo(560, 440, 250), line('M600 522L440 500', INK, 9), path('M250 602L262 520C250 500 252 470 280 462C330 452 400 452 440 462L470 420L500 408L516 384L524 412L548 430L560 452L536 460L510 456L486 500L470 520L476 602H462L450 530L420 516L320 520L290 536L272 602Z'),
      at(626, 516, 0.95, path('M-34 0C-36 -40 -34 -84 -18 -98C-28 -106 -26 -120 -14 -122L-26 -128L20 -132L10 -124C20 -118 16 -104 8 -98C26 -90 30 -60 32 -40L58 -30L54 0Z')), lamp(560, 440, 1.3),
      from(1, at(694, 516, 0.92, sitting()), ...[[850, 392], [940, 380], [1030, 392]].map(([x, y]) => dot(x, y, 25) + dot(x - 10, y - 2, 3.4, '#9fffd8') + dot(x - 1, y - 2, 3.4, '#9fffd8'))),
      from(2, line('M650 446C600 470 540 470 470 446', '#6a5238', 3))), p.mist(560, '#8fb8a8', 0.25, 120)],
  'own-barbarian': (p) => [
    p.sky([0, '#0a1322'], [0.6, '#2c4766'], [0.85, '#5d7a98']), ...Array.from({ length: 40 }, (_, i) => dot((i * 397) % 1600, (i * 131) % 300, 1 + (i % 3) * 0.7, '#e8f2ff', 'class="star"')),
    g('class="far"', path('M-100 560L160 250L300 380L520 130L760 420L900 330L1160 90L1420 380L1700 220V700H-100Z', '#16263a'), path('M520 130L590 214L540 230L480 210ZM1160 90L1240 180L1180 200L1110 170Z', '#a8c4dc', 'opacity=".6"'), p.mist(400, '#b8d0e6', 0.4)),
    g('class="mid"', hill(596, 16, 3, '#b9cde0'), at(800, 602, 1.25, kid()),
      until(1, ...[[330, 1.25, 1], [450, 1.35, 1], [1190, -1.3, 1.3]].map(([x, sx, sy]) => at(x, 612, [sx, Math.abs(sx) * (sy > 1 ? 1 : 1)], path('M-44 2C-52 -50 -50 -110 -34 -136C-40 -160 -20 -184 4 -184C28 -184 40 -164 34 -140C50 -120 52 -54 54 2Z'), line('M60 6V-200', INK, 6), path('M60 -200L50 -176H70Z')))),
      from(1, path('M1010 602L1130 380L1250 602Z', '#0b0d12'), line('M1130 392L1112 352M1130 392L1150 352', '#0b0d12', 6), p.glow(1130, 560, 220, '#ff9a4a', 0.6), path('M1100 602L1130 500L1160 602Z', '#ffb867')),
      from(2, line('M880 602L856 560M856 602L884 560', INK, 8), p.glow(900, 570, 170, '#ff9a4a', 0.5), path('M850 574C856 548 868 552 866 520C890 540 896 560 888 576Z', '#ffcf80'))), snow(61, 130)],
  'own-sorceress': (p) => [
    p.sky([0, '#150a0a'], [0.6, '#48201a'], [0.85, '#7a3a20']), g('class="far"', path('M-100 540L300 420L620 470L1000 380L1300 450L1700 400V700H-100Z', '#241010'), path('M1080 420V250L1100 220H1150L1170 250V410Z', '#1c0c0c'), p.glow(1125, 220, 240, '#ff6a2a', 0.55), p.mist(400, '#c05a30', 0.3)),
    g('class="mid"', hill(604, 8, 11, '#0b0606'), p.glow(800, 590, 330, '#ff7a30', 0.65), ...[[720, 6], [752, 9], [790, 7], [824, 10], [866, 7], [894, 5]].map(([x, r]) => dot(x, 600, r, '#ffb45a', 'class="lamp"')),
      at(850, 604, [-1.45, 1.45], sitting(), line('M24 -52C36 -46 44 -30 46 -14', INK, 9)), dot(782, 584, 8, '#ffd08a'),
      from(1, at(560, 606, 1.5, path('M-40 2C-46 -52 -44 -104 -28 -128C-20 -138 -10 -142 -2 -143C-10 -150 -10 -160 -8 -164L-34 -162C-14 -178 0 -196 4 -226C16 -200 24 -178 44 -166L18 -164C24 -156 20 -146 12 -142C28 -134 34 -112 36 -88C40 -56 44 -28 50 2Z'), line('M58 4V-190', INK, 6), dot(58, -196, 9, '#ff9a4a')), p.glow(647, 312, 150, '#ff9a4a', 0.6)),
      from(2, path('M752 462C758 432 782 432 776 392C810 422 814 454 798 476C788 490 758 486 752 462Z', '#ffd68a', 'class="lamp"'), p.glow(790, 430, 210, '#ffc070', 0.6))), snow(67, 60, '#ff9a5a')],
  'own-paladin': (p) => [
    p.sky([0, '#1a2236'], [0.5, '#6d7488'], [0.8, '#c9b496']), p.glow(1120, 420, 560, '#ffe6b0', 0.45),
    g('class="far"', path('M-100 560L200 470L620 520L1100 440L1700 520V700H-100Z', '#3b3f50'), p.mist(420, '#ffe6b0', 0.35)), g('class="mid"', path('M-100 636H1700V960H-100Z', '#0d0e15'), path('M200 640V210L330 60L460 210V640Z', '#12151f'), path('M460 640V300H1010V640Z', '#12151f'), path('M284 250V170A46 46 0 0 1 376 170V250Z', '#c9b496'), g('class="swing" style="transform-origin:330px 130px"', at(330, 196, 1.7, bell('#0a0c12'))), from(1, rings(330, 200, '#ffe6b0')),
      path('M640 640V440A95 95 0 0 1 830 440V640Z', '#2c2a30'), path('M660 640V446A75 75 0 0 1 810 446V640Z', p.fade([[0, '#ffd28a'], [1, '#c07a3a']])), p.glow(735, 520, 260, '#ffc070', 0.45),
      // Isolde trong khung cửa
      at(735, 622, 1.15, path('M-34 2C-40 -50 -34 -104 -22 -128C-34 -150 -26 -188 2 -190C28 -188 38 -150 26 -128C36 -104 42 -50 38 2Z'), line('M2 -96V-64M-9 -86H13', '#c9a45a', 4)),
      ...[0, 1, 2].map((i) => rect(600 - i * 34, 622 + i * 14, 270 + i * 68, 16, i % 2 ? '#1a1c26' : '#20222c')),
      until(1, at(960, 652, [-1.3, 1.3], sitting())), from(1, at(560, 640, 1.25, kid()), path('M578 540H626V580C626 600 602 612 602 612C602 612 578 600 578 580Z', '#3a2c20'), line('M602 548V600M586 566H618', '#a8895a', 4)),
      from(2, line('M330 230C334 340 380 440 556 566', '#e8d4a4', 3))), snow(71, 40)],
  'own-amazon': (p) => { const r = noise(13), trunk = (x, w, fill) => path(`M${x} 640L${x + w * 0.2} -60H${x + w * 0.8}L${x + w} 640Z`, fill); return [
    p.sky([0, '#1c2410'], [0.5, '#5a5a24'], [0.8, '#a8843a']), p.glow(820, 330, 560, '#ffe08a', 0.5),
    g('class="far"', ...Array.from({ length: 12 }, (_, i) => trunk(40 + i * 135 + r() * 40, 34 + r() * 22, '#3a3c1c')), p.mist(380, '#e8c870', 0.3)),
    g('class="mid"', trunk(120, 96, '#12140a'), trunk(1330, 120, '#12140a'), hill(604, 8, 4, '#0c0d07'), at(800, 606, 1.35, sitting()),
      until(1, ...[[560, 1.2], [1010, -1.2], [680, 0.85], [1130, -1]].map(([x, s]) => at(x, 610, [s, Math.abs(s)], path('M-70 0L-62 -44C-76 -54 -84 -70 -92 -84C-78 -76 -66 -66 -54 -64C-30 -70 0 -70 22 -64L38 -40L64 -28L62 -18L36 -20L26 -30L20 0H10L8 -30L-34 -32L-48 -18L-58 0Z')))),
      from(1, at(610, 610, 1.4, path('M-28 2C-34 -48 -32 -100 -20 -124C-26 -136 -24 -162 -4 -164C-22 -168 -40 -156 -48 -140C-44 -164 -24 -180 0 -176C20 -174 24 -146 14 -130C28 -116 30 -84 30 -60L40 2Z'), line('M14 -118C34 -112 52 -110 70 -112', INK, 11), line('M70 -186C98 -150 98 -76 70 -40M70 -186V-40', INK, 5), line('M20 -112H112', '#e8dcb0', 3))),
      from(2, at(1110, 608, 1.35, path('M-60 0L-54 -60C-66 -74 -62 -90 -44 -92C-14 -96 14 -94 34 -98L48 -128L40 -150L56 -146L70 -138L78 -122L60 -118L52 -80C48 -70 40 -62 36 -56L38 0H28L22 -52L-24 -54L-38 -40L-46 0Z'), line('M50 -146C44 -170 34 -176 32 -194M47 -164L58 -178M58 -146C66 -166 78 -170 80 -190M66 -164L58 -176', INK, 5)))),
    g('class="snow leaves"', ...[0, -900].map((dy) => g('', ...Array.from({ length: 26 }, () => `<ellipse cx="${(r() * 1600) | 0}" cy="${(r() * 900 + dy) | 0}" rx="8" ry="3.4" fill="#d88a2a" opacity=".8" transform="rotate(${(r() * 90 - 45) | 0} 800 450)"/>`))))]; },
};

/** Tranh `id` thành chuỗi SVG. */
export function plate(id) {
  const p = new Plate(), body = PLATES[id](p).join('');
  return `<svg class="plate" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${p.defs.join('')}</defs>${body}</svg>`;
}

/** Cho tranh sang câu thứ `beat`; `choices` (một hoặc nhiều lựa chọn đã đưa ra) bật phần riêng của chúng. */
export function setBeat(svg, beat, choices) {
  const made = [choices].flat();
  for (const n of svg.querySelectorAll('[data-b], [data-x], [data-w]')) {
    const { b, x, w } = n.dataset;
    n.classList.toggle('off', (b !== undefined && beat < Number(b)) || (x !== undefined && beat >= Number(x)) || (w !== undefined && !made.includes(w)));
  }
}
export const PLATE_IDS = Object.keys(PLATES);
