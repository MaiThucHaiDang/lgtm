import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'express.answer-or-next',
    title: 'Mỗi ngả một câu: đáp hoặc next()',
    like: 'Ai tới cổng, chú gác cũng phải nói một trong hai câu: “Dừng lại!” hoặc “Mời vào!”. Chú ngủ gật, chẳng nói gì, thì khách đứng chờ mãi.',
    what: 'Đi theo ngả if nào trong middleware cũng phải tới một trong hai: gửi trả lời bằng res, hoặc gọi next().',
    why: 'Express không tự đoán. Không ai trả lời, không ai gọi next(), thì request treo cho tới khi client bỏ cuộc.',
    smell: 'Trang quay mãi, không có mã lỗi nào, log cũng không báo gì.',
    test: 'Gọi route hai lần, có token và không token: lần nào cũng phải nhận được trả lời.',
    art: 'gatekeeper',
    taughtIn: '09-05',
    needs: ['express.pipeline'],
    source: ['S10 §11', 'S10 §13', '§6'],
  },
  {
    id: 'express.return-after-answer',
    title: 'Trả lời xong thì return',
    like: 'Hô “Dừng lại!” rồi thì chú gác phải thôi ngay. Nếu chú lỡ miệng nói tiếp “Mời vào!” thì kẻ lạ vẫn lọt qua cổng.',
    what: 'res gửi thư trả lời nhưng không dừng hàm. Phải có return ngay lúc đó, nếu không các dòng dưới vẫn chạy.',
    why: 'Khách thấy 401 mà việc xoá vẫn xảy ra. Hoặc code trả lời lần hai và log báo Cannot set headers after they are sent.',
    smell: 'Trong if có res.status(…) mà không có return, và bên dưới còn next() hay việc khác.',
    test: 'Gọi DELETE không token: phải nhận 401, rồi xem lại dữ liệu vẫn còn nguyên.',
    art: 'shield',
    taughtIn: '09-05',
    needs: ['express.answer-or-next'],
    source: ['S10 §13'],
  },
])
