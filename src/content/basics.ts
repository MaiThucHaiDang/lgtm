import { at, defineChapter, pic } from './define'

/** Chương vỡ lòng, dùng chung: ai chưa xem thì màn nào cũng bắt đầu từ đây. */
export const BASICS_ID = 'basics'

export default defineChapter({
  title: 'Thư đi, thư về',
  scenes: [
    {
      text: 'Đây là Minh. Minh muốn đặt sân đá bóng bằng app KickOff trên điện thoại. Nhưng điện thoại không biết sân nào còn trống. Nó phải đi hỏi.',
      pic: pic('pitch', at('ball', 206, 150, { move: 'hop' }), at('minh', 90, 166, { size: 1.15 }), at('phone', 146, 166), at('bubble', 100, 42, { text: 'Tối nay còn sân không?' })),
    },
    {
      text: 'Nó hỏi một máy tính ở xa. Máy này thức cả ngày lẫn đêm, chờ người ta tới hỏi, y như cô bán hàng đứng quầy. Tên của nó là server.',
      pic: pic('pitch', at('server', 220, 166, { size: 1.2, move: 'bob' }), at('bubble', 112, 62, { text: 'Tôi là server. Hỏi gì cũng được!' })),
    },
    {
      text: 'Điện thoại gửi cho server một lá thư hỏi: “Cho xem các sân còn trống”. Lá thư hỏi đó gọi là request.',
      pic: pic('pitch', at('minh', 46, 166), at('phone', 88, 166), at('server', 268, 166), at('letter', 106, 100, { to: [226, 86] }), at('sign', 166, 32, { text: 'request = thư hỏi' })),
    },
    {
      text: 'Server đọc xong thì gửi thư trả lời, gọi là response. Một lần hỏi, một lần trả lời. Trang web nào cũng chạy nhờ thư đi, thư về như vậy.',
      pic: pic('pitch', at('minh', 46, 166, { move: 'hop' }), at('phone', 88, 166), at('server', 268, 166), at('reply', 226, 92, { text: '200', to: [116, 96], size: 0.85 }), at('sign', 166, 30, { text: 'response = thư trả lời', color: 'good' })),
    },
  ],
  questions: [
    {
      id: '00-00-a', kind: 'parry', difficulty: 1, intent: 'Giấu lá thư',
      prompt: 'Minh bấm nút “Xem sân”. Điện thoại gửi đi thứ gì?',
      options: ['Một request: lá thư hỏi', 'Một response: thư trả lời', 'Cả cái sân bóng'], answer: 'Một request: lá thư hỏi',
      pic: pic('pitch', at('minh', 50, 166), at('phone', 94, 166, { move: 'shake' }), at('big', 170, 84, { text: '?', to: [214, 80] }), at('server', 268, 166)),
      needs: ['http.request-response'],
      hint: 'Người muốn hỏi thì gửi thư hỏi hay thư trả lời?',
      explain: 'Bấm nút là hỏi. Thư hỏi có tên là request.',
      whyWrong: {
        'Một response: thư trả lời': 'Response là thư trả lời, do server gửi về sau khi đã được hỏi.',
        'Cả cái sân bóng': 'Sân nặng lắm, điện thoại không gửi nổi đâu! Nó chỉ gửi một lá thư hỏi thôi.',
      },
      source: ['S01 §15', '§3'], verified: 'slide',
    },
    {
      id: '00-00-b', kind: 'parry', difficulty: 1, intent: 'Giả làm người trả lời',
      prompt: 'Ai đọc thư hỏi rồi viết thư trả lời?',
      options: ['Server', 'Điện thoại của Minh', 'Trái bóng'], answer: 'Server',
      pic: pic('pitch', at('phone', 60, 160), at('ball', 160, 146, { move: 'spin', size: 1.3 }), at('server', 262, 166), at('letter', 100, 72, { to: [214, 72] })),
      needs: ['http.request-response'],
      hint: 'Ai đứng quầy cả ngày lẫn đêm để chờ người ta hỏi?',
      explain: 'Server là máy tính ở xa, luôn thức để đọc thư hỏi và trả lời.',
      whyWrong: {
        'Điện thoại của Minh': 'Điện thoại là bên đi hỏi. Nó không biết sân nào còn trống.',
        'Trái bóng': 'Trái bóng chỉ biết lăn thôi!',
      },
      source: ['S01 §15'], verified: 'slide',
    },
    {
      id: '00-00-c', kind: 'parry', difficulty: 1, intent: 'Đổi tên lá thư',
      prompt: 'Server gửi về cho Minh danh sách sân trống. Lá thư này tên là gì?',
      options: ['Response', 'Request', 'Server'], answer: 'Response',
      pic: pic('pitch', at('minh', 56, 166, { move: 'hop' }), at('server', 266, 166), at('letter', 214, 88, { to: [104, 88], size: 1.2 })),
      needs: ['http.request-response'],
      hint: 'Có hai loại thư: thư hỏi và thư trả lời. Đây là loại nào?',
      explain: 'Thư trả lời là response. Thư hỏi là request. Cứ hỏi xong là có trả lời.',
      whyWrong: {
        Request: 'Request là thư hỏi, đi từ điện thoại tới server. Lá này thì đi về.',
        Server: 'Server là người viết thư, không phải lá thư.',
      },
      source: ['S01 §15', '§3'], verified: 'slide',
    },
  ],
})
