import type { Trick } from './types'

export default {
  '12-01': {
    name: 'Mưa nhãn dán', shout: 'Nhãn ghi ảnh thì là ảnh! Hỏi nhiều làm gì cho mệt?', task: 'Đây là lời khai của người gửi, hay bằng chứng từ byte trong file?',
    bins: ['Lời khai', 'Bằng chứng'],
    cards: [
      { text: 'file.mimetype', code: true, bin: 0, why: 'Người gửi điền, server chỉ chép lại.' },
      { text: 'file.buffer.subarray(0, 4)', code: true, bin: 1, why: 'Đây là byte thật nằm ở đầu file.' },
      { text: 'file.originalname', code: true, bin: 0, why: 'Tên file do người gửi tự đặt.' },
      { text: 'Bốn byte đầu là 89 50 4E 47', bin: 1, why: 'Dãy mở đầu của PNG, đổi tên không đụng tới.' },
      { text: 'Tên file có đuôi .png', bin: 0, why: 'Đổi đuôi mất một giây, ruột vẫn y nguyên.' },
      { text: 'Ba byte đầu là FF D8 FF', bin: 1, why: 'Dãy mở đầu của JPEG, đọc từ trong file.' },
      { text: 'Khách ghi chú: "đây là ảnh sân"', bin: 0, why: 'Chữ khách viết, chưa ai mở file ra soi.' },
      { text: 'Byte đầu của file đọc ra %PDF-', bin: 1, why: 'Dãy mở đầu của PDF, đọc từ trong file.' },
    ],
  },
  '12-02': {
    name: 'Tám tay nhồi kho', shout: 'Tám tay ném một lượt! Kho ngươi nuốt được hết không?', task: 'Kho nhận PNG, JPEG dưới 5 MB, tự đặt lại tên. File này đi đâu?',
    bins: ['413', '400', 'Ghi vào kho'],
    cards: [
      { text: 'Ảnh PNG thật, 2 MB', bin: 2, why: 'Đủ nhẹ và byte đầu khớp PNG.' },
      { text: 'Ảnh JPEG thật, 40 MB', bin: 0, why: 'Ảnh thật nhưng vượt mức limits.fileSize.' },
      { text: 'Trang web 10 KB đổi tên thành san.png', bin: 1, why: 'Đủ nhẹ, nhưng byte đầu không phải ảnh.' },
      { text: 'Ảnh PNG thật, 1 MB, tên ../../index.js', bin: 2, why: 'Server tự đặt tên mới, tên khách viết bị bỏ.' },
      { text: 'Ảnh PNG thật, 300 MB', bin: 0, why: 'Vượt mức cân nên Multer dừng luôn, không đọc hết.' },
      { text: 'File PDF thật, 1 MB', bin: 1, why: 'Nhẹ thật, nhưng kho không nhận loại này.' },
      { text: 'Ảnh JPEG thật, 3 MB, trùng tên ảnh cũ', bin: 2, why: 'Server đặt tên ngẫu nhiên nên không đè ảnh cũ.' },
    ],
  },
  '12-03': {
    name: 'Ngã ba kho báu', shout: 'Vứt bừa vào đi! Lần deploy tới ta dọn sạch cho!', task: 'Thứ này cất ở bucket, ở database, hay dùng xong bỏ?',
    bins: ['Bucket', 'Database', 'Không cất'],
    cards: [
      { text: 'Ảnh sân bóng nặng 3 MB', bin: 0, why: 'File nằm ở kho riêng, deploy không mất.' },
      { text: 'Khoá để tìm ảnh: pitches/9f3c.png', bin: 1, why: 'Chỉ là chữ ngắn, không hết hạn. Ảnh thật nằm ở bucket.' },
      { text: 'Signed URL sống 5 phút', bin: 2, why: 'Cất thì lát nữa thành link chết, cần thì ký lại.' },
      { text: 'File ảnh chụp hoá đơn của Minh', bin: 0, why: 'File vào kho riêng tư, sổ chỉ giữ khoá.' },
      { text: 'Tên sân và giá thuê', bin: 1, why: 'Chữ và số ngắn, cần tìm và lọc.' },
      { text: 'Link vừa ký cho Minh, 10 phút nữa hết hạn', bin: 2, why: 'Mỗi lần Minh hỏi thì server ký link mới.' },
      { text: 'Đoạn phim quay sân, 50 MB', bin: 0, why: 'File nặng để ở kho file, server nào cũng đọc được.' },
      { text: 'Mã người chủ của tấm ảnh', bin: 1, why: 'Server tra sổ xem ai là chủ rồi mới ký link.' },
    ],
  },
  '12-04': {
    name: 'Triển lãm mặt nạ', shout: 'Treo hết lên tường! Ảnh nào chẳng là ảnh, soi làm gì!', task: 'File này treo cho mọi người, để sau lính gác, hay không nhận?',
    bins: ['Ai cũng xem', 'Qua lính gác', 'Không nhận'],
    cards: [
      { text: 'Logo sân bóng, PNG thật', bin: 0, why: 'Logo vốn để cả làng nhìn, không có gì riêng.' },
      { text: 'Ảnh hoá đơn của Minh, JPEG thật', bin: 1, why: 'Phải đăng nhập và đúng là chủ mới được xem.' },
      { text: 'photo.jpg mà bên trong là trang web', bin: 2, why: 'Byte đầu không phải ảnh, script có thể nằm trong đó.' },
      { text: 'Ảnh căn cước của khách, PNG thật', bin: 1, why: 'Giấy tờ riêng, không để dưới express.static.' },
      { text: 'Ảnh bìa trang chủ, JPEG thật', bin: 0, why: 'Khách chưa đăng nhập cũng cần thấy trang chủ.' },
      { text: 'File khai image/png, byte đầu là <html>', bin: 2, why: 'Lời khai một đằng, byte thật một nẻo.' },
      { text: 'Ảnh chuyển khoản của Hà, tên rất khó đoán', bin: 1, why: 'Tên khó đoán vẫn lộ được qua tin nhắn.' },
    ],
  },
} satisfies Record<string, Trick>
