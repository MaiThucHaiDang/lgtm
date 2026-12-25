/**
 * Ví tiền ghi theo sổ: mỗi khoản thu, chi có một mã riêng và chỉ được ghi một lần.
 * Nhờ vậy chơi offline trên hai máy rồi gộp lại vẫn ra đúng số tiền: gộp sổ chứ không cộng số dư.
 */
export interface Ledger {
  /** Mã khoản thu → số xu. Ví dụ `win:13-05`, `day:20812:learn-1`. */
  income: Readonly<Record<string, number>>
  /** Mã khoản chi → số xu. Ví dụ `own:cloak-dark`, `star:7`. */
  spend: Readonly<Record<string, number>>
}
export const emptyLedger = (): Ledger => ({ income: {}, spend: {} })

const sum = (r: Readonly<Record<string, number>>) => Object.values(r).reduce((a, b) => a + b, 0)
/** Hai máy cùng tiêu một đồng lúc offline thì số dư có thể âm: hiện 0, kiếm thêm là bù. */
export const balance = (l: Ledger) => Math.max(0, sum(l.income) - sum(l.spend))
export const earnedTotal = (l: Ledger) => sum(l.income)

/** Ghi một khoản thu. Mã đã có thì thôi: thắng lại màn cũ không có thêm tiền. */
export function earn(l: Ledger, key: string, amount: number): { ledger: Ledger; got: number } {
  const n = Math.round(amount)
  if (n <= 0 || key in l.income) return { ledger: l, got: 0 }
  return { ledger: { ...l, income: { ...l.income, [key]: n } }, got: n }
}

/** Ghi nhiều khoản một lượt, khoản nào thật sự được nhận thì trả về kèm số xu. */
export function earnAll(l: Ledger, items: readonly { key: string; amount: number; label: string }[]) {
  let ledger = l
  const got: { label: string; coins: number }[] = []
  for (const i of items) {
    const r = earn(ledger, i.key, i.amount)
    ledger = r.ledger
    if (r.got > 0) got.push({ label: i.label, coins: r.got })
  }
  return { ledger, got }
}

export function pay(l: Ledger, key: string, price: number): Ledger | null {
  if (key in l.spend) return l
  return balance(l) < price ? null : { ...l, spend: { ...l.spend, [key]: price } }
}

const union = (a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>) => {
  const out: Record<string, number> = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v)
  return out
}
/** Gộp hai cuốn sổ. Gộp mấy lần, theo thứ tự nào cũng ra một kết quả. */
export const mergeLedger = (a: Ledger, b: Ledger): Ledger => ({ income: union(a.income, b.income), spend: union(a.spend, b.spend) })
