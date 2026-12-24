import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'upload.serve-as-found',
    title: 'Đưa ảnh ra với đúng tấm biển',
    like: 'Tranh treo trong phòng có tấm biển “chỉ để ngắm”, thêm dòng “cấm tự đoán”. Dù ruột tranh có giấu thứ gì, khách cũng chỉ đứng nhìn.',
    what: 'Khi trả ảnh, Content-Type lấy từ loại đã soi được, như image/png, kèm X-Content-Type-Options: nosniff. Không bao giờ trả text/html.',
    why: 'photo.jpg có thể là trang web. Nếu server đưa nó ra như trang web, script của kẻ lạ chạy ngay trên trang của mình.',
    smell: 'Loại lấy từ file.mimetype hay từ đuôi file khách đặt, hoặc câu trả lời ảnh thiếu nosniff.',
    test: 'Gửi một trang web tên photo.jpg: phải 400. Mở một ảnh thật bằng curl -I: phải thấy image/… và nosniff.',
    art: 'mouth',
    taughtIn: '12-04',
    needs: ['upload.magic-bytes', 'upload.server-name'],
    source: ['S10 §14', 'S10 §16', '§9'],
  },
  {
    id: 'upload.guarded-file',
    title: 'Ảnh riêng thì đi qua lính gác',
    like: 'Ảnh sân bóng treo ngoài phố cho ai cũng xem. Ảnh hoá đơn thì cất trong quầy. Bác bảo vệ hỏi tên, đúng chủ mới đưa ra.',
    what: 'File riêng tư chỉ ra ngoài qua một route: có vòng tay chưa, có phải chủ không, rồi mới gửi. Không mở cả thư mục bằng express.static.',
    why: 'express.static đưa file cho bất kỳ ai có địa chỉ. Tên file khó đoán vẫn lộ được qua tin nhắn hay lịch sử duyệt web.',
    smell: 'Thư mục hoá đơn, giấy tờ nằm dưới express.static, hoặc route mở ảnh không có requireAuth.',
    test: 'Mở cùng một ảnh ba lần: không vòng tay nhận 401, người khác nhận 404, chủ ảnh nhận 200.',
    art: 'gatekeeper',
    taughtIn: '12-04',
    needs: ['express.guard-on-route', 'upload.signed-url'],
    source: ['S10 §18', 'S10 §13d', '§9'],
  },
])
