import type { FirebaseOptions } from 'firebase/app'

/**
 * Địa chỉ dự án Firebase. Mấy chuỗi này không phải bí mật: trình duyệt nào mở game cũng thấy,
 * thứ giữ cho dữ liệu an toàn là luật trong `firestore.rules`.
 * Để `null` thì game ẩn hết phần đăng nhập và chạy hoàn toàn trên máy.
 */
export const config: FirebaseOptions | null = {
  apiKey: 'AIzaSyBxbcCxYJHETv96USVcucYOF01Ju7iR5rc',
  authDomain: 'lgtm-game-2e284d.firebaseapp.com',
  projectId: 'lgtm-game-2e284d',
  appId: '1:468430369482:web:23a057cc356ff1b9c27a33',
}
