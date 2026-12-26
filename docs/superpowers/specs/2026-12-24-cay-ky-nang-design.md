# Cây kỹ năng Tử Linh Sư: thiết kế (hướng C, đã duyệt 2026-12-24)

## Ý định
Người chơi thấy kỹ năng Tử Linh Sư quá đơn giản: 4 chiêu cố định, không có gì để chọn. Mục tiêu: cây kỹ năng kiểu Diablo để cộng điểm, chọn lối chơi, và bộ chiêu lấy cảm hứng từ Necromancer. Tài liệu này thay mục "Không làm: cây kỹ năng" của thiết kế nâng cấp nhân vật.

## Các hướng đã xét
- A. Ba nhánh kiểu Diablo II: dễ hiểu, nhiều điểm chỉ tăng số.
- B. Bốn ô chiêu gắn rune kiểu Diablo III: ít việc, không phải cây thật.
- **C. Ba nhánh Diablo II, nâng cấp rẽ đôi kiểu Diablo IV, xác quái là tài nguyên kiểu Diablo III (người chơi chọn).**

## Luật cây
- Khởi đầu: Quét Hái bậc 1 miễn phí (không tính vào điểm đã cộng) và 2 điểm. Mỗi cấp +1 điểm; cấp tối đa 30, tổng 31 điểm.
- Bốn loại nút: chiêu (5 bậc), nâng cấp (1 điểm, mỗi chiêu chọn 1 trong 2, cần chiêu từ bậc 1), nội tại (3 bậc), chủ chốt (1 điểm).
- Tầng mở theo số điểm đã cộng TRONG NHÁNH: tầng 0: 0, tầng 1: 2, tầng 2: 5, tầng 3: 9, tầng 4 (chiêu cuối): 13, tầng 5 (chủ chốt): 16.
- Tẩy điểm: chỉ trong thành, giá 40 vàng x cấp, trả lại mọi điểm. Quét Hái trở về bậc 1. Lính đang có tan biến.
- Bốn ô Q W E R. Học chiêu mới thì tự vào ô trống đầu tiên. Một chiêu chỉ ở một ô; gán vào ô đang có chiêu khác thì hai ô đổi chỗ. Hồi chiêu gắn với chiêu, đổi ô không xóa được.
- Sát thương mỗi bậc sau bậc 1: +15% của bậc 1. Con số trong mô tả và con số lúc đánh lấy từ cùng một hàm `nums(rank)`.

## Xác
Mọi quái chết để lại xác 12 giây, tối đa 40, trừ quái tự tan khi boss reset. Xác là bản ghi riêng, không giữ quái. Boss rơi 1 xác mỗi 5% máu tối đa bị mất. Đổi vùng thì xác biến mất.

## Chiêu (số ở bậc 1; `%` là sát thương)
| id | Tên | Nhánh/tầng | Giá | Hồi | Hiệu quả |
|---|---|---|---|---|---|
| cleave | Quét Hái | bone 0 | 18 | 0,8 | như cũ, 190% |
| spear | Thương Xương | bone 0 | 12 | 0,6 | xuyên mọi quái trên đường 13 m rộng 3,2 m, 210% |
| nova | Tân Tinh Xương | bone 1 | 32 | 6 | như cũ, 240% |
| prison | Ngục Xương | bone 2 | 24 | 10 | vòng 3,2 m tại con trỏ (tầm 11), 120%, giữ chân 2,5 giây; tinh anh và boss chỉ bị chậm |
| spirit | Hồn Xương | bone 3 | 40 | 9 | hồn đuổi mục tiêu gần con trỏ nhất, nổ 600% trong 3 m |
| bonestorm | Bão Xương | bone 4 | 50 | 28 | 8 giây, lốc 5 m quanh người, 100% mỗi 0,5 giây |
| drain | Hút Máu | blood 0 | 26 | 8 | như cũ, 275% |
| burst | Nổ Xác | blood 0 | 14 | 0,4 | nổ tối đa 2 xác trong 4 m quanh con trỏ, mỗi xác 200% trong 3,5 m |
| tendrils | Tua Tử Thi | blood 1 | 18 | 9 | dùng 1 xác, kéo quái trong 7 m về xác, 80%, choáng 1,5 giây |
| mist | Sương Máu | blood 2 | 0 | 16 | 2,5 giây bất khả xâm phạm, vẫn đi được, 40% mỗi 0,5 giây trong 3 m, hồi 1% máu mỗi nhịp có trúng |
| wave | Sóng Máu | blood 4 | 50 | 24 | sóng rộng 8 m lao 14 m, 650%, đẩy lùi; hồi 2% máu mỗi quái trúng, tối đa 20% |
| meteor | Thiên Thạch Tử Vong | blood 4 | 55 | 24 | như cũ, 800% |
| warriors | Lính Xương | summon 0 | 12 | 1 | dùng tối đa 2 xác trong 5 m quanh con trỏ, mỗi xác thành 1 lính; tối đa 4 (bậc 3: 5, bậc 5: 6) |
| amplify | Nguyền Khuếch Đại | summon 0 | 16 | 4 | vòng 5 m, 10 giây, quái chịu thêm 25% (mỗi bậc +4%) |
| mages | Pháp Sư Xương | summon 1 | 16 | 1 | dùng 1 xác thành 1 pháp sư; tối đa 2 (bậc 4: 3) |
| decrepify | Nguyền Suy Kiệt | summon 1 | 16 | 6 | vòng 5 m, 8 giây, quái chậm và gây ít hơn 25% (mỗi bậc +4%) |
| golem | Golem Xương | summon 3 | 40 | 20 | gọi 1 golem, không cần xác; gọi lại thì thay con cũ |
| army | Đạo Quân Tử Thần | summon 4 | 55 | 40 | 8 lính trồi lên quanh con trỏ, 12 giây, không tính vào giới hạn |

Lính lấy chỉ số từ người chơi lúc đánh: lính 35% sát thương, 45% máu tối đa; pháp sư 45%, 30% máu, bắn xa; golem 90%, 200% máu, mỗi 5 giây đập đất 3 m. Bậc chiêu tăng cả sát thương lẫn máu 15% mỗi bậc. Lính theo sang mọi vùng, ở thành thì ẩn. Người chơi chết thì lính tan. Quái do lính hoặc xác nổ giết tính cho người chơi (kinh nghiệm, đồ, nhiệm vụ), nhưng lính không kích hoạt giật hình, rung camera hay hút máu của bộ Huyết Nguyệt.

## Nâng cấp (chọn 1 trong 2)
- cleave: `cleave_reap` mỗi quái trúng hồi 2 năng lượng, tối đa 12; `cleave_wide` rộng hơn 25%.
- spear: `spear_split` quái đầu tiên trúng làm vỡ 3 mảnh, mỗi mảnh 40% của đòn gốc; `spear_echo` thương bay ngược về, 60%.
- nova: `nova_brand` quái trúng chịu thêm 15% trong 3 giây; `nova_tempo` mỗi quái trúng giảm 0,5 giây hồi, tối đa 3 giây.
- prison: `prison_crush` ngục sụp gây thêm 180%; `prison_frail` quái bên trong chịu thêm 20%.
- spirit: `spirit_twin` hai hồn, mỗi hồn 60%; `spirit_feed` mỗi quái trúng hồi 5 năng lượng, tối đa 30.
- bonestorm: `bonestorm_guard` giảm 25% sát thương nhận khi có lốc; `bonestorm_feed` nuốt xác trong lốc, mỗi xác thêm 1 giây, tối đa 5.
- drain: `drain_wide` tối đa 8 mục tiêu; `drain_ward` máu hồi dư thành khiên, tối đa 25% máu.
- burst: `burst_chain` nổ tới 5 xác trong 6 m; `burst_rot` để vũng thối 3 giây, 25% mỗi 0,5 giây.
- tendrils: `tendrils_feast` hồi 2% máu mỗi quái, tối đa 16%; `tendrils_frail` quái chịu thêm 20% trong 4 giây.
- mist: `mist_long` thêm 1 giây; `mist_corpse` mỗi nhịp nổ 1 xác trong lốc sương, 150% trong 3 m.
- wave: `wave_twice` sóng thứ hai sau 0,5 giây, 50%; `wave_corpse` để lại 5 xác trên đường sóng.
- meteor: `meteor_corpse` nuốt tối đa 5 xác ở chỗ rơi, mỗi xác thêm 60%; `meteor_quick` hồi chiêu ngắn hơn 25%.
- warriors: `warriors_fury` đánh nhanh hơn 30%; `warriors_sac` Hiến Tế: không gọi lính nữa, +12% sát thương vĩnh viễn cho người chơi và mọi lính khác, mỗi bậc Lính Xương sau bậc 1 thêm 4%.
- mages: `mages_frost` đạn làm chậm 1,5 giây; `mages_sac` Hiến Tế: +8% chí mạng.
- golem: `golem_quake` đập đất rộng 5 m, choáng 1 giây và kéo quái trúng đòn sang đánh golem tới khi một bên gục (tinh anh và boss chỉ bị chậm); `golem_sac` Hiến Tế: +20% máu tối đa.
- amplify: `amplify_feed` quái chết khi dính nguyền hồi 4 năng lượng; `amplify_wide` rộng 7 m.
- decrepify: `decrepify_leech` đánh quái dính nguyền hồi 0,5% máu, tối đa 4 lần mỗi giây; `decrepify_stop` choáng 0,8 giây khi yểm.
- army: `army_blast` hết giờ lính nổ 150% trong 3 m; `army_long` thêm 6 giây.
Hiến Tế làm lính loại đó tan ngay; bấm chiêu báo "Đã hiến tế".

## Nội tại (3 bậc, số mỗi bậc) và chủ chốt
- bone: `bone_edge` +8% sát thương chí mạng (t0); `bone_skin` +10 giáp (t1); `bone_break` +6% lên quái đang chậm hoặc choáng (t2); `bone_focus` +6 năng lượng tối đa, +0,7 hồi mỗi giây (t3); chủ chốt `bone_key` Hài Cốt Cộng Hưởng: tung chiêu Hài Cốt khi năng lượng từ 50 trở lên thì +30%.
- blood: `blood_vital` +5% máu tối đa (t0); `blood_thirst` hạ quái hồi 0,7% máu (t1); `blood_scent` mỗi xác dùng hồi 2 năng lượng (t2); `blood_rage` dưới 50% máu thì +7% sát thương (t3); chủ chốt `blood_key` Huyết Ước: thiếu năng lượng thì trả bằng máu, 1 năng lượng = 0,4% máu tối đa, không bao giờ tự giết mình.
- summon: `minion_might` lính +12% sát thương (t0); `minion_vigor` lính +15% máu (t1); `curse_deep` nguyền dài thêm 1 giây và rộng thêm 0,4 m (t2); `grave_call` mỗi lính còn sống cho bạn +1% sát thương, tính tối đa 8 lính (t3); chủ chốt `summon_key` Chúa Tể Vong Linh: thêm 2 lính, 1 pháp sư, lính chịu ít hơn 30%. Mọi lính chỉ gây 35% sát thương lên boss (mô phỏng: không giảm thì hạ boss nhanh gấp khoảng 2,5 lần nhánh yếu nhất).

## Ràng buộc
- 60 FPS ở 1600x900; hiệu ứng dùng pool; không thêm bớt đèn lúc chạy.
- GLB: lính xương và pháp sư mỗi con dưới 0,5 MB và 5.000 tam giác, golem dưới 0,6 MB và 9.000. Trần tổng nâng từ 15 lên 16,5 MB. Không dùng asset bên thứ ba.
- 8 biến thể Huyền Thoại và 2 bộ trang bị giữ nguyên. UI và chú thích tiếng Việt. Không thêm dependency.

## Không làm
Lưu game khi đóng trang, cây cho class khác, clip hoạt hình mới cho Tử Linh Sư (chiêu mới dùng lại clip có sẵn), chuột phải.
