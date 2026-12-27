# Năm lớp nhân vật, tự dẫn đường, cảnh Blender, cốt truyện theo lớp

Yêu cầu của người dùng: lớp nhân vật mới kiểu Diablo II, chọn được lớp để chơi; chỉ dẫn và tự đi tới nơi làm, nơi trả nhiệm vụ; nâng đồ họa bằng Blender; cốt truyện hấp dẫn hơn. Được dùng nhiều agent, không cần hỏi.

| Mảng | Làm gì | Xong khi |
|---|---|---|
| Bốn lớp mới | Man Tộc, Phù Thủy, Thánh Kỵ Sĩ, Nữ Chiến Binh. Mỗi lớp 3 nhánh, 18 chiêu, 36 nâng cấp, 12 nội tại, 3 chủ chốt, 18 quyền năng, 3 Cộng Hưởng | `test/classes.test.js` soi lớp đó và xanh; sức mạnh ngang Tử Linh Sư trong test mô phỏng |
| Model | Bốn lớp có giáp thường, giáp quý, vũ khí thường, vũ khí quý, động tác riêng cho đòn đánh và chiêu | Nhìn ở góc máy của game phân biệt được lớp và bậc giáp |
| Chọn nhân vật | Màn lửa trại năm người trước khi dựng game; mỗi lớp một ô lưu | Bản lưu cũ vẫn là Tử Linh Sư; đổi lớp không mất gì |
| Dẫn đường | Vệt sáng dưới đất tới việc đang theo dõi, bấm là tự chạy, qua cả cổng vùng; xong việc thì tự về gặp người giao | Từ nhận việc tới trả việc không phải tự tìm đường |
| Cảnh | Đạo cụ dựng và nướng bằng Blender cho thành, hầm mộ, ngoài trời; nền, ánh sáng, hậu kỳ | Ảnh trước và sau cùng góc khác rõ; `fight.js` không chậm hơn 15% |
| Cốt truyện | Gốc gác từng lớp, boss biết nói, mảnh thư nhặt trong vùng, lựa chọn ở cuối, cảnh kể có hình | Mỗi lớp nghe chuyện khác nhau; bản lưu cũ vào tiếp đúng chương |

Lớp cũ của D2 còn lại (Sát Thủ, Người Thú) không làm đợt này.

## Quyết định
- Lớp chốt trước khi dựng bất cứ thứ gì (`hero.id` trong `src/classes/index.js`); đổi lớp là tải lại trang.
- Mỗi lớp một khóa lưu, không đổi `VERSION`.
- Năm lớp cùng là một con người trong truyện: đứa trẻ Malgrath đào lên. Ai nhặt nó sau khi ông đưa nó ra khỏi thành thì quyết định nó thành lớp nào.
- Lớp mới không có lưới riêng cho 10 trang phục: mặc giáp quý nhuộm theo màu bộ (`tone` trong `outfits.js`).

## Hợp đồng lớp nhân vật
- `src/classes/<lớp>/data.js` (thuần dữ liệu, không import three hay chiêu): `id, name, rig, role, blurb, base, speed, reach, hits` (khuôn `HITS`, thêm `sound` nếu muốn), `gleam, dash:[hạt, hạt2, vòng], free, peak, branches, colors, layout, upgrades, alters?, powers, uniques:{boss,matron,colossus,abbess: [id quyền năng, id quyền năng]}, weapons, bonus(tree)`, tùy chọn `might(p, m)` trả phần cộng sát thương, `strike(g, p, blow)` thay cho cú chém thường (lớp đánh xa bắn đạn ở đây, tự cộng năng lượng khi trúng).
- `skills.js` xuất `SKILLS`; hook có sẵn: `haste(tree)`, `onSlay`, `onHurt`, `onStrike`, `tick`. Công cụ chung ở `combat/skills/shared.js`.
- `player.buff(id, giây, {name, color, might, haste, pace, guard, armor, crit, lifeShare, regen})`, `unbuff(id)`, `sum(key)`. Đổi vùng hay chết thì mất hết.
- Tên id mang tiền tố lớp: `bar_`, `sor_`, `pal_`, `ama_`.
- Động tác: `p.perform(state, windup, recover, fn, clip)`; thiếu clip thì rig diễn theo state.
