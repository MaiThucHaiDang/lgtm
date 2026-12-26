import { more } from './glossary-more'

/** Từ khó. Trong game, chạm vào từ là hiện lời giải thích; đồng hồ dừng trong lúc đọc. */
export interface Term {
  /** Cách viết hiện trên đầu thẻ. */
  word: string
  /** Những cách viết trong bài. Từ viết thường thì tự khớp cả khi đứng đầu câu. */
  match: string[]
  /** Giải thích cho người chưa biết gì, tối đa 40 từ. */
  says: string
}

export const glossary: Term[] = [
  { word: 'server', match: ['server'], says: 'Một máy tính ở xa, thức cả ngày lẫn đêm để trả lời câu hỏi của các điện thoại và máy tính khác. Giống người đứng quầy.' },
  { word: 'client', match: ['client'], says: 'Bên đi hỏi: điện thoại, trình duyệt hay app của bạn. Client hỏi, server trả lời. Riêng trong code pool, client là một đường dây đã mượn để nói chuyện với database.' },
  { word: 'request', match: ['request'], says: 'Lá thư hỏi mà điện thoại gửi cho server. Ví dụ: “Cho xem các sân còn trống”.' },
  { word: 'response', match: ['response'], says: 'Lá thư trả lời mà server gửi về.' },
  { word: 'API', match: ['API'], says: 'Danh sách những câu mà server chịu trả lời, giống như thực đơn của quán. App nào cũng hỏi theo thực đơn này.' },
  { word: 'route', match: ['route'], says: 'Một trạm trong server, lo đúng một loại thư. Ví dụ: một route lo xem sân, một route lo đặt sân.' },
  { word: 'middleware', match: ['middleware'], says: 'Một trạm trên dây chuyền xử lý thư. Nó làm một việc nhỏ, rồi trả lời hoặc đẩy thư sang trạm sau.' },
  { word: 'handler', match: ['handler'], says: 'Đoạn code nhận lá thư và viết câu trả lời.' },
  { word: 'error handler', match: ['error handler'], says: 'Tấm lưới ở cuối dây chuyền, hứng các lỗi văng ra và đổi chúng thành lời xin lỗi lịch sự.' },
  { word: 'Express', match: ['Express'], says: 'Bộ đồ nghề để ráp server bằng JavaScript. Nó chuyền lá thư qua từng trạm theo thứ tự bạn viết.' },
  { word: 'express.json()', match: ['express.json()'], says: 'Trạm mở phong bì. Nó đọc phần bên trong lá thư rồi đặt lên khay req.body.' },
  { word: 'next()', match: ['next()'], says: 'Tiếng hô “Tiếp!”. Trạm gọi next() để đẩy lá thư sang trạm sau. Quên gọi thì thư kẹt lại.' },
  { word: 'body', match: ['body'], says: 'Phần nằm bên trong phong bì của lá thư. Ví dụ khi đặt sân: sân nào, mấy giờ. Ai gửi thư cũng tự viết được.' },
  { word: 'req.body', match: ['req.body'], says: 'Cái khay đựng tờ giấy đã lấy ra khỏi phong bì. Chưa ai mở phong bì thì khay trống trơn.' },
  { word: 'header', match: ['header', 'Authorization'], says: 'Những dòng ghi bên ngoài phong bì. Dòng Authorization là chỗ đeo vòng tay token. Phần đầu của token, và thẻ bọc đầu trang trong HTML, cũng tên là header.' },
  { word: 'token', match: ['token'], says: 'Chiếc vòng tay ghi tên bạn, server phát sau khi đăng nhập. Gửi kèm mỗi lá thư để server biết bạn là ai.' },
  { word: 'chữ ký', match: ['chữ ký'], says: 'Dấu mộc của server đóng trên token. Ai sửa token thì dấu không còn khớp.' },
  { word: 'jwt.verify', match: ['jwt.verify', 'verify'], says: 'Việc soi dấu mộc trên vòng tay. Dấu sai hoặc vòng hết hạn thì nó báo lỗi ngay.' },
  { word: 'jwt.decode', match: ['jwt.decode'], says: 'Chỉ đọc chữ trên vòng tay mà không soi dấu mộc. Rất dễ bị vòng giả lừa.' },
  { word: 'payload', match: ['payload'], says: 'Phần chữ ghi trên token: tên, vai trò, hạn dùng. Ai cũng đọc được, nên đừng ghi bí mật vào đây.' },
  { word: 'role', match: ['role', 'vai trò'], says: 'Vai của một người trong app: khách (customer), nhân viên (staff) hay quản lý (admin). Mỗi vai được làm những việc khác nhau.' },
  { word: 'customer', match: ['customer'], says: 'Khách. Trong app này, khách được đặt sân nhưng không được tạo sân mới.' },
  { word: 'staff', match: ['staff'], says: 'Nhân viên của sân. Được tạo sân mới và xem mọi lượt đặt.' },
  { word: 'guard', match: ['guard', 'lính gác', 'requireAuth'], says: 'Bác bảo vệ. requireAuth là bác hỏi “Bạn là ai?”: ai không có vòng tay thì dừng lại với số 401.' },
  { word: 'requireRole', match: ['requireRole'], says: 'Bác bảo vệ thứ hai, hỏi “Bạn có được phép không?”. Sai vai trò thì dừng lại với số 403.' },
  { word: 'booking', match: ['booking'], says: 'Một lượt đặt sân, được ghi vào sổ với một số riêng.' },
  { word: 'pitches', match: ['/api/pitches', '/pitches'], says: 'Pitch là sân bóng. Đường dẫn /pitches là nơi hỏi về các sân.' },
  { word: 'id', match: ['id'], says: 'Con số riêng của mỗi thứ, như số báo danh. Booking số 7 có id là 7.' },
  { word: 'bản ghi', match: ['bản ghi'], says: 'Một dòng trong cuốn sổ database. Mỗi lượt đặt sân là một bản ghi.' },
  { word: 'GET', match: ['GET'], says: 'Kiểu thư “cho xem”. Chỉ xem, không thay đổi gì.' },
  { word: 'POST', match: ['POST'], says: 'Kiểu thư “tạo mới”. Ví dụ: đặt một lượt sân mới.' },
  { word: 'DELETE', match: ['DELETE'], says: 'Kiểu thư “xoá đi”.' },
  { word: 'URL', match: ['URL'], says: 'Địa chỉ ghi trên lá thư, như dòng chữ bạn thấy trên thanh địa chỉ của trình duyệt.' },
  { word: 'JSON', match: ['JSON'], says: 'Cách viết dữ liệu gọn gàng để máy đọc được. Ví dụ: {"san": "A1", "gio": 19}.' },
  { word: 'HTML', match: ['HTML'], says: 'Cách viết để vẽ ra trang web cho người xem. App đang chờ JSON mà nhận HTML thì không đọc nổi.' },
  { word: 'database', match: ['database'], says: 'Cuốn sổ khổng lồ của server. Tắt máy rồi bật lại, mọi thứ trong đó vẫn còn.' },
  { word: 'SQL', match: ['SQL'], says: 'Thứ tiếng để ra lệnh cho robot giữ cuốn sổ database. Ví dụ: “lấy các đội có tên là Cỏ”.' },
  { word: 'SELECT', match: ['SELECT'], says: '“Lấy cho tôi xem”. Lệnh này chỉ đọc, không sửa gì trong sổ.' },
  { word: 'WHERE', match: ['WHERE'], says: '“Nhưng chỉ những dòng như thế này”. Đây là điều kiện để lọc.' },
  { word: 'OR', match: ['OR'], says: '“Hoặc”. Chỉ cần một trong hai vế đúng là được.' },
  { word: '$1', match: ['$1'], says: '“Xem trong hộp số 1”. Chữ người dùng gõ nằm trong hộp kính riêng, robot chỉ so sánh chứ không làm theo.' },
  { word: '${…}', match: ['${…}', '${q}', '${id}'], says: '“Chép thứ này vào đây”. Nằm trong câu SQL thì rất nguy hiểm, vì chữ của người lạ chui được vào lệnh.' },
  { word: 'dấu nháy', match: ['dấu nháy', 'nháy đơn'], says: "Ký tự '. Trong câu SQL, hai dấu nháy là hai bức tường: bên trong là chữ, bên ngoài là lệnh." },
  { word: 'injection', match: ['injection'], says: 'Trò xấu: gõ lệnh vào ô nhập chữ, để robot giữ sổ tưởng đó là lệnh thật.' },
  { word: 'pool.query', match: ['pool.query'], says: 'Gọi robot giữ sổ, đưa cho nó tờ lệnh SQL và những chiếc hộp kính đi kèm.' },
  { word: 'undefined', match: ['undefined'], says: 'Nghĩa là “chưa có gì ở đây cả”. Lấy đồ từ chỗ trống thì chương trình báo lỗi.' },
  { word: 'curl', match: ['curl'], says: 'Công cụ gửi thư cho server bằng cách gõ chữ, không cần mở trang web. Nên nó không nhìn thấy nút bấm nào.' },
  { word: 'stack trace', match: ['stack trace'], says: 'Tờ giấy ghi lỗi xảy ra ở file nào, dòng nào. Người làm app rất cần, nhưng không nên cho người ngoài xem.' },
  { word: 'log', match: ['log'], says: 'Nhật ký của server: nó ghi lại những gì vừa xảy ra để người làm app đọc.' },
  { word: 'terminal', match: ['terminal'], says: 'Cửa sổ đen có chữ, nơi người làm app gõ lệnh và đọc nhật ký.' },
  { word: 'test', match: ['test'], says: 'Bài kiểm tra cho code. Máy tự chạy thử và báo xanh nếu đúng, đỏ nếu sai.' },
  { word: 'async', match: ['async'], says: 'Báo rằng việc này phải chờ một lúc, như chờ robot đi lấy sổ.' },
  { word: 'production', match: ['production'], says: 'Nơi app chạy thật, có người dùng thật. Lỗi ở đây là ai cũng thấy.' },
  { word: 'review', match: ['review'], says: 'Đọc kỹ code của người khác để tìm lỗi trước khi cho chạy thật. Đó là việc của bạn trong game này!' },
  { word: '200', match: ['200'], says: '“Được rồi, của bạn đây!”' },
  { word: '201', match: ['201'], says: '“Đã tạo xong thứ mới!”' },
  { word: '204', match: ['204'], says: '“Xong rồi, và không có gì để đưa lại”. Hay gặp khi xoá.' },
  { word: '400', match: ['400'], says: '“Thư của bạn viết hỏng, tôi không đọc được”.' },
  { word: '401', match: ['401'], says: '“Bạn là ai? Đăng nhập đi đã”.' },
  { word: '403', match: ['403'], says: '“Tôi biết bạn là ai, nhưng bạn không được phép làm việc này”.' },
  { word: '404', match: ['404'], says: '“Ở đây không có thứ đó”.' },
  { word: '500', match: ['500'], says: '“Hu hu, server bị hỏng rồi”. Lỗi ở phía server, không phải ở người hỏi.' },
  ...more,
]

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const upper = (s: string) => s[0]!.toUpperCase() + s.slice(1)
const byMatch = new Map(glossary.flatMap((t) => t.match.flatMap((m) => [[m, t] as const, [/^\p{Ll}[\p{L} ]+$/u.test(m) ? upper(m) : m, t] as const])))
// Cách viết dài đứng trước, để «error handler» không bị ăn mất nửa sau bởi «handler».
const PATTERN = new RegExp(`(?<![\\p{L}\\d_$./'])(${[...byMatch.keys()].sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\p{L}\\d_])`, 'gu')

const COUNTED = /^(\.\d{3}|\s*(booking|thẻ|dòng|đồng|xu|ms|mili|giây|phút|người|món|câu|lượt|ký tự|nghìn|triệu|px|kg|g|KB|MB|%|đ|cái|đơn|sân|khách|lần|trang|bài|file|ảnh|chữ|sản phẩm|đô)(?!\p{L}))/u
const PRICED = /(giá|tổng|khoảng|gần|hơn|dưới|trên|đủ|tới|số tiền|bằng|còn|mất|[Nn]hóm) (là )?$/u

/** Cùng chữ nhưng khác thứ: "nhánh if" không phải nhánh git, đĩa cân không phải ổ đĩa. Chỉ nhận khi câu có chữ cùng chủ đề. */
const CONTEXT = new Map(Object.entries({
  nhánh: /git|commit|merge|branch|main(?!\p{L})|gộp|rẽ|tách|kéo|nhánh (riêng|của|mới)/iu,
  đĩa: /^(?!.*(?<!\p{L})(cân|dãy|gang|bánh|dọn đĩa|thưa)(?!\p{L})).*(ổ đĩa|server|máy|ảnh|file|deploy|bucket|lều|ghi)/isu,
  start: /(?<!\p{L})(end|giờ|pitch|pitchId|lượt)(?!\p{L})/iu,
}))

/** Cắt một câu thành chữ thường và từ khó. Mỗi từ khó chỉ đánh dấu ở lần đầu, cho câu đỡ rối. */
export function findTerms(text: string): (string | { text: string; term: Term })[] {
  const out: (string | { text: string; term: Term })[] = []
  const seen = new Set<Term>()
  let last = 0
  for (const m of text.matchAll(PATTERN)) {
    const term = byMatch.get(m[0])!
    // Con số thường trùng với mã trả lời (200 dòng, giá 200) thì không phải từ khó.
    const behind = text.slice(0, m.index)
    if (behind.endsWith('-') || (CONTEXT.get(m[0].toLowerCase())?.test(text) === false && text.trim() !== m[0])) continue
    if (/^\d{3}$/.test(m[0]) && (COUNTED.test(text.slice(m.index + 3)) || PRICED.test(behind))) continue
    if (seen.has(term)) continue
    seen.add(term)
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push({ text: m[0], term })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export const termsIn = (text: string): Term[] => findTerms(text).flatMap((x) => (typeof x === 'string' ? [] : [x.term]))
