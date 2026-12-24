import { defineConcepts } from '../define'

export default defineConcepts([
  {
    id: 'css.phone-breakers',
    title: 'Năm thứ vỡ trên điện thoại',
    like: 'Chuyển đồ vào nhà cửa nhỏ: tủ cứng quá khổ, bảng dài, tranh to đều kẹt lại. Nút bấm thì bé hơn đầu ngón tay.',
    what: 'width cứng như 1200px, bảng không co được, ảnh thiếu max-width: 100%, nút thấp hơn 44px, thiếu thẻ meta viewport.',
    why: 'Phần lớn khách dùng điện thoại. Trang tràn ngang hay nút quá nhỏ là họ bỏ đi.',
    smell: 'Kéo ngang được trang trên điện thoại. Hoặc overflow-x: hidden để giấu chuyện đó.',
    test: 'Ở 360px, Console phải báo scrollWidth không lớn hơn clientWidth, và mọi nút cao từ 44px.',
    art: 'capsule',
    taughtIn: '03-04',
    needs: ['css.mobile-first', 'css.auto-columns'],
    source: ['S03 §13', 'S05 §24'],
  },
  {
    id: 'css.quick-fix-debt',
    title: 'Vá nhanh, trả giá sau',
    like: 'Mua đồ làm sẵn thì có ngay, nhưng nhà nào cũng giống nhau. Tự đóng thì vừa ý mà lâu. Vá bừa thì hôm sau bung.',
    what: 'Số bịa như 13px, !important và framework thứ hai đều chạy được hôm nay. Framework nào cũng cho một thứ và lấy lại một thứ.',
    why: 'Mỗi chỗ vá làm chỗ sửa sau khó hơn. Đổi framework giữa dự án tốn cả tuần.',
    smell: '!important để thắng luật do chính mình viết. Diff thêm Bootstrap vào dự án đang dùng Tailwind.',
    test: 'Đọc diff: số nào không có trong thang, !important ở đâu, package.json có thêm gói nào.',
    art: 'mouth',
    taughtIn: '03-04',
    needs: ['css.spacing-and-edges'],
    source: ['S03 §14', 'S03 §15', 'S03 §17'],
  },
])
