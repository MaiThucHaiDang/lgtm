import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { play } from '../audio'
import { catalog, worldById } from '../content'
import { conceptById } from '../content/concepts'
import { Rng } from '../engine/rng'
import { review } from '../engine/srs'
import { coverage, isReadable, repoCards, type SourceFile } from '../engine/repo'
import { gradeOf, pickViva, vivaCards, type Grade, type Said, type VivaCard } from '../engine/viva'
import { daysLeft } from '../save/calendar'
import { TuTin } from './art'
import { Code } from './Code'
import { useStore } from './store'
import { canRecord, useVoiceNote } from './useVoiceNote'
import { Say } from './Words'

const COUNT = 6
/** Nhiệm vụ mỗi ngày: đủ để mở miệng nói, không đủ để ngán. */
const SHORT = 3
const SECONDS = 45
const NOTES: Record<Grade, string> = {
  A: 'Đủ cả ba phần. Thầy gật đầu.',
  B: 'Đúng nó làm gì, còn thiếu một phần. Thêm nốt là lên A.',
  C: 'Mới được một góc. Đọc đáp án thành tiếng một lần đi.',
  D: 'Chưa nói được thì cũng đừng đoán bừa. Đọc đáp án rồi nói lại bằng lời của mình.',
}

/** Phòng vấn đáp: hiện code, người chơi tự nói to, rồi mới xem đáp án mẫu và tự chấm. */
export function Viva({ short = false, onBack, onStudy }: { short?: boolean; onBack: () => void; onStudy: (level: string) => void }) {
  const { save, gain } = useStore()
  const learned = catalog.filter((l) => save.levels[l.id]?.learned || save.levels[l.id]?.wins)
  const [wide, setWide] = useState(learned.length === 0)
  const [list, setList] = useState<VivaCard[] | null>(null)
  const [at, setAt] = useState(0)
  const [phase, setPhase] = useState<'ready' | 'speak' | 'grade' | 'end'>('ready')
  const [left, setLeft] = useState(SECONDS)
  const [said, setSaid] = useState<Said>({ what: false, why: false, test: false })
  const [follow, setFollow] = useState(false)
  const [clue, setClue] = useState(false)
  const note = useVoiceNote()
  /** Code người chơi vừa chọn, chỉ nằm trong bộ nhớ trang này: không lưu, không gửi đi đâu. */
  const [repo, setRepo] = useState<{ cards: VivaCard[]; files: number } | null>(null)
  const [oops, setOops] = useState('')
  const [marks, setMarks] = useState<{ card: VivaCard; grade: Grade }[]>([])

  const [crash, setCrash] = useState<Error | null>(null)
  if (crash) throw crash
  const start = () => void (repo ? Promise.resolve(ask(repo.cards)) : open()).catch(setCrash)
  const ask = (cards: VivaCard[]) => {
    const rng = new Rng(Math.floor(Math.random() * 2 ** 31))
    setList(pickViva(cards, save.cards, Date.now(), short ? SHORT : COUNT, rng))
    setAt(0)
    setMarks([])
    setLeft(SECONDS)
    setPhase('speak')
  }
  const readRepo = async (e: ChangeEvent<HTMLInputElement>) => {
    const all = [...(e.target.files ?? [])].map((f) => ({ f, name: f.webkitRelativePath || f.name })).filter(({ f, name }) => isReadable(name) && f.size < 300_000).slice(0, 400)
    e.target.value = ''
    const files: SourceFile[] = await Promise.all(all.map(async ({ f, name }) => ({ name: name.split('/').slice(-2).join('/'), text: await f.text() })))
    const levels = await Promise.all(catalog.map((l) => l.load()))
    const cards = repoCards(files, conceptById, new Map(levels.flatMap((l) => l.teaches.map((t) => [t, l.id] as const))), new Rng(Math.floor(Math.random() * 2 ** 31)))
    if (cards.length === 0) { play('miss'); setRepo(null); return setOops(files.length === 0 ? 'Không thấy file .js, .jsx, .ts hay .sql nào.' : 'Đọc rồi mà chưa thấy dòng nào thầy hay hỏi. Thử chọn thư mục server hoặc src nha.') }
    play('meter')
    setOops('')
    setRepo({ cards, files: files.length })
  }
  const open = async () => {
    play('swing')
    setList(null)
    setPhase('speak')
    const from = wide ? catalog : learned
    const levels = await Promise.all(from.map((l) => l.load()))
    const rng = new Rng(Math.floor(Math.random() * 2 ** 31))
    setList(pickViva(levels.flatMap((l) => vivaCards(l, conceptById, rng)), save.cards, Date.now(), short ? SHORT : COUNT, rng))
    setAt(0)
    setMarks([])
    setLeft(SECONDS)
  }
  const card = list?.[at]
  const { stop: stopNote, clear: clearNote } = note
  const reveal = useCallback(() => {
    play('hint')
    stopNote()
    setSaid({ what: false, why: false, test: false })
    setFollow(false)
    setClue(false)
    setPhase('grade')
  }, [stopNote])

  useEffect(() => {
    if (phase !== 'speak' || !card) return
    const timer = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [phase, card])

  const next = () => {
    if (!card) return
    clearNote()
    const grade = gradeOf(said)
    play(grade === 'A' || grade === 'B' ? 'parry' : 'drop')
    const good = grade === 'A' || grade === 'B'
    gain({ tally: { oral: 1, ...(good ? { good: 1 } : {}) }, change: (v) => ({ ...v, seen: [...new Set([...v.seen, card.concept])], cards: { ...v.cards, [card.concept]: review(v.cards[card.concept], good, Date.now(), daysLeft(v.examDate, new Date())) } }) })
    setMarks([...marks, { card, grade }])
    setLeft(SECONDS)
    if (at + 1 < list!.length) { setAt(at + 1); setPhase('speak') } else setPhase('end')
  }

  return (
    <main className="codex viva">
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={onBack}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
        <h1>Phòng vấn đáp</h1>
        {list && phase !== 'end' && <span className="count">Câu {at + 1}/{list.length}</span>}
      </header>

      {phase === 'ready' && (
        <section className="viva-card">
          <TuTin mood="think" size={84} />
          <h2>Tự nói to, rồi tự chấm</h2>
          <p>Thầy chỉ vào một đoạn code. Bạn <b>nói thành tiếng</b> ba điều: nó <b>làm gì</b>, <b>vì sao</b> cần, <b>test nào bắt</b> nếu nó sai. Nói xong mới xem đáp án.</p>
          <p className="viva-dim">Đủ ba phần là mức A. Chưa biết thì nói “để em kiểm tra”, đừng đoán bừa.</p>
          <div className="viva-from">
            <button type="button" className="token" aria-pressed={!wide} disabled={learned.length === 0} onClick={() => setWide(false)}>Các màn đã học ({learned.length})</button>
            <button type="button" className="token" aria-pressed={wide} onClick={() => setWide(true)}>Tất cả ({catalog.length})</button>
          </div>
          <button type="button" className="go" onClick={start}>{repo ? 'Hỏi trên code của tôi' : 'Vào phòng'}</button>
          <div className="viva-repo">
            <h3>Thầy mở repo của bạn</h3>
            <p>Chọn code thật của nhóm. Game chỉ vào một dòng rồi hỏi y như thầy. <b>Code được đọc ngay trên máy này</b>, không gửi đi đâu và không lưu lại.</p>
            {repo && <p className="viva-found">Đọc {repo.files} file, thấy <b>{repo.cards.length}</b> dòng đáng hỏi về {coverage(repo.cards, save.cards).total} khái niệm. Bạn đang nhớ {coverage(repo.cards, save.cards).known}.</p>}
            {oops && <p className="viva-oops" role="alert">{oops}</p>}
            <div className="viva-from">
              <label className="token">Chọn thư mục<input type="file" multiple ref={(el) => el?.setAttribute('webkitdirectory', '')} onChange={(e) => void readRepo(e).catch(setCrash)} /></label>
              <label className="token">Chọn từng file<input type="file" multiple accept=".js,.jsx,.mjs,.ts,.tsx,.sql" onChange={(e) => void readRepo(e).catch(setCrash)} /></label>
              {repo && <button type="button" className="token" onClick={() => { play('drop'); setRepo(null) }}>Thôi, hỏi câu của game</button>}
            </div>
          </div>
        </section>
      )}

      {(phase === 'speak' || phase === 'grade') && !card && <p className="loading">Thầy đang mở repo…</p>}
      {(phase === 'speak' || phase === 'grade') && card && (
        <section className="viva-card viva-ask" key={card.id}>
          <small className="where">{card.where ?? worldById(catalog.find((l) => l.id === card.level)!.world).title}</small>
          <h2>{card.ask}</h2>
          {card.code.length > 0 && <Code lines={card.code} first={card.first} marks={card.point ? { [card.point]: 'right' } : {}} />}
          {phase === 'speak' ? (
            <>
              <p className={`viva-clock ${left <= 10 ? 'viva-late' : ''}`}><b>{left}</b><span>{left === 0 ? 'Hết giờ, nhưng cứ nói nốt cho xong.' : 'Nói to lên! Làm gì, vì sao, test nào bắt.'}</span></p>
              {canRecord() && note.state !== 'denied' && (note.state === 'on' ? <p className="viva-rec" role="status"><i aria-hidden />Đang ghi. Nói xong bấm nút dưới là dừng.</p> : <button type="button" className="ghost viva-mic" onClick={() => { play('tap'); void note.start() }}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 3A3 3 0 0 1 15 6V11A3 3 0 0 1 9 11V6A3 3 0 0 1 12 3ZM5 11A7 7 0 0 0 19 11M12 18V21" /></svg><span>Ghi âm để nghe lại<small>Chỉ nằm trong máy, sang câu khác là xoá</small></span></button>)}
              {note.state === 'denied' && <p className="viva-dim">Máy chưa cho dùng micro. Nói chay cũng tốt y vậy!</p>}
              <button type="button" className="go" onClick={reveal}>Nói xong, xem đáp án</button>
              {clue ? (
                <div className="viva-clue">
                  <p><b>Bám vào ba câu mở đầu này:</b></p>
                  <ul><li>“Phần này dùng để…”</li><li>“Không có nó thì…”</li><li>“Em viết test: gửi…, phải nhận…”</li></ul>
                  <p><b>Khi nó sai thì thấy:</b> <Say>{card.follow}</Say></p>
                </div>
              ) : <button type="button" className="link" onClick={() => { play('hint'); setClue(true) }}>“Để em kiểm tra ạ” (xem gợi ý)</button>}
            </>
          ) : (
            <>
              {card.where && <p className="viva-dim">Đây là ý chung của «{conceptById.get(card.concept)!.title}». Nhớ đối chiếu với code của bạn.</p>}
              {note.url && <div className="viva-play"><b>Nghe lại lời bạn</b><audio controls controlsList="nodownload noplaybackrate" src={note.url} /></div>}
              <p className="viva-dim">Phần nào bạn đã nói được, dù khác chữ, thì chạm vào:</p>
              <div className="viva-parts">
                {([['what', 'Làm gì', card.what], ['why', 'Vì sao', card.why], ['test', 'Test nào bắt', card.test]] as const).map(([k, name, text]) => (
                  <button key={k} type="button" aria-pressed={said[k]} onClick={() => { play(said[k] ? 'drop' : 'pick', 4); setSaid({ ...said, [k]: !said[k] }) }}><i aria-hidden>{said[k] ? '✓' : ''}</i><span><b>{name}</b>{text}</span></button>
                ))}
              </div>
              {follow ? <p className="viva-follow"><b>Dấu hiệu khi sai:</b> <Say>{card.follow}</Say></p> : <button type="button" className="link" onClick={() => { play('tap'); setFollow(true) }}>Thầy hỏi tiếp: sai thì nhìn ra bằng dấu hiệu nào?</button>}
              <p className={`viva-grade viva-${gradeOf(said)}`}><b>{gradeOf(said)}</b><span>{NOTES[gradeOf(said)]}</span></p>
              <button type="button" className="go" onClick={next}>{at + 1 < list!.length ? 'Câu tiếp' : 'Xem kết quả'}</button>
            </>
          )}
        </section>
      )}

      {phase === 'end' && (
        <section className="viva-card">
          <h2>Buổi vấn đáp xong rồi</h2>
          <p className="viva-marks">{marks.map((m, i) => <b key={i} className={`viva-${m.grade}`}>{m.grade}</b>)}</p>
          <p>{marks.filter((m) => m.grade === 'A').length} câu mức A trên {marks.length}. {marks.every((m) => m.grade === 'A') ? 'Đi vấn đáp được luôn!' : 'Câu chưa tới A sẽ được hỏi lại trước.'}</p>
          {marks.filter((m) => m.grade !== 'A').map((m) => {
            const level = catalog.find((l) => l.id === m.card.level) ?? catalog[0]!
            return <button key={m.card.id} type="button" className="pair" onClick={() => onStudy(level.id)}><b className={`viva-${m.grade}`}>{m.grade}</b><span>{conceptById.get(m.card.concept)!.title}</span><small>Học lại: {level.title}</small></button>
          })}
          <div className="row row-end"><button type="button" className="ghost" onClick={onBack}>Về phòng chơi</button><button type="button" className="go" onClick={start}>Hỏi tiếp</button></div>
        </section>
      )}
    </main>
  )
}
