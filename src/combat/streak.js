// Chuỗi hạ gục: mỗi mạng nối tiếp trong WINDOW giây đẩy chuỗi lên, chạm mốc thì nhận thưởng của bậc.
export const WINDOW = 4;
export const STREAKS = [
  { at: 10, name: 'Say Máu' }, { at: 25, name: 'Tàn Sát' }, { at: 50, name: 'Huyết Tẩy' }, { at: 100, name: 'Tận Diệt' },
];
// Thưởng mỗi bậc: năng lượng và máu nhận ngay lúc chạm mốc, kinh nghiệm cộng thêm khi chuỗi còn sống.
export const REWARD = { energy: 10, heal: 0.03, xp: 0.05 };

export const newStreak = () => ({ count: 0, until: 0, tier: 0 });

/** Thêm một mạng; trả về bậc vừa chạm, 0 nếu chưa tới mốc mới. */
export function chain(streak, now) {
  if (now > streak.until) streak.count = streak.tier = 0;
  streak.count++;
  streak.until = now + WINDOW;
  if (streak.count !== STREAKS[streak.tier]?.at) return 0;
  return ++streak.tier;
}

export const fade = (streak, now) => { if (streak.count && now > streak.until) streak.count = streak.tier = 0; };
