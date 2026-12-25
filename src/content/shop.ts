import type { ItemId, RelicId } from '../engine/battle'

/** Đồ trong Tiệm Tự Tin. Chỉ đổi vẻ ngoài và chút nhịp trận; không món nào trả lời thay người chơi. */
export type WearSlot = 'suit' | 'cloak' | 'scarf' | 'stamp' | 'bolt'
export interface Wear {
  id: string
  slot: WearSlot
  name: string
  say: string
  price: number
  /** Bộ lọc màu phủ lên ảnh dựng sẵn, giữ nguyên nếp vải và bóng đổ. */
  filter: string
  /** Riêng tia đòn: màu của hạt và vòng sáng. */
  color?: number
  /** Bộ dựng 3D riêng: tên thư mục ảnh `arena/art/suit-<art>`. */
  art?: string
  /** Hào quang bay quanh người trong trận. */
  aura?: Aura
  /** Mặc vào thì mọi khoản thưởng tăng thêm bấy nhiêu phần trăm. */
  bonus: number
}
export interface Aura { kind: 'embers' | 'glyphs' | 'stars' | 'petals' | 'bubbles'; colors: readonly number[]; rate: number }

export const SLOTS: Record<WearSlot, string> = { suit: 'Trọn bộ', cloak: 'Áo choàng', scarf: 'Khăn', stamp: 'Con dấu', bolt: 'Tia đòn' }
const MINT = 0x3cf2b0

/** Món nhỏ thì cứ 100 xu được thêm 1%. */
const small = (w: Omit<Wear, 'bonus'>): Wear => ({ ...w, bonus: Math.round(w.price / 100) })
const suit = (art: string, name: string, say: string, price: number, bonus: number, aura?: Aura): Wear => ({ id: `suit-${art}`, slot: 'suit', name, say, price, bonus, filter: 'none', art, ...(aura ? { aura } : {}) })

/** Càng đắt càng lời: bộ đắt tăng phần thưởng nhanh hơn, nhưng phải cày lâu mới gỡ lại vốn. */
const suits: readonly Wear[] = [
  { id: 'suit-0', slot: 'suit', name: 'Áo Choàng Review', say: 'Bộ đồ đi làm hằng ngày. Đổi màu từng món được.', price: 0, bonus: 0, filter: 'none' },
  suit('intern', 'Thực Tập Sinh', 'Hoodie, thẻ đeo cổ, tai nghe. Sẵn sàng pha cà phê cho cả nhóm.', 400, 12),
  suit('linter', 'Kỵ Sĩ Linter', 'Giáp thép không lọt một dấu chấm phẩy.', 900, 22, { kind: 'embers', colors: [0x9fc6ff, 0xe8f2ff], rate: 5 }),
  suit('regex', 'Pháp Sư Regex', 'Niệm một câu, cả file tự đổi. Không ai hiểu câu đó, kể cả pháp sư.', 1800, 34, { kind: 'glyphs', colors: [0xffc857, 0xc79bff], rate: 6 }),
  suit('ninja', 'Ninja Refactor', 'Dọn code trong đêm. Sáng ra test vẫn xanh.', 3000, 48, { kind: 'petals', colors: [0xff4d6d, 0xffb3c1], rate: 8 }),
  suit('cloud', 'Phi Hành Gia Cloud', 'Deploy từ quỹ đạo. Trễ mạng một chút, đẹp thì khỏi bàn.', 4500, 64, { kind: 'bubbles', colors: [0x6fa8ff, 0x4fe3d0, 0xffffff], rate: 10 }),
  suit('dragon', 'Rồng Production', 'Thở ra lửa, sửa lỗi lúc 3 giờ sáng, không cần rollback.', 7000, 82, { kind: 'embers', colors: [0xff7a24, 0xffc857, 0xff4d6d], rate: 14 }),
  suit('lgtm', 'Thần LGTM', 'Người gật đầu một cái là cả thế giới merge.', 10000, 100, { kind: 'stars', colors: [0xfff3c4, 0xffc857, 0xffffff], rate: 18 }),
]

const pieces: readonly Omit<Wear, 'bonus'>[] = [
  { id: 'cloak-0', slot: 'cloak', name: 'Áo Mặc Định', say: 'Chưa ghi gì vào CSS thì trình duyệt cho mặc áo này.', price: 0, filter: 'none' },
  { id: 'cloak-dark', slot: 'cloak', name: 'Áo Dark Mode', say: 'Đỡ chói mắt. Bug vẫn thấy bạn như thường.', price: 150, filter: 'saturate(.15) brightness(.62)' },
  { id: 'cloak-light', slot: 'cloak', name: 'Áo Light Mode', say: 'Mặc lúc 2 giờ sáng là cả phòng thức dậy.', price: 150, filter: 'saturate(.2) brightness(2.1)' },
  { id: 'cloak-link', slot: 'cloak', name: 'Áo Link Chưa Bấm', say: 'Xanh dương, có gạch chân ở gấu áo.', price: 200, filter: 'hue-rotate(62deg) saturate(1.35) brightness(1.1)' },
  { id: 'cloak-visited', slot: 'cloak', name: 'Áo Link Đã Bấm', say: 'Tím. Ai nhìn cũng biết bạn từng tới đó.', price: 200, filter: 'hue-rotate(112deg) saturate(1.2) brightness(1.1)' },
  { id: 'cloak-500', slot: 'cloak', name: 'Áo 500', say: 'Đỏ rực. Lỗi của server, không phải lỗi của bạn.', price: 300, filter: 'hue-rotate(196deg) saturate(1.7) brightness(1.05)' },
  { id: 'cloak-warn', slot: 'cloak', name: 'Áo Cảnh Báo', say: 'Vàng cam. Console kêu hoài mà chẳng ai đọc.', price: 300, filter: 'hue-rotate(238deg) saturate(1.9) brightness(1.45)' },
  { id: 'cloak-important', slot: 'cloak', name: 'Áo !important', say: 'Hồng chói. Đè lên mọi cái áo khác.', price: 600, filter: 'hue-rotate(160deg) saturate(1.9) brightness(1.35)' },
  { id: 'scarf-0', slot: 'scarf', name: 'Khăn Cam', say: 'Khăn đi làm ngày đầu.', price: 0, filter: 'none' },
  { id: 'scarf-commit', slot: 'scarf', name: 'Khăn Xanh Contribution', say: 'Ngày nào cũng một ô xanh.', price: 120, filter: 'hue-rotate(95deg) saturate(1.1)' },
  { id: 'scarf-cyan', slot: 'scarf', name: 'Khăn React', say: 'Vẽ lại mỗi khi gió đổi.', price: 180, filter: 'hue-rotate(160deg) saturate(1.2) brightness(1.15)' },
  { id: 'scarf-rose', slot: 'scarf', name: 'Khăn Diff Đỏ', say: 'Mỗi sợi là một dòng vừa bị xoá.', price: 180, filter: 'hue-rotate(-32deg) saturate(1.4)' },
  { id: 'scarf-ink', slot: 'scarf', name: 'Khăn Terminal', say: 'Đen tuyền, có con trỏ nhấp nháy ở cuối.', price: 240, filter: 'saturate(0) brightness(.5)' },
  { id: 'stamp-0', slot: 'stamp', name: 'Dấu LGTM', say: 'Trông ổn đấy. Nhưng đọc kỹ chưa?', price: 0, filter: 'none' },
  { id: 'stamp-changes', slot: 'stamp', name: 'Dấu Đòi Sửa', say: 'Đỏ. Trả bài về cho sửa thêm một vòng.', price: 200, filter: 'hue-rotate(205deg) saturate(1.5)' },
  { id: 'stamp-gold', slot: 'stamp', name: 'Dấu Vàng', say: 'Đóng một cái là cả nhóm vỗ tay.', price: 400, filter: 'hue-rotate(-105deg) saturate(1.7) brightness(1.25)' },
  { id: 'stamp-ice', slot: 'stamp', name: 'Dấu Đóng Băng', say: 'Freeze code trước giờ nộp bài.', price: 300, filter: 'hue-rotate(52deg) saturate(1.1) brightness(1.2)' },
  { id: 'bolt-0', slot: 'bolt', name: 'Tia Test Xanh', say: 'Màu của npm test chạy qua hết.', price: 0, filter: 'none', color: MINT },
  { id: 'bolt-type', slot: 'bolt', name: 'Tia TypeScript', say: 'Xanh dương. Báo sai từ trước khi bắn.', price: 150, filter: 'none', color: 0x5aa6ff },
  { id: 'bolt-pink', slot: 'bolt', name: 'Tia Neon', say: 'Đẹp là một yêu cầu, không phải phần làm thêm.', price: 200, filter: 'none', color: 0xff7bd5 },
  { id: 'bolt-violet', slot: 'bolt', name: 'Tia Regex', say: 'Bắn trúng mà không ai hiểu vì sao trúng.', price: 200, filter: 'none', color: 0xb18cff },
  { id: 'bolt-white', slot: 'bolt', name: 'Tia 200 OK', say: 'Trắng tinh. Mọi thứ đều ổn.', price: 300, filter: 'none', color: 0xf2f6ff },
]

export const wears: readonly Wear[] = [...suits, ...pieces.map(small)]
export const bonusOf = (worn: Worn | undefined) => Object.values(worn ?? {}).reduce((n, id) => n + (wearById.get(id)?.bonus ?? 0), 0)

export const items: readonly { id: ItemId; name: string; say: string; price: number; icon: string }[] = [
  { id: 'linter', name: 'Linter', say: 'Gạch bỏ một đáp án sai, hoặc một mảnh code thừa.', price: 40, icon: 'M4 17L10 7L14 14L17 9L20 17M4 20H20' },
  { id: 'coffee', name: 'Cà phê', say: 'Thêm 12 giây cho câu đang hỏi.', price: 40, icon: 'M5 9H16V15A4 4 0 0 1 12 19H9A4 4 0 0 1 5 15ZM16 10H18A2 2 0 0 1 18 14H16M8 6V4M12 6V4' },
  { id: 'rollback', name: 'Rollback', say: 'Hết tim thì tự quay lại với 2 tim. Một lần thôi.', price: 80, icon: 'M5 12A7 7 0 1 1 8 17.7M5 19V13H11' },
]
export const BAG_SIZE = 2

/** Di vật rơi ra khi hạ trùm. Tác dụng của món nào khớp với bài học của thế giới đó. */
export const relics: readonly { id: RelicId; boss: string; name: string; does: string; why: string; icon: string }[] = [
  { id: 'abort', boss: '06-07', name: 'AbortController', does: 'Một lần mỗi trận: huỷ câu đang hỏi, đổi sang câu khác.', why: 'Huỷ request thì không phải là lỗi, nên không mất gì.', icon: 'M12 3A9 9 0 1 1 11.9 3ZM8.5 8.5L15.5 15.5M15.5 8.5L8.5 15.5' },
  { id: 'submit-lock', boss: '07-05', name: 'Khoá Nút Gửi', does: 'Hai câu sai liền nhau chỉ mất một tim.', why: 'Bấm đúp thì cũng chỉ gửi một đơn.', icon: 'M7 11V8A5 5 0 0 1 17 8V11M5 11H19V20H5ZM12 14V17' },
  { id: 'red-green', boss: '10-05', name: 'Đỏ Rồi Xanh', does: 'Đúng lại một câu từng sai trong trận thì chắc chắn chí mạng.', why: 'Test phải thấy đỏ trước, rồi xanh mới đáng tin.', icon: 'M4 12L9 17L20 6M4 6L8 10M8 6L4 10' },
  { id: 'commit', boss: '11-10', name: 'COMMIT', does: 'Thua thì vào lại đúng pha đang dở.', why: 'Phần đã COMMIT thì mất điện cũng còn.', icon: 'M3 12H8M16 12H21M12 8A4 4 0 1 1 11.9 8Z' },
  { id: 'idempotency-key', boss: '14-04', name: 'Idempotency Key', does: 'Sai lại đúng câu đã sai trong trận thì không mất tim lần nữa.', why: 'Cùng một mã thì chỉ tính một lần.', icon: 'M8 8A4 4 0 1 1 7.9 16A4 4 0 0 1 8 8ZM12 12H21V16M17 12V15' },
  { id: 'recheck', boss: '15-06', name: '“Để em kiểm tra lại”', does: 'Mỗi pha một lần: xem thẻ gợi ý mà vẫn được chí mạng.', why: 'Chưa chắc thì đi kiểm, đừng đoán bừa.', icon: 'M10 4A6 6 0 1 1 9.9 4ZM15 15L21 21M7.5 10L9.5 12L13 8' },
]
export const RELIC_SLOTS = 1

export const wearById = new Map(wears.map((w) => [w.id, w]))
export type Worn = Partial<Record<WearSlot, string>>
export const lookOf = (worn: Worn | undefined) => {
  const at = (slot: WearSlot) => wearById.get(worn?.[slot] ?? `${slot}-0`) ?? wearById.get(`${slot}-0`)!
  const s = at('suit')
  return { suit: s.art ?? null, aura: s.aura ?? null, cloak: at('cloak').filter, scarf: at('scarf').filter, stamp: at('stamp').filter, bolt: at('bolt').color ?? MINT }
}
export type Look = ReturnType<typeof lookOf>
