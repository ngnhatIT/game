# Nâng cấp nhân vật, kỹ năng và thành trì: thiết kế (đã duyệt 2026-12-24)

## Ý định
Người chơi thấy bản hiện tại chưa ra game mình muốn: animation, trang phục và kỹ năng chưa đặc sắc, bản đồ thiếu thành trì để mua đồ. Mục tiêu là nâng rõ rệt ba điểm đó. Không hứa đạt mức AAA thật.

## Hướng làm nhân vật
- A. Giữ thuần code: đúng luật cũ nhưng vẫn ra dáng khối hình học.
- B. Model và animation miễn phí có sẵn: đẹp nhất, nhưng dùng đồ bên thứ ba.
- **C. Tự dựng trong Blender bằng script rồi xuất GLB (người chơi chọn).** Không có đồ bên thứ ba; tốn công nhất.

Luật "không asset ngoài" đổi thành: không dùng asset của bên thứ ba. File GLB do script trong repo sinh ra thì được phép.

## Ba chặng, mỗi chặng có kế hoạch riêng và chơi được

### Chặng 1: Nhân vật, animation, trang phục
- `tools/blender/*.py` dựng model, chạy ngầm bằng `npm run models`, xuất ra `public/models/*.glb`. Chơi game không cần Blender.
- Một bộ xương người dùng chung (có khuỷu tay, đầu gối, bàn tay, áo choàng) cho anh hùng, bot, NPC, quái; boss dùng cùng bộ xương với tỉ lệ khác.
- Mesh liền khối có da, vải, kim loại; normal map và AO nướng từ bản chi tiết cao trong Blender.
- Animation: đứng, chạy, lướt, trúng đòn, chết, hồi sinh, combo đánh thường 3 nhịp khác nhau, động tác riêng cho từng chiêu. Chuyển động tác có hòa trộn; hai tay bám cán vũ khí bằng IK khi dựng.
- Trang phục: áo giáp và vũ khí thay ngoại hình theo món đang mặc, 4 mức theo độ hiếm; Huyền Thoại có hình dáng riêng và phát sáng. Nhẫn thêm quầng sáng ở tay. Túi đồ có hình nhân vật 3D xoay được.
- Giữ nguyên interface `Rig` để không phải sửa AI và chiến đấu; xóa model code cũ khi thay xong.
- **Cổng duyệt mẫu:** làm xong Tử Linh Sư trước, gửi ảnh và bản chơi được. Người chơi đồng ý thì mới làm tiếp các nhân vật còn lại.

### Chặng 2: Kỹ năng
- Làm lại 4 chiêu với nhiều nhịp: lấy đà, tung, dư chấn; mặt đất nứt cháy để lại dấu, quái bị hất tung và rã xương.
- Mỗi chiêu có 2 biến thể do đồ Huyền Thoại mở, ví dụ Thiên Thạch tách ba, Tân Tinh Xương nổ hai lần.
- Quái đông hơn theo bầy để chiêu diện rộng có đất diễn.

### Chặng 3: Thành trì
- Khu an toàn: tường thành, cổng, quảng trường, lò rèn, chợ; bot và dân đi lại. Bắt đầu và hồi sinh ở đây.
- Ba NPC: Thợ Rèn (mua vũ khí, giáp; nâng cấp bằng vàng), Thương Nhân (nhẫn, bình máu), Bà Đồng (vàng đổi món ngẫu nhiên, có cơ hội Huyền Thoại). Bán đồ ở mọi NPC.
- Cổng dịch chuyển thành ↔ hầm ngục; phím `T` mở cổng về thành. Hạ boss xong về thành, vào hầm mới mà **giữ nguyên đồ và vàng**.

## Ràng buộc
- 60 FPS ở 1600×900 trên máy hiện tại, với khoảng 50 nhân vật trong tầm nhìn.
- Tổng GLB dưới 15 MB. Anh hùng tối đa 12 nghìn tam giác, quái thường 6 nghìn.
- UI tiếng Việt, cổng 5175.

## Không làm
Server thật, lưu game khi đóng trình duyệt, cây kỹ năng, class chơi được khác, mobile.

## Rủi ro
- Dựng tượng bằng script khó đạt nét như họa sĩ; mặt người là chỗ yếu nhất nên nhân vật chính giữ mũ trùm hoặc mặt nạ. Cổng duyệt mẫu để phát hiện sớm.
- Animation đặt khung tay, không phải motion capture.

## Kiểm tra
Test logic cho trang phục, cửa hàng và biến thể chiêu; kịch bản chơi tự động; ảnh so sánh trước/sau; đo FPS.
