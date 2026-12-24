import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'http.around-the-form',
    title: 'Có người không đi qua form',
    like: 'Chị ở quầy soát phiếu giúp khách. Kẻ gian không ghé quầy, nó tự viết phiếu rồi nhét thẳng vào cửa kho.',
    what: 'required, pattern, nút bị khoá, code kiểm trong trang: tất cả chỉ chạy trong trình duyệt. curl, DevTools hay một script gửi thẳng request, không qua chúng.',
    why: 'Server không thấy cái form. Nó chỉ thấy gói tin, mà gói tin thì ai cũng tự gõ được.',
    smell: 'Câu “chỗ này form chặn rồi”. Server ghi thẳng req.body xuống database.',
    test: 'Dùng curl gửi đúng thứ mà form không cho gửi, rồi xem server đáp gì.',
    art: 'smug',
    taughtIn: '01-04',
    needs: ['http.request-parts'],
    source: ['S01 §16', 'S09 §10'],
  },
  {
    id: 'http.shield-on-server',
    title: 'Tấm khiên phải đứng ở server',
    like: 'Quầy ngoài cổng giúp khách khỏi đi lại. Chú gác ở cửa kho mới giữ được kho. Cần cả hai, nhưng mất chú gác thì mất kho.',
    what: 'Kiểm ở form để báo sớm cho khách. Kiểm lại ở server, đủ mọi ô, vì mọi request đều đi qua đó. Sai thì trả 4xx.',
    why: 'Kiểm ở trình duyệt chỉ chạy với request từ trang của bạn. Kiểm ở server chạy với tất cả.',
    smell: 'Luật chỉ có ở màn hình. Hoặc server kiểm một ô, còn các ô khác tin luôn.',
    test: 'Gọi API bằng curl với từng ô sai: 400. Gửi một request đúng: 201.',
    art: 'shield',
    taughtIn: '01-04',
    needs: ['http.around-the-form', 'http.status-groups'],
    source: ['S01 §16', 'S09 §10'],
  },
])
