import type { FirebaseOptions } from 'firebase/app'

/**
 * Địa chỉ dự án Firebase. Mấy chuỗi này không phải bí mật: trình duyệt nào mở game cũng thấy,
 * thứ giữ cho dữ liệu an toàn là luật trong `firestore.rules`.
 * Để `null` thì game ẩn hết phần đăng nhập và chạy hoàn toàn trên máy.
 */
export const config: FirebaseOptions | null = null
