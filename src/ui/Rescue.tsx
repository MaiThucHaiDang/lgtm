import { Component, type ReactNode } from 'react'
import { TuTin } from './art'

const KEY = 'lgtm-rescued'
/** Tải thiếu một mảnh của game: mạng chập chờn, hoặc vừa có bản mới nên file cũ không còn. */
const isMissingFile = (e: Error) => /dynamically imported module|Importing a module script|Failed to fetch|Load failed/i.test(e.message)

/** Đừng bao giờ để màn hình đen: tự tải lại một lần, không được nữa thì nói rõ và đưa nút. Tiến độ nằm trong máy nên không mất. */
export class Rescue extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null }
  static getDerivedStateFromError = (error: Error) => ({ error })

  override componentDidCatch(error: Error) {
    console.error(error)
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (isMissingFile(error) && Date.now() - last > 20_000) {
      sessionStorage.setItem(KEY, String(Date.now()))
      location.reload()
    }
  }

  override render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="rescue">
        <TuTin mood="shock" size={110} />
        <h1>Ối, em vấp dây rồi!</h1>
        <p>{isMissingFile(this.state.error) ? 'Có một mảnh của game chưa tải được, chắc do mạng.' : 'Game vừa gặp lỗi lạ.'} Tiến độ của bạn vẫn còn nguyên.</p>
        <button type="button" className="go" onClick={() => location.reload()}>Tải lại</button>
      </main>
    )
  }
}
