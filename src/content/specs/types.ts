/** Bốn kiểu hở của một câu spec, theo cách thầy chấm phần phản biện. */
export const FLAWS = {
  vague: { name: 'Mơ hồ', ask: 'Hai người đọc ra hai kiểu', concept: 'spec.vague-word' },
  missing: { name: 'Thiếu', ask: 'Còn một chuyện chưa ai quyết', concept: 'spec.missing-piece' },
  conflict: { name: 'Cãi nhau', ask: 'Đá với một câu khác', concept: 'spec.contradiction' },
  trust: { name: 'Tin khách', ask: 'Để trình duyệt quyết thứ của server', concept: 'trust.server-decides' },
} as const
export type FlawKind = keyof typeof FLAWS

export interface SpecLine {
  /** Câu trong spec, tiếng Việt, tối đa 26 từ. */
  text: string
  /** Câu hở thì có mục này; câu tốt thì không. */
  flaw?: {
    kind: FlawKind
    /** Hở ở đâu và hại ai, nói bằng một tình huống cụ thể. */
    why: string
    /** Bản viết lại mẫu: có quyết định, có con số hoặc mã trả lời, có ví dụ gửi và nhận. */
    model: string
    /** Kiểu `conflict`: cãi với câu số mấy (từ 1). */
    with?: number
  }
  /** Câu tốt: vì sao không cần sửa, để ai gạch oan thì hiểu. */
  good?: string
}

export interface SpecCase {
  id: string
  title: string
  /** Ai cần gì, một hai câu, để người mới hình dung ra app. */
  story: string
  lines: SpecLine[]
  source: string[]
}
