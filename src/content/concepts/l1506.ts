import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'oral.level-a',
    title: 'Ba câu: làm gì, tại sao, test nào bắt',
    like: 'Khoe cái cổng tự làm: nó chặn người lạ, vì không có nó thì mất bóng, và đây, cô đẩy thử mà xem!',
    what: 'Với mỗi dòng code, nói đủ ba ý: nó làm gì, thiếu nó thì hỏng gì, test nào đỏ nếu nó sai.',
    why: 'Nói được “làm gì” mới là đọc hiểu. Thêm “tại sao” và “test nào” mới chứng tỏ mình làm chủ dòng code đó.',
    smell: 'Đọc code thành tiếng: “nếu rows rỗng thì return notFound”, rồi im.',
    test: 'Chỉ bừa một dòng, tự nói ba câu trong 30 giây. Xoá thử dòng đó: test mình vừa kể phải đỏ.',
    art: 'mouth',
    taughtIn: '15-06',
    needs: ['test.refusal-with-success', 'trip.six-questions'],
    source: ['§0', '§16'],
  },
  {
    id: 'oral.let-me-check',
    title: 'Chưa chắc thì “để em kiểm tra”',
    like: 'Cô hỏi cổng nặng bao nhiêu. Đừng đoán bừa. Nói “để em cân thử”, rồi đặt lên cân thật.',
    what: 'Không chắc thì nói ra là chưa chắc, rồi mở code, chạy test, git show hoặc curl để tìm câu trả lời.',
    why: 'Tự tìm ra ngay trước mặt giám khảo thì vẫn được điểm. Đoán chắc nịch mà sai thì mất điểm.',
    smell: 'Những câu “chắc là…”, “em nghĩ nó tự…” mà không mở file nào ra xem.',
    test: 'Sau câu “để em kiểm tra” phải có một lệnh được chạy và một kết quả được đọc lên.',
    art: 'two-questions',
    taughtIn: '15-06',
    needs: ['oral.level-a', 'test.green-proves-asked'],
    source: ['§0', '§16'],
  },
])
