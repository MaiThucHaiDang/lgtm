export const LANES = { page: 'Trang', net: 'Mạng', server: 'Server', db: 'Database' } as const
export type Lane = keyof typeof LANES

export interface Stop {
  lane: Lane
  /** Trạm nằm ở đâu: tên file, hoặc việc trình duyệt tự làm. */
  place: string
  code: string
  /** Việc của trạm này, nói cho người mới. */
  does: string
}

/** Một cách hỏng: chỉ cho xem triệu chứng, người chơi đoán trạm. */
export interface Break {
  /** Trạm hỏng, tính từ 0. */
  at: number
  screen: string
  network: string
  log: string
  why: string
  fix: string
}

export interface Trip {
  id: string
  title: string
  story: string
  stops: Stop[]
  breaks: Break[]
  concepts: string[]
}

const RETURN: Stop = { lane: 'net', place: 'Thư trả lời', code: '', does: '' }

export const trips: readonly Trip[] = [
  {
    id: 'login', title: 'Đăng nhập', story: 'Hà gõ email, mật khẩu rồi bấm nút. Lá thư phải đi tới cuốn sổ người dùng rồi mang vé về.',
    concepts: ['trip.login-path', 'trip.find-hop'],
    stops: [
      { lane: 'page', place: 'Login.jsx', code: 'onSubmit → e.preventDefault()', does: 'Giữ trang đứng yên, gom chữ trong hai ô.' },
      { lane: 'net', place: 'fetch', code: 'POST /api/auth/login', does: 'Thư chở email và mật khẩu trong body.' },
      { lane: 'server', place: 'app.js', code: 'app.use(express.json())', does: 'Mở phong bì, đặt ruột thư vào req.body.' },
      { lane: 'db', place: 'users.js', code: 'SELECT … WHERE email = $1', does: 'Tìm người có email đó, lấy ra salt và hash.' },
      { lane: 'server', place: 'auth.js', code: 'timingSafeEqual(a, b)', does: 'Băm mật khẩu vừa gõ rồi so với hash trong sổ.' },
      { lane: 'server', place: 'auth.js', code: 'jwt.sign({ sub }, SECRET)', does: 'Đúng người thì ký một tấm vé có hạn.' },
      { ...RETURN, code: '200 { token }', does: 'Mang vé về cho trình duyệt.' },
      { lane: 'page', place: 'AuthContext.jsx', code: 'setUser(user)', does: 'Cất vé, đổi chữ “Đăng nhập” thành tên Hà.' },
    ],
    breaks: [
      { at: 0, screen: 'Trang chớp một cái rồi hai ô trống trơn.', network: 'GET /login?email=ha@example.com&password=…', log: 'Không có gì', why: 'Form tự tải lại trang trước khi fetch kịp chạy, nên không có POST nào, và mật khẩu còn lộ trên địa chỉ.', fix: 'Gọi e.preventDefault() ở dòng đầu của hàm gửi.' },
      { at: 2, screen: 'Email và mật khẩu là bắt buộc.', network: 'POST /api/auth/login → 400, body gửi lên đầy đủ', log: 'req.body: undefined', why: 'Thư tới đủ ruột mà server thấy rỗng: chưa ai mở phong bì.', fix: 'Đăng ký express.json() trước các route.' },
      { at: 4, screen: 'Email hoặc mật khẩu không đúng.', network: 'POST /api/auth/login → 401', log: 'users: tìm thấy 1 dòng cho ha@example.com', why: 'Sổ có người này rồi, nên email đúng. Trạm trượt là chỗ so mật khẩu, ví dụ băm bằng salt mới thay vì salt trong sổ.', fix: 'Băm lại bằng đúng salt lấy từ sổ rồi mới so.' },
      { at: 7, screen: 'Không có gì đổi, vẫn hiện nút “Đăng nhập”.', network: 'POST /api/auth/login → 200 { token: "eyJ…" }', log: 'Đăng nhập xong: ha@example.com', why: 'Vé đã về tới trình duyệt. Trang nhận mà không cất, không báo cho React vẽ lại.', fix: 'Cất token và gọi setUser sau khi đọc thư.' },
    ],
  },
  {
    id: 'booking', title: 'Đặt sân', story: 'Minh đặt sân 7 lúc 18 giờ. Lá thư phải qua lính gác, qua chỗ kiểm giờ trùng, rồi mới được ghi sổ.',
    concepts: ['trip.booking-path', 'trip.refusal-branch', 'trip.find-hop'],
    stops: [
      { lane: 'page', place: 'BookingForm.jsx', code: 'disabled={sending}', does: 'Khoá nút để bấm đúp không thành hai lượt.' },
      { lane: 'net', place: 'api/client.js', code: 'Authorization: Bearer …', does: 'Gắn vé của Minh vào thư.' },
      { lane: 'server', place: 'auth.js', code: 'requireAuth', does: 'Soi vé: không có hay hết hạn thì 401.' },
      { lane: 'server', place: 'bookings.js', code: 'if (!hours) return 400', does: 'Kiểm ruột thư. Sai thì trả 400 và dừng.' },
      { lane: 'db', place: 'pool.query', code: "client.query('BEGIN')", does: 'Mở một transaction: tất cả hoặc không gì cả.' },
      { lane: 'db', place: 'bookings', code: 'starts < $3 AND ends > $2', does: 'Tìm lượt chồng giờ. Có thì ROLLBACK và trả 409.' },
      { lane: 'db', place: 'bookings', code: 'INSERT … RETURNING id', does: 'Ghi lượt đặt, chủ là người trong vé. Rồi COMMIT.' },
      { ...RETURN, code: '201 { id, total }', does: 'Báo đã tạo, kèm giá do server tính.' },
      { lane: 'page', place: 'MyBookings.jsx', code: 'setItems([b, ...items])', does: 'Vẽ lượt mới vào danh sách.' },
    ],
    breaks: [
      { at: 1, screen: 'Bạn cần đăng nhập.', network: 'POST /api/bookings → 401, không có dòng Authorization', log: 'requireAuth: thiếu token', why: 'Lính gác làm đúng việc. Thư tới cổng mà không mang vé, vì chỗ gửi quên gắn.', fix: 'Gắn Authorization ở hàm gọi API chung.' },
      { at: 5, screen: 'Đặt sân thành công!', network: 'POST /api/bookings → 201 cho cả Minh lẫn Hà', log: 'Hai INSERT cùng sân 7, 18:00', why: 'Cả hai đều được ghi, nghĩa là bước tìm giờ trùng không bắt được gì.', fix: 'Kiểm starts < giờ kết thúc mới và ends > giờ bắt đầu mới, thêm luật chống trùng trong database.' },
      { at: 6, screen: 'Đặt sân thành công!', network: 'POST /api/bookings → 201, customer_id: 9', log: 'Minh có id là 4', why: 'Lượt đặt được ghi cho người số 9. Tên chủ lấy từ body do khách gửi, không phải từ vé.', fix: 'INSERT với req.user.id, bỏ qua customerId trong body.' },
      { at: 8, screen: 'Danh sách vẫn như cũ. F5 thì thấy lượt mới.', network: 'POST /api/bookings → 201 { id: 31 }', log: 'COMMIT', why: 'Sổ đã ghi, thư đã về. Trang không đưa lượt mới vào state nên React không có gì để vẽ.', fix: 'Tạo mảng mới có lượt vừa đặt rồi setItems.' },
    ],
  },
  {
    id: 'pay', title: 'Trả cọc', story: 'Minh trả cọc ở trang của cổng thanh toán. Kết quả quay về qua chính tay Minh, nên trạm nào cũng phải nghi ngờ.',
    concepts: ['pay.hop-checks', 'pay.return-url', 'trip.find-hop'],
    stops: [
      { lane: 'page', place: 'PayButton.jsx', code: 'POST /api/pay { bookingId }', does: 'Chỉ gửi mã lượt đặt, không gửi số tiền.' },
      { lane: 'db', place: 'bookings', code: 'SELECT total …', does: 'Lấy giá thật từ sổ rồi tính 30%.' },
      { lane: 'server', place: 'pay.js', code: 'createHmac(…)', does: 'Ký lên số tiền bằng khoá chung với cổng.' },
      { lane: 'net', place: 'location.href', code: 'Trang của cổng', does: 'Đưa khách sang cổng để trả tiền.' },
      { lane: 'net', place: 'Trình duyệt quay về', code: 'GET /api/pay/return?…&sig=', does: 'Kết quả đi về trên thanh địa chỉ của khách.' },
      { lane: 'server', place: 'pay.js', code: 'timingSafeEqual(sig, mine)', does: 'Tính lại chữ ký. Lệch là có người sửa thư.' },
      { lane: 'db', place: 'bookings', code: 'amount === deposit', does: 'So số tiền đã trả với sổ. Lệch thì 409.' },
      { lane: 'db', place: 'payments', code: 'ON CONFLICT (txn) DO NOTHING', does: 'Ghi mã giao dịch một lần duy nhất.' },
      { lane: 'page', place: 'PayResult.jsx', code: 'GET /api/bookings/31', does: 'Hỏi server trạng thái thật rồi mới báo khách.' },
    ],
    breaks: [
      { at: 1, screen: 'Cổng đòi 1 đồng.', network: 'POST /api/pay { bookingId: 31, amount: 1 } → 200', log: 'Ký: amount=1', why: 'Server ký đúng con số khách gửi lên. Đáng ra nó phải tự lấy giá từ sổ.', fix: 'Bỏ amount trong body, tính cọc từ total trong database.' },
      { at: 5, screen: 'Thanh toán thành công!', network: 'GET /api/pay/return?status=ok&sig=abc → 200', log: 'Cổng: không có giao dịch nào', why: 'Khách tự gõ địa chỉ với chữ ký bịa mà vẫn qua: trạm soi chữ ký không làm việc.', fix: 'Tính lại HMAC rồi so bằng timingSafeEqual, lệch thì 400.' },
      { at: 7, screen: 'Đã trả cọc.', network: 'GET /api/pay/return?…&txn=T9 → 200, gọi 2 lần', log: 'payments: T9, T9', why: 'Khách bấm F5 ở trang quay về, một giao dịch bị ghi hai dòng.', fix: 'Đặt UNIQUE cho txn và ghi bằng ON CONFLICT DO NOTHING.' },
      { at: 8, screen: 'Thanh toán thành công!', network: 'GET /api/pay/return → 409, rồi trang mở /pay-result?status=ok', log: 'Lệch tiền: trả 1, cần 90000', why: 'Server đã từ chối. Trang lại tin chữ status=ok trên địa chỉ.', fix: 'Trang hỏi lại GET /api/bookings/31 và hiện đúng trạng thái đó.' },
    ],
  },
  {
    id: 'photo', title: 'Đăng ảnh sân', story: 'Lan là nhân viên, muốn đăng ảnh sân mới chụp. Ảnh là đồ người lạ đưa vào, nên phải khám trước khi cho vào kho.',
    concepts: ['upload.check-then-write', 'trip.find-hop'],
    stops: [
      { lane: 'page', place: 'PhotoForm.jsx', code: "form.append('photo', file)", does: 'Bỏ file vào FormData.' },
      { lane: 'net', place: 'fetch', code: 'multipart/form-data', does: 'Thư nhiều phần, trình duyệt tự ghi vạch ngăn.' },
      { lane: 'server', place: 'auth.js', code: "requireRole('staff')", does: 'Khách thường thì 403, chưa cần nhận file.' },
      { lane: 'server', place: 'upload.js', code: 'limits: { fileSize }', does: 'Quá nặng thì dừng, trả 413.' },
      { lane: 'server', place: 'upload.js', code: 'FF D8 FF?', does: 'Xem vài byte đầu có đúng là ảnh không.' },
      { lane: 'server', place: 'storage.js', code: 'randomUUID() + ext', does: 'Tự đặt tên mới rồi cất vào kho.' },
      { lane: 'db', place: 'pitches', code: 'SET photo_key = $1', does: 'Sổ chỉ ghi tên file, không ghi cả tấm ảnh.' },
      { ...RETURN, code: '200 { photoUrl }', does: 'Trả địa chỉ để xem ảnh.' },
    ],
    breaks: [
      { at: 1, screen: 'Không đăng được ảnh.', network: "POST /api/pitches/7/photo → 500, Content-Type: multipart/form-data (không có boundary)", log: 'Multipart: Boundary not found', why: 'Có người tự ghi Content-Type nên mất vạch ngăn giữa các phần.', fix: 'Đừng đặt Content-Type khi gửi FormData, để trình duyệt tự ghi.' },
      { at: 2, screen: 'Đã đổi ảnh sân.', network: 'POST /api/pitches/7/photo → 200, vé của Minh (khách)', log: 'Minh đổi ảnh sân 7', why: 'Một khách thường đổi được ảnh của sân: không ai kiểm vai trò.', fix: "Đặt requireRole('staff') ngay trên dòng route." },
      { at: 4, screen: 'Ảnh hiện thành ô vỡ.', network: 'POST …/photo → 200, file: anh.png', log: 'Đã cất: 8f1c.png, 2 KB, bắt đầu bằng “<html>”', why: 'File mang tên ảnh mà ruột là HTML. Server tin tên file, không xem byte đầu.', fix: 'So byte đầu với PNG, JPEG rồi mới cất, sai thì 400.' },
      { at: 5, screen: 'Ảnh sân 3 biến thành ảnh sân 7.', network: 'POST /api/pitches/7/photo → 200, file: san.jpg', log: 'Ghi đè san.jpg', why: 'Hai người gửi file cùng tên, người sau đè người trước vì server giữ tên của khách.', fix: 'Đặt tên bằng randomUUID().' },
    ],
  },
]
