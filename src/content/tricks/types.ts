/** Chiêu riêng của boss: một loạt gói bay tới, ném từng gói vào đúng rổ. Rổ chính là quyết định mà màn đó dạy. */
export interface Trick {
  /** Tên chiêu, tối đa 5 từ. */
  name: string
  /** Boss hét gì khi tung chiêu, tối đa 14 từ. */
  shout: string
  /** Việc phải làm, tối đa 16 từ. */
  task: string
  /** Hai hoặc ba rổ, tên tối đa 14 ký tự. */
  bins: string[]
  /** 7–9 gói, mỗi trận bốc 5. */
  cards: {
    /** Chữ hoặc code trên gói, tối đa 60 ký tự. */
    text: string
    code?: boolean
    /** Rổ đúng, tính từ 0. */
    bin: number
    /** Vì sao, tối đa 16 từ. */
    why: string
  }[]
  /** Chỉ Cặp Song Sinh: hai rổ khác nhau ở đâu. Hiện trong Gợi ý và sau gói cuối. */
  apart?: string
  /** Chỉ Cặp Song Sinh: khái niệm của từng rổ, để Gợi ý mở đúng thẻ. */
  concepts?: string[]
}
