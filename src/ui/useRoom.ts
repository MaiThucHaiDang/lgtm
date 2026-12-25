import { type RefObject, useLayoutEffect } from 'react'

/** Đấu trường thu lại tối đa còn chừng này phần chiều cao màn hình. */
const LEAST = 0.19
const PICTURE = 84

/**
 * Câu dài thì đấu trường nhường chỗ, rồi tới tranh nhỏ lại, để đáp án nào cũng thấy ngay lúc đồng hồ bắt đầu chạy.
 * Đo một lần khi câu mới hiện ra; trả lời xong giữ nguyên để khung không nhảy.
 */
export function useRoom(body: RefObject<HTMLElement | null>, question: string | null) {
  useLayoutEffect(() => {
    const el = body.current
    const stage = el?.closest<HTMLElement>('.battle')
    if (!el || !stage || !question) return
    const pic = el.querySelector<SVGElement | HTMLElement>('.question > .scene')
    const fit = () => {
      stage.style.gridTemplateRows = ''
      if (pic) pic.style.width = ''
      const over = () => el.scrollHeight - el.clientHeight
      let left = over()
      if (left <= 0) return
      const arena = stage.querySelector<HTMLElement>('.arena')!
      // Màn ngang thì đấu trường nằm bên cạnh, thu nó lại không được thêm chỗ nào.
      if (arena.offsetHeight < stage.offsetHeight * 0.9) {
        const to = Math.max(stage.offsetHeight * LEAST, arena.offsetHeight - left)
        stage.style.gridTemplateRows = `${Math.round(to)}px minmax(0, 1fr)`
        left = over()
      }
      if (left > 0 && pic) {
        const { width, height } = pic.getBoundingClientRect()
        if (height > PICTURE) pic.style.width = `${Math.round((width * Math.max(PICTURE, height - left)) / height)}px`
      }
    }
    fit()
    window.addEventListener('resize', fit)
    return () => { window.removeEventListener('resize', fit); stage.style.gridTemplateRows = '' }
  }, [body, question])
}
