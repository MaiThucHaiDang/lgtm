import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'auth.jwt-parts',
    title: 'Token có ba phần, ai cũng đọc được',
    like: 'Tấm vé vào sân có ba phần: đầu vé ghi kiểu dấu, thân vé ghi tên, cuối vé là dấu mộc. Ai nhặt được vé cũng đọc được chữ.',
    what: 'JWT là header.payload.signature, nối bằng dấu chấm. Payload ghi sub, role, exp. Nó chỉ được viết lại kiểu khác, không bị khoá.',
    why: 'Người giữ token đọc được hết payload mà không cần SECRET. Ghi bí mật vào đó là đưa bí mật cho người lạ.',
    smell: 'jwt.sign nhận cả đối tượng user, kéo theo passwordHash, số thẻ hoặc địa chỉ nhà.',
    test: 'Cắt token ở dấu chấm, đọc phần giữa: chỉ được thấy sub, role, iat và exp.',
    art: 'list',
    taughtIn: '13-02',
    needs: [],
    source: ['S11 §7', 'S11 §10', '§8'],
  },
  {
    id: 'auth.jwt-algorithms',
    title: 'Server chọn kiểu dấu, không phải tấm vé',
    like: 'Ban tổ chức dặn bác bảo vệ: chỉ nhận dấu tròn đỏ. Vé tự ghi “tôi dùng dấu khác” hay “tôi khỏi cần dấu” thì mời về.',
    what: "algorithms: ['HS256'] là danh sách kiểu ký mà jwt.verify chịu nhận. Kiểu nào không có trong đó thì bị từ chối.",
    why: 'Token tự khai kiểu ký ở phần đầu, mà phần đầu ai cũng sửa được. Tin nó là để kẻ gian chọn luật, kể cả alg: none.',
    smell: 'jwt.verify thiếu algorithms, viết nhầm thành algorithm, hoặc lấy kiểu ký từ chính token.',
    test: 'Gửi token alg none và token ký HS512: cả hai nhận 401. Token HS256 thật nhận 200.',
    art: 'shield',
    taughtIn: '13-02',
    needs: ['auth.jwt-verify'],
    source: ['S11 §8', 'S11 §9', '§8'],
  },
])
