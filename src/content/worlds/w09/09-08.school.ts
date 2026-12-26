import { at, defineChapter, pic } from '../../define'
import type { PipeItem, PipeRequest } from '../../schema'

const guard: PipeItem = { id: 'guard', tag: 'GÁC', code: "app.use('/orders', requireAuth)", say: 'Chú gác soi vòng tay', acts: { type: 'guard', path: '/orders' } }
const json: PipeItem = { id: 'json', tag: 'JSON', code: 'app.use(express.json())', say: 'Trạm mở phong bì', acts: { type: 'json' } }
const buy: PipeItem = { id: 'buy', tag: 'MUA ÁO', code: "app.post('/orders', buy)", say: 'Trạm mua áo', acts: { type: 'route', method: 'POST', path: '/orders', needsBody: true, status: 201 } }
const list: PipeItem = { id: 'list', tag: 'XEM ÁO', code: "app.get('/shirts', list)", say: 'Trạm xem áo', acts: { type: 'route', method: 'GET', path: '/shirts', status: 200 } }
const gone: PipeItem = { id: 'gone', tag: '404', code: 'app.use(notFound)', say: 'Trạm cho thư lạc', acts: { type: 'notFound' } }
const fail: PipeItem = { id: 'fail', tag: 'LỖI', code: 'app.use(onError)', say: 'Tấm lưới hứng lỗi', acts: { type: 'error' } }

const good: PipeRequest = { label: 'POST /orders, có vòng tay', say: 'Minh có vòng tay mua áo', method: 'POST', path: '/orders', token: true, body: 'ok', expect: 201 }
const bad: PipeRequest = { ...good, label: 'POST /orders, không vòng tay', say: 'Bọ không vòng tay đòi mua áo', token: false, expect: 401 }
const torn: PipeRequest = { ...good, label: 'POST /orders, body rách', say: 'Thư của Minh bị rách', body: 'broken', expect: 400 }
const seeCrash: PipeRequest = { label: 'GET /shirts, database sập', say: 'Xem áo đúng lúc sổ hỏng', method: 'GET', path: '/shirts', crash: true, expect: 500 }
const see: PipeRequest = { label: 'GET /shirts', say: 'Người lạ xem áo', method: 'GET', path: '/shirts', expect: 200 }
const lost: PipeRequest = { label: 'GET /nope', say: 'Thư ghi địa chỉ lạ', method: 'GET', path: '/nope', expect: 404 }

export default [
  defineChapter({
    title: 'Một ngày trực nhà máy thư',
    scenes: [
      {
        text: 'Hôm nay Minh trực nhà máy thư của quầy áo đấu. Thư chạy trên băng chuyền, qua từng trạm. Bạn gặp các trạm này rồi. Giờ ráp cả nhà máy nhé!',
        pic: pic('factory', at('minh', 40, 168, { move: 'bob' }), at('belt', 180, 150), at('letter', 100, 118, { to: [280, 118] }), at('sign', 190, 44, { text: 'Nhà máy thư áo đấu' })),
      },
      {
        text: 'Trạm một: chú gác soi vòng tay. Trạm hai: robot mở phong bì. Trạm ba: bạn bán áo làm việc rồi gửi thư trả lời.',
        pic: pic('factory', at('guard', 60, 168), at('robot', 150, 168), at('envelope', 150, 80, { move: 'bob' }), at('station', 246, 140, { text: 'mua áo', color: 'good' }), at('reply', 290, 80, { text: '201', move: 'bob' })),
      },
      {
        text: 'Trạm nào cũng chỉ có hai cách: tự trả lời, hoặc hô “Tiếp!”. Trả lời rồi thì lá thư dừng lại. Vì vậy trạm trả lời phải đứng sau trạm chuẩn bị.',
        pic: pic('factory', at('station', 80, 140, { text: 'chuẩn bị' }), at('bubble', 80, 52, { text: 'Tiếp!' }), at('arrow', 158, 108), at('station', 240, 140, { text: 'trả lời', color: 'good' })),
      },
    ],
    questions: [
      {
        id: '09-08-s1a', kind: 'order', difficulty: 1, intent: 'Xáo ba trạm đầu',
        prompt: 'Xếp ba trạm. Bọ không vòng tay phải bị chặn, Minh thì mua được áo.',
        items: [buy, json, guard], validOrders: [['json', 'guard', 'buy'], ['guard', 'json', 'buy']], simulate: [bad, good],
        pic: pic('factory', at('station', 70, 140, { text: '1' }), at('station', 160, 140, { text: '2' }), at('station', 250, 140, { text: '3', color: 'good' }), at('letter', 20, 100, { to: [290, 100] })),
        needs: ['express.whole-line', 'express.guard-on-route'],
        hint: 'Trạm nào trả lời xong là hết? Cho nó đứng cuối.',
        explain: 'Soi vòng tay và mở phong bì là việc chuẩn bị. Mua áo là việc trả lời.',
        whyWrong: {},
        source: ['S10 §13', '§6'], verified: 'run',
      },
      {
        id: '09-08-s1b', kind: 'parry', difficulty: 1, intent: 'Dán kín phong bì',
        prompt: 'Robot mở phong bì nghỉ ốm. Trạm mua áo sẽ ra sao?',
        options: ['Không đọc được khách mua áo nào', 'Vẫn đọc thư và bán áo bình thường', 'Tự biết khách thích áo gì'], answer: 'Không đọc được khách mua áo nào',
        pic: pic('factory', at('envelope', 80, 110, { size: 1.4 }), at('station', 200, 140, { text: 'mua áo' }), at('big', 280, 80, { text: '?' })),
        needs: ['express.body-first'],
        hint: 'Phong bì còn dán kín. Tờ giấy nằm ở trong.',
        explain: 'Chưa mở phong bì thì không ai đọc được tờ giấy. Trạm mua áo chịu thua.',
        whyWrong: {
          'Vẫn đọc thư và bán áo bình thường': 'Bán áo nào bây giờ? Tờ giấy còn nằm trong phong bì.',
          'Tự biết khách thích áo gì': 'Ước gì có phép đọc ý nghĩ! Nhưng trạm này không có.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-08-s1c', kind: 'parry', difficulty: 1, intent: 'Làm thư kẹt lại',
        prompt: 'Một trạm nhận thư mà không trả lời, cũng không hô “Tiếp!”. Khách thấy gì?',
        options: ['Trang quay mãi', 'Số 404', 'Số 200'], answer: 'Trang quay mãi',
        pic: pic('factory', at('phone', 60, 160, { size: 1.3, move: 'shake' }), at('robot', 200, 168), at('bubble', 206, 48, { text: 'Khò khò…' }), at('letter', 150, 110)),
        needs: ['express.answer-or-next'],
        hint: 'Có ai gửi thư trả lời cho khách chưa?',
        explain: 'Không ai trả lời, không ai đẩy thư đi. Khách chỉ biết ngồi chờ.',
        whyWrong: {
          'Số 404': 'Muốn có số 404 thì phải có trạm nào đó gửi nó đi.',
          'Số 200': '200 là xong việc. Lá thư còn kẹt giữa đường mà.',
        },
        source: ['S10 §13'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Đọc kỹ tờ giấy rồi mới làm',
    scenes: [
      {
        text: 'Mở được phong bì rồi, bạn bán áo đọc tờ giấy. Khách ghi: “Áo số 10, giá 1 đồng”. Bạn ấy cười, rồi nhìn bảng giá của quầy.',
        pic: pic('factory', at('ha', 60, 168), at('paper', 140, 100, { text: 'áo 10, giá 1đ', size: 1.3 }), at('sign', 252, 60, { text: 'Bảng giá: 90.000đ', color: 'good' })),
      },
      {
        text: 'Khách chọn áo nào là việc của khách. Còn giá tiền và tên người mua thì quầy tự biết. Tên nằm ngay trên vòng tay.',
        pic: pic('factory', at('minh', 60, 168), at('band', 100, 108, { size: 1.2, move: 'bob' }), at('sign', 220, 60, { text: 'Khách chọn: áo nào', color: 'blue' }), at('sign', 220, 110, { text: 'Quầy quyết: giá, tên', color: 'good' })),
      },
      {
        text: 'Đọc hết tờ giấy, ô nào cũng ổn mới viết vào sổ. Viết trước rồi mới thấy sai thì sổ lem nhem hết.',
        pic: pic('factory', at('paper', 70, 110, { text: 'soi đủ ô', size: 1.3 }), at('check', 130, 90, { move: 'pulse' }), at('arrow', 180, 110), at('book', 254, 164, { size: 1.5 })),
      },
    ],
    questions: [
      {
        id: '09-08-s2a', kind: 'parry', difficulty: 1, intent: 'Tự ghi giá rẻ',
        prompt: 'Tùng ghi lên giấy: “Áo này giá 1 đồng”. Quầy tính tiền thế nào?',
        options: ['Nhìn bảng giá của quầy', 'Lấy đúng 1 đồng', 'Lấy trung bình hai giá'], answer: 'Nhìn bảng giá của quầy',
        pic: pic('factory', at('tung', 60, 168, { move: 'hop' }), at('paper', 120, 100, { text: '1 đồng', size: 1.2 }), at('sign', 246, 70, { text: 'Bảng giá', color: 'good' })),
        needs: ['trust.server-decides'],
        hint: 'Ai cũng tự viết được lên tờ giấy của mình.',
        explain: 'Giá là việc của quầy. Khách ghi gì về giá thì quầy cũng bỏ qua.',
        whyWrong: {
          'Lấy đúng 1 đồng': 'Vậy ngày mai cả trường tới mua áo 1 đồng mất!',
          'Lấy trung bình hai giá': 'Tùng ghi giá 1 đồng thì trung bình vẫn lỗ to.',
        },
        source: ['S09 §13'], verified: 'slide',
      },
      {
        id: '09-08-s2b', kind: 'parry', difficulty: 1, intent: 'Khai tên người khác',
        prompt: 'Trên giấy ghi “người mua: Hà”, nhưng vòng tay ghi tên Minh. Đơn đứng tên ai?',
        options: ['Minh, theo vòng tay', 'Hà, theo chữ trên giấy', 'Cả hai bạn'], answer: 'Minh, theo vòng tay',
        pic: pic('factory', at('minh', 60, 168), at('band', 100, 108, { move: 'bob' }), at('paper', 200, 110, { text: 'người mua: Hà', size: 1.3 }), at('big', 280, 60, { text: '?' })),
        needs: ['trust.server-decides'],
        hint: 'Thứ nào có dấu mộc của quầy?',
        explain: 'Vòng tay do quầy phát và chú gác đã soi. Tờ giấy thì ai viết gì cũng được.',
        whyWrong: {
          'Hà, theo chữ trên giấy': 'Vậy Minh mua áo mà Hà phải trả tiền. Hà giận đó!',
          'Cả hai bạn': 'Một chiếc áo không chui vừa hai người đâu.',
        },
        source: ['S09 §13'], verified: 'slide',
      },
      {
        id: '09-08-s2c', kind: 'parry', difficulty: 1, intent: 'Bỏ trống một ô',
        prompt: 'Tờ giấy để trống ô “số áo”. Bạn bán áo làm gì?',
        options: ['Trả lại giấy, chưa viết vào sổ', 'Viết vào sổ rồi tính sau', 'Tự điền đại một số'], answer: 'Trả lại giấy, chưa viết vào sổ',
        pic: pic('factory', at('paper', 90, 110, { text: 'số áo: ___', size: 1.5 }), at('tutin', 190, 120, { move: 'bob' }), at('book', 270, 164)),
        needs: ['crud.check-then-save', 'express.whole-line'],
        hint: 'Soi hết rồi mới viết sổ.',
        explain: 'Thấy thiếu thì dừng ngay, sổ vẫn sạch. Khách điền đủ rồi gửi lại.',
        whyWrong: {
          'Viết vào sổ rồi tính sau': 'Khách bỏ về thì trong sổ còn mãi một đơn thiếu ô.',
          'Tự điền đại một số': 'Khách mặc áo số 10 mà nhận áo số 3 thì khóc đấy.',
        },
        source: ['S10 §13', '§6'], verified: 'slide',
      },
    ],
  }),
  defineChapter({
    title: 'Mỗi kiểu hỏng một con số',
    scenes: [
      {
        text: 'Thư xấu có nhiều kiểu. Giấy rách hay thiếu ô: 400. Không có vòng tay: 401. Địa chỉ lạ: 404. Món đã có chủ: 409.',
        pic: pic('factory', at('reply', 50, 80, { text: '400' }), at('reply', 124, 80, { text: '401' }), at('reply', 198, 80, { text: '404' }), at('reply', 272, 80, { text: '409' }), at('bug', 160, 140, { move: 'hop' })),
      },
      {
        text: 'Còn 500 nghĩa là máy trong nhà bị hỏng. Khách không làm gì sai cả. Đừng đổ lỗi cho khách, cũng đừng nói “Xong rồi!”.',
        pic: pic('factory', at('server', 90, 168, { move: 'shake' }), at('bubble', 110, 44, { text: 'Xin lỗi, tại tôi!' }), at('reply', 220, 90, { text: '500', size: 1.2 }), at('minh', 286, 168)),
      },
      {
        text: 'Số thì khác nhau, nhưng tờ giấy từ chối luôn cùng một mẫu. Điện thoại của khách chỉ cần học đọc một mẫu là hiểu hết.',
        pic: pic('factory', at('paper', 60, 100, { text: 'mẫu lỗi' }), at('paper', 130, 100, { text: 'mẫu lỗi' }), at('paper', 200, 100, { text: 'mẫu lỗi' }), at('phone', 280, 160, { size: 1.3, move: 'bob' }), at('check', 280, 60)),
      },
    ],
    questions: [
      {
        id: '09-08-s3a', kind: 'parry', difficulty: 1, intent: 'Xé lá thư',
        prompt: 'Tờ giấy của Minh bị rách làm đôi, không đọc được. Số nào đúng?',
        options: ['400', '500', '200'], answer: '400',
        pic: pic('factory', at('minh', 60, 168), at('letter', 150, 100, { size: 1.4, move: 'shake' }), at('big', 250, 90, { text: '?' })),
        needs: ['express.one-error-shape'],
        hint: 'Thứ bị hỏng là tờ giấy, hay là cái máy?',
        explain: 'Tờ giấy khách gửi bị hỏng thì là 400. Máy trong nhà vẫn chạy tốt.',
        whyWrong: {
          '500': '500 là máy trong nhà hỏng. Máy đang khoẻ re mà.',
          '200': '200 là xong rồi. Có ai đọc được gì đâu mà xong!',
        },
        source: ['S09 §12'], verified: 'run',
      },
      {
        id: '09-08-s3b', kind: 'parry', difficulty: 1, intent: 'Nói dối là xong',
        prompt: 'Cuốn sổ bốc cháy, đơn chưa ghi được. Quầy gửi thư đóng số 200. Khách nghĩ gì?',
        options: ['Tưởng đã mua xong', 'Biết là sổ hỏng', 'Biết phải gửi lại thư'], answer: 'Tưởng đã mua xong',
        pic: pic('factory', at('book', 70, 164, { size: 1.4, move: 'shake' }), at('bomb', 70, 80), at('reply', 180, 90, { text: '200', size: 1.2 }), at('ha', 276, 168, { move: 'hop' })),
        needs: ['express.one-error-shape', 'http.status-groups'],
        hint: 'Khách nhìn con số đầu tiên. Số 200 nghĩa là gì?',
        explain: '200 là “Xong!”. Khách vui vẻ ra về, rồi chờ mãi không thấy áo.',
        whyWrong: {
          'Biết là sổ hỏng': 'Muốn khách biết thì phải gửi số 500.',
          'Biết phải gửi lại thư': 'Thấy “Xong!” rồi thì ai gửi lại làm gì.',
        },
        source: ['S09 §13'], verified: 'run',
      },
      {
        id: '09-08-s3c', kind: 'parry', difficulty: 1, intent: 'Chế mẫu giấy lạ',
        prompt: 'Vì sao mọi trạm phải dùng chung một mẫu giấy báo lỗi?',
        options: ['Điện thoại chỉ cần học đọc một mẫu', 'Vì giấy in chung thì rẻ hơn', 'Để khách không biết là vừa có lỗi xảy ra'], answer: 'Điện thoại chỉ cần học đọc một mẫu',
        pic: pic('factory', at('paper', 70, 100, { text: 'mẫu A' }), at('paper', 150, 100, { text: 'mẫu B', move: 'shake' }), at('phone', 260, 160, { size: 1.4 }), at('bubble', 256, 50, { text: 'Đọc sao đây?' })),
        needs: ['express.one-error-shape'],
        hint: 'Ai là người phải đọc tờ giấy đó?',
        explain: 'Cùng một mẫu thì app đọc lỗi nào cũng được. Mẫu lạ thì nó hiện ô trống.',
        whyWrong: {
          'Vì giấy in chung thì rẻ hơn': 'Thư của server làm bằng điện, không tốn giấy đâu.',
          'Để khách không biết là vừa có lỗi xảy ra': 'Ngược lại, mẫu chung giúp khách hiểu rõ lỗi gì.',
        },
        source: ['S09 §11', 'S09 §12'], verified: 'slide',
      },
    ],
  }),
  defineChapter({
    title: 'Máy cháy mà không khoe bản vẽ',
    scenes: [
      {
        text: 'Cuối băng chuyền có hai chốt. Trạm cho thư lạc nói 404. Tấm lưới thì nằm dưới cùng, hứng mọi cục lỗi rơi xuống.',
        pic: pic('factory', at('station', 90, 140, { text: '404' }), at('bomb', 200, 60, { to: [200, 130] }), at('net', 200, 156, { size: 1.3 }), at('sign', 200, 30, { text: 'lưới ở dưới cùng' })),
      },
      {
        text: 'Hứng được lỗi, lưới viết hai tờ giấy. Tờ dài ghi máy hỏng ở phòng nào, con ốc nào. Tờ này cất trong sổ của thợ.',
        pic: pic('factory', at('net', 70, 150), at('paper', 160, 100, { text: 'hỏng ở phòng 3', size: 1.4 }), at('arrow', 220, 100), at('book', 280, 164, { size: 1.3, text: 'sổ thợ' })),
      },
      {
        text: 'Tờ ngắn mới đưa cho khách: “500, thử lại sau nhé”. Đưa nhầm tờ dài thì con bọ biết ngay nhà máy có mấy phòng, cửa nào yếu.',
        pic: pic('factory', at('reply', 80, 90, { text: '500', size: 1.2 }), at('minh', 80, 168), at('paper', 200, 90, { text: 'hỏng ở phòng 3', move: 'shake' }), at('cross', 200, 90, { size: 1.4 }), at('bug', 280, 130, { move: 'hop' })),
      },
    ],
    questions: [
      {
        id: '09-08-s4a', kind: 'parry', difficulty: 1, intent: 'Xin tờ giấy dài',
        prompt: 'Tờ giấy dài ghi “máy hỏng ở phòng 3, con ốc số 12”. Đưa cho ai?',
        options: ['Bác thợ sửa máy', 'Khách mua áo', 'Con bọ đang năn nỉ'], answer: 'Bác thợ sửa máy',
        pic: pic('factory', at('paper', 90, 100, { text: 'phòng 3, ốc 12', size: 1.4 }), at('bug', 200, 120, { move: 'hop' }), at('robot', 280, 168)),
        needs: ['express.one-error-shape'],
        hint: 'Ai đọc nó để làm việc tốt?',
        explain: 'Thợ cần biết đúng chỗ hỏng. Người ngoài biết thì chỉ thêm đường để phá.',
        whyWrong: {
          'Khách mua áo': 'Khách chỉ muốn biết bao giờ mua được áo thôi.',
          'Con bọ đang năn nỉ': 'Đưa cho nó là nó biết ngay cửa nào yếu!',
        },
        source: ['S09 §13'], verified: 'slide',
      },
      {
        id: '09-08-s4b', kind: 'order', difficulty: 1, intent: 'Kéo lưới lên trời',
        prompt: 'Trạm xem áo có lúc nổ. Xếp sao cho cục lỗi rơi trúng lưới?',
        items: [fail, list], validOrders: [['list', 'fail']], simulate: [see, seeCrash],
        pic: pic('factory', at('bomb', 160, 40, { to: [160, 130] }), at('station', 80, 140, { text: '1' }), at('station', 240, 140, { text: '2' })),
        needs: ['express.last-two'],
        hint: 'Đồ rơi thì rơi xuống, đâu có bay lên.',
        explain: 'Lỗi rơi từ trên xuống. Lưới nằm dưới trạm nổ thì mới hứng được.',
        whyWrong: {},
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-08-s4c', kind: 'parry', difficulty: 1, intent: 'Chỉ gửi thư đẹp',
        prompt: 'Muốn biết nhà máy có bền không, Minh nên gửi thử những thư nào?',
        options: ['Cả thư tốt, thư rách và thư lạc', 'Chỉ thư viết thật đẹp', 'Không gửi, đứng nhìn là đủ'], answer: 'Cả thư tốt, thư rách và thư lạc',
        pic: pic('factory', at('letter', 60, 80, { move: 'bob' }), at('letter', 130, 110, { move: 'shake' }), at('letter', 200, 80, { move: 'spin' }), at('server', 280, 168)),
        needs: ['express.whole-line'],
        hint: 'Thư đẹp thì nhà máy nào chẳng nhận được.',
        explain: 'Thư xấu mới lộ ra chỗ yếu. Gửi đủ kiểu thì mới biết trạm nào đứng sai.',
        whyWrong: {
          'Chỉ thư viết thật đẹp': 'Vậy thì tới lúc gặp thư rách, nhà máy mới bất ngờ nổ.',
          'Không gửi, đứng nhìn là đủ': 'Đứng nhìn thì chỉ biết nhà máy sơn màu gì thôi.',
        },
        source: ['S09 §12'], verified: 'slide',
      },
    ],
  }),
  defineChapter({
    title: 'Hình nào là code nào?',
    bridge: true,
    ask: 3,
    scenes: [
      {
        text: 'Cả nhà máy chỉ là năm dòng code, đọc từ trên xuống. Lá thư cũng đi đúng theo thứ tự đó.',
        pic: pic('factory', at('guard', 40, 168, { size: 0.9 }), at('envelope', 104, 110), at('station', 170, 140, { text: 'mua áo', color: 'good' }), at('station', 236, 140, { text: '404' }), at('net', 292, 156)),
        code: [
          { line: "app.use('/orders', requireAuth);", say: 'Chú gác, canh mọi thư tới /orders' },
          { line: 'app.use(express.json());', say: 'Robot mở phong bì. Rách thì ném lỗi 400' },
          { line: "app.post('/orders', buy);", say: 'Trạm mua áo, đáp 201' },
          { line: 'app.use(notFound);', say: 'Trạm cho thư lạc, đáp 404' },
          { line: 'app.use(onError);', say: 'Tấm lưới, nằm dưới cùng' },
        ],
      },
      {
        text: 'Mở nắp trạm mua áo ra xem. Tờ giấy của khách tên là req.body. Tên trên vòng tay là req.user.',
        pic: pic('factory', at('paper', 60, 100, { text: 'req.body' }), at('band', 130, 100, { size: 1.2 }), at('sign', 130, 50, { text: 'req.user' }), at('sign', 236, 60, { text: 'shirts = bảng giá', color: 'good' }), at('book', 260, 164, { text: 'orders' })),
        code: [
          { line: 'const shirt = shirts[req.body.id];', say: 'Tìm áo khách chọn trong bảng giá của quầy' },
          { line: 'if (!shirt)', say: 'Nếu không có áo nào như vậy' },
          { line: '  return res.status(400).end();', say: 'Đáp 400 rồi thôi luôn, chưa ghi sổ' },
          { line: 'orders.push({ owner: req.user.id });', say: 'Soi xong mới ghi sổ. Tên lấy từ vòng tay' },
          { line: 'res.status(201).json(shirt);', say: 'Đáp 201: vừa tạo xong đơn mới' },
        ],
      },
      {
        text: 'Còn đây là tấm lưới. Nó cầm bốn món, món đầu tiên là cục lỗi err. Express nhận ra lưới nhờ đủ bốn món đó.',
        pic: pic('factory', at('bomb', 80, 40, { to: [80, 120] }), at('net', 80, 150, { size: 1.2 }), at('book', 180, 164, { text: 'log' }), at('reply', 270, 90, { text: '500', move: 'bob' })),
        code: [
          { line: 'app.use((err, req, res, next) => {', say: 'Tấm lưới, bốn món trong ngoặc' },
          { line: '  console.error(err);', say: 'Tờ dài, tên là stack trace: ghi vào log cho thợ' },
          { line: '  res.status(err.status ?? 500)', say: 'Lỗi có dán số thì dùng, không có thì 500' },
          { line: "    .json({ error: { code: 'LOI' } });", say: 'Tờ ngắn cho khách, theo đúng mẫu chung' },
          { line: '});', say: 'Hết tấm lưới' },
        ],
      },
    ],
    questions: [
      {
        id: '09-08-s5a', kind: 'parry', difficulty: 1, intent: 'Giấu tờ giấy dài',
        prompt: 'Trong tấm lưới, dòng nào viết tờ giấy dài cho thợ?',
        options: ['console.error(err);', 'res.status(500).json(…);', 'next();'], answer: 'console.error(err);',
        pic: pic('factory', at('net', 70, 150), at('paper', 170, 100, { text: 'tờ dài', size: 1.3 }), at('book', 270, 164, { text: 'log' })),
        needs: ['express.one-error-shape'],
        hint: 'Chữ nào bắt đầu bằng res thì đi ra ngoài cho khách.',
        explain: 'console.error ghi vào log trong nhà. Khách không bao giờ thấy nó.',
        whyWrong: {
          'res.status(500).json(…);': 'res là thư trả lời, tức là tờ ngắn cho khách.',
          'next();': 'next() là hô “Tiếp!”, không viết tờ nào cả.',
        },
        source: ['S09 §13'], verified: 'slide',
      },
      {
        id: '09-08-s5b', kind: 'parry', difficulty: 1, intent: 'Đổi tên người mua',
        prompt: 'Tên người mua phải lấy từ vòng tay. Đó là dòng nào?',
        options: ['req.user.id', 'req.body.userId', 'req.params.id'], answer: 'req.user.id',
        pic: pic('factory', at('minh', 70, 168), at('band', 110, 108, { size: 1.3, move: 'bob' }), at('book', 250, 164, { size: 1.3, text: 'owner: ?' })),
        needs: ['trust.server-decides'],
        hint: 'body là tờ giấy khách tự viết. params là số trên địa chỉ.',
        explain: 'Chú gác soi vòng tay xong thì đặt tên vào req.user. Khách không sửa được ô đó.',
        whyWrong: {
          'req.body.userId': 'Ô này khách tự ghi. Minh ghi tên Hà cũng được.',
          'req.params.id': 'Đây là con số trên địa chỉ, như số 7 trong /orders/7.',
        },
        source: ['S09 §13', '§8'], verified: 'slide',
      },
      {
        id: '09-08-s5c', kind: 'order', difficulty: 1, intent: 'Đổ cả thùng trạm',
        prompt: 'Ráp bốn dòng. Thư rách ra 400, thư lạc ra 404, thư tốt ra 201.',
        items: [gone, fail, buy, json], validOrders: [['json', 'fail', 'buy', 'gone'], ['json', 'buy', 'gone', 'fail'], ['json', 'buy', 'fail', 'gone']], simulate: [torn, lost, good],
        needs: ['express.whole-line', 'express.last-two'],
        hint: 'Mở phong bì ở đầu. Hai chốt nằm cuối.',
        explain: 'Phong bì mở trước trạm mua. Thư lạc và cục lỗi thì có hai chốt cuối lo.',
        whyWrong: {},
        source: ['S09 §12', 'S10 §13'], verified: 'run',
      },
      {
        id: '09-08-s5d', kind: 'spot', difficulty: 1, intent: 'Đưa bản vẽ cho bọ',
        prompt: 'Tấm lưới này đưa nhầm tờ dài cho khách. Chạm vào dòng đó.',
        code: ['app.use((err, req, res, next) => {', '  console.error(err);', '  res.status(500).send(err.stack);', '});'],
        answerLines: [3],
        fix: "res.status(500).json({ error: { code: 'LOI' } });",
        fixedCode: ['app.use((err, req, res, next) => {', '  console.error(err);', '  res.status(500)', "    .json({ error: { code: 'LOI' } });", '});'],
        needs: ['express.one-error-shape'],
        hint: 'stack là tờ giấy dài. Dòng nào vừa có stack vừa có res?',
        explain: 'err.stack ghi rõ tên file và số dòng. Nó chỉ được nằm trong log.',
        whyWrong: {
          '1': 'Đủ bốn món trong ngoặc, đúng là tấm lưới.',
          '2': 'Dòng này ghi vào log cho thợ. Đúng chỗ rồi.',
        },
        source: ['S09 §13'], verified: 'run',
      },
      {
        id: '09-08-s5e', kind: 'trace', difficulty: 1, intent: 'Nhét số trên lỗi',
        prompt: 'Cục lỗi có dán số 409. Tấm lưới này đáp số mấy?',
        code: ['const err = { status: 409 };', 'console.log(err.status ?? 500);'],
        options: ['409', '500', '400'], answer: '409',
        reveal: ['409'],
        needs: ['express.one-error-shape'],
        hint: 'Dấu ?? nghĩa là: bên trái không có gì thì mới lấy bên phải.',
        explain: 'Bên trái có 409 nên dùng 409. Con số 500 chỉ dành cho lỗi không dán số.',
        whyWrong: {
          '500': '500 chỉ dùng khi bên trái trống. Ở đây có 409 rồi.',
          '400': 'Không chỗ nào trong code ghi 400 cả.',
        },
        source: ['§6'], verified: 'run',
      },
      {
        id: '09-08-s5f', kind: 'parry', difficulty: 1, intent: 'Bớt một món',
        prompt: 'Express dựa vào đâu để biết dòng này là tấm lưới, không phải trạm thường?',
        code: ['app.use((err, req, res, next) => {'],
        options: ['Có đủ bốn món trong ngoặc', 'Có chữ app.use ở đầu', 'Nằm ở dòng cuối của file'], answer: 'Có đủ bốn món trong ngoặc',
        needs: ['express.last-two'],
        hint: 'Trạm thường cầm ba món: req, res, next.',
        explain: 'Express đếm số món. Bốn món thì là lưới, ba món thì là trạm thường.',
        whyWrong: {
          'Có chữ app.use ở đầu': 'Chú gác và robot mở phong bì cũng dùng app.use mà.',
          'Nằm ở dòng cuối của file': 'Lưới nên nằm cuối thật, nhưng Express không nhận ra nó nhờ chỗ đứng.',
        },
        source: ['§6'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Đọc code như lúc đánh thật',
    bridge: true,
    ask: 3,
    scenes: [
      {
        text: 'Câu xếp trạm. Bước 1: tìm trạm trả lời. Bước 2: đặt thứ nó cần lên trên. Bước 3: đặt hai chốt xuống dưới. Rồi bắn thử từng lá thư trong đề.',
        pic: pic('factory', at('sign', 70, 50, { text: '1. Tìm trạm đáp' }), at('sign', 160, 90, { text: '2. Cần gì để trên', color: 'blue' }), at('sign', 246, 130, { text: '3. Chốt để dưới', color: 'good' })),
        code: [
          { line: "app.get('/shirts', list);", say: 'Không cần phong bì, không cần gác' },
          { line: "app.delete('/orders/:id', drop);", say: 'Cần gác. Chỉ nhìn số trên địa chỉ, không cần phong bì' },
          { line: "app.post('/notes', note);", say: 'Ai cũng gửi góp ý được, nhưng phải mở phong bì' },
        ],
      },
      {
        text: 'Câu tìm chỗ rò. Với mỗi dòng, hỏi ba câu: Có tin lời khách không? Có nói thật không? Có lộ ruột không?',
        pic: pic('factory', at('tutin', 60, 120, { size: 1.2, move: 'bob' }), at('bubble', 190, 40, { text: 'Tin ai? Nói thật? Lộ gì?' }), at('paper', 200, 110, { text: 'code', size: 1.5 })),
        code: [
          { line: 'owner: req.body.userId,', say: 'Tin lời khách: sai' },
          { line: 'res.json({ ok: false });', say: 'Không ghi số nên là 200. Nói dối: sai' },
          { line: 'message: err.message,', say: 'Lời than của database đi ra ngoài: lộ ruột' },
          { line: "readFileSync('gia.csv');", say: 'Đuôi Sync: bắt cả quán đứng chờ' },
          { line: "process.env.JWT_SECRET ?? 'ao'", say: 'Khoá dự phòng nằm trong code: chìa dưới thảm' },
        ],
      },
      {
        text: 'Chữ throw là ném một cục lỗi. Trạm dừng ngay tại đó. Cục lỗi bỏ qua mọi trạm thường, rơi thẳng xuống tấm lưới bên dưới.',
        pic: pic('factory', at('station', 70, 140, { text: 'throw', color: 'bad' }), at('station', 160, 140, { text: '404' }), at('bomb', 80, 60, { to: [270, 110] }), at('net', 270, 150, { size: 1.2 })),
        code: [
          { line: "const e = new Error('Trùng');", say: 'Nặn một cục lỗi' },
          { line: 'e.status = 409;', say: 'Dán số 409 lên nó' },
          { line: 'throw e;', say: 'Ném đi. Dòng bên dưới không chạy nữa' },
          { line: 'next(e);', say: 'Chuyền cục lỗi cho tấm lưới kế tiếp' },
          { line: 'await save();', say: 'Chờ ghi sổ, tức database. Hỏng thì Express 5 đưa lỗi tới lưới' },
        ],
      },
      {
        text: 'Câu đoán kết quả. Dò từng dòng từ trên xuống. Có lỗi mà bên dưới không còn lưới thì Express tự gửi trang HTML của nó. HTML đầy dấu <, còn app của khách chỉ đọc JSON.',
        pic: pic('factory', at('bomb', 80, 50, { to: [80, 150] }), at('cross', 80, 150), at('paper', 200, 100, { text: '<html>', size: 1.4, move: 'shake' }), at('phone', 280, 160)),
        code: [
          { line: 'shirts[req.body.id]', say: 'Tìm áo theo mã. Không có thì là undefined, tức là trống trơn' },
          { line: 'shirt.price', say: 'Hỏi giá của thứ trống trơn: nổ!' },
          { line: 'taken.has(10)', say: 'Hỏi: trong nhóm số đã có chủ, có số 10 không?' },
          { line: 'orders.push(order);', say: 'Ghi thêm một đơn vào cuối sổ' },
        ],
      },
    ],
    questions: [
      {
        id: '09-08-s6a', kind: 'order', difficulty: 2, intent: 'Trộn ba loại khách',
        prompt: 'Bọ gửi thư: 401. Minh gửi thư rách: 400. Minh gửi thư tốt: 201. Xếp bốn trạm.',
        items: [fail, buy, json, guard], validOrders: [['json', 'fail', 'guard', 'buy'], ['json', 'guard', 'fail', 'buy'], ['json', 'guard', 'buy', 'fail'], ['guard', 'json', 'fail', 'buy'], ['guard', 'json', 'buy', 'fail']], simulate: [bad, torn, good],
        needs: ['express.whole-line'],
        hint: 'Bước 1: trạm mua áo là trạm đáp. Bước 2: nó cần hai thứ nào?',
        explain: 'Gác và mở phong bì ở trên. Lưới ở dưới trạm mở phong bì để hứng thư rách.',
        whyWrong: {},
        source: ['S10 §13', 'S09 §12'], verified: 'run',
      },
      {
        id: '09-08-s6b', kind: 'spot', difficulty: 1, intent: 'Khen dù đã hỏng',
        prompt: 'Huỷ đơn bị hỏng mà khách vẫn nhận số 200. Chạm vào dòng nói dối.',
        code: ['try {', '  await removeOrder(id);', '  res.json({ ok: true });', '} catch (e) {', "  res.json({ loi: 'hỏng rồi' });", '}'],
        answerLines: [5],
        fix: 'throw e; // để tấm lưới đáp 500',
        fixedCode: ['try {', '  await removeOrder(id);', '  res.json({ ok: true });', '} catch (e) {', '  throw e;', '}'],
        needs: ['express.one-error-shape'],
        hint: 'catch là chỗ chạy khi hỏng. Trong đó thư đóng số mấy?',
        explain: 'res.json không ghi số thì là 200. Chữ bên trong nói hỏng, nhưng con số lại nói xong.',
        whyWrong: {
          '1': 'Mở đầu phần làm thử. Không sai.',
          '2': 'Đây là việc huỷ đơn. Nó hỏng nhưng không nói dối.',
          '3': 'Dòng này chỉ chạy khi huỷ xong thật.',
          '4': 'Hứng lỗi là được. Phải xem bên trong nói gì.',
        },
        source: ['S09 §13'], verified: 'run',
      },
      {
        id: '09-08-s6c', kind: 'trace', difficulty: 2, intent: 'Ném lỗi giữa đường',
        prompt: 'Đoạn này in ra những chữ nào?',
        code: ['try {', "  console.log('Một');", "  throw new Error('nổ');", "  console.log('Hai');", '} catch (e) {', "  console.log('Lưới');", '}'],
        options: ['Một, Lưới', 'Một, Hai, Lưới', 'Một, Hai', 'Lưới'], answer: 'Một, Lưới',
        reveal: ['Một', 'Lưới'],
        needs: ['express.last-two'],
        hint: 'Sau throw, dòng bên dưới còn được chạy không?',
        explain: 'throw dừng ngay, nên bỏ qua Hai. Cục lỗi rơi vào catch, giống tấm lưới.',
        whyWrong: {
          'Một, Hai, Lưới': 'Hai nằm dưới throw nên không được in.',
          'Một, Hai': 'throw làm code nhảy vào catch, chứ không đi tiếp.',
          Lưới: 'Một nằm trước throw nên đã in rồi.',
        },
        source: ['§6'], verified: 'run',
      },
      {
        id: '09-08-s6d', kind: 'spot', difficulty: 2, intent: 'Chép lời khách khai',
        prompt: 'Một dòng tin giá do khách tự ghi. Chạm vào dòng đó.',
        code: ['const shirt = shirts[req.body.id];', 'const order = {', '  owner: req.user.id,', '  total: req.body.price,', '};'],
        answerLines: [4],
        fix: 'total: shirt.price,',
        fixedCode: ['const shirt = shirts[req.body.id];', 'const order = {', '  owner: req.user.id,', '  total: shirt.price,', '};'],
        needs: ['trust.server-decides'],
        hint: 'Chữ body là tờ giấy khách viết. Dòng nào lấy tiền từ đó?',
        explain: 'Giá phải lấy từ shirt, tức là bảng giá của quầy.',
        whyWrong: {
          '1': 'Khách được chọn áo nào. Chọn xong, quầy tra bảng giá của mình.',
          '2': 'Dòng này chỉ bắt đầu tờ đơn.',
          '3': 'Tên lấy từ vòng tay. Đúng rồi.',
        },
        source: ['S09 §13'], verified: 'run',
      },
      {
        id: '09-08-s6e', kind: 'trace', difficulty: 2, intent: 'Hỏi giá thứ trống',
        prompt: 'Trong shirts chỉ có a1. Đoạn này in ra gì?',
        code: ['const shirts = { a1: { price: 90 } };', 'const shirt = shirts.b7;', 'console.log(shirt);'],
        options: ['undefined', '90', '0', 'b7'], answer: 'undefined',
        reveal: ['undefined'],
        needs: ['express.whole-line'],
        hint: 'Tìm áo b7 trong bảng giá. Có không?',
        explain: 'Không có b7 nên shirt trống trơn. Lúc này mà hỏi shirt.price là nổ.',
        whyWrong: {
          '90': '90 là giá của a1. Ở đây hỏi b7.',
          '0': 'Không tìm thấy thì là undefined, không phải số 0.',
          b7: 'b7 là mã để tìm, không phải thứ tìm được.',
        },
        source: ['§6'], verified: 'run',
      },
      {
        id: '09-08-s6f', kind: 'parry', difficulty: 2, intent: 'Kéo lưới lên đầu',
        prompt: 'Nhà máy để onError ở dòng đầu tiên. Trạm mua áo nổ thì khách nhận gì?',
        options: ['Trang HTML của Express', 'JSON từ tấm lưới', 'Số 404'], answer: 'Trang HTML của Express',
        pic: pic('factory', at('net', 60, 150), at('station', 160, 140, { text: 'mua áo', color: 'bad' }), at('bomb', 180, 60, { to: [260, 150] }), at('phone', 290, 160)),
        needs: ['express.last-two', 'express.one-error-shape'],
        hint: 'Cục lỗi rơi xuống. Bên dưới trạm mua áo có gì hứng không?',
        explain: 'Lưới ở trên nên không hứng được. Express đành gửi trang HTML của riêng nó.',
        whyWrong: {
          'JSON từ tấm lưới': 'Lưới nằm phía trên. Lỗi không bay ngược lên.',
          'Số 404': '404 dành cho thư lạc. Đây là máy nổ.',
        },
        source: ['S10 §13'], verified: 'run',
      },
    ],
  }),
]
