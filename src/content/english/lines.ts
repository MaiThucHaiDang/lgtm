import { devGroups } from './dev'
import type { Line } from './types'

// Mọi câu được thu sẵn bằng tools/voice/make.py. Sửa ở đây thì chạy lại tool đó.
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

/** Đọc số theo kiểu Anh: có «and» sau hàng trăm. */
export function words(n: number): string {
  if (n < 20) return ONES[n]!
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}`
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${words(n % 100)}` : ''}`
  const rest = n % 1000
  return `${words(Math.floor(n / 1000))} thousand${rest ? (rest < 100 ? ` and ${words(rest)}` : `, ${words(rest)}`) : ''}`
}
const number = (n: number): Line => ({ id: `n${n}`, say: words(n), show: n.toLocaleString('en-US') })

/** Cặp sinh đôi teen và ty, rồi các số hai chữ số hay nhầm. */
const teens = [13, 30, 14, 40, 15, 50, 16, 60, 17, 70, 18, 80, 19, 90, 12, 20, 33, 43, 47, 57, 67, 66, 76, 88, 99, 53, 35, 74].map(number)
const hundreds = [
  545, 752, 113, 130, 230, 213, 315, 350, 418, 480, 519, 590, 616, 660, 717, 770, 808, 818, 880, 919, 990, 604, 640, 614, 257, 368, 471, 582, 693, 704, 825, 936,
].map(number)
const thousands = [
  1452, 1013, 1030, 1300, 1330, 2019, 2090, 2600, 3015, 3050, 4117, 4170, 5418, 5480, 6606, 6660, 7070, 7717, 8015, 8850, 9019, 9990, 12500, 13013, 15050, 18800, 30030, 40014, 60600, 90119,
].map(number)

/** Số điện thoại Anh, đọc từng số, «oh», «double», «triple». Dải 07700 900xxx dành riêng cho phim ảnh nên không của ai. */
const DIGIT = ['oh', ...ONES.slice(1, 10)]
function phone(show: string): Line {
  const say = show.split(' ').map((g) => {
    const out: string[] = []
    for (let i = 0; i < g.length; ) {
      let n = 1
      while (g[i + n] === g[i] && n < 3) n++
      const d = DIGIT[Number(g[i])]!
      out.push(n === 3 ? `triple ${d}` : n === 2 ? `double ${d}` : d)
      i += n
    }
    return out.join(' ')
  }).join(', ')
  return { id: `p${show.replaceAll(' ', '')}`, say, show }
}
const phones = [
  '07700 900 123', '07700 900 458', '07700 900 881', '07700 900 566', '07700 900 039', '07700 900 777', '07700 900 184', '07700 900 940', '07700 900 335', '07700 900 802', '07700 900 619', '07700 900 200',
  '020 7946 0158', '020 7946 0880', '020 7946 0336', '020 7946 0915', '0161 496 0077', '0161 496 0480', '0117 496 0551', '0113 496 0890', '555 0142', '555 0118', '555 0199', '555 0166',
].map(phone)

const name = (n: string, note?: string): Line => ({ id: `w${n.toLowerCase()}`, say: n, show: n, ...(note ? { note } : {}) })
/** Tên phổ biến: đề thi đọc một lần và không đánh vần. */
const names = [
  name('Michael', 'Đọc là “mai-cồ”, nhưng viết a-e: Mich-ae-l.'), name('John', 'Có chữ h câm: J-o-h-n.'), name('Sarah', 'Hay viết có h ở cuối.'), name('Stephen', 'ph đọc như v: “xti-vần”.'), name('Matthew', 'Hai chữ t, đuôi hew.'),
  name('Catherine', 'Ở đây viết bằng C, giữa có e. Cũng có người viết Katherine.'), name('Elizabeth', 'Chữ z, đuôi beth.'), name('George', 'Có e ở cả hai chỗ: Ge-or-ge.'), name('William', 'Hai chữ l, đuôi iam.'), name('Christopher', 'Ch đọc như k, ph đọc như f.'),
  name('Thomas', 'Th đọc như t.'), name('Andrew'), name('Alice'), name('Charlotte', 'Ch đọc như s: “sa-lợt”, hai chữ t.'), name('Oliver'), name('Jennifer', 'Hai chữ n.'), name('Philip', 'Ph đọc như f.'), name('Rachel', 'ch đọc như “ch”, đuôi el.'),
  name('Joseph', 'Đuôi ph đọc như f.'), name('Anthony', 'Có chữ h, người Anh thường đọc như t: “an-tơ-ni”.'), name('Rebecca', 'Hai chữ c.'), name('Daniel'), name('Jessica', 'Hai chữ s.'), name('Benjamin'), name('Emily'), name('Harry', 'Hai chữ r.'), name('Lucy'), name('Peter'),
  name('Edward'), name('Victoria'), name('London'), name('Oxford'), name('Cambridge', 'Đọc “kêm-brich”, viết Cam.'), name('Edinburgh', 'Đuôi burgh, đọc “bờ-rờ”.'), name('Manchester'), name('Sydney', 'Chữ y rồi mới tới ney.'),
  name('Wednesday', 'Chữ d đầu tiên câm.'), name('February', 'Đừng quên chữ r giữa.'), name('Tuesday'), name('Thursday'), name('August'), name('Saturday'),
]

const line = (id: string, say: string, show: string, note?: string): Line => ({ id: `x${id}`, say, show, ...(note ? { note } : {}) })
/** Giá tiền, giờ, ngày, phòng, email: đúng kiểu ô trống ở phần 1 của bài thi. */
const market = [
  line('4550', 'forty-five pounds fifty', '£45.50'), line('1330', 'thirteen pounds thirty', '£13.30'), line('1899', 'eighteen ninety-nine', '£18.99', 'Giá hay bỏ chữ pounds.'), line('8019', 'eighty pounds nineteen', '£80.19'),
  line('250', 'two pounds fifty', '£2.50'), line('115', 'one hundred and fifteen pounds', '£115'), line('150', 'one hundred and fifty pounds', '£150'), line('799', 'seven ninety-nine', '£7.99'),
  line('t730', 'half past seven', '7:30', 'half past seven là 7 giờ 30.'), line('t745', 'a quarter to eight', '7:45', 'a quarter to eight: còn 15 phút nữa mới tới 8 giờ.'), line('t815', 'a quarter past eight', '8:15'), line('t950', 'ten to ten', '9:50'),
  line('t1640', 'four forty', '4:40'), line('t1614', 'four fourteen', '4:14'), line('t1105', 'five past eleven', '11:05'), line('t620', 'twenty past six', '6:20'),
  line('d13', 'the thirteenth of March', '13 March'), line('d30', 'the thirtieth of March', '30 March'), line('d21', 'the twenty-first of May', '21 May'), line('d3', 'the third of August', '3 August'), line('d12', 'the twelfth of June', '12 June'), line('d20', 'the twentieth of July', '20 July'),
  line('y1998', 'nineteen ninety-eight', '1998'), line('y2015', 'twenty fifteen', '2015'), line('y2050', 'twenty fifty', '2050'), line('y1919', 'nineteen nineteen', '1919'),
  line('r14b', 'room fourteen B', 'Room 14B'), line('r40p', 'room forty P', 'Room 40P'), line('f8a', 'flat eight A', 'Flat 8A'), line('m18', 'eighteen metres', '18 metres'), line('m80', 'eighty metres', '80 metres'), line('p75', 'seventy-five percent', '75%'),
]

/** Bẫy đính chính: nghe hết câu rồi mới gõ. Đáp án là thứ nói SAU chữ sorry, actually, no. */
const FIX = 'Nghe tới chữ sorry, no hay actually thì xoá cái cũ, lấy cái mới.'
const traps = [
  line('c1', "It's on the fifteenth. Oh no, sorry, the fifth. No, I mean the sixteenth.", '16', FIX), line('c2', "That's thirteen pounds. Sorry, thirty.", '£30', FIX), line('c3', 'The train leaves at ten past nine. Actually, no, ten to nine.', '8:50', 'ten to nine: còn 10 phút nữa mới tới 9 giờ.'),
  line('c4', "It's number eighteen. No wait, eighty, eight oh.", '80', FIX), line('c5', 'My extension is four one seven. Sorry, four seven one.', '471', FIX), line('c6', "The lesson is on Tuesday. Oh, it's been moved to Thursday.", 'Thursday', 'moved to: đổi sang.'),
  line('c7', 'It was two hundred and fifty, but now it is two hundred and fifteen.', '215', 'but now: bây giờ mới là đáp án.'), line('c8', "There are nineteen students. No, I'm wrong, ninety.", '90', FIX), line('c9', "Bus number sixty-six. Sorry, that's the old one. Now it's seventy-six.", '76', FIX),
  line('c10', "It costs forty pounds, but students pay fourteen.", 'Students: £14', '£40 là giá thường, còn students (sinh viên) chỉ trả £14.'), line('c11', "We close at half past five. On Friday it's half past four.", 'Friday: 4:30', '5:30 là ngày thường, riêng Friday (thứ Sáu) thì 4:30.'), line('c12', "Is that room thirty? No, thirteen, on the first floor.", '13', FIX),
  line('c13', "My name is John. Not Tom, John.", 'John', 'Not Tom: không phải Tom.'), line('c14', 'It opened in nineteen eighteen. Sorry, nineteen eighty.', '1980', FIX), line('c15', 'You need about five hundred and sixty grams. Actually, make that six hundred and fifty.', '650', 'make that: sửa thành.'), line('c16', "It's seven seven four. Let me check. Seven double four.", '744', 'double four là 44.'),
]

export const groups = { teens, hundreds, thousands, phones, names, market, traps, ...devGroups }
export const lines: Line[] = Object.values(groups).flat()
export const lineById = new Map(lines.map((l) => [l.id, l]))

/** Tên để đánh vần bằng tiếng thu sẵn từng chữ, và mã bưu điện. */
export const spelled = [
  'Hughes', 'Bailey', 'Jarvis', 'Whitaker', 'Pierce', 'Beattie', 'McKay', 'Fitzroy', 'Quigley', 'Geraghty', 'Vaughan', 'Kaye', 'Jeffrey', 'Mason', 'Nixon', 'Dempsey', 'Bryce', 'Paige', 'Wexford', 'Hawthorn', 'Ridgeway', 'Eyre', 'Ashby', 'Zimmer',
  'SW1A 2AA', 'BH8 3JA', 'G12 8QQ', 'EH8 9YL', 'M13 9PL', 'NE1 7RU', 'CF10 3AT', 'B15 2TT', 'KY16 9AJ', 'LE1 7RH', 'YO10 5DD', 'HU6 7RX',
]
