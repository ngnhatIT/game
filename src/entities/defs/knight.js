export default {
  height: 2.75, scale: 1.42, glow: 0xff4a1a, shade: 2.5,
  blades: { 0: [[0, 0.24, 0], [0, 1.72, 0]] },
  // Hiệp sĩ không có đòn xoáy nên `spin` mượn nhát quét ngang.
  clips: { attack: 'attack1', cast: 'cast', spin: 'attack1' },
  stride: 1.76, // khớp STANCE, REACH trong knight_clips.py để chân không trượt
  cloth: ['coat', 'cape'],
};
