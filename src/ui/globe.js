import { el } from './dom.js';

// Mây nhiễu lặp được, dùng chung cho cả hai cầu để chất lỏng có vẩn đục.
function cloud(color) {
  const N = 128, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), acc = new Float32Array(N * N);
  for (const [cells, amp] of [[4, 0.55], [8, 0.3], [16, 0.15]]) {
    const lat = Float32Array.from({ length: cells * cells }, Math.random);
    const at = (x, y) => lat[(y % cells) * cells + (x % cells)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * cells, v = (y / N) * cells, xi = u | 0, yi = v | 0;
      const s = (t) => t * t * (3 - 2 * t), fx = s(u - xi), fy = s(v - yi);
      const top = at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx, bot = at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx;
      acc[y * N + x] += amp * (top * (1 - fy) + bot * fy);
    }
  }
  acc.forEach((n, i) => {
    img.data.set(color, i * 4);
    img.data[i * 4 + 3] = 255 * Math.max(0, Math.min(1, (n - 0.42) * 3.2));
  });
  g.putImageData(img, 0, 0);
  return c;
}

export class Globe {
  /** theme: {top, deep, glow:[r,g,b], edge} */
  constructor(parent, cls, theme) {
    this.node = el('div', `globe ${cls}`, parent);
    this.canvas = el('canvas', '', this.node);
    this.frame = el('canvas', '', this.node);
    this.text = el('div', 'globe-text', this.node);
    this.theme = theme;
    this.cloud = cloud(theme.glow);
    this.value = this.ghost = 0;
    this.slosh = this.time = this.acc = 0;
  }

  resize(dpr) {
    const S = Math.round(this.node.clientWidth * dpr);
    if (!S) return;
    this.canvas.width = this.canvas.height = this.frame.width = this.frame.height = S;
    const c = S / 2, R = (this.R = S * 0.355), g = this.canvas.getContext('2d');
    this.S = S;
    this.body = g.createLinearGradient(0, 0, 0, 2 * R);
    this.body.addColorStop(0, this.theme.top);
    this.body.addColorStop(1, this.theme.deep);
    this.glass = g.createRadialGradient(c - R * 0.25, c - R * 0.3, R * 0.2, c, c, R);
    this.glass.addColorStop(0, 'rgba(0,0,0,0)');
    this.glass.addColorStop(0.62, 'rgba(0,0,0,.18)');
    this.glass.addColorStop(0.9, 'rgba(0,0,0,.72)');
    this.glass.addColorStop(1, 'rgba(0,0,0,.95)');
    this.shine = g.createLinearGradient(0, c - R, 0, c - R * 0.35);
    this.shine.addColorStop(0, 'rgba(255,240,215,.34)');
    this.shine.addColorStop(1, 'rgba(255,240,215,0)');
    this.drawFrame(S);
    this.draw();
  }

  update(dt, ratio) {
    ratio = Math.max(0, Math.min(1, ratio || 0));
    this.time += dt;
    this.slosh = Math.min(1, this.slosh * Math.exp(-dt * 1.6) + Math.abs(ratio - this.value) * dt * 14);
    this.value += (ratio - this.value) * Math.min(1, dt * 9);
    this.ghost = Math.max(this.value, this.ghost - dt * 0.35);
    if ((this.acc += dt) < 1 / 32 || !this.S) return;
    this.acc = 0;
    this.draw();
  }

  wave(g, level) {
    const { S, R, time } = this, c = S / 2, amp = R * (0.012 + 0.07 * this.slosh);
    const y = c + R - 2 * R * level;
    g.beginPath();
    g.moveTo(c - R, S);
    for (let i = 0; i <= 20; i++) {
      const x = (i / 20) * 2 - 1;
      g.lineTo(c + x * R, y + amp * (Math.sin(x * 4 + time * 2.6) + 0.6 * Math.sin(x * 7 - time * 3.7)));
    }
    g.lineTo(c + R, S);
    g.closePath();
    return y;
  }

  draw() {
    const g = this.canvas.getContext('2d'), { S, R, time, theme } = this, c = S / 2;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(c, c, R, 0, 7);
    g.clip();
    g.fillStyle = '#0b0807';
    g.fillRect(0, 0, S, S);
    if (this.ghost > this.value + 0.004) {
      this.wave(g, this.ghost);
      g.fillStyle = theme.edge;
      g.globalAlpha = 0.35;
      g.fill();
      g.globalAlpha = 1;
    }
    if (this.value > 0.003) {
      g.save();
      const y = this.wave(g, this.value);
      g.clip();
      g.translate(0, c - R);
      g.fillStyle = this.body;
      g.fillRect(0, 0, S, 2 * R + 2);
      g.translate(0, R - c);
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 2; k++) {
        const size = R * (k ? 1.5 : 2.3), ox = (time * R * (k ? 0.05 : -0.035)) % size, oy = (time * R * (k ? 0.09 : 0.05)) % size;
        g.globalAlpha = k ? 0.3 : 0.5;
        for (let a = -1; a < 3; a++) for (let b = -1; b < 3; b++) g.drawImage(this.cloud, a * size + ox, b * size - oy, size, size);
      }
      g.restore();
      // Mặt thoáng hình elip cho cảm giác khối cầu.
      const half = Math.sqrt(Math.max(0, R * R - (y - c) ** 2));
      g.beginPath();
      g.ellipse(c, y, half, half * 0.09, 0, 0, 7);
      g.fillStyle = theme.edge;
      g.globalAlpha = 0.5;
      g.fill();
      g.globalAlpha = 1;
    }
    g.fillStyle = this.glass;
    g.fillRect(0, 0, S, S);
    g.beginPath();
    g.ellipse(c - R * 0.12, c - R * 0.58, R * 0.55, R * 0.28, -0.22, 0, 7);
    g.fillStyle = this.shine;
    g.fill();
    g.restore();
  }

  drawFrame(S) {
    const g = this.frame.getContext('2d'), c = S / 2, R = S * 0.355;
    const metal = g.createConicGradient(-2.2, c, c);
    ['#857b69', '#3a342b', '#191512', '#4d453a', '#231e19', '#13100d', '#3b352c', '#6d6454', '#857b69'].forEach((k, i) => metal.addColorStop(i / 8, k));
    const spike = (angle, len, width) => {
      g.save();
      g.translate(c, c);
      g.rotate(angle);
      g.beginPath();
      g.moveTo(R * 1.1, -width);
      g.quadraticCurveTo(R * 1.2, -width * 0.2, R * (1.1 + len), 0);
      g.quadraticCurveTo(R * 1.2, width * 0.2, R * 1.1, width);
      g.closePath();
      const m = g.createLinearGradient(0, -width, 0, width);
      m.addColorStop(0, '#776d5c'); m.addColorStop(0.5, '#2c2620'); m.addColorStop(1, '#0e0b09');
      g.fillStyle = m; g.fill();
      g.strokeStyle = '#050403'; g.lineWidth = S * 0.006; g.stroke();
      g.restore();
    };
    for (let i = 0; i < 16; i++) spike((i * Math.PI) / 8, i % 4 === 0 ? 0.3 : i % 2 ? 0.09 : 0.18, R * (i % 4 === 0 ? 0.17 : 0.09));

    const ring = (r, w, style) => { g.beginPath(); g.arc(c, c, r, 0, 7); g.lineWidth = w; g.strokeStyle = style; g.stroke(); };
    ring(R * 1.09, R * 0.24, '#050403');
    ring(R * 1.09, R * 0.2, metal);
    ring(R * 1.17, R * 0.012, 'rgba(225,208,170,.4)');
    ring(R * 1.03, R * 0.02, '#060403');
    ring(R * 1.005, R * 0.03, 'rgba(214,196,158,.28)');
    for (let i = 0; i < 72; i++) {
      if (i % 9 === 0) continue;
      const a = (i * Math.PI) / 36, r1 = i % 3 ? 1.12 : 1.15;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * R * 1.07, c + Math.sin(a) * R * 1.07);
      g.lineTo(c + Math.cos(a + (i % 3 === 1 ? 0.04 : 0)) * R * r1, c + Math.sin(a + (i % 3 === 1 ? 0.04 : 0)) * R * r1);
      g.strokeStyle = 'rgba(5,3,2,.8)'; g.lineWidth = R * 0.018; g.stroke();
    }
    // Bốn vuốt sắt kẹp vào mặt kính.
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(c, c);
      g.rotate(Math.PI / 4 + (i * Math.PI) / 2);
      g.beginPath();
      g.moveTo(R * 1.2, -R * 0.15);
      g.quadraticCurveTo(R * 0.98, -R * 0.13, R * 0.74, R * 0.05);
      g.quadraticCurveTo(R * 1, R * 0.03, R * 1.2, R * 0.15);
      g.closePath();
      const m = g.createLinearGradient(0, -R * 0.15, 0, R * 0.15);
      m.addColorStop(0, i > 1 ? '#a3967c' : '#544b3f'); m.addColorStop(1, '#15110e');
      g.fillStyle = m; g.fill();
      g.strokeStyle = '#050403'; g.lineWidth = S * 0.007; g.stroke();
      g.beginPath(); g.arc(R * 1.1, 0, R * 0.045, 0, 7); g.fillStyle = '#8d8069'; g.fill(); g.stroke();
      g.restore();
    }
  }
}
