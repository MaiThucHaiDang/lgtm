import type { Trick } from './types'

export default {
  '01-01': {
    name: 'Nôn tung gói tin', shout: 'Ợ! Ta nhả từng mảnh đấy, ghép lại được thì ghép!', task: 'Mảnh này nằm ở đâu trong gói gửi đi?',
    bins: ['Dòng đầu', 'Header', 'Body'],
    cards: [
      { text: 'POST /api/bookings', code: true, bin: 0, why: 'Method và path đi đầu: làm việc gì, với thứ nào.' },
      { text: 'Content-Type: application/json', code: true, bin: 1, why: 'Đây là nhãn, báo trước ruột thuộc loại gì.' },
      { text: '{ "pitch": 5, "hour": 18 }', code: true, bin: 2, why: 'Đây là ruột: dữ liệu khách muốn gửi.' },
      { text: 'GET /style.css', code: true, bin: 0, why: 'Method GET và path của file cần xin.' },
      { text: 'Host: sanbong.vn', code: true, bin: 1, why: 'Dạng tên, hai chấm, giá trị: một cái nhãn.' },
      { text: '{ "name": "Minh" }', code: true, bin: 2, why: 'JSON khách gửi nằm sau dòng trống.' },
      { text: 'DELETE /api/bookings/7', code: true, bin: 0, why: 'Server nhìn method và path để chọn route.' },
      { text: 'Accept: text/html', code: true, bin: 1, why: 'Nhãn báo bên gửi muốn nhận loại nào.' },
    ],
  },
  '01-02': {
    name: 'Sâu giả hàng xóm', shout: 'Nhà nào cũng giống nhà nào! Đố ngươi nhận ra nhà mình!', task: 'Bạn đang ở http://localhost:5173. Địa chỉ này cùng origin không?',
    bins: ['Cùng origin', 'Khác origin'],
    cards: [
      { text: 'http://localhost:5173/san?gio=18', code: true, bin: 0, why: 'Path và query không tính vào origin.' },
      { text: 'http://localhost:3001/api/bookings', code: true, bin: 1, why: 'Cổng 3001 khác cổng 5173.' },
      { text: 'https://localhost:5173/', code: true, bin: 1, why: 'https khác http, lệch ngay đốt đầu.' },
      { text: 'http://localhost:5173/#lien-he', code: true, bin: 0, why: 'Phần sau dấu # không tính vào origin.' },
      { text: 'http://127.0.0.1:5173/', code: true, bin: 1, why: 'Trình duyệt so chữ của host, hai chữ này khác nhau.' },
      { text: 'http://localhost:5173/api/bookings', code: true, bin: 0, why: 'Ba đốt đầu y hệt, chỉ path đổi.' },
      { text: 'http://sanbong.vn:5173/', code: true, bin: 1, why: 'Cổng giống nhau nhưng host khác: sanbong.vn không phải localhost.' },
      { text: 'http://localhost/', code: true, bin: 1, why: 'Không ghi cổng thì http dùng cổng 80.' },
    ],
  },
  '01-03': {
    name: 'Mưa con dấu', shout: 'Đóng 200 hết cho nhanh! Ngươi rảnh thì ngồi đóng lại đi!', task: 'Chuyện này phải đóng dấu nhóm nào?',
    bins: ['2xx', '4xx', '5xx'],
    cards: [
      { text: 'Đặt sân xong, gửi về lượt vừa tạo', bin: 0, why: 'Việc đã làm trọn, không ai phải sửa gì.' },
      { text: 'Form gửi lên thiếu số điện thoại', bin: 1, why: 'Bên gửi phải điền thêm rồi gửi lại.' },
      { text: 'Database sập giữa chừng', bin: 2, why: 'Request không có lỗi, server phải tự sửa.' },
      { text: 'Hỏi sân số 999, không có sân đó', bin: 1, why: 'Bên gọi hỏi sai số, gửi lại vẫn hỏng.' },
      { text: 'Code server gọi nhầm tên biến nên văng lỗi', bin: 2, why: 'Lỗi trong code server, khách sửa không được.' },
      { text: 'Huỷ sân xong, không còn gì để gửi về', bin: 0, why: 'Việc khách nhờ đã xong, không có ruột cũng không sao.' },
      { text: 'Ngày đặt sân ghi là "abc"', bin: 1, why: 'Dữ liệu gửi lên sai, bên gửi phải sửa.' },
      { text: 'Ổ đĩa server đầy, không ghi được', bin: 2, why: 'Khách gửi đúng, chỗ hỏng nằm ở máy server.' },
    ],
  },
  '01-04': {
    name: 'Curl đi cửa sau', shout: 'Ta gửi thẳng bằng curl! Khiên nào của ngươi cản nổi ta?', task: 'Kẻ gửi bằng curl có đi vòng qua được chỗ chặn này không?',
    bins: ['Đi vòng được', 'Chặn thật'],
    cards: [
      { text: '<input name="phone" required>', code: true, bin: 0, why: 'required chỉ chạy trong trình duyệt, curl không mở form.' },
      { text: 'Server thấy thiếu số điện thoại thì trả 400', bin: 1, why: 'Request nào cũng phải qua server.' },
      { text: '<button disabled>Đặt sân</button>', code: true, bin: 0, why: 'curl không cần bấm nút.' },
      { text: '<input type="number" max="3">', code: true, bin: 0, why: 'Số 99 vẫn gõ thẳng vào gói tin được.' },
      { text: 'Server chỉ nhận giờ từ 1 đến 3, khác thì 400', bin: 1, why: 'Luật nằm ở nơi mọi gói tin đều đi qua.' },
      { text: 'Code trong trang kiểm số giờ rồi mới gửi', bin: 0, why: 'Không mở trang thì code đó không chạy.' },
      { text: 'Route kiểm từng ô của req.body trước khi ghi', bin: 1, why: 'Kiểm ngay trên gói tin server nhận được.' },
      { text: '<input pattern="[0-9]{10}">', code: true, bin: 0, why: 'pattern là luật của form, server không thấy form.' },
    ],
  },
} satisfies Record<string, Trick>
