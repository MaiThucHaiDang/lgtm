import { format } from 'node:util'
import { expect, test } from 'vitest'
import type { Level, QuestionKind, QuestionOf } from '../../src/content/schema'

// DOM tí hon cho thế giới 4: đọc HTML, tìm bằng selector, sự kiện nổi lên cha, form gửi đi.
// Chỉ làm đúng những gì các màn 4.x dùng tới, theo cách trình duyệt làm.

const VOID = new Set(['img', 'input', 'br'])
const decode = (s: string) => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
const encode = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export class Ev {
  target: El | null = null
  currentTarget: El | null = null
  defaultPrevented = false
  stopped = false
  key?: string
  constructor(public type: string, public opts: { bubbles?: boolean; key?: string } = {}) { this.key = opts.key }
  preventDefault() { this.defaultPrevented = true }
  stopPropagation() { this.stopped = true }
}

export class El {
  tagName: string
  parentElement: El | null = null
  nodes: (El | string)[] = []
  style: Record<string, string> = {}
  listeners: [string, (e: Ev) => unknown][] = []
  #value: string | null = null
  constructor(public tag: string, public attrs: Record<string, string>, public page: Page) { this.tagName = tag.toUpperCase() }

  get id() { return this.attrs.id ?? '' }
  get className() { return this.attrs.class ?? '' }
  set className(v: string) { this.attrs.class = v }
  get classList() {
    const all = () => this.className.split(/\s+/).filter(Boolean)
    const put = (xs: string[]) => { this.className = xs.join(' ') }
    const list = {
      contains: (c: string) => all().includes(c),
      add: (c: string) => { if (!all().includes(c)) put([...all(), c]) },
      remove: (c: string) => put(all().filter((x) => x !== c)),
      toggle: (c: string, on = !all().includes(c)) => { if (on) list.add(c); else list.remove(c); return on },
    }
    return list
  }
  get dataset() {
    const name = (k: string) => `data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`
    return new Proxy({} as Record<string, string | undefined>, {
      get: (_t, k) => this.attrs[name(String(k))],
      set: (_t, k, v) => { this.attrs[name(String(k))] = String(v); return true },
    })
  }
  get value() { return this.#value ?? this.attrs.value ?? '' }
  set value(v: string) { this.#value = String(v) }
  get type() { return this.attrs.type ?? (this.tag === 'button' ? 'submit' : 'text') }
  get hidden() { return 'hidden' in this.attrs }
  set hidden(on: boolean) { if (on) this.attrs.hidden = ''; else delete this.attrs.hidden }
  get disabled() { return ['button', 'input'].includes(this.tag) && 'disabled' in this.attrs }
  set disabled(on: boolean) { if (on) this.attrs.disabled = ''; else delete this.attrs.disabled }
  getAttribute(k: string) { return this.attrs[k] ?? null }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v) }

  get children() { return this.nodes.filter((n): n is El => typeof n !== 'string') }
  get textContent(): string { return this.nodes.map((n) => (typeof n === 'string' ? n : n.textContent)).join('') }
  set textContent(t: unknown) { this.nodes = t === null ? [] : [String(t)] }
  get outerHTML(): string {
    const attrs = Object.entries(this.attrs).map(([k, v]) => ` ${k}="${v}"`).join('')
    return `<${this.tag}${attrs}>${VOID.has(this.tag) ? '' : `${this.innerHTML}</${this.tag}>`}`
  }
  get innerHTML(): string { return this.nodes.map((n) => (typeof n === 'string' ? encode(n) : n.outerHTML)).join('') }
  set innerHTML(html: string) {
    this.nodes = []
    this.page.parse(String(html), this)
    // Ảnh không tải được thì trình duyệt gọi onerror, sau khi script đang chạy xong.
    for (const img of this.querySelectorAll('img')) if (img.attrs.onerror) this.page.later.push(img.attrs.onerror)
  }
  append(...xs: (El | string)[]) {
    for (const x of xs) {
      if (x instanceof El) { x.remove(); x.parentElement = this }
      this.nodes.push(x)
    }
  }
  appendChild(x: El) { this.append(x); return x }
  remove() {
    const p = this.parentElement
    if (p) p.nodes = p.nodes.filter((n) => n !== this)
    this.parentElement = null
  }

  matches(selector: string): boolean {
    return selector.split(',').some((one) => {
      const steps = one.trim().split(/\s+/)
      if (!this.fits(steps.pop()!)) return false
      let up = this.parentElement
      while (steps.length && up) {
        if (up.fits(steps.at(-1)!)) steps.pop()
        up = up.parentElement
      }
      return steps.length === 0
    })
  }
  fits(simple: string): boolean {
    const parts = simple.match(/^[a-z0-9]+|[.#][\w-]+|\[[^\]]+\]/g)
    if (!parts || parts.join('') !== simple) throw new SyntaxError(`selector lạ: ${simple}`)
    return parts.every((p) => {
      if (p[0] === '.') return this.classList.contains(p.slice(1))
      if (p[0] === '#') return this.id === p.slice(1)
      if (p[0] !== '[') return this.tag === p
      const [k, v] = p.slice(1, -1).split('=')
      return v === undefined ? Object.hasOwn(this.attrs, k!) : this.attrs[k!] === v.replaceAll('"', '')
    })
  }
  closest(selector: string): El | null { return this.matches(selector) ? this : (this.parentElement?.closest(selector) ?? null) }
  querySelectorAll(selector: string): El[] { return this.children.flatMap((c) => [...(c.matches(selector) ? [c] : []), ...c.querySelectorAll(selector)]) }
  querySelector(selector: string): El | null { return this.querySelectorAll(selector)[0] ?? null }

  addEventListener(type: string, fn: unknown) {
    // Đưa undefined thay vì hàm: trình duyệt nhận, rồi không bao giờ gọi gì.
    if (typeof fn === 'function') this.listeners.push([type, fn as (e: Ev) => unknown])
  }
  /** Tầng này nghe xong thì bong bóng nổi lên cha. */
  hear(e: Ev) {
    e.currentTarget = this
    for (const [type, fn] of this.listeners.slice()) if (type === e.type) fn(e)
    if (e.opts.bubbles && !e.stopped) this.parentElement?.hear(e)
  }
  dispatchEvent(e: Ev): boolean {
    e.target = this
    this.hear(e)
    return !e.defaultPrevented
  }
  click() {
    if (this.disabled) return
    const go = this.dispatchEvent(new Ev('click', { bubbles: true }))
    const form = this.closest('form')
    if (go && this.tag === 'button' && this.type === 'submit' && form) form.requestSubmit()
    if (go && this.tag === 'a' && this.attrs.href) this.page.visits.push(this.attrs.href)
  }
  requestSubmit() {
    if (this.dispatchEvent(new Ev('submit', { bubbles: true }))) {
      this.page.visits.push(`?${this.querySelectorAll('input').filter((i) => i.attrs.name).map((i) => `${i.attrs.name}=${i.value}`).join('&')}`)
    }
  }
}

export class Page {
  /** Code của onerror đang chờ chạy. */
  later: string[] = []
  /** Những địa chỉ mà trang bị chuyển tới. */
  visits: string[] = []
  body: El
  constructor(html: string) {
    this.body = new El('body', {}, this)
    this.parse(html, this.body)
  }
  parse(html: string, into: El) {
    let at = into
    for (const m of html.matchAll(/<\/([a-z0-9]+)>|<([a-z0-9]+)((?:\s+[\w-]+(?:=(?:"[^"]*"|[^\s>]+))?)*)\s*>|[^<]+|</gi)) {
      if (m[1]) { if (at.closest(m[1]) && at !== into) at = at.closest(m[1])!.parentElement! }
      else if (m[2]) {
        const attrs: Record<string, string> = {}
        for (const a of (m[3] ?? '').matchAll(/([\w-]+)(?:=(?:"([^"]*)"|([^\s>]+)))?/g)) attrs[a[1]!] = decode(a[2] ?? a[3] ?? '')
        const el = new El(m[2].toLowerCase(), attrs, this)
        at.append(el)
        if (!VOID.has(el.tag)) at = el
      } else if (m[0].trim()) at.append(decode(m[0]))
    }
  }
  querySelector(s: string) { return s === 'body' ? this.body : this.body.querySelector(s) }
  querySelectorAll(s: string) { return this.body.querySelectorAll(s) }
  getElementById(id: string) { return this.querySelector(`#${id}`) }
  createElement(tag: string) { return new El(tag, {}, this) }
}

export interface Ran { out: string[]; page: Page; error: Error | null }

/** Dòng bắt đầu bằng < là HTML của trang, còn lại là JavaScript. Chạy nguyên văn. */
export function run(code: string[], scope: Record<string, unknown> = {}): Ran {
  const isHtml = (l: string) => /^\s*<[a-z/]/.test(l)
  const page = new Page(code.filter(isHtml).join(''))
  const out: string[] = []
  const all = {
    document: page,
    Event: Ev,
    alert: (x: unknown) => void out.push(`alert ${String(x)}`),
    console: { log: (...xs: unknown[]) => void out.push(format(...xs)) },
    ...scope,
  }
  const exec = (js: string) => new Function(...Object.keys(all), js)(...Object.values(all))
  let error: Error | null = null
  try {
    exec(code.filter((l) => !isHtml(l)).join('\n'))
  } catch (e) {
    error = e as Error
    out.push(error.name)
  }
  for (const js of page.later) exec(js)
  return { out, page, error }
}
export const printed = (code: string[]) => run(code).out.join(', ')

export const questionsOf = (level: Level) => [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]

const picks = (xs: string[], n: number): string[][] =>
  n === 0 ? [[]] : xs.flatMap((x, i) => picks([...xs.slice(0, i), ...xs.slice(i + 1)], n - 1).map((p) => [x, ...p]))

/** Chạy mọi câu trace, spot, forge của màn. `spots`: bản sai in gì, bản sửa in gì. `forged`: ghép đúng thì in gì. */
export function runLevel(level: Level, spots: Record<string, [string, string]>, forged: Record<string, string>, say: (code: string[], id: string) => string = printed, trace: (code: string[]) => string = printed) {
  const ofKind = <K extends QuestionKind>(kind: K) => questionsOf(level).filter((q): q is QuestionOf<K> => q.kind === kind)
  test.each(ofKind('trace').map((q) => [q.id, q] as const))('%s in đúng như đáp án', (_id, q) => {
    expect(trace(q.code!) || 'Không in gì').toBe(q.answer)
  })
  test.each(ofKind('spot').map((q) => [q.id, q] as const))('%s bản sai hỏng, bản sửa đúng', (id, q) => {
    expect([say(q.code, id), say(q.fixedCode, id)]).toEqual(spots[id])
  })
  test.each(ofKind('forge').map((q) => [q.id, q] as const))('%s chỉ đúng những cách ghép đã khai', (id, q) => {
    const slots = q.template.join('\n').split('▢').length - 1
    const good = picks(q.tokens, slots).filter((p) => {
      let i = 0
      return say(q.template.map((l) => l.replaceAll('▢', () => p[i++]!)), id) === forged[id]
    })
    expect(good).toEqual(expect.arrayContaining(q.accepts))
    expect(good.length).toBe(q.accepts.length)
  })
}
