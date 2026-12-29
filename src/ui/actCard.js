import { REGIONS } from '../world/regions.js';
import { el } from './dom.js';
import { ferry } from './plates.js';
import { picture } from './worldChart.js';

const ACTS = { 2: { no: 'Hồi Hai', name: 'Người Đưa Đò' } };
const STAY = 9500, WAIT = 3.6; // mili giây tự khép; giây chờ sau cảnh thoại để đọc xong dòng báo thưởng

const lamps = Array.from({ length: 13 }, (_, i) => { const x = 170 + i * 105, y = 566 - Math.sin((i / 12) * Math.PI) * 26, s = 0.6 + Math.sin((i / 12) * Math.PI) * 0.1; return `<g style="--i:${i}"><circle cx="${x}" cy="${y}" r="${46 * s}" fill="url(#act-glow)" style="--i:${i}"/><path d="M${x} ${y + 34}V${y + 8}" stroke="#0a0f15" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${6 * s}" fill="#ffe2a0" style="--i:${i}"/><circle cx="${x}" cy="${y + 78}" r="${20 * s}" fill="url(#act-glow)" opacity=".5" style="--i:${i}"/></g>`; }).join('');
// Bến lúc chưa sáng: hàng đèn thắp dần, con đò đi ngang, người lái đứng, ghế giữa trống.
const SCENE = `<svg class="act-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="act-sky" x2="0" y2="1"><stop offset="0" stop-color="#05080e"/><stop offset=".45" stop-color="#132131"/><stop offset=".64" stop-color="#2f4657"/><stop offset=".66" stop-color="#0c151d"/><stop offset="1" stop-color="#020407"/></linearGradient><radialGradient id="act-glow"><stop offset="0" stop-color="#ffbf66" stop-opacity=".85"/><stop offset=".4" stop-color="#ff9a3c" stop-opacity=".26"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>
<rect width="1600" height="900" fill="url(#act-sky)"/><path d="M0 588C120 560 210 572 330 580C520 590 700 578 860 584C1060 590 1210 566 1330 574C1440 566 1530 572 1600 584V600H0Z" fill="#070c12"/>
<g class="act-lamps">${lamps}</g><path d="M60 690h180M330 742h260M980 716h220M1240 770h250M700 830h330M140 820h150" stroke="#46606f" stroke-width="2" opacity=".35"/>
<g class="act-boat"><circle cx="1035" cy="541" r="125" fill="url(#act-glow)"/>${ferry(760, 712, 0.67)}</g></svg>`;

/** Màn chuyển hồi phủ kín màn hình; bấm phím nào cũng qua, để yên thì tự khép. `then` chạy đúng một lần. */
export function actCard(root, act, then) {
  const { no, name } = ACTS[act], m = el('div', 'modal act', root); // lớp `modal` khóa điều khiển nhân vật
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-modal', 'true');
  m.setAttribute('aria-label', `${no}: ${name}`);
  m.innerHTML = SCENE;
  const text = el('div', 'act-text', m), born = performance.now();
  el('p', '', text, no);
  el('h1', '', text, name);
  const skip = el('button', 'act-skip', m, 'Tiếp');
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    m.remove();
    then?.();
  };
  const timer = setTimeout(end, STAY), pass = () => { if (performance.now() - born > 700) end(); }; // phím vừa khép cảnh thoại không được khép luôn màn này
  m.addEventListener('click', pass);
  m.addEventListener('keydown', (e) => { e.stopPropagation(); e.preventDefault(); if (!e.repeat && ['Escape', 'Enter', ' ', 'f', 'F'].includes(e.key)) pass(); });
  m.addEventListener('mousedown', (e) => e.preventDefault());
  skip.focus({ preventScroll: true });
  return m;
}

/** Biển tên vùng lúc đặt chân tới lần đầu: tranh của vùng trên hải đồ, tên, câu phụ. Không chặn điều khiển. */
export function placeSign(root, id, sub = REGIONS[id].sub) {
  const n = el('div', 'banner sign'), art = el('img', 'sign-art', n);
  art.alt = '';
  art.src = picture(id);
  el('div', 'sign-name', n, REGIONS[id].name);
  el('i', 'sign-rule', n);
  el('div', 'banner-sub', n, sub);
  n.addEventListener('animationend', (e) => e.target === n && n.remove());
  root.prepend(n); // nằm dưới các bảng
  return n;
}

/** Mở màn Hồi Hai khi chương `coins` tới lượt; đã nghe mở chuyện rồi thì thôi. Xong thì hải đồ mở ra cho sương phía bắc tan. */
export class ActWatch {
  constructor(game, root) { Object.assign(this, { game, root, wait: 0 }); }

  update(dt) {
    const { story, zones, running, ui } = this.game;
    if (this.game.actShown || !running || story.chapter?.id !== 'coins' || story.phase !== 'open' || !zones.inTown || ui.hasModal) return;
    if ((this.wait += dt) < WAIT) return;
    this.game.actShown = true; // có lưu: mỗi ván chỉ mở màn một lần
    this.game.input.reset();
    this.game.audio.play('bell', { volume: 0.5 });
    actCard(this.root, 2, () => ui.waypoints.open(true));
  }
}
