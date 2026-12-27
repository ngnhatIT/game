import { CLASSES, hero } from '../classes/index.js';

// Biến thể chiêu do đồ Huyền Thoại mở, của mọi lớp; chữ và số ở classes/<lớp>/data.js.
export const POWERS = Object.values(CLASSES).flatMap((c) => c.powers.map((p) => ({ ...p, cls: c.id })));

/** Chỉ ra quyền năng của lớp đang chơi. */
export const rollPower = (rng) => rng.pick(CLASSES[hero.id].powers).id;
