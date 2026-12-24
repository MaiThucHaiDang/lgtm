import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'ai.three-versions',
    title: 'Đúng, sai ngầm, hay bịa',
    like: 'Ba người xin trực quầy mặc áo giống nhau, nói năng đều chắc chắn. Muốn biết ai làm được thì cho trực thử cả ngày đông, ngày mưa và ngày mất điện.',
    what: 'Code trợ lý viết có ba loại: đúng, sai ngầm ở một điều kiện, hoặc gọi thứ không tồn tại. Chạy đủ mọi điều kiện của đề rồi mới phán giữ, sửa hay bỏ.',
    why: 'Cả ba đều gọn gàng và cùng một giọng tự tin. Chỉ thử lúc mọi thứ êm đẹp thì bản sai cũng chạy đẹp.',
    smell: 'Lời phán kiểu “chạy thử thấy được rồi”, không ghi đã thử điều kiện nào.',
    test: 'Chạy normal, slow, error, hang, empty. Ghi từng hàng thấy gì, rồi phán dựa vào đúng hàng đó.',
    art: 'three-gates',
    taughtIn: '05-05',
    needs: ['fetch.res-ok', 'fetch.give-up', 'ui.four-states'],
    source: ['S05 §13', 'S05 §14', 'S05 §17', 'S05 §19'],
  },
  {
    id: 'ai.ts-check',
    title: '@ts-check: bắt tên bịa, không bắt làm sai',
    like: 'Quyển từ điển biết từ nào không có thật. Nhưng câu “Hôm nay trời mưa” viết giữa ngày nắng thì từ điển chịu, vì từ nào cũng đúng.',
    what: 'Đặt // @ts-check ở dòng đầu file .js, editor sẽ so tên hàm và lựa chọn với danh sách có thật của trình duyệt, rồi gạch đỏ thứ lạ.',
    why: 'Lựa chọn bịa như timeout của fetch bị bỏ qua trong im lặng, chạy không báo gì. Có người đọc hộ thì thấy ngay lúc viết.',
    smell: 'Thấy không gạch đỏ rồi kết luận code đúng. Hoặc có // @ts-ignore che ngay trên dòng bị gạch.',
    test: 'Viết { timeout: 5000 } vào fetch: phải gạch đỏ. Bỏ dòng hỏi res.ok: không gạch gì, phải chạy điều kiện error mới lộ.',
    art: 'list',
    taughtIn: '05-05',
    needs: ['ai.three-versions'],
    source: ['S05 §13', 'S05 §15'],
  },
])
