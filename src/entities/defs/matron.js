export default {
  lazy: true, height: 4.6, scale: 2.7, glow: 0xd2c81e,
  // Không cầm vũ khí: xương `weapon` nằm dọc bàn tay phải.
  blades: { 0: [[0, 0.05, 0], [0, 0.3, 0]] },
  clips: { attack: 'claw', cast: 'spit', spin: 'lay', stun: 'exhaust', spawn: 'roar' }, // lash truyền tên riêng
  stride: 1.643, // khớp STANCE, REACH trong matron_clips.py để tay bấu đất không trượt
  cloth: [],
};
