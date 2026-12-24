# Hầm Mộ Malgrath

Vertical slice ARPG isometric dark fantasy: Three.js + Web Audio, mọi hình ảnh và âm thanh sinh bằng code.

```bash
npm install
npm run dev     # http://localhost:5175
npm test        # test logic
npm run build   # bản tĩnh trong dist/
```

Thêm `?seed=123` vào URL để chơi lại đúng một hầm ngục.

| Phím | Tác dụng |
|---|---|
| Chuột trái | Di chuyển, tấn công, nhặt đồ (giữ `Shift` để đứng yên đánh) |
| `Q W E R` hoặc `1 2 3 4` | Kỹ năng |
| `Space` | Lướt né đòn |
| `Tab` | Đổi giữa chuột và WASD (khi đó kỹ năng dùng `1 2 3 4`) |
| `F` / `I` / `M` / `Enter` | Nhặt đồ gần nhất / túi đồ / tắt tiếng / chat |

## Cấu trúc

- `src/core` cấu hình, RNG theo seed, object pool, input
- `src/world` sinh hầm ngục, A*, mesh theo chunk, texture, ánh sáng, đuốc
- `src/entities` người chơi, quái, boss, bot, model và hoạt ảnh
- `src/combat` sát thương, kỹ năng, đạn, vùng đòn
- `src/fx` particle, vệt vũ khí, hiệu ứng, camera, hậu kỳ
- `src/loot` vật phẩm, túi đồ, đồ rơi · `src/ui` giao diện · `src/audio` âm thanh tổng hợp
