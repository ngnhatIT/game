// Combo đánh thường 3 nhịp. Tổng sát thương mỗi giây giữ ngang bản một nhịp cũ (1 / 0,38 giây).
export const HITS = [
  { clip: 'attack1', windup: 0.2, recover: 0.2, mult: 1, radius: 3.1, arc: 2.1, knock: 0.25 },
  { clip: 'attack2', windup: 0.19, recover: 0.21, mult: 1.05, radius: 3.1, arc: 2.1, knock: 0.25 },
  { clip: 'attack3', windup: 0.34, recover: 0.3, mult: 1.75, radius: 3.6, arc: 1.5, knock: 0.9, heavy: true },
];
// Vuốt của Huyết Quỷ: hai nhát quét rồi một cú giáng xuống đất. `mult` còn nhân theo bậc chiêu.
export const CLAWS = [
  { clip: 'attack1', windup: 0.17, recover: 0.19, mult: 2, radius: 4.6, arc: 2.5, knock: 0.3 },
  { clip: 'attack2', windup: 0.17, recover: 0.19, mult: 2, radius: 4.6, arc: 2.5, knock: 0.3 },
  { clip: 'attack3', windup: 0.32, recover: 0.28, mult: 3.4, radius: 4.2, arc: 0, knock: 0.9, heavy: true },
];
const GRACE = 0.9;

export const newCombo = () => ({ step: 0, until: -1 });

export function nextCombo(combo, now, hits = HITS) {
  const i = now <= combo.until ? combo.step % hits.length : 0;
  const hit = hits[i];
  combo.step = i + 1;
  combo.until = now + hit.windup + hit.recover + GRACE;
  return hit;
}

export const breakCombo = (combo) => { combo.until = -1; };
