import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'sql.name-not-value',
    title: '$1 giữ giá trị, không giữ tên cột',
    like: 'Bỏ tờ giấy ghi chữ “giá” vào hộp kính. Robot nhìn thấy một chữ, chứ không hiểu là phải xếp theo giá.',
    what: 'Chỗ trống $1 chỉ nhận giá trị để so sánh. Tên cột, ASC, DESC là một phần của câu lệnh, nên không đi qua $1 được.',
    why: 'Câu lệnh phải cố định trước khi giá trị tới. ORDER BY $1 không báo lỗi, chỉ là không xếp gì cả.',
    smell: 'Có ORDER BY $1 trong code, và danh sách không chịu đổi thứ tự.',
    test: 'Gọi sort=price rồi sort=name: hai danh sách phải có thứ tự khác nhau.',
    art: 'capsule',
    taughtIn: '11-04',
    needs: ['sql.placeholder'],
    source: ['S10 §23', 'S11 §22'],
  },
  {
    id: 'sql.check-first',
    title: 'Kiểm trước, hỏi database sau',
    like: 'So phiếu với thực đơn ngay ở quầy. Món lạ thì từ chối luôn, đừng đem vào bếp cho đầu bếp làm thử.',
    what: 'Kiểm mọi tham số trước câu truy vấn đầu tiên. Sai thì trả 400 và dừng, database không hề hay biết.',
    why: 'Đợi database báo lỗi rồi mới trả 400 là quá muộn: chữ của người lạ đã được chạy rồi.',
    smell: "catch có err.code === '42703' được dùng thay cho việc kiểm tham số.",
    test: 'Gửi sort=nope: phải nhận 400, và số lần hỏi database phải là 0.',
    art: 'gatekeeper',
    taughtIn: '11-04',
    needs: ['sql.allow-list'],
    source: ['S10 §23', 'S10 §25'],
  },
])
