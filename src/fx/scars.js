// Dấu chiêu để lại trên thân quái vài giây: cháy sém, độc lục, máu loang, nứt vàng, sương giá, điện giật.
// Vẽ ngay trong vật liệu của quái (skinnedRig.js), không thêm lưới hay lần vẽ nào.

/** `id` khớp nhánh trong SCAR_GLSL, `life` là giây. */
export const SCARS = {
  burn: { id: 1, life: 4 }, venom: { id: 2, life: 4 }, blood: { id: 3, life: 4 },
  holy: { id: 4, life: 4 }, frost: { id: 5, life: 4 }, shock: { id: 6, life: 3 },
};

const known = new Map();
/** Đoán hệ theo màu của chiêu; màu trung tính (xương, thép, gió) thì không đoán. */
export function scarOf(hex) {
  if (typeof hex !== 'number') return null;
  if (known.has(hex)) return known.get(hex);
  const r = (hex >> 16 & 255) / 255, g = (hex >> 8 & 255) / 255, b = (hex & 255) / 255, v = Math.max(r, g, b), c = v - Math.min(r, g, b), s = v && c / v;
  const h = !c ? 0 : 60 * (v === r ? ((g - b) / c + 6) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4);
  const kind = h > 170 && h < 222 && s > 0.2 ? 'frost'
    : s < 0.35 ? null
      : h >= 222 && h < 290 ? 'shock'
        : h >= 58 && h < 75 && v > 0.95 ? 'shock' // vàng chanh của sét Nữ Chiến Binh
          : h >= 58 && h < 140 && v < 0.95 ? 'venom'
            : s > 0.44 && h >= 32 && h < 58 ? 'holy'
              : s > 0.5 && h >= 13 && h < 32 ? 'burn'
                : h < 13 || h > 340 ? 'blood' : null;
  known.set(hex, kind);
  return kind;
}

/** Độ đậm khi đã qua `age` trên `life` giây: hiện ngay, giữ một lúc rồi phai dần. */
export const scarFade = (age, life) => Math.min(1, age / 0.1) * Math.min(1, Math.max(0, (life - age) / (life * 0.32)));

// uScar: loại, độ đậm, giờ, hạt giống. vScar: chỗ trên thân lúc đứng nghỉ, thân cao chừng 2 đơn vị nên dấu dính theo da.
export const SCAR_GLSL = /* glsl */`
uniform vec4 uScar; varying vec3 vScar;
float sHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec4 sHash4(vec4 n) { n = fract(n * 0.1031); n *= n + 33.33; return fract(n * (n + n)); }
float sNoise(vec3 p) { // tám góc băm trong hai lượt vec4: quái đứng kín màn hình vẫn rẻ
  vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  vec4 n = i.x + i.y * 157.0 + i.z * 113.0 + vec4(0.0, 157.0, 113.0, 270.0), h = mix(sHash4(n), sHash4(n + 1.0), f.x);
  return mix(mix(h.x, h.y, f.y), mix(h.z, h.w, f.y), f.z);
}
float broadCut(vec3 q) { return 0.16 * sin(q.x * 5.0 + q.z * 3.0); }
vec3 scar(inout vec3 skin, inout float rough, inout float metal, float up) {
  float kind = uScar.x, s = uScar.y; vec3 q = vScar + uScar.w, glow = vec3(0.0);
  bool wetKind = kind > 1.5 && kind < 3.5; // độc và máu có vân riêng, máu và sét không có gân: khỏi tính thừa
  float broad = wetKind ? 0.5 : sNoise(q * 4.2) * 0.65 + sNoise(q * 9.5) * 0.35, fine = sNoise(q * 15.0), edge = 0.74 - 0.22 * s;
  float vein = kind > 5.5 || kind > 2.5 && kind < 3.5 ? 0.0 : 1.0 - abs(sNoise(q * 6.5 + broad) * 2.0 - 1.0);
  float torn = smoothstep(0.35, 0.7, fine); // vệt sáng đứt quãng, không thành nét vẽ liền
  if (kind < 1.5) {
    float soot = smoothstep(edge, edge + 0.1, broad);
    skin = mix(skin, vec3(0.014, 0.011, 0.01) + 0.03 * fine, soot * 0.94); rough = mix(rough, 0.95, soot); metal *= 1.0 - soot;
    glow = vec3(1.15, 0.24, 0.03) * torn * smoothstep(0.88, 1.0, vein) * smoothstep(edge - 0.03, edge + 0.06, broad) * s * s * (0.75 + 0.35 * sin(uScar.z * 6.0 + broad * 30.0));
  } else if (kind < 2.5) {
    float wet = smoothstep(edge, edge + 0.08, sNoise(q * vec3(6.0, 2.6, 6.0)) * 0.65 + fine * 0.35);
    skin = mix(skin, vec3(0.055, 0.15, 0.015), wet * 0.88); rough = mix(rough, 0.2, wet); metal *= 1.0 - wet;
    glow = vec3(0.07, 0.2, 0.012) * (wet * 0.3 + smoothstep(0.88, 1.0, vein) * torn * wet) * s;
  } else if (kind < 3.5) {
    // Vết chém xiên hở thịt, cách quãng khắp thân, máu tươi chảy dọc xuống từ đó.
    float lean = q.y * 0.86 + (q.x + q.z) * 0.42 + broadCut(q), row = floor(lean * 2.6), cut = abs(fract(lean * 2.6) - 0.5);
    float on = step(0.3, sHash(vec3(row, uScar.w, 2.0))) * smoothstep(0.38, 0.52, sNoise(vec3(q.x * 2.6, row * 7.0, q.z * 2.6)));
    float open = smoothstep(0.2, 0.13, cut + 0.05 * fine) * on * s, flesh = smoothstep(0.1, 0.03, cut) * on * s;
    float wet = max(open, smoothstep(edge - 0.02, edge + 0.05, sNoise(q * vec3(7.5, 1.7, 7.5)) * 0.7 + fine * 0.3));
    skin = mix(skin, mix(vec3(0.2, 0.004, 0.006), vec3(0.03, 0.001, 0.002), open * (1.0 - flesh)), wet * 0.96); rough = mix(rough, 0.16, wet * s); metal *= 1.0 - wet;
    glow = vec3(0.62, 0.02, 0.018) * flesh * (0.6 + 0.6 * fine) + vec3(0.085, 0.002, 0.003) * wet * s; // thịt hở đỏ rực, đọc được trong tối
  } else if (kind < 4.5) {
    float on = smoothstep(edge - 0.12, edge + 0.05, broad), split = smoothstep(0.84, 0.95, vein) * on;
    skin *= 1.0 - 0.8 * smoothstep(0.62, 0.84, vein) * on * s; // mép nứt cháy sẫm để nét vàng nổi cả trên thân sáng
    glow = (vec3(1.7, 0.92, 0.2) * (0.45 + 0.55 * torn) * split + vec3(0.2, 0.09, 0.012) * smoothstep(0.55, 0.9, vein) * on) * s * (0.85 + 0.2 * sin(uScar.z * 4.0 + broad * 20.0));
  } else if (kind < 5.5) {
    float rime = smoothstep(edge, edge + 0.16, broad * 0.8 + 0.28 * max(up, 0.0) + 0.1 * fine);
    skin = mix(skin, vec3(0.5, 0.72, 0.92) * (0.75 + 0.4 * fine), rime * 0.75); rough = mix(rough, 0.35, rime); metal *= 1.0 - rime;
    glow = vec3(0.05, 0.12, 0.2) * rime + vec3(0.5, 0.8, 1.1) * smoothstep(0.93, 1.0, vein) * rime * 0.5;
  } else {
    float beat = floor(uScar.z * 14.0), arc = 1.0 - abs(sNoise(q * 5.0 + vec3(beat * 0.37, beat * 0.71, 0.0)) * 2.0 - 1.0);
    skin *= 1.0 - 0.45 * smoothstep(edge, edge + 0.12, broad);
    glow = vec3(0.42, 0.5, 1.5) * torn * smoothstep(0.9, 1.0, arc) * s * (0.55 + 0.6 * sHash(vec3(beat, uScar.w, 1.0)));
  }
  return glow;
}`;
