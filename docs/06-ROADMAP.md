# 06. Lộ trình xây

Mốc bên ngoài: vấn đáp, rồi đến thi cuối kỳ. Vì vậy phần server và chế độ Vấn đáp làm trước, phần HTML/CSS làm sau.

Nguyên tắc: **xong mốc nào là chơi được mốc đó.** Không xây sẵn hệ thống cho thứ chưa có màn dùng.

## M0. Khung

- [x] `git init`, đặt email `noreply` của GitHub cho repo, Vite + React + TypeScript + Phaser, lint, typecheck, Vitest, Playwright
- [x] `engine/` với trận đấu tối thiểu, có test
- [x] Schema nội dung và `content:check`
- [x] Viết `.github/workflows/ci.yml` (chưa push)

**Xong khi:** mọi lệnh trong `CLAUDE.md` chạy xanh, và một câu `parry` hình vuông đánh được hình tròn trên điện thoại qua Wi-Fi.

## M1. Ba boss thật đẹp

Ba màn, ba cảm giác khác nhau, đều có ích ngay cho vấn đáp:

- [x] **13.5 Nhân Sư Ba Cửa** (`parry`, `spot`, `oral`)
- [x] **9.2 Rết Ống Dẫn** (`order` có mô phỏng request, `spot`)
- [x] **11.2 Đỉa SQL** (`forge`, `parry`, `trace`)
- [x] Đủ vòng chơi: xuất hiện → hướng dẫn → lính → boss → kết; ba mức gợi ý; Codex; tim, combo, sao, tiền; bản lưu
- [x] Đồ hoạ, hiệu ứng, âm thanh ở mức hoàn thiện, không phải bản nháp

**Xong khi:** ba màn qua danh sách kiểm của `04-ART-AUDIO.md`.

**CẦN NGƯỜI DÙNG:** chơi thử 3 màn trên điện thoại rồi trả lời: có vui không, có đẹp không (hay đổi sang phương án B), khó hay dễ, hướng dẫn dài hay ngắn. **Sửa tới khi hài lòng rồi mới làm M2**; nhân 3 màn chưa hay thành 92 màn chưa hay là phí công.

## M2. Đưa lên mạng

- [x] Qua danh sách kiểm trước khi push trong `05-TECH-DEPLOY.md`, rồi tạo repo công khai `lgtm` (đã được đồng ý)
- [x] CI xanh, deploy tự động, chơi được offline: https://maithuchaidang.github.io/lgtm/ (24/12/2026). Còn thử cài lên điện thoại thật
- [x] Nút cập nhật khi có màn mới; xuất, nhập bản lưu

**Xong khi:** người dùng mở link, cài lên điện thoại, bật chế độ máy bay và vẫn đánh được boss.

## M3. Gói vấn đáp

- [x] W9 Express · W13 Danh tính · W11 Dữ liệu · W14 Thanh toán (32 màn)
- [x] Bản đồ tháp, lịch ôn và phục kích
- [x] **Chế độ Vấn đáp**: tự nói to rồi tự chấm
- [x] Trang Tiến độ theo chủ đề

Làm xong thế giới nào deploy thế giới đó. Nếu thiếu thời gian: làm đủ kiến thức của cả 4 thế giới trước, trùm thế giới và cửa hàng để sau.

## M4. Gói thi cuối kỳ

- [x] W10 Test · W12 Upload · W15 Tháp Production · W8 Route và contract
- [x] **Đề thi thử**
- [ ] Kiểu đòn `repair` hoàn chỉnh

## M5. Trọn chương trình

- [x] W6 · W7 · W5 · W4 · W2 · W1 · W3. Đủ 92 màn (24/12/2026), soát từng câu và chạy thật phần lớn code trong câu hỏi
- [x] Tiệm Tự Tin: trang phục, đồ dùng, di vật; Overdrive gõ phím
- [x] Chế độ Khó, Nhiệm vụ ngày, Leo Tháp Đêm (gộp Boss rush và Vô tận), Phản đòn, Kẻ thù cũ, Thị trấn sáng đèn, Thầy mở repo
- [x] Chiêu riêng cho từng boss (`src/content/tricks/`), Phòng Phản Biện, Đường Thư, thế giới 17 đọc báo lỗi tiếng Anh
- [ ] Bảng phủ không còn ô trống

## M5b. Chơi mỗi ngày (25/12/2026)

- [x] Năm trang chính, trang Nhà chỉ ba màn lớn, bản đồ có dãy chấm kéo qua lại, chuyển cảnh
- [x] Ví theo sổ, thưởng lần đầu, nhiệm vụ ngày và tuần nhiều bậc, chuỗi ngày, xếp hạng mua sao, bảy bộ trang phục 3D
- [x] App Android đóng gói bằng Capacitor, CI tự ký và đưa lên Releases
- [x] Phòng Huy Chương: mỗi boss một huy chương, 16 huy chương thành tích, tự tay treo vào ô trống
- [x] Đăng nhập Google, đồng bộ nhiều máy và bảng xếp hạng (dự án Firebase `lgtm-game-2e284d`)

## M5c. Bản 3D và nhịp trận (26/12/2026)

- [x] Đấu trường 3D thời gian thực, 23 boss, 7 bộ đồ, 3 cảnh; màn chọn 2D hay 3D
- [x] Đóng Dấu, rương ba nấc, nút Màn tiếp, câu nói sau trận thắng, lịch ôn theo ngày thi
- [x] Đáp án nằm trọn khung ở điện thoại dọc, ngang và máy tính bảng
- [ ] Đo khung hình bản 3D trên điện thoại và máy tính bảng thật

## M6. Đánh bóng và đưa vào CV

- [ ] Chỉnh độ khó theo thời gian chơi thật, nhắm tổng khoảng 24 giờ
- [x] README tiếng Anh: ảnh động, link chơi, kiến trúc, cách kiểm nội dung bằng CI, điều đã học
- [ ] Đọc lại repo như nhà tuyển dụng: không có `reference/`, không có thông tin cá nhân, `CREDITS.md` đủ

## Mãi về sau

Người dùng nói "tôi muốn học X" → skill `add-boss`.

---

## Nhật ký

Mỗi mốc ghi 3–5 dòng: đã làm gì, quyết định nào khác tài liệu và vì sao, người dùng góp ý gì.

### M0 và M1 (23/12/2026)

- Xong khung, engine, ba màn 13.5, 9.2, 11.2 (62 câu, mỗi trận khoảng 5 phút theo mô phỏng), Codex, bản lưu, CI (chưa push).
- Khác tài liệu: oxlint thay typescript-eslint; code 38 ký tự mỗi dòng thay vì 42; hình và âm thanh đều tự làm trong code, không tải gói asset; `sort`, `repair`, phục kích, cửa hàng và bản đồ nhiều tầng để tới mốc có màn dùng.
- Đã kiểm: 76 test, Playwright ở hai cỡ màn hình, 60 fps trên máy tính. **Chưa kiểm trên điện thoại thật.**
- Chờ người dùng chơi thử và trả lời bốn câu hỏi của M1.

### Sửa M1 theo góp ý (23/12/2026)

- Người dùng: "game hay, mỗi tội khó quá, tôi chưa học gì, đọc chả hiểu gì hết; giải thích cho trẻ lớp 5 cũng hiểu; nền trống quá, lấp bằng animation hay hình vui vui".
- Thêm chế độ **Học rồi đánh** cho cả ba màn (chương vỡ lòng và 15 chương truyện, 48 câu dễ), bảng từ khó chạm vào được, "Nói dễ hiểu" cho cả 62 câu cũ.
- Lấp chỗ trống: thị trấn động, sinh vật bay trong đấu trường, đám bạn nhỏ ở bảng câu hỏi, tranh trong câu hỏi.
- Đổi hướng: tài liệu gốc coi người chơi đã học trên lớp. Từ nay mọi màn phải dạy từ số 0, nên **mỗi màn mới cần thêm phần học**; tính công việc này vào M3–M5.
- Chờ người dùng chơi thử lại: đã dễ hiểu chưa, phần học dài hay ngắn, nền đã đủ vui chưa.

### Đợt lớn sau khi chơi thử lần hai (24/12/2026)

- Người dùng: thanh máu chạy ngược; đồ hoạ "nhựa"; phần học không thoát được; học thì dễ mà đánh thì khó hẳn; câu hỏi rập khuôn, thua xong là thuộc đáp án. Cho toàn quyền, không đợi duyệt từng mốc, nên M3 làm trước M2.
- Dựng lại toàn bộ hình đấu trường bằng Blender. Boss dáng người dùng chung một khung (`tools/art/humans.py`, `src/arena/rigs/Human.ts`): thêm boss mới chỉ cần một khối trong `humans.py` và một dòng trong `Human.ts`.
- Nhiều màn dùng chung hình boss. Muốn mỗi màn một dáng thì thêm dần vào `humans.py`.
- Tháp chia theo thế giới, có ô "Học tiếp ở đây".
- Danh sách màn đã có: `src/content/index.ts`. Dòng còn `//` là chưa làm.
- **Chưa kiểm:** điện thoại thật; chất lượng câu chữ của từng màn mới bởi người chơi.

### Bản 3D và lượt thử của tám subagent (đêm 25/12, sáng 26/12/2026)

- Người dùng muốn hình đẹp hơn nữa và cho toàn quyền chọn cách làm. Bản 2D đã tới hạn nên thêm bản 3D bằng three.js, dùng lại mô hình Blender; bản 2D giữ nguyên cho máy yếu.
- Năm người thử và ba người góp ý (đều là subagent) tìm ra chuỗi ngày kẹt ở 1, Leo Tháp mất thưởng, trang Nhiệm vụ không cuộn, đáp án khuất dưới mép và vài chục lỗi nhỏ; đã sửa gần hết.
- **Chưa kiểm:** độ mượt bản 3D trên máy thật của người chơi.
