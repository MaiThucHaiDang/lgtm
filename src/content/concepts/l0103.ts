import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'http.whose-turn',
    title: 'Ai phải sửa?',
    like: 'Phiếu viết sai thì khách viết lại. Quầy bị hỏng thì khách về chờ, viết lại phiếu bao nhiêu lần cũng vô ích.',
    what: '4xx: bên gửi phải sửa request, gửi lại y nguyên thì vẫn hỏng. 5xx: server phải sửa, request không có lỗi, lát nữa thử lại được.',
    why: 'Trả nhầm nhóm thì người sửa đi tìm sai chỗ, và app hiện sai lời khuyên cho khách.',
    smell: 'Thiếu một ô trong form mà nhận 500. Database sập mà nhận 400.',
    test: 'Gửi body thiếu ngày: mong 400. Làm database hỏng rồi gửi body đúng: mong 500.',
    art: 'two-questions',
    taughtIn: '01-03',
    needs: ['http.status-groups'],
    source: ['S09 §6', '§3'],
  },
  {
    id: 'http.redirect',
    title: '3xx: sang chỗ khác',
    like: 'Quầy số 1 treo biển: “Đã dời sang quầy số 5”. Khách tự đi sang quầy số 5 và hỏi lại lần nữa.',
    what: 'Response 3xx chuyển hướng kèm header Location ghi địa chỉ mới. Trình duyệt tự gửi thêm một request tới địa chỉ đó.',
    why: 'Đổi địa chỉ trang mà link cũ vẫn dùng được.',
    smell: 'Trả 200 kèm Location: trình duyệt không đi đâu cả, khách thấy trang trắng.',
    test: 'Mở địa chỉ cũ với tab Network: thấy hai dòng, 302 rồi 200.',
    art: 'tail',
    taughtIn: '01-03',
    needs: ['http.status-groups', 'http.request-response'],
    source: ['§3'],
  },
])
