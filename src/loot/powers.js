// Biến thể chiêu do đồ Huyền Thoại mở. Con số trong mô tả là hợp đồng với skills.js.
export const POWERS = [
  { id: 'cleave_double', skill: 'cleave', name: 'Vòng Gặt Thứ Hai', desc: 'Quét Hái chém thêm một vòng sau 0,25 giây, rộng hơn 50%, gây 130% sát thương và hất quái ra xa.' },
  { id: 'cleave_pull', skill: 'cleave', name: 'Lưỡi Hái Gọi Hồn', desc: 'Quét Hái hút mọi quái thường trong 8 mét vào sát người ngay trước khi chém. Tinh anh và boss không bị hút.' },
  { id: 'nova_twice', skill: 'nova', name: 'Mộ Địa Dội Âm', desc: 'Tân Tinh Xương nổ lần hai tại chỗ cũ sau 0,8 giây, gây 160% sát thương. Dụ quái vào lại để trúng cả hai.' },
  { id: 'nova_shield', skill: 'nova', name: 'Áo Giáp Hài Cốt', desc: 'Mỗi quái trúng Tân Tinh Xương cho lá chắn xương bằng 5% máu tối đa, cộng dồn tới 40%, tồn tại 6 giây. Lao vào giữa bầy để lấy lá chắn dày.' },
  { id: 'drain_chain', skill: 'drain', name: 'Huyết Mạch Nối Liền', desc: 'Từ mỗi mục tiêu, tia Hút Máu nảy sang một quái chưa bị hút trong 6 mét, rút 60% lượng thường và vẫn hồi máu.' },
  { id: 'drain_burst', skill: 'drain', name: 'Tim Vỡ', desc: 'Khi Hút Máu kết thúc, mỗi mục tiêu nổ máu trong 3 mét, gây 150% sát thương. Mục tiêu chết giữa chừng thì nổ ngay tại chỗ.' },
  { id: 'meteor_split', skill: 'meteor', name: 'Tam Tinh Tận Thế', desc: 'Thiên Thạch tách thành ba khối rơi nối nhau quanh điểm ngắm, mỗi khối gây 380% sát thương trong 3,6 mét, thay cho một khối lớn.' },
  { id: 'meteor_burn', skill: 'meteor', name: 'Đất Cháy Không Tàn', desc: 'Thiên Thạch để lại vùng lửa 5 mét cháy 5 giây, mỗi nửa giây gây 40% sát thương cho kẻ đứng trong. Giữ chân quái trong lửa.' },
];

export const rollPower = (rng) => rng.pick(POWERS).id;
