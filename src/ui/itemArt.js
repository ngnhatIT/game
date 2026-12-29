import { ART, artOf, matArt, SHEETS } from '../loot/art.js';
import { MATERIALS } from '../rpg/materials.js';
import { el } from './dom.js';
import { ICONS } from './icons.js';

const images = {}; // gói -> ảnh đã giải mã; gói hỏng thì vắng mặt

export async function loadItemArt() {
  await Promise.all(Object.entries(SHEETS).map(async ([pack, { src }]) => {
    const image = new Image();
    image.src = `${import.meta.env.BASE_URL}${src}`;
    try {
      await image.decode();
      images[pack] = image;
    } catch (error) {
      console.warn(`Thiếu ảnh vật phẩm ${pack}, dùng biểu tượng chung.`, error); // túi đồ vẫn dùng được
    }
  }));
}

// Vẽ từ ảnh đang giữ chứ không đặt làm ảnh nền: ảnh nền có thể phải tải lại, ô trống hình một lúc.
function paint(node, code, icon) {
  const image = images[ART[code]?.pack];
  if (!image) { node.innerHTML = icon; return; }
  const { cols, rows, ids } = SHEETS[ART[code].pack], at = ids.indexOf(code), w = image.naturalWidth / cols, h = image.naturalHeight / rows;
  node.replaceChildren();
  const cell = el('canvas', 'art', node);
  cell.dataset.art = code;
  cell.setAttribute('aria-hidden', 'true');
  cell.width = w;
  cell.height = h;
  cell.getContext('2d').drawImage(image, (at % cols) * w, Math.floor(at / cols) * h, w, h, 0, 0, w, h);
}

/** Vẽ hình của món vào `node`; ô trống, tên lạ hay ảnh hỏng thì hiện biểu tượng chung của ô đồ. */
export const paintItem = (node, item, slot) => paint(node, item && artOf(item), ICONS[slot]);
/** Vẽ ngọc hoặc nguyên liệu. Nguyên liệu xưa nay không có biểu tượng, còn lại lùi về viên ngọc chung. */
export const paintMat = (node, id) => paint(node, matArt(id), Object.hasOwn(MATERIALS, id) ? '' : ICONS.gem);
