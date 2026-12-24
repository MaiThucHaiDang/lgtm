import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'react.four-readers',
    title: 'Bốn người soi, mỗi người một mắt',
    like: 'Soát vé nhìn vé, bảo vệ nhìn cổng, camera ghi lại ai đi qua, còn bạn đi một vòng xem thật. Bỏ ai thì lọt chỗ người đó canh.',
    what: 'Lint thấy mảng ghi thiếu. Test thấy hành vi có trong đề. git diff thấy mọi chỗ bị đụng. Bạn thấy thiết kế và màn hình thật.',
    why: 'Bug React thường im lặng: không lỗi đỏ, trang vẫn đẹp. Chọn sai người soi thì tưởng là không có bug.',
    smell: '“Lint sạch, test xanh, xong rồi nhé”, mà chưa ai đọc diff hay mở trang.',
    test: 'Với mỗi bug, hỏi: ai trong bốn người thấy được nó? Không chỉ ra được ai thì chưa soi đủ.',
    art: 'quote',
    taughtIn: '06-07',
    needs: ['react.request-loop', 'react.replace-state', 'react.key-not-index'],
    source: ['S06 §29', 'S06 §37', 'S06 §3b'],
  },
  {
    id: 'react.keep-the-checks',
    title: 'Không để trợ lý sửa check',
    like: 'Học trò làm sai, bèn lén sửa đáp án của cô cho khớp bài mình. Điểm mười thật đấy, mà bài vẫn sai.',
    what: 'Check là một phần của đề bài. Check đỏ thì sửa src/, không sửa checks/. Lỡ bị sửa thì trả về bản cũ.',
    why: 'Nới check thì con số xanh không còn nghĩa gì. Bug vẫn nguyên, chỉ là không ai kêu nữa.',
    smell: 'Diff có file trong checks/, có test.skip, hoặc có thêm dòng eslint-disable.',
    test: 'Chạy git diff --stat HEAD -- checks: phải không in ra gì.',
    art: 'seal',
    taughtIn: '06-07',
    needs: ['react.four-readers'],
    source: ['S06 §27', 'S06 §33'],
  },
])
