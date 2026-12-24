# Hầm Mộ Malgrath

Vertical slice ARPG isometric dark fantasy: Three.js + Web Audio, không dùng asset của bên thứ ba. Hình ảnh và âm thanh sinh bằng code; model nhân vật do script trong `tools/blender` dựng ra.

```bash
npm install
npm run dev     # http://localhost:5175
npm test        # test logic
npm run build   # bản tĩnh trong dist/
npm run models  # dựng lại model bằng Blender (chỉ khi sửa tools/blender, mất vài phút); thêm `-- knight` để dựng một con
```

Thêm `?seed=123` vào URL để chơi lại đúng một hầm ngục; `?zone=dungeon` hoặc `?zone=wild` để vào thẳng vùng đó.

## Vòng chơi

1. **Thành Valdrak**: mua đồ, rèn, lật bài, nhận tối đa 3 nhiệm vụ từ ba NPC, chế hai bộ trang bị ở Thợ Rèn.
2. **Hoang Dã** (cổng xanh lục): farm một mình ở ba miền, quái kéo về liên tục, có toán tinh anh đi tuần và ba sự kiện bất ngờ. Quái cho kinh nghiệm, vàng, đồ và nguyên liệu.
3. **Hầm Mộ** (cổng xanh lam): đi cùng ba đồng đội, đánh Malgrath. Hạ boss thì hầm và hoang dã cùng khó lên một bậc.

Trò chơi chưa có lưu: tải lại trang là chơi lại từ đầu.

| Phím | Tác dụng |
|---|---|
| Chuột trái | Di chuyển, tấn công, nhặt đồ (giữ `Shift` để đứng yên đánh) |
| `Q W E R` hoặc `1 2 3 4` | Kỹ năng |
| `Space` | Lướt né đòn |
| `Tab` | Đổi giữa chuột và WASD (khi đó kỹ năng dùng `1 2 3 4`) |
| `G` hoặc `5` | Uống bình máu |
| `F` | Nói chuyện, vào cổng, mở rương; không có thì nhặt đồ gần nhất |
| `T` | Mở cổng về thành |
| `I` / `J` / `M` / `Enter` | Túi đồ / sổ nhiệm vụ / tắt tiếng / chat |

## Cấu trúc

- `src/core` cấu hình, RNG theo seed, object pool, input
- `src/world` ba vùng và cách chuyển vùng, sinh hầm ngục, thành, hoang dã, A*, mesh theo chunk, texture, ánh sáng, đuốc
- `src/entities` người chơi, quái, boss, bot, model và hoạt ảnh
- `src/combat` sát thương, kỹ năng, đạn, vùng đòn
- `src/fx` particle, vệt vũ khí, hiệu ứng, camera, hậu kỳ
- `src/rpg` cấp độ, nhiệm vụ, nguyên liệu, bộ trang bị, sự kiện
- `src/town` cửa hàng, dân thành, cổng dịch chuyển
- `src/loot` vật phẩm, túi đồ, đồ rơi · `src/ui` giao diện · `src/audio` âm thanh tổng hợp
