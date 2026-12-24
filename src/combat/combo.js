// Combo đánh thường 3 nhịp. Tổng sát thương mỗi giây giữ ngang bản một nhịp cũ (1 / 0,38 giây).
export const HITS = [
  { clip: 'attack1', windup: 0.2, recover: 0.2, mult: 1, radius: 3.1, arc: 2.1, knock: 0.25 },
  { clip: 'attack2', windup: 0.19, recover: 0.21, mult: 1.05, radius: 3.1, arc: 2.1, knock: 0.25 },
  { clip: 'attack3', windup: 0.34, recover: 0.3, mult: 1.75, radius: 3.6, arc: 1.5, knock: 0.9, heavy: true },
];
const GRACE = 0.9;

export const newCombo = () => ({ step: 0, until: -1 });

export function nextCombo(combo, now) {
  const i = now <= combo.until ? combo.step % HITS.length : 0;
  const hit = HITS[i];
  combo.step = i + 1;
  combo.until = now + hit.windup + hit.recover + GRACE;
  return hit;
}

export const breakCombo = (combo) => { combo.until = -1; };
