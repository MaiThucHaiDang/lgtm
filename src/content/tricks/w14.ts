import type { Trick } from './types'

export default {
  '14-01': {
    name: 'Bão phong bì', shout: 'Thư đây, thư đây! Ký nhận lẹ, đừng soi kỹ nhé!', task: 'Giá trong sổ là 190.000 đồng. Server trả lời phiếu này sao?',
    bins: ['Dấu sai, 400', 'Lệch tiền, 409', 'Ghi đã trả'],
    cards: [
      { text: 'Khách sửa amount, giữ nguyên sig cũ', bin: 0, why: 'Chữ đổi thì dấu tính lại không còn khớp sig cũ.' },
      { text: 'Khách tự gõ ?status=ok, không có sig', bin: 0, why: 'Không có dấu thì ai cũng tự viết được.' },
      { text: 'sig ký bằng khoá đoán mò', bin: 0, why: 'Khoá khác thì ra chữ ký khác.' },
      { text: 'Dấu khớp, status=ok, thu 1.000 đồng', bin: 1, why: 'Dấu thật chỉ cho biết ai viết, không cho biết đủ tiền.' },
      { text: 'Dấu khớp, status=ok, thu 189.999 đồng', bin: 1, why: 'Thiếu một đồng cũng là không bằng giá trong sổ.' },
      { text: 'Dấu khớp, status=ok, thu 190.000 đồng', bin: 2, why: 'Đúng người viết, đúng số tiền trong sổ.' },
      { text: 'Phiếu ok, thu đủ, khách mang về y nguyên', bin: 2, why: 'Không ai sửa chữ nào nên dấu vẫn khớp.' },
    ],
  },
  '14-02': {
    name: 'Mưa bảng giá', shout: 'Giá nào cũng là giá! Chọn đại một số mà ký đi!', task: 'Con số này lấy từ sổ gốc, hay do khách tự viết?',
    bins: ['Từ sổ gốc', 'Khách tự viết'],
    cards: [
      { text: 'req.body.amount', code: true, bin: 1, why: 'body là thứ client gửi lên, sửa số nào cũng được.' },
      { text: 'SELECT total FROM bookings WHERE id = $1', code: true, bin: 0, why: 'Server tự mở database đọc giá.' },
      { text: 'const { percent } = req.body', code: true, bin: 1, why: 'Khách gửi percent là 1 thì chỉ phải cọc 1%.' },
      { text: 'amount gửi lên từ một ô ẩn trong form', bin: 1, why: 'Ô ẩn vẫn sửa được bằng DevTools.' },
      { text: 'Server tính cọc 30% từ giá trong database', bin: 0, why: 'Giá gốc và phép tính đều nằm ở server.' },
      { text: 'Tổng tiền trình duyệt cộng sẵn rồi gửi lên', bin: 1, why: 'Trình duyệt nằm trong tay khách.' },
      { text: 'Phiếu về, server mở database xem lại giá', bin: 0, why: 'Đầu nhận cũng phải so với giá thật.' },
      { text: 'req.query.price', code: true, bin: 1, why: 'query nằm trên địa chỉ, khách gõ lại là đổi.' },
    ],
  },
  '14-03': {
    name: 'Đòn dội', shout: 'Ta gọi lại chuyện cũ! Lại nữa! Lại nữa!', task: 'Thư báo tiền tới tấp. Thư nào ghi sổ, thư nào bỏ?',
    bins: ['Ghi sổ', 'Trùng, bỏ'],
    cards: [
      { text: 'txn=T9, sổ đang trống', bin: 0, why: 'Mã T9 chưa có trong sổ, ghi lần đầu.' },
      { text: 'txn=T9, sổ đã có T9', bin: 1, why: 'Cùng mã giao dịch là cùng một lần trả tiền.' },
      { text: 'Trang đã báo trả xong, khách bấm F5', bin: 1, why: 'F5 gửi lại đúng mã cũ, tiền chỉ trả một lần.' },
      { text: 'txn=T10, sổ chỉ có T9', bin: 0, why: 'Mã khác là giao dịch khác.' },
      { text: 'Sổ đã có T10, 5 phút sau cổng gọi lại T10', bin: 1, why: 'Trễ mấy cũng vẫn là T10 đã ghi.' },
      { text: 'txn=T11 chưa có trong sổ, số tiền giống T10', bin: 0, why: 'So mã giao dịch, không so số tiền.' },
      { text: 'Hai thư T12 tới cùng lúc, đây là thư sau', bin: 1, why: 'Luật UNIQUE chỉ cho một thư vào sổ.' },
    ],
  },
  '14-04': {
    name: 'Tráo phiếu cọc', shout: 'Năm phiếu một lúc! Lỡ tay một phiếu là sân về ta!', task: 'Phiếu cọc mang mã mới vừa về. Trạm làm gì với nó?',
    bins: ['Giữ sân', 'Hoàn tiền', 'Từ chối'],
    cards: [
      { text: 'Dấu thật, đủ cọc, sân còn trống', bin: 0, why: 'Tiền thật đã về và chưa ai giữ giờ này.' },
      { text: 'Phiếu thật về muộn, đủ cọc, sân vẫn trống', bin: 0, why: 'Muộn mà sân còn thì khách vẫn được giữ.' },
      { text: 'Phiếu thật về muộn, đủ cọc, sân đã có người giữ', bin: 1, why: 'Tiền đã thu mà hết sân, phải trả lại khách.' },
      { text: 'Hai khách cùng cọc đủ, người kia giữ sân trước', bin: 1, why: 'Một giờ chỉ một người giữ, người sau nhận lại tiền.' },
      { text: 'Chữ ký không khớp, sân còn trống', bin: 2, why: 'Phiếu có thể là giả, chưa chắc có đồng nào.' },
      { text: 'Khách tự gõ phiếu, không có chữ ký', bin: 2, why: 'Cổng chưa hề nói là đã thu tiền.' },
      { text: 'Dấu thật, trạng thái: trả tiền thất bại', bin: 2, why: 'Chưa thu được tiền nên không có gì để giữ hay hoàn.' },
    ],
  },
} satisfies Record<string, Trick>
