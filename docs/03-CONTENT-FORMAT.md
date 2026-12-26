# 03. Định dạng nội dung

Mỗi màn là một file TypeScript trong `src/content/`, chỉ chứa dữ liệu, không chứa logic. Zod kiểm tra khi chạy `npm run content:check`.

```
src/content/
├── concepts/        # mỗi khái niệm một mục, dùng chung cho Codex, gợi ý, lịch ôn
│   └── auth.ts
├── worlds/
│   └── w13/
│       ├── world.ts       # tên, cảnh nền, nhạc, di vật
│       ├── 13-05.ts       # một màn
│       └── 13-05.school.ts # phần học của màn đó
├── basics.ts        # chương vỡ lòng dùng chung
├── glossary.ts      # nghĩa các từ khó, chạm vào là hiện
└── schema.ts
```

## Khái niệm

```ts
defineConcept({
  id: 'auth.401-403-404',
  title: '401, 403 hay 404?',
  like: '401: “Cháu là ai?”. 403: “Biết cháu rồi, nhưng cháu không được phép”. 404: “Ở đây không có thứ đó”.',
  what: '401: chưa biết bạn là ai. 403: biết rồi, vai trò không được phép. 404: không có, hoặc không phải của bạn.',
  why: 'Trả 404 cho bản ghi của người khác thì người lạ không dò được id nào tồn tại.',
  smell: 'Khách A mở /api/bookings/2 của khách B mà nhận 200, hoặc nhận 403 trong khi id không có thật nhận 404.',
  test: 'Gửi token của khách khác vào mọi route có id: phải nhận 404. Cùng test đó, chủ booking phải nhận 200.',
  art: 'three-gates',
  needs: ['http.status-groups'],
  source: ['S11 §15', 'S11 §17', '§3'],
})
```

`like` là cách nói đời thường, hiện đầu tiên trên thẻ. Bốn trường `what`, `why`, `smell`, `test` tối đa 40 từ mỗi trường. Chúng cũng chính là đáp án mẫu của chế độ Vấn đáp.

## Màn

| Trường | Ý nghĩa |
|---|---|
| `id`, `world`, `title`, `isWorldBoss` | định danh |
| `boss` | `rig`, `palette`, `intro` (1–2 câu), `sabotage` (thứ nó làm hỏng cho người chơi thấy) |
| `teaches` | tối đa 3 khái niệm mới |
| `school` | phần học: các chương truyện và câu dễ, xem mục **Phần học** |
| `briefing` | tối đa 3 thẻ, mỗi thẻ tối đa 40 từ và một `demo` chạm vào được |
| `minions` | bộ câu dễ, 8 câu, mỗi trận lấy 3 |
| `phases` | 2–3 pha; mỗi pha có `hp`, `gimmick`, `pool` |
| `overdrive` | các dòng code để ghép hoặc gõ |
| `victory` | một câu chốt đáng nhớ, tối đa 20 từ |

Mỗi trận **bốc ngẫu nhiên**: `minions` 8 câu (hỏi 3), mỗi pha `hp + 4` câu (tối thiểu `hp + 3`, `content:check` bắt). Đánh lại thì những câu trận trước đã hỏi bị đẩy xuống cuối (`recent` trong bản lưu), nên gặp câu khác. Người chơi từng chê thua rồi chơi lại là thuộc đáp án (24/12/2026).

## Câu (đòn)

Trường chung cho cả tám kiểu:

| Trường | Ý nghĩa |
|---|---|
| `id` | duy nhất trong toàn game |
| `kind` | `parry` `spot` `forge` `order` `sort` `trace` `repair` `oral` |
| `prompt` | tình huống, tối đa 30 từ |
| `plain` | đề nói lại bằng lời dễ hiểu, hiện trong gợi ý và khi trả lời sai; bắt buộc với câu của phần đánh thật |
| `pic` | tuỳ chọn: một bức tranh, xem mục **Phần học** |
| `code` | tuỳ chọn, tối đa 12 dòng × 38 ký tự |
| `needs` | mọi khái niệm cần để trả lời, **kể cả kiến thức cũ**; mục đầu là khái niệm chính, được tính vào lịch ôn; gợi ý mức 2 mở đúng các thẻ này |
| `hint` | gợi ý mức 1: một câu hỏi dẫn dắt, không lộ đáp án |
| `explain` | vì sao đáp án đúng, tối đa 35 từ |
| `whyWrong` | giải thích riêng cho từng phương án sai |
| `intent` | tuỳ chọn, tối đa 5 từ: dòng "Sắp ra đòn" trên đấu trường |
| `difficulty` | 1–3 |
| `source` | `'S11 §15'` là mục 15 trong `reference/slides/S11-*.txt`; slide không có § thì ghi `'S02 slide 24'`; `'§3'` là mục 3 của `reference/lo-trinh-van-dap.md` |
| `verified` | cách đã kiểm: `run` (có test chạy đoạn code này) hoặc `slide` (đối chiếu nguồn) |

Riêng từng kiểu:

- `parry`: `options`, `answer`
- `spot`: `answerLines` (một lỗi có thể nằm trên nhiều dòng), `fix` (dòng sửa để hiện cho người chơi), `fixedCode` (bản đã sửa để test chạy thật)
- `forge`: `template` có `▢`, `tokens` gồm mảnh đúng và mảnh nhiễu, `accepts` (mọi cách ghép đúng)
- `order`: `items`, `validOrders` (đôi khi có nhiều thứ tự đúng), `simulate` (danh sách request, mỗi cái có mã mong đợi). Mỗi hộp khai báo `acts` để `engine/pipeline.ts` chạy thử như Express; test nội dung so kết quả đó với Express thật ở mọi cách xếp
- `sort`: `lanes`, `cards`
- `trace`: `options`, `answer`, `reveal` (các dòng kết quả thật khi chạy)
- `repair`: `spec` (danh sách câu), `badIndex`, `replacements`, `answer`
- `oral`: `line`, `parts: { what, why, test }`, mỗi phần có phương án đúng và phương án nhiễu; `whyWrong` theo phương án nhiễu

`sort` và `repair` chưa có trong schema: thêm khi có màn đầu tiên dùng tới.

### Biến thể tự sinh

Câu có thể khai báo `variants(rng)` để đổi số liệu, tên, thứ tự, id. Ví dụ `trace` trùng giờ tự sinh hai khoảng giờ bất kỳ và tính đáp án bằng chính công thức. Ưu tiên cho kiểu `trace`, `parry`, `sort`.

## Phần học

### Hai chương cuối luôn là chương nối với code thật

Người chơi nói: học bằng hình thì như 1 + 1 = 2, vào đánh thật lại ra 25 × 47. Vì vậy phần học nào cũng kết thúc bằng hai chương `bridge: true, ask: 3` (5–6 câu, mỗi lượt bốc 3, mỗi kiểu câu lên trước một lần):

1. **Hình nào là code nào**: lấy lại từng hình đã dạy, chỉ thẳng dòng code tương ứng.
2. **Đọc code như lúc đánh thật**: tập đúng mọi kiểu câu mà trận đánh dùng, giải thích nốt cú pháp chưa gặp. Độ khó tối đa 2.

`content:check` bắt lỗi thiếu chương nối và thiếu kiểu câu. Người đã học xong có nút **Ôn phần nối với code** để vào thẳng hai chương này. Trang truyện có `code` thì tranh tự thu nhỏ; còn chữ bên dưới thì nút Tiếp cuộn xuống trước khi sang trang. Đo trang nào dài quá màn hình bằng `tools/preview/scroll.ts`. Từ khó trùng chữ thường ngày (“cổng” của sân với cổng của server) thì `match` phải kèm ngữ cảnh, như `cổng 5173`.


Người chơi **chưa học gì**. Viết cho một bạn lớp 5: nếu bạn ấy phải hỏi lại một từ thì viết lại câu đó.

```ts
defineChapter({
  title: '401: Bạn là ai?',
  scenes: [ // 1–4 trang
    { text: 'Bác bảo vệ hỏi: “Cháu là ai?”. Minh giơ vòng tay ra.',
      pic: pic('gate', at('minh', 70, 168), at('guard', 200, 168), at('bubble', 200, 50, { text: 'Cháu là ai?' })),
      code: [{ line: 'app.use(notFound);', say: 'Trạm “không có thứ này”' }] }, // tuỳ chọn, dòng nào cũng có lời dịch
  ],
  questions: [ /* 3–4 câu, cùng định dạng với mọi câu khác */ ],
})
```

- **Một phép so sánh cho cả màn**, giữ từ đầu tới cuối: token là vòng tay, middleware là trạm, `$1` là hộp kính. Phép so sánh phải đúng với cơ chế thật, kể cả khi hỏng.
- Kể chuyện trước, **gọi tên thuật ngữ sau**: người chơi thấy cái trạm rồi mới nghe chữ middleware.
- Câu không quá 22 từ. Mỗi trang một ý. Code chỉ xuất hiện ở các chương cuối, dòng nào cũng kèm lời dịch.
- Câu hỏi chỉ hỏi điều vừa kể. Phương án sai có thể hài hước, nhưng lời giải thích vẫn phải dạy.
- Thuật ngữ mới thì thêm vào `glossary.ts`: nghĩa tối đa vài câu, không dùng thuật ngữ khác để giải thích.
- `pic(nơi, ...at(vật, x, y, { text, color, size, move, to }))`: khung 320 × 180, vật đứng tính từ chân, vật bay tính từ tâm. Danh sách vật và nơi ở `schema.ts`, hình vẽ ở `src/ui/Scene.tsx`. Tranh không được lộ đáp án.

## Cặp Song Sinh

`src/content/twins.ts`: hai thứ hay lẫn, dùng trong Phục Kích Đêm. Chỉ viết cặp mà cả hai bên đều có màn dạy.

- `task`: câu hỏi trên đầu, tối đa 16 từ. `apart`: hai bên khác nhau ở đâu, tối đa 32 từ, đọc một lần là hiểu.
- `sides`: đúng hai bên. Mỗi bên có `concept` (id có thật, hai bên khác nhau), `name` trên rổ (tối đa 14 ký tự) và **ba** tình huống. Mỗi trận bốc 5 trên 6 gói nên bên nào cũng có ít nhất hai gói.
- Tình huống: `text` tối đa 60 ký tự, `why` tối đa 16 từ, có `code: true` nếu là code. Mỗi tình huống chỉ được thuộc **một** bên; nếu cãi được là thuộc bên kia thì viết lại. Đừng để lộ tên rổ khi không cần.
- `source`: nguồn slide. Thêm cặp mới không phải sửa engine; `tests/content/twins.test.ts` kiểm các luật trên.

## Màn mẫu: 13.5 Nhân Sư Ba Cửa

Đây là chuẩn chất lượng. Các màn khác phải đạt mức này. Dưới đây là bản rút gọn để thấy hình dạng; bản đầy đủ và đúng schema hiện tại nằm ở `src/content/worlds/w13/13-05.ts`.

```ts
export default defineLevel({
  id: '13-05', world: 'w13', title: 'Nhân Sư Ba Cửa', isWorldBoss: false,
  boss: {
    rig: 'sphinx', palette: 'royal-violet',
    intro: 'Ai cũng được vào! Sao phải hỏi nhiều thế?',
    sabotage: 'Booking của Minh hiện lên trên màn hình của Hà.',
  },
  teaches: ['auth.401-403-404', 'auth.authn-vs-authz'],

  briefing: [
    { text: 'Server hỏi hai câu, theo đúng thứ tự. Câu một: bạn là ai? Không trả lời được thì 401.',
      demo: { type: 'gate', drag: ['không token', 'token hỏng', 'token của Minh'] } },
    { text: 'Câu hai: bạn có được phép không? Vai trò không được làm việc này thì 403.',
      demo: { type: 'gate', drag: ['Minh tạo sân', 'Tùng (staff) tạo sân'] } },
    { text: 'Bản ghi của người khác? Trả 404, y như nó không tồn tại, để người lạ không dò được id.',
      demo: { type: 'compare', a: 'booking của Minh', b: 'booking không có thật' } },
  ],

  minions: [
    { id: '13-05-m1', kind: 'parry', difficulty: 1,
      prompt: 'GET /api/bookings/7, không có header Authorization.',
      options: ['200', '401', '403', '404'], answer: '401',
      needs: ['auth.401-403-404'],
      hint: 'Server đã biết ai đang hỏi chưa?',
      explain: 'Không có bằng chứng danh tính nên dừng ngay ở câu hỏi thứ nhất.',
      whyWrong: {
        '200': 'Bạn vừa đưa booking cho một người không rõ là ai.',
        '403': '403 dành cho người đã biết là ai nhưng vai trò không được phép.',
        '404': 'Chưa tới bước tìm bản ghi: phải biết ai đang hỏi trước đã.',
      },
      source: ['S11 §15'], verified: 'slide' },
    // …
  ],

  phases: [
    { hp: 4, gimmick: 'three-gates', // ba cửa sáng, request lao tới, chọn cửa để đóng
      pool: [
        { id: '13-05-p1a', kind: 'parry', difficulty: 2,
          prompt: 'Minh (customer) gửi POST /api/pitches với token hợp lệ. Route này chỉ cho staff.',
          options: ['401', '403', '404', '201'], answer: '403',
          needs: ['auth.401-403-404', 'auth.roles'],
          hint: 'Server biết đây là Minh. Vậy vướng ở câu hỏi nào?',
          explain: 'Danh tính rõ rồi, nhưng vai trò customer không được tạo sân.',
          whyWrong: {
            '401': '401 bảo Minh đăng nhập lại, mà đăng nhập lại cũng không giúp được gì.',
            '404': 'Route có thật và không động tới bản ghi của ai.',
            '201': 'Khách vừa tự tạo được một sân bóng.',
          },
          source: ['S11 §16'], verified: 'slide' },
      ] },
    { hp: 4, gimmick: 'spot-in-diff',
      pool: [
        { id: '13-05-p2a', kind: 'spot', difficulty: 2,
          prompt: 'Hà đọc được booking của Minh. Dòng nào để lọt?',
          code: [
            "router.get('/api/bookings/:id',",
            '  requireAuth, async (req, res) => {',
            '  const { rows } = await pool.query(',
            "    'SELECT * FROM bookings WHERE id=$1',",
            '    [req.params.id]);',
            '  if (!rows[0]) return notFound(res);',
            '  res.json(rows[0]);',
            '});',
          ],
          answerLines: [4, 5],
          fix: 'WHERE id=$1 AND customer_id=$2',
          needs: ['auth.ownership', 'sql.placeholder'],
          hint: 'Câu truy vấn có biết ai đang hỏi không?',
          explain: 'Chủ sở hữu phải nằm trong điều kiện tìm, để bản ghi của người khác không bao giờ được lấy ra.',
          whyWrong: {
            2: 'requireAuth đúng chỗ, nhưng nó chỉ trả lời câu "bạn là ai".',
            6: 'Dòng này đúng: không thấy thì 404.',
          },
          source: ['S11 §17'], verified: 'run' },
      ] },
    { hp: 3, gimmick: 'oral-duel',
      pool: [
        { id: '13-05-p3a', kind: 'oral', difficulty: 3,
          prompt: 'Vì sao booking của người khác trả 404 chứ không phải 403?',
          line: 'WHERE id = $1 AND customer_id = $2',
          parts: {
            what: { ok: 'Chỉ tìm booking vừa đúng id vừa là của người gọi',
                    no: ['Kiểm tra token còn hạn', 'Sắp xếp booking theo khách'] },
            why:  { ok: 'Người lạ không phân biệt được "không có" với "không phải của bạn"',
                    no: ['404 chạy nhanh hơn 403', 'Express không hỗ trợ 403'] },
            test: { ok: 'Token của Hà hỏi booking của Minh → 404; Minh hỏi → 200',
                    no: ['Không token hỏi booking → 401', 'Tạo booking mới → 201'] },
          },
          needs: ['auth.401-403-404', 'auth.ownership', 'test.refusal-with-success'],
          hint: 'Nếu trả 403, người lạ vừa biết thêm được điều gì?',
          explain: '403 xác nhận bản ghi có tồn tại. 404 giống hệt câu trả lời cho id không có thật.',
          whyWrong: {},
          source: ['S11 §15', '§3'], verified: 'slide' },
      ] },
  ],

  overdrive: ['WHERE id = $1 AND customer_id = $2', "requireRole('staff')"],
  victory: '401: bạn là ai? 403: bạn không được phép. 404: ở đây không có gì cho bạn xem.',
})
```

## Luật viết nội dung

1. **Đọc slide trước khi viết**, không viết theo trí nhớ. Diễn đạt lại bằng lời của mình, không chép nguyên câu của slide.
2. **Một câu kiểm một điều.** Phải suy nghĩ mới trả lời được, không phải nhớ chữ.
3. **Phương án sai phải hấp dẫn**: là lỗi người thật hoặc trợ lý AI hay mắc. Slide có sẵn rất nhiều trong các bảng red flag và "Symptom → cause".
4. **Không để lộ đáp án** qua độ dài, qua giọng văn hay vì luôn nằm cùng một vị trí. Game tự xáo thứ tự khi hiển thị; riêng các phương án toàn số (mã trạng thái, số dòng) thì xếp tăng dần cho dễ tìm.
5. **Chỉ có đúng một đáp án đúng**, hoặc khai báo hết các đáp án đúng. Nếu người am hiểu cãi được thì viết lại đề cho rõ.
6. **Ưu tiên hậu quả hơn định nghĩa**: "tổng tiền thành 1đ" hay hơn "vi phạm nguyên tắc tin cậy".
7. Câu `spot`, `forge`, `trace` về JavaScript hoặc Express phải có test chạy thật đoạn code, cả bản sai lẫn bản đúng, và đánh dấu `verified: 'run'`. SQL thì chạy thử với PostgreSQL thật hoặc PGlite.
8. Tiếng Việt tự nhiên, câu ngắn, có duyên. Giữ thuật ngữ tiếng Anh vì đề thi và code dùng tiếng Anh.
9. Viết xong một màn thì đọc lại toàn bộ với con mắt của người khó tính: đáp án có thật sự đúng không, gợi ý có lộ không, lời giải thích có dạy thêm được gì không.

## `content:check` phải bắt

- Sai schema, vượt giới hạn từ, dòng hoặc ký tự
- `id` trùng; `needs`, `teaches`, `rig` trỏ tới thứ không tồn tại
- Thiếu `hint`, `explain`, `source`; thiếu `whyWrong` cho một phương án sai (trừ `order`)
- Thiếu phần học, thiếu `plain`; câu quá 22 từ ở truyện, `plain`, `like` hoặc bảng từ khó
- Màn dưới 14 câu, quá 3 khái niệm mới, quá 3 thẻ hướng dẫn
- Khái niệm được cần tới mà không màn nào dạy
- Đáp án đúng luôn là phương án dài nhất trong hơn 50% số câu của một màn (phần đánh thật: trượt; phần học: cảnh báo)
- In bảng phủ: buổi học và mục lộ trình → số khái niệm, số câu
