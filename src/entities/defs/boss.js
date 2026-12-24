export default {
  height: 5, scale: 2.7, glow: 0xff6a1a,
  blades: { 0: [[0, 0.62, 0], [0, 1.2, 0.05]] },
  // Tên mặc định chỉ để dự phòng: mỗi đòn nên truyền clip riêng (slam, sweep, charge, volley, rain, ring, wheel, wheelR, roar).
  clips: { attack: 'slam', cast: 'volley', spin: 'ring', stun: 'exhaust', spawn: 'roar' },
  stride: 1.375, // khớp CONTACT, FRONT, BACK trong boss_clips.py để chân không trượt
};
