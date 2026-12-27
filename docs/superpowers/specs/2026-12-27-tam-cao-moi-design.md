# Tầm cao mới: trang phục, vùng băng, cộng hưởng, Đêm Huyết Nguyệt

Mục tiêu của người dùng: lối chơi, bối cảnh, chiêu, hình nhân vật, đồ họa, trang phục phải đẹp hơn, đa dạng hơn, cuốn hút hơn.
Đợt 26/12 đã có 8 ô đồ, 21 chiêu, 7 quái, 3 boss, Khe Nứt. Chỗ còn yếu nhất là **nhìn không thấy đồ mình mặc** (cả game có 2 dáng giáp), nên phần sâu nhất của đợt này nằm ở đó.

## Phạm vi và nghiệm thu
| Mảng | Làm gì | Xong khi |
|---|---|---|
| Trang phục | 8 bộ mới (giáp và vũ khí riêng), Tủ Trang Phục, 8 thuốc nhuộm | 10 bộ nhìn bóng dáng đã phân biệt được ở góc nhìn của game; mở, chọn, nhuộm, lưu lại được |
| Nhân vật | Vật tùy thân bay cạnh người theo ô Tay Trái, vệt chém theo màu trang phục | Đổi món ở Tay Trái là thấy khác ngoài cảnh |
| Bối cảnh | Vùng mới Đèo Băng Khóc; bốn vùng cũ thêm vật mốc và cổng riêng | Đi bộ được từ Tu Viện sang; mỗi vùng nhìn ảnh không chữ vẫn nhận ra |
| Quái và boss | Boss thứ tư Nữ Tu Viện Trưởng, 2 loại quái băng | Có model, đòn báo trước, đồ riêng, test |
| Chiêu | 3 chiêu mới (24) và Cộng Hưởng giữa hai nhánh | Mỗi cặp nhánh có hiệu ứng riêng nhìn thấy được; test số |
| Lối chơi | Sự kiện Đêm Huyết Nguyệt; cốt truyện theo chương | Chơi được từ đầu tới cuối, có thưởng, lưu lại |
| Đồ họa | Giao tranh không cháy sáng che mất nhân vật; nền ngoài trời bớt trống | `fight.js` vẫn từ 60 fps, `postfx.ratio` bằng 1 ở mức Cao |

Không làm: lớp nhân vật mới, chơi mạng.

## Luật chung
- Không đổi `VERSION` của bản lưu: thêm trường mới thì `restore` phải chịu được bản cũ không có trường đó.
- Không dùng asset bên thứ ba. Model dựng bằng `tools/blender`, chạy nền; không đụng Blender đang mở của người dùng.
- `npm test` xanh, không nới biên của test cân bằng.
- Dòng mới trong `REGIONS` nằm giữa `den` và `rift`, vì hạt giống bản đồ tính theo thứ tự dòng.

## Hợp đồng
- `src/loot/outfits.js`: `OUTFITS[id] = {name, file, glow, blades, from}`, `DYES[id] = {name, color}`, `lookOf(item, counts)`.
- `src/rpg/wardrobe.js`: `player.wardrobe {owned:Set, armor, weapon, dye, unlock(id), wear(slot, id|null), paint(id|null), look(), save(), load()}`. Đổi xong thì gọi `player.refreshStats()`.
- Trang phục rời: `tools/blender/outfits/<id>.py` gọi `finish_outfit(armor, weapon)`, ra `public/models/outfits/<id>.glb`; `npm run models -- outfits/<id>`.
- Vùng mới id `frost`, tên `Đèo Băng Khóc`, nối với `abbey`, bậc 3.4, bãi boss `abbess` bán kính 13.
- Boss mới `type: 'abbess'`, tên `Nữ Tu Viện Trưởng Isolde`. Quái mới `type: 'revenant'` và `'shard'`.

## Chưa giao (2026-12-27)
Cổng và vật mốc riêng cho các vùng cũ nằm ở nhánh `tcm/do-hoa`, chưa kiểm bằng hình nên chưa gộp. Nền ngoài trời bớt trống, ánh sáng thành và hầm mộ: chưa làm.
