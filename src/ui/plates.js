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
    from(2, at(810, 120, 1.7, bell('#e9d9ff')), rings(810, 120, '#e9d9ff')),
    // mép vết nứt
    g('class="near"', path('M-100 -60H560L470 120L540 260L430 420L520 600L420 960H-100ZM1700 -60H1090L1150 110L1070 270L1190 430L1090 610L1200 960H1700Z', '#05030a'), line('M560 -60L470 120L540 260L430 420L520 600L420 960M1090 -60L1150 110L1070 270L1190 430L1090 610L1200 960', '#b98aff', 4, 'class="lamp"')), snow(41, 40, '#d9c8ff')],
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

/** Cho tranh sang câu thứ `beat`; `choice` bật phần riêng của lựa chọn. */
export function setBeat(svg, beat, choice) {
  for (const n of svg.querySelectorAll('[data-b], [data-x], [data-w]')) {
    const { b, x, w } = n.dataset;
    n.classList.toggle('off', (b !== undefined && beat < Number(b)) || (x !== undefined && beat >= Number(x)) || (w !== undefined && w !== choice));
  }
}
export const PLATE_IDS = Object.keys(PLATES);
