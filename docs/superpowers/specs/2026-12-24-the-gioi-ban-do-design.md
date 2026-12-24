# Mở rộng thế giới và bản đồ theo Diablo II: thiết kế

Yêu cầu của người chơi (2026-12-24): "mở rộng map và bản đồ học hỏi diablo D2 và tự động làm việc đừng hỏi tôi gì cả". Các lựa chọn dưới đây do lead tự chốt theo lời dặn đó.

## Các hướng đã xét
- A. Một map liền mạch thật lớn: phải viết lại tìm đường, ánh sáng, hiệu ứng; riêng hoang dã 72 ô đã khoảng 105 MB hình học.
- B. Tăng cỡ lưới: `nearestFree` hỏng ở lưới trên 72.
- **C. Nhiều vùng nối nhau qua cổng ở bờ, giữ 3 ô cảnh (thành, ngoài trời, hầm) và thay nội dung trong ô (chọn).** Dữ liệu map mọi vùng giữ trong bộ nhớ, chỉ cảnh 3D dựng và hủy.

## Vùng
Thành ↔ 1 ↔ 2 ↔ 3 ↔ 4, qua cổng ở bờ. Lối ra chính khác cạnh với lối vào, luôn có đường mòn dẫn tới. Qua cổng: màn hình tối, dựng cảnh, hiện ở cổng đối ứng.
| id | Tên | Hình ảnh | tier |
|---|---|---|---|
| wild | Hoang Dã Valdrak | như cũ, thêm lối ra và cửa Hang Quỷ Đói | 1 |
| swamp | Đầm Lầy Sương Độc | đất xanh rêu, sương thấp, cây ngập, cầu ván, nấm sáng | 1,6 |
| ash | Cao Nguyên Tro Tàn | đất xám đen, khe than đỏ, cây cháy, giàn thiêu | 2,2 |
| abbey | Tu Viện Đổ Nát | nền đá vỡ, tường và cột gãy, tượng, nến, trăng lạnh | 2,8 |
| crypt1-3 | Hầm Mộ Malgrath tầng 1-3 | 48, 48, 56 ô; boss chỉ ở tầng 3 | 1; 1,4; 1,8 |
| den | Hang Quỷ Đói | 40 ô, một tầng | 1,4 |

Cấp quái = (tier + khoảng cách/60) x (1 + (depth-1) x 0,3); tier 1 cho đúng số hiện nay. `depth` nay gọi là "Vòng N"; hạ boss thì sang vòng mới và sinh lại cả 3 tầng. Tầng 1, 2 có 5-6 phòng quái. Tìm đồ hiếm còn dưới đất phải xét cả 3 tầng. Bot theo xuống mọi tầng Hầm Mộ, không ra ngoài trời và không vào hang.
Hang Quỷ Đói: quái không hồi; còn 5 con trở xuống thì báo số còn lại; diệt sạch thưởng 1 điểm kỹ năng, một lần mỗi phiên.

## Trụ dịch chuyển
Một ở thành (mở sẵn), một mỗi vùng ngoài trời, một ở tầng 2 Hầm Mộ. Bấm F để kích hoạt và mở danh sách; nơi chưa mở có màu xám. Không dùng được khi đang đánh boss. Phím T giữ nguyên.

## Bàn thờ và rương
2-3 bàn thờ mỗi vùng ngoài trời, 1 mỗi tầng hầm, lệch khỏi đường mòn chính. Mỗi lúc một phúc lành, cái mới đè cái cũ, giữ khi đổi vùng, mất khi chết.
- Máu: hồi đầy máu và năng lượng, dùng lại sau 120 giây. Cuồng Nộ: +40% sát thương, 90 giây. Đá: +60 giáp, 90 giây. Trí Tuệ: +50% kinh nghiệm, 140 giây. Quỷ: quái thường gần nhất hóa tinh anh.
- Trừ Máu, mỗi bàn thờ dùng một lần cho tới khi vùng được sinh lại.
- Mỗi vùng ngoài trời một rương lớn ở bãi xa nhất: ít nhất 1 món Hiếm, mở lại được khi sang vòng mới.

## Bản đồ phủ màn hình
`M` chuyển góc ↔ giữa; tắt tiếng chuyển sang `N`. Bản giữa phủ màn hình, trong suốt khoảng 50%, tâm là người chơi, xoay 45° khớp camera, không chặn chuột, game không dừng, ẩn bản góc. Có tên vùng, cấp quái và ký hiệu cổng, cầu thang, trụ, bàn thờ, rương, NPC, tinh anh, boss khi đã khám phá; mốc nhiệm vụ hiện trước như cũ. Phần đã đi được nhớ trong phiên.

## Ràng buộc
Không tăng GRID; không thêm đèn Three.js; mỗi vùng không quá 850 nghìn tam giác; đổi vùng dưới 1 giây trên máy hiện tại; số geometry và texture về mức đầu sau 20 lượt đổi vùng; 60 FPS ở 1600x900. Không asset bên thứ ba, không thêm dependency, chữ tiếng Việt.

## Không làm
Lưu giữa các phiên, act mới, quái và boss mới, thời tiết, thế giới liền mạch, đồng đội ra ngoài trời.

## Hợp đồng
- Map: `d.region`, `d.tier`, `d.exits:[{x,z,to,kind:'gate'|'stairs'|'cave'}]`, `d.waypoint:{x,z}|null`, `d.shrines:[{x,z}]`, `d.chest:{x,z}|null` (tọa độ ô).
- `src/world/regions.js`: `REGIONS[id] = {id, name, sub, gen:'wild'|'dungeon'|'town', size, tier, theme?, links, waypoint}`.
- Chủ đề `src/world/themes/<id>.js`: tên bãi, vật cản, màu đất, vách, cỏ, vật rải, `mood` ánh sáng, màu tên bãi.
- Khung (một người, làm trước) tạo sẵn stub cho mọi file song song.

| Việc song song | File |
|---|---|
| A Đầm Lầy | `world/themes/swamp.js`, `test/theme-swamp.test.js` |
| B Cao Nguyên Tro | `world/themes/ash.js`, `test/theme-ash.test.js` |
| C Tu Viện | `world/themes/abbey.js`, `test/theme-abbey.test.js` |
| D Hầm nhiều tầng và hang | `world/dungeon.js`, `test/floors.test.js` |
| E Bản đồ phủ | `ui/minimap.js`, `ui/map.css`, `test/minimap.test.js` |
| F Trụ dịch chuyển | `rpg/waypoints.js`, `town/waypoint.js`, `ui/waypoints.js`, `ui/waypoints.css`, `test/waypoints.test.js` |
| G Bàn thờ, rương | `rpg/shrines.js`, `town/shrines.js`, `test/shrines.test.js` |

Nguồn tham khảo D2: maxroll.gg/d2/resources/map-reading, maxroll.gg/d2/resources/shrines-and-wells, purediablo.com/?p=8936.
