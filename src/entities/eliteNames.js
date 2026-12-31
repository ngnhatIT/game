// Tên tinh anh: người của vùng ấy, kèm biệt danh theo phụ tố đầu tiên. Biệt danh phải tự nói ra mánh của nó.
const FOLK = {
  wild: ['Bác Tiều Hob', 'Mụ Bán Than', 'Cu Lì', 'Lão Đánh Bẫy', 'Chị Cả Wenna', 'Thằng Chăn Dê', 'Ông Gác Cầu', 'Cô Hái Nấm', 'Anh Thợ Cưa', 'Bà Góa Marl', 'Lão Say Tobin', 'Cậu Đưa Thư', 'Ông Mổ Lợn', 'Dì Út Elsa'],
  swamp: ['Ông Thả Lờ', 'Mụ Bắt Đỉa', 'Thằng Còi', 'Cô Cắt Sậy', 'Lão Chống Sào', 'Bà Nấu Lươn', 'Cậu Mò Ốc', 'Anh Vớt Củi', 'Chị Gỡ Lưới', 'Ông Câu Đêm', 'Bé Bùn', 'Lão Đan Rọ', 'Mụ Phơi Rêu', 'Bà Nhuộm Chàm'],
  ash: ['Bễ Cả', 'Lão Xúc Than', 'Thằng Kéo Bễ', 'Ông Đổ Khuôn', 'Cai Rorik', 'Anh Quai Búa', 'Mụ Sàng Tro', 'Chú Nhặt Xỉ', 'Bác Nung Vôi', 'Cô Gánh Nước', 'Lão Mài Dao', 'Phu Xe Goi', 'Ông Canh Lửa', 'Thằng Muội'],
  abbey: ['Sơ Agnes', 'Thầy Chép Kinh', 'Sơ Coi Bếp', 'Cha Edric', 'Chú Tiểu Pim', 'Sơ Khâu Liệm', 'Thầy Giữ Nến', 'Bà Quét Sân', 'Sơ Maud', 'Thầy Nhổ Răng', 'Ông Kéo Đàn', 'Sơ Gác Cổng', 'Thầy Trồng Nho', 'Sơ Ít Nói'],
  frost: ['Bác Dắt Lừa', 'Cô Đốt Lửa', 'Lão Dò Đường', 'Anh Vác Cọc', 'Mẹ Bế Con', 'Thầy Lang Orm', 'Chị Đan Găng', 'Ông Kéo Xe Trượt', 'Cậu Thổi Tù Và', 'Lính Gác Đèo', 'Bà Chia Bánh', 'Người Áo Mỏng', 'Chú Rể Sten', 'Lão Đếm Bước'],
  crypt: ['Đội Trưởng Varn', 'Lính Già Osk', 'Kẻ Đóng Hòm', 'Ông Khắc Bia', 'Phu Đòn Rames', 'Bà Khóc Mướn', 'Tử Tước Aldous', 'Người Lấp Huyệt', 'Lính Kèn Joss', 'Ông Coi Sổ Tang', 'Hầu Cận Thứ Ba', 'Kẻ Cạy Mộ', 'Bà Thắp Nhang', 'Thợ Đá Culm'],
  salt: ['Chú Cào Muối', 'Mụ Khát', 'Lão Phơi Ruộng', 'Anh Xúc Gò', 'Cô Trùm Khăn', 'Ông Nứt Môi', 'Bà Ướp Cá', 'Thằng Gánh Nước', 'Lão Coi Kho', 'Chị Đi Chân Đất', 'Ông Lái Buôn', 'Cậu Liếm Đá', 'Bác Đẩy Xe', 'Người Quên Mũ'],
  harbor: ['Thủy Thủ Bram', 'Lão Vá Buồm', 'Cô Bán Cá', 'Anh Thắt Nút', 'Đầu Bếp Tàu', 'Cai Bến Morrow', 'Thằng Trốn Vé', 'Ông Kéo Neo', 'Bà Khách Mũ Xanh', 'Hoa Tiêu Lune', 'Phu Khoang Đáy', 'Lính Đếm Người', 'Cậu Say Sóng', 'Ông Trét Thuyền'],
  coral: ['Người Đứng Thứ Chín', 'Cô Cầm Va Li', 'Ông Hỏi Giờ', 'Bà Giữ Chỗ', 'Anh Đứng Hộ', 'Chị Bế Gối', 'Lão Ngủ Đứng', 'Cậu Chen Hàng', 'Người Không Xu', 'Bà Gói Cơm', 'Ông Mang Lồng Chim', 'Cô Viết Thư', 'Đôi Giày Lẻ', 'Người Quay Lưng'],
  mill: ['Lão Đập Lúa', 'Cô Bó Rạ', 'Thằng Đuổi Quạ', 'Ông Mài Hái', 'Bà Sàng Thóc', 'Chú Đánh Xe Bò', 'Mụ Mót Lúa', 'Anh Vác Bao', 'Bé Coi Trâu', 'Ông Vá Cánh Cối', 'Chị Giần Cám', 'Bác Đếm Thúng', 'Cậu Leo Đụn', 'Người Ngủ Kho'],
  mine: ['Thợ Cuốc Lem', 'Anh Đẩy Goòng', 'Lão Giữ Đèn', 'Cậu Bấm Chuông', 'Ông Chống Lò', 'Thằng Dắt Ngựa Mù', 'Thợ Khoan Udo', 'Người Ca Đêm', 'Bác Kéo Trục', 'Chị Nhặt Muối Vụn', 'Phu Cõng Bao', 'Lão Gõ Trần', 'Người Thứ Tư', 'Anh Quên Đèn'],
  bridal: ['Cô Xâu Kim', 'Chị Vắt Sổ', 'Bà Hồ Vải', 'Cô Đính Ngọc', 'Mẹ Cô Dâu', 'Cô Phù Dâu Thừa', 'Người Đo Vai', 'Bà Là Khăn', 'Chú Rể Tới Sớm', 'Cô Thêu Tên', 'Dì Giữ Nhẫn', 'Người Đặt Cọc', 'Cô Thử Lần Ba', 'Bà Nhặt Ghim'],
};
const HOME = { den: 'wild', sunken: 'swamp', foundry: 'ash', ossuary: 'abbey', icehall: 'frost', wreck: 'harbor', ferry: 'coral' };
export const NICKNAMES = {
  swift: ['Chân Nhanh', 'Chạy Trước Gió', 'Không Biết Mệt', 'Vội Về Nhà'],
  burst: ['Sắp Nổ', 'Bụng Đầy Lửa', 'Chết Là Nổ', 'Ôm Mồi Lửa'],
  leech: ['Khát Máu', 'Uống Máu', 'Liếm Vết Thương', 'Răng Đỏ'],
  iron: ['Da Sắt', 'Mình Đồng', 'Chém Không Đứt', 'Mặc Ba Lớp Giáp'],
  ember: ['Giẫm Ra Lửa', 'Chân Than Hồng', 'Gieo Lửa', 'Đất Bỏng'],
  blink: ['Thoắt Ẩn Thoắt Hiện', 'Đứng Sau Lưng', 'Chớp Mắt Là Tới', 'Không Ở Yên'],
  halo: ['Mang Vành Độc', 'Khí Độc Quanh Mình', 'Đừng Lại Gần', 'Thở Ra Khói Xanh'],
  bond: ['Xích Người', 'Không Cho Đi', 'Buộc Dây Xích', 'Níu Chân'],
  rage: ['Càng Đau Càng Dữ', 'Điên Máu', 'Sắp Hóa Dại', 'Chết Không Chịu'],
};

let turn = Math.floor(Math.random() * 997);
/** Tên đi theo vòng nên phải hết cả bảng của vùng mới gặp lại; chỉ lấy một số của `rng`. */
export function eliteName(rng, region, affix) {
  const list = FOLK[HOME[region] ?? region] ?? FOLK.crypt;
  return `${list[(turn++ * 5) % list.length]} ${rng.pick(NICKNAMES[affix])}`;
}
