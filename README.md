# Hầm Mộ Malgrath

Vertical slice ARPG isometric dark fantasy: Three.js + Web Audio, không dùng asset của bên thứ ba. Hình ảnh và âm thanh sinh bằng code; model nhân vật và hình vật phẩm (trong túi lẫn khi rơi) do script trong `tools/blender` dựng ra.

```bash
npm install
npm run dev     # http://localhost:5175
npm test        # test logic
npm run build   # bản tĩnh trong dist/
npm run models  # dựng lại model bằng Blender (chỉ khi sửa tools/blender, mất vài phút); thêm `-- knight` để dựng một con
```

Thêm `?seed=123` vào URL để chơi lại đúng một hầm ngục; `?zone=<id>` để vào thẳng một vùng (`wild`, `swamp`, `ash`, `abbey`, `frost`, `salt`, `harbor`, `coral`, `ferry`, `mill`; hầm phụ `den`, `sunken`, `foundry`, `ossuary`, `icehall`, `wreck`, `mine`, `bridal`; hầm chính `crypt1`, `crypt2`, `crypt3`).

## Vòng chơi

1. **Thành Valdrak**: mua đồ, rèn, lật bài, nhận tối đa 3 nhiệm vụ từ ba NPC, chế bốn bộ trang bị ở Thợ Rèn. Cũng ở Thợ Rèn: phân giải đồ lấy nguyên liệu và cất quyền năng vào Kho, khắc quyền năng sang món khác, tôi lại một dòng chỉ số (tốn Tiềm Lực của món), khảm và ghép ngọc.
2. **Ngoài trời** (cổng xanh lục): Hoang Dã, Đầm Lầy Sương Độc, Cao Nguyên Tro Tàn, Tu Viện Đổ Nát, Đèo Băng Khóc, nối nhau bằng cổng và khó dần. Từ Hoang Dã lên Cao Nguyên Tro Tàn có hai đường: qua đầm, hoặc qua **Đồi Cối Xay** (ruộng lúa cao chia ngõ, có ngõ cụt giấu bàn thờ và một lối tắt). Xong hồi một thì đường qua đèo mở ra bờ biển: Đồng Muối Trắng, Cảng Chuông Chìm, Rừng Người Chờ và Bến Đò Vong. Dọc đường có tám **hầm phụ**: Hang Quỷ Đói, Nhà Thờ Chìm, Xưởng Đúc Bỏ Hoang, Hầm Cốt Nữ Tu, Hang Gió Khóc, Xác Tàu Hi Vọng, Mỏ Muối Số Bốn, Nhà May Khăn Cưới; bảy hầm sau có kẻ giữ hầm và rương riêng (`src/rpg/wardens.js`). Ba cặp thông nhau dưới đất làm đường tắt: Nhà Thờ Chìm với Hầm Cốt, Xưởng Đúc với Hang Gió Khóc, Mỏ Muối với Nhà May; hai hầm cuối xếp thành vòng và có một kho khuất. Farm một mình, quái kéo về liên tục, có toán tinh anh đi tuần và những cuộc gặp gỡ bất ngờ (`src/rpg/events.js`). Từ cấp 5, thỉnh thoảng có **Đêm Huyết Nguyệt**: chuông rung, trăng đỏ chừng hai phút, quái kéo tới từng đợt. Hạ chúng lấy Huyết Tinh nuôi Rương Máu, mở ở bậc nào nhận bậc đó, để hết giờ thì tụt một bậc; cuối đêm Sứ Giả tới, hạ được thì mở trang phục Huyết Nguyệt. Quái cho kinh nghiệm, vàng, đồ và nguyên liệu. Mười hai loại quái, mỗi vùng một tỉ lệ bầy riêng: Xạ Thủ Xương giữ khoảng cách, Chó Săn vòng sau lưng, Đồ Tể đập trượt thì hở sườn, Oan Hồn hồi máu cho bầy nên giết trước, Lữ Khách Chết Cóng giơ khiên băng nên vòng ra sau, Mảnh Khóc vỡ ra vòng lạnh nên lùi lại. Bờ biển có thêm ba loài riêng: Kẻ Chết Đuối, Xác Muối và San Hô Hát.
3. **Hầm Mộ** (cổng xanh lam): ba tầng, đi cùng ba đồng đội, Malgrath ở tầng cuối. Hạ boss thì mọi vùng khó lên một bậc. Vòng 1 và 2 để tập chơi; từ vòng 3 quái và boss dữ hẳn lên (`menace` trong `src/entities/monsters.js`), từ vòng 12 lại dữ thêm.
4. **Trên đường**: chạm trụ dịch chuyển để quay lại sau, cầu nguyện ở bàn thờ, tìm rương lớn.
5. **Cây kỹ năng**: mỗi cấp một điểm, ba nhánh Hài Cốt, Huyết Thi, Triệu Hồi với 24 chiêu, trong đó mỗi nhánh có một tuyệt kỹ (Rồng Xương, Huyết Quỷ, Cổng Mộ); mỗi chiêu chọn một trong hai nâng cấp. Tung chiêu của hai nhánh khác nhau trong 3 giây (trừ Quét Hái) thì kích **Cộng Hưởng**, mỗi cặp nhánh một hiệu ứng riêng. Quái chết để lại xác, dùng để gọi lính hoặc cho nổ. Tẩy điểm bằng vàng trong thành.
6. **Khe Nứt Hư Vô** (cổng tím trong thành, mở sau khi hạ Malgrath): chọn bậc và một trong ba lời nguyền, lấp đầy thanh tiến độ rồi hạ boss gác khe trong 8 phút. Kịp giờ thì thưởng đủ và mở bậc sau, càng nhanh càng nhảy nhiều bậc; trễ giờ vẫn có một phần; gục thì mất 30 giây. Từ 70% thanh, dấu tím trên bản đồ chỉ tới quái còn lại gần nhất; khép xong thì khung góc trái tổng kết lượt.
7. **Sau cấp 30**: kinh nghiệm thành điểm **Tinh Hoa** (`P`). **Sổ Thử Thách** (`B`) có 27 mục tiêu với thưởng và danh hiệu.
8. **Tủ Trang Phục** (`U`, hoặc nút trong Túi Đồ): mặc đồ bộ, đồ hiếm và hạ boss để mở 10 bộ hình; giáp và vũ khí chọn riêng, mở thuốc nhuộm bằng vàng hoặc nguyên liệu, chỉ số không đổi. Món ở ô Tay Trái bay cạnh vai.

Mỗi boss có hai món Huyền Thoại riêng, 35% rơi thay cho món thường (`src/loot/uniques.js`). Boss ngoài trời, mỗi vòng hạ được một lần, bãi đấu có vòng đá phát sáng và mũi chỉ trên bản đồ: **Mẹ Đầm Lầy** (`swamp`, tránh vũng độc, phá trứng trước khi nở), **Khổng Lồ Tro** (`ash`, dụ nó lao vào cột than để vỡ giáp), **Nữ Tu Viện Trưởng Isolde** (`frost`, ánh vàng trên đất là chỗ sống), thuyền trưởng ở **Cầu Tàu Số Chín** (`harbor`) và người lái đò ở **Bến Đò Vong** (`ferry`). Thả boss bất kỳ vào một bản đồ: `game.bosses.summon(id, { map, room, depth, tier, onDeath })`.

Tiến trình tự lưu vào trình duyệt mỗi 5 giây và khi đóng trang: cấp, đồ, vàng, cây kỹ năng, nhiệm vụ, trụ đã mở, vòng. Mở lại thì bắt đầu ở thành; quái, lính triệu hồi và đồ còn dưới đất không được giữ (riêng đồ hiếm trong Khe Nứt được gửi lại ở vết nứt). Địa chỉ có `?seed` hoặc `?zone` là để thử nên không đọc, không ghi bản lưu.

Cốt truyện có hai hồi. **Hồi Một** có tám chương và một vĩ thanh, do Gorrim, Selvane và Morwen kể; mỗi lớp có gốc gác riêng nên lời mở đầu, một ký ức và vài lời thoại khác nhau. Cuối Món Nợ phải chọn một trong hai ngả, thành và lời kết đổi theo. **Hồi Hai** có bảy chương ngoài bờ biển (`src/rpg/story2.js`), khép lại bằng một lựa chọn nữa và hai kết cục; trời đất ở vài vùng đổi theo việc đã làm (`src/world/omens.js`). Mảnh thư và trang sách nằm rải ở các vùng, đủ bộ có thưởng. Người có dấu sao trắng đang chờ nói chuyện, việc chính nằm đầu khung theo dõi và có mốc trắng trên bản đồ; mỗi chương xong trả lại một ký ức, đọc lại trong Sổ Truyện (`H`). Ba chương đầu có cảnh lớn ngay ngoài bãi (`src/rpg/scenes.js`): **Chương I** giữ cổng thành qua ba đợt người chết, **Chương II** tìm ba dấu vết trong Hang Quỷ Đói rồi hạ Kẻ Gõ Cuối Cùng, **Chương III** dập ba ổ trứng để Mẹ Đầm Lầy hiện ra. Chương đã qua thì chơi lại được cảnh từ Sổ Truyện, không nhận thưởng chương lần hai; tải lại trang giữa cảnh thì làm lại cảnh từ đầu. Cảnh ngoài trời bắt đầu thì toán tuần tra tan ngay; xong cảnh chương I hay III thì ít nhất 90 giây sau mới có sự kiện bất ngờ hay Đêm Huyết Nguyệt. Bản lưu có trước cốt truyện vào từ chương đầu tiên chưa làm, việc đã làm rồi thì chỉ nghe kể, không thưởng lại.

**Việc phụ:** 15 việc viết tay do người ngoài bãi giao (`src/rpg/deedsData.js`), bảy việc phải chọn một trong hai ngả, xong thì có quà vĩnh viễn và để lại dấu vết ở vùng đó. Chương truyện lẫn việc phụ đều là danh sách bước (`use`, `gather`, `slay`, `guard`, `bear`, `chase`, `trail`...) do `src/rpg/deeds.js` chạy; bước có `pick` chỉ dành cho ngả ấy, thưởng của ngả tới khi làm xong. Đổi số bước của một việc thì thêm bảng `was` và tăng `CUT` để bản lưu cũ đi tiếp được. Tải lại trang thì số đã làm còn nguyên, riêng đợt giữ chỗ và chuyến hộ tống đang dở phải làm lại.

**Hải đồ** (`O`) cho thấy cả thế giới, nơi đã tới, bốn dấu tiến độ từng vùng (trụ, hầm phụ, boss, mảnh thư) và việc còn đợi ở đó; đứng cạnh trụ hoặc ở thành thì đi thẳng từ đây.

Dẫn đường: vệt sáng dưới đất chỉ tới chỗ kế tiếp của việc đang theo dõi (tắt được trong cài đặt). Bấm tên một việc ở khung bên phải để theo dõi và **tự đi**: qua cổng và trụ đã mở, tới bãi thì nhường tay cho bạn đánh, dọn xong thì tìm bầy kế, đủ việc thì tự mở cổng về gặp người giao. Điều khiển nhân vật, bị đánh hay gặp boss giữa đường thì dừng. Mọi thứ hỏi chung `nextStop` trong `src/rpg/guide.js`.

| Phím | Tác dụng |
|---|---|
| Chuột trái | Di chuyển, tấn công, nhặt đồ (giữ `Shift` để đứng yên đánh) |
| `Q W E R` hoặc `1 2 3 4` | Kỹ năng, ô 1 đến 4 |
| Chuột phải | Kỹ năng, ô 5 |
| `A` (`E` khi dùng WASD) | Kỹ năng, ô 6 |
| `Space` | Lướt né đòn, có 2 lượt; lướt đúng lúc đòn sắp trúng thì hồi năng lượng và đòn kế mạnh hơn |
| `Tab` | Đổi giữa chuột và WASD (khi đó kỹ năng dùng `1 2 3 4`) |
| `G` hoặc `5` | Uống bình máu (ván mới có sẵn 2 bình) |
| `C` hoặc `6` | Uống bình năng lượng (ván mới có sẵn 2 bình; không uống được trong luật Khát Hồn của Khe Nứt) |
| `F` | Nói chuyện, vào cổng, mở rương, cầu nguyện, dùng trụ; không có thì nhặt đồ gần nhất |
| `T` | Mở cổng về thành |
| `V` | Tự đi tới chỗ kế tiếp của việc đang theo dõi, bấm nữa để dừng |
| `K` | Cây kỹ năng |
| `M` / `O` | Bản đồ phủ màn hình / hải đồ thế giới |
| `L` / `X` trên ô túi đồ | Khóa món / phân giải (khi đang ở Thợ Rèn); chuột phải để bán |
| `I` / `J` / `N` / `Enter` | Túi đồ / sổ nhiệm vụ / tắt tiếng / chat |
| `P` / `B` / `H` | Tinh Hoa / Sổ Thử Thách / Sổ Truyện |
| `U` | Tủ Trang Phục |
| `Alt` | Giữ để hiện mọi nhãn đồ dưới đất |
| `Esc` | Đóng bảng đang mở; không có bảng nào thì tạm dừng, vào cài đặt và bảng phím |

Cài đặt (âm lượng, chất lượng hình, rung, số sát thương, vệt dẫn đường, nhãn đồ) nhớ riêng trong trình duyệt, chơi mới không mất.

## Cấu trúc

- `src/core` cấu hình, lưu game, RNG theo seed, object pool, input
- `src/world` bảng vùng (`regions.js`), chủ đề từng vùng (`themes/`), cách chuyển vùng, sinh hầm ngục, thành, hoang dã, A*, mesh theo chunk, texture, ánh sáng, đuốc
- `src/entities` người chơi, quái, boss, bot, lính triệu hồi, model và hoạt ảnh
- `src/combat` sát thương, kỹ năng, đạn, vùng đòn
- `src/fx` particle, vệt vũ khí, hiệu ứng, camera, hậu kỳ
- `src/rpg` cấp độ, cây kỹ năng, trụ dịch chuyển, bàn thờ, nhiệm vụ, dẫn đường, nguyên liệu, bộ trang bị, sự kiện, Khe Nứt, Tinh Hoa, thử thách
- `src/town` cửa hàng, dân thành, cổng dịch chuyển
- `src/loot` vật phẩm, túi đồ, đồ rơi · `src/ui` giao diện · `src/audio` âm thanh tổng hợp
