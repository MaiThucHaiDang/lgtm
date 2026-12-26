import { Fragment, type ReactNode } from 'react'

// Tô màu đủ dùng cho JavaScript và SQL ngắn trong đề. Không cần thư viện cho vài chục dòng.
const TOKEN =
  /(\/\/.*|(?<=^|\s)-- .*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`?)|(\$\{[^}]*\})|(\$\d+)|\b(const|let|return|async|await|function|if|else|try|catch|new|throw|for|of|SELECT|FROM|WHERE|AND|OR|INSERT|INTO|VALUES|UPDATE|SET|ORDER|BY|LIKE|ILIKE|DROP|TABLE|DELETE)\b|\b(\d+)\b|([A-Za-z_]\w*)(?=\()|(\.[A-Za-z_]\w*)/g
const NAMES = ['comment', 'str', 'tpl', 'ph', 'kw', 'num', 'fn', 'prop']

/** Lệnh gõ ở terminal: hai gạch là cờ của lệnh, không phải ghi chú SQL. */
const SHELL = /^\s*(\$ )?(git|npm|npx|curl|node)\b/

export function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of line.matchAll(TOKEN)) {
    const kind = m.slice(1).findIndex((g) => g !== undefined)
    if (m.index > last) out.push(line.slice(last, m.index))
    const text = m[0]
    if (NAMES[kind] === 'comment' && text.startsWith('--') && SHELL.test(line)) { out.push(text); last = m.index + text.length; continue }
    if (NAMES[kind] === 'str' && text.length > 6 && /\$\d|\$\{|SELECT|WHERE|INSERT|AND|FROM/.test(text)) {
      out.push(<span key={m.index} className="t-str">{text[0]}{highlight(text.slice(1, -1))}{text.at(-1)}</span>)
    } else out.push(<span key={m.index} className={`t-${NAMES[kind]}`}>{text}</span>)
    last = m.index + text.length
  }
  if (last < line.length) out.push(line.slice(last))
  return out
}

export type LineMark = 'picked' | 'right' | 'wrong' | 'dim'

interface CodeProps {
  lines: string[]
  marks?: Record<number, LineMark>
  /** Có hàm này thì mỗi dòng là một nút bấm. */
  onPick?: (line: number) => void
  slot?: (index: number) => ReactNode
  label?: string
  /** Chỉ hiện những dòng thoả điều kiện, phần bị bỏ thành một dấu ba chấm. */
  only?: (line: number) => boolean
  /** Đoạn này bắt đầu từ dòng mấy của file thật. */
  first?: number
}

export function Code({ lines, marks = {}, onPick, slot, label, only, first = 1 }: CodeProps) {
  // Số chỗ trống nằm trước mỗi dòng, để đánh số chỗ trống xuyên suốt đoạn code.
  const before = lines.map((_, i) => lines.slice(0, i).join('').split('▢').length - 1)
  return (
    <div className={`code ${onPick ? 'code-pick' : ''}`} role={onPick ? 'group' : undefined} aria-label={label ?? 'Đoạn code'}>
      {lines.map((line, i) => {
        const n = i + 1
        // Gập một dòng thì tốn đúng một dòng "…": chẳng lợi gì, cứ để nguyên.
        const alone = (i === 0 || only?.(n - 1)) && (n === lines.length || only?.(n + 1))
        if (only && !only(n) && !alone) return only(n - 1) || i === 0 ? <div key={n} className="line line-dim"><span className="ln" /><code>…</code></div> : null
        const body = slot
          ? line.split('▢').flatMap((part, k, all) => (k < all.length - 1 ? [<Fragment key={k}>{highlight(part)}</Fragment>, <span key={`s${k}`}>{slot(before[i]! + k)}</span>] : [<Fragment key={k}>{highlight(part)}</Fragment>]))
          : highlight(line)
        const inside = (
          <>
            <span className="ln" aria-hidden>{n + first - 1}</span>
            <code>{body}</code>
          </>
        )
        const cls = `line ${marks[n] ? `line-${marks[n]}` : ''}`
        const pickable = onPick && /[\p{L}\d]/u.test(line)
        return pickable ? (
          <button key={n} type="button" className={cls} aria-pressed={marks[n] === 'picked'} onClick={() => onPick(n)}>{inside}</button>
        ) : (
          <div key={n} className={cls}>{inside}</div>
        )
      })}
    </div>
  )
}
