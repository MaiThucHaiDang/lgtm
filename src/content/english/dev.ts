import type { Line } from './types'

// Tiếng Dân Code: nghe cả câu, gõ chữ còn thiếu. Thu bằng tools/voice/make.py, sửa `say` thì thu lại gói đó.
// Máy đọc sai thì chèn phiên âm giữa hai cặp ngoặc vuông: [[ ˈeɪsɪŋk ]].
const it = (id: string, say: string, show: string, vi: string, note: string, ask = say.replace(show, '…')): Line => ({ id, say, show, vi, note, ask })

/** Từ viết một đằng đọc một nẻo. */
const noi = [
  it('k11cache', 'Clear the cache and reload the page.', 'cache', 'Xoá bộ nhớ tạm rồi tải lại trang.', 'Đọc “kash”, không phải “cát-chê”.'),
  it('k11null', 'The value is null, not zero.', 'null', 'Giá trị là null (trống), không phải số 0.', 'Đọc “nâl”, chỉ một tiếng.'),
  it('k11height', 'Set the height to fifty pixels.', 'height', 'Đặt chiều cao là 50 pixel.', 'Đọc “hait”, cùng vần với kite. Viết có e và gh.'),
  it('k11width', 'The width is too small on my phone.', 'width', 'Chiều rộng quá nhỏ trên điện thoại của tôi.', 'Đuôi th: thè nhẹ lưỡi. Đừng quên chữ d.'),
  it('k11queue', 'There are nine jobs in the queue.', 'queue', 'Có chín việc đang xếp hàng.', 'Chỉ đọc “kiu”. Bốn chữ u-e-u-e đứng im.'),
  it('k11suite', 'The test suite takes two minutes.', 'suite', 'Chạy hết bộ kiểm thử mất hai phút.', 'Đọc “x-uýt”, giống hệt sweet (ngọt).'),
  it('k11image', 'This image is too big to upload.', 'image', 'Ảnh này quá to, không tải lên được.', 'Đọc “Í-mịch”. Đuôi age đọc “ịch”.'),
  it('k11false', 'It returns true or false.', 'false', 'Nó trả về đúng hoặc sai.', 'Đọc “fol-s”, cuối có tiếng xì nhẹ.'),
  it('k11async', 'Put [[ ˈeɪsɪŋk ]] before the word function.', 'async', 'Đặt async trước chữ function.', 'Đọc “ÂY-xinh-k”, nhấn ở đầu.', 'Put … before the word function.'),
  it('k11private', 'Is the project public or private?', 'private', 'Dự án này công khai hay riêng tư?', 'Đọc “PRAI-vịt”. Đuôi ate đọc “ịt”, không phải “ây”.'),
  it('k11archive', 'Download the archive and unzip it.', 'archive', 'Tải tệp nén về rồi giải nén.', 'ch ở đây đọc như k: “A-kaiv”.'),
  it('k11schema', 'The database schema has four tables.', 'schema', 'Bản thiết kế của cơ sở dữ liệu có bốn bảng.', 'sch đọc “xk”: “XKI-mờ”.'),
  it('k11parameter', 'This function takes one parameter.', 'parameter', 'Hàm này nhận một tham số.', 'Nhấn ở tiếng thứ hai: “pờ-RA-mi-tờ”.'),
  it('k11array', 'The array has five items.', 'array', 'Mảng này có năm phần tử.', 'Nhấn ở cuối: “ờ-RÂY”. Viết hai chữ r.'),
  it('k11integer', 'The age must be an integer.', 'integer', 'Tuổi phải là số nguyên.', 'g đọc “ch” mềm: “ÍN-ti-chờ”, nhấn ở đầu.'),
  it('k11package', 'Which package should I install?', 'package', 'Tôi nên cài gói nào?', 'Đọc “PA-kịch”. Viết đuôi age.'),
]

/** Đuôi s và ed. */
const duoi = [
  it('k12failed', 'The build failed again.', 'failed', 'Lần đóng gói này lại hỏng nữa rồi.', 'ed sau l chỉ là một tiếng “d” nhẹ.'),
  it('k12fixed', 'I fixed that bug this morning.', 'fixed', 'Sáng nay tôi đã sửa lỗi đó.', 'ed sau x đọc như “t”: “fikst”.'),
  it('k12pushed', 'She pushed the code last night.', 'pushed', 'Tối qua cô ấy đã đẩy code lên.', 'last night là chuyện đã qua, nên có ed.'),
  it('k12merged', 'We merged your branch yesterday.', 'merged', 'Hôm qua tụi mình đã gộp nhánh của bạn.', 'yesterday (hôm qua) là dấu hiệu phải có ed.'),
  it('k12crashed', 'The app crashed twice today.', 'crashed', 'Hôm nay ứng dụng sập hai lần.', 'ed sau sh đọc như “t”: “krasht”.'),
  it('k12passed', 'All the checks passed.', 'passed', 'Mọi bước kiểm tra đều qua.', 'Nghe giống hệt past. Ở đây là pass + ed.'),
  it('k12deleted', 'Someone deleted the wrong file.', 'deleted', 'Ai đó đã xoá nhầm tệp.', 'Gốc có t ở cuối nên ed đọc rõ “ịt”.'),
  it('k12updated', 'I updated the docs last week.', 'updated', 'Tuần trước tôi đã cập nhật tài liệu.', 'Đuôi ed đọc rõ “ịt”: “ắp-ĐÂY-tịt”.'),
  it('k12tests', 'I wrote three tests for it.', 'tests', 'Tôi đã viết ba bài kiểm thử cho nó.', 'three là ba cái, nên tests phải có s.'),
  it('k12requests', 'The server gets a lot of requests.', 'requests', 'Máy chủ nhận rất nhiều yêu cầu.', 'a lot of là rất nhiều, nên có s.'),
  it('k12files', 'Only two files changed.', 'files', 'Chỉ có hai tệp thay đổi.', 's ở đây rung như tiếng ong: “fai-ồz”.'),
  it('k12errors', 'There are no errors in the log.', 'errors', 'Trong nhật ký không có lỗi nào.', 'Nghe are là biết sau đó có s.'),
  it('k12users', "Some users can't log in.", 'users', 'Một số người dùng không đăng nhập được.', 's đầu và s cuối đều đọc “z”: “IU-zờz”.'),
  it('k12changes', 'Please save your changes.', 'changes', 'Hãy lưu các thay đổi của bạn.', 'Thêm hẳn một tiếng: “chên-jiz”.'),
  it('k12packages', 'Some packages are out of date.', 'packages', 'Vài gói đã cũ, cần cập nhật.', 'Thêm một tiếng “iz” ở cuối: “PA-ki-jiz”.'),
  it('k12branches', 'Delete the old branches.', 'branches', 'Xoá các nhánh cũ đi.', 'ch + es đọc “chiz”: “bran-chiz”.'),
]

/** Tên tệp, địa chỉ, lệnh. */
const lenh = [
  it('k13index', 'The home page is index dot HTML.', 'index.html', 'Trang chủ là tệp index.html.', 'dot là dấu chấm, tự hiện ra.', 'The home page is …'),
  it('k13style', 'The colours are in style dot CSS.', 'style.css', 'Màu sắc nằm trong tệp style.css.', 'CSS đọc từng chữ: C, S, S.', 'The colours are in …'),
  it('k13app', 'Open app dot JS.', 'app.js', 'Mở tệp app.js.', 'J đọc “chây”.', 'Open …'),
  it('k13package', 'Your scripts are in package dot JSON.', 'package.json', 'Các lệnh tắt nằm trong package.json.', 'JSON đọc “CHÂY-xon”, viết bốn chữ.', 'Your scripts are in …'),
  it('k13env', 'Never share your dot env file.', '.env', 'Đừng bao giờ đưa tệp .env cho ai.', 'Tệp này thường chứa mật khẩu.', 'Never share your … file.'),
  it('k13readme', 'Start with the readme.', 'README', 'Hãy đọc tệp README trước.', 'Là read me (đọc tôi đi) viết dính liền.', 'Start with the …'),
  it('k13l3000', 'Open localhost, colon, three thousand.', 'localhost:3000', 'Mở địa chỉ localhost:3000.', 'colon là dấu hai chấm.', 'Open …'),
  it('k13p8080', 'The server runs on port eighty eighty.', '8080', 'Máy chủ chạy ở cổng 8080.', 'Số cổng hay đọc từng cặp: eighty, eighty.', 'The server runs on port …'),
  it('k13ip', 'It only listens on one two seven dot oh dot oh dot one.', '127.0.0.1', 'Nó chỉ nghe ở địa chỉ 127.0.0.1, tức là chính máy này.', 'oh là số 0.', 'It only listens on …'),
  it('k13e404', 'I keep getting a four oh four.', '404', 'Tôi cứ gặp lỗi 404 hoài.', '404: không tìm thấy trang.', 'I keep getting a …'),
  it('k13v210', 'Upgrade to version two point one point oh.', '2.1.0', 'Nâng cấp lên bản 2.1.0.', 'Trong số phiên bản, dấu chấm hay đọc là point.', 'Upgrade to version …'),
  it('k13api', 'Send a GET request to slash API slash users.', '/api/users', 'Gửi yêu cầu GET tới /api/users.', 'slash là gạch chéo /. Nhớ users có s.', 'Send a GET request to …'),
  it('k13userid', 'The column is called user underscore ID.', 'user_id', 'Cột đó tên là user_id.', 'underscore là gạch dưới.', 'The column is called …'),
  it('k13dark', 'My branch is called dark dash mode.', 'dark-mode', 'Nhánh của tôi tên là dark-mode.', 'dash là gạch ngang, cũng gọi là hyphen.', 'My branch is called …'),
  it('k13npmi', 'First, run npm install.', 'npm install', 'Trước hết, chạy npm install.', 'npm đọc từng chữ: N, P, M.', 'First, run …'),
  it('k13push', "Run git push when you're ready.", 'git push', 'Khi nào sẵn sàng thì chạy git push.', 'git có g cứng như “ghít”.', "Run … when you're ready."),
]

/** Báo lỗi có thật, đọc lược dấu nháy và tên tệp. */
const loi = [
  it('k14undef', 'Cannot read properties of undefined.', 'undefined', 'Không đọc được thuộc tính của undefined.', 'Thứ đứng trước dấu chấm chưa có giá trị.'),
  it('k14defined', 'User is not defined.', 'defined', 'user chưa được khai báo.', 'Thường do gõ sai tên hoặc quên khai báo biến.'),
  it('k14function', 'Items dot map is not a function.', 'function', 'items.map không phải là một hàm.', 'items có lẽ không phải mảng, nên không có map.', 'items.map is not a …'),
  it('k14constant', 'Assignment to constant variable.', 'constant', 'Gán lại cho một biến hằng.', 'Khai báo bằng const thì không gán lại được.'),
  it('k14input', 'Unexpected end of JSON input.', 'input', 'Dữ liệu JSON hết giữa chừng.', 'Chuỗi JSON bị trống hoặc bị cụt.'),
  it('k14token', 'Invalid or unexpected token.', 'token', 'Có ký hiệu sai hoặc nằm sai chỗ.', 'Tìm dấu nháy, dấu ngoặc bị thiếu.'),
  it('k14exceeded', 'Maximum call stack size exceeded.', 'exceeded', 'Vượt quá số lần gọi hàm chồng lên nhau.', 'Hay gặp khi hàm tự gọi mình mãi không dừng.'),
  it('k14module', 'Cannot find module Express.', 'module', 'Không tìm thấy gói express.', 'Thường do quên chạy npm install.'),
  it('k14denied', 'Permission denied.', 'denied', 'Không được phép.', 'Bạn chưa có quyền với tệp đó.'),
  it('k14missing', 'Error. Missing script: start.', 'Missing', 'Lỗi: thiếu lệnh tên là start.', 'Xem mục scripts trong package.json.'),
  it('k14refused', 'Connection refused.', 'refused', 'Kết nối bị từ chối.', 'Thường do máy chủ chưa bật, hoặc sai số cổng.'),
  it('k14unique', 'Unique constraint failed: users dot email.', 'constraint', 'Cột email của bảng users không được trùng.', 'Email này đã có trong bảng rồi.', 'Unique … failed: users.email'),
  it('k14address', 'Error. The address is already in use.', 'already', 'Lỗi: địa chỉ này đang có người dùng rồi.', 'Có chương trình khác đang chiếm cổng đó.'),
  it('k14table', 'No such table: users.', 'table', 'Không có bảng nào tên là users.', 'No such…: không hề có… như vậy.'),
  it('k14conflicts', 'Fix conflicts and then commit the result.', 'conflicts', 'Sửa các chỗ xung đột rồi commit kết quả.', 'Hai người sửa cùng một chỗ, Git không biết chọn ai.'),
  it('k14blocked', 'The request was blocked by CORS policy.', 'blocked', 'Yêu cầu bị luật CORS chặn lại.', 'CORS đọc “koz”. Trình duyệt là bên chặn.'),
]

/** Họp đứng mỗi sáng. */
const hop = [
  it('k15finished', 'Yesterday I finished the login page.', 'finished', 'Hôm qua tôi đã làm xong trang đăng nhập.', 'Hôm qua thì có ed. Ở đây đọc như “t”.'),
  it('k15search', "Today I'm working on the search box.", 'search', 'Hôm nay tôi làm ô tìm kiếm.', 'working on: đang làm cái gì đó.'),
  it('k15stuck', "I'm still stuck on the payment form.", 'stuck', 'Tôi vẫn đang kẹt ở biểu mẫu thanh toán.', 'stuck: kẹt, chưa biết làm tiếp sao.'),
  it('k15waiting', "I'm still waiting for a review.", 'waiting', 'Tôi vẫn đang chờ người xem code.', 'waiting for: chờ ai hoặc chờ cái gì.'),
  it('k15nothing', "There's nothing blocking me today.", 'nothing', 'Hôm nay không có gì cản tôi cả.', 'Câu này nghĩa là mọi thứ ổn.'),
  it('k15ticket', "I'll take the next ticket after lunch.", 'ticket', 'Ăn trưa xong tôi sẽ nhận việc tiếp theo.', 'ticket ở đây là phiếu việc, không phải vé.'),
  it('k15ready', "The design isn't ready yet.", 'ready', 'Bản thiết kế vẫn chưa xong.', 'not… yet: vẫn chưa.'),
  it('k15track', "We're on track for Friday's demo.", 'track', 'Tụi mình đang kịp tiến độ cho buổi demo thứ Sáu.', 'on track: đang đúng kế hoạch.'),
  it('k15look', 'Could you have a look at my pull request?', 'look', 'Bạn xem giúp pull request của tôi được không?', 'have a look: xem qua một chút.'),
  it('k15pick', 'Can anyone pick up this bug?', 'pick', 'Có ai nhận sửa lỗi này không?', 'pick up a bug: nhận lỗi đó về làm.'),
  it('k15machine', 'It works on my machine.', 'machine', 'Trên máy tôi thì chạy được mà.', 'Câu nói đùa nổi tiếng nhất của dân code.'),
  it('k15reproduce', "I can't reproduce the bug.", 'reproduce', 'Tôi không làm cho lỗi đó hiện lại được.', 're là lại: làm cho nó xảy ra lần nữa.'),
  it('k15roll', "Let's roll back to the last version.", 'roll', 'Mình quay về phiên bản trước đi.', 'roll back: lùi về bản cũ còn chạy tốt.'),
  it('k15ship', 'We want to ship it by Friday.', 'ship', 'Tụi mình muốn phát hành trước cuối ngày thứ Sáu.', 'ship: đưa sản phẩm tới tay người dùng.'),
  it('k15mute', "Sorry, you're on mute.", 'mute', 'Xin lỗi, bạn đang tắt tiếng kìa.', 'mute đọc “miu-t”.'),
  it('k15share', 'Can you share your screen?', 'share', 'Bạn chiếu màn hình được không?', 'Câu nghe trong mọi buổi họp qua mạng.'),
]

/** Đổi ý giữa chừng. */
const chot = [
  it('k16demo', "The demo's on Thursday. Sorry, Friday.", 'Friday', 'Buổi demo vào thứ Năm. Xin lỗi, thứ Sáu.', 'Sorry huỷ chữ Thursday.', 'Demo day: …'),
  it('k16ticket', "It's ticket three one five. Sorry, three five one.", '351', 'Phiếu số 315. Xin lỗi, 351.', 'Nghe lại từng số, đừng đoán.', 'Ticket number: …'),
  it('k16time', "Let's meet at half past two. Actually, make it quarter to three.", '2:45', 'Gặp lúc 2 giờ 30. À, đổi thành 3 giờ kém 15 đi.', 'quarter to three: còn 15 phút nữa tới 3 giờ.', 'Meeting time: …'),
  it('k16port', 'It runs on port three thousand. No, wait, five thousand.', '5000', 'Nó chạy ở cổng 3000. Khoan, không, 5000.', 'No, wait: khoan đã, nói lại.', 'Port: …'),
  it('k16bugs', 'We have fifteen open bugs. Let me check. No, fifty.', '50', 'Còn 15 lỗi chưa sửa. Để xem lại. Không, 50.', 'fifTEEN có đuôi dài, FIFty đuôi cụt.', 'Open bugs: …'),
  it('k16daniel', "Give it to Anna. Oh, she's away this week. Give it to Daniel.", 'Daniel', 'Giao cho Anna. À, tuần này cô ấy nghỉ. Giao cho Daniel.', "she's away: cô ấy không có mặt.", 'Assigned to: …'),
  it('k16password', 'Passwords need eight characters. No, sorry, they changed it to twelve.', '12', 'Mật khẩu cần 8 ký tự. À không, họ đổi thành 12 rồi.', 'changed it to: đã đổi thành.', 'Password length: … characters'),
  it('k16room', "We're in room four B. Sorry, four D. D for dog.", '4D', 'Mình ở phòng 4B. Xin lỗi, 4D. D như trong dog.', 'B và D rất dễ nhầm, nên mới nói thêm dog.', 'Room: …'),
  it('k16branch', "The branch is login dash page. No, that's the old one. It's login dash form.", 'login-form', 'Nhánh là login-page. Không, cái đó cũ rồi. Là login-form.', 'the old one: cái cũ, bỏ đi.', 'Branch: …'),
  it('k16release', "We wanted to release it on the thirteenth, but now it's the thirtieth.", '30', 'Tính phát hành ngày 13, nhưng giờ là ngày 30.', 'but now: bây giờ mới là đáp án.', 'Release date: the …th'),
  it('k16green', 'Make the button blue. Actually, green looks better.', 'green', 'Làm nút màu xanh dương đi. Thật ra xanh lá đẹp hơn.', 'looks better: trông đẹp hơn, tức là chọn nó.', 'Button colour: …'),
  it('k16seconds', 'The page used to load in forty seconds. Now it takes fourteen.', '14', 'Trước đây trang tải mất 40 giây. Giờ chỉ còn 14.', 'used to: hồi trước thôi, giờ hết rồi.', 'Load time now: … seconds'),
  it('k16error', 'It says four oh three. Let me read that again. Four oh one.', '401', 'Nó báo 403. Để đọc lại đã. 401.', '401 là chưa đăng nhập, 403 là không có quyền.', 'Error code: …'),
  it('k16svg', 'Send me the logo as a PNG. Actually, an SVG would be better.', 'SVG', 'Gửi tôi logo dạng PNG. À, SVG thì tốt hơn.', 'SVG phóng to không bị vỡ hình.', 'File type: …'),
  it('k16emily', "Sam was going to write the tests, but he's ill, so Emily will do it.", 'Emily', 'Sam định viết kiểm thử, nhưng bạn ấy ốm nên Emily làm.', 'was going to: đã định làm, nhưng không làm nữa.', 'Tests: …'),
  it('k16days', "We've got two weeks left. No, hang on, the deadline's moved. Just ten days.", '10', 'Còn hai tuần nữa. Khoan, hạn dời rồi. Chỉ còn mười ngày.', 'hang on: khoan đã. Nghe tiếp mới có đáp án.', 'Time left: … days'),
]

/** Từ lẻ cho phần Luyện tai, không ra trong trận. */
const u = (id: string, show: string, say = show): Line => ({ id, say, show })
const luyen = [
  u('u1cache', 'cache'), u('u1queue', 'queue'), u('u1height', 'height'), u('u1width', 'width'), u('u1null', 'null'), u('u1async', 'async', '[[ ˈeɪsɪŋk ]]'), u('u1image', 'image'), u('u1package', 'package'),
  u('u2test', 'test'), u('u2tests', 'tests'), u('u2fix', 'fix'), u('u2fixed', 'fixed'), u('u2delete', 'delete'), u('u2deleted', 'deleted'), u('u2change', 'change'), u('u2changes', 'changes'),
  u('u3dot', 'dot'), u('u3slash', 'slash'), u('u3dash', 'dash'), u('u3underscore', 'underscore'), u('u3json', 'JSON'), u('u3env', '.env', 'dot env'),
  u('u4defined', 'defined'), u('u4undefined', 'undefined'), u('u4valid', 'valid'), u('u4invalid', 'invalid'), u('u4denied', 'denied'), u('u4refused', 'refused'), u('u4missing', 'missing'), u('u4exceeded', 'exceeded'),
]

export const devGroups = { noi, duoi, lenh, loi, hop, chot, luyen }
