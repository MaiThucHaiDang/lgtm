import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'test.two-404',
    title: 'Hai con số 404 trông y hệt nhau',
    like: 'Bạn hỏi mượn truyện, cô thủ thư nói “không có”. Có thể cô đã tìm kỹ. Cũng có thể cô chưa hề nhìn lên kệ.',
    what: 'Route tìm rồi đáp 404, và trạm thư lạc đáp 404 vì chưa có route nào. Test chỉ nhìn số thì không phân biệt được.',
    why: 'Test chỉ mong 404 sẽ xanh ngay cả khi chưa ai viết route, nên nó chưa kiểm được gì.',
    smell: 'Chưa viết route mà một test đã xanh.',
    test: 'Thêm vào cùng test một request phải thành công. Chưa có route thì dòng đó đỏ ngay.',
    art: 'two-questions',
    taughtIn: '10-02',
    needs: ['test.refusal-with-success'],
    source: ['S10 §7', 'S10 §10'],
  },
  {
    id: 'test.same-door',
    title: 'Hai lần thử phải cùng một cổng',
    like: 'Muốn biết cổng A có mở được không thì thử chìa ở cổng A. Mở được cổng B chẳng nói gì về cổng A.',
    what: 'Request bị từ chối và request thành công dùng cùng kiểu thư, cùng địa chỉ. Chỉ khác đúng một thứ, như chiếc vòng tay.',
    why: 'Xem được lượt đặt không chứng tỏ huỷ được. Route huỷ hỏng thì test vẫn xanh.',
    smell: 'Dòng bị từ chối gọi DELETE, còn dòng thành công lại gọi GET.',
    test: 'Đọc hai dòng cạnh nhau: ngoài người gửi và số mong đợi, mọi thứ phải giống nhau.',
    art: 'twin-lamps',
    taughtIn: '10-02',
    needs: ['test.refusal-with-success'],
    source: ['S10 §7', 'S10 §9', 'S10 §10'],
  },
])
