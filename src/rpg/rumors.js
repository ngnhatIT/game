// Lời đồn trong nhật ký, theo chương đang dở. Người nói là dân Valdrak; họ chỉ biết tới đâu nói tới đó, không nói trước điều chương sau mới kể.
const RUMORS = {
  knock: [
    ['Bà hàng nến', 'Nến tăng giá rồi. Nhà nào cũng thắp cả đêm.'],
    ['Lính gác tường', 'Đêm qua tôi đếm được mười một tiếng gõ. Rồi tôi thôi không đếm.'],
    ['Cô hàng bánh', 'Chồng tôi gõ cửa. Tôi hỏi anh có mang chìa không. Anh đứng im.'],
    ['Người gánh nước', 'Giếng vẫn trong. Chỉ có điều sáng nào quanh miệng giếng cũng có dấu chân đất.'],
  ],
  gate: [
    ['Lính gác tường', 'Selvane không đi ngang cổng nữa. Cô ấy vòng qua chợ, xa gấp đôi.'],
    ['Cô hàng bánh', 'Tôi vẫn nướng dư một mẻ. Hỏi làm gì, tôi cũng không biết.'],
    ['Người gánh nước', 'Ngoài Hoang Dã có cái hang, gió thổi qua nghe như người xin ăn.'],
  ],
  mire: [
    ['Bà hàng nến', 'Nửa cái thành này do một tay bà đỡ ấy đón. Giờ không ai nhắc tên bà.'],
    ['Người gánh nước', 'Nước từ đầm chảy về có mùi sữa chua. Tôi đổ đi.'],
    ['Lính gác tường', 'Đứng trên tường vẫn thấy người đứng gặt ngoài đồi. Lúa thì năm nào cũng còn nguyên.'],
    ['Thợ đóng hòm', 'Mùa dịch hết ván. Người lớn tôi còn ghép được, trẻ con thì họ bảo thôi khỏi.'],
  ],
  kiln: [
    ['Lính gác tường', 'Trời phía cao nguyên đỏ cả đêm. Gorrim đóng cửa sổ bên ấy từ lâu rồi.'],
    ['Cô hàng bánh', 'Tro bay vào bột. Tôi sàng ba lần, bánh vẫn đắng.'],
    ['Người gánh nước', 'Lên cao nguyên có hai lối. Qua đầm thì ướt chân, qua đồi cối xay thì nghe cối quay suốt đêm.'],
    ['Thợ đóng hòm', 'Có người đi đốt than trên đó chưa về. Vợ anh ta hỏi tôi giá ván, rồi bảo để hỏi cho biết.'],
  ],
  bells: [
    ['Bà hàng nến', 'Tu Viện vẫn đặt nến của tôi. Tiền để sẵn ở bậc cửa, không thấy ai ra lấy.'],
    ['Lính gác tường', 'Gió từ Đèo Băng xuống nghe như có người đọc kinh. Đọc mãi một câu.'],
    ['Người gánh nước', 'Mẹ tôi cấm nhà này treo chuông. Bà không nói vì sao.'],
    ['Thợ đóng hòm', 'Cha tôi làm ở Xưởng Đúc. Ông bảo ống gió của lò ăn thông lên tận hang trên đèo.'],
  ],
  malgrath: [
    ['Thợ đóng hòm', 'Ngày trước lão gác mộ hay xin tôi mùn cưa. Lão bảo lót cho êm.'],
    ['Bà hàng nến', 'Lạ thật, dạo này người ta gọi tên lão nhỏ hơn. Như sợ lão nghe thấy.'],
    ['Lính gác tường', 'Quân dưới hầm chưa bao giờ đi quá bậc thềm cuối. Cứ như có ai chặn.'],
  ],
  debt: [
    ['Người gánh nước', 'Ban đêm vết nứt giữa thành kêu ro ro. Mèo cứ ra nằm cạnh.'],
    ['Cô hàng bánh', 'Tôi ném thử mẩu bánh vào vết nứt. Sáng ra không còn mẩu vụn nào.'],
    ['Thợ đóng hòm', 'Có nấm mộ tuần trước còn lõm, nay đầy lại. Không ai nhận là mình đắp.'],
  ],
  winter: [
    ['Lính gác tường', 'Có vệt kéo dài trên tuyết, từ cổng ra bãi. Hai vết chân, sâu hơn người thường.'],
    ['Cô hàng bánh', 'Ai để ba đồng trên bậc cửa nhà tôi, lấy một ổ bánh. Trả đủ, không thiếu.'],
    ['Bà hàng nến', 'Tuyết năm nay rơi êm quá. Tôi thức để nghe mà chẳng nghe thấy gì.'],
  ],
  sleep: [
    ['Người gánh nước', 'Mấy đêm nay không ai gõ cửa. Tôi vẫn dậy đúng giờ ấy.'],
    ['Thợ đóng hòm', 'Tuần này tôi đóng một cái bàn. Tay cứ đo theo khổ người.'],
    ['Lính gác tường', 'Hàng cuối sát tường, có cái huyệt nhỏ. Đi tuần tôi vẫn bước tránh.'],
  ],
  coins: [
    ['Bà hàng nến', 'Bậc cửa nhà Morwen ướt cả tuần. Trời thì có mưa đâu.'],
    ['Lính gác tường', 'Cổng bắc mở rồi. Gió vào có vị mặn. Tôi chưa thấy biển bao giờ.'],
  ],
  lamp: [
    ['Người gánh nước', 'Ông nội tôi kể ngoài đồng muối có cái tháp, đêm sáng như trăng thứ hai.'],
    ['Cô hàng bánh', 'Người đi muối về bảo có ông già ngồi dưới tháp. Mời bánh, ông hỏi ai làm.'],
    ['Thợ đóng hòm', 'Mỏ muối số bốn đóng đã lâu. Người đi qua vẫn nghe goòng chạy, đúng giờ đổi ca.'],
  ],
  hope: [
    ['Thợ đóng hòm', 'Có người mang ván tàu về bán. Gỗ tốt, tôi trả lại. Trên ván có vết móng tay.'],
    ['Lính gác tường', 'Hồi đó cha tôi cũng đi ra cảng một đêm. Về, ông rửa tay rất lâu.'],
  ],
  vorr: [
    ['Lính gác tường', 'Đứng trên tường nghe được chuông tàu. Tôi báo lên, ai cũng bảo tôi nghe nhầm.'],
    ['Bà hàng nến', 'Có mấy nhà đem đuốc cũ ra đốt bỏ. Tôi không hỏi đuốc ấy từ năm nào.'],
  ],
  shoe: [
    ['Cô hàng bánh', 'Trẻ con dạo này chơi trò xếp hàng. Đứa nào đứng cuối thì thua.'],
    ['Người gánh nước', 'Tôi nhặt được chiếc giày bé tí cạnh giếng. Hóa ra của con bé nhà bên.'],
    ['Bà hàng nến', 'Dì tôi đặt khăn cưới ngoài rừng san hô. Khăn chưa lấy. Nghe nói bà thợ may vẫn giữ, còn đào cả lối sang mỏ muối.'],
  ],
  seat: [
    ['Bà hàng nến', 'Người ta thả đèn giấy xuống suối, ghi tên trên đèn. Đèn nào cũng trôi về bắc.'],
    ['Thợ đóng hòm', 'Bàn tôi đóng xong rồi, bốn ghế. Khách bảo thêm một cái, phòng khi có người về.'],
  ],
  crossing: [
    ['Lính gác tường', 'Có ông già hỏi tôi đứng gác có lạnh không. Tôi quên cả hỏi tên.'],
    ['Cô hàng bánh', 'Sáng nay có người trả tiền ổ bánh từ mùa tuyết. Tôi bảo trả rồi, ông ấy vẫn để lại.'],
  ],
};
// Hết truyện, hoặc chương mới chưa kịp có lời đồn riêng.
const ANY = [
  ['Người gánh nước', 'Hôm nay giếng đông. Người ta đứng nói chuyện, quên cả lấy nước.'],
  ['Cô hàng bánh', 'Bánh ra lò thì ghé. Tôi để phần.'],
  ['Lính gác tường', 'Đêm yên. Tôi ghi vào sổ như thế, và lần này là thật.'],
];

// Lời đồn riêng của mỗi ngả đã chọn, chen vào trước lời đồn của chương.
const TAKEN = {
  keeper: [['Lính gác tường', 'Phố vắng sớm. Hỏi thì ai cũng bảo buồn ngủ, mà cửa sổ nào cũng có người ngồi.'], ['Bà hàng nến', 'Tôi bán hết nến trắng. Người mua không nói để làm gì, tôi cũng không hỏi.']],
  bell: [['Cô hàng bánh', 'Đêm nào quanh giếng cũng đông. Ngủ không được thì ra đó, có người đứng cùng.'], ['Người gánh nước', 'Trẻ con giăng cờ kín phố. Tôi gánh nước phải cúi đầu mà đi.']],
  father: [['Thợ đóng hòm', 'Cái bàn giữa phố là tôi đóng. Dài thế mà tối nào cũng thiếu chỗ.'], ['Lính gác tường', 'Đèn giấy lên trời, tôi đếm được bảy mươi tư. Đếm hai lần.']],
  ferry: [['Người gánh nước', 'Sáng nào giữa phố cũng có vệt nước, từ con đò ra tới cổng.'], ['Bà hàng nến', 'Khách đợi đò lễ phép lắm. Họ đứng tránh sang bên, khỏi làm ai lạnh.']],
};

export const rumorsOf = (chapter, choice, fate) => [...(TAKEN[fate] ?? []), ...(TAKEN[choice] ?? []), ...(RUMORS[chapter] ?? ANY)];
