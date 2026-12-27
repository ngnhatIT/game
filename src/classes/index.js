// Sổ các lớp nhân vật. Chỉ dữ liệu: cây kỹ năng, đồ và giao diện đọc từ đây; chiêu ở <lớp>/skills.js, cặp Cộng Hưởng ở <lớp>/pairs.js, biểu tượng ở <lớp>/icons.js.
import necromancer from './necromancer/data.js';
import barbarian from './barbarian/data.js';
import sorceress from './sorceress/data.js';
import paladin from './paladin/data.js';
import amazon from './amazon/data.js';

export const CLASSES = { necromancer, barbarian, sorceress, paladin, amazon };

/** Lớp đang chơi: main.js đặt đúng một lần trước khi dựng game, đồ rơi đọc từ đây. */
export const hero = { id: 'necromancer' };
