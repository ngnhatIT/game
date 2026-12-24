export default {
  height: 2.8, scale: 1.5, glow: 0x2ff0a4,
  // Không cầm vũ khí: xương `weapon` nằm dọc nắm đấm phải, từ cổ tay tới khớp ngón.
  blades: { 0: [[0, 0.05, 0], [0, 0.26, 0]] },
  // Chiêu đập đất truyền clip `slam` riêng; chạm đất ở t = 0,45.
  stride: 1.8, // khớp STANCE, REACH trong golem_clips.py để chân không trượt
  cloth: [],
};
