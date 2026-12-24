import type { Trick } from './types'

export default {
  '17-01': {
    name: 'Tủ rỗng tấn công', shout: 'Măm măm! Mở tủ ra đi, coi chừng ngã dập mũi!', task: 'Chạy dòng này thì ngã vì bệnh nào?',
    bins: ['Đồ rỗng', 'Tên lạ', 'Không gọi được'],
    cards: [
      { text: 'const a = null; a.ten', code: true, bin: 0, why: 'a là null mà lại đi đọc .ten của nó.' },
      { text: 'let b; b.ten', code: true, bin: 0, why: 'b chưa được cho gì nên đang là undefined.' },
      { text: 'const ds = []; ds[0].ten', code: true, bin: 0, why: 'Mảng trống nên ds[0] là undefined.' },
      { text: "consol.log('chào')", code: true, bin: 1, why: 'Thiếu chữ e, máy không quen ai tên consol.' },
      { text: 'const diem = 8; console.log(dime)', code: true, bin: 1, why: 'Khai báo diem mà lại gọi dime.' },
      { text: 'const tuoi = 9; tuoi()', code: true, bin: 2, why: 'Số 9 không phải hàm, thêm ( ) là ngã.' },
      { text: "const ten = 'Na'; ten()", code: true, bin: 2, why: 'Chữ thì để đọc, không chạy như hàm được.' },
    ],
  },
  '17-02': {
    name: 'Mưa chữ đỏ', shout: 'Úm ba la! Chữ đỏ đầy trời, đoán bừa một dòng đi!', task: 'Đọc từ trên xuống, gặp dòng này thì làm gì?',
    bins: ['Mở ra xem', 'Lướt qua', 'Xem dòng trên'],
    cards: [
      { text: 'at layGio (/app/src/gio.js:12:8)', code: true, bin: 0, why: 'File của mình, có sẵn dòng 12, cột 8.' },
      { text: 'at themSan (/app/routes/san.js:7:15)', code: true, bin: 0, why: 'File mình viết, mở đúng dòng 7 là tới.' },
      { text: 'at next (node_modules/router/lib/route.js:163:13)', code: true, bin: 1, why: 'Nằm trong node_modules là đồ tải về của Express, gần như không sai.' },
      { text: 'at Module.load (node:internal/modules/cjs/loader:1289:32)', code: true, bin: 1, why: 'Có chữ node: là ruột của Node, không phải của mình.' },
      { text: 'at node:internal/main/run_main_module:36:49', code: true, bin: 1, why: 'Đây là chỗ Node khởi động, mình không viết.' },
      { text: 'SyntaxError chỉ dòng 8, mà dòng 8 đúng hết', bin: 2, why: 'Dấu bị quên thường nằm ngay trước chỗ máy chỉ.' },
      { text: 'SyntaxError chỉ dòng 5, dòng 4 quên dấu phẩy', bin: 2, why: 'Máy đọc tới dòng 5 mới thấy hết hiểu nổi.' },
    ],
  },
  '17-03': {
    name: 'Năm còi cùng réo', shout: 'Reng reng reng! Còi nào của ai? Chạy đi, chạy đi!', task: 'Còi này kêu ở đâu, chạy tới chỗ nào xem?',
    bins: ['Cửa (port)', 'Kho (file)', 'Sổ (database)'],
    cards: [
      { text: 'listen EADDRINUSE: address already in use :::3000', code: true, bin: 0, why: 'already in use: cửa 3000 đã có server khác đứng.' },
      { text: 'Error: Port 5173 is already in use', code: true, bin: 0, why: 'Có lẽ server cũ còn chạy, tìm nó trước đã.' },
      { text: "Cannot find module 'express'", code: true, bin: 1, why: 'Gói này chưa có trong node_modules.' },
      { text: "Cannot find module './gio.js'", code: true, bin: 1, why: 'Có ./ là file của mình: xem tên và chỗ để.' },
      { text: "ENOENT: no such file or directory, open 'gio.json'", code: true, bin: 1, why: 'no such file: không thấy file ở chỗ đó.' },
      { text: 'duplicate key value violates unique constraint', code: true, bin: 2, why: 'duplicate là trùng: luật UNIQUE chặn dòng thứ hai.' },
      { text: 'relation "bookings" does not exist', code: true, bin: 2, why: 'relation là bảng, xem đã tạo bảng chưa.' },
      { text: 'null value in column "ten" of relation "san" violates…', code: true, bin: 2, why: 'column là cột của bảng, cột này bắt buộc có.' },
    ],
  },
} satisfies Record<string, Trick>
