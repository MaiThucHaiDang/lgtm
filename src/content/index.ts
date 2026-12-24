import type { Level, World } from './schema'
import w01 from './worlds/w01/world'
import w02 from './worlds/w02/world'
import w03 from './worlds/w03/world'
import w04 from './worlds/w04/world'
import w05 from './worlds/w05/world'
import w06 from './worlds/w06/world'
import w07 from './worlds/w07/world'
import w08 from './worlds/w08/world'
import w09 from './worlds/w09/world'
import w10 from './worlds/w10/world'
import w11 from './worlds/w11/world'
import w12 from './worlds/w12/world'
import w13 from './worlds/w13/world'
import w14 from './worlds/w14/world'
import w15 from './worlds/w15/world'
import w16 from './worlds/w16/world'
import w17 from './worlds/w17/world'

export interface LevelEntry {
  id: string
  world: string
  title: string
  rig: Level['boss']['rig']
  load: () => Promise<Level>
}

export const worlds: World[] = [w01, w02, w03, w04, w05, w06, w07, w08, w09, w10, w11, w12, w13, w14, w15, w16, w17]

/** Danh mục nhẹ để vẽ bản đồ. Nội dung từng màn chỉ tải khi người chơi bước vào. */
export const catalog: LevelEntry[] = [
  { id: '09-02', world: 'w09', title: 'Rết Ống Dẫn', rig: 'centipede', load: async () => (await import('./worlds/w09/09-02')).default },
  { id: '11-02', world: 'w11', title: 'Đỉa SQL', rig: 'leech', load: async () => (await import('./worlds/w11/11-02')).default },
  { id: '13-05', world: 'w13', title: 'Nhân Sư Ba Cửa', rig: 'sphinx', load: async () => (await import('./worlds/w13/13-05')).default },
  { id: '09-03', world: 'w09', title: 'Con Buôn Một Đồng', rig: 'merchant', load: async () => (await import('./worlds/w09/09-03')).default },
  { id: '09-05', world: 'w09', title: 'Lính Gác Ngủ Quên', rig: 'knight', load: async () => (await import('./worlds/w09/09-05')).default },
  { id: '09-06', world: 'w09', title: 'Chìa Khoá Dự Phòng', rig: 'keymaster', load: async () => (await import('./worlds/w09/09-06')).default },
  { id: '11-06', world: 'w11', title: 'Bạch Tuộc Kết Nối', rig: 'octopus', load: async () => (await import('./worlds/w11/11-06')).default },
  { id: '11-07', world: 'w11', title: 'Kẻ Chiếm Sân', rig: 'squatter', load: async () => (await import('./worlds/w11/11-07')).default },
  { id: '13-02', world: 'w13', title: 'Thợ Giả Con Dấu', rig: 'forger', load: async () => (await import('./worlds/w13/13-02')).default },
  { id: '13-04', world: 'w13', title: 'Kẻ Đọc Trộm Sổ', rig: 'thief', load: async () => (await import('./worlds/w13/13-04')).default },
  { id: '13-06', world: 'w13', title: 'Kẻ Đếm Số', rig: 'counter', load: async () => (await import('./worlds/w13/13-06')).default },
  { id: '14-01', world: 'w14', title: 'Kẻ Đưa Thư', rig: 'courier', load: async () => (await import('./worlds/w14/14-01')).default },
  { id: '14-03', world: 'w14', title: 'Tiếng Vang Giao Dịch', rig: 'echo', load: async () => (await import('./worlds/w14/14-03')).default },
  { id: '09-01', world: 'w09', title: 'Tháp Pháo REST', rig: 'counter', load: async () => (await import('./worlds/w09/09-01')).default },
  { id: '09-04', world: 'w09', title: 'Kẻ Chép Nguyên Xi', rig: 'scribe', load: async () => (await import('./worlds/w09/09-04')).default },
  { id: '09-07', world: 'w09', title: 'Khối Băng Một Luồng', rig: 'ice', load: async () => (await import('./worlds/w09/09-07')).default },
  { id: '11-01', world: 'w11', title: 'Thợ Mỏ Khoá', rig: 'keymaster', load: async () => (await import('./worlds/w11/11-01')).default },
  { id: '11-03', world: 'w11', title: 'Đàn Dơi Vô Trật Tự', rig: 'bat', load: async () => (await import('./worlds/w11/11-03')).default },
  { id: '11-04', world: 'w11', title: 'Kẻ Xếp Hàng Gian', rig: 'thief', load: async () => (await import('./worlds/w11/11-04')).default },
  { id: '11-05', world: 'w11', title: 'Thủ Thư Vô Tận', rig: 'courier', load: async () => (await import('./worlds/w11/11-05')).default },
  { id: '11-08', world: 'w11', title: 'Người Gieo Hạt Đôi', rig: 'squatter', load: async () => (await import('./worlds/w11/11-08')).default },
  { id: '11-09', world: 'w11', title: 'Chuông Bảy Tiếng', rig: 'clock', load: async () => (await import('./worlds/w11/11-09')).default },
  { id: '13-01', world: 'w13', title: 'Người Gác Đãng Trí', rig: 'knight', load: async () => (await import('./worlds/w13/13-01')).default },
  { id: '13-03', world: 'w13', title: 'Bóng Ma Hết Hạn', rig: 'ghost', load: async () => (await import('./worlds/w13/13-03')).default },
  { id: '13-07', world: 'w13', title: 'Kẻ Tự Phong', rig: 'king', load: async () => (await import('./worlds/w13/13-07')).default },
  { id: '13-08', world: 'w13', title: 'Đại Sứ Ba Phần', rig: 'courier', load: async () => (await import('./worlds/w13/13-08')).default },
  { id: '13-09', world: 'w13', title: 'Phiên Chết', rig: 'knight', load: async () => (await import('./worlds/w13/13-09')).default },
  { id: '14-02', world: 'w14', title: 'Kế Toán Gian', rig: 'counter', load: async () => (await import('./worlds/w14/14-02')).default },
  { id: '14-04', world: 'w14', title: 'Kẻ Đổi Số', rig: 'merchant', load: async () => (await import('./worlds/w14/14-04')).default },
  { id: '10-01', world: 'w10', title: 'Đèn Đỏ Vô Nghĩa', rig: 'lamp', load: async () => (await import('./worlds/w10/10-01')).default },
  { id: '10-02', world: 'w10', title: 'Kẻ Luôn Từ Chối', rig: 'knight', load: async () => (await import('./worlds/w10/10-02')).default },
  { id: '10-03', world: 'w10', title: 'Ảo Giác Xanh', rig: 'thief', load: async () => (await import('./worlds/w10/10-03')).default },
  { id: '10-04', world: 'w10', title: 'Kẻ Nới Thước', rig: 'tailor', load: async () => (await import('./worlds/w10/10-04')).default },
  { id: '12-01', world: 'w12', title: 'Rương Khai Man', rig: 'mimic', load: async () => (await import('./worlds/w12/12-01')).default },
  { id: '12-02', world: 'w12', title: 'Kẻ Nhồi Kho', rig: 'octopus', load: async () => (await import('./worlds/w12/12-02')).default },
  { id: '12-03', world: 'w12', title: 'Kho Hai Ngả', rig: 'keymaster', load: async () => (await import('./worlds/w12/12-03')).default },
  { id: '01-01', world: 'w01', title: 'Slime Gói Tin', rig: 'leech', load: async () => (await import('./worlds/w01/01-01')).default },
  { id: '01-02', world: 'w01', title: 'Sâu Địa Chỉ', rig: 'centipede', load: async () => (await import('./worlds/w01/01-02')).default },
  { id: '01-03', world: 'w01', title: 'Nhân Sư Trạng Thái', rig: 'sphinx', load: async () => (await import('./worlds/w01/01-03')).default },
  { id: '01-04', world: 'w01', title: 'Kẻ Giả Trình Duyệt', rig: 'thief', load: async () => (await import('./worlds/w01/01-04')).default },
  { id: '02-01', world: 'w02', title: 'Rồng Thời Gian', rig: 'echo', load: async () => (await import('./worlds/w02/02-01')).default },
  { id: '02-02', world: 'w02', title: 'Nhện Phụ Thuộc', rig: 'octopus', load: async () => (await import('./worlds/w02/02-02')).default },
  { id: '02-03', world: 'w02', title: 'Golem Giỏ Hàng', rig: 'squatter', load: async () => (await import('./worlds/w02/02-03')).default },
  { id: '02-04', world: 'w02', title: 'Tắc Kè Cú Pháp', rig: 'octopus', load: async () => (await import('./worlds/w02/02-04')).default },
  { id: '02-05', world: 'w02', title: 'Sương Mù Mơ Hồ', rig: 'ghost', load: async () => (await import('./worlds/w02/02-05')).default },
  { id: '02-06', world: 'w02', title: 'Cửa Ải Năm Tầng', rig: 'knight', load: async () => (await import('./worlds/w02/02-06')).default },
  { id: '02-07', world: 'w02', title: 'Bản Sao Tự Tin', rig: 'king', load: async () => (await import('./worlds/w02/02-07')).default },
  { id: '03-01', world: 'w03', title: 'Kiến Trúc Sư Mù', rig: 'tailor', load: async () => (await import('./worlds/w03/03-01')).default },
  { id: '03-02', world: 'w03', title: 'Song Kiếm Flex & Grid', rig: 'knight', load: async () => (await import('./worlds/w03/03-02')).default },
  { id: '03-03', world: 'w03', title: 'Mực Co Giãn', rig: 'tailor', load: async () => (await import('./worlds/w03/03-03')).default },
  { id: '03-04', world: 'w03', title: 'Khổng Lồ 1200px', rig: 'squatter', load: async () => (await import('./worlds/w03/03-04')).default },
  { id: '04-01', world: 'w04', title: 'Quái Div Vô Danh', rig: 'bat', load: async () => (await import('./worlds/w04/04-01')).default },
  { id: '04-02', world: 'w04', title: 'Nút Giả', rig: 'merchant', load: async () => (await import('./worlds/w04/04-02')).default },
  { id: '04-03', world: 'w04', title: 'Tam Quỷ Ép Kiểu', rig: 'counter', load: async () => (await import('./worlds/w04/04-03')).default },
  { id: '04-04', world: 'w04', title: 'Bóng Ma Null', rig: 'ghost', load: async () => (await import('./worlds/w04/04-04')).default },
  { id: '04-05', world: 'w04', title: 'Bầy Bong Bóng', rig: 'bat', load: async () => (await import('./worlds/w04/04-05')).default },
  { id: '04-06', world: 'w04', title: 'Medusa XSS', rig: 'leech', load: async () => (await import('./worlds/w04/04-06')).default },
  { id: '05-01', world: 'w05', title: 'Rùa Await', rig: 'clock', load: async () => (await import('./worlds/w05/05-01')).default },
  { id: '05-02', world: 'w05', title: 'Sứ Giả Vô Tâm', rig: 'courier', load: async () => (await import('./worlds/w05/05-02')).default },
  { id: '05-03', world: 'w05', title: 'Tứ Diện', rig: 'sphinx', load: async () => (await import('./worlds/w05/05-03')).default },
  { id: '05-04', world: 'w05', title: 'Song Sinh CSR/SSR', rig: 'ice', load: async () => (await import('./worlds/w05/05-04')).default },
  { id: '05-05', world: 'w05', title: 'Ảo Ảnh Ba Phiên Bản', rig: 'ghost', load: async () => (await import('./worlds/w05/05-05')).default },
  { id: '06-01', world: 'w06', title: 'Búp Bê Lồng Nhau', rig: 'keymaster', load: async () => (await import('./worlds/w06/06-01')).default },
  { id: '06-02', world: 'w06', title: 'Vòng Xoáy Effect', rig: 'lamp', load: async () => (await import('./worlds/w06/06-02')).default },
  { id: '06-03', world: 'w06', title: 'Tượng Bất Biến', rig: 'ice', load: async () => (await import('./worlds/w06/06-03')).default },
  { id: '06-04', world: 'w06', title: 'Quản Gia Lạc Đồ', rig: 'knight', load: async () => (await import('./worlds/w06/06-04')).default },
  { id: '06-05', world: 'w06', title: 'Kẻ Tráo Mặt Nạ', rig: 'thief', load: async () => (await import('./worlds/w06/06-05')).default },
  { id: '06-06', world: 'w06', title: 'Tiếng Vọng Cũ', rig: 'clock', load: async () => (await import('./worlds/w06/06-06')).default },
  { id: '06-07', world: 'w06', title: 'Hydra Im Lặng', rig: 'octopus', load: async () => (await import('./worlds/w06/06-07')).default },
  { id: '07-01', world: 'w07', title: 'Hai Vị Vua', rig: 'merchant', load: async () => (await import('./worlds/w07/07-01')).default },
  { id: '07-02', world: 'w07', title: 'Cơn Lốc Tải Lại', rig: 'centipede', load: async () => (await import('./worlds/w07/07-02')).default },
  { id: '07-03', world: 'w07', title: 'Thần Giữ Cửa Rỗng', rig: 'judge', load: async () => (await import('./worlds/w07/07-03')).default },
  { id: '07-04', world: 'w07', title: 'Phượng Hoàng Mất Trí', rig: 'bat', load: async () => (await import('./worlds/w07/07-04')).default },
  { id: '07-05', world: 'w07', title: 'Song Sinh Bấm Đúp', rig: 'forger', load: async () => (await import('./worlds/w07/07-05')).default },
  { id: '08-01', world: 'w08', title: 'Cánh Cửa Quên Lãng', rig: 'keymaster', load: async () => (await import('./worlds/w08/08-01')).default },
  { id: '08-02', world: 'w08', title: 'Bản Đồ Sống', rig: 'courier', load: async () => (await import('./worlds/w08/08-02')).default },
  { id: '08-03', world: 'w08', title: 'Sứ Thần Bịa Đặt', rig: 'forger', load: async () => (await import('./worlds/w08/08-03')).default },
  { id: '08-04', world: 'w08', title: 'Thước Đo Cong', rig: 'tailor', load: async () => (await import('./worlds/w08/08-04')).default },
  { id: '08-05', world: 'w08', title: 'Cổng Hậu', rig: 'thief', load: async () => (await import('./worlds/w08/08-05')).default },
  { id: '08-06', world: 'w08', title: 'Người Giữ Kho', rig: 'keymaster', load: async () => (await import('./worlds/w08/08-06')).default },
  { id: '08-07', world: 'w08', title: 'Người Gác Cổng Giả', rig: 'knight', load: async () => (await import('./worlds/w08/08-07')).default },
  { id: '09-08', world: 'w09', title: 'Lõi Phản Ứng', rig: 'centipede', load: async () => (await import('./worlds/w09/09-08')).default },
  { id: '10-05', world: 'w10', title: 'Vua Xanh Giả', rig: 'king', load: async () => (await import('./worlds/w10/10-05')).default },
  { id: '11-10', world: 'w11', title: 'Leviathan', rig: 'octopus', load: async () => (await import('./worlds/w11/11-10')).default },
  { id: '12-04', world: 'w12', title: 'Mimic Chúa', rig: 'mimic', load: async () => (await import('./worlds/w12/12-04')).default },
  { id: '13-10', world: 'w13', title: 'Ngũ Đại Lỗ Hổng', rig: 'sphinx', load: async () => (await import('./worlds/w13/13-10')).default },
  { id: '15-01', world: 'w15', title: 'Mê Lộ Đăng Nhập', rig: 'keymaster', load: async () => (await import('./worlds/w15/15-01')).default },
  { id: '15-02', world: 'w15', title: 'Mê Lộ Đặt Sân', rig: 'squatter', load: async () => (await import('./worlds/w15/15-02')).default },
  { id: '15-03', world: 'w15', title: 'Quan Toà Spec', rig: 'judge', load: async () => (await import('./worlds/w15/15-03')).default },
  { id: '15-04', world: 'w15', title: 'Kiến Trúc Sư Trưởng', rig: 'squatter', load: async () => (await import('./worlds/w15/15-04')).default },
  { id: '15-05', world: 'w15', title: 'Người Kể Chuyện Commit', rig: 'scribe', load: async () => (await import('./worlds/w15/15-05')).default },
  { id: '15-06', world: 'w15', title: 'Vị Giám Khảo', rig: 'judge', load: async () => (await import('./worlds/w15/15-06')).default },
  { id: '16-01', world: 'w16', title: 'Kẻ Nhảy Cóc', rig: 'squatter', load: async () => (await import('./worlds/w16/16-01')).default },
  { id: '16-02', world: 'w16', title: 'Thẻ Của Người Đã Nghỉ', rig: 'ghost', load: async () => (await import('./worlds/w16/16-02')).default },
  { id: '16-03', world: 'w16', title: 'Người Đưa Thư Một Cửa', rig: 'courier', load: async () => (await import('./worlds/w16/16-03')).default },
  { id: '16-04', world: 'w16', title: 'Khuôn Đúc Ba Mặt', rig: 'tailor', load: async () => (await import('./worlds/w16/16-04')).default },
  { id: '16-05', world: 'w16', title: 'Bưu Cục Câm', rig: 'echo', load: async () => (await import('./worlds/w16/16-05')).default },
  { id: '16-06', world: 'w16', title: 'Hai Quan Toà', rig: 'judge', load: async () => (await import('./worlds/w16/16-06')).default },
  // { id: '17-01', world: 'w17', title: 'Kẻ Nuốt Undefined', rig: 'leech', load: async () => (await import('./worlds/w17/17-01')).default },
  // { id: '17-02', world: 'w17', title: 'Bà Đồng Stack Trace', rig: 'scribe', load: async () => (await import('./worlds/w17/17-02')).default },
  // { id: '17-03', world: 'w17', title: 'Còi Báo Động', rig: 'echo', load: async () => (await import('./worlds/w17/17-03')).default },
]

export const worldById = (id: string) => worlds.find((w) => w.id === id)!
