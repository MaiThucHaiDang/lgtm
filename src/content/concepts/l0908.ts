import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'express.whole-line',
    title: 'Cả dây chuyền: mỗi trạm một việc',
    like: 'Lá thư đi qua cả nhà máy: soi vòng tay, mở phong bì, đọc xem viết có đúng không, làm việc, rồi trả lời. Đúng trạm, đúng lượt.',
    what: 'Một request sống sót khi qua đủ: gác, đọc body, kiểm dữ liệu, làm việc, trả lời. Hai chốt 404 và lỗi đứng chờ phía sau.',
    why: 'Từng trạm viết đúng mà đứng sai lượt thì app vẫn hỏng. Thư xấu lọt tới đâu là do trạm trước đó bỏ sót.',
    smell: 'Thư bình thường thì chạy tốt. Gửi thư rách, thư lạ hay thư không có vòng tay thì ra 500 hoặc trang HTML.',
    test: 'Bắn năm lá thư: thư tốt, thư không vòng tay, thư rách, thư lạc, và thư tới lúc database sập.',
    art: 'pipeline',
    taughtIn: '09-08',
    needs: ['express.pipeline', 'express.guard-on-route', 'crud.check-then-save'],
    source: ['S09 §12', 'S10 §13', '§6'],
  },
  {
    id: 'express.one-error-shape',
    title: 'Lỗi nào cũng một dạng, không lộ ruột',
    like: 'Quầy từ chối ai cũng dùng một mẫu giấy: một con số và một câu dễ hiểu. Bản vẽ máy móc thì cất trong phòng thợ.',
    what: 'Mọi lỗi đều có mã đúng và cùng một dạng JSON. Stack trace chỉ nằm trong log, không bao giờ gửi cho client.',
    why: 'App của khách chỉ cần đọc một kiểu lỗi. Còn stack trace chỉ cho kẻ xấu biết file nào, dòng nào, thư viện nào.',
    smell: 'Có chỗ trả HTML, có chỗ trả chữ trơn, có chỗ gửi err.message hay err.stack ra ngoài.',
    test: 'Gửi body rách và đường dẫn lạ: phải nhận JSON đúng dạng, và không thấy tên file nào.',
    art: 'tail',
    taughtIn: '09-08',
    needs: ['express.last-two', 'http.status-groups'],
    source: ['S09 §11', 'S09 §12', 'S09 §13', '§6'],
  },
])
