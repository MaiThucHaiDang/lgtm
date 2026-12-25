---
name: add-boss
description: Thêm boss, màn hoặc thế giới mới vào game LGTM khi người dùng muốn học thêm một kiến thức. Dùng khi người dùng nói "thêm boss về X", "tôi muốn học X", "cập nhật thêm màn", "đưa bài hôm nay vào game", hoặc đưa slide, ghi chú, link để biến thành màn chơi.
---

# Thêm boss mới

1. **Lấy nguồn.** Người dùng đưa slide hay ghi chú thì đọc hết. Không có thì tra tài liệu chính thức. Lưu bản text vào `reference/` (không vào git).
2. **Tìm chỗ.** Xem `docs/02-CURRICULUM.md` và `src/content/concepts/`: đã có khái niệm này chưa? Có rồi thì bổ sung câu cho màn cũ thay vì tạo bản trùng.
3. **Cắt nhỏ.** Tối đa 3 khái niệm mới mỗi màn, chơi 4–7 phút. Chủ đề lớn thì chia thành nhiều màn và một trùm. Từ 4 màn trở lên thì mở thế giới mới.
4. **Tìm cơ chế trước, câu hỏi sau.** Trả lời: *khái niệm này hỏng thì trông ra sao?* Biến chính cái hỏng đó thành đòn của boss. Nếu đổi chủ đề mà boss vẫn chơi y hệt thì nghĩ lại.
5. **Báo người dùng 3–5 dòng**: tên boss, dạy gì, đánh thế nào, mấy màn. Người dùng đã nói rõ ý thì làm luôn, không chờ duyệt.
6. **Viết phần học trước** (`school`, mục Phần học trong `docs/03-CONTENT-FORMAT.md`). Người chơi chưa biết gì: chọn một phép so sánh đời thường đúng với cơ chế, kể thành 4 chương truyện tranh kèm câu dễ, mức lớp 5 đọc hiểu, rồi 2 chương nối hình với code thật (`bridge`). Từ mới thì thêm vào `glossary.ts`.
7. **Viết phần đánh thật** theo cùng tài liệu: `plain` cho mọi câu, `like` cho mọi khái niệm, khái niệm, thẻ hướng dẫn, 8 câu lính và `hp + 4` câu mỗi pha, đủ gợi ý và giải thích cho từng phương án sai. Điền `needs` cho cả kiến thức cũ.
8. **Vẽ boss** theo `docs/04-ART-AUDIO.md`. Dáng người thì thêm một khối vào `tools/art/humans.py` và một dòng vào `src/arena/rigs/Human.ts`. Chạy `tools/art/poster.ts` để có tranh ở tháp, rồi `npx tsx tools/art/medals.ts` để đúc huy chương.
9. **Kiểm.** `npm run content:check`, `npm test`, chạy thật các đoạn code `verified: 'run'`, tự đánh hết màn, chụp ở 360×800 và 1280×800 rồi nhìn ảnh.
10. **Ghi lại.** Thêm dòng vào `docs/02-CURRICULUM.md`, commit. Push để deploy khi người dùng đã cho phép deploy từ trước hoặc vừa đồng ý.

Khi báo xong: tên màn, dạy gì, vào từ đâu trên bản đồ.
