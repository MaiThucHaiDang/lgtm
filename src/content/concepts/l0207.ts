import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'review.five-flags',
    title: 'Năm dấu hiệu đỏ trong diff',
    like: 'Người giao hàng nói rất chắc. Bạn vẫn mở hộp: món có thật không, có đồ lạ, có giấu đồ vỡ, có mua trùng, có tem kiểm tra giả không?',
    what: 'API không có thật. Gói không ai xin. Lỗi bị nuốt im. Bản sao của thứ đã có. Test không bao giờ đỏ.',
    why: 'Code sai của trợ lý trông vẫn gọn và nói vẫn chắc. Giọng nói không phải bằng chứng.',
    smell: 'catch {} rỗng, một dòng mới trong package.json, một hàm nghe rất tiện mà bạn chưa từng thấy.',
    test: 'Chạy thử, đọc hết diff, rồi phá code một chỗ: test phải đỏ.',
    art: 'smug',
    taughtIn: '02-07',
    needs: ['harness.five-gates'],
    source: ['S02 slide 24', 'S02 slide 23'],
  },
  {
    id: 'review.human-gate',
    title: 'Việc không quay lại được thì người bấm nút',
    like: 'Robot nặn bánh hỏng thì nặn lại. Robot gửi nhầm ba trăm tấm thiệp mời thì không gọi về được. Nút đó phải do Minh bấm.',
    what: 'Lên kế hoạch, làm từng bước nhỏ, kiểm lại. Riêng migration, deploy, xoá dữ liệu, gửi mail thật, chuyện tiền: người đọc rồi mới cho chạy.',
    why: 'Sai code thì quay về commit cũ. Thư đã gửi, tiền đã trừ thì không có commit nào cứu.',
    smell: 'Trợ lý được quyền tự deploy. AI-LOG ghi “không sửa gì” trong khi diff nói khác.',
    test: 'Với mỗi việc, hỏi: lỡ sai thì quay lại bằng cách nào? Không trả lời được thì phải có người duyệt.',
    art: 'key-owner',
    taughtIn: '02-07',
    needs: ['git.snapshot'],
    source: ['S02 slide 19', 'S02 slide 26', 'S02 slide 27', 'S02 slide 28'],
  },
])
