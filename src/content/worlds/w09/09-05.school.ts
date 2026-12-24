import { at, defineChapter, pic } from '../../define'
import type { PipeItem, PipeRequest } from '../../schema'

const guard: PipeItem = { id: 'guard', tag: 'GÁC', code: "app.use('/pitches', requireAuth)", say: 'Chú gác soi vòng tay', acts: { type: 'guard', path: '/pitches' } }
const remove: PipeItem = { id: 'remove', tag: 'XOÁ SÂN', code: "app.delete('/pitches/:id', remove)", say: 'Trạm xoá sân', acts: { type: 'route', method: 'DELETE', path: '/pitches/7', status: 200 } }
const list: PipeItem = { id: 'list', tag: 'XEM SÂN', code: "app.get('/pitches', list)", say: 'Trạm xem sân', acts: { type: 'route', method: 'GET', path: '/pitches', status: 200 } }
const inGuard: PipeItem = { ...guard, code: 'requireAuth' }
const inJson: PipeItem = { id: 'json', tag: 'JSON', code: 'express.json()', say: 'Mở phong bì', acts: { type: 'json' } }
const inCreate: PipeItem = { id: 'create', tag: 'TẠO SÂN', code: 'create', say: 'Tạo sân mới', acts: { type: 'route', method: 'POST', path: '/pitches', needsBody: true, status: 201 } }

const bad: PipeRequest = { label: 'DELETE /pitches/7, không vòng tay', say: 'Bọ không vòng tay đòi xoá sân', method: 'DELETE', path: '/pitches/7', expect: 401 }
const good: PipeRequest = { label: 'DELETE /pitches/7, có vòng tay', say: 'Minh có vòng tay xoá sân', method: 'DELETE', path: '/pitches/7', token: true, expect: 200 }
const see: PipeRequest = { label: 'GET /pitches, không vòng tay', say: 'Người lạ xem sân', method: 'GET', path: '/pitches', expect: 200 }
const badCreate: PipeRequest = { label: 'POST /pitches, không vòng tay', say: 'Bọ không vòng tay đòi tạo sân', method: 'POST', path: '/pitches', body: 'ok', expect: 401 }
const goodCreate: PipeRequest = { ...badCreate, label: 'POST /pitches, có vòng tay', say: 'Minh có vòng tay tạo sân', token: true, expect: 201 }

export default [
  defineChapter({
    title: 'Chú gác ở cổng sân',
    scenes: [
      {
        text: 'Minh trông coi một sân bóng. Ai cũng được đứng ngoài xem bảng giờ. Nhưng muốn dọn bỏ một cái sân thì phải là người của sân.',
        pic: pic('gate', at('minh', 60, 168, { move: 'hop' }), at('ball', 104, 156, { move: 'spin' }), at('sign', 176, 48, { text: 'Bảng giờ: ai cũng xem' }), at('gate', 250, 168)),
      },
      {
        text: 'Người của sân có một chiếc vòng tay. Trước cổng có chú lính gác. Có vòng tay thì chú nói “Mời vào!”. Không có thì chú nói “Dừng lại!”.',
        pic: pic('gate', at('minh', 52, 168), at('band', 92, 108, { size: 1.1, move: 'bob' }), at('guard', 178, 168), at('bubble', 180, 42, { text: 'Có vòng tay! Mời vào!' }), at('gate', 272, 168)),
      },
      {
        text: 'Trong server cũng y như vậy. Lá thư đòi xoá sân phải gặp chú gác trước. Không có vòng tay thì nó nhận số 401, nghĩa là “Bạn là ai?”.',
        pic: pic('gate', at('bug', 48, 120, { move: 'bob' }), at('letter', 84, 110, { to: [140, 110] }), at('guard', 184, 168), at('bubble', 186, 42, { text: 'Dừng lại! Bạn là ai?' }), at('reply', 278, 104, { text: '401', move: 'bob' })),
      },
    ],
    questions: [
      {
        id: '09-05-s1a', kind: 'parry', difficulty: 1, intent: 'Chui qua cổng',
        prompt: 'Con bọ không có vòng tay, đòi xoá một cái sân. Chú gác nói gì?',
        options: ['Dừng lại! Rồi đưa số 401', 'Mời vào!', 'Chẳng nói gì cả'], answer: 'Dừng lại! Rồi đưa số 401',
        pic: pic('gate', at('bug', 66, 124, { size: 1.2, move: 'bob' }), at('guard', 180, 168), at('big', 182, 44, { text: '?' }), at('gate', 276, 168)),
        needs: ['express.guard-on-route'],
        hint: 'Chú nhìn cổ tay của bọ và không thấy gì.',
        explain: 'Không có vòng tay thì chú chặn lại. Số 401 nghĩa là “Bạn là ai?”.',
        whyWrong: {
          'Mời vào!': 'Mời bọ vào thì nó dọn sạch sân bóng mất!',
          'Chẳng nói gì cả': 'Chú im lặng thì bọ cứ đứng đó chờ, cổng kẹt luôn.',
        },
        source: ['S10 §12'], verified: 'run',
      },
      {
        id: '09-05-s1b', kind: 'parry', difficulty: 1, intent: 'Canh nhầm chỗ',
        prompt: 'Bảng giờ sân thì ai cũng được xem. Chỗ nào mới cần chú gác?',
        options: ['Chỗ xoá sân', 'Chỗ xem bảng giờ', 'Chỗ để trái bóng'], answer: 'Chỗ xoá sân',
        pic: pic('gate', at('sign', 70, 70, { text: 'Bảng giờ' }), at('ball', 160, 150, { move: 'hop' }), at('cross', 256, 74, { size: 1.2, move: 'pulse' }), at('sign', 256, 120, { text: 'Xoá sân', color: 'bad' })),
        needs: ['express.guard-on-route'],
        hint: 'Việc nào làm hỏng đồ của người khác nếu ai cũng làm được?',
        explain: 'Chỉ xem thì không hại ai. Xoá thì mất thật, nên phải có người canh.',
        whyWrong: {
          'Chỗ xem bảng giờ': 'Canh ở đây thì khách mới tới không xem được giờ để đặt sân.',
          'Chỗ để trái bóng': 'Trái bóng tự lăn được, cần gì ai canh!',
        },
        source: ['S10 §12'], verified: 'slide',
      },
      {
        id: '09-05-s1c', kind: 'parry', difficulty: 1, intent: 'Giấu chiếc vòng',
        prompt: 'Minh có vòng tay, tới xoá cái sân cũ. Chú gác làm gì?',
        options: ['Mời vào, để trạm xoá làm việc', 'Đưa số 401', 'Tự tay xoá sân giúp Minh'], answer: 'Mời vào, để trạm xoá làm việc',
        pic: pic('gate', at('minh', 58, 168, { move: 'walk' }), at('band', 98, 108, { move: 'bob' }), at('guard', 186, 168), at('gate', 278, 168)),
        needs: ['express.answer-or-next'],
        hint: 'Chú gác chỉ canh cổng. Việc xoá là của trạm phía sau.',
        explain: 'Chú xem vòng tay rồi cho đi tiếp. Mỗi trạm chỉ làm việc của mình.',
        whyWrong: {
          'Đưa số 401': '401 dành cho người không có vòng tay. Minh có mà.',
          'Tự tay xoá sân giúp Minh': 'Chú bỏ cổng đi xoá sân thì lấy ai canh?',
        },
        source: ['S10 §11'], verified: 'slide',
      },
    ],
  }),
  defineChapter({
    title: 'Đứng sau cổng thì canh ai?',
    scenes: [
      {
        text: 'Hôm nay trời lạnh. Chú gác lùi ra đứng tuốt phía sau trạm xoá sân cho đỡ gió. Rồi chú ngủ quên.',
        pic: pic('gate', at('station', 130, 140, { text: 'xoá sân', color: 'bad' }), at('guard', 264, 168), at('bubble', 248, 42, { text: 'Khò khò…' })),
      },
      {
        text: 'Con bọ đi tới. Nó gặp trạm xoá sân trước. Trạm làm luôn, trả lời luôn. Lá thư dừng ở đó, chẳng bao giờ tới chỗ chú gác.',
        pic: pic('gate', at('bug', 36, 120, { move: 'hop' }), at('letter', 66, 110, { to: [120, 110] }), at('station', 150, 140, { text: 'xoá sân', color: 'bad' }), at('reply', 178, 52, { text: '200', move: 'bob' }), at('guard', 282, 168, { size: 0.9 })),
      },
      {
        text: 'Muốn chắc chắn, đặt chú gác ngay trước cửa của trạm cần canh. Nhìn cửa là thấy chú. Quên thì cũng thấy ngay.',
        pic: pic('gate', at('letter', 34, 112, { to: [92, 112] }), at('guard', 136, 168), at('arrow', 188, 112), at('station', 248, 140, { text: 'xoá sân', color: 'good' }), at('sign', 190, 34, { text: 'gác trước, xoá sau', color: 'good' })),
      },
    ],
    questions: [
      {
        id: '09-05-s2a', kind: 'order', difficulty: 1, intent: 'Đổi chỗ chú gác',
        prompt: 'Xếp hai trạm để bọ không xoá được sân. Kéo để dời, hoặc chạm vào cả hai để đổi chỗ.',
        items: [remove, guard], validOrders: [['guard', 'remove']], simulate: [bad, good],
        pic: pic('gate', at('bug', 40, 120, { move: 'hop' }), at('station', 130, 140, { text: '1' }), at('station', 220, 140, { text: '2', color: 'good' }), at('guard', 292, 168, { size: 0.8 })),
        needs: ['express.guard-on-route'],
        hint: 'Lá thư đi từ trên xuống. Ai phải gặp nó trước?',
        explain: 'Chú gác gặp lá thư trước thì mới kịp chặn. Trạm xoá đứng sau chú.',
        whyWrong: {},
        source: ['S10 §12'], verified: 'run',
      },
      {
        id: '09-05-s2b', kind: 'parry', difficulty: 1, intent: 'Lẻn qua lúc ngủ',
        prompt: 'Chú gác đứng sau trạm xoá sân. Vì sao bọ xoá được?',
        options: ['Thư gặp trạm xoá trước, xong là hết', 'Bọ chạy nhanh hơn chú gác', 'Chú gác quen thân với bọ'], answer: 'Thư gặp trạm xoá trước, xong là hết',
        pic: pic('gate', at('bug', 44, 120, { move: 'hop' }), at('station', 140, 140, { text: 'xoá sân', color: 'bad' }), at('guard', 256, 168), at('bubble', 240, 42, { text: 'Hả? Ai vừa qua?' })),
        needs: ['express.guard-on-route', 'express.pipeline'],
        hint: 'Trạm nào trả lời thì lá thư dừng ở đó.',
        explain: 'Trạm xoá trả lời rồi, lá thư không đi tiếp nữa. Chú gác không hề nhìn thấy nó.',
        whyWrong: {
          'Bọ chạy nhanh hơn chú gác': 'Nhanh hay chậm không quan trọng. Quan trọng là ai đứng trước.',
          'Chú gác quen thân với bọ': 'Chú còn chưa gặp bọ lần nào!',
        },
        source: ['S10 §12'], verified: 'run',
      },
      {
        id: '09-05-s2c', kind: 'parry', difficulty: 1, intent: 'Giả vờ có vòng tay',
        prompt: 'Muốn thử xem cổng có ai canh không, bạn làm thế nào?',
        options: ['Đi thử mà không đeo vòng tay', 'Đi thử có đeo vòng tay', 'Đứng xa nhìn cho chắc'], answer: 'Đi thử mà không đeo vòng tay',
        pic: pic('gate', at('ha', 60, 168, { move: 'walk' }), at('gate', 180, 168), at('big', 180, 60, { text: '?' }), at('guard', 280, 168, { size: 0.9 })),
        needs: ['express.guard-on-route'],
        hint: 'Có vòng tay thì cổng có người canh hay không cũng qua được.',
        explain: 'Không vòng tay mà vẫn qua được thì biết ngay là cổng không có ai canh.',
        whyWrong: {
          'Đi thử có đeo vòng tay': 'Có vòng tay thì lúc nào cũng qua. Bạn chẳng biết được gì thêm.',
          'Đứng xa nhìn cho chắc': 'Đứng xa thì thấy có chú gác. Nhưng không thấy chú đang ngủ!',
        },
        source: ['S10 §12'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Gặp ai cũng phải nói',
    scenes: [
      {
        text: 'Mỗi người tới cổng, chú gác phải nói đúng một câu. “Dừng lại!” là trả lời và lá thư quay về. “Mời vào!” là đẩy lá thư đi tiếp.',
        pic: pic('gate', at('guard', 160, 168), at('sign', 74, 60, { text: 'Dừng lại!', color: 'bad' }), at('reply', 74, 118, { text: '401' }), at('sign', 250, 60, { text: 'Mời vào!', color: 'good' }), at('gate', 268, 168)),
      },
      {
        text: 'Có hôm Minh đưa vòng tay, chú gật gù khen đẹp, rồi ngủ mất. Chú quên nói “Mời vào!”. Minh đứng chờ mãi mà không biết vì sao.',
        pic: pic('gate', at('minh', 60, 168), at('band', 100, 108), at('bubble', 88, 40, { text: 'Chú ơi…?' }), at('guard', 200, 168), at('bubble', 226, 42, { text: 'Vòng đẹp… khò…' })),
      },
      {
        text: 'Im lặng là lỗi khó tìm nhất. Không có số nào báo về, chỉ có trang quay mãi. Nên với mỗi kiểu khách, hãy hỏi: “Chú sẽ nói câu gì?”.',
        pic: pic('gate', at('phone', 70, 160, { size: 1.4 }), at('arrow', 70, 92, { move: 'spin' }), at('bubble', 206, 46, { text: 'Có vòng: nói gì? Không vòng: nói gì?' }), at('tutin', 220, 128, { size: 1.2, move: 'bob' })),
      },
    ],
    questions: [
      {
        id: '09-05-s3a', kind: 'parry', difficulty: 1, intent: 'Ru chú gác ngủ',
        prompt: 'Minh đưa vòng tay, chú gác im lặng rồi ngủ. Điện thoại của Minh thấy gì?',
        options: ['Trang quay mãi không dừng', 'Số 401', 'Số 200, xong rồi'], answer: 'Trang quay mãi không dừng',
        pic: pic('gate', at('minh', 56, 168), at('phone', 98, 166, { move: 'shake' }), at('guard', 210, 168), at('bubble', 214, 42, { text: 'Khò khò…' })),
        needs: ['express.answer-or-next'],
        hint: 'Có ai gửi thư trả lời cho Minh chưa?',
        explain: 'Không ai trả lời, không ai đẩy thư đi. Điện thoại chỉ biết ngồi chờ.',
        whyWrong: {
          'Số 401': 'Muốn có số 401 thì chú phải nói “Dừng lại!”. Chú có nói gì đâu.',
          'Số 200, xong rồi': 'Lá thư chưa tới được trạm xoá, nên chưa có gì xong cả.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-05-s3b', kind: 'parry', difficulty: 1, intent: 'Đẩy thư đi lạc',
        prompt: 'Chú gác muốn cho lá thư đi tiếp tới trạm sau. Chú nói câu nào?',
        options: ['Mời vào!', 'Dừng lại!', 'Khò khò'], answer: 'Mời vào!',
        pic: pic('gate', at('letter', 44, 108, { to: [120, 108] }), at('guard', 164, 168), at('big', 166, 44, { text: '?' }), at('station', 268, 140, { text: 'xoá sân', color: 'good' })),
        needs: ['express.answer-or-next'],
        hint: 'Có hai câu. Một câu gửi thư về, một câu đẩy thư đi.',
        explain: '“Mời vào!” đẩy thư sang trạm sau. Trong code, câu này viết là next().',
        whyWrong: {
          'Dừng lại!': 'Câu này gửi thư trả lời về, lá thư không đi tiếp nữa.',
          'Khò khò': 'Tiếng ngáy không phải là một câu trả lời đâu!',
        },
        source: ['S10 §11', '§6'], verified: 'slide',
      },
      {
        id: '09-05-s3c', kind: 'parry', difficulty: 1, intent: 'Đếm số khách',
        prompt: 'Có hai kiểu khách: có vòng tay và không có. Chú gác cần chuẩn bị mấy câu nói?',
        options: ['Hai câu, mỗi kiểu khách một câu', 'Một câu cho người có vòng tay', 'Không câu nào, chỉ cần đứng đó'], answer: 'Hai câu, mỗi kiểu khách một câu',
        pic: pic('gate', at('minh', 50, 168), at('band', 88, 108), at('bug', 130, 124, { move: 'bob' }), at('guard', 236, 168), at('big', 238, 44, { text: '?' })),
        needs: ['express.answer-or-next'],
        hint: 'Kiểu khách nào không được nghe câu gì thì sẽ ra sao?',
        explain: 'Kiểu khách nào cũng phải có một câu. Thiếu một câu là có người đứng chờ mãi.',
        whyWrong: {
          'Một câu cho người có vòng tay': 'Còn người không có vòng tay thì sao? Họ sẽ đứng chờ mãi.',
          'Không câu nào, chỉ cần đứng đó': 'Vậy thì ai tới cũng kẹt ở cổng. Đông lắm đó!',
        },
        source: ['S10 §13'], verified: 'slide',
      },
    ],
  }),
  defineChapter({
    title: 'Nói xong thì thôi!',
    scenes: [
      {
        text: 'Lần này bọ tới, chú gác tỉnh. Chú hô “Dừng lại!” và đưa số 401. Tốt lắm! Nhưng chú quen miệng, nói tiếp luôn: “Mời vào!”.',
        pic: pic('gate', at('bug', 50, 120, { move: 'bob' }), at('reply', 96, 72, { text: '401' }), at('guard', 176, 168), at('bubble', 206, 40, { text: 'Dừng lại!... Mời vào!' }), at('gate', 280, 168)),
      },
      {
        text: 'Thế là bọ vẫn chui vào xoá sân. Nó cầm số 401 trong tay mà cười. Ai nhìn thấy số 401 cũng tưởng là đã chặn được rồi.',
        pic: pic('gate', at('reply', 60, 70, { text: '401', size: 1.1 }), at('gate', 140, 168), at('bug', 210, 110, { size: 1.2, move: 'hop' }), at('cross', 272, 120, { size: 1.3, move: 'pulse' }), at('bubble', 224, 38, { text: 'Hì hì, vào được rồi!' })),
      },
      {
        text: 'Trạm xoá làm xong lại gửi thêm một lá thư nữa. Server than: “Thư đã gửi đi rồi mà!”. Mỗi lá thư hỏi chỉ có một lá trả lời thôi.',
        pic: pic('gate', at('server', 70, 168, { move: 'shake' }), at('bubble', 104, 44, { text: 'Thư đã gửi đi rồi mà!' }), at('reply', 200, 90, { text: '401', to: [292, 90] }), at('reply', 200, 142, { text: '200', move: 'shake' })),
      },
      {
        text: 'Cách trị: trả lời xong thì ngậm miệng lại, thôi luôn. Trong code, “thôi luôn” là chữ return. Gặp nó, các dòng bên dưới không chạy nữa.',
        pic: pic('gate', at('guard', 90, 168), at('bubble', 100, 42, { text: 'Dừng lại! Hết.' }), at('sign', 220, 70, { text: 'return = thôi luôn', color: 'good' }), at('check', 220, 124, { size: 1.4, move: 'pulse' })),
      },
    ],
    questions: [
      {
        id: '09-05-s4a', kind: 'parry', difficulty: 1, intent: 'Nghe câu thứ hai',
        prompt: 'Chú gác nói “Dừng lại!”, rồi lỡ miệng nói tiếp “Mời vào!”. Cái sân ra sao?',
        options: ['Vẫn bị bọ xoá mất', 'An toàn, vì đã có số 401', 'Tự mọc thêm một sân mới'], answer: 'Vẫn bị bọ xoá mất',
        pic: pic('gate', at('bug', 66, 120, { move: 'hop' }), at('guard', 170, 168), at('bubble', 190, 42, { text: 'Dừng lại!... Mời vào!' }), at('gate', 276, 168)),
        needs: ['express.return-after-answer'],
        hint: 'Câu “Mời vào!” có mở cổng không?',
        explain: 'Câu thứ hai mở cổng. Bọ cầm số 401 mà vẫn đi vào được.',
        whyWrong: {
          'An toàn, vì đã có số 401': 'Số 401 chỉ là chữ trên thư. Cổng thì đã mở ra rồi.',
          'Tự mọc thêm một sân mới': 'Ước gì được thế! Nhưng bọ chỉ biết phá thôi.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-05-s4b', kind: 'parry', difficulty: 1, intent: 'Cướp chữ thôi',
        prompt: 'Trong code, chữ nào nghĩa là “thôi luôn, đừng làm gì nữa”?',
        options: ['return', 'next()', 'delete'], answer: 'return',
        pic: pic('gate', at('guard', 90, 168), at('big', 190, 80, { text: '?' }), at('tutin', 270, 120, { move: 'bob' })),
        needs: ['express.return-after-answer'],
        hint: 'next() là “Mời vào!”. Vậy còn chữ nào để dừng?',
        explain: 'return dừng ngay tại chỗ. Các dòng bên dưới nó không được chạy.',
        whyWrong: {
          'next()': 'next() là “Mời vào!”, đẩy lá thư sang trạm sau.',
          delete: 'delete nghĩa là xoá. Đó là việc con bọ muốn làm!',
        },
        source: ['S10 §13'], verified: 'slide',
      },
      {
        id: '09-05-s4c', kind: 'parry', difficulty: 1, intent: 'Gửi thư lần hai',
        prompt: 'Server than: “Thư đã gửi đi rồi mà!”. Lỗi này do đâu?',
        options: ['Trả lời hai lần cho một lá thư', 'Người đưa thư đi lạc đường', 'Hết giấy viết thư'], answer: 'Trả lời hai lần cho một lá thư',
        pic: pic('gate', at('server', 70, 168, { move: 'shake' }), at('reply', 180, 80, { text: '401', move: 'bob' }), at('reply', 256, 80, { text: '200', move: 'shake' })),
        needs: ['express.return-after-answer'],
        hint: 'Một lá thư hỏi thì có mấy lá trả lời?',
        explain: 'Trả lời xong mà không dừng thì code lại trả lời lần nữa. Lá thứ hai không gửi được.',
        whyWrong: {
          'Người đưa thư đi lạc đường': 'Lá thư đầu đã tới nơi rồi. Rắc rối là có thêm lá thứ hai.',
          'Hết giấy viết thư': 'Server không dùng giấy thật đâu, nên chẳng bao giờ hết!',
        },
        source: ['S10 §13'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Hình nào là code nào?',
    bridge: true,
    ask: 3,
    scenes: [
      {
        text: 'Mỗi dòng app là một trạm, đọc từ trên xuống. Chú gác tên là requireAuth. Đặt chú trong dòng route thì các món chạy từ trái sang phải.',
        pic: pic('gate', at('letter', 30, 108, { to: [84, 108] }), at('guard', 126, 168), at('sign', 126, 40, { text: 'requireAuth' }), at('arrow', 184, 108), at('station', 248, 140, { text: 'remove', color: 'bad' })),
        code: [
          { line: "app.get('/pitches', list);", say: 'Trạm xem sân, nhận thư GET. Ai cũng xem được' },
          { line: "app.delete('/pitches/:id',", say: 'Trạm xoá sân, nhận thư DELETE. :id là số của sân' },
          { line: '  requireAuth, remove);', say: 'Gặp chú gác trước, rồi mới tới việc xoá' },
          { line: "app.use('/pitches', requireAuth);", say: 'Chú gác đứng riêng, canh mọi thư tới /pitches phía dưới' },
          { line: "app.post('/pitches', create);", say: 'Thư POST: tạo sân mới, đáp 201' },
          { line: "app.patch('/pitches/:id', edit);", say: 'Thư PATCH: sửa một cái sân đã có' },
        ],
      },
      {
        text: 'Mở nắp chú gác ra xem. Chú cầm ba món: req là thư hỏi, res là thư trả lời, next là câu “Mời vào!”.',
        pic: pic('gate', at('guard', 160, 168, { size: 1.1 }), at('letter', 60, 90, { move: 'bob' }), at('sign', 60, 46, { text: 'req' }), at('reply', 256, 90, { text: '401', size: 0.9, move: 'bob' }), at('sign', 256, 46, { text: 'res', color: 'good' }), at('bubble', 160, 30, { text: 'next()' })),
        code: [
          { line: 'function requireAuth(req, res, next) {', say: 'Chú gác, tay cầm ba món' },
          { line: '  if (!req.headers.authorization) {', say: 'Nếu KHÔNG thấy vòng tay trên thư. Dấu ! là “không”' },
          { line: '    return res.status(401).end();', say: 'Đáp “Dừng lại!” với số 401, rồi thôi luôn' },
          { line: '  }', say: 'Hết phần dành cho người lạ' },
          { line: '  next();', say: 'Tới được đây là có vòng tay: “Mời vào!”' },
          { line: '}', say: 'Hết. Chú gác thật còn soi cả dấu mộc trên vòng' },
        ],
      },
      {
        text: 'Trạm xoá sân cũng mở nắp được. Trạm này trả lời bằng res.json. Không ghi số thì số là 200.',
        pic: pic('gate', at('station', 90, 140, { text: 'remove', color: 'bad', size: 1.2 }), at('cross', 180, 100, { move: 'pulse' }), at('sign', 180, 50, { text: 'sân số 7' }), at('reply', 270, 100, { text: '200', move: 'bob' })),
        code: [
          { line: 'function remove(req, res) {', say: 'Trạm xoá sân' },
          { line: '  const id = req.params.id;', say: 'Lấy số trên địa chỉ, như số 7 trong /pitches/7' },
          { line: '  pitches.delete(id);', say: 'Xoá cái sân có số đó' },
          { line: '  res.json({ ok: true });', say: 'Trả lời: xong rồi, số 200' },
        ],
      },
    ],
    questions: [
      {
        id: '09-05-s5a', kind: 'parry', difficulty: 1, intent: 'Bịt miệng chú gác',
        prompt: 'Trong code của chú gác, câu “Mời vào!” là dòng nào?',
        options: ['next();', 'res.status(401).end();', 'return;'], answer: 'next();',
        pic: pic('gate', at('minh', 56, 168), at('band', 96, 108, { move: 'bob' }), at('guard', 190, 168), at('bubble', 192, 42, { text: 'Mời vào!' }), at('gate', 282, 168)),
        needs: ['express.answer-or-next'],
        hint: 'Câu này đẩy lá thư sang trạm kế tiếp.',
        explain: 'next() đẩy thư sang trạm sau, đúng nghĩa “Mời vào!”.',
        whyWrong: {
          'res.status(401).end();': 'Dòng này gửi thư trả lời số 401, tức là “Dừng lại!”.',
          'return;': 'return là “thôi luôn”. Nó không nói với khách câu nào.',
        },
        source: ['S10 §11', '§6'], verified: 'slide',
      },
      {
        id: '09-05-s5b', kind: 'parry', difficulty: 1, intent: 'Đọc ngược dấu than',
        prompt: 'Dòng code này là câu hỏi nào của chú gác?',
        code: ['if (!req.headers.authorization) {'],
        options: ['Khách không có vòng tay à?', 'Khách có vòng tay à?', 'Khách tên là gì?'], answer: 'Khách không có vòng tay à?',
        needs: ['express.answer-or-next'],
        hint: 'Dấu ! đứng đầu nghĩa là gì?',
        explain: 'Dấu ! nghĩa là “không”. Nếu không có vòng tay thì làm phần trong ngoặc nhọn.',
        whyWrong: {
          'Khách có vòng tay à?': 'Muốn hỏi câu này thì phải bỏ dấu ! đi.',
          'Khách tên là gì?': 'Dòng này chỉ xem có vòng tay hay không, chưa đọc tên.',
        },
        source: ['§6', 'S10 §12'], verified: 'run',
      },
      {
        id: '09-05-s5c', kind: 'order', difficulty: 1, intent: 'Tráo món trong ngoặc',
        prompt: 'Xếp ba món nằm trong ngoặc của trạm tạo sân. Bọ phải nhận 401, Minh nhận 201.',
        items: [inCreate, inGuard, inJson],
        validOrders: [['guard', 'json', 'create'], ['json', 'guard', 'create']],
        simulate: [badCreate, goodCreate],
        needs: ['express.guard-on-route', 'express.body-first'],
        hint: 'Việc tạo sân cần soi vòng tay xong và mở phong bì xong.',
        explain: 'create làm xong là trả lời luôn, nên nó phải đứng cuối. Hai món kia đứng trước.',
        whyWrong: {},
        source: ['S10 §11', '§6'], verified: 'run',
      },
      {
        id: '09-05-s5d', kind: 'spot', difficulty: 1, intent: 'Ngủ ở hàng dưới',
        prompt: 'Bọ vẫn huỷ được lượt đặt sân. Chạm vào dòng chú gác đứng sai chỗ.',
        code: ["app.get('/bookings', mine);", "app.delete('/bookings/:id', cancel);", "app.use('/bookings', requireAuth);"],
        answerLines: [3],
        fix: "đưa app.use('/bookings', requireAuth); lên đầu",
        fixedCode: ["app.use('/bookings', requireAuth);", "app.get('/bookings', mine);", "app.delete('/bookings/:id', cancel);"],
        needs: ['express.guard-on-route'],
        hint: 'Chú gác tên là requireAuth. Chú đang đứng trên hay dưới trạm huỷ?',
        explain: 'Trạm huỷ trả lời trước rồi, thư không xuống tới chú gác nữa.',
        whyWrong: {
          '1': 'Đây là trạm xem các lượt đặt. Nó không phải chú gác.',
          '2': 'Đây là cửa bị hở. Người đáng ra phải canh nó đang đứng ở dòng khác.',
        },
        source: ['S10 §12'], verified: 'run',
      },
      {
        id: '09-05-s5e', kind: 'trace', difficulty: 1, intent: 'Mời bọ vào nhà',
        prompt: 'Bọ không có vòng tay, gửi thư xoá sân 7. Nó nhận số mấy?',
        code: ['function requireAuth(req, res, next) {', '  if (!req.headers.authorization) {', '    return res.status(401).end();', '  }', '  next();', '}', "app.delete('/pitches/:id',", '  requireAuth, remove);'],
        options: ['401', '200', '404'], answer: '401',
        reveal: ['không có vòng tay → vào if', 'return 401', 'sân 7 còn nguyên'],
        needs: ['express.guard-on-route', 'express.return-after-answer'],
        hint: 'Bọ có rơi vào phần trong if không? Ở đó ghi số nào?',
        explain: 'Không có vòng tay thì vào if, nhận 401 rồi dừng. Trạm remove không được gọi.',
        whyWrong: {
          '200': '200 là của remove. Bọ không đi được tới đó.',
          '404': '404 là “không có thứ này”. Ở đây chú gác hỏi “Bạn là ai?”.',
        },
        source: ['S10 §13', 'S10 §11'], verified: 'run',
      },
      {
        id: '09-05-s5f', kind: 'parry', difficulty: 1, intent: 'Tháo một chữ',
        prompt: 'Xoá chữ return ở dòng 2 đi. Bọ sẽ thế nào?',
        code: ['if (!req.headers.authorization) {', '  return res.status(401).end();', '}', 'next();'],
        options: ['Nhận 401, nhưng vẫn vào được', 'Nhận 401 và bị chặn như cũ', 'Đứng chờ mãi ở cổng'], answer: 'Nhận 401, nhưng vẫn vào được',
        needs: ['express.return-after-answer'],
        hint: 'Không có return thì sau dòng 2, code chạy tới dòng nào?',
        explain: 'Gửi 401 xong, code chạy tiếp tới next(). Đó là “Dừng lại! Mời vào!”.',
        whyWrong: {
          'Nhận 401 và bị chặn như cũ': 'Thứ chặn bọ lại chính là return. Bỏ nó đi thì next() chạy.',
          'Đứng chờ mãi ở cổng': 'Bọ đã nhận được thư 401 rồi, đâu phải chờ.',
        },
        source: ['S10 §13'], verified: 'run',
      },
    ],
  }),
  defineChapter({
    title: 'Đọc code như lúc đánh thật',
    bridge: true,
    ask: 3,
    scenes: [
      {
        text: 'Câu xếp trạm. Bước 1: tìm chú gác, đọc địa chỉ chú canh. Bước 2: việc cần canh đứng sau chú. Việc ai cũng làm được thì đứng trước.',
        pic: pic('gate', at('station', 56, 140, { text: 'xem', color: 'good' }), at('guard', 136, 168), at('station', 212, 140, { text: 'xoá', color: 'bad' }), at('station', 286, 140, { text: '404' }), at('letter', 14, 46, { to: [300, 46] })),
        code: [
          { line: "app.get('/pitches', list);", say: 'Ai cũng xem được: đứng trước chú gác' },
          { line: "app.use('/pitches', requireAuth);", say: 'Từ đây trở xuống phải có vòng tay' },
          { line: "app.delete('/pitches/:id', remove);", say: 'Việc cần canh: đứng sau chú' },
          { line: 'express.json()', say: 'Mở phong bì để đọc body. Phong bì rách thì nổ' },
          { line: 'app.use(notFound);', say: 'Thư lạc: 404, đứng dưới mọi route' },
          { line: 'app.use(onError);', say: 'Tấm lưới hứng lỗi: có chỗ nổ thì đáp 500' },
        ],
      },
      {
        text: 'Câu tìm dòng sai. Đi thử hai lượt: một lượt là bọ, một lượt là Minh. Lượt nào cũng phải gặp đúng một câu trả lời, rồi dừng.',
        pic: pic('gate', at('bug', 50, 118, { move: 'bob' }), at('minh', 110, 168), at('band', 146, 108), at('guard', 230, 168), at('sign', 230, 40, { text: 'mỗi lượt một câu', color: 'good' })),
        code: [
          { line: 'res.status(401).end(); // rồi next()', say: 'Sai: “Dừng lại! Mời vào!”. Thiếu return' },
          { line: 'return; // rồi mới res.status(401)', say: 'Sai: bỏ về trước khi nói. Khách chờ mãi' },
          { line: 'next(); // rồi mới if (…)', say: 'Sai: mở cổng xong mới hỏi vòng tay' },
          { line: "console.log('Vòng tay thật');", say: 'Chỉ ghi nhật ký. Không phải câu trả lời cho khách' },
          { line: 'if (!pitches.has(id)) {', say: 'Nếu không có sân số này. Ở đây cũng cần return' },
        ],
      },
      {
        text: 'Câu đoán kết quả. Lần theo từng dòng, gặp return mới dừng. next() thì khác: nó gọi trạm sau làm xong, rồi quay lại chạy nốt dòng dưới.',
        pic: pic('gate', at('guard', 80, 168), at('sign', 80, 38, { text: 'next()' }), at('arrow', 150, 96), at('station', 224, 140, { text: 'remove', color: 'good' }), at('letter', 116, 60, { to: [220, 60] })),
        code: [
          { line: "console.log('A');", say: 'In chữ A ra nhật ký, ở terminal' },
          { line: 'next();', say: 'Gọi trạm sau. Trạm sau xong thì quay về đây' },
          { line: "console.log('C');", say: 'Dòng này vẫn chạy, vì next() không phải return' },
          { line: 'return next();', say: 'Mời vào, rồi thôi luôn. Chắc ăn nhất' },
        ],
      },
      {
        text: 'Trả lời hai lần thì sao? Khách nhận lá thư đầu tiên. Lá thứ hai không gửi được, và nhật ký ghi một câu tiếng Anh dài. Nhớ mặt nó nhé.',
        pic: pic('gate', at('server', 60, 168, { move: 'shake' }), at('reply', 150, 70, { text: '401', to: [280, 70] }), at('reply', 150, 130, { text: '200', move: 'shake' }), at('cross', 200, 130), at('minh', 290, 168, { size: 0.9 })),
        code: [
          { line: 'res.status(401).end();', say: 'Lá thứ nhất: bay đi rồi, khách thấy 401' },
          { line: 'res.json({ ok: true });', say: 'Lá thứ hai: nổ lỗi, không gửi được' },
          { line: 'Cannot set headers', say: 'Không ghi được lên phong bì nữa…' },
          { line: 'after they are sent', say: '…vì thư đã gửi đi rồi' },
        ],
      },
    ],
    questions: [
      {
        id: '09-05-s6a', kind: 'order', difficulty: 2, intent: 'Canh cả bảng giờ',
        prompt: 'Người lạ xem được sân nhưng không xoá được. Xếp ba dòng này.',
        items: [guard, remove, list], validOrders: [['list', 'guard', 'remove']], simulate: [see, bad, good],
        needs: ['express.guard-on-route', 'express.pipeline'],
        hint: 'Bước 1: chú gác canh mọi thư tới /pitches. Bước 2: việc nào mở cho mọi người?',
        explain: 'Xem sân trả lời trước khi gặp chú gác. Xoá sân thì phải đi qua chú.',
        whyWrong: {},
        source: ['S10 §12', 'S10 §11'], verified: 'run',
      },
      {
        id: '09-05-s6b', kind: 'spot', difficulty: 1, intent: 'Quên chữ thôi',
        prompt: 'Trạm sửa sân: không có tên sân thì đáp 400. Chạm vào dòng cần thêm return.',
        code: ['function edit(req, res) {', '  if (!req.body.name) {', '    res.status(400).end();', '  }', '  save(req.body.name);', '  res.json({ ok: true });', '}'],
        answerLines: [3],
        fix: 'return res.status(400).end();',
        fixedCode: ['function edit(req, res) {', '  if (!req.body.name) {', '    return res.status(400).end();', '  }', '  save(req.body.name);', '  res.json({ ok: true });', '}'],
        needs: ['express.return-after-answer'],
        hint: 'Đi thử một lượt với thư thiếu tên. Bạn gặp mấy câu trả lời?',
        explain: 'Đáp 400 rồi mà không dừng, code vẫn lưu tên rỗng và trả lời lần nữa.',
        whyWrong: {
          '1': 'Dòng này chỉ mở đầu trạm sửa sân.',
          '2': 'Câu hỏi “không có tên à?” là đúng.',
          '5': 'Lưu tên là việc cần làm khi thư có tên. Dòng này không sai.',
          '6': 'Đây là câu trả lời cho thư viết đúng. Giữ nguyên.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-05-s6c', kind: 'spot', difficulty: 2, intent: 'Cất chữ mời vào',
        prompt: 'Minh có vòng tay mà trang quay mãi. Chạm vào dòng mà thư của Minh tới rồi kẹt lại ở đó.',
        code: ['function requireAuth(req, res, next) {', '  if (!req.headers.authorization) {', '    return res.status(401).end();', '  }', "  console.log('Chào Minh');", '}'],
        answerLines: [5],
        fix: 'thêm next(); ngay dưới dòng này',
        fixedCode: ['function requireAuth(req, res, next) {', '  if (!req.headers.authorization) {', '    return res.status(401).end();', '  }', "  console.log('Chào Minh');", '  next();', '}'],
        needs: ['express.answer-or-next'],
        hint: 'Đi lượt của Minh. Minh bỏ qua phần trong if, rồi tới dòng nào?',
        explain: 'console.log chỉ ghi vào nhật ký. Thiếu next() nên thư của Minh nằm im.',
        whyWrong: {
          '1': 'Chú gác cầm next trong tay rồi, chỉ là quên dùng.',
          '2': 'Minh có vòng tay nên không vào phần này.',
          '3': 'Đây là câu dành cho bọ, và nó đúng.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-05-s6d', kind: 'trace', difficulty: 2, intent: 'Chạy quá đà',
        prompt: 'Lá thư đi qua trạm này. Terminal in ra những chữ nào?',
        code: ['app.use((req, res, next) => {', "  console.log('Một');", '  res.end();', "  console.log('Hai');", '  return;', "  console.log('Ba');", '});'],
        options: ['Một, Hai', 'Một', 'Một, Hai, Ba', 'Hai, Ba'], answer: 'Một, Hai',
        reveal: ['Một', 'Hai', '→ 200'],
        needs: ['express.return-after-answer'],
        hint: 'Thứ gì làm code dừng lại: res.end() hay return?',
        explain: 'res.end() gửi thư đi nhưng code vẫn chạy. Tới return mới thật sự dừng.',
        whyWrong: {
          Một: 'res.end() chỉ gửi thư đi. Nó không dừng code.',
          'Một, Hai, Ba': 'Ba nằm dưới return nên không bao giờ được in.',
          'Hai, Ba': 'Code chạy từ trên xuống, nên Một phải được in đầu tiên.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-05-s6e', kind: 'trace', difficulty: 2, intent: 'Đuổi mà không đuổi',
        prompt: 'Bọ không có vòng tay, gửi thư xoá sân 7. Chuyện gì xảy ra?',
        code: ['function requireAuth(req, res, next) {', '  if (!req.headers.authorization) {', '    res.status(401).end();', '  }', '  next();', '}', "app.delete('/pitches/:id',", '  requireAuth, remove);'],
        options: ['Bọ nhận 401, sân 7 mất', 'Bọ nhận 401, sân 7 còn', 'Bọ nhận 200, sân 7 mất'], answer: 'Bọ nhận 401, sân 7 mất',
        reveal: ['gửi 401', 'không có return → next()', 'remove xoá sân 7'],
        needs: ['express.return-after-answer', 'express.guard-on-route'],
        hint: 'Tìm chữ return. Không thấy thì sau 401 code đi đâu?',
        explain: 'Lá 401 bay đi trước, nên bọ thấy 401. Nhưng code chạy tiếp tới next() và sân bị xoá.',
        whyWrong: {
          'Bọ nhận 401, sân 7 còn': 'Vậy thì phải có return trước res. Ở đây không có.',
          'Bọ nhận 200, sân 7 mất': 'Lá 401 được gửi trước rồi. Lá 200 tới sau không gửi được nữa.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-05-s6f', kind: 'parry', difficulty: 2, intent: 'Giấu câu tiếng Anh',
        prompt: 'Nhật ký ghi: Cannot set headers after they are sent. Bạn đi tìm gì trong code?',
        options: ['Chỗ trả lời mà không return', 'Chỗ quên gọi next()', 'Chú gác đứng sau route'], answer: 'Chỗ trả lời mà không return',
        pic: pic('gate', at('server', 70, 168, { move: 'shake' }), at('bubble', 122, 44, { text: 'Thư đã gửi đi rồi mà!' }), at('tutin', 256, 120, { size: 1.2, move: 'bob' })),
        needs: ['express.return-after-answer'],
        hint: 'Câu đó nói thư đã gửi rồi. Vậy code đang định làm gì nữa?',
        explain: 'Có chỗ trả lời xong vẫn chạy tiếp, rồi trả lời lần hai. Thêm return là hết.',
        whyWrong: {
          'Chỗ quên gọi next()': 'Quên next() thì khách chờ mãi, chứ không có lá thư thừa nào.',
          'Chú gác đứng sau route': 'Khi đó route trả lời đúng một lần. Lỗi khác, và nhật ký im lặng.',
        },
        source: ['S10 §13'], verified: 'run',
      },
      {
        id: '09-05-s6g', kind: 'oral', difficulty: 2, intent: 'Tập nói về chữ return',
        prompt: 'Tập nhé! Trạm sửa sân có dòng này cho lá thư thiếu tên sân. Trả lời đủ ba ý.',
        plain: 'Nói “thư sai rồi” xong thì phải thôi, đừng làm tiếp.',
        line: 'return res.status(400).end();',
        parts: {
          what: { ok: 'Đáp 400 rồi dừng ngay tại đây', no: ['Đáp 400 rồi làm tiếp các dòng ở dưới', 'Dừng lại mà không đáp gì cho khách'] },
          why: { ok: 'Thiếu return thì các dòng dưới vẫn chạy', no: ['Thiếu return thì khách không nhận được số 400', 'Có return thì thư bay nhanh hơn'] },
          test: { ok: 'Gửi thư thiếu tên: 400, và sân không đổi', no: ['Gửi thư thiếu tên: khách nhận đúng con số 400', 'Gửi thư đủ tên: 200'] },
        },
        needs: ['express.return-after-answer'],
        hint: 'Khách thấy một con số. Còn cuốn sổ thì sao?',
        explain: 'Đáp xong phải dừng. Nhìn con số thôi chưa đủ, hãy mở sổ ra xem có bị sửa không.',
        whyWrong: {
          'Đáp 400 rồi làm tiếp các dòng ở dưới': 'Có return thì không làm tiếp nữa.',
          'Dừng lại mà không đáp gì cho khách': 'Khách có nhận 400, vì res.status(400).end() chạy trước khi dừng.',
          'Thiếu return thì khách không nhận được số 400': 'Khách vẫn nhận 400. Lá thư đầu tiên đã bay đi rồi.',
          'Có return thì thư bay nhanh hơn': 'return chỉ để dừng, không làm thư nhanh hơn.',
          'Gửi thư thiếu tên: khách nhận đúng con số 400': 'Thiếu return thì khách vẫn thấy 400. Phải mở sổ ra xem nữa.',
          'Gửi thư đủ tên: 200': 'Thư đủ tên không đi qua dòng này.',
        },
        source: ['S10 §13'], verified: 'slide',
      },
    ],
  }),
]
