/** Huy chương thành tích: mỗi cái ba bậc đồng, bạc, vàng. `goals` là số cần đạt của từng bậc, tính từ bản lưu ở `save/medals.ts`. */
export interface Feat {
  id: 'worlds' | 'wins' | 'learn' | 'perfect' | 'hard' | 'combo' | 'streak' | 'memory' | 'climb' | 'exam' | 'critique' | 'trip' | 'chest' | 'rank' | 'suit' | 'coins'
  name: string
  say: string
  goals: readonly [number, number, number]
  /** Điều kiện của một bậc, đọc thành câu. */
  need: (n: number) => string
  color: string
  /** Vẽ trong ô 24 × 24, nét. Mặt huy chương đúc từ đây: đổi icon thì chạy lại tools/art/medals.ts. */
  icon: string
}

export const FEATS: readonly Feat[] = [
  { id: 'worlds', name: 'Người Vẽ Bản Đồ', say: 'Đi tới đâu, bug chạy tới đó.', goals: [1, 6, 17], need: (n) => `Hạ hết boss của ${n} màn lớn`, color: '#3cf2b0', icon: 'M9 5L3 7V19L9 17L15 19L21 17V5L15 7ZM9 5V17M15 7V19' },
  { id: 'wins', name: 'Thợ Săn Boss', say: 'Boss mới nghe tên bạn đã xin nghỉ phép.', goals: [10, 40, 100], need: (n) => `Hạ ${n} boss khác nhau`, color: '#ff4d6d', icon: 'M5 3L16 14M19 3L8 14M13.5 16.5L18.5 11.5M10.5 16.5L5.5 11.5M16 14L20 19M8 14L4 19' },
  { id: 'learn', name: 'Mọt Sách Mạng', say: 'Truyện nào cũng đọc tới trang cuối.', goals: [5, 30, 80], need: (n) => `Học xong ${n} màn`, color: '#6fa8ff', icon: 'M3 5C7 4 10 5 12 7C14 5 17 4 21 5V18C17 17 14 18 12 20C10 18 7 17 3 18ZM12 7V20' },
  { id: 'perfect', name: 'Không Tì Vết', say: 'Đúng, nhanh, và không cần nhìn bài.', goals: [5, 25, 70], need: (n) => `Có ${n} màn đủ 3 sao`, color: '#ffc857', icon: 'M12 3L14.7 9L21 9.7L16.3 14L17.6 20.4L12 17.2L6.4 20.4L7.7 14L3 9.7L9.3 9Z' },
  { id: 'hard', name: 'Gan Lì', say: 'Chế độ Khó mà bạn tưởng chế độ Thường.', goals: [1, 10, 40], need: (n) => `Hạ ${n} boss ở chế độ Khó`, color: '#ff8a5c', icon: 'M12 3C17 3 20 6.5 20 11C20 13.6 18.6 15.4 17 16.4V20H7V16.4C5.4 15.4 4 13.6 4 11C4 6.5 7 3 12 3ZM9 10V11.5M15 10V11.5M10.5 20V17M13.5 20V17' },
  { id: 'combo', name: 'Tay Không Ngừng', say: 'Đúng liền một mạch, boss chưa kịp thở.', goals: [8, 15, 25], need: (n) => `Đúng ${n} câu liền trong một trận`, color: '#c79bff', icon: 'M13 2L5 14H11L10 22L19 9H13Z' },
  { id: 'streak', name: 'Lửa Không Tắt', say: 'Mỗi ngày một chút, lửa cháy cả tháng.', goals: [3, 7, 30], need: (n) => `Giữ chuỗi ${n} ngày`, color: '#ff7a2b', icon: 'M12 2C13 7 19 9 19 15A7 7 0 0 1 5 15C5 12 7 10.5 8 8C9 10 10 10.6 11 11C12 8 11 5 12 2Z' },
  { id: 'memory', name: 'Trí Nhớ Voi', say: 'Hỏi lại lúc nào cũng nhớ.', goals: [10, 60, 180], need: (n) => `Nhớ chắc ${n} khái niệm`, color: '#ff7bd5', icon: 'M12 5A4 4 0 0 0 5 8A4 4 0 0 0 5 15A4 4 0 0 0 12 19ZM12 5A4 4 0 0 1 19 8A4 4 0 0 1 19 15A4 4 0 0 1 12 19ZM8.5 11H9M15 11H15.5' },
  { id: 'climb', name: 'Cú Đêm', say: 'Đỉnh tháp gió mát, chỉ có bạn và boss.', goals: [5, 12, 25], need: (n) => `Leo tới tầng ${n} Tháp Đêm`, color: '#9d8cff', icon: 'M7 21V9L12 3L17 9V21M4 21H20M10 21V17H14V21M10 11H14' },
  { id: 'exam', name: 'Thủ Khoa', say: 'Nộp bài xong là đi ăn mừng luôn.', goals: [5, 7, 9], need: (n) => `Được ${n} điểm ở Đề thi thử`, color: '#4fe3d0', icon: 'M12 5L22 10L12 15L2 10ZM6 12.5V17C9 19.5 15 19.5 18 17V12.5M22 10V16' },
  { id: 'critique', name: 'Mắt Cú Vọ', say: 'Yêu cầu hở chỗ nào là thấy chỗ đó.', goals: [1, 4, 8], need: (n) => `Xử ${n} đề ở Phòng Phản Biện`, color: '#ffb35c', icon: 'M10 4A6 6 0 1 1 9.9 4ZM14.5 14.5L21 21M7.5 10H12.5' },
  { id: 'trip', name: 'Người Đưa Thư', say: 'Request đi đâu về đâu, bạn thuộc đường.', goals: [1, 2, 4], need: (n) => `Đi xong ${n} chuyến ở Đường Thư`, color: '#7fe08a', icon: 'M3 6H21V18H3ZM3 6L12 13L21 6' },
  { id: 'chest', name: 'Thợ Mở Rương', say: 'Nhiệm vụ nào cũng làm tới bậc cuối.', goals: [1, 7, 30], need: (n) => `Mở ${n} rương nhiệm vụ`, color: '#e0a04c', icon: 'M4 11H20V20H4ZM4 11A8 6 0 0 1 20 11M10 10H14V15H10Z' },
  { id: 'rank', name: 'Hái Sao', say: 'Tiền không mua được hạnh phúc, nhưng mua được sao.', goals: [3, 14, 38], need: (n) => `Có ${n} sao hạng`, color: '#c9d4ea', icon: 'M8 4H16V11A4 4 0 0 1 8 11ZM8 6H4V8A4 4 0 0 0 8 11M16 6H20V8A4 4 0 0 1 16 11M12 15V20M8 20H16' },
  { id: 'suit', name: 'Sành Điệu', say: 'Đánh boss cũng phải mặc cho đẹp.', goals: [1, 4, 7], need: (n) => `Có ${n} bộ trang phục`, color: '#ff9ec4', icon: 'M9 4L4 7L2 12L6 13V20H18V13L22 12L20 7L15 4C14 6.5 10 6.5 9 4Z' },
  { id: 'coins', name: 'Túi Rủng Rỉnh', say: 'Đi tới đâu kêu leng keng tới đó.', goals: [500, 5000, 20000], need: (n) => `Kiếm được tổng cộng ${n.toLocaleString('vi-VN')} xu`, color: '#ffe08a', icon: 'M12 3A9 9 0 1 1 11.9 3ZM9 8.5L6 12L9 15.5M15 8.5L18 12L15 15.5' },
]
