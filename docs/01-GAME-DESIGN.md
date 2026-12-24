# 01. Thiết kế game

## Một câu

Bạn là reviewer cuối cùng của một công ty bị bug xâm chiếm. Leo qua 15 thế giới, học điểm yếu của từng con boss rồi hạ nó bằng đúng kiến thức vừa học.

## Cốt truyện (nhẹ, 1–3 câu thoại mỗi màn)

Công ty KickOff (đặt sân bóng mini) để trợ lý AI tên **Tự Tin** đẩy thẳng code lên production. Code trông đẹp, chạy được, và sai một cách im lặng. Mỗi lỗi lọt qua lớn lên thành một con **Bug**. Bạn nhận con dấu **LGTM**: chỉ thứ bạn đóng dấu mới được lên production.

- **Tự Tin** đi cùng bạn. Nó nhiệt tình, vui tính và rất hay sai với giọng chắc nịch. Cuối game, bạn dạy được nó cách kiểm chứng.
- Lấy KickOff làm bối cảnh cho mọi đoạn code (sân, khung giờ, booking, cọc 30%, vai trò `customer` / `staff` / `admin`). Bối cảnh quen thì người chơi chỉ phải học một thứ mới mỗi lần. Chi tiết: `reference/kickoff-lo-trinh.md`.

## Hai cách vào một màn

Người chơi bắt đầu từ số 0, nên màn nào cũng có hai cửa:

- **Học rồi đánh** (nút chính khi chưa học màn này): 5 chương, mỗi chương 1–4 trang truyện tranh rồi 3–4 câu dễ, đánh vào chính con boss đó. Không đồng hồ, không mất tim, không trừ gì khi sai; câu sai quay lại cho tới khi đúng. Mỗi trang truyện một ý, đọc trong khoảng 10 giây, dùng hình ảnh đời thường (bác bảo vệ, dây chuyền nhà máy, robot thủ kho). Bỏ dở thì lần sau học tiếp đúng chương. Học xong được 1 sao và ít tiền.
- **Đánh thật**: trận đầy đủ như bên dưới, có đồng hồ và 5 tim.

Lần học đầu tiên của cả game có thêm chương vỡ lòng *Thư đi, thư về*: điện thoại hỏi, server trả lời, thư trả lời mang một con số. Mọi màn sau đều dựa vào đó.

Tháp chỉ rõ nên bắt đầu ở đâu: 13.5 → 9.2 → 11.2.

**Từ khó** ở mọi nơi đều gạch chân và chạm vào được: hiện nghĩa bằng lời của trẻ con, đồng hồ dừng khi đang đọc.

## Một màn đánh thật: 4–7 phút

| Bước | Thời lượng | Nội dung |
|---|---|---|
| 1. Boss xuất hiện | 5–10 s | Boss ra oai, làm hỏng một thứ thấy được: tổng tiền thành 1đ, trang đứng hình, ảnh biến thành trang web |
| 2. Hướng dẫn cơ chế | 45–75 s | Tối đa 3 thẻ, mỗi thẻ một ý, tối đa 40 từ, **có thứ để chạm vào** (kéo, bấm, xem kết quả đổi). Bỏ qua được |
| 3. Lính lác | 60–90 s | 3–4 câu dễ, dùng ngay điều vừa học. Có 1 câu ôn kiến thức cũ |
| 4. Boss | 2–4 phút | 2–3 pha, mỗi pha đổi cách đánh, không chỉ tăng tốc |
| 5. Kết | 15–20 s | Bug nổ tung, nhận thưởng, một câu chốt đáng nhớ, thẻ vào Codex |

Thua thì vào lại boss ngay, không phải xem lại hướng dẫn. Không bao giờ bắt làm lại cả thế giới.

## Chiến đấu

Thời gian thực, có dừng. Phía trên là đấu trường, phía dưới là bảng tương tác.

- Boss hiện trước **ý định** của đòn sắp tới cùng thanh đếm giờ, để người chơi biết mình đang chống cái gì.
- Trả lời đúng: ra đòn, tăng combo. Trả lời nhanh: chí mạng.
- Sai hoặc hết giờ: mất máu, mất combo, thời gian dừng để hiện lời giải thích 1–2 câu, chạm để đánh tiếp.
- Người chơi có 5 tim. Combo 5 / 10 / 20 mở hiệu ứng lớn dần và thanh **Overdrive**.
- **Overdrive** khi đầy thanh: trên điện thoại là ghép nhanh một dòng code từ các mảnh; trên máy tính có bàn phím là **gõ đúng dòng code đang rơi**. Đây là chỗ cho ý tưởng gõ chữ rơi ban đầu: thưởng thêm, không bắt buộc.

### Tám kiểu đòn

Engine chỉ cần tám kiểu này; mỗi boss kết hợp 2–4 kiểu và khoác lên hình ảnh riêng.

| Mã | Người chơi làm gì | Hợp với |
|---|---|---|
| `parry` | Đòn bay tới, chọn đúng khiên trong 2–4 cái trước khi nó chạm | mã trạng thái, chọn thẻ HTML, chọn nơi giữ state |
| `spot` | Chạm vào dòng sai trong diff | mọi red flag |
| `forge` | Kéo hoặc chạm mảnh code vào chỗ trống để rèn vũ khí | placeholder, dependency array, guard |
| `order` | Xếp các hộp đúng thứ tự, rồi xem request chạy qua | middleware, test trước code, transaction |
| `sort` | Vuốt từng thẻ về 2–4 phía khi chúng rơi xuống | keep / fix / reject, CSR / SSR, path / query / state / server |
| `trace` | Đoán kết quả, rồi xem nó chạy thật | bất đồng bộ, render, múi giờ, trùng giờ |
| `repair` | Tìm câu mơ hồ trong spec, chọn câu thay thế kiểm chứng được | phản biện spec trong đề thi |
| `oral` | Ghép câu trả lời đủ ba phần: làm gì, tại sao, test nào bắt | vấn đáp |

Giới hạn hiển thị trên điện thoại: code tối đa 12 dòng, mỗi dòng tối đa 38 ký tự (vừa màn 360px ở cỡ chữ 14px). Lựa chọn tối đa 60 ký tự.

### Độ khó

- Thời gian mỗi đòn: `đọc + nghĩ`. Đọc tính theo số từ và số dòng code; nghĩ là 6 s ở màn thường, 4 s ở pha cuối. Không bao giờ dưới 5 s cho câu có code.
- Tự điều chỉnh nhẹ: thua một boss 2 lần thì cộng 20% thời gian và mời xem lại đúng thẻ hay sai. Không nói giọng thương hại.
- Có thiết lập **Không tính giờ** cho lúc chỉ muốn học. Vẫn qua màn, không nhận sao tốc độ.
- Chế độ **Khó** mở sau khi qua thế giới: bỏ nhãn gợi nhớ, thêm phương án nhiễu gần đúng, boss có thêm một pha.

## Gợi ý (nút luôn hiện, thời gian dừng khi mở)

| Mức | Cho thấy | Ảnh hưởng |
|---|---|---|
| 1. Nhắc | Đề nói lại cho dễ hiểu, một câu hỏi dẫn dắt, nghĩa các từ khó trong câu | Không mất gì |
| 2. Ôn lại | Đúng thẻ Codex của kiến thức cần dùng, **kể cả kiến thức từ màn cũ**, kèm ví dụ | Mất chí mạng ở câu này |
| 3. Lời giải | Đáp án và lý do | Đòn không gây sát thương; khái niệm được đưa vào lịch ôn |

Mỗi câu khai báo `needs: [conceptId]`, nên game luôn biết phải mở thẻ nào. Dùng gợi ý vẫn được qua màn và được 2 sao.

## Ôn lại đan vào trận đánh

- Mỗi khái niệm nằm trong một hộp Leitner: 1, 2, 4, 7, 15 ngày. Đúng không gợi ý thì lên hộp; sai hoặc xem lời giải thì về hộp 1.
- **Phục kích đêm** (đã có, `src/engine/ambush.ts`): một trận 5 phút gom câu của mọi màn đã học, ưu tiên khái niệm đến hạn và hay sai. Nút nằm ngay dưới ô "Học tiếp". Khác bản gốc (trộn 20–30% câu cũ vào mỗi trận) vì người chơi đang học lần đầu, trộn vào trận chính dễ rối.
- **Codex**: bộ sưu tập thẻ khái niệm có hình, mỗi thẻ gồm *nói dễ hiểu · là gì · vì sao · dấu hiệu khi sai · test nào bắt*. Thẻ đổi viền theo độ thuộc. Tìm kiếm được, tra cứu độc lập được trước kỳ thi.

## Tiến trình

- Bản đồ dạng tháp, mỗi thế giới một tầng với cảnh riêng. **Mọi tầng đều vào được ngay**, vì thứ tự ôn thi khác thứ tự học. Trong một tầng thì đi lần lượt.
- Sao: 1 sao khi học xong hoặc thắng; 2 sao khi còn từ 3 tim; 3 sao khi không xem lời giải và chính xác từ 90%.
- Phá đảo: hạ boss cuối ở thế giới 15. Hoàn hảo: 3 sao toàn bộ và chế độ Khó.

| Nguồn thời gian | Ước lượng |
|---|---|
| 92 màn, lần đầu | 7–9 giờ |
| Chơi lại vì thua, săn 3 sao | 6–8 giờ |
| Chế độ Khó, boss rush | 5–7 giờ |
| Nhiệm vụ ngày (ôn) | 3–4 giờ |
| **Tổng** | **khoảng 21–28 giờ** |

Đây là ước lượng trên giấy. Từ M1 trở đi, ghi thời gian chơi thật của từng màn vào save và chỉnh theo đó.

## Tiền và cửa hàng

Tiền chỉ kiếm bằng cách chơi. Không có quảng cáo, không có tiền thật, không có thanh năng lượng.

- **Đồ dùng**, mang tối đa 2 món mỗi trận: *Linter* (loại một phương án sai hoặc khoanh nửa đoạn code có lỗi), *Unit test* (cho xem triệu chứng khi chạy), *Cà phê* (đòn chậm 40% trong 15 s), *Rollback* (hồi sinh một lần).
- **Trang phục**: áo choàng, con dấu, hiệu ứng đòn đánh, giao diện bảng code, bộ lời thoại của Tự Tin.
- **Di vật** nhận khi hạ trùm thế giới: thay đổi cách chơi nhẹ, ví dụ *Idempotency Key: đòn sai đầu tiên bị lặp lại không mất máu*. Tên và tác dụng của di vật phải khớp với khái niệm.
- Dùng đồ thì vẫn qua màn nhưng tối đa 2 sao, để 3 sao luôn có nghĩa là thật sự hiểu.

## Nghiện nhưng không phí thời gian

- Nhiệm vụ ngày dài khoảng 10–15 phút: 1 màn mới và 1 trận ôn. Chuỗi ngày có 2 lượt nghỉ mỗi tuần, đứt chuỗi không mất đồ.
- Sau 45 phút chơi liên tục, màn kết gợi ý nghỉ và cho xem hôm nay đã thuộc thêm những gì.
- Trang **Tiến độ** (`src/ui/Progress.tsx`) cho biết theo từng chủ đề của đề thi: thuộc bao nhiêu, yếu chỗ nào, nên đánh màn nào tiếp.

## Chế độ mở thêm

- **Phòng vấn đáp** (đã có, `src/ui/Viva.tsx`): hiện một đoạn code hay một khái niệm, người chơi **tự nói to** trong 45 giây, rồi mới xem đáp án mẫu ba phần, chạm phần nào đã nói được để ra mức A–D. Câu lấy từ câu `oral`, câu `spot` và mọi khái niệm; chỗ yếu và đến hạn được hỏi trước. Chọn đáp án có sẵn không thay được việc tự nói ra, nên chế độ này cần có trước buổi vấn đáp.
- **Đề thi thử** (đã có, `src/ui/Exam.tsx`): 20 câu trong 30 phút, theo đúng khuôn đề ở slide S11 §38a: 30% khái niệm (HTTP, client và server, SSR và CSR, REST, JWT), 35% phản biện spec (15.3, 16.6), 35% thiết kế ngắn (15.4 và câu nêu lý do). Đề thật không có phần tìm bug trong code nên đề thử cũng không. Không gợi ý, nộp bài mới biết đúng sai, sau đó xem lại từng câu sai. Câu bỏ trống thì mất điểm nhưng không kéo thẻ nhớ xuống. Mỗi thế giới khai `topic` là tên chủ đề của môn học.
- **Leo Tháp Đêm** (`src/ui/Climb.tsx`, `src/engine/climb.ts`): gộp Boss rush và Vô tận. Mở khi học đủ 5 màn. Mỗi tầng một boss của màn đã học, một pha 3 máu, chỗ yếu lên trước; tim và Overdrive mang theo. Qua tầng chọn một trong ba món. Mỗi 5 tầng có **Cửa Nói To**: nói thành tiếng, tự chấm, được thêm một tim. Từ tầng 10 giờ nghĩ ngắn dần, sàn 75%.
- **Phòng Phản Biện** (`src/ui/Critique.tsx`, đề ở `src/content/specs/`): phần B của đề cuối kỳ, 35% điểm. Gạch câu hở trong tờ yêu cầu (có câu tốt làm mồi), gọi tên kiểu hở (mơ hồ, thiếu, cãi nhau, tin khách), rồi tự viết lại hai câu và tự chấm: có quyết định, có con số hoặc mã trả lời, có ví dụ gửi và nhận.
- **Đường Thư** (`src/ui/Trip.tsx`, dữ liệu ở `src/content/trips/`): dắt một request qua 8–9 trạm trên bốn làn Trang, Mạng, Server, Database rồi quay về; sau đó nhìn màn hình, tab Network và log mà đoán trạm nào hỏng.
- **Thầy mở repo** (trong Phòng vấn đáp, `src/engine/repo.ts`): người chơi chọn code thật của mình, game tìm những dòng khớp với khoảng 60 mẫu và hỏi như thầy. File được đọc trong trình duyệt, **không gửi đi, không lưu**, bỏ qua `.env` và `node_modules`. Thêm khái niệm mới thì cân nhắc thêm một mẫu.

## Lớp vui (24/12/2026)

- **Chiêu riêng** (`src/content/tricks/wNN.ts`): đầu pha 2 boss tung 5 gói, người chơi ném từng gói vào đúng rổ. Rổ phải là quyết định mà màn đó dạy (401, 403 hay 404; ghi hay bỏ vì trùng), không phải "đúng, sai" chung chung. Mỗi gói trúng 3 sát thương, trúng hết thêm 5; ném sai không mất tim, và chiêu không kết liễu được boss. Màn mới nên có một chiêu; `tests/content/tricks.test.ts` kiểm luật viết.
- **Phản đòn** (`src/engine/counter.ts`): cứ 3 câu chọn đáp án đúng thì boss cãi "sao không phải X?". Lời bẻ lấy từ `whyWrong` có sẵn nên không phải soạn gì; lời nào nhắc lại chính đáp án hay con số trong đó thì tự bị loại. Bẻ đúng thêm 5 sát thương, sai không mất gì. Vì vậy `whyWrong` càng cụ thể càng hay.
- **Kẻ thù cũ** (`src/engine/wanted.ts`): câu trả lời sai lên bảng truy nã, để ít nhất 20 giờ rồi được chen lên đầu trận. Bắt đúng ở hai ngày khác nhau thì gỡ.
- **Hôm nay** (`src/engine/daily.ts`): học một màn, một trận Phục kích, nói to 3 câu. Chuỗi ngày chịu được hai hôm nghỉ mỗi tuần. Ngày thi do người chơi tự đặt, không ghi trong code. Chọn "Ôn vấn đáp trước" thì tháp xếp phần server lên đầu.
- **Tiệm Tự Tin** (`src/content/shop.ts`): trang phục chỉ đổi màu ảnh dựng sẵn bằng `filter`, nên giữ được nếp vải. Đồ dùng xài trong trận thì trận đó tối đa 2 sao. Di vật rơi ra khi hạ trùm, tác dụng phải khớp với bài học của thế giới đó.
- **Chế độ Khó** (`src/engine/hard.ts`): mở khi màn đã 2 sao. 3 tim, bỏ câu dễ, giấu tranh và lời báo đòn, câu chọn nào đúng cũng bị cãi.
- **Thị trấn sáng đèn** (`src/ui/TownMap.tsx`): mỗi thế giới một toà nhà, mỗi màn một tầng. Học xong thì sáng, hạ trùm thì lên đèn màu, sắp quên thì cửa sổ nhấp nháy và có bọ. Nghỉ chơi không làm mất gì.

## Đài Nghe Đêm: nghe rồi gõ (tiếng Anh)

Người dùng tự nghĩ ra: thi listening đọc chữ cái và số rất nhanh, dễ nhầm H với 8. Game đọc, người chơi gõ, dò **từng ký tự**: đúng thì ký tự bay vào boss, sai thì dội ngược về người chơi.

- Mười màn đầu: nguyên âm, H/8/J/G, nhóm B P D T V, 13 với 30, số hàng trăm nghìn, số điện thoại (oh, double, triple), đánh vần tên và mã bưu điện, tên không đánh vần (Michael, John…), giá giờ ngày phòng, và bẫy đính chính ("sorry, no…").
- Sáu màn sau là **Tiếng Dân Code** (en-11 tới en-16, 96 câu): từ viết một đằng đọc một nẻo (cache, queue, height), đuôi s và ed, tên tệp và lệnh, báo lỗi có thật, họp đứng, sếp đổi ý. Màn hình hiện câu có chỗ trống, game đọc cả câu, người chơi gõ chữ thiếu. Gõ xong thì hiện nghĩa và mẹo; cuối trận liệt kê câu gõ sai để nghe lại.
- Mỗi màn: phần **Luyện tai** (chạm để nghe từng cặp hay nhầm, có mẹo), rồi ba vòng nhanh dần, có vòng qua điện thoại rè hoặc trong quán ồn.
- Tám tim. Gõ sai một chỗ ba lần thì được mách. Combo từ 10 thì mỗi chữ mạnh gấp đôi. Nghe lại lần đầu miễn phí, từ lần hai đọc chậm và mất combo. Cuối trận hiện các cặp hay nhầm để nghe lại.
- Chữ cái và số lẻ bốc ngẫu nhiên lúc chơi nên không thuộc đáp án được.
- Giọng thu sẵn bằng Piper từ bộ giọng VCTK: tám người Anh, Scotland, Ireland, Ấn Độ, Úc, Mỹ, Nam Phi. **Không nhái giọng người đọc trong đề thi thật.**
- Mã: `src/content/english/`, `src/engine/dictation.ts`, `src/audio/voice.ts`, `src/ui/Listen.tsx`, `tools/voice/`. Câu có chỗ trống nằm ở `dev.ts` (`ask` là câu, `vi` là nghĩa). Thêm câu thì sửa `lines.ts` hoặc `dev.ts` rồi chạy lại `tools/voice/make.py` kèm tên gói để chỉ thu gói đó. Máy đọc sai thì chèn phiên âm vào `say`: `[[ ˈeɪsɪŋk ]]`.

## Lối thoát (24/12/2026)

Nút bánh răng luôn nằm góc trên bên phải đấu trường ở mọi màn: ra mắt, thẻ hướng dẫn, truyện, câu học, trận đánh. Mở ra là cài đặt và **Thoát về tháp**. Thoát giữa phần học thì lần sau học tiếp đúng chương. Nút Back của điện thoại và phím Esc cũng mở bảng này.
