# 02. Chương trình: 15 thế giới, 92 màn

Bao trọn 11 buổi học và lộ trình ôn vấn đáp. Cột **Nguồn**: `S9` là `reference/slides/S09-*.txt`; `§6` là mục 6 trong `reference/lo-trinh-van-dap.md`.

Tên boss và cách đánh là đề xuất, đổi được nếu nghĩ ra thứ vui hơn. Phần **Phải dạy** thì không được thiếu.

**Thứ tự xây khác thứ tự trong bảng.** Phần server được hỏi nhiều nhất ở vấn đáp nên làm trước: W9 → W13 → W11 → W14 → W10 → W12 → W15 → W8 → W6 → W7 → W5 → W4 → W2 → W1 → W3.

---

## W1. Cổng Mạng · bến cảng dữ liệu, tàu chở gói tin

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 1.1 | Slime Gói Tin | Request = method, path, header, body. Response = status, header, body. Mỗi file một lượt request/response | `order` ghép gói tin; ghép sai thì slime nuốt mất | S1, §3 |
| 1.2 | Sâu Địa Chỉ | URL 6 phần; origin = scheme + host + port; fragment không gửi lên server | Chém đúng đốt sâu mang phần được gọi tên | S1, S11, kickoff-bai-01 |
| 1.3 | Nhân Sư Trạng Thái | Nhóm 2xx / 3xx / 4xx / 5xx; lỗi thuộc về ai | `parry` bằng khiên bốn màu | S1, S9, §3 |
| 1.4 ★ | Kẻ Giả Trình Duyệt | Kiểm tra ở trình duyệt là tiện lợi, kiểm tra ở server mới là chốt chặn; curl bỏ qua form | Pha 1 chặn ở form; pha 2 boss đi vòng bằng curl, phải dời khiên về server | S1, S9 |

## W2. Xưởng Trợ Lý · lò rèn robot

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 2.1 | Rồng Thời Gian | commit là ảnh chụp có tác giả và cha; branch là con trỏ; merge có 2 cha; `log --author`, `show`, `blame`, `diff` | Chọn đúng lệnh để tua về lúc bug sinh ra | S2, §2 |
| 2.2 | Nhện Phụ Thuộc | ESM cần `"type": "module"` và đuôi `.js`; scripts; lockfile; `npm ci --ignore-scripts`; mỗi gói là code bạn chịu trách nhiệm | Cắt đúng sợi tơ: gói không ai xin | S2, §6 |
| 2.3 | Golem Giỏ Hàng | `reduce`, `Math.round`, `Number.isInteger`, `throw RangeError`; `toFixed` trả chuỗi | `trace` giá trị chạy qua từng khớp của golem | S2 |
| 2.4 | Tắc Kè Cú Pháp | destructuring, spread, `?.`, `??` khác `\|\|`, truthy/falsy, tham số mặc định | Boss đổi màu theo giá trị biểu thức | §4 |
| 2.5 | Sương Mù Mơ Hồ | Brief đủ 5 phần: việc, file được chạm, contract, cách biết là xong, thứ không được bịa | `repair`: câu mơ hồ làm sương dày thêm, câu rõ thổi tan | S2 |
| 2.6 | Cửa Ải Năm Tầng | Formatter, linter, type checker, test, CI: cái nào bắt lỗi gì; rules file ngắn và cụ thể | `sort` từng con bug vào đúng cửa bắt được nó | S2 |
| 2.7 ★ | Bản Sao Tự Tin | 5 red flag; Plan → Implement → Validate; việc không đảo ngược được phải do người duyệt; AI-LOG trung thực | Boss đưa diff với giọng chắc nịch; LGTM hoặc Reject | S2, §15 |

## W3. Thành Phố Lệch Pixel · thành phố neon méo mó

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 3.1 | Kiến Trúc Sư Mù | Thứ bậc, thang khoảng cách, tương phản 4.5:1, căn lề, dòng 45–75 ký tự | Chạm vào chỗ sai trên giao diện thật, sửa xong thành phố sáng lên | S3 |
| 3.2 | Song Kiếm Flex & Grid | Flex một chiều, grid hai chiều; trục chính, trục phụ; `gap`; `minmax`, `auto-fill` | `forge` CSS để xếp khiên chắn đúng hình đạn bay | S3 |
| 3.3 | Mực Co Giãn | Mobile first; `min-width`; breakpoint là chỗ layout bắt đầu xấu, không phải tên thiết bị | Kéo độ rộng, dừng đúng chỗ vỡ | S3 |
| 3.4 ★ | Khổng Lồ 1200px | Thứ vỡ trên điện thoại: `width` cứng, bảng, ảnh, nút dưới 44px, thiếu viewport; magic number, `!important`; đánh đổi của framework | Boss quá to so với màn hình; mỗi lỗi sửa được làm nó co lại | S3, S5 |

## W4. Rừng DOM · khu rừng có cây là cây DOM

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 4.1 | Quái Div Vô Danh | Landmark, một `h1`, không nhảy cấp; hợp lệ khác có nghĩa | Đặt đúng tên thì quái hiện hình và trúng đòn | S4 |
| 4.2 | Nút Giả | `button` / `a` / `div`; label khác placeholder; `type` của input; button trong form mặc định là submit | Chỉ dùng Tab và Enter để đánh; nút giả không nhận | S4 |
| 4.3 | Tam Quỷ Ép Kiểu | Chuỗi cộng chuỗi; `NaN` do thiếu giá trị đầu; `==` khác `===` | `trace` con số sát thương thật của đòn | S4 |
| 4.4 | Bóng Ma Null | Selector sai thì trả `null`; `textContent`; F5 là mất; thêm class thay vì sửa style | Đọc lỗi Console để biết bóng ma nấp ở đâu | S4 |
| 4.5 | Bầy Bong Bóng | Bubbling, event delegation với `closest`, đưa hàm chứ không gọi hàm, `preventDefault` | Đặt một bẫy ở danh sách thay vì từng con; con sinh sau vẫn dính | S4 |
| 4.6 ★ | Medusa XSS | `innerHTML` chạy dữ liệu của người dùng; `textContent` chỉ hiện nó | Chuỗi độc bay tới; chọn cách chèn: hoá đá hoặc nổ | S4, S5 |

## W5. Đầm Lầy Chờ Đợi · đầm lầy sương, thời gian trôi chậm

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 5.1 | Rùa Await | `await` dừng hàm, không dừng trang; `forEach(async)`; `Promise.all`; `await` trong vòng lặp thì chậm | `order`, `trace` thứ tự log | S5, §4 |
| 5.2 | Sứ Giả Vô Tâm | 4 điều `fetch` không làm: báo lỗi với 404/500, tự bỏ cuộc, đọc body, báo người dùng | Thiếu mảnh nào của khiên thì boss đánh vào chỗ đó | S5 |
| 5.3 | Tứ Diện | Loading, empty, error có Thử lại, done | Boss đổi mặt; đưa đúng màn hình | S5, S8 |
| 5.4 | Song Sinh CSR/SSR | Ai dựng HTML; cách nhận biết; hydration; escape ở đâu | Soi View source, tắt JavaScript để phân biệt hai bản thể | S5, S6 |
| 5.5 ★ | Ảo Ảnh Ba Phiên Bản | Đúng / sai tinh vi / gọi thứ không tồn tại; chạy đủ điều kiện rồi mới phán; `@ts-check` bắt gì, không bắt gì | Chọn điều kiện `slow`, `error`, `hang`, `empty` để lột mặt nạ, rồi keep / fix / reject | S5 |

## W6. Cung Điện Component · cung điện gương

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 6.1 | Búp Bê Lồng Nhau | Component là hàm; props từ cha, state của mình; dữ liệu đi xuống, sự kiện báo lên; React tự escape | Bẻ đúng khớp nối giữa cha và con | S6 |
| 6.2 | Vòng Xoáy Effect | Không mảng / `[]` / `[query]`; vòng lặp request | `forge` mảng phụ thuộc; sai thì bão request thật sự nổi lên | S6, §5 |
| 6.3 | Tượng Bất Biến | State được thay, không được sửa; cùng object thì không render | Đòn sửa tại chỗ xuyên qua boss, không có lỗi nào hiện ra | S6 |
| 6.4 | Quản Gia Lạc Đồ | State ở component thấp nhất mà mọi nơi cần đều nằm dưới; tổng thì tính, không lưu | Đặt đồ vào đúng tầng của cây | S6 |
| 6.5 | Kẻ Tráo Mặt Nạ | `key` theo id, không theo index | Danh sách bị lọc; đoán mặt nạ nhảy sang ai | S6 |
| 6.6 | Tiếng Vọng Cũ | Cleanup, `AbortController`; huỷ không phải lỗi; StrictMode chạy effect hai lần | Bắt câu trả lời mới, bỏ câu cũ đến muộn | S6 |
| 6.7 ★ | Hydra Im Lặng | Tổng hợp; lint, test, git diff và bạn: ai bắt được gì; không để trợ lý sửa check | Mỗi đầu là một bug không báo lỗi; chọn đúng người soi mới thấy | S6 |

## W7. Hội Đồng Form · toà nhà hành chính ma ám

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 7.1 | Hai Vị Vua | Mỗi Provider giữ một bản state; khi nào dùng context, khi nào dùng props | Hai vua đếm khác nhau; dựng một Provider bao trùm | S7 |
| 7.2 | Cơn Lốc Tải Lại | Submit mặc định tải lại trang và đưa field lên URL; controlled input cần `value` và `onChange` | Không chặn thì cả đấu trường bị tải lại | S7 |
| 7.3 | Thần Giữ Cửa Rỗng | `pattern` bỏ qua ô trống, cần thêm `required`; lỗi thì tính ra, không lưu | `sort` giá trị qua bảng luật | S7 |
| 7.4 | Phượng Hoàng Mất Trí | Component khai báo trong component: mỗi lần render là một kiểu mới, mất state | Phượng tái sinh quên hết; đưa nó ra ngoài module | S7 |
| 7.5 ★ | Song Sinh Bấm Đúp | Khoá nút khi gửi; khoá nút chỉ bảo vệ một trình duyệt; thư viện cho một cái nút tốn gì | Boss bấm đúp, đòn nhân đôi; khoá đúng lúc | S7 |

## W8. Mê Cung Hiệp Ước · mê cung cổng dịch chuyển

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 8.1 | Cánh Cửa Quên Lãng | `<a>` tải lại app, `<Link>` giữ state; `useParams` | Qua cửa sai thì mất buff đang có | S8 |
| 8.2 | Bản Đồ Sống | URL cũng là state: path / query / component / server; ba phép thử; `replace` khi gõ | `sort` bốn phía | S8 |
| 8.3 | Sứ Thần Bịa Đặt | Contract viết trước; endpoint bịa trả 200 `text/html`; một dạng lỗi chung; có ví dụ | Đối chiếu lời sứ thần với hiệp ước, vạch chỗ bịa | S8, S9 |
| 8.4 | Thước Đo Cong | Sửa harness hay sửa assertion; thay đổi `checks/` mà mình không quyết là thứ bác đầu tiên | Chọn chỗ sửa; sửa sai thì thước mất tác dụng | S8, S6 |
| 8.5 | Cổng Hậu | Guard, `?next=`, `replace`; giấu link không bảo vệ gì; open redirect | Kiểm `next` trước khi mở cổng | S8 |
| 8.6 | Người Giữ Kho | React state / sessionStorage / localStorage / cookie httpOnly: sống tới đâu, ai đọc được | `parry` các tình huống F5, đóng tab, script lạ | S8, S11 |
| 8.7 ★ | Người Gác Cổng Giả | Tổng hợp red flag khi gọi API và khi đăng nhập | Boss là một diff khổng lồ, chém từng dòng | S8 |

## W9. Lò Phản Ứng Express · nhà máy năng lượng

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 9.1 | Tháp Pháo REST | Method và mã khi thành công: 200 / 201 / 204; danh sách rỗng là `[]`, không phải 404 | `parry` theo nhịp | S9, S10 |
| 9.2 | Rết Ống Dẫn | Thứ tự: `express.json()` → route → 404 → error handler 4 tham số ở cuối | `order` các đốt, rồi bắn request chạy qua để xem nổ ở đâu | S9, S10, §6 |
| 9.3 | Con Buôn Một Đồng | Server tự tính giá và tổng, bỏ qua `total`, `price`, `userId`, `role` trong body; câu trong spec là mong muốn, ví dụ mới là test | Boss trả áo khoác 890.000đ bằng 1đ; vạch dòng tin nó | S9, S11 |
| 9.4 | Kẻ Chép Nguyên Xi | CRUD; PATCH chỉ chép trường được liệt kê; kiểm hết rồi mới lưu; 409 khi trùng | Lọc từng trường bay vào kho | S10 |
| 9.5 | Lính Gác Ngủ Quên | Guard trên chính dòng route; hoặc trả lời hoặc `next()`; `return` sau khi trả lời | Đặt lính đúng cổng; đặt sau route thì kẻ địch đi qua | S10, §6 |
| 9.6 | Chìa Khoá Dự Phòng | Chỉ `config.js` đọc env; thiếu bí mật thì dừng hẳn; không `\|\| 'secret'`; `.env` không commit, lịch sử git nhớ mãi | Tìm chìa khoá rơi trong code và trong git log | S9, S10, S11, §6 |
| 9.7 | Khối Băng Một Luồng | Một luồng chạy mọi JavaScript; `…Sync` làm mọi người chờ; `randomBytes` thay `Math.random`; id đếm lên đoán được | `…Sync` đóng băng cả đấu trường của bạn thật | S9 |
| 9.8 ★ | Lõi Phản Ứng | Tổng hợp: request sống sót qua cả pipeline; mỗi lỗi ra đúng dạng lỗi, không lộ stack trace | Tự ráp server dưới áp lực, boss gửi request ngày càng xấu | S9, S10 |

## W10. Phòng Thí Nghiệm Xanh Giả · phòng lab ánh đèn đỏ và xanh

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 10.1 | Đèn Đỏ Vô Nghĩa | Vì sao test trước; đỏ đúng lý do khác với crash; thứ tự contract + test → brief → code | `sort`: đỏ có ích / đỏ vô nghĩa / xanh đáng ngờ | S10, §12 |
| 10.2 | Kẻ Luôn Từ Chối | Test từ chối phải kèm request thành công | Boss từ chối mọi thứ mà vẫn xanh; thêm request đúng để vạch mặt | S10 |
| 10.3 | Ảo Giác Xanh | Xanh chỉ chứng minh điều nó hỏi; `curl` thứ form không bao giờ gửi | `forge` request độc để tìm lỗ | S10 |
| 10.4 | Kẻ Nới Thước | `.skip`, `[413, 500].includes`, sửa test để qua; `git diff --stat -- server/test docs/api` phải rỗng | `spot` trong diff của file test | S10, S6 |
| 10.5 ★ | Vua Xanh Giả | Test không thể sai; test gửi HTTP thật; Done means D1–D7 | Boss bất tử tới khi bạn tìm ra test đang nói dối | S10, §12, §15 |

## W11. Hầm Dữ Liệu · mỏ pha lê ngầm

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 11.1 | Thợ Mỏ Khoá | Khoá chính, khoá ngoại, `UNIQUE`, `CHECK`, `NOT NULL`; `JOIN`; `INSERT … RETURNING` | Nối đúng mạch pha lê giữa hai bảng | §7 |
| 11.2 | Đỉa SQL | Injection: dữ liệu thành code; `$1` tách code khỏi dữ liệu; 500 khi gửi `'` là dấu hiệu đầu tiên | Đỉa chui vào chuỗi ghép; `$1` nhốt nó thành chữ vô hại | S11, §7 |
| 11.3 | Đàn Dơi Vô Trật Tự | Không `ORDER BY` thì không có thứ tự; kết thúc bằng cột duy nhất; escape `%` `_` trong `ILIKE` | Sau mỗi UPDATE đàn dơi đổi chỗ; khoá đội hình | S10 |
| 11.4 | Kẻ Xếp Hàng Gian | Tên cột không dùng `$1` được, phải lấy từ danh sách cho phép; kiểm trước khi hỏi DB | `pg_sleep` làm chậm chính bạn; chặn bằng danh sách | S10 |
| 11.5 | Thủ Thư Vô Tận | `limit` có khoảng, trang quá cuối là `[]`, tổng số; CSV: ngoặc kép, BOM, ô bắt đầu bằng `=` | Lật trang không trùng không sót | S10 |
| 11.6 | Bạch Tuộc Mười Kết Nối | `pool.query` cho một câu; `pool.connect` cho transaction; `release()` trong `finally`; `BEGIN / COMMIT / ROLLBACK` | Mỗi lần quên trả, một xúc tu siết lại; đủ mười là nghẹt | S10, §7 |
| 11.7 | Kẻ Chiếm Sân | Trùng giờ: `a1 < b2 AND b1 < a2`; chạm mép thì không trùng; 409 | Kéo hai khoảng giờ trên trục thời gian | §7, kickoff-lo-trinh |
| 11.8 | Người Gieo Hạt Đôi | Dữ liệu sống lâu hơn server; seed chạy hai lần ra cùng kết quả; chỉ `DATABASE_URL`; migration khác sửa schema | Gieo lần hai không được mọc đôi | S10 |
| 11.9 | Chuông Bảy Tiếng | `timestamptz` là khoảnh khắc, `timestamp` là đồng hồ treo tường; `Asia/Ho_Chi_Minh`; nhắc đúng một lần, bỏ booking đã huỷ, là lệnh chứ không `setInterval` | Vặn chuông đúng giờ ở hai múi giờ | S10, §11 |
| 11.10 ★ | Leviathan | Tổng hợp cả hầm dữ liệu | Ba pha: tiêm, cạn pool, sai giờ | S10, S11 |

## W12. Kho Hàng Mimic · nhà kho đầy rương

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 12.1 | Rương Khai Man | Tên và `mimetype` là lời khai, byte đầu mới là bằng chứng: PNG `89 50 4E 47`, JPEG `FF D8 FF`, PDF `%PDF-` | Soi byte để biết rương nào là mimic | S10, §9 |
| 12.2 | Kẻ Nhồi Kho | `limits.fileSize` → 413; memory → kiểm → ghi; server đặt tên; `../../index.js` | `order` dây chuyền; ghi trước kiểm sau thì kho nhiễm độc | S10, §9 |
| 12.3 | Kho Hai Ngả | Đĩa của server hay dịch vụ file; DB giữ khoá; bucket riêng tư, signed URL ngắn hạn | Deploy lại: ảnh nào còn, ảnh nào mất | S10 |
| 12.4 ★ | Mimic Chúa | `photo.jpg` là trang web; `nosniff`; file riêng tư đi qua route có guard | Boss là bức ảnh đẹp tới khi bạn soi byte | S10, §9 |

## W13. Pháo Đài Danh Tính · lâu đài dấu niêm phong

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 13.1 | Người Gác Đãng Trí | HTTP không nhớ ai; session và token khác nhau ở đâu, mỗi cái dời rủi ro đi đâu | Đưa bằng chứng ở mỗi lượt đánh | S11 |
| 13.2 | Thợ Giả Con Dấu | JWT ba phần; `verify` khác `decode`; `algorithms: ['HS256']`; payload ai cũng đọc được | Sửa một chữ, con dấu vỡ; phân biệt thật giả | S11, §8 |
| 13.3 | Bóng Ma Hết Hạn | `sub`, `role`, `iat`, `exp`; token không thu lại được; lộ secret là lộ mọi tài khoản | Token cháy dần theo `exp` | S11 |
| 13.4 | Kẻ Đọc Trộm Sổ | scrypt + salt; `timingSafeEqual`; một câu trả lời cho cả hai kiểu sai | Boss dò email qua lời báo lỗi; bịt chỗ rò | S11, §8 |
| 13.5 | Nhân Sư Ba Cửa | 401 bạn là ai · 403 vai trò không được phép · 404 không phải của bạn | `parry` tốc độ cao (màn mẫu trong `03`) | S11, §3 |
| 13.6 | Kẻ Đếm Số | IDOR: id không phải quyền; chủ sở hữu nằm trong `WHERE` | Boss thử id 1, 2, 3; ghép chủ vào câu truy vấn | S11, §8 |
| 13.7 | Kẻ Tự Phong | Mass assignment: `role` trong body; chữ ký chứng minh ai viết, không chứng minh nội dung đúng | Lột từng trường boss tự gắn cho mình | S11 |
| 13.8 | Đại Sứ Ba Phần | Same-origin; preflight; CORS do trình duyệt ép, curl bỏ qua; danh sách cho phép thay `cors()` | So từng phần của origin để cho qua hay chặn | S9, S11 |
| 13.9 | Phiên Chết | Token là state và có lúc hết; 401 → xoá phiên, về `/sign-in?next=`; giỏ hàng vẫn còn | Nhận ra người gác đã chết từ lâu | S11 |
| 13.10 ★ | Ngũ Đại Lỗ Hổng | S1–S5: mỗi cái phá ý nào, bắt bằng request nào | Năm đầu, mỗi đầu chỉ lộ khi bạn gửi đúng đòn tấn công | S11, §8 |

## W14. Ngân Hàng Chữ Ký · ngân hàng mái vòm vàng

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 14.1 | Kẻ Đưa Thư | Thanh toán đi qua trình duyệt nên khách sửa được; HMAC-SHA512 hai chiều; sai chữ ký → 400 | Sửa một ký tự, niêm phong vỡ | S11, §10 |
| 14.2 | Kế Toán Gian | Server lấy số tiền từ DB ở **cả hai đầu**; chữ ký đúng mà sai số tiền → 409; cọc 30% | Boss ký thật cho số tiền sai | S11, §10 |
| 14.3 | Tiếng Vang Giao Dịch | Idempotent: `txn` là khoá, `ON CONFLICT DO NOTHING` | Đòn dội lại nhiều lần; chỉ một lần được tính | S11, §10 |
| 14.4 ★ | Kẻ Đổi Số | Tổng hợp từng chặng; cọc thành công mới giữ giờ; kết quả đến muộn; bí mật cổng thanh toán ở env | Đi hết bốn chặng, mỗi chặng một kiểm tra | S11, §10 |

## W15. Tháp Production · đỉnh tháp giữa bão

| Màn | Boss | Phải dạy | Cơ chế đặc trưng | Nguồn |
|---|---|---|---|---|
| 15.1 | Mê Lộ Đăng Nhập | Lần theo đăng nhập từ nút bấm tới DB và quay về | `order` 7 chặng trên cả ba tầng | §14 |
| 15.2 | Mê Lộ Đặt Sân | Đặt sân → trùng giờ → cọc → xác nhận: trang, endpoint, guard, bảng, quy tắc, test | Như trên, có nhánh lỗi | §14, kickoff-lo-trinh |
| 15.3 | Quan Toà Spec | Phản biện spec: tìm chỗ mơ hồ, chỗ thiếu, viết lại (35% đề thi) | `repair` nhiều lỗi | S2, S8, S11 |
| 15.4 | Kiến Trúc Sư Trưởng | Thiết kế ngắn: phác endpoint, luồng đăng nhập, chọn công nghệ và nêu lý do (35% đề thi) | Ghép thiết kế rồi bị boss tấn công vào chỗ yếu | S11 |
| 15.5 | Người Kể Chuyện Commit | Commit đổi gì, vì sao, kiểm bằng gì; contract → test đỏ → code; mục Rejected | Dựng lại câu chuyện từ git log lộn xộn | S2, S10, §15 |
| 15.6 ★ | Vị Giám Khảo | Mọi thế giới; trả lời mức A: làm gì, tại sao, test nào bắt; biết nói "để em kiểm tra" thay vì đoán bừa | `oral`; mỗi pha lấy một nhóm thế giới, ưu tiên khái niệm yếu nhất | §0, §16 |

---

## W16. Phòng Máy Đêm Trước Ngày Thi · mọi dây nối đều lộ ra ngoài

Những câu thầy hay hỏi mà 92 màn đầu chưa dạy (thêm 24/12/2026, sau khi đối chiếu lộ trình ôn với từng khái niệm).

| Màn | Boss | Phải dạy | Cơ chế | Nguồn |
|---|---|---|---|---|
| 16.1 | Kẻ Nhảy Cóc | Trạng thái chỉ đi theo bước cho phép; điều kiện trạng thái nằm trong `WHERE`; sai bước là 409, không có là 404 | Boss bấm nút của bước 3 khi mới ở bước 1 | §3 |
| 16.2 | Thẻ Của Người Đã Nghỉ | Verify xong đọc lại người dùng từ database; vai trò lấy từ sổ hôm nay; giá phải trả là một câu SQL | Token còn hạn của tài khoản đã xoá | §8 |
| 16.3 | Người Đưa Thư Một Cửa | Mọi trang gọi API qua một hàm; bốn nhánh mất mạng, 204, 401, lỗi có mã; lớp lỗi riêng | Chia thư vào bốn khay | §4 |
| 16.4 | Khuôn Đúc Ba Mặt | Hook tự viết; `useCallback`; một component vẽ tải, lỗi, rỗng | Đếm số lần effect chạy | §5 |
| 16.5 | Bưu Cục Câm | Địa chỉ gửi thư đọc từ env; hộp thư giả trong test; chưa gửi, đã gửi, gửi lỗi | Thư đi đâu, gửi mấy lần | §11, S10 |
| 16.6 ★ | Hai Quan Toà | Hai câu spec đều rõ mà cãi nhau; ai được làm; đến muộn, bấm hai lần | Tìm câu cãi nhau, rồi viết lại | S11 |

## W17. Phòng Khám Chữ Đỏ · mỗi lời báo lỗi là một bệnh án

Giao giữa tiếng Anh và code (thêm 24/12/2026). Người chơi sợ chữ đỏ vì không đọc được tiếng Anh trong đó: dạy từng từ, từng mẫu câu, rồi tìm chỗ hỏng. Nguyên văn báo lỗi phải lấy từ lệnh chạy thật.

| Màn | Boss | Phải dạy | Cơ chế |
|---|---|---|---|
| 17.1 | Kẻ Nuốt Undefined | Một lời báo có ba phần: loại lỗi, lời nhắn, chỗ xảy ra; `Cannot read properties of null (reading 'x')`: thứ đứng TRƯỚC dấu chấm bị rỗng; `is not defined`, `is not a function`, `Assignment to constant variable` | Lời báo → bệnh gì, rồi chạm dòng gây bệnh |
| 17.2 | Bà Đồng Stack Trace | Đọc stack từ trên xuống, dừng ở dòng đầu tiên là file của mình; `file:dòng:cột`; `SyntaxError` chỉ chỗ máy hết hiểu nổi, lỗi thật thường ở ngay trước | Bói sai dòng thì boss hồi máu |
| 17.3 | Còi Báo Động | Báo lỗi của đồ nghề: `EADDRINUSE`, `Cannot find module`, `duplicate key value`, `relation … does not exist`; từ hay gặp: missing, unexpected, already, refused, required, invalid | Còi kêu, chọn đúng việc phải làm đầu tiên |

## Bảng phủ

Khi viết xong một màn, `npm run content:check` phải in bảng này từ dữ liệu thật, để thấy ngay mục nào chưa được dạy.

| Buổi | Thế giới | | Mục lộ trình | Thế giới |
|---|---|---|---|---|
| S1 | W1 | | §2 Git | W2, W15 |
| S2 | W2, W15 | | §3 HTTP | W1, W9, W13 |
| S3 | W3 | | §4 JavaScript | W2, W5 |
| S4 | W4 | | §5 React | W6, W7, W8 |
| S5 | W5 | | §6 Express | W9 |
| S6 | W6 | | §7 SQL | W11 |
| S7 | W7 | | §8 Bảo mật | W13 |
| S8 | W8 | | §9 Upload | W12 |
| S9 | W9 | | §10 Thanh toán | W14 |
| S10 | W9, W10, W11, W12 | | §11 E-mail | W11 |
| S11 | W13, W14 | | §12 Test | W10 |
| | | | §13 HTML, CSS | W3, W4 |
| | | | §14–16 | W15 |

Không đưa vào game: lịch nộp, cách chấm, cách đặt tên file zip. Đó là thông tin của lớp, không phải kiến thức.

## Thế giới mở rộng (khi người dùng yêu cầu)

Ứng viên: thuật toán và Big-O, tính nhẩm phản xạ, TypeScript, Docker và CI/CD, system design, đánh giá kết quả của LLM. Thêm bằng skill `add-boss`.
