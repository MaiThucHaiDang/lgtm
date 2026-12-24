import type { Trick } from './types'

export default {
  '03-01': {
    name: 'Gạch rơi loạn xạ', shout: 'Ta xây bừa đấy! Chỗ nào xấu, ngươi nói thử xem!', task: 'Chỗ này nhìn xấu vì bệnh gì?',
    bins: ['Tranh nhau nổi', 'Lệch số đo', 'Chữ khó đọc'],
    cards: [
      { text: 'Tiêu đề, giá, quảng cáo đều to và đậm', bin: 0, why: 'Cái gì cũng to thì không cái gì nổi.' },
      { text: 'Ba nút đỏ gắt đứng cạnh nhau', bin: 0, why: 'Khách không biết nút nào là quan trọng nhất.' },
      { text: 'margin-top 13px giữa đám 8, 16, 24', bin: 1, why: '13 không nằm trong thang khoảng cách.' },
      { text: 'Mép trái ba khối là 16, 17, 19px', bin: 1, why: 'Ba khối phải thẳng chung một mép.' },
      { text: 'Khe giữa các thẻ: 16, 16, 21, 16px', bin: 1, why: 'Một khe 21 lạc khỏi hàng 16.' },
      { text: 'Chữ màu #aaa trên nền trắng', bin: 2, why: 'Tương phản chỉ khoảng 2.3:1, cần ít nhất 4.5:1.' },
      { text: 'Đoạn văn dài viết bằng chữ 11px', bin: 2, why: 'Chữ thường nên từ 16px trở lên.' },
      { text: 'Mỗi dòng văn dài 160 ký tự', bin: 2, why: 'Dòng quá dài, mắt dễ lạc. Nên 45 tới 75.' },
    ],
  },
  '03-02': {
    name: 'Song kiếm loạn vũ', shout: 'Kiếm thẳng! Kiếm ô vuông! Đỡ nhầm thanh là rối tung!', task: 'Xếp thứ này thì rút kiếm nào: một chiều hay hai chiều?',
    bins: ['flex', 'grid'],
    cards: [
      { text: 'Thanh menu: logo bên trái, nút bên phải', bin: 0, why: 'Chỉ có một hàng ngang, một chiều.' },
      { text: 'Hai nút Huỷ và Lưu đứng cạnh nhau', bin: 0, why: 'Hai món trên một hàng là một chiều.' },
      { text: 'Icon đứng cạnh chữ trong một nút', bin: 0, why: 'Một hàng nhỏ xíu, chỉ có một chiều.' },
      { text: 'Bàn cờ 8 hàng, 8 cột', bin: 1, why: 'Có cả hàng lẫn cột là hai chiều.' },
      { text: 'Lịch tháng: 7 cột thứ, 5 hàng tuần', bin: 1, why: 'Ngày phải thẳng cả theo thứ lẫn theo tuần.' },
      { text: 'Kệ 12 thẻ sân, thẳng cả hàng lẫn cột', bin: 1, why: 'Thẳng hai hướng cùng lúc là hai chiều.' },
      { text: 'repeat(auto-fill, minmax(240px, 1fr))', code: true, bin: 1, why: 'Đây là lệnh chia cột cho grid-template-columns.' },
    ],
  },
  '03-03': {
    name: 'Kéo co màn hình', shout: 'Ta kéo! Ta bóp! Trang của ngươi giờ mấy cột?', task: 'Gốc 1 cột, min-width 640px thành 2 cột, min-width 1024px thành 4 cột. Giờ mấy cột?',
    bins: ['1 cột', '2 cột', '4 cột'],
    cards: [
      { text: 'Điện thoại rộng 360px', bin: 0, why: 'Chưa tới 640 nên chỉ có CSS gốc.' },
      { text: 'Trang rộng 639px', bin: 0, why: 'Thiếu 1px nữa mới chạm mốc 640.' },
      { text: 'Trang rộng đúng 640px', bin: 1, why: 'min-width tính cả đúng 640.' },
      { text: 'Điện thoại xoay ngang, rộng 740px', bin: 1, why: 'Đã qua 640, chưa tới 1024.' },
      { text: 'Trang rộng 1023px', bin: 1, why: 'Thiếu 1px nữa mới chạm mốc 1024.' },
      { text: 'Trang rộng đúng 1024px', bin: 2, why: 'Hai mốc cùng đúng, luật viết sau thắng.' },
      { text: 'Màn hình lớn rộng 1440px', bin: 2, why: 'Qua cả hai mốc, khối 1024 viết sau nên thắng.' },
      { text: 'Cửa sổ laptop kéo hẹp còn 500px', bin: 0, why: 'Mốc nhìn bề rộng trang, không nhìn loại máy.' },
    ],
  },
  '03-04': {
    name: 'Khổng lồ giậm chân', shout: 'Rầm! Điện thoại bé tí của ngươi nứt chỗ nào rồi?', task: 'Điện thoại rộng 360px. Chỗ này mắc bệnh gì?',
    bins: ['Tràn ngang', 'Nút bé quá', 'Vá cho qua'],
    cards: [
      { text: 'width: 1200px', code: true, bin: 0, why: 'Khối cứng 1200 rộng hơn màn 360.' },
      { text: 'Ảnh rộng 2000px, thiếu max-width: 100%', bin: 0, why: 'Ảnh giữ nguyên cỡ thật nên thò ra ngoài.' },
      { text: 'grid-template-columns: repeat(4, 240px)', code: true, bin: 0, why: 'Bốn cột cứng đã là 960px.' },
      { text: 'Nút Đặt sân chỉ cao 20px', bin: 1, why: 'Ngón tay cần khoảng 44px mới bấm trúng.' },
      { text: 'Vùng bấm của dấu X chỉ 16 x 16px', bin: 1, why: 'Nhỏ hơn 44px nhiều, bấm dễ trượt.' },
      { text: 'Viết !important để thắng luật của chính mình', bin: 2, why: 'Lần sau muốn sửa lại phải hét to hơn nữa.' },
      { text: 'Giấu chỗ tràn bằng overflow-x: hidden, không sửa gốc', bin: 2, why: 'Chỗ sai vẫn còn đó, chỉ bị che đi.' },
      { text: 'Đang dùng Tailwind, thêm Bootstrap cho một nút', bin: 2, why: 'Hai framework dễ đá nhau, trang lại nặng thêm.' },
    ],
  },
} satisfies Record<string, Trick>
