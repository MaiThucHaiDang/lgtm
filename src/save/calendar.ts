/** Số thứ tự của ngày theo giờ máy, đổi ngày lúc 4 giờ sáng cho người thức khuya. */
export function dayOf(now: Date): number {
  const d = new Date(now)
  d.setHours(d.getHours() - 4)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
}

/** Còn mấy ngày tới ngày thi (`2027-01-31`); qua rồi thì null. */
export function daysLeft(exam: string | undefined, now: Date): number | null {
  const m = exam?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const left = Math.round((Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000)
  return left < 0 ? null : left
}
