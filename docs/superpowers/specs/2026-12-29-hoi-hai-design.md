# Hồi Hai: Người Đưa Đò. Thế giới rộng hơn, việc phụ có chuyện, bản đồ thế giới

Mục tiêu của người dùng: cốt truyện, bản đồ, nhiệm vụ học theo Diablo 2; thế giới rộng; hình đẹp, cuốn hút; chấm lại phải từ 8/10 (thang ở `2026-12-29-thang-diem.md`). Người dùng dặn không hỏi lại, nên mọi lựa chọn dưới đây là của người làm.

## Đang thiếu gì
- Thế giới là một đường thẳng năm vùng, cả game có đúng một hang phụ.
- Chương I tới III có cảnh ngoài bãi, chương IV tới VIII chỉ là "hạ X rồi về".
- Nhiệm vụ phụ toàn đếm quái sinh tự động, thưởng vàng đồ. Phần thưởng vĩnh viễn duy nhất là một điểm kỹ năng ở Hang Quỷ Đói.
- Không có bản đồ thế giới: không thấy mình đang ở đâu, còn gì chưa tới.

## Cách làm đã cân nhắc
1. Phóng to từng vùng: phải đổi `GRID` khắp nơi, bản lưu cũ hỏng, chỗ trống nhiều hơn chứ không thú vị hơn. Bỏ.
2. Viết riêng từng cảnh như `scenes.js`: mỗi cảnh vài trăm dòng, mười mấy cảnh là không kham nổi. Bỏ.
3. **Chọn:** một bộ máy "bước" chạy bằng dữ liệu (`src/rpg/deeds.js`), dùng chung cho chương truyện lẫn việc phụ; thêm vùng bằng dòng trong `REGIONS`; hầm phụ như Diablo 2 (mỗi vùng ngoài trời một hầm, cuối hầm có kẻ giữ hầm có tên).

## Không làm
Không thêm lớp nhân vật, không chơi mạng, không đổi cân bằng năm lớp, không dùng asset bên thứ ba, không đụng Blender đang mở của người dùng (chỉ dùng `tools/blender` chạy nền). Không đổi `VERSION` bản lưu; thêm trường thì `restore` phải chịu được bản cũ thiếu trường đó. Không đổi địa hình vùng cũ (canh bằng `test/map-guard.test.js`).

## Thế giới (đã có trong `src/world/regions.js`)
| Vùng | Nhánh | Nhìn ra sao |
|---|---|---|
| `sunken` Nhà Thờ Chìm | hầm phụ của Đầm Lầy | nước xanh rêu ngập nền, ghế dài, rễ cây xuyên tường, nến còn cháy trên mặt nước |
| `foundry` Xưởng Đúc Bỏ Hoang | hầm phụ của Tro Tàn | máng kim loại chảy đỏ cam, khuôn đúc, xích, ống khói, tường ám khói |
| `ossuary` Hầm Cốt Nữ Tu | hầm phụ của Tu Viện | tường xếp sọ và xương ngà, nến trắng, vòm, ánh lạnh |
| `icehall` Hang Gió Khóc | hầm phụ của Đèo Băng | băng xanh trong, cột băng, người đông cứng trong tường |
| `salt` Đồng Muối Trắng | Hồi Hai, sau Đèo Băng | **bình minh**: đất muối trắng nứt lục giác, trời hồng cam, bóng dài, xác thuyền nằm trên cạn, hải đăng |
| `harbor` Cảng Chuông Chìm | Hồi Hai | hoàng hôn bão, lam lục; cầu tàu gỗ, cột buồm, thùng, lưới, đèn bão, chuông nổi. Boss `captain` |
| `coral` Rừng Người Chờ | Hồi Hai | đêm phát quang: san hô hồng, tím, ngọc lam mọc thành dáng người đứng xếp hàng quay ra bến |
| `wreck` Xác Tàu Hi Vọng | hầm phụ của Cảng | lòng tàu gỗ nghiêng, sườn tàu, võng, rương hành khách, nước rò |
| `ferry` Bến Đò Vong | hầm cuối Hồi Hai | đá đen, sông không có bóng phản chiếu, hàng đèn giấy, con đò. Boss `ferryman` |

Mỗi vùng phải nhận ra được từ ảnh không chữ. Đỏ thuần chỉ dành cho vùng báo đòn.
Lối Đèo Băng sang Đồng Muối khóa cho tới khi chương `sleep` khép (`story.at >= 9`), trừ khi vào bằng `?zone`. Bấm vào cổng khóa thì nói lý do: "Đèo còn kín tuyết. Selvane chưa mở cổng bắc."

## Truyện Hồi Hai
Chủ đề hồi một: cả thành nghe một tiếng chuông nhỏ và ai cũng tìm cách để khỏi nghe. Hồi hai trả lời: những người chết ấy đi đâu.
Giọng văn: đúng giọng hồi một. Câu ngắn, cụ thể, không tính từ to tát, đồ vật nhỏ gánh cảm xúc (cúc gỗ, đinh, ba đồng, chiếc giày). Không giải thích cảm xúc. Người kể xưng hô như cũ: Gorrim và Morwen gọi "ngươi", Selvane gọi "bạn". Không dấu gạch ngang dài.

**Sự thật nền.** Người chết xuống bến, có đồng xu dưới lưỡi, đò chở sang. Đêm chuông rung, Malgrath gọi nhân vật dậy đúng lúc đò đã ra giữa dòng: đò trống một chỗ. Luật của đò: thiếu một người thì không được cập bến. Người lái không ác, ông ta chỉ đếm. Ông đợi giữa dòng hai mươi lăm năm. Ai chết từ đó tới nay đều kẹt ở bờ bên này, đứng đợi lâu quá thì hóa san hô. Biển cũng rút đi vì nước không sang được bờ kia. Hai mươi bốn người được nằm lại (chương Món Nợ) vẫn không đi được.

**Người mới** (đứng ngoài bãi, `src/town/settlers.js`): 
- `orsel` Orsel, Người Giữ Đèn, ở `salt`. Già, mắt đục. Đêm dịch thành trả ông ba đồng để tắt đèn, cho con tàu Hi Vọng chở người chạy dịch khỏi cập bến. Ông tắt.
- `brannoc` Brannoc, Người Mót Đồ Trôi, ở `harbor`. Thủy thủ duy nhất rời tàu Hi Vọng bằng xuồng, không nói với ai.
- `man` Bé Mận, hồn đứa bé rơi chiếc giày xuống khe đá (thư `gate3`, dấu vết chương II), ở `coral`. Đợi đò, chân còn một chiếc giày. Hỏi mọi thứ, không sợ gì.
- Mỗi vùng hồi một có thể có thêm một người giao việc phụ (id tùy người viết nội dung, khai trong `SETTLERS`).

**Chương Hồi Hai** (nối sau `sleep`, id theo đúng thứ tự):
1. `coins` Đồng Xu Trả Lại (Morwen giao). Tiếng gõ quay lại, từ hướng bắc, người gõ ướt sũng. Xu Morwen đặt dưới lưỡi người chết dạt về nằm trên đồng muối. Đi tìm ai trả. Ba đống xu, rồi gặp Orsel.
2. `lamp` Ngọn Đèn Bị Tắt (Orsel giao). Thắp lại hải đăng: tìm ba thấu kính trong xác thuyền, giữ đèn qua ba đợt. Đèn sáng thì từ đó Đồng Muối có luồng sáng quét thật.
3. `hope` Ba Trăm Mười Hai (Brannoc giao). Vào Xác Tàu Hi Vọng tìm sổ hành khách, nghe ba người trên tàu.
4. `vorr` Thuyền Trưởng Không Rời Tàu (Brannoc giao). Boss `captain` Ysmay Vorr. Thấy đèn sáng bà quay tàu vào. Bà không biết mình chết rồi, bà chỉ thấy có người chặn cầu tàu.
5. `shoe` Chiếc Giày (Bé Mận giao). Lấy chiếc giày trong khe đá ở Hang Quỷ Đói, đem trả, dắt Mận xuyên Rừng Người Chờ tới bến.
6. `seat` Chỗ Ngồi Trống (Bé Mận giao). Bến Đò Vong, boss `ferryman` Người Lái Đò. Nhân vật hiểu chỗ trống là của mình.
7. `crossing` Sang Sông (Morwen giao). Malgrath lên từ hầm, lần đầu gõ cửa, xin đi thay. Lựa chọn cuối của cả truyện:
   - `father` Để ông ngồi vào chỗ ấy: ông đem theo hộp đinh; trong thành, quầy Gorrim có hai cái bát úp cạnh nhau. Kẻ trên ngai dưới hầm từ nay là cái bóng, thói quen của ông.
   - `ferry` Ta cầm lái: nhân vật chèo ban đêm, sáng về; mái chèo dựng cạnh giếng, Malgrath ra bến đợi ngươi mỗi sáng.
   Dù chọn gì thì đò cập bến, Rừng Người Chờ thưa đi, thuỷ triều lên lại ở rìa Đồng Muối.

**Cảnh cho hồi một** (thêm `steps`, không đổi lời đang có, chỉ thêm lời của bước):
- `kiln`: ba lồng sắt nhốt người sống trên cao nguyên; mở từng lồng, bị phục; sau đó mới tới Khổng Lồ Tro. Người được cứu về đứng trong thành từ đó.
- `bells`: ở Tu Viện, buộc lưỡi ba quả chuông (mỗi quả giữ vài giây dưới đòn), rồi lên Đèo gặp Isolde.
- `malgrath`: dọc Hầm Mộ có ba nấm mồ bị lấy, đứng lại đọc tên từng người, rồi mới xuống tầng cuối.
- `winter`: lần theo dấu chân vác quan tài từ cổng thành qua Hoang Dã, rồi mới xuống hầm.
- Người đang chơi dở chương có `steps` mới thì bắt đầu từ bước đầu; đã `done` thì giữ nguyên.

## Bộ máy bước: `src/rpg/deeds.js` (hợp đồng dữ liệu)
```js
// Một việc. Chương truyện dùng cùng dạng `steps`, khai trong CHAPTER_STEPS[id].
{ id, name, giver, region /* nơi người giao đứng */, after?: 'id chương phải khép trước' | null,
  why: 'một câu trong sổ', open: [lời], steps: [bước], close: [lời], hush: 'câu lúc đang dở',
  reward: { gold, xp, mats, item?: bậc, gift?: { points?, life?, energy?, armor?, crit?, find?, potions? }, unique?: 'id món' } }
// Lời: chuỗi là lời kể, ['idNgười', 'câu'] là thoại.
// Bước. Mọi bước có `region` và `text` (dòng theo dõi, dưới 60 chữ). Số đếm do bộ máy tự nối vào.
{ do: 'use', region, text, prop, name, n, say?: [câu cho từng vật], hold?: giây, ambush?: { foes: [loại], n }, keep?: true }  // bấm F từng vật; hold: đứng gần tới khi đầy, rời xa thì tụt
{ do: 'slay', region, text, name, type, guards?: số, at?: 'end' | 'far' | 'mid', say?: 'câu lúc gục' }   // quái có tên
{ do: 'gather', region, text, item: { id, name, color }, from?: loại quái | null, n }                   // quái rơi ra, không phải vật đặt sẵn
{ do: 'guard', region, text, prop, name, waves, foes: [loại], size, seconds? }                          // giữ vật qua các đợt
{ do: 'escort', region, text, npc, to: 'end' | 'far', foes: [loại], say?: [câu dọc đường] }              // người đi cùng, có máu, gục thì làm lại bước
{ do: 'talk', region, text, npc, lines: [lời] }
{ do: 'reach', region, text, at?: 'far' | 'end' | 'mid', say?: 'lời kể' }
{ do: 'boss', region, text, boss: id }                                                                   // đếm lần hạ kể từ lúc bước bắt đầu, trừ khi `ever: true`
{ do: 'clear', region, text }                                                                            // dọn sạch hầm phụ
{ do: 'choose', region, text, npc, lines, options: [{ id, name, sub, lines?, reward? }] }
```
- `prop` là tên hình trong `DEED_PROPS` (`src/town/deedProps.js`): `coinheap lens beacon ledger bunk shoe cage bell openGrave footprint lantern crate altar statue well chest bones herb wreckage nameplate`. Thiếu hình thì dùng `crate`.
- Vị trí vật suy từ bản đồ đã sinh, cố định theo seed và id việc, không đổi địa hình, cách mọi thứ bấm F khác từ 3 ô.
- API: `game.deeds {active: [], state(id): 'locked'|'offer'|'active'|'ready'|'done', accept(id), claim(id), step(id), line(id), choice: {}, update(dt), kill(m), stop(id) /* như nextStop */, save(), load(s)}`; việc cũ đang làm khi tải lại thì bước hiện tại làm lại từ đầu, bước đã xong giữ nguyên.
- `player.gifts`: tổng quà vĩnh viễn, cộng trong `refreshStats`, có dòng "Phúc phần vĩnh viễn" trong bảng nhân vật.
- Việc phụ không tính vào giới hạn ba việc sinh tự động; việc sinh tự động đổi tên mục thành "Việc vặt".

## Việc phụ viết tay: `src/rpg/deedsData.js`
Ít nhất mười hai việc, mỗi vùng ngoài trời một hoặc hai, phần lớn dẫn vào hầm phụ. Mỗi việc 2 tới 4 bước, ít nhất ba kiểu bước khác nhau trong cả việc, có một chi tiết lật lại điều người giao nói. Ít nhất ba việc có `choose` với hai kết cục và phần thưởng khác nhau. Quà vĩnh viễn cả game: 5 điểm kỹ năng, 90 máu, 20 năng lượng, 6% giáp, 3% chí mạng, 15% vàng rơi, 2 sức chứa bình. Mỗi hầm phụ có kẻ giữ hầm có tên (`WARDENS`), rơi chắc chắn một món Hiếm trở lên.

## Quái và boss mới
Quái: `drowned` Kẻ Chết Đuối (nặng, ném mỏ neo kéo người lại), `salter` Xác Muối (chết thì để lại vũng muối làm chậm, giòn khi trúng đòn nặng), `siren` San Hô Hát (đánh xa, gợn sóng tròn lan ra phải bước qua đúng lúc). Thêm bầy vào `PACKS`, `MIX`, `RAIDS` cho mọi vùng mới.
Boss: `captain` Thuyền Trưởng Ysmay Vorr, `ferryman` Người Lái Đò. Mỗi boss hai pha, đòn nào cũng báo trước, một cơ chế riêng gắn với truyện, hai món Huyền Thoại riêng, lời thoại trong `voices.js`.

## Bản đồ thế giới: `src/ui/worldMap.js`
Bấm `M` lần một: bản phủ như cũ; nút hoặc phím `O` mở bản đồ thế giới vẽ như tấm hải đồ cũ: hai hồi, từng vùng là một hình minh họa nhỏ, đường nối, hầm phụ là nhánh; chỗ chưa tới mờ sau sương, chỗ đang đứng có dấu, trụ đã mở bấm vào là đi (khi đang đứng cạnh trụ hoặc trong thành), việc đang làm có cờ, mỗi vùng ghi độ khó và số việc, hầm, mảnh thư đã tìm. Bảng trụ dịch chuyển dùng luôn tấm bản đồ này.

## Chia việc và chủ file
Mỗi người một worktree. Chỉ sửa file mình là chủ; cần đổi file khác thì ghi vào `REQUESTS` cuối báo cáo.
| Mảng | Chủ file |
|---|---|
| Lead | `main.js`, `regions.js`, `zones.js`, `wild.js`, `dungeon.js`, README, gộp nhánh |
| Bộ máy | `rpg/deeds.js`, `town/settlers.js`, `town/deedProps.js`, `rpg/guide.js`, `rpg/story.js`, `core/save.js`, `ui/quests.js`, `ui/story.js`, `ui/minimap.js`, `entities/player.js`; được sửa `main.js` phần nối |
| Nội dung | `rpg/deedsData.js`, `rpg/story2.js`, `rpg/pages.js` |
| Đất Hồi Hai | `themes/salt.js`, `themes/harbor.js`, `themes/coral.js`, `fx/looks.js`, `fx/weather.js`, `world/textures.js`, `propModels.js`, blender props và ground |
| Hầm | `world/level.js`, `world/props.js`, `world/torches.js`, `world/lighting.js`, `themes/halls.js` |
| Quái | `entities/monsters.js`, `types.js`, `packs.js`, `rpg/wardens.js`, model quái |
| Boss | `entities/captain.js`, `ferryman.js`, `worldBoss.js`, `fx/bossFx.js`, `loot/uniques.js`, `rpg/voices.js`, `audio/audio.js`, model boss |
| Bản đồ | `ui/worldMap.js`, `ui/waypoints.js`, `ui/plates.js` (tranh ký ức chương mới), css đi kèm |
