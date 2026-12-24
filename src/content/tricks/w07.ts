import type { Trick } from './types'

export default {
  '07-01': {
    name: 'Chia sổ chia ngai', shout: 'Thêm một ngai, thêm một cuốn sổ! Ai đọc sổ nào nào?', task: 'Các nơi này đọc chung một sổ, hay mỗi nơi một sổ?',
    bins: ['Chung một sổ', 'Mỗi nơi một sổ'],
    cards: [
      { text: '<CartProvider><Header /><Cart /></CartProvider>', code: true, bin: 0, why: 'Cả hai cùng nằm dưới một Provider, nên cùng một state.' },
      { text: 'Header một CartProvider, Cart một CartProvider khác', bin: 1, why: 'Mỗi Provider có useState riêng, không bản nào biết bản nào.' },
      { text: 'Trong map, mỗi thẻ món được bọc một CartProvider', bin: 1, why: 'map vẽ bao nhiêu thẻ thì có bấy nhiêu bản state.' },
      { text: 'Một CartProvider ở App, bọc kín Header và Cart', bin: 0, why: 'Chỉ một Provider nên chỉ có một bản state.' },
      { text: 'Bọc cả trang, rồi bọc riêng Cart thêm lần nữa', bin: 1, why: 'useCart() đọc Provider gần nhất, nên Cart đọc bản bên trong.' },
      { text: 'Header và Cart gọi useCart() dưới cùng một Provider', bin: 0, why: 'Gọi useCart() nhiều lần không đẻ thêm state.' },
      { text: 'Hai nút Thêm cùng nằm dưới một CartProvider', bin: 0, why: 'Số nút không quan trọng, số Provider mới quan trọng.' },
    ],
  },
  '07-02': {
    name: 'Lốc cuốn form', shout: 'Quên chặn ta một nhịp thôi là bay sạch cả giỏ!', task: 'Làm như trên gói thì trang đứng yên hay tải lại?',
    bins: ['Trang đứng yên', 'Trang tải lại'],
    cards: [
      { text: 'preventDefault() ở dòng đầu, rồi mới await gửi đơn', bin: 0, why: 'Chặn trước khi chờ nên trình duyệt không kịp tải lại.' },
      { text: 'Chờ server trả lời xong mới gọi preventDefault()', bin: 1, why: 'Trong lúc chờ server, trình duyệt đã gửi form mất rồi.' },
      { text: 'onSubmit={() => setDone(true)}', code: true, bin: 1, why: 'Có onSubmit nhưng không ai gọi preventDefault().' },
      { text: 'onSubmit={(e) => e.preventDefault()}', code: true, bin: 0, why: 'Việc gửi mặc định bị chặn ngay.' },
      { text: 'Form không có onSubmit, khách bấm nút gửi', bin: 1, why: 'Không ai chặn thì trình duyệt làm theo thói quen cũ.' },
      { text: 'Hàm return mất trước khi tới preventDefault()', bin: 1, why: 'Dòng nằm sau return không bao giờ chạy.' },
      { text: 'Bấm <button type="button"> nằm trong form', bin: 0, why: 'Nút kiểu button không gửi form.' },
      { text: 'Gõ thêm một chữ vào ô có value và onChange', bin: 0, why: 'Gõ chữ chỉ đổi state, chưa ai gửi form.' },
    ],
  },
  '07-03': {
    name: 'Soi vé chớp nhoáng', shout: 'Tay không, vé giả, vé thật! Ta soi không kịp nữa rồi!', task: 'Cửa chỉ có luật ghi trên gói. Khách này bị chặn hay lọt?',
    bins: ['Bị chặn', 'Lọt qua'],
    cards: [
      { text: 'Chỉ có pattern, ô email để trống', bin: 1, why: 'pattern bỏ qua ô trống, không có gì để soi.' },
      { text: 'Chỉ có required, ô email để trống', bin: 0, why: 'required bắt buộc phải có chữ.' },
      { text: 'Chỉ có pattern email, khách gõ "abc"', bin: 0, why: 'Có chữ thì pattern soi, mà chữ này sai mẫu.' },
      { text: 'Chỉ có minLength 2, ô tên để trống', bin: 1, why: 'minLength cũng bỏ qua ô trống, y như pattern.' },
      { text: 'Chỉ có minLength 2, khách gõ tên "A"', bin: 0, why: 'Đã gõ thì bị đếm, một chữ là chưa đủ hai.' },
      { text: 'Có required và pattern email, ô để trống', bin: 0, why: 'pattern bỏ qua, nhưng required vẫn đứng gác.' },
      { text: 'Có required và pattern email, gõ an@example.com', bin: 1, why: 'Có chữ, lại đúng mẫu, nên qua cả hai luật.' },
      { text: 'Chỉ có required, khách gõ tên "A"', bin: 1, why: 'required chỉ hỏi có chữ hay không, không đếm chữ.' },
    ],
  },
  '07-04': {
    name: 'Tro tàn hồi sinh', shout: 'App vẽ lại! Ta cháy đây! Ơ, lần này ta còn nhớ không?', task: 'App vừa vẽ lại. State của component trên gói còn hay mất?',
    bins: ['Còn nhớ', 'Mất trí'],
    cards: [
      { text: 'function Card() khai báo ngoài cùng file', bin: 0, why: 'Hàm chỉ tạo một lần, React nhận ra người quen.' },
      { text: 'function Card() khai báo bên trong App', bin: 1, why: 'Mỗi lần App vẽ là một hàm Card mới.' },
      { text: 'const Row = () => … nằm trong thân App', bin: 1, why: 'Viết kiểu mũi tên thì vẫn là hàm mới mỗi lần vẽ.' },
      { text: 'Card nằm ở file riêng, App import vào dùng', bin: 0, why: 'File chỉ nạp một lần, nên hàm Card luôn là một.' },
      { text: 'Card ở ngoài App, nhận add qua props', bin: 0, why: 'Props đổi thì vẽ lại, chứ không dựng lại từ đầu.' },
      { text: 'Ô nhập có state, khai báo component ngay trong App', bin: 1, why: 'React thấy kiểu mới nên bỏ ô cũ, chữ đang gõ mất.' },
      { text: 'Card ở ngoài App, tự đọc giỏ từ context', bin: 0, why: 'Đọc context không làm hàm Card đổi thành hàm khác.' },
      { text: 'Card để trong App cho khỏi phải đưa props', bin: 1, why: 'Đỡ được props, nhưng mỗi lần vẽ lại là một Card mới.' },
    ],
  },
  '07-05': {
    name: 'Bão bấm đúp', shout: 'Bấm nữa đi! Nút mà hở là anh em ta nhân đôi!', task: 'Nút có disabled={sending}. Lúc này nút đang khoá hay đang mở?',
    bins: ['Đang khoá', 'Đang mở'],
    cards: [
      { text: 'Đang await gửi đơn, finally chưa chạy', bin: 0, why: 'sending vẫn là true cho tới khi finally tắt nó.' },
      { text: 'Bấm đúp: cú đầu đã bật sending, cú hai vừa tới', bin: 0, why: 'Cú đầu đã khoá nút, cú hai không ăn thua.' },
      { text: 'Gửi hỏng, sending chỉ được tắt ở nhánh êm đẹp', bin: 0, why: 'Không ai tắt sending nên nút kẹt luôn.' },
      { text: 'Gửi hỏng, finally vừa chạy setSending(false)', bin: 1, why: 'finally chạy cả khi hỏng, khách bấm lại được.' },
      { text: 'Tab thứ hai, trong lúc tab đầu đang gửi', bin: 1, why: 'Mỗi tab có sending riêng, nên server phải nhận ra đơn trùng.' },
      { text: 'Trang vừa mở, khách chưa bấm gì', bin: 1, why: 'sending bắt đầu là false.' },
      { text: 'Ô trống nên hàm return trước setSending(true)', bin: 1, why: 'Chưa tới dòng bật sending thì nút chưa khoá.' },
    ],
  },
} satisfies Record<string, Trick>
