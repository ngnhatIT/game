# Nâng cấp lớn: lối chơi, trang bị, kỹ năng, đồ họa

Mục tiêu: người chơi luôn có lý do đánh thêm một trận. "AAA" không đo được, nên bản này xong khi đạt đủ danh sách nghiệm thu ở cuối.

## Học từ game cùng thể loại
| Nguồn | Điều lấy về |
|---|---|
| Diablo IV | Kho Quyền Năng: phân giải đồ Huyền Thoại thì giữ lại quyền năng để khắc sang món khác; Tinh Hoa sau cấp tối đa; hầm thử thách theo bậc |
| Last Epoch | Mỗi món có **Tiềm Lực** giới hạn số lần chế tác, nên chế tác là lựa chọn chứ không phải bấm mãi |
| Path of Exile, Last Epoch | Vùng có biến số: khó hơn đổi lấy thưởng hơn, người chơi tự chọn |
| Nghiên cứu cảm giác va chạm (arXiv 2208.06155) | Hit-stop, âm thanh khớp và camera phải đi cùng nhau; thiếu một là hụt |

## Phạm vi
1. **Trang bị**: 3 lên 8 ô; thêm chỉ số đổi cách chơi (hồi chiêu, tốc chạy, sát thương lính, sát thương lên tinh anh, may mắn); bậc Thần Thoại; ngọc và lỗ khảm; phân giải, Kho Quyền Năng, tôi lại dòng chỉ số bằng Tiềm Lực; 4 bộ đồ.
2. **Quái**: 4 loại mới, mỗi loại buộc người chơi đổi cách đánh, có model riêng.
3. **Boss vùng**: 2 boss ngoài trời, nhiều pha, có đồ riêng.
4. **Kỹ năng và cảm giác đánh**: 6 ô chiêu; mỗi nhánh một tuyệt kỹ; mọi chiêu đều có quyền năng Huyền Thoại; lướt 2 lượt, né sát nút; chuỗi hạ gục.
5. **Đồ họa**: SSAO, thời tiết, màu riêng từng vùng, ba mức chất lượng.
6. **Giao diện và âm thanh**: cài đặt, thanh boss, số sát thương gộp, lọc nhãn đồ, màn mở đầu, nhạc theo tình huống.
7. **Sau cốt truyện (đợt 2)**: Khe Nứt theo bậc có biến số và giờ, Tinh Hoa sau cấp 30, sổ thử thách.
8. **Cân bằng và chơi thử (đợt 2)**.

Không làm: nhiều lớp nhân vật, chơi mạng, cốt truyện lồng tiếng.

## Nghiệm thu
- `npm test` xanh, không nới biên của test cân bằng.
- Bản lưu v1 thật mở được, giữ nguyên cấp, đồ, vàng, cây kỹ năng; lưu lại rồi mở lại vẫn đúng.
- 8 ô trang bị, tối thiểu 7 loại quái, 3 boss, 21 chiêu, 21 chiêu đều có quyền năng.
- Giao tranh ở 1600x900 trên máy phát triển không dưới 60 fps, `postfx.ratio` không tụt ở mức Cao.
- Chơi thử từ ván mới tới Khe Nứt không có lỗi trong console.
