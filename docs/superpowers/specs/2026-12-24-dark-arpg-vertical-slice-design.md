# Vertical slice ARPG Dark Fantasy: thiết kế (đã duyệt 2026-12-24)

## Ý định
Một bản chơi thử ARPG isometric kiểu Diablo IV, chơi trọn vòng: vào hầm ngục → farm cùng bot → nhặt/mặc đồ → hạ boss 2 giai đoạn.

## Ràng buộc
- Trình duyệt, Three.js + Web Audio. Không có file ảnh/model/âm thanh/font ngoài.
- Module rõ ràng, object pooling, frustum culling, mục tiêu 60 FPS.
- UI tiếng Việt. Dev server cổng 5175.

## Hướng xây dựng
- **Chọn: Three.js thuần + Vite.** Kiểm soát vòng lặp và pooling; chạy offline sau khi cài.
- React Three Fiber: UI tiện hơn nhưng thêm lớp React không cần thiết.
- Một file HTML + CDN: khó chia module, cần mạng.

## Thiết kế
- **Điều khiển:** mặc định click-to-move + QWER; `Tab` chuyển sang WASD + `1 2 3 4`; `Space` lướt; `I` túi đồ.
- **Nhân vật:** Necromancer cầm lưỡi hái có vệt sáng. Q Quét Hái, W Tân Tinh Xương, E Hút Máu, R Thiên Thạch Tử Vong.
- **Cảm giác đánh:** hit-stop khi chí mạng, rung camera, số sát thương phân màu.
- **Thế giới:** hầm ngục theo seed (phòng, hành lang, phòng boss), instancing, sương mù mũ, đuốc volumetric giả lập bằng shader, ít nguồn sáng đổ bóng thật, bloom.
- **AI:** A* trên lưới; cận chiến, đánh xa, Elite có hào quang; boss 2 giai đoạn, đòn có vùng cảnh báo.
- **RPG:** vàng, vũ khí/giáp/nhẫn, 4 độ hiếm với cột sáng, túi đồ so sánh chỉ số. Trang bị đổi trực tiếp Sát thương, Giáp, Chí mạng.
- **MMO giả lập:** 3 bot tìm và đánh quái thật, chat thế giới phản ứng theo sự kiện.
- **HUD:** cầu máu đỏ, cầu năng lượng xanh, thanh kỹ năng, minimap góc trên phải, thanh máu boss trên đầu.

## Không làm
Server thật, lưu game, nhiều class, mobile. Không hứa độ chi tiết model ngang Diablo IV.

## Kiểm tra
Test tự động cho sinh map, A*, sát thương, loot. Chạy thật trên trình duyệt, chụp màn hình, đo FPS.
