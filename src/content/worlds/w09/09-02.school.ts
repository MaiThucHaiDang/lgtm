import { at, defineChapter, pic } from '../../define'
import type { PipeItem, PipeRequest } from '../../schema'

const json: PipeItem = { id: 'json', tag: 'JSON', say: 'Trạm mở phong bì', code: 'app.use(express.json())', acts: { type: 'json' } }
const post: PipeItem = {
  id: 'post', tag: 'ĐẶT SÂN', say: 'Trạm đặt sân', code: "app.post('/api/bookings', create)",
  acts: { type: 'route', method: 'POST', path: '/api/bookings', needsBody: true, status: 201 },
}
const list: PipeItem = {
  id: 'list', tag: 'XEM SÂN', say: 'Trạm xem sân', code: "app.get('/api/pitches', list)",
  acts: { type: 'route', method: 'GET', path: '/api/pitches', status: 200 },
}
const gone: PipeItem = { id: 'gone', tag: '404', say: 'Trạm “không có thứ này”', code: 'app.use(notFound)', acts: { type: 'notFound' } }
const fail: PipeItem = { id: 'fail', tag: 'LƯỚI', say: 'Lưới hứng lỗi', code: 'app.use(errorHandler)', acts: { type: 'error' } }

// Chương nối cho xem code trần như lúc đánh thật, nên các trạm dưới đây không kèm lời dịch.
const bare = (item: PipeItem): PipeItem => ({ ...item, say: undefined })
const guardAll: PipeItem = { id: 'guard', tag: 'GÁC', code: "app.use('/api', requireAuth)", acts: { type: 'guard', path: '/api' } }

const book: PipeRequest = { label: 'POST /api/bookings', say: 'Đặt một sân', method: 'POST', path: '/api/bookings', body: 'ok', expect: 201 }
const torn: PipeRequest = { label: 'POST, body hỏng', say: 'Đặt sân, phong bì rách', method: 'POST', path: '/api/bookings', body: 'broken', expect: 400 }
const broke: PipeRequest = { label: 'POST, sổ hỏng', say: 'Đặt sân, sổ bị hỏng', method: 'POST', path: '/api/bookings', body: 'ok', crash: true, expect: 500 }
const see: PipeRequest = { label: 'GET /api/pitches', say: 'Xem các sân', method: 'GET', path: '/api/pitches', expect: 200 }
const dino: PipeRequest = { label: 'GET /api/dinosaurs', say: 'Xem khủng long', method: 'GET', path: '/api/dinosaurs', expect: 404 }

export default [
  defineChapter({
    title: 'Dây chuyền xử lý thư',
    scenes: [
      {
        text: 'Bên trong server có một dây chuyền như trong nhà máy. Lá thư hỏi nằm trên băng chuyền, đi qua từng trạm một, từ đầu tới cuối.',
        pic: pic('factory', at('belt', 160, 134), at('station', 70, 126), at('station', 160, 126, { color: 'good' }), at('station', 250, 126, { color: 'gold' }), at('letter', 14, 114, { to: [306, 114], size: 0.9 })),
      },
      {
        text: 'Mỗi trạm làm một việc nhỏ. Dân làm web gọi mỗi trạm là middleware. Bộ đồ nghề để ráp dây chuyền tên là Express. Nghe oai vậy thôi, chỉ là các trạm nối nhau.',
        pic: pic('factory', at('belt', 160, 134), at('station', 80, 126, { text: 'mở thư' }), at('station', 160, 126, { text: 'soi vé', color: 'good' }), at('station', 240, 126, { text: 'trả lời', color: 'gold' }), at('sign', 160, 28, { text: 'middleware = một trạm' })),
      },
      {
        text: 'Mỗi trạm có hai lựa chọn. Một là tự trả lời lá thư, thế là xong. Hai là làm việc của mình rồi hô “Tiếp!” để đẩy thư sang trạm sau.',
        pic: pic('factory', at('belt', 160, 134), at('station', 82, 126), at('station', 238, 126, { color: 'good' }), at('letter', 112, 114, { to: [206, 114] }), at('bubble', 92, 40, { text: 'Tiếp!' }), at('reply', 262, 40, { text: '200', size: 0.75, move: 'bob' })),
      },
      {
        text: 'Tiếng hô “Tiếp!” viết trong code là next(). Trạm nào không trả lời mà cũng quên hô, thì lá thư kẹt luôn ở đó. Người gửi cứ chờ mãi, chờ mãi…',
        pic: pic('factory', at('belt', 160, 134), at('station', 140, 126, { color: 'bad' }), at('letter', 176, 112, { move: 'shake' }), at('station', 246, 126), at('minh', 44, 168, { size: 0.8 }), at('bubble', 74, 52, { text: 'Sao lâu thế nhỉ?' })),
      },
    ],
    questions: [
      {
        id: '09-02-s1a', kind: 'parry', difficulty: 1, intent: 'Giật lá thư',
        prompt: 'Trạm A làm xong việc rồi hô “Tiếp!”, tức là gọi next(). Lá thư đi đâu?',
        options: ['Sang trạm ngay sau nó', 'Quay về trạm đầu tiên', 'Bay thẳng tới trạm cuối'], answer: 'Sang trạm ngay sau nó',
        pic: pic('factory', at('belt', 160, 134), at('station', 60, 126, { text: 'A' }), at('station', 160, 126, { text: 'B', color: 'good' }), at('station', 260, 126, { text: 'C', color: 'gold' }), at('bubble', 72, 42, { text: 'Tiếp!' }), at('letter', 92, 112, { move: 'shake' })),
        needs: ['express.pipeline'],
        hint: 'Băng chuyền chạy theo thứ tự nào?',
        explain: 'Thư đi lần lượt từng trạm. next() đẩy nó sang trạm kế tiếp.',
        whyWrong: {
          'Quay về trạm đầu tiên': 'Băng chuyền chỉ chạy một chiều, từ đầu tới cuối.',
          'Bay thẳng tới trạm cuối': 'Không nhảy cóc được đâu. Phải qua từng trạm một.',
        },
        source: ['S10 §11', '§6'], verified: 'slide',
      },
      {
        id: '09-02-s1b', kind: 'parry', difficulty: 1, intent: 'Trả lời hai lần',
        prompt: 'Trạm B đã viết thư trả lời, và không hô “Tiếp!”. Trạm C đứng sau có nhận được lá thư không?',
        options: ['Không, thư dừng ở B rồi', 'Có, trạm nào cũng nhận'], answer: 'Không, thư dừng ở B rồi',
        pic: pic('factory', at('belt', 160, 134), at('station', 60, 126, { text: 'A' }), at('station', 160, 126, { text: 'B', color: 'good' }), at('station', 260, 126, { text: 'C', color: 'gold' }), at('reply', 176, 46, { text: '200', size: 0.8, move: 'bob' }), at('big', 264, 44, { text: '?' })),
        needs: ['express.pipeline'],
        hint: 'Trả lời xong rồi thì còn việc gì cho trạm sau nữa không?',
        explain: 'Đã trả lời là xong. Những trạm phía sau không hề biết có lá thư này.',
        whyWrong: { 'Có, trạm nào cũng nhận': 'Chỉ khi có người hô “Tiếp!” thì thư mới đi tiếp. B trả lời luôn rồi.' },
        source: ['S10 §11', '§6'], verified: 'slide',
      },
      {
        id: '09-02-s1c', kind: 'parry', difficulty: 1, intent: 'Bịt miệng một trạm',
        prompt: 'Một trạm không trả lời, cũng quên hô “Tiếp!”. Minh thấy gì trên điện thoại?',
        options: ['Vòng xoay chờ, chờ mãi', 'Danh sách sân như thường', 'Lá thư tự đi tiếp'], answer: 'Vòng xoay chờ, chờ mãi',
        pic: pic('factory', at('belt', 160, 134), at('station', 190, 126, { color: 'bad' }), at('letter', 222, 112, { move: 'shake' }), at('minh', 56, 168), at('phone', 102, 168)),
        needs: ['express.pipeline'],
        hint: 'Thư đang nằm ở đâu? Còn ai đẩy nó đi nữa không?',
        explain: 'Thư kẹt ở trạm đó. Không ai trả lời nên điện thoại cứ quay vòng vòng.',
        whyWrong: {
          'Danh sách sân như thường': 'Phải có một trạm viết thư trả lời thì mới có danh sách.',
          'Lá thư tự đi tiếp': 'Thư không có chân. Trạm phải gọi next() thì nó mới đi.',
        },
        source: ['S10 §13', 'S10 §11'], verified: 'slide',
      },
    ],
  }),
  defineChapter({
    title: 'Mở phong bì trước đã',
    scenes: [
      {
        text: 'Khi Minh đặt sân, lá thư mang theo một phong bì dán kín. Trong đó ghi: sân nào, mấy giờ. Phần ghi bên trong ấy gọi là body.',
        pic: pic('factory', at('minh', 58, 168, { size: 1.1 }), at('envelope', 158, 118, { size: 1.5, move: 'bob' }), at('paper', 256, 66, { text: 'Sân A1 lúc 19 giờ' }), at('sign', 256, 122, { text: 'body = phần bên trong' })),
      },
      {
        text: 'Có một trạm chuyên mở phong bì. Nó lấy tờ giấy ra, đặt lên khay cho trạm sau đọc. Trong code, trạm này tên là express.json(), còn cái khay tên là req.body.',
        pic: pic('factory', at('belt', 160, 134), at('envelope', 26, 112, { to: [72, 112], size: 0.8 }), at('station', 116, 126, { text: 'mở phong bì' }), at('arrow', 176, 96), at('tray', 246, 122, { text: 'Sân A1', size: 1.5 })),
      },
      {
        text: 'Trạm đặt sân phải đọc tờ giấy trên khay. Nếu nó đứng trước trạm mở phong bì thì khay trống trơn. Nó hoảng quá, nổ luôn, và đáp số 500.',
        pic: pic('factory', at('belt', 160, 134), at('tray', 48, 124, { size: 1.1 }), at('station', 124, 126, { text: 'đặt sân', color: 'bad', move: 'shake' }), at('station', 260, 126, { text: 'mở phong bì' }), at('bubble', 146, 42, { text: 'Ơ, khay trống?!' }), at('reply', 252, 44, { text: '500', size: 0.8 })),
      },
      {
        text: 'Số bắt đầu bằng 5 nghĩa là: “Lỗi do server, không phải do bạn”. Khác với số bắt đầu bằng 4, là lỗi ở lời hỏi.',
        pic: pic('factory', at('server', 70, 168, { move: 'shake' }), at('bubble', 108, 44, { text: 'Hu hu, lỗi của tôi!' }), at('reply', 230, 96, { text: '500', size: 1.7 })),
      },
    ],
    questions: [
      {
        id: '09-02-s2a', kind: 'parry', difficulty: 1, intent: 'Dán chặt phong bì',
        prompt: 'Trạm express.json() làm việc gì?',
        options: ['Mở phong bì, đặt giấy lên khay', 'Viết thư trả lời cho Minh', 'Vứt lá thư đi'], answer: 'Mở phong bì, đặt giấy lên khay',
        pic: pic('factory', at('belt', 160, 134), at('envelope', 60, 110), at('station', 150, 126, { text: '?' }), at('tray', 254, 124, { text: 'Sân A1', size: 1.3 })),
        needs: ['express.body-first'],
        hint: 'Thứ gì có trên khay req.body thì phải có người đặt lên.',
        explain: 'Nó đọc body rồi đặt vào req.body, để trạm sau dùng.',
        whyWrong: {
          'Viết thư trả lời cho Minh': 'Việc đó là của trạm đặt sân. Trạm này chỉ mở phong bì rồi hô “Tiếp!”.',
          'Vứt lá thư đi': 'Trời ơi, đừng! Thư còn phải đi tiếp mà.',
        },
        source: ['S10 §13', 'S09 §5'], verified: 'slide',
      },
      {
        id: '09-02-s2b', kind: 'order', difficulty: 1, intent: 'Đảo chỗ hai trạm',
        prompt: 'Xếp hai trạm cho đúng, để Minh đặt được sân. Kéo để dời, hoặc chạm vào cả hai để đổi chỗ.',
        items: [json, post], validOrders: [['json', 'post']], simulate: [book],
        pic: pic('factory', at('belt', 160, 134), at('envelope', 28, 112, { to: [66, 112], size: 0.8 }), at('station', 116, 126, { text: '1' }), at('station', 220, 126, { text: '2', color: 'good' }), at('minh', 292, 168, { size: 0.7 })),
        needs: ['express.body-first', 'express.pipeline'],
        hint: 'Trạm đặt sân cần đọc tờ giấy. Ai lấy tờ giấy ra khỏi phong bì?',
        explain: 'Mở phong bì trước, đọc tờ giấy sau. Đặt sân thành công thì đáp 201.',
        whyWrong: {},
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-02-s2c', kind: 'parry', difficulty: 1, intent: 'Nổ số 500',
        prompt: 'Ai đặt sân cũng nhận số 500, vì khay req.body trống trơn. Sửa thế nào?',
        options: ['Đưa trạm mở phong bì lên trước', 'Bảo Minh bấm lại thật mạnh', 'Bỏ luôn trạm mở phong bì'], answer: 'Đưa trạm mở phong bì lên trước',
        pic: pic('factory', at('belt', 160, 134), at('tray', 60, 124, { size: 1.2 }), at('station', 150, 126, { text: 'đặt sân', color: 'bad', move: 'shake' }), at('station', 260, 126, { text: 'mở phong bì' })),
        needs: ['express.body-first'],
        hint: 'Khay trống vì chưa ai làm việc gì?',
        explain: 'Trạm mở phong bì phải đứng trước trạm cần đọc tờ giấy.',
        whyWrong: {
          'Bảo Minh bấm lại thật mạnh': 'Bấm mạnh thì khay vẫn trống. Số 500 là lỗi của server, không phải của Minh.',
          'Bỏ luôn trạm mở phong bì': 'Vậy thì phong bì không bao giờ được mở.',
        },
        source: ['S10 §13'], verified: 'slide',
      },
    ],
  }),
  defineChapter({
    title: 'Trạm “không có thứ này”',
    scenes: [
      {
        text: 'Trạm trả lời cho đúng một loại thư gọi là route. Ví dụ: một route lo việc xem sân, một route lo việc đặt sân.',
        pic: pic('factory', at('belt', 160, 134), at('station', 96, 126, { text: 'xem sân', color: 'good' }), at('station', 224, 126, { text: 'đặt sân', color: 'gold' }), at('sign', 160, 30, { text: 'route = trạm lo một loại thư' })),
      },
      {
        text: 'Có bạn gửi thư: “Cho xem khủng long”. Trạm xem sân bảo không phải việc của mình. Trạm đặt sân cũng vậy. Thư đi hết dây chuyền mà không ai nhận.',
        pic: pic('factory', at('belt', 160, 134), at('station', 116, 126, { text: 'xem sân', color: 'good' }), at('station', 204, 126, { text: 'đặt sân', color: 'gold' }), at('dino', 40, 128, { size: 0.75 }), at('letter', 60, 112, { to: [292, 112], size: 0.8 }), at('bubble', 212, 40, { text: 'Đâu phải việc tôi!' })),
      },
      {
        text: 'Nên ta đặt thêm một trạm ở sau tất cả các route. Thư nào lạc tới đây, nó đáp luôn: 404, “Không có thứ này đâu”.',
        pic: pic('factory', at('belt', 160, 134), at('station', 50, 126, { text: 'xem sân', color: 'good' }), at('station', 134, 126, { text: 'đặt sân', color: 'gold' }), at('station', 224, 126, { text: '404', color: 'bad' }), at('reply', 284, 80, { text: '404', move: 'bob' })),
      },
      {
        text: 'Coi chừng: trạm này đáp 404 cho mọi lá thư nó gặp. Đặt nó lên đầu thì các trạm sau ngồi chơi cả ngày, vì chẳng lá thư nào tới được.',
        pic: pic('factory', at('belt', 160, 134), at('station', 60, 126, { text: '404', color: 'bad' }), at('letter', 14, 108, { size: 0.8 }), at('reply', 82, 40, { text: '404', size: 0.8, move: 'bob' }), at('station', 170, 126, { text: 'xem sân', color: 'good' }), at('station', 260, 126, { text: 'đặt sân', color: 'gold' }), at('bubble', 218, 44, { text: 'Buồn ngủ quá…' })),
      },
    ],
    questions: [
      {
        id: '09-02-s3a', kind: 'parry', difficulty: 1, intent: 'Thả khủng long',
        prompt: 'Có người gửi thư xin xem khủng long. App chỉ biết xem sân và đặt sân. Đáp số mấy?',
        options: ['404: Không có thứ này', '200: Của bạn đây!', '500: Lỗi do server'], answer: '404: Không có thứ này',
        pic: pic('factory', at('dino', 80, 166, { size: 1.3, move: 'hop' }), at('letter', 140, 92, { to: [214, 92] }), at('server', 268, 168)),
        needs: ['express.last-two', 'http.status-groups'],
        hint: 'Có trạm nào lo việc khủng long không?',
        explain: 'Không route nào nhận, nên trạm cuối đáp 404.',
        whyWrong: {
          '200: Của bạn đây!': 'Giá mà có khủng long thật để đưa!',
          '500: Lỗi do server': 'Server vẫn khoẻ mà. Chỉ là người ta hỏi thứ không có.',
        },
        source: ['S09 §7'], verified: 'slide',
      },
      {
        id: '09-02-s3b', kind: 'parry', difficulty: 1, intent: 'Chen lên đầu hàng',
        prompt: 'Ai đó đặt trạm 404 lên đầu dây chuyền. Minh xin xem sân thì nhận được gì?',
        options: ['404, dù trạm xem sân có thật', '200, như bình thường', 'Hai lá thư trả lời'], answer: '404, dù trạm xem sân có thật',
        pic: pic('factory', at('belt', 160, 134), at('station', 100, 126, { text: '404', color: 'bad' }), at('station', 210, 126, { text: 'xem sân', color: 'good' }), at('letter', 14, 110, { to: [58, 110], size: 0.9 }), at('minh', 290, 168, { size: 0.75 })),
        needs: ['express.pipeline', 'express.last-two'],
        hint: 'Lá thư gặp trạm nào trước? Trạm đó làm gì với mọi lá thư?',
        explain: 'Thư gặp trạm 404 trước, bị đáp luôn, không bao giờ tới được trạm xem sân.',
        whyWrong: {
          '200, như bình thường': 'Muốn vậy thư phải tới được trạm xem sân. Nó bị chặn từ đầu rồi.',
          'Hai lá thư trả lời': 'Mỗi lá thư hỏi chỉ được trả lời một lần.',
        },
        source: ['S10 §13'], verified: 'slide',
      },
      {
        id: '09-02-s3c', kind: 'order', difficulty: 1, intent: 'Xáo ba trạm',
        prompt: 'Xếp ba trạm: đặt sân phải được (201), hỏi khủng long thì đáp 404.',
        items: [json, post, gone], validOrders: [['json', 'post', 'gone']], simulate: [book, dino],
        pic: pic('factory', at('belt', 160, 134), at('envelope', 22, 112, { size: 0.7 }), at('station', 90, 126, { text: '1' }), at('station', 170, 126, { text: '2', color: 'good' }), at('station', 250, 126, { text: '3', color: 'gold' })),
        needs: ['express.pipeline', 'express.body-first', 'express.last-two'],
        hint: 'Mở phong bì rồi mới đọc. Còn trạm nói “không có” thì phải đợi mọi người trả lời xong đã.',
        explain: 'Mở phong bì, rồi đặt sân, rồi mới tới trạm 404.',
        whyWrong: {},
        source: ['S09 §7', 'S10 §11'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Tấm lưới hứng lỗi',
    scenes: [
      {
        text: 'Đôi khi có trạm bị nổ: phong bì rách không đọc được, hay cuốn sổ bị hỏng. Lúc nổ, một cục lỗi văng ra và lăn xuống phía cuối dây chuyền.',
        pic: pic('factory', at('belt', 160, 134), at('station', 70, 126, { color: 'bad', move: 'shake' }), at('bomb', 104, 106, { to: [290, 106], move: 'spin' }), at('station', 190, 126)),
      },
      {
        text: 'Ta căng một tấm lưới ở cuối để hứng cục lỗi. Lưới đổi nó thành lời xin lỗi lịch sự gửi cho người dùng. Trong code, lưới tên là error handler.',
        pic: pic('factory', at('belt', 160, 134), at('station', 54, 126, { color: 'bad' }), at('bomb', 90, 92, { to: [206, 92], move: 'spin' }), at('net', 214, 128, { size: 1.15 }), at('bubble', 236, 40, { text: 'Xin lỗi nha, thử lại sau!' })),
      },
      {
        text: 'Nếu căng lưới ở đầu dây chuyền thì sao? Chẳng hứng được gì, vì cục lỗi chỉ lăn về cuối. Nên tấm lưới phải ở dưới mọi trạm có thể nổ.',
        pic: pic('factory', at('belt', 160, 134), at('net', 54, 128, { size: 0.9 }), at('station', 150, 126, { color: 'bad', move: 'shake' }), at('bomb', 180, 100, { to: [310, 100], move: 'spin' }), at('cross', 54, 62, { move: 'pulse' })),
      },
      {
        text: 'Làm sao Express biết đâu là tấm lưới? Nó đếm! Trạm thường có ba món trong ngoặc. Lưới có đúng bốn món, và món đầu là err, nghĩa là cục lỗi.',
        pic: pic('factory', at('station', 66, 146), at('net', 236, 148), at('sign', 66, 62, { text: '3 món: trạm' }), at('sign', 236, 62, { text: '4 món: lưới', color: 'good' }), at('bomb', 236, 100, { size: 0.8, move: 'drop' })),
        code: [
          { line: '(req, res, next)', say: 'Trạm thường: thư hỏi, thư trả lời, tiếng hô “Tiếp!”' },
          { line: '(err, req, res, next)', say: 'Tấm lưới: thêm cục lỗi đứng đầu' },
        ],
      },
    ],
    questions: [
      {
        id: '09-02-s4a', kind: 'parry', difficulty: 1, intent: 'Ném cục lỗi',
        prompt: 'Căng tấm lưới hứng lỗi ở đâu thì đúng?',
        options: ['Cuối, sau mọi trạm có thể nổ', 'Đầu tiên, cho chắc ăn', 'Ở đâu cũng như nhau'], answer: 'Cuối, sau mọi trạm có thể nổ',
        pic: pic('factory', at('belt', 160, 134), at('station', 70, 126, { color: 'bad', move: 'shake' }), at('bomb', 106, 104, { to: [230, 104], move: 'spin' }), at('big', 272, 96, { text: '?' })),
        needs: ['express.last-two'],
        hint: 'Cục lỗi lăn về phía nào?',
        explain: 'Lỗi chỉ đi về cuối dây chuyền, nên lưới phải nằm ở dưới.',
        whyWrong: {
          'Đầu tiên, cho chắc ăn': 'Cục lỗi không bao giờ lăn ngược lên đầu, nên lưới ở đó chẳng hứng được gì.',
          'Ở đâu cũng như nhau': 'Thứ tự rất quan trọng: lỗi chỉ lăn một chiều.',
        },
        source: ['S10 §13', '§6'], verified: 'slide',
      },
      {
        id: '09-02-s4b', kind: 'parry', difficulty: 1, intent: 'Lưới giả',
        prompt: 'Dòng nào là tấm lưới hứng lỗi thật?',
        options: ['(err, req, res, next)', '(req, res, next)', '(err, req, res)'], answer: '(err, req, res, next)',
        pic: pic('factory', at('net', 90, 150, { size: 1.1 }), at('net', 230, 150, { size: 1.1 }), at('bomb', 90, 78, { move: 'drop' }), at('big', 230, 76, { text: '?' })),
        needs: ['express.last-two'],
        hint: 'Express đếm số món trong ngoặc. Lưới có mấy món?',
        explain: 'Đủ bốn món thì Express mới coi là lưới hứng lỗi.',
        whyWrong: {
          '(req, res, next)': 'Ba món là một trạm bình thường, không có chỗ để đón cục lỗi.',
          '(err, req, res)': 'Suýt đúng! Nhưng mới có ba món, Express tưởng đây là trạm thường.',
        },
        source: ['§6', 'S10 §11'], verified: 'run',
      },
      {
        id: '09-02-s4c', kind: 'order', difficulty: 1, intent: 'Phong bì rách',
        prompt: 'Phong bì rách hay sổ bị hỏng thì cũng phải có lưới hứng. Xếp ba trạm cho đúng.',
        items: [json, post, fail], validOrders: [['json', 'post', 'fail']], simulate: [book, torn, broke],
        pic: pic('factory', at('belt', 160, 134), at('envelope', 40, 108, { move: 'shake' }), at('bomb', 80, 104, { to: [226, 104], move: 'spin' }), at('net', 262, 128)),
        needs: ['express.last-two', 'express.body-first'],
        hint: 'Cả hai trạm kia đều có thể nổ. Vậy lưới phải nằm ở đâu?',
        explain: 'Mở phong bì, đặt sân, rồi lưới ở dưới cùng để hứng mọi thứ rơi xuống.',
        whyWrong: {},
        source: ['S10 §13', 'S09 §7'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Đọc dây chuyền bằng code',
    scenes: [
      {
        text: 'Đây là cả dây chuyền viết bằng code thật. Mỗi dòng bắt đầu bằng app là một trạm. Đọc từ trên xuống dưới, y như lá thư đang đi.',
        pic: pic('factory', at('belt', 160, 134), at('station', 42, 126, { text: '1' }), at('station', 120, 126, { text: '2', color: 'good' }), at('station', 198, 126, { text: '3', color: 'bad' }), at('net', 274, 128, { size: 0.8 }), at('letter', 12, 40, { to: [300, 40] })),
        code: [
          { line: 'app.use(express.json());', say: 'Trạm mở phong bì' },
          { line: "app.post('/bookings', create);", say: 'Trạm đặt sân (POST là tạo mới)' },
          { line: 'app.use(notFound);', say: 'Trạm “không có thứ này”: 404' },
          { line: 'app.use(onError);', say: 'Lưới hứng lỗi' },
        ],
      },
    ],
    questions: [
      {
        id: '09-02-s5a', kind: 'spot', difficulty: 1, intent: 'Giấu trạm đứng sai',
        prompt: 'Đặt sân lần nào cũng nhận 404. Có một trạm chen lên quá sớm. Chạm vào nó.',
        code: ['app.use(express.json());', 'app.use(notFound);', "app.post('/bookings', create);", 'app.use(onError);'],
        answerLines: [2],
        fix: 'Đưa app.use(notFound) xuống dưới app.post',
        fixedCode: ['app.use(express.json());', "app.post('/bookings', create);", 'app.use(notFound);', 'app.use(onError);'],
        pic: pic('factory', at('belt', 160, 134), at('station', 50, 126, { text: 'mở phong bì' }), at('station', 140, 126, { text: '?', color: 'bad', move: 'shake' }), at('station', 230, 126, { text: 'đặt sân', color: 'gold' })),
        needs: ['express.last-two', 'express.pipeline'],
        hint: 'Trạm nào đáp “không có thứ này” cho mọi lá thư?',
        explain: 'notFound đáp 404 cho tất cả, nên phải đứng sau trạm đặt sân.',
        whyWrong: {
          '1': 'Mở phong bì trước tiên là đúng rồi.',
          '3': 'Trạm đặt sân viết đúng. Nó chỉ bị một trạm khác chen lên trước.',
          '4': 'Lưới hứng lỗi nằm cuối là đúng.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-02-s5b', kind: 'spot', difficulty: 1, intent: 'Mở phong bì trễ',
        prompt: 'Đặt sân lần nào cũng nhận 500, vì khay trống. Có một trạm tới quá trễ. Chạm vào nó.',
        code: ["app.post('/bookings', create);", 'app.use(express.json());', 'app.use(notFound);', 'app.use(onError);'],
        answerLines: [2],
        fix: 'Đưa app.use(express.json()) lên dòng đầu tiên',
        fixedCode: ['app.use(express.json());', "app.post('/bookings', create);", 'app.use(notFound);', 'app.use(onError);'],
        pic: pic('factory', at('belt', 160, 134), at('tray', 44, 124, { size: 1.1 }), at('station', 130, 126, { text: 'đặt sân', color: 'gold', move: 'shake' }), at('station', 236, 126, { text: '?', color: 'bad' })),
        needs: ['express.body-first'],
        hint: 'Trạm nào có việc mở phong bì?',
        explain: 'express.json() phải đứng trước trạm đặt sân, để khay có sẵn tờ giấy.',
        whyWrong: {
          '1': 'Trạm đặt sân viết đúng. Nó khổ vì chưa ai mở phong bì cho nó.',
          '3': 'Trạm 404 đứng sau trạm đặt sân là đúng.',
          '4': 'Lưới hứng lỗi nằm cuối là đúng.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-02-s5c', kind: 'order', difficulty: 1, intent: 'Tháo cả dây chuyền',
        prompt: 'Ráp cả dây chuyền! Xem sân được, đặt sân được, khủng long thì 404.',
        items: [json, list, post, gone],
        validOrders: [['json', 'post', 'list', 'gone'], ['json', 'list', 'post', 'gone'], ['list', 'json', 'post', 'gone']],
        simulate: [see, book, dino],
        pic: pic('factory', at('belt', 160, 134), at('station', 46, 126, { text: '1' }), at('station', 122, 126, { text: '2', color: 'good' }), at('station', 198, 126, { text: '3', color: 'gold' }), at('station', 274, 126, { text: '4', color: 'bad' })),
        needs: ['express.pipeline', 'express.body-first', 'express.last-two'],
        hint: 'Mở phong bì phải trước đặt sân. Trạm 404 phải sau tất cả.',
        explain: 'Mở phong bì trước trạm đặt sân, và 404 luôn sau cùng. Trạm xem sân thì không cần phong bì.',
        whyWrong: {},
        source: ['S09 §7', 'S10 §11', 'S10 §13'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Hình này, code nào?',
    bridge: true,
    ask: 3,
    scenes: [
      {
        text: 'Mỗi dòng app là một trạm. app.use nhận mọi loại thư. app.get, app.post, app.delete chỉ nhận đúng loại thư và địa chỉ trong ngoặc.',
        pic: pic('factory', at('belt', 160, 134), at('station', 50, 126, { text: 'mở phong bì' }), at('station', 126, 126, { text: 'xem sân', color: 'good' }), at('station', 202, 126, { text: 'đặt sân', color: 'gold' }), at('station', 278, 126, { text: 'xoá sân', color: 'bad' }), at('letter', 12, 60, { to: [306, 60] })),
        code: [
          { line: 'const app = express();', say: 'Dựng một dây chuyền mới, còn trống' },
          { line: 'app.use(express.json());', say: 'Trạm mở phong bì: thư nào cũng qua đây' },
          { line: "app.get('/pitches', list);", say: 'Trạm xem sân: nhận thư GET, đáp 200' },
          { line: "app.post('/bookings', create);", say: 'Trạm đặt sân: nhận thư POST, đáp 201' },
          { line: "app.delete('/pitches/:id', remove);", say: 'Trạm xoá sân: :id là số của sân. Xoá xong đáp 204' },
        ],
      },
      {
        text: 'Mở nắp một trạm ra xem. req là thư hỏi, res là thư trả lời. Thấy res.json hay res.end là trả lời, thấy next() là hô “Tiếp!”.',
        pic: pic('factory', at('belt', 160, 134), at('station', 160, 126, { size: 1.5 }), at('letter', 50, 100, { move: 'bob' }), at('sign', 50, 60, { text: 'req' }), at('reply', 270, 100, { text: '200', size: 0.8, move: 'bob' }), at('sign', 270, 60, { text: 'res', color: 'good' })),
        code: [
          { line: 'const { pitch } = req.body;', say: 'Đọc tên sân từ tờ giấy trên khay' },
          { line: "console.log('A');", say: 'Ghi chữ A vào nhật ký (log), hiện ở terminal' },
          { line: 'next();', say: 'Hô “Tiếp!”: thư sang trạm sau' },
          { line: 'res.status(201).json({ pitch });', say: 'Trả lời số 201, kèm tờ giấy JSON. Xong!' },
          { line: 'res.json([]); // hoặc res.end();', say: 'Cũng là trả lời. Không ghi số thì là 200' },
          { line: "throw new Error('sổ hỏng');", say: 'Bùm! Sổ là database. Sổ hỏng thì trạm ném ra cục lỗi' },
        ],
      },
      {
        text: 'Bác bảo vệ cũng là trạm, tên requireAuth. Bác soi vòng tay token: không có thì đáp 401, có thì hô “Tiếp!”. Chữ trong ngoặc là đường bác canh.',
        pic: pic('gate', at('minh', 60, 168), at('band', 104, 110, { move: 'bob' }), at('guard', 190, 168), at('bubble', 194, 44, { text: 'Vòng tay đâu cháu?' }), at('reply', 284, 110, { text: '401', size: 0.8 })),
        code: [
          { line: "app.use('/api', requireAuth);", say: 'Canh mọi đường bắt đầu bằng /api' },
          { line: "app.use('/bookings', requireAuth);", say: 'Chỉ canh đường /bookings. Đường khác thì cho qua' },
          { line: "app.post('/bookings',", say: 'Trạm đặt sân, có bác bảo vệ riêng:' },
          { line: '  requireAuth, create);', say: 'gặp bác trước, rồi mới được đặt sân' },
        ],
      },
      {
        text: 'Cuối dây chuyền có hai chốt. notFound là trạm “không có thứ này”. errorHandler là tấm lưới, có chỗ đặt tên là onError.',
        pic: pic('factory', at('belt', 160, 134), at('station', 70, 126, { text: '404', color: 'bad' }), at('sign', 70, 40, { text: 'notFound' }), at('bomb', 124, 92, { to: [226, 92], move: 'spin' }), at('net', 240, 128, { size: 1.15 }), at('sign', 240, 40, { text: 'errorHandler', color: 'good' })),
        code: [
          { line: 'app.use(notFound);', say: 'Đáp 404 cho mọi lá thư tới được đây' },
          { line: 'app.use(errorHandler);', say: 'Tấm lưới: ngủ yên, có cục lỗi mới thức dậy' },
          { line: '(err, req, res, next) => {', say: 'Đủ bốn món, trong code gọi là bốn tham số. err là cục lỗi' },
          { line: 'const status = err.status ?? 500;', say: 'Lấy số ghi trên cục lỗi. Không có số thì dùng 500' },
          { line: 'console.error(err);', say: 'Ghi lỗi vào nhật ký, chỉ mình ta đọc' },
          { line: 'res.status(status).json({ error });', say: 'Gửi lời xin lỗi dạng JSON cho người hỏi' },
        ],
      },
    ],
    questions: [
      {
        id: '09-02-s6a', kind: 'parry', difficulty: 1, intent: 'Xé nhãn trạm',
        prompt: 'Dòng code này là hình nào trong dây chuyền?',
        code: ['app.use(express.json());'],
        options: ['Trạm mở phong bì', 'Bác bảo vệ soi vòng tay', 'Tấm lưới hứng lỗi'], answer: 'Trạm mở phong bì',
        pic: pic('factory', at('envelope', 60, 110, { move: 'bob' }), at('guard', 160, 168), at('net', 262, 140)),
        needs: ['express.body-first'],
        hint: 'Trạm này làm cho cái khay req.body có đồ.',
        explain: 'express.json() mở phong bì, đọc body rồi đặt lên khay req.body.',
        whyWrong: {
          'Bác bảo vệ soi vòng tay': 'Bác bảo vệ tên là requireAuth, và bác không đụng vào phong bì.',
          'Tấm lưới hứng lỗi': 'Tấm lưới tên là errorHandler hoặc onError, có đủ bốn món trong ngoặc.',
        },
        source: ['S10 §13', '§6'], verified: 'slide',
      },
      {
        id: '09-02-s6b', kind: 'parry', difficulty: 1, intent: 'Đuổi bác bảo vệ',
        prompt: 'Muốn ai không có vòng tay thì nhận 401. Viết dòng nào?',
        options: ["app.use('/api', requireAuth)", 'app.use(notFound)', "app.get('/api', list)"], answer: "app.use('/api', requireAuth)",
        pic: pic('gate', at('minh', 70, 168, { move: 'walk' }), at('gate', 220, 168), at('big', 150, 80, { text: '?' })),
        needs: ['express.guard-on-route'],
        hint: 'Bác bảo vệ tên gì trong code?',
        explain: 'requireAuth là bác bảo vệ. Chữ /api cho biết bác canh mọi đường bắt đầu như vậy.',
        whyWrong: {
          'app.use(notFound)': 'Trạm này đáp 404 cho mọi lá thư, có vòng tay hay không cũng vậy.',
          "app.get('/api', list)": 'Đây là một trạm trả lời thư GET. Nó không soi vòng tay của ai cả.',
        },
        source: ['S10 §12', '§6'], verified: 'run',
      },
      {
        id: '09-02-s6c', kind: 'parry', difficulty: 1, intent: 'Đưa nhầm loại thư',
        prompt: 'Có lá thư POST /pitches đi tới trạm này. Trạm làm gì?',
        code: ["app.get('/pitches', list);"],
        options: ['Cho qua, vì chỉ nhận thư GET', 'Trả lời, vì đúng địa chỉ /pitches', 'Nổ và ném ra cục lỗi'], answer: 'Cho qua, vì chỉ nhận thư GET',
        pic: pic('factory', at('belt', 160, 134), at('letter', 60, 110, { move: 'bob' }), at('sign', 60, 60, { text: 'POST /pitches' }), at('station', 200, 126, { text: 'xem sân', color: 'good' })),
        needs: ['express.pipeline'],
        hint: 'Nhìn chữ đứng ngay sau dấu chấm: app.…',
        explain: 'Phải đúng cả loại thư lẫn địa chỉ. Thư POST không phải việc của app.get.',
        whyWrong: {
          'Trả lời, vì đúng địa chỉ /pitches': 'Đúng địa chỉ mới được một nửa. Loại thư cũng phải đúng.',
          'Nổ và ném ra cục lỗi': 'Gặp thư không phải của mình thì trạm cho qua thôi, không nổ.',
        },
        source: ['S10 §11', 'S09 §6'], verified: 'run',
      },
      {
        id: '09-02-s6d', kind: 'parry', difficulty: 1, intent: 'Giấu thư trả lời',
        prompt: 'Trong trạm này, dòng nào gửi thư trả lời cho Minh?',
        code: ["app.get('/pitches', (req, res) => {", "  console.log('Có thư');", "  res.json(['Sân A1']);", '});'],
        options: ["res.json(['Sân A1'])", "console.log('Có thư')"], answer: "res.json(['Sân A1'])",
        pic: pic('factory', at('belt', 160, 134), at('station', 110, 126, { color: 'good' }), at('reply', 180, 84, { text: '200', size: 0.8, move: 'bob' }), at('minh', 270, 168)),
        needs: ['express.pipeline'],
        hint: 'Chữ nào là thư trả lời: req, res hay console?',
        explain: 'res là thư trả lời. Dòng console.log chỉ ghi vào nhật ký của server, Minh không thấy.',
        whyWrong: { "console.log('Có thư')": 'Dòng này ghi vào nhật ký trên server. Minh ở nhà không đọc được đâu.' },
        source: ['§6', 'S10 §11'], verified: 'run',
      },
      {
        id: '09-02-s6e', kind: 'spot', difficulty: 2, intent: 'Đổi loại thư',
        prompt: 'Minh gửi thư POST để đặt sân mà nhận 404. Có một dòng ghi sai loại thư. Chạm vào nó.',
        code: ['app.use(express.json());', "app.get('/pitches', list);", "app.get('/bookings', create);", 'app.use(notFound);'],
        answerLines: [3],
        fix: "app.post('/bookings', create);",
        fixedCode: ['app.use(express.json());', "app.get('/pitches', list);", "app.post('/bookings', create);", 'app.use(notFound);'],
        pic: pic('factory', at('belt', 160, 134), at('minh', 40, 168, { size: 0.8 }), at('letter', 84, 106, { to: [240, 106] }), at('sign', 160, 40, { text: 'POST /bookings' }), at('reply', 284, 90, { text: '404', size: 0.9 })),
        needs: ['express.pipeline'],
        hint: 'Tìm trạm đặt sân trước. Rồi xem nó đang nhận loại thư nào.',
        explain: 'Đặt sân là tạo mới nên phải là app.post. Ghi app.get thì thư POST đi ngang qua luôn.',
        whyWrong: {
          '1': 'Mở phong bì đầu tiên là đúng.',
          '2': 'Xem sân là thư GET, nên app.get ở đây đúng rồi.',
          '4': 'Trạm 404 đứng cuối là đúng. Nó đáp vì không trạm nào ở trên nhận thư.',
        },
        source: ['S09 §6', 'S10 §11'], verified: 'run',
      },
      {
        id: '09-02-s6f', kind: 'parry', difficulty: 2, intent: 'Xoá số trên lỗi',
        prompt: 'Sổ hỏng, cục lỗi rơi vào lưới mà không ghi số nào. Lưới đáp số mấy?',
        code: ['const status = err.status ?? 500;', 'res.status(status).json({ error });'],
        options: ['400', '404', '500'], answer: '500',
        pic: pic('factory', at('belt', 160, 134), at('bomb', 60, 90, { to: [180, 90], move: 'spin' }), at('net', 200, 128, { size: 1.2 }), at('big', 280, 90, { text: '?' })),
        needs: ['express.last-two', 'http.status-groups'],
        hint: 'Hai dấu hỏi ?? nghĩa là: không có thì dùng thứ đứng sau.',
        explain: 'Cục lỗi không có số thì dùng 500: lỗi ở phía server.',
        whyWrong: {
          '400': 'Số 400 dành cho thư viết hỏng, và express.json() ghi sẵn số đó lên cục lỗi.',
          '404': 'Số 404 là của trạm notFound. Ở đây sổ hỏng, chứ không phải hỏi thứ không có.',
        },
        source: ['§6', 'S09 §6'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Đọc code như thật',
    bridge: true,
    ask: 3,
    scenes: [
      {
        text: 'Hãy làm lá thư POST /bookings. Bước 1: đi từ dòng trên cùng xuống. Bước 2: ở mỗi dòng, hỏi “Trạm này nhận mình không?”. Ai trả lời trước thì dừng.',
        pic: pic('factory', at('belt', 160, 134), at('station', 50, 126, { text: '1' }), at('station', 126, 126, { text: '2', color: 'good' }), at('station', 202, 126, { text: '3', color: 'gold' }), at('station', 278, 126, { text: '4', color: 'bad' }), at('letter', 14, 100, { to: [200, 100] }), at('sign', 160, 34, { text: 'POST /bookings' })),
        code: [
          { line: 'app.use(express.json());', say: 'Nhận mọi thư. Mở phong bì rồi hô “Tiếp!”' },
          { line: "app.get('/pitches', list);", say: 'Chỉ nhận GET. Thư của ta đi qua' },
          { line: "app.post('/bookings', create);", say: 'Đúng loại, đúng địa chỉ. Đáp 201, dừng!' },
          { line: 'app.use(notFound);', say: 'Thư không tới đây nữa' },
        ],
      },
      {
        text: 'Có trạm nổ thì khác. Cục lỗi lăn xuống, bỏ qua mọi trạm thường, kể cả bác bảo vệ và notFound. Chỉ tấm lưới nằm dưới mới hứng được.',
        pic: pic('factory', at('belt', 160, 134), at('station', 46, 126, { color: 'bad', move: 'shake' }), at('station', 120, 126), at('station', 184, 126), at('bomb', 70, 84, { to: [260, 84], move: 'spin' }), at('net', 266, 128)),
        code: [
          { line: 'app.use(express.json());', say: 'Phong bì rách: nổ! Cục lỗi ghi số 400' },
          { line: "app.post('/bookings', create);", say: 'Trạm thường: bị bỏ qua' },
          { line: 'app.use(notFound);', say: 'Cũng là trạm thường: bị bỏ qua' },
          { line: 'app.use(onError);', say: 'Lưới! Hứng được, đáp 400 dạng JSON' },
        ],
      },
      {
        text: 'Thiếu trạm 404 hoặc lưới thì Express tự đáp trang HTML, mà app chỉ đọc được JSON. Trang lỗi thường khoe cả stack trace: lỗi ở file nào, dòng nào.',
        pic: pic('factory', at('phone', 60, 166, { size: 1.2, move: 'shake' }), at('bubble', 84, 44, { text: 'Chữ gì thế này?!' }), at('paper', 226, 86, { text: '<pre>Error: app.js:12' }), at('leech', 230, 170, { size: 0.7, move: 'bob' })),
        code: [
          { line: 'Content-Type: application/json', say: 'Thư trả lời dạng JSON: trạm của ta viết' },
          { line: 'Content-Type: text/html', say: 'Trang HTML: ở đây là Express tự viết' },
          { line: '<pre>Cannot GET /nope</pre>', say: 'Không trạm nào nhận thư. Express tự đáp 404' },
          { line: 'console.error(err);', say: 'Tốt: lỗi nằm lại trong nhật ký của ta' },
          { line: 'message: err.stack,', say: 'Nguy hiểm: gửi cả stack trace cho người lạ' },
        ],
      },
      {
        text: 'Xếp trạm hay tìm dòng sai đều dò theo danh sách này. Ai cần thứ gì thì đứng sau người làm ra nó.',
        pic: pic('factory', at('belt', 160, 134), at('station', 44, 126, { text: 'công khai', color: 'good' }), at('guard', 110, 128, { size: 0.65 }), at('station', 168, 126, { text: 'cần vòng', color: 'gold' }), at('station', 226, 126, { text: '404', color: 'bad' }), at('net', 284, 128, { size: 0.7 }), at('sign', 160, 34, { text: 'Dò từ trên xuống' })),
        code: [
          { line: "app.get('/api/pitches', list);", say: 'Công khai: trả lời trước khi gặp bác bảo vệ' },
          { line: "app.use('/api', requireAuth);", say: 'Từ đây xuống, đường /api nào cũng cần token' },
          { line: 'app.use(express.json());', say: 'Mở phong bì, trước trạm cần đọc giấy' },
          { line: "app.post('/api/bookings', create);", say: 'Trạm làm việc chính' },
          { line: 'app.use(notFound);', say: 'Sau mọi trạm làm việc: đáp 404' },
          { line: 'app.use(errorHandler);', say: 'Lưới: dưới mọi chỗ có thể nổ' },
        ],
      },
    ],
    questions: [
      {
        id: '09-02-s7a', kind: 'trace', difficulty: 2, intent: 'Xé phong bì',
        prompt: 'Gửi thư đặt sân với phong bì rách, tức là body hỏng. Minh nhận gì?',
        code: ['app.use(express.json());', "app.post('/bookings', create);", 'app.use(onError);'],
        options: ['400, dạng JSON', '201, dạng JSON', '400, trang HTML'], answer: '400, dạng JSON',
        reveal: ['HTTP/1.1 400 Bad Request', 'Content-Type: application/json'],
        pic: pic('factory', at('belt', 160, 134), at('envelope', 50, 104, { move: 'shake' }), at('station', 130, 126), at('station', 200, 126, { color: 'gold' }), at('big', 280, 90, { text: '?' })),
        needs: ['express.last-two', 'express.body-first'],
        hint: 'Bước 1: trạm nào nổ? Bước 2: bên dưới nó có lưới không?',
        explain: 'express.json() nổ và ghi số 400. Lưới onError nằm dưới nên hứng được, rồi đáp JSON.',
        whyWrong: {
          '201, dạng JSON': 'Có cục lỗi thì trạm đặt sân bị bỏ qua, nên chưa tạo được gì.',
          '400, trang HTML': 'Express chỉ tự viết trang HTML khi không có lưới nào hứng. Ở đây có onError.',
        },
        source: ['S10 §13', '§6'], verified: 'run',
      },
      {
        id: '09-02-s7b', kind: 'trace', difficulty: 1, intent: 'Thả thêm khủng long',
        prompt: 'Gửi GET /dinosaurs. Minh nhận gì?',
        code: ["app.get('/pitches', list);", 'app.use(notFound);', 'app.use(onError);'],
        options: ['404, dạng JSON', '404, trang HTML', '500, dạng JSON'], answer: '404, dạng JSON',
        reveal: ['HTTP/1.1 404 Not Found', 'Content-Type: application/json'],
        pic: pic('factory', at('belt', 160, 134), at('dino', 44, 130, { size: 0.8 }), at('letter', 84, 104, { to: [150, 104] }), at('station', 190, 126), at('big', 276, 90, { text: '?' })),
        needs: ['express.last-two', 'express.pipeline'],
        hint: 'Đi từng dòng. Trạm nào trả lời lá thư này đầu tiên?',
        explain: 'Trạm xem sân cho qua. notFound là trạm của ta, nó đáp 404 dạng JSON.',
        whyWrong: {
          '404, trang HTML': 'Trang HTML chỉ hiện khi ta quên đặt notFound. Ở đây có rồi.',
          '500, dạng JSON': 'Không trạm nào nổ, nên lưới onError vẫn ngủ yên.',
        },
        source: ['S09 §7', '§6'], verified: 'run',
      },
      {
        id: '09-02-s7c', kind: 'spot', difficulty: 2, intent: 'Dụ bác bảo vệ đi',
        prompt: 'Không có token vẫn đặt được sân! Có hai dòng đứng ngược chỗ nhau. Chạm vào một trong hai.',
        code: ['app.use(express.json());', "app.post('/bookings', create);", "app.use('/bookings', requireAuth);", 'app.use(notFound);', 'app.use(onError);'],
        answerLines: [2, 3],
        fix: 'Đưa dòng requireAuth lên trên dòng app.post',
        fixedCode: ['app.use(express.json());', "app.use('/bookings', requireAuth);", "app.post('/bookings', create);", 'app.use(notFound);', 'app.use(onError);'],
        pic: pic('gate', at('tutin', 70, 120, { move: 'bob' }), at('gate', 170, 168, { color: 'good' }), at('guard', 270, 168), at('bubble', 250, 42, { text: 'Ơ, ai vừa vào thế?' })),
        needs: ['express.guard-on-route', 'express.pipeline'],
        hint: 'Bước 1: tìm bác bảo vệ. Bước 2: xem ai trả lời lá thư trước bác.',
        explain: 'Trạm đặt sân trả lời xong là thư dừng. Bác bảo vệ đứng sau nên chẳng gặp ai.',
        whyWrong: {
          '1': 'Mở phong bì đầu tiên là đúng. Nó không liên quan tới vòng tay.',
          '4': 'Trạm 404 đứng sau trạm đặt sân là đúng.',
          '5': 'Tấm lưới nằm cuối cùng là đúng.',
        },
        source: ['S10 §12'], verified: 'run',
      },
      {
        id: '09-02-s7d', kind: 'order', difficulty: 2, intent: 'Khoá nhầm cửa',
        prompt: 'Ai cũng xem được sân. Đường khác dưới /api thì cần token. Có token mà hỏi khủng long thì 404.',
        items: [bare(gone), guardAll, bare(list)], validOrders: [['list', 'guard', 'gone']],
        simulate: [
          { label: 'GET /api/pitches', method: 'GET', path: '/api/pitches', expect: 200 },
          { label: 'GET /api/dinosaurs, không token', method: 'GET', path: '/api/dinosaurs', expect: 401 },
          { label: 'GET /api/dinosaurs, có token', method: 'GET', path: '/api/dinosaurs', token: true, expect: 404 },
        ],
        pic: pic('factory', at('belt', 160, 134), at('minh', 36, 128, { size: 0.7 }), at('station', 120, 126, { text: '1' }), at('station', 200, 126, { text: '2', color: 'good' }), at('station', 280, 126, { text: '3', color: 'gold' })),
        needs: ['express.guard-on-route', 'express.pipeline'],
        hint: 'Bác bảo vệ canh cả /api. Trạm xem sân cũng nằm trong /api đó.',
        explain: 'Trạm xem sân trả lời trước khi gặp bác bảo vệ. Trạm 404 thì luôn đợi sau cùng.',
        whyWrong: {},
        source: ['S10 §11', 'S10 §12'], verified: 'run',
      },
      {
        id: '09-02-s7e', kind: 'order', difficulty: 1, intent: 'Phá cuốn sổ',
        prompt: 'Xem sân được. Sổ hỏng thì đáp 500 dạng JSON. Hỏi khủng long thì đáp 404.',
        items: [bare(fail), bare(gone), bare(list)], validOrders: [['list', 'gone', 'fail'], ['list', 'fail', 'gone']],
        simulate: [
          { label: 'GET /api/pitches', method: 'GET', path: '/api/pitches', expect: 200 },
          { label: 'GET sân lúc sổ hỏng', method: 'GET', path: '/api/pitches', crash: true, expect: 500 },
          { label: 'GET /api/dinosaurs', method: 'GET', path: '/api/dinosaurs', expect: 404 },
        ],
        pic: pic('factory', at('belt', 160, 134), at('book', 40, 120, { move: 'shake' }), at('station', 120, 126, { text: '1' }), at('station', 200, 126, { text: '2', color: 'good' }), at('station', 280, 126, { text: '3', color: 'gold' })),
        needs: ['express.last-two', 'express.pipeline'],
        hint: 'Trạm nào có thể nổ? Hai chốt kia phải nằm trên hay dưới nó?',
        explain: 'Trạm xem sân lên trước. Hai chốt cuối nằm dưới nó, đổi chỗ cho nhau cũng được.',
        whyWrong: {},
        source: ['S10 §13', 'S09 §7'], verified: 'run',
      },
      {
        id: '09-02-s7f', kind: 'parry', difficulty: 1, intent: 'Gửi trang lạ',
        prompt: 'Sổ hỏng, app nhận trang HTML kèm stack trace. Dây chuyền đang thiếu gì?',
        options: ['Tấm lưới (err, req, res, next)', 'Bác bảo vệ requireAuth', 'Trạm mở phong bì express.json()'], answer: 'Tấm lưới (err, req, res, next)',
        pic: pic('factory', at('phone', 60, 166, { size: 1.2, move: 'shake' }), at('paper', 220, 56, { text: '<pre>Error: app.js:12' }), at('server', 240, 168)),
        needs: ['express.last-two'],
        hint: 'Cục lỗi lăn hết dây chuyền mà không ai đón nó.',
        explain: 'Không có lưới thì Express tự viết trang HTML, trong đó có cả tên file của ta.',
        whyWrong: {
          'Bác bảo vệ requireAuth': 'Thiếu bác thì người lạ vào được, nhưng cục lỗi thì bác không hứng.',
          'Trạm mở phong bì express.json()': 'Thiếu nó thì khay trống. Còn lỗi hiện ra dạng gì là việc của tấm lưới.',
        },
        source: ['S09 §7', 'S09 §13', '§6'], verified: 'run',
      },
    ],
  }),
]
