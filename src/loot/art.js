import { GEMS } from './gems.js';
import gear from './sheets/gear.js';
import trinkets from './sheets/trinkets.js';
import arms from './sheets/arms.js';
import relics from './sheets/relics.js';

export const SHEETS = { gear, trinkets, arms, relics };
/** Mã hình -> {pack, slot}. Mã nằm trong tên lưới `item_<mã>` và là một ô của ảnh `items/<pack>.webp`. */
export const ART = Object.fromEntries(Object.entries(SHEETS).flatMap(([pack, { ids, slots }]) => ids.map((id, i) => [id, { pack, slot: slots[i] }])));

// Tên lạ có thể trùng tên hàm sẵn có của Object, nên chỉ nhận mã thật sự nằm trong bảng.
const known = (code) => (Object.hasOwn(ART, code) ? code : null);
// Bỏ dấu cùng một cách với code() trong tools/blender/props/_items.py.
const plain = (name) => name.toLowerCase().replaceAll('đ', 'd').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Mã hình của một món theo tên, null khi không có hình riêng. */
export const artOf = (item) => known(plain(item.name));
/** Mã hình của ngọc (mọi cấp chung một hình) hoặc nguyên liệu. */
export const matArt = (id) => known(Object.hasOwn(GEMS, id) ? `gem-${GEMS[id].kind}` : `mat-${id}`);
