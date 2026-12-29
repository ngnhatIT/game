# Nghiên cứu ARPG: cốt truyện, bản đồ, nhiệm vụ, diện mạo vùng

Ngày 2026-12-29. Trọng tâm Diablo 2 (D2), thêm Titan Quest (TQ), Grim Dawn (GD), Path of Exile (PoE), Diablo 1/4.

Quy ước: **Quan sát** là điều có trong trang đã dẫn. **Suy luận** là nhận định của người viết, không có nguồn. **Áp dụng** là đề xuất.
Tên vùng và tên biến lấy từ mã đang sửa dở (chưa commit) lúc viết, nên có thể đổi.

## 1. Số liệu nhịp

### Diablo 2: Lord of Destruction

| Hồi | Vùng có tên (trừ thành) | Trụ dịch chuyển (kể cả thành) | Hầm phụ | Nhiệm vụ |
|---|---|---|---|---|
| I | 16 | 9 | 7: Den of Evil, Cave, Crypt, Mausoleum, Hole, Pit, Forgotten Tower | 6 |
| II | 14 | 9 | 2: Stony Tomb, Ancient Tunnels; thêm 6 lăng giả | 6 |
| III | 12 | 9 | 8: Arachnid Lair, Swampy Pit, 6 đền nhỏ | 6 |
| IV | 5 | 3 | 0 | 3 |
| V | 15 | 9 | 6: Abaddon, Acheron, Frozen River, Drifter Cavern, Infernal Pit, Icy Cellar | 6 |

- Nguồn: bản sao trang The Arreat Summit của Blizzard, bản đồ hồi [I](https://classic.hiveworkshop.com/diablo2exp/maps/act1.shtml), [II](https://classic.hiveworkshop.com/diablo2exp/maps/act2.shtml), [III](https://classic.hiveworkshop.com/diablo2exp/maps/act3.shtml), [IV](https://classic.hiveworkshop.com/diablo2exp/maps/act4.shtml), [V](https://classic.hiveworkshop.com/diablo2exp/maps/act5.shtml); nhiệm vụ ở [mục Quests](https://classic.hiveworkshop.com/diablo2exp/quests/index.html).
- Cách đếm (của người viết): hầm nhiều tầng tính là một; "hầm phụ" là mục trang ghi ở "Caves/Additional Zones", cộng Forgotten Tower, trừ chỗ nằm trên đường chính (Underground Passage, Claw Viper Temple). Trang không tự gắn nhãn "tùy chọn"; Den of Evil, Forgotten Tower, Frozen River có nhiệm vụ. Hầm phụ không cộng vào cột vùng.
- Hầm phụ có ghi số tầng thường chỉ 1 tới 3 tầng; Forgotten Tower 5 tầng là ngoại lệ.
- Tổng 27 nhiệm vụ, 12 bắt buộc, 15 phụ ([Maxroll](https://maxroll.gg/d2/resources/important-quests)). Nhiệm vụ cuối mỗi hồi luôn bắt buộc ([Quest Basics](https://classic.hiveworkshop.com/diablo2exp/quests/basic.shtml)).

### Phần thưởng vĩnh viễn của D2 (mỗi độ khó nhận một lần, ba độ khó là ba lần)

| Hồi | Nhiệm vụ | Thưởng |
|---|---|---|
| I | Den of Evil | +1 điểm kỹ năng, 1 lần tẩy điểm |
| I | Tools of the Trade | 1 lần biến món thường thành món hiếm |
| II | Radament's Lair | +1 điểm kỹ năng, giá mua giảm 10% |
| III | The Golden Bird | +20 máu |
| III | Lam Esen's Tome | +5 điểm thuộc tính |
| IV | The Fallen Angel | +2 điểm kỹ năng |
| V | Siege on Harrogath | 1 lần đục lỗ khảm |
| V | Prison of Ice | +10 mọi kháng |
| V | Betrayal of Harrogath | Khắc tên lên một món |

Nguồn: [Quest Rewards](https://classic.hiveworkshop.com/diablo2exp/quests/rewards.shtml), [Almar's Guides](https://almarsguides.com/computer/games/diablo2/quests/permanentrewards/). Tính ra ba độ khó: 12 điểm kỹ năng, 15 thuộc tính, 60 máu, 30 kháng.

### So sánh

- TQ: 17, 11, 15, 26, 21 việc phụ ở hồi 1 tới 5, mỗi hồi chỉ 1 tới 3 việc thưởng vĩnh viễn cho nhân vật ([Almar's Guides](https://almarsguides.com/Computer/Games/TitanQuest/SideQuests/)).
- PoE: cả chiến dịch cho khoảng 22 tới 24 điểm bị động từ nhiệm vụ, tùy lựa chọn ở Deal with the Bandits ([poedb](https://poedb.tw/us/Passive_skill)). Các nguồn lệch nhau nên chỉ dùng như cỡ độ lớn.

| | D2, một hồi đủ (I, II, III, V) | Game này, Hồi Một | Game này, Hồi Hai |
|---|---|---|---|
| Vùng | 12 tới 16 | 5 ngoài trời + Hầm Mộ 3 tầng | 3 ngoài trời: `salt`, `harbor`, `coral` |
| Hầm phụ | 2 tới 8 | 5: `den`, `sunken`, `foundry`, `ossuary`, `icehall` | 2: `wreck`, `ferry` |
| Nhiệm vụ | 6 | 9 chương, việc phụ sinh tự động | chưa có trong mã đã đọc |
| Thưởng vĩnh viễn | 1 tới 3 | 1 (Hang Quỷ Đói, +1 kỹ năng) | đề xuất 2 |

**Suy luận:** số hầm phụ trên mỗi vùng đã ngang D2. Chỗ còn thiếu là việc viết tay và lý do để vào hầm, không phải thêm vùng.

## 2. Bài học

### Nhiệm vụ

**1. Thưởng vĩnh viễn nhỏ nhưng hiếm, đặt ở đường phụ.**
- Quan sát: mỗi hồi D2 một tới ba món ([Quest Rewards](https://classic.hiveworkshop.com/diablo2exp/quests/rewards.shtml)), TQ cũng vậy dù có tới 26 việc phụ một hồi ([Almar's Guides](https://almarsguides.com/Computer/Games/TitanQuest/SideQuests/)).
- Áp dụng: sáu việc viết tay, mỗi việc gắn một hầm: `sunken` +20 máu; `foundry` một lần rèn miễn phí của Gorrim; `ossuary` +1 điểm kỹ năng; `icehall` +10 giáp; `wreck` +1 điểm kỹ năng; `ferry` món độc nhất theo lựa chọn. Con số cần cân lại khi chơi thử. Ghi "vĩnh viễn" bằng chữ khác màu ngay khi nhận việc. Phải lưu cờ đã nhận như `den.rewarded` trong `src/core/save.js`, để sang vòng mới không thưởng lại.

**2. Việc đầu tiên dạy luật và trả thưởng lớn.**
- Quan sát: Den of Evil ở ngay vùng đầu, mục tiêu một câu "dọn sạch hang", ([hồi I](https://classic.hiveworkshop.com/diablo2exp/quests/act1.shtml)), trả 1 điểm kỹ năng ([Quest Rewards](https://classic.hiveworkshop.com/diablo2exp/quests/rewards.shtml)).
- Áp dụng: `den` đã đúng mẫu này. Giữ nó xong trong 10 phút đầu, và để Selvane nhắc rằng "mỗi vùng đều có một chỗ như thế" để người chơi biết đi tìm hầm phụ.

**3. Gặp vật ngoài bãi cũng mở được nhiệm vụ, không cần nhận trước.**
- Quan sát: D2 mở nhiệm vụ khi người chơi chạm vật hoặc nơi liên quan trước khi gặp người giao ([Quest Basics](https://classic.hiveworkshop.com/diablo2exp/quests/basic.shtml)); Forgotten Tower mở từ một cuốn sách ở Stony Field, tháp thì ở Black Marsh ([hồi I](https://classic.hiveworkshop.com/diablo2exp/quests/act1.shtml)).
- Áp dụng: việc viết tay có hai cửa vào: nghe NPC, hoặc đọc vật ở miệng hầm. Đặt vật theo kiểu `spotsOf` trong `src/rpg/pages.js`. Một mảnh thư ở `salt` nhắc tới `wreck` của vùng `harbor` để kéo người chơi đi tiếp.

**4. Chuỗi nhiều bước dùng lại nơi sẵn có.**
- Quan sát: gậy Horadric cần ba món ở ba hầm; Khalim's Will cần mắt, óc, tim ở ba hầm và cây chùy từ Travincal ([hồi II](https://classic.hiveworkshop.com/diablo2exp/quests/act2.shtml), [hồi III](https://classic.hiveworkshop.com/diablo2exp/quests/act3.shtml)).
- Áp dụng: Hồi Hai có một chuỗi "ba quả chuông" ở `salt`, `wreck`, `coral`, đủ ba mới gọi được đò ở `ferry`. Cho lấy theo thứ tự tùy ý. Chỉ một chuỗi như vậy cho cả hồi, kẻo thành đi nhặt đồ.

**5. Lựa chọn phải để lại dấu trong thế giới.**
- Quan sát: ở GD, người chơi chọn từ thợ rèn nào về tới số phận cả một làng, hậu quả có thể vĩnh viễn; Devil's Crossing đổi từ đống đổ nát thành nơi ở được khi thêm người ([Questing](https://www.grimdawn.com/guide/gameplay/questing/)). Giúp phe này có thể làm phe kia thù ([Major Features](https://www.grimdawn.com/guide/about/major-features)).
- Áp dụng: `src/town/keepsakes.js` đã dựng cây xẻng hoặc cái chuông theo lựa chọn ở chương Món Nợ; mở rộng đúng mẫu đó. Mỗi hồi một lựa chọn lớn, hai việc phụ có lựa chọn nhỏ. Mỗi lựa chọn đổi đủ ba thứ: một vật thấy được trong thành, một câu nói của NPC, một phần thưởng khác loại. Ví dụ ở `wreck`: đưa hành khách lên bờ thì ba người đứng ở quảng trường; để họ ở lại tàu thì đèn tàu sáng mãi ở bến.

### Cốt truyện

**6. Biến cố nổ ra dưới chân người chơi, rồi thế giới trả lời.**
- Quan sát: bước vào Lost City thì trời tối; tối kéo dài khắp hồi II cho tới khi phá bệ thờ ở Claw Viper Temple ([Almar's Guides](https://almarsguides.com/Computer/Games/Diablo2/Quests/Act2/3TaintedSun)).
- Áp dụng: `src/rpg/scenes.js` mới có cảnh cho `knock`, `gate`, `mire`; chương `kiln` và `bells` nên có tiếp. Đổi trời thì rẻ vì mỗi vùng đã có `mood` trong `src/world/themes`. Lần đầu tới `harbor`: đèn bến tắt, sương dày, chuông dưới nước đánh sai giờ; hạ `captain` thì hải đăng sáng, `mood` đổi hẳn và giữ trong bản lưu. Làm tương tự ở chương `kiln`: hạ Khổng Lồ Tro thì khói ở `ash` tan.

**7. Có một chuyện thứ hai kể song song với phần chơi.**
- Quan sát: phim xen giữa các hồi kể một chuyện riêng đi song song với phần chơi; nội bộ từng tranh cãi, tác giả cho là thành công. Truyện được tính vào nhiệm vụ từ đầu ([hậu kỳ D2, Erich Schaefer](https://www.cs.hmc.edu/~markk/SWE_copies/postmortem__diablo_ii.html)).
- Áp dụng: `memory` của từng chương đã làm việc này cho người chơi. Hồi Hai kể song song chuyện Người Lái Đò: sau mỗi chương thêm hai tranh về chỗ trống trên đò, để tới `ferry` người chơi đã biết chỗ ấy dành cho ai. Chương mới phải nối vào cuối `CHAPTERS` vì bản lưu nhớ bằng chỉ số.

**8. Mỗi hồi có một câu hỏi, một nơi an toàn, một kẻ cuối.**
- Quan sát: mỗi hồi D2 mở ở một thành mới và khép bằng một trùm bắt buộc ([Quest Basics](https://classic.hiveworkshop.com/diablo2exp/quests/basic.shtml), [Maps](https://classic.hiveworkshop.com/diablo2exp/maps/index.html)). Anya được cứu ở hồi V rồi vạch mặt Nihlathak, kẻ phản bội ngay trong thành ([hồi V](https://classic.hiveworkshop.com/diablo2exp/quests/act5.shtml)).
- Áp dụng: không cần dựng thành thứ hai. Đặt một trại nhỏ quanh trụ ở `salt` với một NPC và một bếp lửa. Câu hỏi của hồi: "ai còn ngồi chờ đò?". Một người quen trong thành phải lộ là có phần trong chuyện con tàu.

### Bản đồ

**9. Nhánh ngắn, cuối nhánh chắc chắn có quà.**
- Quan sát: The Pit có hai tầng, tầng hai có rương vàng ([Diablo Wiki](https://diablo.fandom.com/wiki/The_Pit), đọc qua kết quả tìm kiếm). Rương một lần của GD nằm sâu trong hầm phụ, mỗi nhân vật mở một lần, chắc chắn có đồ sử thi ([Exploration](https://www.grimdawn.com/guide/gameplay/exploration/)).
- Áp dụng: mỗi hầm `side` có chủ hầm và một rương mở một lần, chắc chắn đồ hiếm trở lên; từ lần sau là rương thường. Dọn xong thì mở lối tắt ra ngay cửa hầm, không bắt đi bộ ngược. Tường nứt giấu phòng thưởng (GD) chỉ đặt ở một hai hầm.

**10. Rộng vừa đủ, luôn có thứ để men theo.**
- Quan sát: đội D2 dựng sa mạc quá lớn, tự lạc trong đó rồi thu nhỏ để men theo mép là tới lối ra ([Shacknews](https://shacknews.com/article/105720/how-diablo-2-evolved-from-gothic-horror-to-epic-fantasy)). Dark Wood có đường nối thẳng cửa vào với cửa ra; rừng hồi III có con sông làm chỉ dẫn ([Maxroll](https://maxroll.gg/d2/resources/map-reading)).
- Áp dụng: giữ `size: 72`. Mỗi vùng một chỉ dẫn riêng: `salt` theo vết bánh xe, `harbor` theo cầu tàu, `coral` theo hướng mặt san hô quay về. Nhánh hầm phụ rẽ khỏi chỉ dẫn, có một vật mốc cao ở chỗ rẽ.

**11. Mỗi vùng có vật mốc mang tên, bố cục còn lại được ngẫu nhiên.**
- Quan sát: Maxroll nhận diện vùng bằng vật mốc: Cairn Stones, Tree of Inifuss, Forgotten Tower ([Map Reading](https://maxroll.gg/d2/resources/map-reading)). Đội D2 dùng "set piece", cụm ô ghép sẵn cho thuật toán đặt nguyên khối ([Shacknews](https://shacknews.com/article/105720/how-diablo-2-evolved-from-gothic-horror-to-epic-fantasy)).
- Áp dụng: mỗi vùng đúng một cụm dựng tay lớn, đặt nguyên khối: ruộng cột muối ở `salt`, Cầu Tàu Số Chín ở `harbor`, hàng Người Chờ ở `coral`. Tên vật mốc hiện trên bản đồ khi tới gần. Không dùng lại nó ở vùng khác.

**12. Cả thế giới vẫn là đường thẳng có lá; cần ít nhất một vòng.**
- Quan sát: phần lớn vùng D2 có một lối sang vùng kế, một số có lối phụ trên hoặc dưới mặt đất ([Maps](https://classic.hiveworkshop.com/diablo2exp/maps/index.html)). GD cho sửa cầu gãy và nổ đá để mở đường ([Exploration](https://www.grimdawn.com/guide/gameplay/exploration/)).
- Suy luận: trong `REGIONS`, hầm phụ mới chỉ là lá, còn đường chính vẫn `wild` tới `coral` một mạch.
- Áp dụng: thêm một lối tắt mở sau khi dọn hầm, ví dụ `sunken` thông sang `ossuary`. Dùng cơ chế `late` để không đổi địa hình vùng cũ, và không chèn vùng vào giữa bảng: hạt giống tính theo thứ tự.

**13. Bản đồ thế giới là danh sách mong muốn.**
- Quan sát: đội D2 cố ý để lúc nào cũng có một nhiệm vụ sắp xong, một trụ sắp tới, một cấp sắp lên, một hầm sắp sạch; tìm trụ mới là mục tiêu nhỏ có thưởng ([hậu kỳ D2](https://www.cs.hmc.edu/~markk/SWE_copies/postmortem__diablo_ii.html)). D4 muốn khám phá mà vẫn dễ về đường chính, không biến bản đồ thành bảng cờ mục tiêu ([Gamepressure](https://www.gamepressure.com/newsroom/diablo-4-is-not-zelda-blizzard-discusses-games-open-world/z64c9f)).
- Áp dụng: mỗi vùng trên bản đồ hiện bốn dấu: trụ, hầm phụ, trùm, mảnh thư (2/3). Vùng kề chưa tới hiện bóng mờ và dấu hỏi, xa hơn thì ẩn. Chỉ một mũi tên vàng cho việc chính. Đủ bốn dấu thì được +5 máu tối đa vĩnh viễn cho mỗi vùng, không phải điểm kỹ năng.

### Diện mạo vùng

**14. Mỗi hồi đổi hẳn bảng màu và khí hậu, không chỉ đổi đạo cụ.**
- Quan sát: các hồi D2 khởi từ đồng quê kiểu Ireland, sa mạc, rừng rậm, địa ngục; đội vẽ tra sách sử và kiến trúc ([Shacknews](https://shacknews.com/article/105720/how-diablo-2-evolved-from-gothic-horror-to-epic-fantasy)). Hồi IV từng bị bỏ hết bố cục vài tuần trước beta vì trống và giống nhau ([hậu kỳ D2](https://www.cs.hmc.edu/~markk/SWE_copies/postmortem__diablo_ii.html)).
- Áp dụng: Hồi Một đang tối và lạnh. Hồi Hai phải khác ngay ở ảnh thu nhỏ: `salt` sáng nhất game, nền trắng, bóng dài; `harbor` xanh đen, đèn vàng thưa; `coral` hồng tím dưới nước cạn. Tự kiểm: thu ảnh tám vùng xuống 64 px, bỏ chữ, người lạ phải xếp đúng. Nếu `salt` và `frost` lẫn nhau thì đổi góc sáng và màu nền trước, rồi mới thêm vật.

## 3. Thứ tự nên làm (đề xuất)

1. Sáu việc viết tay gắn hầm phụ, thưởng vĩnh viễn có lưu (bài 1, 3, 5): trục Nhiệm vụ đang yếu nhất.
2. `mood` đổi theo tiến độ ở `ash` và `harbor` (bài 6): rẻ, thấy ngay.
3. Bản đồ thế giới bốn dấu (bài 13), rồi một lối tắt (bài 12).
4. Chuỗi ba quả chuông và chuyện Người Lái Đò (bài 4, 7).

## 4. Giới hạn của nghiên cứu

- Không đọc được: classic.battle.net (không phân giải được tên miền, đã dùng bản sao ở hiveworkshop), diablo2.diablowiki.net (403), purediablo.com (522, thử hai lần), poewiki.net (chặn bot), bài hỏi đáp usgamer.net (503).
- Hậu kỳ D2 đọc ở bản sao của trường Harvey Mudd, không phải trang Gamasutra gốc.
- Diablo 3 không được nghiên cứu. Diablo 1 bỏ khỏi bài học: các nguồn mâu thuẫn về cách bốc nhiệm vụ ngẫu nhiên. D4 chỉ dựa vào một bài tóm tắt trước ngày phát hành.
