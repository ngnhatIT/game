import { el } from './dom.js';

const KEY = 'ham-mo-malgrath-caidat';
const GREEN = 8; // cấp từ đó chế độ tự động ẩn nhãn đồ Thường
export const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const share = (v) => typeof v === 'number' && v >= 0 && v <= 1;
const oneOf = (...list) => (v) => list.includes(v);
// Trường: [giá trị mặc định, phép kiểm]. Trường hỏng về mặc định, trường lành giữ nguyên.
const FIELDS = {
  master: [() => 1, share], music: [() => 1, share], sfx: [() => 1, share],
  quality: [() => 'high', oneOf('low', 'medium', 'high')],
  shake: [() => (calm() ? 0 : 1), share],
  mode: [() => 'click', oneOf('click', 'wasd')], // cách đi, đổi bằng Tab
  numbers: [() => true, (v) => typeof v === 'boolean'],
  trail: [() => true, (v) => typeof v === 'boolean'],
  labels: [() => 'auto', oneOf('auto', 'all', 'magic', 'rare')],
  seen: [() => [], (v) => Array.isArray(v) && v.every((x) => typeof x === 'string')], // lời nhắc người mới đã hiện
};

/** Cài đặt nhớ trong trình duyệt, tách khỏi bản lưu nên chơi mới không mất. Đọc thẳng `settings.shake`, ghi bằng `set`. */
export class Settings {
  constructor(storage) {
    this.storage = storage;
    let data = null;
    try { data = JSON.parse(storage.getItem(KEY)); } catch { /* bị chặn hoặc hỏng: dùng mặc định */ }
    for (const k in FIELDS) this[k] = FIELDS[k][1](data?.[k]) ? data[k] : FIELDS[k][0]();
  }

  set(key, value) {
    this[key] = value;
    try { this.storage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.keys(FIELDS).map((k) => [k, this[k]])))); } catch { /* không lưu được thì vẫn dùng trong phiên này */ }
  }
}

/** Bậc đồ thấp nhất còn hiện nhãn khi không giữ Alt. */
export const labelFloor = (mode, level) => ({ all: 0, magic: 1, rare: 2 }[mode] ?? (level >= GREEN ? 1 : 0));

export const KEYS = [
  ['Chuột trái', 'đi, đánh, nhặt đồ'], ['Shift + chuột', 'đứng yên mà đánh'],
  ['Q W E R', 'tung chiêu (hoặc 1 2 3 4)'], ['Chuột phải, A', 'ô chiêu 5 và 6 (WASD: E thay A)'], ['Space', 'lướt né đòn'],
  ['G', 'uống bình máu'], ['C, 6', 'uống bình năng lượng'], ['F', 'nói chuyện, vào cổng, nhặt đồ'],
  ['Alt', 'giữ để hiện mọi nhãn đồ'], ['T', 'mở cổng về thành'],
  ['V', 'tự đi tới việc đang theo dõi'],
  ['I', 'túi đồ'], ['K', 'cây kỹ năng'], ['U', 'tủ trang phục'],
  ['J', 'sổ nhiệm vụ'], ['P', 'Tinh Hoa (từ cấp 30)'], ['B', 'sổ thử thách'], ['H', 'sổ truyện'], ['M', 'bản đồ lớn'], ['O', 'bản đồ thế giới'],
  ['Tab', 'đổi giữa chuột và WASD'], ['Enter', 'mở lại nhật ký'],
  ['N', 'tắt hoặc bật tiếng'], ['Esc', 'tạm dừng'],
];

export function keyTable(box) {
  const list = el('dl', 'keys', box);
  for (const [key, what] of KEYS) {
    const row = el('div', '', list);
    el('kbd', '', el('dt', '', row), key);
    el('dd', '', row, what);
  }
}

const percent = (v) => `${Math.round(v * 100)}%`;

/** Các dòng cài đặt; đổi là áp ngay qua `onChange(key)`. */
export function settingRows(box, settings, onChange) {
  const form = el('div', 'options', box);
  const row = (key, label, tag, note) => {
    const line = el('div', 'option', form), id = `opt-${key}`;
    el('label', '', line, label).htmlFor = id;
    const input = el(tag, '', line);
    input.id = id;
    const out = el('output', '', line);
    if (note) {
      el('small', '', line, note).id = `${id}-note`;
      input.setAttribute('aria-describedby', `${id}-note`);
    }
    return { input, out };
  };
  const change = (key, value) => { settings.set(key, value); onChange(key); };
  const slider = (key, label) => {
    const { input, out } = row(key, label, 'input');
    Object.assign(input, { type: 'range', min: 0, max: 100, step: 5, value: Math.round(settings[key] * 100) });
    const show = () => { out.textContent = settings[key] ? percent(settings[key]) : 'Tắt'; input.style.setProperty('--v', percent(settings[key])); };
    input.addEventListener('input', () => { change(key, input.value / 100); show(); });
    show();
  };
  const choice = (key, label, options, note) => {
    const { input } = row(key, label, 'select', note);
    for (const [value, text] of options) el('option', '', input, text).value = value;
    input.value = settings[key];
    input.addEventListener('change', () => change(key, input.value));
  };
  slider('master', 'Âm lượng tổng');
  slider('music', 'Nhạc');
  slider('sfx', 'Hiệu ứng');
  choice('quality', 'Chất lượng hình', [['low', 'Thấp'], ['medium', 'Vừa'], ['high', 'Cao']]);
  slider('shake', 'Rung màn hình');
  choice('labels', 'Nhãn đồ dưới đất', [['auto', 'Tự động'], ['all', 'Hiện tất cả'], ['magic', 'Từ Ma Thuật'], ['rare', 'Từ Hiếm']], `Tự động: ẩn đồ Thường từ cấp ${GREEN}. Giữ Alt để hiện tất cả.`);
  const toggle = (key, label, note) => {
    const { input } = row(key, label, 'input', note);
    Object.assign(input, { type: 'checkbox', checked: settings[key] });
    input.addEventListener('change', () => change(key, input.checked));
  };
  toggle('numbers', 'Số sát thương');
  toggle('trail', 'Vệt dẫn đường', 'Vệt sáng dưới đất tới việc đang theo dõi.');
}
