# 05. Kỹ thuật và deploy

## Stack

Phiên bản mới nhất trên npm ngày 23/12/2026; kiểm lại lúc cài.

| Việc | Chọn | Vì sao |
|---|---|---|
| Ngôn ngữ, build | TypeScript 7, Vite 8 | |
| Giao diện, chữ, code | React 19 | Trùng với môn học: code của chính game cũng là bài đọc thêm |
| Đấu trường | Phaser 4 | Hạt, camera, shader, tween có sẵn. API khác Phaser 3: **đọc tài liệu v4, đừng viết theo trí nhớ** |
| Đấu trường 3D | three.js 0.188 | Bản 3D cho ai chọn; tải riêng, người chơi 2D không tải gì của nó |
| Kiểm nội dung | Zod 4 | |
| Lint | oxlint | typescript-eslint chưa chạy được với TypeScript 7 |
| Test | Vitest, Playwright | |
| Chơi offline, cài lên Android | service worker tự viết, `tools/build/offline.ts` | lúc build ghi ra `sw.js` kèm danh sách mọi file; không cần thêm gói |

| App Android | Capacitor 9, thư mục `android/` | Đóng gói đúng bản web thành APK, chơi được khi mất mạng |
| Tài khoản, đồng bộ, bảng xếp hạng | Firebase Auth và Firestore, `src/cloud/` | Không phải tự nuôi server; chỉ tải khi người chơi đăng nhập |

Chưa thêm thư viện quản lý state hay thư viện giao diện. Tô màu code bằng một regex ngắn trong `src/ui/Code.tsx`, không cần thư viện. Hình đấu trường dựng sẵn bằng Blender (webp trong `src/arena/art/`, xem `04-ART-AUDIO.md`), phần còn lại là SVG viết trong code; cả hai được nướng thành texture đúng độ nét lúc vào trận; âm thanh tổng hợp bằng Web Audio.

## Kiến trúc

```
src/
├── engine/      # luật chơi thuần TypeScript: không React, không Phaser, không DOM
│   ├── battle.ts        # (state, event) → state mới; máy trạng thái của trận
│   ├── lesson.ts        # biến phần học của một màn thành trận không tính giờ
│   ├── judges/          # chấm từng kiểu đòn
│   ├── picker.ts        # chọn câu: pha hiện tại + phục kích ôn lại
│   ├── srs.ts           # hộp Leitner
│   ├── economy.ts
│   └── rng.ts           # ngẫu nhiên có seed, để tái hiện được mọi trận
├── content/     # chỉ dữ liệu
├── arena/       # Phaser: cảnh, rig, hiệu ứng; nghe sự kiện từ engine
├── arena3d/     # three.js: bản 3D, cùng các hàm với arena/
├── ui/          # React: bảng tương tác, bản đồ, cửa hàng, Codex
├── audio/
├── cloud/       # đăng nhập Google, đồng bộ, bảng xếp hạng; tải riêng, ai không đăng nhập thì không tốn gì
└── save/        # đọc, ghi, nâng cấp bản lưu
```

Bốn luật giữ cho dự án lớn mà không rối:

1. `engine/` không import gì từ `arena/`, `ui/`, React hay Phaser. Lint phải chặn việc này.
2. `arena/` và `ui/` chỉ đọc state và gửi event; không tự tính đúng sai, máu hay tiền.
3. Thời gian đi vào engine qua event `tick(dt)`, không đọc `Date.now()` bên trong. Dừng game chỉ là ngừng gửi `tick`.
4. Nội dung tải theo từng thế giới (dynamic import) để lần mở đầu nhanh.

## Bản lưu

- IndexedDB, có số `version` và hàm nâng cấp giữa các phiên bản. Cập nhật thêm màn **không bao giờ** được làm mất tiến độ.
- Gọi `navigator.storage.persist()` để giảm khả năng trình duyệt dọn mất dữ liệu.
- Xuất và nhập bản lưu bằng file, để chuyển giữa máy tính và điện thoại. Mỗi thế giới xong thì nhắc sao lưu một lần.
- **Đồng bộ** (`src/cloud/`, `src/save/merge.ts`): chơi luôn ghi vào máy trước. Đã đăng nhập thì gộp với bản trên mạng lúc mở game, lúc có mạng lại, lúc rời game, và sau 20 giây yên. Gộp không bao giờ làm mất tiến độ của bên nào, gộp lại lần nữa thì không đổi gì.
- Hai người dùng chung một máy thì tiến độ của ai cất riêng của người đó.
- Tên trên bảng xếp hạng do người chơi tự đặt, không lấy tên thật từ Google.
- `src/cloud/config.ts` để `null` thì game ẩn hết phần đăng nhập. Luật ở `firestore.rules`: ai cũng chỉ đọc, ghi được tiến độ của chính mình.

## Test

| Tầng | Kiểm gì |
|---|---|
| Vitest cho `engine/` | Máu, combo, chuyển pha, sao, tiền, lịch ôn, gợi ý; cùng seed cho cùng trận |
| `content:check` | Danh sách ở cuối `03-CONTENT-FORMAT.md` |
| Test nội dung | Chạy thật các đoạn code có `verified: 'run'`: bản sai hỏng đúng cách đã mô tả, bản đúng chạy đúng |
| Mô phỏng | Bot đúng 100% phải thắng mọi màn; bot đoán bừa phải thua; in thời lượng dự kiến của từng màn |
| Playwright | Mở game → bản đồ → đánh thắng một màn → tải lại trang vẫn còn tiến độ; ở 360×800 và 1280×800 |

Soi giao diện bằng mắt, khi `npm run dev -- --port 5199` đang chạy:

- `npx tsx tools/preview/play.ts 13-05 360x800 <thư mục>`: chơi hết một màn bằng trình duyệt, chụp từng khoảnh khắc, đo khung hình
- `npx tsx tools/preview/learn.ts 13-05 360x800 <thư mục>`: chơi hết phần học, chụp từng câu
- `npx tsx tools/preview/stories.ts 360x800 <thư mục>`: chụp mọi trang truyện, báo trang nào phải cuộn
- `npx tsx tools/preview/scroll.ts 360x800`: đo nhanh mọi trang truyện, trang nào dài quá màn hình
- `npx tsx tools/preview/exam.ts 360x800 <thư mục>`: làm hết một đề thi thử, chụp cả trang Tiến độ
- `npx tsx tools/preview/extras2.ts`, `climb.ts`, `repo.ts` (cùng cách gọi): tiệm và phản đòn, leo tháp, thầy mở repo
- `npx tsx tools/preview/shell.ts 360x800 <thư mục>`: năm trang chính, nhiệm vụ, chuỗi; `suits.ts … lgtm dragon` chụp trang phục trong trận; `perf-shell.ts` đo khung hình các trang trên CPU chậm 4 lần
- `npx tsx tools/preview/extras.ts 360x800 <thư mục>`: gợi ý, tạm dừng, thua, Codex, thiết lập
- `npx tsx tools/preview/layout.ts`: mọi câu ở mọi trạng thái và ba cỡ màn hình, báo chỗ tràn chữ
- `http://localhost:5199/#lab/13-05/13-05-p1a/wrong`: vẽ riêng một câu (`ask`, `right`, `wrong`)

## Hiệu năng

- Lần tải đầu tối đa 2 MB (chưa tính nhạc). Mỗi thế giới tối đa 3 MB.
- Gộp texture, tái dùng hạt, giới hạn độ phân giải canvas ở `devicePixelRatio` 2.
- Mô hình và mã 3D (khoảng 30 MB) nằm ngoài danh sách tải sẵn; chọn 3D rồi service worker mới tải (`EXTRA` trong `tools/build/offline.ts`).
- `tools/preview/layout.ts` đo mọi câu ở nhiều cỡ màn hình: câu nào phải cuộn mới thấy hết đáp án. `src/ui/useRoom.ts` thu đấu trường lại cho đủ chỗ.
- Máy yếu thì tự giảm số hạt và tắt bloom trước, không giảm tốc độ đọc.

## CI/CD

`.github/workflows/ci.yml`, chạy mỗi lần push:

1. `npm ci`
2. `lint` · `typecheck` · `test` · `content:check` · `build` · Playwright
3. Nhánh `main` và mọi bước xanh thì deploy lên GitHub Pages bằng các action chính thức `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`. Tra phiên bản major hiện tại lúc viết.

Lưu ý:

- Vite dùng `base: './'` để chạy được cả ở máy nhà lẫn `<user>.github.io/<repo>/`. Đường dẫn asset, manifest và service worker phải theo `base`. Không dùng đường dẫn bắt đầu bằng `/`.
- GitHub Pages không tự trả `index.html` cho đường dẫn lạ. Dùng hash router hoặc không cần router.
- Service worker: có bản mới thì hiện nút **Có màn mới, cập nhật**. Không tự tải lại giữa trận.
- `reference/` không được vào git. CI kiểm `git ls-files reference` phải rỗng.

### Đã chốt: repo công khai + GitHub Pages (23/12/2026)

Máy đã đăng nhập `gh` và git đi qua SSH. Trước lần push đầu tiên, kiểm cả lịch sử commit chứ không chỉ file hiện tại:

- [x] `git log --all --name-only -- reference` rỗng: slide của thầy và ghi chú học không nằm trong commit nào
- [x] Email trong commit là địa chỉ `noreply` của GitHub, không phải email cá nhân. Đặt `git config user.email` cho riêng repo này **ngay ở M0**, trước commit đầu tiên
- [x] Không có thông tin cá nhân, mã lớp, tên bạn cùng nhóm hay code của đồ án nhóm
- [x] Không có bí mật thật; "bí mật" trong các màn chơi phải là chuỗi giả nhìn là biết
- [x] `CREDITS.md` đủ cho mọi asset

Đã làm hết ngày 24/12/2026. Lịch sử trước đó có nhắc tên đồ án nên được gộp thành một commit đầu tiên sạch; bản cũ chỉ còn ở nhánh `lich-su-cu` trên máy, **không được push nhánh đó**. Từ nay mỗi lần push vẫn soát lại danh sách này cho phần vừa thêm.

Trước khi có link, chơi trên điện thoại qua `npm run dev -- --host`.

## Trên Android

**App:** tải [`lgtm.apk`](https://github.com/MaiThucHaiDang/lgtm/releases/latest/download/lgtm.apk) rồi mở để cài. Job `apk` trong CI đóng gói bản web vừa qua hết bài kiểm, ký bằng khoá trong secret của repo (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`) và đưa lên Releases. App có bản mới thì hiện nút tải ở trang Nhà; cài đè thì tiến độ còn nguyên. **Mất khoá ký là không cập nhật được app cũ**, nên giữ bản sao ngoài git. Sửa phần native thì sửa trong `android/`, còn `capacitor.config.ts` là cấu hình chung.

**Máy tính bảng** dùng chung APK và giao diện: dựng dọc thì chữ to hơn, cầm ngang thì thanh trang chuyển sang cạnh trái, máy tính cũng vậy. `npx tsx tools/preview/tablet.ts <thư mục>` chụp mọi trang ở sáu cỡ và báo chỗ tràn ngang. iPad chưa có app riêng (cần tài khoản Apple Developer): mở link bằng Safari → Chia sẻ → **Thêm vào Màn hình chính**.

**Web:** mở link bằng Chrome → menu → **Cài đặt ứng dụng**. Manifest cần `display: standalone`, `orientation: portrait`, icon 192 và 512 kèm bản maskable. Kiểm trên điện thoại thật: chơi được khi bật chế độ máy bay, nút Back không thoát game giữa trận, chuyển sang ứng dụng khác thì trận tự dừng và nhạc tắt.
