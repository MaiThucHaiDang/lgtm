import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'flaws.broken-idea',
    title: 'Năm lỗ hổng, mỗi cái phá một ý',
    like: 'Lâu đài có năm cửa, mỗi cửa giữ một điều. Biết cửa nào giữ điều gì thì nghe tiếng động là biết phải chạy tới đâu.',
    what: 'S1 chữ thành lệnh. S2 bí mật nằm trong code. S3 trang nào cũng được đọc. S4 id bị coi là quyền. S5 tin tên file thay vì tin byte.',
    why: 'Nhớ ý bị phá thì nhận ra lỗi dù code viết kiểu khác, và biết ngay phải sửa ở đâu.',
    smell: '${…} trong SQL, khoá viết trong code, cors() để trống, WHERE chỉ có id, tin mimetype hay originalname.',
    test: 'Với từng lỗ, nói được một request làm nó lộ ra, và câu trả lời đúng phải là gì.',
    art: 'shield',
    taughtIn: '13-10',
    needs: ['sql.injection', 'secret.no-fallback', 'cors.allow-list', 'auth.id-not-key', 'upload.claims'],
    source: ['S11 §26', '§8'],
  },
  {
    id: 'flaws.attack-test',
    title: 'Chưa gửi đòn thì test vẫn xanh',
    like: 'Muốn biết chuông báo trộm có kêu không thì phải thử mở cửa lúc chuông đang bật. Đi ngang qua khen chuông đẹp thì chẳng biết gì.',
    what: 'Mỗi lỗ hổng cần một test gửi đúng đòn vào app của mình, và một test cho khách thật vẫn dùng được.',
    why: 'Không lỗ nào trong năm lỗ làm test đỏ, cho tới khi có test gửi đòn. Test chỉ gửi thứ chạy được thì luôn xanh.',
    smell: 'Bộ test toàn dữ liệu đẹp: không dấu nháy, không token của người khác, không file giả ảnh.',
    test: 'Gỡ thử dòng bảo vệ ra: phải có ít nhất một test chuyển sang đỏ.',
    art: 'crest',
    taughtIn: '13-10',
    needs: ['flaws.broken-idea', 'test.refusal-with-success'],
    source: ['S11 §26', 'S11 §21', '§12'],
  },
])
