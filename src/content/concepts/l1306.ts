import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'auth.id-not-key',
    title: 'Biết số không phải là có quyền',
    like: 'Tủ đồ nào cũng dán số ở ngoài. Đọc được số 7 không có nghĩa là bạn được mở tủ số 7.',
    what: 'id trên URL chỉ để tìm bản ghi. Route trả đồ theo id mà không hỏi chủ là lỗi IDOR.',
    why: 'id thường là 5, 6, 7. Ai đăng nhập cũng thử được từng số, không cần tài năng gì.',
    smell: 'Đổi số trên thanh địa chỉ là thấy đồ của người khác.',
    test: 'Đăng nhập bằng Hà, gọi lần lượt mọi id: chỉ những bản ghi của Hà được trả về.',
    art: 'list',
    taughtIn: '13-06',
    needs: [],
    source: ['S11 §17', 'S11 §17a'],
  },
  {
    id: 'auth.owner-from-token',
    title: 'Tên chủ đọc từ token',
    like: 'Muốn biết ai đang đứng trước tủ thì nhìn vòng tay có dấu mộc, đừng nghe họ tự xưng tên.',
    what: 'customer_id lấy từ req.user.id, tức là từ token đã verify. Không lấy từ body, query hay URL.',
    why: 'Body, query và URL do người gửi tự viết. Hà gõ chữ minh vào đó là thành Minh.',
    smell: 'Có req.body.customerId hoặc req.query.customerId đi vào điều kiện chủ sở hữu.',
    test: 'Gửi token của Hà kèm customerId của Minh: vẫn chỉ được thấy đồ của Hà.',
    art: 'seal',
    taughtIn: '13-06',
    needs: ['auth.ownership', 'auth.jwt-verify'],
    source: ['S11 §17', 'S11 §8'],
  },
])
