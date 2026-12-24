import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'review.api-flags',
    title: 'Dấu lạ khi trang gọi API',
    like: 'Thanh tra đi theo người chạy việc: có đọc nhãn hộp không, có hỏi quầy có thật không, và có khuân cả kho về chỉ để lấy một quả cam không.',
    what: 'Khi soi diff, tìm: res.json() mà chưa hỏi res.ok, địa chỉ localhost, đường không có trong docs/api, tải cả danh sách để lấy một món, <a href> trong app.',
    why: 'Mấy dòng này đều chạy đẹp trên máy người viết. Chúng chỉ hỏng ở máy người khác, lúc server lỗi, hoặc khi dữ liệu nhiều lên.',
    smell: 'Có chữ localhost trong src, hoặc tên món nằm trong .find() sau khi tải cả danh sách.',
    test: 'grep -rn localhost src, mở tab Network, bật mode error, dò từng đường với bảng endpoint trong contract.',
    art: 'list',
    taughtIn: '08-07',
    needs: ['contract.invented', 'route.reload-loses', 'fetch.res-ok'],
    source: ['S08 §16'],
  },
  {
    id: 'review.signin-flags',
    title: 'Dấu lạ ở cửa đăng nhập',
    like: 'Chú gác giả mặc áo rất đẹp. Nhưng chú tin tấm thẻ khách tự viết, mách người lạ ai đang ở trong nhà, và giấu chìa khoá dưới thảm.',
    what: 'Tìm: trang chỉ được giấu link, guard đuổi muộn, next không kiểm, role đọc từ localStorage, mật khẩu còn bị giữ, lời báo lỗi mách email, mật khẩu demo trong code.',
    why: 'Mọi thứ ở trình duyệt thì khách đọc và sửa được. Lời báo lỗi khác nhau thì người lạ dò ra ai có tài khoản.',
    smell: 'Sai email báo một kiểu, sai mật khẩu báo một kiểu. Hoặc quyền quản lý lấy từ localStorage.',
    test: 'Đăng xuất rồi gõ thẳng địa chỉ. Sửa role trong DevTools. Gõ một email lạ rồi một mật khẩu sai, so hai lời báo.',
    art: 'gatekeeper',
    taughtIn: '08-07',
    needs: ['route.hidden-link', 'route.guard-next', 'session.who-reads'],
    source: ['S08 §22'],
  },
])
