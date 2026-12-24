import { groups } from './lines'
import type { ListenLevel } from './types'

export * from './types'
export { lineById, lines, spelled } from './lines'

const ids = (g: keyof typeof groups, from = 0, to?: number) => groups[g].slice(from, to).map((l) => l.id)
const pick = (g: keyof typeof groups, from = 0, to?: number) => ({ kind: 'lines' as const, ids: ids(g, from, to) })
const spell = (pool: string, a: number, b: number) => ({ kind: 'spell' as const, pool, size: [a, b] as [number, number] })
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export const listenLevels: ListenLevel[] = [
  {
    id: 'en-01', title: 'Tiếng Vọng A E I', rig: 'echo', intro: 'Ta đọc một chữ, ngươi nghe ra ba chữ. Vui ghê!',
    goal: 'Nghe ra các chữ nguyên âm và mấy chữ hay lẫn với chúng.',
    pairs: [
      { hear: ['a', 'e', 'i'], title: 'A · E · I', tip: 'A đọc “ây”. E đọc “i”. I đọc “ai”. Người Việt hay nghe E rồi viết I: nhớ nghe “i” thì gõ E.' },
      { hear: ['r', 'a', 'i'], title: 'R · A · I', tip: 'R đọc “a…” kéo dài như há miệng cho bác sĩ khám. Không phải A, cũng không phải I.' },
      { hear: ['o', 'u', 'w'], title: 'O · U · W', tip: 'O đọc “âu”. U đọc “iu”. W dài nhất bảng chữ cái: “đắp-bồ-iu”, tức là double U.' },
      { hear: ['y', 'i'], title: 'Y · I', tip: 'Y đọc “oai”: chu môi rồi mở ra thành “ai”. I thì “ai” ngay, không chu môi.' },
    ],
    rounds: [
      { title: 'Từng chữ một', from: spell('AEIRAEI', 2, 3), gap: 0.5, noise: 'none', chars: 16 },
      { title: 'Thêm bạn vào đây', from: spell('AEIOURYWAEIR', 3, 4), gap: 0.3, noise: 'none', chars: 20 },
      { title: 'Đọc liền một hơi', from: spell('AEIOURYWAEIRY', 4, 5), gap: 0.12, noise: 'none', chars: 24 },
    ],
    victory: 'Nghe “i” thì gõ E, nghe “ai” thì gõ I.',
  },
  {
    id: 'en-02', title: 'Tám Hay H?', rig: 'counter', intro: 'H… 8… H… 8… Ngươi chắc chưa?',
    goal: 'Phân biệt H với 8, A, và nhóm J, G, K.',
    pairs: [
      { hear: ['h', '8', 'a'], title: 'H · 8 · A', tip: 'H đọc “ây-ch”, cuối có tiếng gió “ch”. Số 8 đọc “ây-t”, cuối ngắt cụt. A thì mở, không ngắt.' },
      { hear: ['j', 'g'], title: 'J · G', tip: 'J đọc “chây”, vần giống A. G đọc “chi”, vần giống E. Tiếng Việt hay đọc ngược, cẩn thận!' },
      { hear: ['j', 'k', 'a'], title: 'J · K · A', tip: 'Cả ba cùng vần “ây”: chỉ khác tiếng đầu. J có “ch”, K là “c” bật hơi mạnh, A không có gì.' },
      { hear: ['q', 'u', 'k'], title: 'Q · U · K', tip: 'Q đọc “kiu”, U đọc “iu”, K đọc “cây”. Nghe “k” mà vần “iu” thì là Q.' },
    ],
    rounds: [
      { title: 'Tiếng gió cuối chữ', from: spell('H8H8A', 2, 3), gap: 0.45, noise: 'none', chars: 16 },
      { title: 'J với G', from: spell('HJ8GKAJG', 3, 4), gap: 0.28, noise: 'none', chars: 20 },
      { title: 'Qua điện thoại', from: spell('H8JGKAQUH8', 4, 5), gap: 0.12, noise: 'phone', chars: 24 },
    ],
    victory: 'Có gió ở cuối là H, ngắt cụt là 8.',
  },
  {
    id: 'en-03', title: 'Bầy Sinh Đôi', rig: 'bat', intro: 'B, P, D, T, V… Chúng nó giống nhau như đúc mà!',
    goal: 'Tách nhóm B P D T V C G E, nhóm M N, nhóm F S X.',
    pairs: [
      { hear: ['b', 'p'], title: 'B · P', tip: 'P bật hơi ra miệng, để tay trước miệng thấy gió. B thì không có gió.' },
      { hear: ['d', 't'], title: 'D · T', tip: 'T bật hơi, sắc và nhẹ. D trầm hơn, không có gió.' },
      { hear: ['v', 'b', 'd'], title: 'V · B · D', tip: 'V thì răng trên chạm môi dưới, kéo dài được. B và D bật ra rồi hết.' },
      { hear: ['m', 'n'], title: 'M · N', tip: 'M ngậm môi lại ở cuối. N thì môi vẫn mở.' },
      { hear: ['f', 's', 'x'], title: 'F · S · X', tip: 'F thổi gió qua răng. S xì như rắn. X có tiếng “k” trước tiếng xì.' },
      { hear: ['c', 'z', 'g'], title: 'C · Z · G', tip: 'C đọc “xi”. Z kiểu Anh đọc “zét”, kiểu Mỹ đọc “zi”. G đọc “chi”.' },
    ],
    rounds: [
      { title: 'Có gió, không gió', from: spell('BPDTBPDT', 2, 3), gap: 0.42, noise: 'none', chars: 16 },
      { title: 'M ngậm, N mở', from: spell('MNFSXVBDMN', 3, 4), gap: 0.26, noise: 'none', chars: 20 },
      { title: 'Cả bầy trong quán ồn', from: spell('BPDTVCGEZMNFSX', 4, 5), gap: 0.12, noise: 'cafe', chars: 26 },
    ],
    victory: 'P và T có gió. B và D thì không.',
  },
  {
    id: 'en-04', title: 'Mười Ba Mươi', rig: 'merchant', intro: 'Mười ba hay ba mươi? Trả nhầm tiền ráng chịu!',
    goal: 'Không bao giờ nhầm thirteen với thirty nữa.',
    pairs: [
      { hear: ['n13', 'n30'], title: '13 · 30', tip: '13 nhấn ở đuôi và kéo dài: thirTEEN. 30 nhấn ở đầu, đuôi ngắn: THIRty.' },
      { hear: ['n15', 'n50'], title: '15 · 50', tip: 'fifTEEN có tiếng “n” ở cuối. FIFty thì cụt.' },
      { hear: ['n18', 'n80'], title: '18 · 80', tip: 'eighTEEN và EIGHty. Nghe đuôi: “tiin” dài hay “ti” ngắn?' },
      { hear: ['n67', 'n76'], title: '67 · 76', tip: 'Hàng chục đọc trước, giống tiếng Việt. Nghe tới đâu gõ tới đó.' },
    ],
    rounds: [
      { title: 'Từng cặp sinh đôi', from: pick('teens', 0, 16), gap: 0, noise: 'none', chars: 16 },
      { title: 'Số hai chữ số', from: pick('teens'), gap: 0, noise: 'none', chars: 20 },
      { title: 'Chợ ồn', from: pick('teens'), gap: 0, noise: 'cafe', chars: 24 },
    ],
    victory: 'Đuôi dài có n là mười mấy. Đuôi ngắn là mấy mươi.',
  },
  {
    id: 'en-05', title: 'Khổng Lồ Hàng Nghìn', rig: 'ice', intro: 'Năm trăm bốn mươi lăm nghìn cái đấm đây!',
    goal: 'Nghe một mạch các số như 545, 752, 1,452.',
    pairs: [
      { hear: ['n545', 'n752'], title: '545 · 752', tip: 'Tiếng Anh kiểu Anh có chữ and sau hundred: five hundred AND forty-five. and không phải là số!' },
      { hear: ['n808', 'n818', 'n880'], title: '808 · 818 · 880', tip: 'eight hundred and eight: hàng chục không có gì thì phải gõ số 0.' },
      { hear: ['n1452', 'n1013', 'n1030'], title: '1,452 · 1,013 · 1,030', tip: 'thousand là nghìn. and đứng ngay sau thousand thì hàng trăm là 0.' },
      { hear: ['n13013', 'n30030'], title: '13,013 · 30,030', tip: 'Nghe thirteen thousand and thirteen thì viết 13, rồi 013.' },
    ],
    rounds: [
      { title: 'Hàng trăm', from: pick('hundreds'), gap: 0, noise: 'none', chars: 24 },
      { title: 'Hàng nghìn', from: pick('thousands', 0, 22), gap: 0, noise: 'none', chars: 28 },
      { title: 'Khổng lồ gọi điện', from: pick('thousands'), gap: 0, noise: 'phone', chars: 32 },
    ],
    victory: 'Nghe and mà thiếu hàng nào thì gõ số 0 vào hàng đó.',
  },
  {
    id: 'en-06', title: 'Tổng Đài Ma', rig: 'courier', intro: 'Alô? Oh double seven, triple oh… Kịp ghi không?',
    goal: 'Chép số điện thoại, quen với oh, double, triple.',
    pairs: [
      { hear: ['0', 'oh'], title: 'zero · oh', tip: 'Trong số điện thoại, số 0 hay đọc là “âu”, giống hệt chữ O.' },
      { hear: ['p07700900881'], title: 'double', tip: 'double eight là 88: gõ hai lần. double seven là 77.' },
      { hear: ['p07700900777'], title: 'triple', tip: 'triple seven là 777: gõ ba lần.' },
      { hear: ['5', '9'], title: '5 · 9', tip: 'Qua điện thoại 5 và 9 rất giống nhau, cùng vần “ai”. 5 có gió “ph” ở đầu, 9 có “n” ở cả đầu lẫn cuối.' },
    ],
    rounds: [
      { title: 'Số ngắn', from: pick('phones', 20), gap: 0, noise: 'none', chars: 21 },
      { title: 'Số di động', from: pick('phones', 0, 12), gap: 0, noise: 'none', chars: 33 },
      { title: 'Đường dây rè', from: pick('phones', 0, 20), gap: 0, noise: 'phone', chars: 33 },
    ],
    victory: 'double là hai lần, triple là ba lần, oh là số 0.',
  },
  {
    id: 'en-07', title: 'Kẻ Đánh Vần', rig: 'scribe', intro: 'Tên ta à? H, U, G… thôi tự viết đi!',
    goal: 'Chép tên người và mã bưu điện được đánh vần nhanh.',
    pairs: [
      { hear: ['double', 'l', 't'], title: 'double + chữ', tip: 'Hai chữ giống nhau đứng cạnh nhau thì đọc double T, tức là gõ T hai lần.' },
      { hear: ['g', 'h', 't', 'y'], title: 'Đuôi GHTY', tip: 'Tên thật hay có đuôi lạ. Đừng đoán, nghe tới đâu gõ tới đó.' },
      { hear: ['s', 'w', '1', 'a'], title: 'Mã bưu điện', tip: 'Mã bưu điện Anh trộn chữ và số, kiểu SW1A 2AA. Coi chừng 8 với H, A.' },
    ],
    rounds: [
      { title: 'Tên ngắn', from: spell('@names', 1, 1), gap: 0.3, noise: 'none', chars: 24 },
      { title: 'Mã bưu điện', from: spell('@codes', 1, 1), gap: 0.24, noise: 'none', chars: 26 },
      { title: 'Đọc như máy khâu', from: spell('@all', 1, 1), gap: 0.1, noise: 'phone', chars: 30 },
    ],
    victory: 'Đừng đoán tên. Nghe chữ nào gõ chữ đó.',
  },
  {
    id: 'en-08', title: 'Người Nổi Tiếng', rig: 'ghost', intro: 'Ta là Michael. Khỏi đánh vần, ai chẳng biết!',
    goal: 'Viết đúng các tên đề thi đọc mà không đánh vần.',
    pairs: [
      { hear: ['wmichael', 'wrachel'], title: 'Michael · Rachel', tip: 'Michael đuôi ael, Rachel đuôi el. Rất nhiều người mất điểm ở đây.' },
      { hear: ['wjohn', 'wthomas'], title: 'John · Thomas', tip: 'Cả hai có chữ h không đọc.' },
      { hear: ['wstephen', 'wphilip', 'wjoseph'], title: 'ph', tip: 'Philip, Joseph: ph đọc như f. Riêng Stephen thì đọc như v.' },
      { hear: ['wwednesday', 'wfebruary'], title: 'Wednesday · February', tip: 'Thứ Tư có chữ d câm. Tháng Hai có chữ r hay bị bỏ quên.' },
    ],
    rounds: [
      { title: 'Tên quen', from: pick('names', 10, 30), gap: 0, noise: 'none', chars: 28 },
      { title: 'Tên có bẫy', from: pick('names', 0, 22), gap: 0, noise: 'none', chars: 34 },
      { title: 'Tên, thành phố, thứ, tháng', from: pick('names'), gap: 0, noise: 'cafe', chars: 40 },
    ],
    victory: 'Tên quen thì đề không đánh vần. Phải thuộc cách viết.',
  },
  {
    id: 'en-09', title: 'Chợ Đêm Con Số', rig: 'clock', intro: 'Mười tám chín chín! Tám giờ kém mười lăm! Mua lẹ!',
    goal: 'Giá tiền, giờ, ngày tháng, số phòng, đúng kiểu ô trống Part 1.',
    pairs: [
      { hear: ['x4550', 'x1899'], title: 'Giá tiền', tip: 'forty-five pounds fifty là £45.50. Người bán hay nói gọn: eighteen ninety-nine là £18.99.' },
      { hear: ['xt730', 'xt745', 'xt815'], title: 'half past · quarter to · quarter past', tip: 'past là đã qua, to là còn thiếu. a quarter to eight là 7:45.' },
      { hear: ['xd13', 'xd30'], title: 'Ngày trong tháng', tip: 'Ngày đọc bằng số thứ tự: the thirteenth of March. Chỉ cần viết 13 March.' },
      { hear: ['xy1998', 'xy2015'], title: 'Năm', tip: 'Năm hay đọc từng cặp: nineteen | ninety-eight, twenty | fifteen. Riêng 2005 thì đọc two thousand and five.' },
    ],
    rounds: [
      { title: 'Giá và giờ', from: pick('market', 0, 16), gap: 0, noise: 'none', chars: 28 },
      { title: 'Ngày, năm, phòng', from: pick('market', 16), gap: 0, noise: 'none', chars: 34 },
      { title: 'Giữa chợ', from: pick('market'), gap: 0, noise: 'cafe', chars: 40 },
    ],
    victory: 'past là đã qua, to là còn thiếu.',
  },
  {
    id: 'en-10', title: 'Giám Khảo Đính Chính', rig: 'judge', intro: 'Mười lăm. À không, năm mươi. À nhầm, mười sáu!',
    goal: 'Trùm cuối: người đọc nói rồi đổi ý, trên đường dây rè.',
    pairs: [
      { hear: ['xc2'], title: 'sorry', tip: 'Nghe sorry thì số vừa rồi bị huỷ. Đáp án là số nói sau.' },
      { hear: ['xc3'], title: 'actually, no', tip: 'actually, no: thật ra là không phải. Chờ nghe hết câu rồi hãy gõ.' },
      { hear: ['xc7'], title: 'but now', tip: 'was… but now…: hồi trước khác, bây giờ khác. Đề luôn hỏi bây giờ.' },
    ],
    rounds: [
      { title: 'Khởi động', from: spell(`${ABC}0123456789`, 4, 5), gap: 0.12, noise: 'phone', chars: 24 },
      { title: 'Đổi ý liên tục', from: pick('traps'), gap: 0, noise: 'none', chars: 26 },
      { title: 'Phòng thi thật', from: pick('traps'), gap: 0, noise: 'cafe', chars: 32 },
    ],
    victory: 'Nghe hết câu rồi mới gõ. Đáp án thường là số nói sau cùng.',
  },
  {
    id: 'en-11', title: 'Chữ Lừa Mắt', rig: 'forger', intro: 'Nhìn chữ mà đọc theo là trúng kế ta rồi!',
    goal: 'Nghe ra những từ code viết một đằng, đọc một nẻo.',
    pairs: [
      { hear: ['u1cache', 'u1queue'], title: 'cache · queue', tip: 'cache đọc “kash”, giống hệt cash (tiền mặt). queue đọc “kiu”, giống hệt tên chữ Q.' },
      { hear: ['u1height', 'u1width'], title: 'height · width', tip: 'height đọc “hait”, cùng vần với kite. width đọc “uýt-th”, cuối thè nhẹ lưỡi ra.' },
      { hear: ['u1null', 'u1async'], title: 'null · async', tip: 'null đọc “nâl”, một tiếng thôi. async đọc “ÂY-xinh-k”, nhấn ở đầu.' },
      { hear: ['u1image', 'u1package'], title: 'image · package', tip: 'Đuôi age ở đây đọc “ịch”, không phải “ây”.' },
    ],
    rounds: [
      { title: 'Chữ câm, chữ lừa', from: pick('noi', 0, 8), gap: 0, noise: 'none', chars: 30 },
      { title: 'Nhấn cho đúng chỗ', from: pick('noi', 8), gap: 0, noise: 'none', chars: 36 },
      { title: 'Quán cà phê dân code', from: pick('noi'), gap: 0, noise: 'cafe', chars: 42 },
    ],
    victory: 'cache là “kash”, queue là “kiu”, height là “hait”.',
  },
  {
    id: 'en-12', title: 'Kẻ Trộm Đuôi', rig: 'thief', intro: 'Chữ s, chữ ed, đuôi nào ta cũng cuỗm. Ngươi có nghe thấy đâu!',
    goal: 'Nghe ra đuôi s và ed, chỗ người Việt hay bỏ rơi.',
    pairs: [
      { hear: ['u2test', 'u2tests'], title: 'test · tests', tip: 'Có s là từ hai cái trở lên. Nghe tiếng xì ở cuối.' },
      { hear: ['u2fix', 'u2fixed'], title: 'fix · fixed', tip: 'Có ed là đã làm rồi. Đuôi của fixed chỉ là một tiếng “t” nhỏ xíu, không đọc “phích-xợt”.' },
      { hear: ['u2delete', 'u2deleted'], title: 'delete · deleted', tip: 'Chữ gốc kết thúc bằng tiếng t hoặc d thì ed mới đọc rõ thành “ịt”.' },
      { hear: ['u2change', 'u2changes'], title: 'change · changes', tip: 'Sau tiếng “ch”, “sh”, “x” thì đuôi s đọc thêm một tiếng “iz”.' },
    ],
    rounds: [
      { title: 'Chuyện đã xong: ed', from: pick('duoi', 0, 8), gap: 0, noise: 'none', chars: 36 },
      { title: 'Nhiều hơn một: s', from: pick('duoi', 8), gap: 0, noise: 'none', chars: 36 },
      { title: 'Đuôi bay trong gió', from: pick('duoi'), gap: 0, noise: 'phone', chars: 42 },
    ],
    victory: 'Có ed là đã xong rồi. Có s là nhiều hơn một.',
  },
  {
    id: 'en-13', title: 'Tổng Đài Dòng Lệnh', rig: 'octopus', intro: 'Chấm, gạch chéo, gạch dưới… Tám tay ta gõ, ngươi có hai!',
    goal: 'Nghe người ta đọc tên tệp, địa chỉ và lệnh.',
    pairs: [
      { hear: ['u3dot', 'u3slash'], title: 'dot · slash', tip: 'dot là dấu chấm. slash là gạch chéo /. Dấu tự hiện ra, bạn chỉ gõ chữ và số.' },
      { hear: ['u3dash', 'u3underscore'], title: 'dash · underscore', tip: 'dash (hay hyphen) là gạch ngang -. underscore là gạch dưới _.' },
      { hear: ['u3json', 'u3env'], title: 'JSON · .env', tip: 'JSON đọc “CHÂY-xon”, gõ bốn chữ J, S, O, N. .env đọc “đót en-v”.' },
      { hear: ['k13p8080', 'k13e404'], title: '8080 · 404', tip: '8080 đọc eighty eighty. 404 đọc four oh four, oh là số 0.' },
    ],
    rounds: [
      { title: 'Tên tệp', from: pick('lenh', 0, 6), gap: 0, noise: 'none', chars: 30 },
      { title: 'Địa chỉ và số', from: pick('lenh', 6, 12), gap: 0, noise: 'none', chars: 34 },
      { title: 'Đọc lệnh qua điện thoại', from: pick('lenh'), gap: 0, noise: 'phone', chars: 42 },
    ],
    victory: 'dot là chấm, slash là gạch chéo, underscore là gạch dưới.',
  },
  {
    id: 'en-14', title: 'Thầy Bói Báo Lỗi', rig: 'sphinx', intro: 'Dòng chữ đỏ kia nói gì? Ta đọc, ngươi run!',
    goal: 'Nghe rồi hiểu những báo lỗi gặp nhiều nhất.',
    pairs: [
      { hear: ['u4defined', 'u4undefined'], title: 'defined · undefined', tip: 'un ở đầu là “không”. undefined: chưa có giá trị gì.' },
      { hear: ['u4valid', 'u4invalid'], title: 'valid · invalid', tip: 'in ở đầu cũng là “không”. invalid: không hợp lệ.' },
      { hear: ['u4denied', 'u4refused'], title: 'denied · refused', tip: 'denied là không cho phép. refused là từ chối, thường vì ở cổng đó không có ai mở cửa.' },
      { hear: ['u4missing', 'u4exceeded'], title: 'missing · exceeded', tip: 'missing là thiếu mất. exceeded là vượt quá mức.' },
    ],
    rounds: [
      { title: 'Chữ đỏ trong JavaScript', from: pick('loi', 0, 8), gap: 0, noise: 'none', chars: 36 },
      { title: 'Chữ đỏ khắp nơi', from: pick('loi', 8), gap: 0, noise: 'none', chars: 38 },
      { title: 'Đọc lỗi qua điện thoại', from: pick('loi'), gap: 0, noise: 'phone', chars: 46 },
    ],
    victory: 'Báo lỗi không mắng bạn. Nó chỉ cho bạn chỗ hỏng.',
  },
  {
    id: 'en-15', title: 'Họp Đứng Chín Giờ', rig: 'knight', intro: 'Chín giờ rồi! Hôm qua làm gì, hôm nay làm gì, nói lẹ!',
    goal: 'Hiểu câu đồng đội hay nói trong buổi họp ngắn mỗi sáng.',
    pairs: [
      { hear: ['k15finished', 'k15search'], title: 'Yesterday · Today', tip: 'Họp đứng có ba phần: hôm qua làm gì, hôm nay làm gì, đang kẹt gì.' },
      { hear: ['k15stuck', 'k15waiting'], title: 'Kẹt rồi!', tip: 'I’m stuck on… là tôi đang kẹt ở… I’m waiting for… là tôi đang chờ…' },
      { hear: ['k15look', 'k15pick'], title: 'Từ dính nhau', tip: 'have a look nghe như “ha-vờ-lúc”, pick up nghe như “pi-kắp”: đuôi chữ này nối vào đầu chữ kia.' },
      { hear: ['k15mute', 'k15share'], title: 'Họp qua mạng', tip: 'on mute là đang tắt tiếng. share your screen là chiếu màn hình cho mọi người xem.' },
    ],
    rounds: [
      { title: 'Hôm qua, hôm nay', from: pick('hop', 0, 8), gap: 0, noise: 'none', chars: 32 },
      { title: 'Đồng đội nhờ việc', from: pick('hop', 8), gap: 0, noise: 'none', chars: 34 },
      { title: 'Họp trong quán cà phê', from: pick('hop'), gap: 0, noise: 'cafe', chars: 40 },
    ],
    victory: 'Hôm qua, hôm nay, đang kẹt gì. Nói đủ ba thứ là xong!',
  },
  {
    id: 'en-16', title: 'Sếp Đổi Ý', rig: 'king', intro: 'Thứ Năm nộp! À không, thứ Sáu! Mà khoan…',
    goal: 'Trùm cuối: ghi đúng việc khi người nói đổi ý giữa chừng.',
    pairs: [
      { hear: ['k16demo'], title: 'Sorry', tip: 'Nghe Sorry thì bỏ thứ vừa nói, lấy thứ nói sau.' },
      { hear: ['k16time'], title: 'Actually, make it…', tip: 'make it là đổi thành. quarter to three là 2:45, còn 15 phút nữa mới tới 3 giờ.' },
      { hear: ['k16release'], title: 'but now', tip: 'we wanted… but now…: hồi trước muốn vậy, giờ khác rồi. Lấy cái bây giờ.' },
      { hear: ['k16room'], title: 'D for dog', tip: 'Để khỏi nhầm chữ, người ta lấy một từ làm chứng: D for dog là chữ D trong dog.' },
    ],
    rounds: [
      { title: 'Ghi phiếu họp', from: pick('chot', 0, 8), gap: 0, noise: 'none', chars: 26 },
      { title: 'Đổi ý liên tục', from: pick('chot', 8), gap: 0, noise: 'none', chars: 28 },
      { title: 'Gọi từ quán ồn', from: pick('chot'), gap: 0, noise: 'cafe', chars: 34 },
    ],
    victory: 'Nghe hết câu rồi mới ghi. Cái nói sau cùng mới tính.',
  },
]
