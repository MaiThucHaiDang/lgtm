import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'data.three-gates',
    title: 'Ba chốt của mọi câu hỏi',
    like: 'Đi lấy đồ trong hầm: tờ lệnh phải do mình viết, mượn đèn thì phải trả, và ghi giờ thì phải nói rõ đồng hồ nhà ai.',
    what: 'Câu truy vấn nào cũng qua ba chốt. Chữ của khách đi trong $1. Client mượn thì trả trong finally. Giờ lưu bằng timestamptz.',
    why: 'Hầm dữ liệu hỏng theo ba kiểu đó nhiều nhất: bị tiêm, cạn kết nối, và lệch giờ.',
    smell: '${…} trong câu lệnh, pool.connect() mà không có finally, cột giờ kiểu timestamp hay text.',
    test: 'Gửi một dấu nháy, gọi mười hai lần mã không có thật, chạy lại test với TZ=Asia/Ho_Chi_Minh.',
    art: 'capsule',
    taughtIn: '11-10',
    needs: ['sql.placeholder', 'pool.release', 'time.moment'],
    source: ['S10 §21', 'S10 §25', 'S10 §27', 'S11 §22'],
  },
  {
    id: 'data.worst-day',
    title: 'Thử vào ngày xấu nhất',
    like: 'Cây cầu đứng vững lúc vắng người thì chưa nói lên gì. Phải thử lúc cả trường cùng đi qua, giữa trời mưa.',
    what: 'Lỗi dữ liệu im lặng khi ít người, ít dòng, đúng múi giờ. Test phải tạo ra ngày xấu: chữ lạ, lượt thứ mười một, máy ở nước khác.',
    why: 'Mười chín test xanh vẫn không thấy pool rò, vì không test nào gọi tới lần thứ mười một.',
    smell: 'Test chỉ có một khách, một request, một múi giờ. Lên máy thật thì treo hoặc lệch bảy tiếng.',
    test: 'Lặp lại đòn đủ nhiều lần, rồi hỏi một câu bình thường: app còn trả lời đúng không?',
    art: 'crest',
    taughtIn: '11-10',
    needs: ['data.three-gates', 'pool.lend'],
    source: ['S10 §21', 'S10 §28'],
  },
])
