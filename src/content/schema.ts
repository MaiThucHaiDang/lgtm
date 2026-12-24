import { z } from 'zod'
import { words } from '../engine/reading'

const text = (max: number) =>
  z.string().min(1).refine((s) => words(s) <= max, { error: `quá ${max} từ` })

export const CODE_MAX_LINES = 12
export const CODE_MAX_COLS = 38

const code = z
  .array(z.string().max(CODE_MAX_COLS, `dòng code dài quá ${CODE_MAX_COLS} ký tự`))
  .min(1)
  .max(CODE_MAX_LINES)

const option = z.string().min(1).max(60)

export const conceptSchema = z.strictObject({
  id: z.string().regex(/^[a-z]+\.[a-z0-9-]+$/),
  title: text(12),
  /** Ví dụ đời thường, một học sinh lớp 5 đọc là hiểu. */
  like: text(45),
  what: text(40),
  why: text(40),
  smell: text(40),
  test: text(40),
  art: z.string(),
  /** Màn dạy khái niệm này, theo docs/02-CURRICULUM.md. Có thể là màn chưa xây. */
  taughtIn: z.string().regex(/^\d{2}-\d{2}$/),
  needs: z.array(z.string()),
  source: z.array(z.string()).min(1),
})

/** Đồ vật và nhân vật vẽ sẵn cho tranh, trong khung 320 × 180. Vật đứng thì (x, y) là chân, vật bay thì là tâm. */
export const PROPS = [
  'minh', 'ha', 'tung', 'guard', 'tutin', 'server', 'robot', 'leech', 'bug', 'dino', 'phone', 'letter', 'reply', 'band', 'book', 'paper',
  'capsule', 'gate', 'station', 'belt', 'net', 'bomb', 'ball', 'tray', 'envelope', 'wall', 'bubble', 'sign', 'big', 'check', 'cross', 'arrow',
] as const
export const PLACES = ['pitch', 'gate', 'factory', 'vault'] as const

const picture = z.strictObject({
  place: z.enum(PLACES),
  props: z
    .array(
      z.strictObject({
        is: z.enum(PROPS),
        x: z.number().min(0).max(320),
        y: z.number().min(0).max(180),
        size: z.number().min(0.3).max(2.5).optional(),
        text: z.string().max(42).optional(),
        move: z.enum(['bob', 'shake', 'pulse', 'drop', 'spin', 'walk', 'hop']).optional(),
        /** Đi từ (x, y) tới đây rồi lặp lại. */
        to: z.tuple([z.number(), z.number()]).optional(),
        color: z.enum(['good', 'bad', 'gold', 'blue']).optional(),
      }),
    )
    .min(1)
    .max(10),
})

const common = {
  id: z.string(),
  prompt: text(30),
  code: code.optional(),
  needs: z.array(z.string()).min(1),
  hint: text(25),
  explain: text(35),
  whyWrong: z.record(z.string(), text(35)),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  source: z.array(z.string()).min(1),
  verified: z.enum(['run', 'slide']),
  /** Boss đang định làm gì: hiện trên đấu trường trong lúc đòn bay tới. Tối đa 5 từ. */
  intent: text(5).optional(),
  /** Kể lại tình huống bằng lời đời thường, không thuật ngữ. Hiện trong gợi ý và khi trả lời sai. */
  plain: text(40).optional(),
  pic: picture.optional(),
}

const parry = z.strictObject({
  ...common,
  kind: z.literal('parry'),
  options: z.array(option).min(2).max(4),
  answer: option,
})

const spot = z.strictObject({
  ...common,
  kind: z.literal('spot'),
  code,
  answerLines: z.array(z.number().int().min(1)).min(1),
  /** Cách sửa, hiện sau khi trả lời. */
  fix: z.string().max(76),
  /** Bản đúng đầy đủ, để test chạy thật và để đối chiếu với bản sai. */
  fixedCode: code,
})

const forge = z.strictObject({
  ...common,
  kind: z.literal('forge'),
  /** Mỗi ▢ là một chỗ trống. */
  template: code,
  tokens: z.array(z.string().max(26)).min(2).max(6),
  accepts: z.array(z.array(z.string())).min(1),
})

/** Một mắt xích của app Express. Engine chạy request qua đúng như Express 5 làm. */
const pipeActs = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('log') }),
  z.strictObject({ type: z.literal('json') }),
  z.strictObject({ type: z.literal('guard'), path: z.string() }),
  z.strictObject({
    type: z.literal('route'),
    method: z.enum(['GET', 'POST', 'PATCH', 'DELETE']),
    path: z.string(),
    needsBody: z.boolean().optional(),
    status: z.number().int(),
  }),
  z.strictObject({ type: z.literal('notFound') }),
  z.strictObject({ type: z.literal('error') }),
])

const pipeItem = z.strictObject({
  id: z.string(),
  tag: z.string().max(9),
  code: z.string().max(38),
  /** Tên trạm bằng lời đời thường, cho phần Học rồi đánh. */
  say: z.string().max(30).optional(),
  acts: pipeActs,
})

const pipeRequest = z.strictObject({
  label: z.string().max(40),
  /** Cách nói đời thường của request này. */
  say: z.string().max(40).optional(),
  method: z.enum(['GET', 'POST', 'PATCH', 'DELETE']),
  path: z.string(),
  body: z.enum(['none', 'ok', 'broken']).optional(),
  token: z.boolean().optional(),
  /** Database sập đúng lúc handler chạy: route khớp sẽ ném lỗi. */
  crash: z.boolean().optional(),
  /** Đúng thì phải trả mã này, và luôn là JSON. */
  expect: z.number().int(),
})

const order = z.strictObject({
  ...common,
  kind: z.literal('order'),
  items: z
    .array(pipeItem)
    .min(2)
    .max(5),
  validOrders: z.array(z.array(z.string())).min(1),
  simulate: z.array(pipeRequest).min(1).max(5),
})

const trace = z.strictObject({
  ...common,
  kind: z.literal('trace'),
  options: z.array(option).min(2).max(4),
  answer: option,
  /** Kết quả thật khi chạy, hiện ra sau khi đoán. */
  reveal: z.array(z.string().max(CODE_MAX_COLS)).min(1).max(6),
})

const oralPart = z.strictObject({ ok: z.string().max(76), no: z.array(z.string().max(76)).length(2) })

const oral = z.strictObject({
  ...common,
  kind: z.literal('oral'),
  line: z.string().max(76),
  parts: z.strictObject({ what: oralPart, why: oralPart, test: oralPart }),
})

export const questionSchema = z.discriminatedUnion('kind', [parry, spot, forge, order, trace, oral])

/** Một chương của phần Học rồi đánh: vài tranh truyện, rồi đánh ngay vài câu dễ. */
export const chapterSchema = z.strictObject({
  title: text(8),
  scenes: z
    .array(
      z.strictObject({
        text: text(45),
        pic: picture,
        /** Code thật kèm lời đọc từng dòng, chỉ dùng sau khi ý đã rõ. */
        code: z.array(z.strictObject({ line: z.string().max(CODE_MAX_COLS), say: text(14) })).max(6).optional(),
      }),
    )
    .min(1)
    .max(4),
  questions: z.array(questionSchema).min(2).max(8),
  /** Chương nối ví dụ đời thường với code thật, học ngay trước khi đánh. */
  bridge: z.literal(true).optional(),
  /** Mỗi lượt bốc ngẫu nhiên bấy nhiêu câu. Không ghi thì hỏi hết, đúng thứ tự soạn. */
  ask: z.number().int().min(2).max(5).optional(),
})

export const levelSchema = z.strictObject({
  id: z.string().regex(/^\d{2}-\d{2}$/),
  world: z.string().regex(/^w\d{2}$/),
  title: z.string().max(24),
  isWorldBoss: z.boolean(),
  boss: z.strictObject({
    rig: z.enum(['sphinx', 'centipede', 'leech', 'merchant', 'knight', 'keymaster', 'octopus', 'squatter', 'forger', 'thief', 'counter', 'courier', 'echo', 'clock', 'mimic', 'ice', 'judge', 'scribe', 'king', 'lamp', 'ghost', 'tailor', 'bat']),
    intro: text(20),
    sabotage: text(20),
    taunts: z.array(text(12)).min(3),
    defeat: text(16),
  }),
  teaches: z.array(z.string()).min(1).max(3),
  briefing: z
    .array(
      z.strictObject({
        text: text(40),
        demo: z.discriminatedUnion('type', [
          z.strictObject({
            type: z.literal('gate'),
            ask: z.string(),
            cards: z.array(z.strictObject({ label: z.string(), out: z.string(), ok: z.boolean(), note: text(20) })).min(2),
          }),
          z.strictObject({
            type: z.literal('compare'),
            a: z.strictObject({ label: z.string(), rows: z.array(z.string()) }),
            b: z.strictObject({ label: z.string(), rows: z.array(z.string()) }),
            ask: z.string(),
            note: text(24),
          }),
          z.strictObject({
            type: z.literal('pipeline'),
            ask: z.string(),
            /** Thứ tự ban đầu; chạm hai hộp để đổi chỗ rồi bắn request. */
            items: z.array(pipeItem).min(2).max(4),
            request: pipeRequest,
            note: text(24),
          }),
          z.strictObject({
            type: z.literal('sql'),
            ask: z.string(),
            /** {q} trong template được thay bằng chữ người chơi chọn. */
            template: z.array(z.string().max(CODE_MAX_COLS)),
            safe: z.boolean(),
            inputs: z.array(z.strictObject({ label: z.string(), value: z.string(), out: z.string(), ok: z.boolean() })).min(2),
          }),
        ]),
      }),
    )
    .min(1)
    .max(3),
  /** Dạy từ con số 0 bằng tranh và ví dụ đời thường, dành cho người chưa học gì. */
  school: z.array(chapterSchema).min(4).max(8),
  /** Dư câu so với số lính và số máu, để mỗi trận bốc một bộ khác. */
  minions: z.array(questionSchema).min(7),
  phases: z
    .array(
      z.strictObject({
        hp: z.number().int().min(2).max(6),
        gimmick: z.string(),
        title: text(8),
        pool: z.array(questionSchema).min(3),
      }),
    )
    .min(2)
    .max(3),
  overdrive: z.array(z.string().max(60)).min(2),
  victory: text(20),
})

export const worldSchema = z.strictObject({
  id: z.string().regex(/^w\d{2}$/),
  title: z.string(),
  subtitle: z.string(),
  /** Tên chủ đề theo môn học, hiện ở trang Tiến độ. */
  topic: z.string(),
  scene: z.enum(['castle', 'reactor', 'cavern']),
  /** Hai màu nhấn riêng của thế giới. */
  accent: z.tuple([z.string(), z.string()]),
})

export type Concept = z.infer<typeof conceptSchema>
export type Question = z.infer<typeof questionSchema>
export type QuestionKind = Question['kind']
export type QuestionOf<K extends QuestionKind> = Extract<Question, { kind: K }>
export type PipeItem = z.infer<typeof pipeItem>
export type PipeRequest = z.infer<typeof pipeRequest>
export type Level = z.infer<typeof levelSchema>
export type BriefingCard = Level['briefing'][number]
export type Chapter = z.infer<typeof chapterSchema>
export type Picture = z.infer<typeof picture>
export type PropName = (typeof PROPS)[number]
export type World = z.infer<typeof worldSchema>
