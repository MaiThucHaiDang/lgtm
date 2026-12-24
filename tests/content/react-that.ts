import { transformSync } from 'esbuild'
import * as React from 'react'
import type { ReactNode } from 'react'
import type { Level, Question, QuestionKind, QuestionOf } from '../../src/content/schema'

// React thật chạy trên một DOM tí hon: vừa đủ node, chữ và thuộc tính để react-dom/client vẽ được.
class Node_ {
  parentNode: Node_ | null = null
  childNodes: Node_[] = []
  nodeValue: string | null = null
  constructor(public nodeType: number, public nodeName: string, public ownerDocument: unknown) {}
  get firstChild(): Node_ | null { return this.childNodes[0] ?? null }
  get lastChild(): Node_ | null { return this.childNodes.at(-1) ?? null }
  get nextSibling(): Node_ | null { const p = this.parentNode; return p ? (p.childNodes[p.childNodes.indexOf(this) + 1] ?? null) : null }
  removeChild(c: Node_) { this.childNodes = this.childNodes.filter((x) => x !== c); c.parentNode = null; return c }
  insertBefore(c: Node_, ref: Node_ | null) {
    c.parentNode?.removeChild(c)
    const i = ref ? this.childNodes.indexOf(ref) : this.childNodes.length
    this.childNodes.splice(i, 0, c)
    c.parentNode = this
    return c
  }
  appendChild(c: Node_) { return this.insertBefore(c, null) }
  get textContent(): string { return this.nodeType === 3 ? (this.nodeValue ?? '') : this.childNodes.map((c) => c.textContent).join('') }
  set textContent(t: string) {
    for (const c of this.childNodes) this.removeChild(c)
    if (t) this.appendChild(doc.createTextNode(t))
  }
  addEventListener() {}
  removeEventListener() {}
}
export class El extends Node_ {
  attrs: Record<string, string> = {}
  style = {}
  namespaceURI = 'http://www.w3.org/1999/xhtml'
  value = ''
  tagName: string
  constructor(tag: string) { super(1, tag.toUpperCase(), doc); this.tagName = tag.toUpperCase() }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v) }
  removeAttribute(k: string) { delete this.attrs[k] }
  getAttribute(k: string) { return this.attrs[k] ?? null }
  hasAttribute(k: string) { return k in this.attrs }
  set innerHTML(html: string) { this.textContent = ''; this.attrs['data-html'] = html }
  /** Props React đang gắn cho node này, để bấm hay gõ mà không cần sự kiện thật. */
  get props(): Record<string, (e: unknown) => void> {
    const k = Object.keys(this).find((x) => x.startsWith('__reactProps$'))
    return k ? (this as unknown as Record<string, Record<string, (e: unknown) => void>>)[k]! : {}
  }
}
const doc = {
  nodeType: 9, nodeName: '#document', activeElement: null, defaultView: null as unknown,
  createElement: (t: string) => new El(t),
  createElementNS: (_: string, t: string) => new El(t),
  createTextNode: (t: string) => { const n = new Node_(3, '#text', doc); n.nodeValue = t; return n },
  addEventListener() {}, removeEventListener() {},
}
const win = { document: doc, addEventListener() {}, removeEventListener() {}, HTMLIFrameElement: function () {}, event: undefined }
doc.defaultView = win
Object.assign(globalThis, { window: win, document: doc, IS_REACT_ACT_ENVIRONMENT: true })
const { createRoot } = await import('react-dom/client')

/** Chạy nguyên văn code trong đề; JSX được dịch như lúc build. Trả về giá trị của `out`. */
export function run<T = unknown>(code: string[], scope: Record<string, unknown> = {}, out = 'undefined'): T {
  const src = code.join('\n').replace(/^export default /gm, '')
  const js = transformSync(`${src}\nreturn_(${out})`, { loader: 'jsx', jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment' }).code
  let got: unknown
  const names: Record<string, unknown> = {
    React, useState: React.useState, useEffect: React.useEffect, useRef: React.useRef, useMemo: React.useMemo,
    formatVnd, ...scope, return_: (x: unknown) => { got = x },
  }
  // Tên nào đề tự khai báo thì không đưa vào từ ngoài.
  const own = new Set([...src.matchAll(/^(?:async )?(?:function|const|let) (\w+)/gm)].map((m) => m[1]!))
  const keys = Object.keys(names).filter((k) => !own.has(k))
  new Function(...keys, js)(...keys.map((k) => names[k]))
  return got as T
}
export const formatVnd = (n: number) => `${String(n).replace(/\B(?=(\d{3})+$)/g, '.')} đ`

const walk = (n: Node_): El[] => n.childNodes.flatMap((c) => (c instanceof El ? [c, ...walk(c)] : []))

/** Vẽ cây lên trang và cho bấm, gõ như người dùng. */
export async function mount(node: ReactNode, opts: { strict?: boolean } = {}) {
  const box = new El('div')
  const warnings: string[] = []
  const errors: string[] = []
  const said = console.error
  const quiet = async (f: () => void | Promise<void>) => {
    console.error = (...a: unknown[]) => void warnings.push(a.map(String).join(' '))
    try { await React.act(async () => { await f() }) } finally { console.error = said }
  }
  const root = createRoot(box as unknown as Element)
  // Lỗi lúc vẽ thì gom vào errors, như trang trắng thật; lỗi lúc bấm thì ném ra ngoài.
  const draw = async (n: ReactNode) => {
    try { await quiet(() => root.render(opts.strict ? React.createElement(React.StrictMode, null, n) : n)) } catch (e) { errors.push((e as Error).message) }
  }
  await draw(node)
  const all = (tag: string) => walk(box).filter((e) => e.tagName === tag.toUpperCase())
  return {
    box, warnings, errors, all, draw,
    text: () => box.textContent,
    texts: (tag: string) => all(tag).map((e) => e.textContent),
    /** Bấm nút thứ `i` có chữ này. */
    click: (label: string, i = 0) => quiet(() => {
      const b = walk(box).filter((e) => e.props.onClick && e.textContent === label)[i]
      if (!b) throw new Error(`không có nút «${label}»`)
      b.props.onClick!({ preventDefault() {}, target: b })
    }),
    type: (value: string, i = 0) => quiet(() => {
      const e = all('input')[i]!
      e.value = value
      e.props.onChange!({ target: e })
    }),
    wait: (ms: number) => quiet(() => new Promise<void>((r) => { setTimeout(r, ms) })),
    unmount: () => quiet(() => root.unmount()),
  }
}
export const h = React.createElement

/** Tìm câu theo id và lắp mảnh vào câu rèn, cho các màn React. */
export function finder(level: Level) {
  const list: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
  function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
    const q = list.find((x) => x.id === id)
    if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
    return q as QuestionOf<K>
  }
  const fill = (id: string, tokens?: string[]) => {
    const q = question(id, 'forge')
    const use = tokens ?? q.accepts[0]!
    let i = 0
    return q.template.map((l) => l.replace(/▢/g, () => use[i++]!))
  }
  return { question, fill }
}
