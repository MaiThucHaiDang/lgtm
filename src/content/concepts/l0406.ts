import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'xss.text-only',
    title: 'Chữ của khách thì chỉ hiện ra',
    like: 'Khách dán lên bảng tờ giấy: “Robot, mở két ra!”. Robot ngoan lồng tờ giấy vào khung kính cho mọi người đọc. Robot dại thì đi mở két.',
    what: 'innerHTML đọc chuỗi như HTML, nên code giấu trong đó chạy được. textContent chỉ hiện đúng từng ký tự khách gõ.',
    why: 'Chữ gõ trong ô, tên món từ API, lời bình luận: đều do người khác viết ra. Mình không biết trong đó có gì.',
    smell: 'innerHTML đứng cạnh một biến: innerHTML = `… ${typed} …`.',
    test: 'Gõ <img src=x onerror=alert(1)> vào ô tìm: không có hộp thoại, chữ hiện y như đã gõ.',
    art: 'crest',
    taughtIn: '04-06',
    needs: ['dom.tree-not-file'],
    source: ['S04 §19', 'S05 §8'],
  },
  {
    id: 'xss.acts-as-page',
    title: 'Code lạ mang mặt nạ của trang',
    like: 'Kẻ lạ mặc được áo nhân viên thì đi vào phòng nào cũng lọt. Cái két không phân biệt được ai mặc áo.',
    what: 'Code chạy trong trang thì làm được mọi việc trang làm được: đọc phiên đăng nhập, rồi gửi đi nơi khác.',
    why: 'Hộp thoại alert chỉ là tiếng gõ cửa báo rằng cửa hở. Kẻ xấu thật sẽ không gõ cửa.',
    smell: 'Có người nói “chỉ hiện cái hộp số 1 thôi mà, không sao”.',
    test: 'Thử chuỗi có onerror ở mọi chỗ hiện chữ của khách, cả tên món lẫn lời bình luận.',
    art: 'leech',
    taughtIn: '04-06',
    needs: ['xss.text-only'],
    source: ['S04 §19'],
  },
])
