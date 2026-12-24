# LGTM: game diệt bug để học web

Game đánh boss cho **một người chơi** (chủ repo), chạy trên web và Android (PWA). Mỗi boss là một khái niệm của môn Phát triển ứng dụng web: học cơ chế trong khoảng một phút, rồi dùng đúng cơ chế đó để hạ boss.

Trả lời người dùng bằng tiếng Việt. Chữ trong game là tiếng Việt, thuật ngữ và code giữ tiếng Anh.

## Đọc theo thứ tự

1. `docs/01-GAME-DESIGN.md`: vòng chơi, chiến đấu, gợi ý, ôn lại, kinh tế
2. `docs/02-CURRICULUM.md`: 15 thế giới, 92 màn, mỗi màn dạy gì
3. `docs/03-CONTENT-FORMAT.md`: định dạng một màn, luật viết nội dung, màn mẫu
4. `docs/04-ART-AUDIO.md`: đồ hoạ, hiệu ứng, âm thanh, nguồn asset
5. `docs/05-TECH-DEPLOY.md`: kiến trúc, stack, test, CI, deploy
6. `docs/06-ROADMAP.md`: làm gì trước, khi nào coi là xong. **Bắt đầu từ mốc đầu tiên chưa tích.**

`reference/` là slide gốc và lộ trình ôn, dùng để tra cứu khi viết nội dung. Thư mục này không vào git.

## Những điều không được phá

- **Người chơi bắt đầu từ số 0.** Màn nào cũng có phần học bằng truyện tranh mà một bạn lớp 5 đọc hiểu, không tính giờ, không thua. Từ khó nào cũng chạm vào để xem nghĩa được.
- **Không có bài giảng dài.** Từ lúc bấm vào màn đến lúc ra đòn đầu tiên tối đa 90 giây, kể cả ở phần học. Trận đánh thật 4–7 phút. Mỗi màn tối đa 3 khái niệm mới.
- **Kiến thức chính là cơ chế.** Nếu thay nội dung màn bằng câu đố lịch sử mà boss vẫn chơi y hệt thì boss đó thiết kế hỏng, làm lại.
- **Sai thì phải hiểu vì sao.** Mọi câu đều có lời giải thích ngắn cho đáp án sai mà người chơi vừa chọn.
- **Lúc nào cũng có gợi ý**, kể cả cho kiến thức cũ. Đọc gợi ý thì thời gian dừng.
- **Đẹp là yêu cầu, không phải phần làm thêm.** Mỗi màn phải qua danh sách kiểm ở cuối `04-ART-AUDIO.md`.
- **Nội dung phải đúng.** Mỗi câu ghi nguồn slide. Câu nói về hành vi của code thì phải chạy thử code đó.
- **Thêm boss chỉ cần thêm nội dung**, không sửa engine. Khi người dùng muốn học thêm thứ gì, dùng skill `add-boss`.

## Cách làm việc

- Tự quyết các chi tiết nhỏ theo tài liệu. Chỉ dừng lại hỏi ở những chỗ có ghi **CẦN NGƯỜI DÙNG** trong roadmap.
- Commit cục bộ theo từng bước nhỏ. Repo công khai, push `main` là CI chạy rồi tự deploy lên GitHub Pages (người dùng đồng ý 24/12/2026). Trước mỗi lần push, soát danh sách kiểm trong `docs/05-TECH-DEPLOY.md`; không bao giờ push nhánh `lich-su-cu`.
- Sau mỗi phần giao diện: chạy thật, chụp màn hình ở 360×800 và 1280×800, tự nhìn ảnh rồi mới báo xong.
- Tài liệu sai hoặc lỗi thời thì sửa tài liệu trong cùng commit với code.
- Làm xong một mốc thì tích vào `docs/06-ROADMAP.md` và báo cho người dùng cách chơi thử.

## Lệnh (tạo ở M0)

`npm run dev` · `npm run dev -- --host` (mở trên điện thoại cùng Wi-Fi) · `npm test` · `npm run lint` · `npm run typecheck` · `npm run content:check` · `npm run build`
