# 04. Đồ hoạ và âm thanh

## Hướng chính: dark fantasy dựng 3D

Boss, cảnh nền, người chơi và lính lác dựng bằng **Blender**, chụp ra ảnh nền trong suốt rồi ghép thành rig trong Phaser. Đá, thịt, sắt gỉ, vải trông như thật; ánh sáng có hướng, có bóng đổ; chỗ phát sáng có quầng.

Vì sao đổi (24/12/2026): bản neon vector vẽ bằng SVG bị người dùng chê "nhựa". Vẫn giữ web, Phaser và React, vì hình xấu không phải do engine, còn chữ nét, code DOM thật và PWA là nhờ web. Đừng quay lại vẽ boss bằng SVG.

Vẫn vẽ bằng SVG: đốm sáng đổi màu lúc chạy (mắt, lõi, khiên, đòn đánh, con dấu), icon, tranh truyện, thị trấn, đám bạn trong bảng câu hỏi.

### Dựng hình

Mã dựng ở `tools/art/`, ảnh ra ở `src/arena/art/` (có vào git, cả bộ vài MB). Chỉ cần Blender khi sửa hình.

1. Tải Blender 5.2 LTS bản Linux từ blender.org, giải nén vào thư mục nháp. Kiểm sha256.
2. `python3 tools/art/fetch.py <nháp>/assets` tải mô hình và chất liệu CC0 của Poly Haven.
3. Xem thử: `ART_ASSETS=<nháp>/assets ART_DRAFT=<nháp>/draft blender -b --factory-startup -P tools/art/sphinx.py`. Bỏ `ART_DRAFT` là xuất thật. Thêm `-- tên-mảnh …` để chỉ xuất vài mảnh; `places.py` thì `-- castle 0 1`.
4. `npx tsx tools/art/poster.ts <nháp>/draft` ghép lại tranh ở bản đồ từ ảnh chụp nháp; thêm tên rig ở cuối để chỉ làm vài con. Rồi `npx tsx tools/art/medals.ts <rig>` đúc lại huy chương.
5. Soi trong game: `npx tsx tools/preview/boss.ts 13-05 1280x800 <nháp>`.

| File | Dựng gì |
|---|---|
| `lib.py` | Đồ nghề: toạ độ rig → 3D, chất liệu, khối, chụp, quầng sáng |
| `sphinx.py`, `centipede.py`, `leech.py` | Mỗi boss một file, xuất từng mảnh theo tên mảnh trong rig |
| `cast.py` | Người chơi, ba loại lính |
| `places.py` | Ba cảnh, mỗi cảnh năm lớp thị sai |
| `humans.py` | Boss dáng người, mỗi con một khối `elif WHO == …` |
| `props.py` | Đồ nhỏ. `-- chests`: ba rương thưởng, đóng và mở, ra `src/ui/art/chest-*.webp`. `-- life`: sinh vật bay và Tự Tin của đấu trường 2D, ra `src/arena/art/life/` |
| `medals.ts` | Đúc huy chương, không cần Blender: lấy ảnh boss và icon làm bản đồ độ cao, tính ánh sáng kim loại trong trình duyệt. Ảnh ra màu bạc, `hall.css` nhuộm thành đồng, vàng, pha lê hay đen |
| `logo.py`, `icons.ts` | Logo: chữ ngọc viền vàng, dấu sáp xanh có dấu tích đè bẹp con bọ. `icons.ts` ghép biểu tượng cài ứng dụng |

Toạ độ trong mã dựng là toạ độ của rig, nên mảnh mới ghép vào là khớp. Mảnh khác vẫn đổ bóng lên mảnh đang chụp. Khối nặn lâu được nhớ lại trong `assets/cache`.

## Bản 3D thật (26/12/2026)

Người chơi chọn 2D hay 3D ở màn chọn sau tiêu đề (`src/ui/Pick.tsx`), đổi trong Thiết lập, nhớ theo từng máy. Hai bản dùng chung luật, câu hỏi và mọi lệnh gọi (`src/arena/index.ts`), chỉ khác phần diễn.

- **Mô hình** là chính các boss Blender ở trên. Chạy script với `ART_GLB=<thư mục>` thì `tools/art/glb.py` gộp từng bộ phận, nướng màu, độ nhám, kim loại, mặt lồi lõm và chỗ phát sáng vào một ảnh 2048, bỏ các mặt không bao giờ thấy. Sau đó `npx tsx tools/art/glb.ts <thư mục>` nén ra `src/arena3d/models/` (khoảng 1 MB mỗi boss).
- **Cảnh** (`src/arena3d/place.ts`): khối của `places.py`, màu chiếu từ ảnh dựng sẵn; sàn là vật liệu thật để nhận bóng và ánh sáng của đòn.
- **Chuyển động** tính bằng code theo tên bộ phận, khung ở `src/arena3d/rigs.ts`. Boss mới dáng người chỉ cần đúng tên bộ phận.
- **Dáng riêng** của từng boss dáng người là một mục số liệu trong `src/arena3d/moves.ts`: đứng thở, gồng, ra đòn, trúng đòn, độ nặng (lò xo), đầu vũ khí và hiệu ứng nghề (`boom`: rung sàn, tung xu, vẩy mực, phát sóng, chém, cắt kéo, bắn chữ, tia, đóng dấu). Boss mới phải có mục riêng hợp nghề; chưa có thì dùng dáng chung. Che tên đi mà vẫn đoán được boss qua dáng đứng là đạt.
- Soi dáng cả loạt trên một tấm: `npx tsx tools/preview/dang3d.ts <ảnh.jpg> <rig,rig,...> [cảnh]`.
- **Người chơi**: trúng đòn thì ửng đỏ, không loé trắng, lúc nào cũng còn thấy rõ bộ đồ. Chuỗi từ 3 thì viền bộ đồ sáng dần, từ 5 có đốm lửa lượn quanh, từ 10 đổi sang vàng; hiệu ứng chỉ nằm ở viền, sau lưng và dưới chân.
- **Thắng**: cảnh tối bớt để đọc dòng code, dài quá bề ngang thì xuống hai dòng, đóng dấu xong đèn vàng rọi người thắng và giấy vụn rơi. **Thua**: màu rút đi, một ngọn đèn rọi người quỳ, máy quay hạ sát sàn tiến lại.
- **Hậu kỳ** (`post.ts`): quầng sáng, tông màu, mờ rìa. Máy chậm thì tự hạ bốn mức và nhớ mức đó.
- Soi nhanh: `npx tsx tools/preview/arena3d.ts <thư mục> <rig> <cảnh> <cỡ> dung,don,trung,dau,combo,vo,linh,mo,chet,thua [bộ đồ]`.
- Thêm boss mới phải có đủ hai bản hình. Thiếu mô hình 3D hay máy không có WebGL2 thì game tự về 2D.

## Học gì từ game hay

Lấy cảm hứng về **cách làm**, tự vẽ hình của mình:

| Game | Học điều gì |
|---|---|
| Slay the Spire | Địch báo trước ý định; bản đồ leo tháp |
| Hades | Chết không bực mình, vào lại ngay; thoại ngắn có duyên |
| Balatro | Con số nảy, rung, cháy khi combo cao |
| Papers, Please | Căng thẳng khi soi giấy tờ dưới áp lực thời gian |
| Undertale | Mỗi boss một cách chơi, có cá tính |
| Hollow Knight | Bóng đen tiền cảnh, nhiều lớp nền, không khí |
| Just Shapes & Beats, Geometry Dash | Hình khối phát sáng, nhịp theo nhạc |

## Asset và bản quyền

Không dùng hình, nhạc hay nhân vật rút ra từ game thương mại, kể cả khi chỉ một người chơi: bản deploy nằm trên một URL công khai, và asset như vậy sẽ khiến repo không bao giờ đưa vào CV được. Phong cách và cơ chế thì học thoải mái.

Mỗi asset lấy về ghi một dòng vào `CREDITS.md`: tên, tác giả, link, giấy phép. Kiểm giấy phép tại trang của asset lúc tải, không tin danh sách dưới đây.

| Cần | Nguồn |
|---|---|
| Hiệu ứng, giao diện, âm thanh | kenney.nl |
| Tượng, đá, ống thép, chất liệu cho Blender | polyhaven.com (toàn bộ CC0) |
| Icon | game-icons.net, lucide.dev |
| Tiếng động | freesound.org lọc CC0, hoặc tự sinh kiểu jsfxr |
| Nhạc | opengameart.org lọc CC0, incompetech.com (cần ghi công) |
| Font | Google Fonts: **Be Vietnam Pro** cho chữ, **JetBrains Mono** cho code. Tự host, cắt lấy bộ ký tự tiếng Việt |

Một số trang bắt bấm tải bằng tay. Khi đó đưa người dùng đúng link và tên file cần đặt, đừng dừng cả công việc: dùng hình tạm và làm tiếp.

## Bảng màu gốc

| Vai trò | Màu |
|---|---|
| Nền sâu | `#070A14` → `#11172B` |
| Bảng code | `#0D1322`, viền `#26304F` |
| Chữ | `#E8ECF8`, phụ `#9AA5C4` |
| Người chơi, đúng | `#3CF2B0` |
| Nguy hiểm, sai | `#FF4D6D` |
| Chí mạng, tiền | `#FFC857` |
| Gợi ý | `#6FA8FF` |

Mỗi thế giới thêm 2 màu nhấn riêng. Đúng và sai luôn khác nhau cả ở **hình và tiếng**, không chỉ ở màu.

## Boss

- Mỗi boss là một **rig**: 6–17 mảnh ảnh dựng 3D xếp lớp, mỗi mảnh có điểm xoay riêng, chuyển động bằng tween và hàm sin chồng nhau.
- Đủ trạng thái: `idle`, `intro`, `telegraph`, `attack`, `hurt`, `phase-change`, `death`. Lúc đứng yên vẫn thở, mắt vẫn nhìn theo.
- **Dáng phải kể được khái niệm.** Rết Ống Dẫn có đốt là các hộp middleware, xếp sai thì đốt lệch thấy rõ. Bạch Tuộc Mười Kết Nối có đúng mười xúc tu, mỗi xúc tu siết lại là một kết nối bị quên trả.
- Bóng dáng phải nhận ra được khi tô đen hoàn toàn. Trùm thế giới to gấp rưỡi, có màn ra mắt riêng.
- Dùng chung khung xương cho lính lác, nhưng mỗi thế giới có bộ hình riêng.

## Cảnh

4–6 lớp thị sai, sương hoặc hạt bụi trôi, một nguồn sáng động. Cảnh phản ứng với trận đấu: boss đổi pha thì đổi màu trời; `…Sync` làm mọi thứ, kể cả hạt bụi, đứng yên.

## Không để màn hình trống

Người chơi chê nền trống sau lần chơi đầu (23/12/2026). Chỗ nào không có chữ để đọc thì phải có thứ sống động để nhìn:

- **Thị trấn KickOff** (`src/ui/Town.tsx`): nền động của màn mở đầu và các trang chính, trừ Bản đồ (Bản đồ dùng cảnh đấu trường xoay sắc độ theo màu của từng màn lớn).
- **Sinh vật nhỏ** (`src/arena/life.ts`): thư, bọ và một loài riêng của mỗi thế giới bay sau lưng boss; Tự Tin bay cạnh người chơi, mừng khi trúng đòn, hoảng khi dính đòn. Cả nhóm dựng 3D (`props.py -- life`) cho cùng chất với cảnh; ra màn hình chỉ vài chục px nên mắt miệng phải to và đậm.
- **Đám bạn** (`src/ui/Friends.tsx`): lấp khoảng trống của bảng câu hỏi, chật dưới 108 px thì tự ẩn để nhường chữ.
- **Viền bảng** (`src/ui/shine.css`): đá (cavern), gạch (castle), thép (reactor), nhuộm theo màu nhấn của thế giới; máy nằm ngang thì viền đứng dọc. Đáp án, mảnh code, nền bảng cũng pha màu nhấn, pha với gần đen để màu cam không ra xám. Overdrive thì cả bảng ngả vàng.
- **Tranh truyện** (`src/ui/Scene.tsx`): hoạt hình phẳng, viền đậm, màu tươi, đối lập có chủ ý với boss neon. Truyện là thế giới vui của người dùng, đấu trường là nơi bug sống.

Thứ trang trí không bao giờ che chữ, không mang thông tin của trận đấu, và đứng yên khi bật Giảm chuyển động.

## Cảm giác đánh

- Quanh quả cầu đòn có ký tự bay theo kiểu câu (`src/arena/orbit.ts`, dùng chung cho 2D và 3D): dấu hỏi là chọn đáp án, `+ -` là soi lỗi, `[ ]` là rèn code. Đòn tới càng gần thì ký tự càng to và quay nhanh.

| Sự kiện | Phản hồi |
|---|---|
| Đúng | Dừng hình 60 ms, tia lửa, số sát thương nảy, tiếng cao dần theo combo |
| Chí mạng | Thêm rung nhẹ, loé sáng, chậm 150 ms |
| Sai | Màn hình rung, lệch màu RGB, tiếng trầm; rồi **yên lặng** để đọc giải thích |
| Combo 5 / 10 / 20 | Hào quang tăng cấp, nhạc thêm lớp |
| Boss sắp ra đòn | Vùng sáng cảnh báo, tiếng báo riêng |
| Đổi pha | Chậm lại, vỡ một mảnh giáp, nhạc đổi |
| Hạ boss | Boss vỡ thành ký tự code, ký tự xếp lại thành dòng code đúng |
| Đóng dấu LGTM | Con dấu đập xuống, bụi bay, rung điện thoại |

Hai giới hạn: hiệu ứng không bao giờ che chữ đang phải đọc, và người chơi luôn bấm bỏ qua được.

## Giao diện

- Điện thoại dọc là chính: 40% trên là đấu trường, 60% dưới là bảng tương tác, nút bấm trong tầm ngón cái. Máy tính: đấu trường trái, bảng phải.
- Chữ và code là **DOM thật**, không vẽ trong canvas: nét, dễ đọc, đúng dấu tiếng Việt.
- Code tối thiểu 14px, chữ thường tối thiểu 16px, vùng chạm tối thiểu 48px. Tương phản từ 4.5:1.
- Thiết lập: âm lượng nhạc và tiếng riêng, giảm chuyển động, tắt rung màn hình, chữ to. Tôn trọng `prefers-reduced-motion`.

## Âm thanh

- Mỗi thế giới một bản nhạc nền; trùm có bản riêng hoặc thêm lớp trống, bass theo pha.
- Khoảng 25 tiếng động dùng chung, mỗi tiếng 2–3 biến thể để đỡ nhàm.
- Trình duyệt chỉ cho phát tiếng sau lần chạm đầu tiên, nên màn hình mở đầu là "Chạm để bắt đầu".

## Kiểm trước khi coi một màn là xong

- [ ] Chụp ở 360×800 và 1280×800, tự nhìn ảnh: có muốn khoe ảnh này không?
- [ ] Không cần đọc chữ vẫn thấy ai là boss, ai sắp ra đòn, mình còn bao nhiêu máu
- [ ] Boss có dáng riêng và dáng đó liên quan tới khái niệm
- [ ] Đủ bảy trạng thái chuyển động, đủ phản hồi cho đúng, sai, đổi pha, hạ gục
- [ ] Không có mảng trống lớn nào ở cả hai cỡ màn hình
- [ ] Đọc trọn phần học bằng con mắt của người chưa biết gì: có từ nào phải hỏi lại không?
- [ ] Không chữ nào bị cắt, tràn hay bị che; dấu tiếng Việt hiển thị đúng
- [ ] Giữ được 60 fps trên máy tính, và chơi mượt trên điện thoại thật
- [ ] Giảm chuyển động thì vẫn chơi được đầy đủ
