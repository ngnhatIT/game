// Dấu truyện để lại trên trời đất. Chủ đề không với tới `game` nên đọc ở đây; `lit`, `fate`, `calm` là uniform dùng chung mọi lần dựng vùng.
// lit: hải đăng đã thắp. fate: đò đã sang sông. calm: bão ở cảng đã tan.
export const omens = { at: -1, lit: { value: 0 }, fate: { value: 0 }, calm: { value: 0 } };

/** Chương truyện phải vượt qua thì trời vùng đó mới đổi: hạ Khổng Lồ Tro, hạ Thuyền Trưởng Vorr. */
const TURN = { ash: 3, harbor: 12 };
const ease = (u, on, step) => { u.value = Math.min(1, Math.max(0, u.value + (on ? step : -step))); };
export const turned = (region) => omens.at > (TURN[region] ?? Infinity);

/** Gọi mỗi khung hình. Lần đầu nhận nguyên trạng bản lưu, về sau chuyển êm trong vài giây. */
export function heed(game, dt) {
  const { story, dungeon: d, zones } = game, step = omens.at < 0 ? 1 : dt * 0.35;
  omens.at = story.at;
  ease(omens.lit, story.lit, step);
  ease(omens.fate, story.fate, step);
  ease(omens.calm, turned('harbor'), step);
  if (!d?.theme?.after) return; // thành và hầm không có trời khác
  const after = turned(d.region);
  if (Boolean(d.turned) === after) return;
  d.turned = after;
  d.mood = after ? d.theme.after : d.theme.mood;
  game.lighting.setMap(d);
  game.weather.set(zones.look);
  game.postfx.setRegion(zones.look);
}
