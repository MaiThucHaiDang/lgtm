/**
 * Cặp Song Sinh: hai thứ người mới học hay lẫn, đặt cạnh nhau để tập chọn.
 * Phục Kích Đêm tung một cặp ở đầu pha 2 khi người chơi đã học cả hai bên (`src/engine/twins.ts`).
 * Chỉ dùng thứ các màn có dạy; luật viết nằm ở `docs/03`, `tests/content/twins.test.ts` kiểm.
 */
export interface TwinCase {
  /** Tình huống, tối đa 60 ký tự. */
  text: string
  /** Vì sao thuộc bên này, tối đa 16 từ. */
  why: string
  code?: boolean
}
export interface TwinSide {
  /** Khái niệm dạy bên này, id trong `concepts`. */
  concept: string
  /** Tên trên rổ, tối đa 14 ký tự. */
  name: string
  /** Đúng ba tình huống: mỗi trận bốc 5 trên 6, nên bên nào cũng có ít nhất hai gói. */
  cases: TwinCase[]
}
export interface Twin {
  /** Câu hỏi trên đầu, tối đa 16 từ. */
  task: string
  /** Hai bên khác nhau ở đâu, tối đa 32 từ. */
  apart: string
  sides: [TwinSide, TwinSide]
  source: string[]
}

export const twins: readonly Twin[] = [
  {
    task: 'Hỏng rồi! Bên gửi phải sửa (4xx), hay server phải sửa (5xx)?',
    apart: '4xx là request sai, bên gửi phải sửa. 5xx là server hỏng, bên gửi không có lỗi.',
    sides: [
      {
        concept: 'http.status-groups', name: '4xx',
        cases: [
          { text: 'Khách gõ nhầm địa chỉ trang', why: 'Địa chỉ sai do bên gửi: 404.' },
          { text: 'Form gửi lên thiếu số điện thoại', why: 'Request thiếu ô, gửi lại y nguyên vẫn hỏng: 400.' },
          { text: 'Chưa đăng nhập mà mở đơn hàng', why: 'Bên gửi phải đăng nhập trước: 401.' },
        ],
      },
      {
        concept: 'http.whose-turn', name: '5xx',
        cases: [
          { text: 'Code server vỡ vì đọc .ten của undefined', why: 'Request không sai, code server mới sai: 500.' },
          { text: 'Database tắt, server không đọc được bảng', why: 'Khách không sửa được database của mình.' },
          { text: 'Lỗi lạ trong route, rơi vào error handler', why: 'Lỗi không ai ngờ tới là việc của server: 500.' },
        ],
      },
    ],
    source: ['S09 §6'],
  },
  {
    task: 'Câu này tả commit hay tả branch?',
    apart: 'Commit là tấm ảnh chụp cả repo. Branch chỉ là tờ giấy nhớ, chỉ vào một tấm ảnh.',
    sides: [
      {
        concept: 'git.snapshot', name: 'Commit',
        cases: [
          { text: 'Ảnh chụp cả repo tại một lúc', why: 'Commit giữ lại mọi file ở đúng lúc đó.' },
          { text: 'Có mã riêng, tác giả và lời nhắn', why: 'Ba thứ này được ghi trong từng commit.' },
          { text: 'Ghi lại mã của “cha” đứng trước nó', why: 'Nhờ vậy git lần ngược được từng tấm ảnh.' },
        ],
      },
      {
        concept: 'git.branch-pointer', name: 'Branch',
        cases: [
          { text: 'Tự tiến lên khi có ảnh chụp mới', why: 'Con trỏ của nhánh đang đứng dời sang ảnh mới nhất.' },
          { text: 'Đổi tên nó thì các mã ảnh vẫn y nguyên', why: 'Chỉ đổi tên tờ giấy nhớ, không đụng tấm ảnh nào.' },
          { text: 'main', code: true, why: 'main là tên một nhánh, tức là một con trỏ.' },
        ],
      },
    ],
    source: ['§2'],
  },
  {
    task: 'Chuyện này là của npm ci hay của npm install?',
    apart: 'npm ci cài y như cuốn sổ lockfile. npm install thêm được gói mới và được viết lại cuốn sổ.',
    sides: [
      {
        concept: 'npm.lockfile', name: 'npm ci',
        cases: [
          { text: 'Cài đúng từng bản trong lockfile', why: 'npm ci làm y như sổ, không tự tìm bản mới.' },
          { text: 'Không có lockfile thì báo lỗi rồi dừng', why: 'Không có sổ thì npm ci không biết cài gì.' },
          { text: 'Máy CI cài gói trước khi chạy test', why: 'CI phải thử đúng bộ gói cả nhóm đang dùng.' },
        ],
      },
      {
        concept: 'npm.own-package', name: 'npm install',
        cases: [
          { text: 'Thêm một gói mới vào dự án', why: 'npm install tên-gói sẽ thêm gói và ghi vào sổ.' },
          { text: 'Không có lockfile vẫn cài, rồi viết sổ mới', why: 'npm install tự chọn bản hợp rồi ghi lại.' },
          { text: 'Muốn đổi sang bản mới hơn của một gói', why: 'Đổi bản là đổi cả sổ, npm ci không làm việc đó.' },
        ],
      },
    ],
    source: ['§6', 'S02 slide 10'],
  },
  {
    task: 'Chuyện này là của dấu || hay của dấu ??',
    apart: 'Dấu || thay mọi thứ bị coi là “không”, kể cả số 0. Dấu ?? chỉ thay khi thật sự thiếu: null hoặc undefined.',
    sides: [
      {
        concept: 'js.truthy', name: '||',
        cases: [
          { text: 'Bên trái là 0 thì lấy bên phải', why: '0 || 5 ra 5, vì || coi 0 là “không”.' },
          { text: 'Chữ rỗng cũng bị thay', why: 'Chuỗi rỗng bị || coi là “không”.' },
          { text: 'false bên trái cũng bị thay', why: '|| bỏ qua mọi giá trị bị coi là “không”.' },
        ],
      },
      {
        concept: 'js.missing', name: '??',
        cases: [
          { text: 'Khách chọn 0 áo, phải giữ số 0', why: '0 ?? 5 vẫn ra 0. Dùng || thì mất số 0.' },
          { text: 'Chỉ thay khi null hoặc undefined', why: 'Đó đúng là luật của ??, không thay gì khác.' },
          { text: 'Khách tắt thông báo: false phải còn nguyên', why: 'false ?? true vẫn ra false.' },
        ],
      },
    ],
    source: ['§4'],
  },
  {
    task: 'Xếp kiểu này thì dùng flex hay grid cho gọn?',
    apart: 'flex xếp theo một chiều: một hàng hoặc một cột. grid chia hàng và cột cùng lúc.',
    sides: [
      {
        concept: 'css.two-axes', name: 'flex',
        cases: [
          { text: 'Logo bên trái, menu bên phải, chung một hàng', why: 'Chỉ có một hàng, flex là đủ.' },
          { text: 'Icon và chữ nằm cạnh nhau trong nút', why: 'Hai món trên một hàng, canh giữa bằng align-items.' },
          { text: 'Ba nút đứng thành một hàng, cách đều nhau', why: 'Một chiều thôi, flex kèm gap là xong.' },
        ],
      },
      {
        concept: 'css.auto-columns', name: 'grid',
        cases: [
          { text: 'Kệ 12 món, hàng và cột đều thẳng', why: 'Cần thẳng cả hai chiều cùng lúc.' },
          { text: 'Lịch tháng: 7 cột, nhiều hàng', why: 'Ngày phải thẳng theo cả tuần lẫn thứ.' },
          { text: 'repeat(auto-fill, minmax(240px, 1fr))', code: true, why: 'Đây là cách grid tự đếm số cột.' },
        ],
      },
    ],
    source: ['S03 §9', 'S03 §10'],
  },
  {
    task: 'Chuyện này là của textContent hay của innerHTML?',
    apart: 'textContent chỉ hiện đúng từng chữ. innerHTML đọc chữ như HTML, nên code lạ giấu trong đó chạy được.',
    sides: [
      {
        concept: 'xss.text-only', name: 'textContent',
        cases: [
          { text: 'Hiện lời bình luận của khách cho an toàn', why: 'Khách gõ gì cũng chỉ là chữ.' },
          { text: 'Khách gõ <b>hi</b>, trang hiện y như vậy', why: 'Dấu < chỉ là một ký tự, không thành thẻ.' },
          { text: 'Đưa tên món lấy từ API lên trang', why: 'Tên món do người khác viết, chỉ nên hiện thành chữ.' },
        ],
      },
      {
        concept: 'xss.acts-as-page', name: 'innerHTML',
        cases: [
          { text: 'Chuỗi có <img onerror=…> thì code chạy', why: 'Chuỗi thành thẻ img thật, ảnh hỏng thì code chạy.' },
          { text: 'Chữ <b> biến thành chữ đậm', why: 'Chuỗi được đọc như HTML nên thành thẻ thật.' },
          { text: 'Kẻ xấu đọc được phiên đăng nhập của khách', why: 'Code lạ chạy trong trang thì làm được như trang.' },
        ],
      },
    ],
    source: ['S04 §19', 'S05 §8'],
  },
  {
    task: 'Nên await lần lượt, hay chạy cùng lúc bằng Promise.all?',
    apart: 'Việc sau cần kết quả của việc trước thì chờ lần lượt. Không việc nào cần việc nào thì chạy cùng lúc.',
    sides: [
      {
        concept: 'js.await-pauses', name: 'Lần lượt',
        cases: [
          { text: 'Lấy token, rồi dùng token đó xin đơn hàng', why: 'Chưa có token thì chưa xin đơn được.' },
          { text: 'Tạo đơn, rồi dùng số đơn để tạo link trả tiền', why: 'Số đơn chỉ có sau khi tạo xong.' },
          { text: 'Đọc id khách, rồi tìm đơn theo id đó', why: 'Bước hai cần id của bước một.' },
        ],
      },
      {
        concept: 'js.await-together', name: 'Cùng lúc',
        cases: [
          { text: 'Lấy tám món, món nào cũng có sẵn id', why: 'Không món nào phải chờ món khác.' },
          { text: 'Lấy danh sách sân và danh sách tin tức', why: 'Hai danh sách không liên quan tới nhau.' },
          { text: 'Ba request rời nhau, muốn xong sớm', why: 'Chạy cùng lúc chỉ lâu bằng request chậm nhất.' },
        ],
      },
    ],
    source: ['S05 §8', '§4'],
  },
  {
    task: 'Gặp chuyện này, fetch ném lỗi hay vẫn đưa về res?',
    apart: 'Không có thư nào về thì fetch ném lỗi. Có thư về, dù là 404 hay 500, thì vẫn có res và res.ok là false.',
    sides: [
      {
        concept: 'fetch.give-up', name: 'Ném lỗi',
        cases: [
          { text: 'Server đang tắt', why: 'Không ai trả lời nên không có res nào.' },
          { text: 'Quá giờ của AbortSignal.timeout(5000)', why: 'Hết giờ hẹn thì fetch bỏ cuộc và ném lỗi.' },
          { text: 'Điện thoại mất mạng', why: 'Thư không đi được thì không có thư về.' },
        ],
      },
      {
        concept: 'fetch.res-ok', name: 'Vẫn có res',
        cases: [
          { text: 'Server trả 404', why: 'Vẫn là thư về, chỉ là res.ok bằng false.' },
          { text: 'Server trả 500', why: 'Server hỏng nhưng vẫn gửi thư, res.ok là false.' },
          { text: 'Server trả 401 vì thiếu token', why: 'Có thư từ chối, phải tự nhìn res.status.' },
        ],
      },
    ],
    source: ['S05 §5', 'S05 §6'],
  },
  {
    task: 'Trang nên hiện mặt “trống” hay mặt “lỗi”?',
    apart: 'Trống là hỏi được rồi, chỉ là không có gì. Lỗi là chưa hỏi được, nên cần nút Thử lại.',
    sides: [
      {
        concept: 'ui.empty-not-error', name: 'Trống',
        cases: [
          { text: 'Server trả 200 kèm []', why: 'Hỏi được rồi, danh sách không có món nào.' },
          { text: 'Khách mới, chưa đặt đơn nào', why: 'Không có gì hỏng cả, chỉ là chưa có đơn.' },
          { text: 'Tìm chữ xyz, không món nào khớp', why: 'Tìm xong rồi, kết quả là không có món nào.' },
        ],
      },
      {
        concept: 'ui.four-states', name: 'Lỗi',
        cases: [
          { text: 'Server trả 500', why: 'Chưa lấy được danh sách, đừng nói là trống.' },
          { text: 'Mất mạng giữa chừng', why: 'Chưa biết có món nào không, hãy cho thử lại.' },
          { text: 'Chờ quá 5 giây, fetch bỏ cuộc', why: 'Không có câu trả lời thì là lỗi.' },
        ],
      },
    ],
    source: ['S05 §7'],
  },
  {
    task: 'Dấu hiệu này là của SSR hay của CSR?',
    apart: 'SSR: server lắp sẵn HTML đủ chữ rồi mới gửi. CSR: server gửi khung rỗng, trình duyệt tự lắp.',
    sides: [
      {
        concept: 'render.hydration', name: 'SSR',
        cases: [
          { text: 'Tắt JavaScript vẫn đọc được danh sách', why: 'Chữ đã nằm sẵn trong HTML server gửi.' },
          { text: 'View source thấy đủ tên các món', why: 'View source cho xem đúng HTML server đã gửi.' },
          { text: 'hydrateRoot gắn onClick vào thẻ có sẵn', why: 'Thẻ có sẵn vì server đã lắp từ trước.' },
        ],
      },
      {
        concept: 'render.who-builds', name: 'CSR',
        cases: [
          { text: 'HTML gửi về chỉ có <div id="root"></div>', why: 'Khung rỗng, trình duyệt phải tự lắp phần còn lại.' },
          { text: 'Khách thấy khung trống, lát sau mới có món', why: 'Script tải xong mới đi lấy dữ liệu và lắp.' },
          { text: 'Tắt JavaScript thì trang trắng trơn', why: 'Không có script thì không ai lắp trang.' },
        ],
      },
    ],
    source: ['S05 §9', 'S05 §10', 'S05 §11'],
  },
  {
    task: 'Câu này tả props hay tả state?',
    apart: 'Props là đồ cha đưa, con chỉ đọc. State là sổ riêng của component, tự nó đổi được bằng hàm set.',
    sides: [
      {
        concept: 'react.props-state', name: 'Props',
        cases: [
          { text: 'Cha đưa xuống, con chỉ được đọc', why: 'Đồ của cha thì con không tự sửa.' },
          { text: 'Thẻ món nhận tên và giá từ danh sách', why: 'Danh sách là cha, đưa tên và giá xuống.' },
          { text: 'Muốn đổi nó, con phải gọi hàm cha đưa', why: 'Con chỉ báo lên, cha mới là người đổi.' },
        ],
      },
      {
        concept: 'react.state-home', name: 'State',
        cases: [
          { text: 'const [mo, setMo] = useState(false)', code: true, why: 'useState tạo sổ riêng cho component này.' },
          { text: 'Component tự đổi được bằng hàm set', why: 'Chủ của state thì được đổi state.' },
          { text: 'Thẻ tự nhớ mình đang mở hay đóng', why: 'Chuyện riêng của thẻ thì thẻ tự giữ.' },
        ],
      },
    ],
    source: ['S06 §10', 'S06 §12'],
  },
  {
    task: 'Thứ này phải lưu vào state, hay tính ra lúc vẽ?',
    apart: 'Tính ra được từ thứ đang có thì đừng lưu. Chỉ lưu thứ không suy ra được từ đâu cả.',
    sides: [
      {
        concept: 'react.lift-state', name: 'Lưu state',
        cases: [
          { text: 'Chữ khách đang gõ trong ô tìm', why: 'Không tính ra được, phải nhớ.' },
          { text: 'Những món đang nằm trong giỏ', why: 'Khách chọn gì thì chỉ có state biết.' },
          { text: 'Thẻ này đang mở hay đang đóng', why: 'Do khách bấm, không suy ra từ đâu được.' },
        ],
      },
      {
        concept: 'react.compute', name: 'Tính lúc vẽ',
        cases: [
          { text: 'Tổng tiền của giỏ', why: 'Cộng từ các món trong giỏ là ra.' },
          { text: 'Danh sách đã lọc theo chữ tìm', why: 'Lọc lại từ danh sách và chữ tìm.' },
          { text: 'Giỏ đang có mấy món', why: 'Đếm giỏ là ra. Lưu thêm thì dễ lệch.' },
        ],
      },
    ],
    source: ['S06 §12', 'S06 §19', 'S06 §30'],
  },
  {
    task: 'Chuyện này xảy ra khi key là id, hay khi key là index?',
    apart: 'id là tên của món, đi theo món. index là số ghế, ai ngồi vào thì nhận số đó.',
    sides: [
      {
        concept: 'react.key-stable', name: 'key là id',
        cases: [
          { text: 'Lọc danh sách, ghi chú vẫn theo đúng món', why: 'Tên không đổi nên React nhận ra món cũ.' },
          { text: 'Món đổi chỗ, key đi theo món', why: 'id gắn với món, không gắn với chỗ ngồi.' },
          { text: 'Xoá món đầu, key các món sau giữ nguyên', why: 'Xoá một món không làm món khác đổi tên.' },
        ],
      },
      {
        concept: 'react.key-not-index', name: 'key là index',
        cases: [
          { text: 'Xoá món đầu, key các món sau đổi hết', why: 'Mọi món dồn lên một ghế nên đổi số.' },
          { text: 'Xếp lại, chữ đang gõ nhảy sang món khác', why: 'Số ghế cũ giờ thuộc về món khác.' },
          { text: 'Chỉ nói món đang đứng thứ mấy', why: 'index là vị trí, không phải tên món.' },
        ],
      },
    ],
    source: ['S06 §20', 'S06 §21'],
  },
  {
    task: 'Đưa dữ liệu kiểu này thì dùng props hay context?',
    apart: 'Cha đưa cho con ngay dưới thì dùng props. Nhiều nơi xa nhau cùng đọc thì dùng context.',
    sides: [
      {
        concept: 'react.hand-over', name: 'Props',
        cases: [
          { text: 'Danh sách đưa tên món cho thẻ ngay dưới', why: 'Chỉ một bước, đưa tay là tới.' },
          { text: 'Nhìn chỗ gọi là biết dữ liệu từ đâu tới', why: 'Props viết ngay trên thẻ nên dễ lần ra.' },
          { text: 'Mỗi thẻ nhận một món khác nhau', why: 'Mỗi lần gọi thẻ thì đưa một món riêng.' },
        ],
      },
      {
        concept: 'react.context-or-props', name: 'Context',
        cases: [
          { text: 'Menu, giỏ và hồ sơ cùng cần tên khách', why: 'Ba nơi xa nhau cùng đọc một thứ.' },
          { text: 'Khỏi chuyền qua năm tầng không dùng tới', why: 'Nơi cần thì đọc thẳng, tầng giữa khỏi cầm hộ.' },
          { text: 'Nơi đọc phải nằm bên trong Provider', why: 'Ở ngoài Provider thì không đọc được kho chung.' },
        ],
      },
    ],
    source: ['S07 §8'],
  },
  {
    task: 'Thông tin này nên nằm ở path hay ở query?',
    apart: 'Path nói đang xem cái gì. Query, phần sau dấu ?, nói xem theo kiểu nào.',
    sides: [
      {
        concept: 'route.use-params', name: 'Path',
        cases: [
          { text: 'Đang xem món số 7', why: 'Món nào là “cái gì”, nên thành /products/7.' },
          { text: '/products/:id', code: true, why: ':id là chỗ trống trên path, chờ mã của món.' },
          { text: 'Mở trang của sân Hoa Lư', why: 'Đây là chọn sân nào, tức là “cái gì”.' },
        ],
      },
      {
        concept: 'url.four-places', name: 'Query',
        cases: [
          { text: 'Chữ đang tìm: mũ', why: 'Vẫn danh sách đó, chỉ lọc bớt.' },
          { text: 'Xếp giá từ thấp lên cao', why: 'Vẫn các món đó, chỉ đổi cách xếp.' },
          { text: '?page=3', code: true, why: 'Vẫn danh sách đó, lật sang trang 3.' },
        ],
      },
    ],
    source: ['S08 §6', 'S08 §8'],
  },
  {
    task: 'Cookie ở đây có gắn httpOnly. Câu này tả cookie hay localStorage?',
    apart: 'Cookie httpOnly: trình duyệt tự gửi, script không đọc được, nhưng phải chống CSRF. localStorage: code tự gửi, script nào cũng đọc được.',
    sides: [
      {
        concept: 'session.no-free-choice', name: 'Cookie',
        cases: [
          { text: 'Trình duyệt tự gửi kèm request', why: 'Đúng nơi nhận là cookie tự đi theo.' },
          { text: 'Script trong trang không đọc được', why: 'httpOnly giấu cookie khỏi mọi script.' },
          { text: 'Phải lo thêm chuyện chống CSRF', why: 'Vì tự gửi kèm, trang lạ có thể lợi dụng.' },
        ],
      },
      {
        concept: 'session.who-reads', name: 'localStorage',
        cases: [
          { text: 'getItem(\'token\') là đọc ra ngay', why: 'Script nào trong trang cũng gọi được getItem.' },
          { text: 'Code phải tự gắn token vào header', why: 'Trình duyệt không tự gửi localStorage đi đâu cả.' },
          { text: 'Dính XSS là token bị chép mất', why: 'Script lạ đọc được như script của trang.' },
        ],
      },
    ],
    source: ['S08 §20', 'S11 §28'],
  },
  {
    task: 'Việc này do guard ở trang lo, hay guard ở server lo?',
    apart: 'Guard ở trang chỉ dẫn đường cho khách. Guard ở server mới thật sự giữ dữ liệu.',
    sides: [
      {
        concept: 'route.guard-next', name: 'Guard ở trang',
        cases: [
          { text: 'Đưa khách chưa đăng nhập tới /login', why: 'Đổi trang là việc của app trong trình duyệt.' },
          { text: 'Nhớ trang cũ để đăng nhập xong quay lại', why: 'Guard ghi địa chỉ cũ vào next.' },
          { text: 'Sửa code trong trình duyệt là qua được', why: 'Code chạy trên máy khách thì khách sửa được.' },
        ],
      },
      {
        concept: 'express.guard-on-route', name: 'Guard ở server',
        cases: [
          { text: 'Chặn curl gửi thẳng tới API', why: 'curl không mở trang nên không gặp guard ở trang.' },
          { text: 'Trả 401 khi request thiếu token', why: 'Chỉ server mới trả mã trạng thái cho API.' },
          { text: 'app.delete(\'/pitches/:id\', requireAuth, xoa)', code: true, why: 'requireAuth đứng ngay trên dòng route của server.' },
        ],
      },
    ],
    source: ['S08 §17', 'S10 §12'],
  },
  {
    task: 'Câu này tả kiểm ở form, hay kiểm ở server?',
    apart: 'Kiểm ở form để khách biết lỗi sớm. Kiểm ở server mới chặn được người không đi qua form.',
    sides: [
      {
        concept: 'http.around-the-form', name: 'Kiểm ở form',
        cases: [
          { text: 'Báo ô sai ngay, chưa cần gửi đi đâu', why: 'Form nằm trên máy khách nên báo được liền.' },
          { text: 'Mở DevTools là gỡ được', why: 'Đồ trên máy khách thì khách sửa được.' },
          { text: '<input required>', code: true, why: 'Trình duyệt kiểm, còn curl thì không biết ô này.' },
        ],
      },
      {
        concept: 'trust.form-is-comfort', name: 'Kiểm ở server',
        cases: [
          { text: 'Vẫn chặn được khi người ta dùng curl', why: 'Đường nào cũng phải tới server.' },
          { text: 'Tự lấy lại giá món từ database', why: 'Giá khách gửi lên thì không tin được.' },
          { text: 'Trả 400 kèm tên ô bị sai', why: 'Mã 400 là lời từ chối của server.' },
        ],
      },
    ],
    source: ['S09 §10'],
  },
  {
    task: 'Server nên trả 200 kèm [], hay trả 404?',
    apart: 'Hỏi cả danh sách mà không có gì: 200 và []. Hỏi đúng một thứ, hay một địa chỉ, mà không có: 404.',
    sides: [
      {
        concept: 'rest.empty-list', name: '200 và []',
        cases: [
          { text: 'Danh sách đơn của khách chưa mua gì', why: 'Danh sách có thật, chỉ là đang rỗng.' },
          { text: 'Tìm bóng màu tím, không quả nào khớp', why: 'Tìm xong, kết quả là danh sách rỗng.' },
          { text: 'Kệ bóng vừa bán hết sạch', why: 'Cái kệ vẫn còn đó, chỉ là không còn quả nào.' },
        ],
      },
      {
        concept: 'express.last-two', name: '404',
        cases: [
          { text: 'GET /balls/99, không có quả số 99', why: 'Hỏi đúng một quả mà không có quả đó.' },
          { text: 'Gõ nhầm địa chỉ thành /ballz', why: 'Không route nào nhận, chốt cuối trả 404.' },
          { text: 'Mở món số 7, mà món đó đã bị xoá', why: 'Hỏi một món, giờ không còn món đó.' },
        ],
      },
    ],
    source: ['S09 §6', 'S09 §7'],
  },
  {
    task: 'Từ chối bằng 400 hay 409?',
    apart: '400 là viết sai, phải sửa ô. 409 là viết đúng, nhưng đụng với thứ đã có.',
    sides: [
      {
        concept: 'crud.check-then-save', name: '400',
        cases: [
          { text: 'Thiếu ô tên', why: 'Phiếu viết thiếu, phải điền thêm.' },
          { text: 'Giá gửi lên là chữ abc', why: 'Ô giá phải là số, đây là viết sai.' },
          { text: 'Số áo gửi lên là -3', why: 'Số áo không thể âm, ô này viết sai.' },
        ],
      },
      {
        concept: 'crud.conflict-409', name: '409',
        cases: [
          { text: 'Số áo 10 đúng mẫu, nhưng đã có người', why: 'Viết đúng, chỉ cần chọn số khác.' },
          { text: 'Giờ viết đúng, nhưng người khác vừa đặt sân', why: 'Giờ đó đã có người giữ, chọn giờ khác.' },
          { text: 'Tên món đúng mẫu, nhưng kho không cho trùng', why: 'Đụng với tên đã có, không phải viết sai.' },
        ],
      },
    ],
    source: ['S10 §9'],
  },
  {
    task: 'Khách này nhận 401 hay 403?',
    apart: '401: server chưa biết bạn là ai. 403: biết rồi, nhưng vai của bạn không được làm việc này.',
    sides: [
      {
        concept: 'auth.401-403-404', name: '401',
        cases: [
          { text: 'Không gửi token nào', why: 'Chưa có gì cho biết bạn là ai.' },
          { text: 'Token đã quá giờ exp', why: 'Vé hết hạn thì không chứng minh được gì nữa.' },
          { text: 'Token bị sửa một chữ, chữ ký không khớp', why: 'Dấu giả nên server không tin tên trong đó.' },
        ],
      },
      {
        concept: 'auth.roles', name: '403',
        cases: [
          { text: 'Khách hàng đã đăng nhập, bấm việc của staff', why: 'Biết là ai rồi, nhưng vai không được phép.' },
          { text: 'Vai customer gặp requireRole(\'staff\')', why: 'Token thật, chỉ là sai vai.' },
          { text: 'Token thật còn hạn, vai không được thêm món', why: 'Đăng nhập lại cũng vẫn vai đó.' },
        ],
      },
    ],
    source: ['S11 §15'],
  },
  {
    task: 'Việc này là xác thực, hay là phân quyền?',
    apart: 'Xác thực (authentication) hỏi: bạn là ai? Phân quyền (authorization) hỏi: bạn có được làm việc này không?',
    sides: [
      {
        concept: 'auth.authn-vs-authz', name: 'Xác thực',
        cases: [
          { text: 'So mật khẩu lúc đăng nhập', why: 'Đang tìm xem người này là ai.' },
          { text: 'jwt.verify(token, SECRET)', code: true, why: 'Soi dấu để biết token này của ai.' },
          { text: 'Không có token thì trả 401', why: 'Chưa trả lời được câu “bạn là ai”.' },
        ],
      },
      {
        concept: 'auth.ownership', name: 'Phân quyền',
        cases: [
          { text: 'Chỉ staff mới được thêm món', why: 'Hỏi vai có được làm không, không hỏi là ai.' },
          { text: 'WHERE id = $1 AND customer_id = $2', code: true, why: 'Hỏi bản ghi này có phải của bạn không.' },
          { text: 'Minh đăng nhập rồi, có được xoá sân không?', why: 'Đã biết là Minh, giờ mới hỏi quyền.' },
        ],
      },
    ],
    source: ['S11 §5', 'S11 §15'],
  },
  {
    task: 'Đây là chuyện đọc payload, hay chuyện kiểm chữ ký?',
    apart: 'Đọc payload thì ai cũng làm được. Kiểm chữ ký bằng secret rồi mới được tin những gì vừa đọc.',
    sides: [
      {
        concept: 'auth.jwt-parts', name: 'Đọc payload',
        cases: [
          { text: 'Không có secret vẫn làm được', why: 'Payload chỉ viết kiểu khác, không bị khoá.' },
          { text: 'jwt.decode(token)', code: true, why: 'decode chỉ mở ra đọc, không kiểm gì cả.' },
          { text: 'Token bị sửa vai vẫn đọc ra như thường', why: 'Đọc thì không biết chữ nào đã bị sửa.' },
        ],
      },
      {
        concept: 'auth.jwt-verify', name: 'Kiểm chữ ký',
        cases: [
          { text: 'Token bị sửa một chữ là báo lỗi', why: 'Chữ đổi thì chữ ký không còn khớp.' },
          { text: 'Phải có secret mới làm được', why: 'Server tính lại chữ ký bằng secret rồi so.' },
          { text: 'Làm xong mới được tin vai trong token', why: 'Chữ ký khớp thì payload chưa bị ai sửa.' },
        ],
      },
    ],
    source: ['S11 §7', 'S11 §8', 'S11 §9'],
  },
  {
    task: 'Câu này tả session hay tả token?',
    apart: 'Session: khách cầm một con số, server giữ sổ. Token: khách cầm tấm vé có chữ ký, server chỉ soi vé.',
    sides: [
      {
        concept: 'auth.session-lookup', name: 'Session',
        cases: [
          { text: 'Xoá một dòng trong sổ là hết hiệu lực', why: 'Lần sau tra sổ không thấy số đó nữa.' },
          { text: 'Khách chỉ cầm một số ngẫu nhiên', why: 'Tên và vai nằm trong sổ của server.' },
          { text: 'Mất sổ thì mọi người phải đăng nhập lại', why: 'Không còn sổ để tra số nào của ai.' },
        ],
      },
      {
        concept: 'auth.token-short-life', name: 'Token',
        cases: [
          { text: 'Phát rồi thì dùng được tới giờ exp', why: 'Vé đã ở tay khách, server không thu lại được.' },
          { text: 'Mang sẵn vai của khách, kèm chữ ký', why: 'Server soi chữ ký rồi đọc luôn trên vé.' },
          { text: 'Lộ secret là ai cũng làm giả được', why: 'Có secret thì ký được vé cho bất kỳ ai.' },
        ],
      },
    ],
    source: ['S11 §6c', 'S11 §6d', 'S11 §10'],
  },
  {
    task: 'Server nên lấy thứ này từ token, hay đọc lại sổ users?',
    apart: 'Id trong token không đổi, nên tin được sau khi verify. Vai và trạng thái đổi được mỗi ngày, nên phải đọc lại sổ.',
    sides: [
      {
        concept: 'auth.owner-from-token', name: 'Từ token',
        cases: [
          { text: 'Id của người đang gọi', why: 'Token đã verify thì sub là đúng người.' },
          { text: 'Chủ của booking sắp tạo', why: 'Người gọi là chủ, id nằm trong token.' },
          { text: 'Mã để tìm đúng dòng trong bảng users', why: 'Phải có id từ token rồi mới tra sổ được.' },
        ],
      },
      {
        concept: 'auth.role-from-db', name: 'Từ sổ users',
        cases: [
          { text: 'Vai của khách ngay lúc này', why: 'Vai trên vé là vai lúc đăng nhập.' },
          { text: 'Người vừa bị hạ quyền còn là staff không?', why: 'Vé cũ vẫn ghi staff, sổ mới ghi đúng.' },
          { text: 'Vai vừa được đổi sáng nay', why: 'Vé phát hôm qua chưa biết chuyện sáng nay.' },
        ],
      },
    ],
    source: ['S11 §16', 'S11 §17'],
  },
  {
    task: 'Chuyện này do CORS lo, hay do xác thực lo?',
    apart: 'CORS là trình duyệt hỏi: trang này có được đọc không? Xác thực là server hỏi: bạn là ai? Có cái này không thay được cái kia.',
    sides: [
      {
        concept: 'cors.browser-enforces', name: 'CORS',
        cases: [
          { text: 'Trang web lạ dùng fetch để đọc API của bạn', why: 'Trình duyệt không cho đọc nếu server không ghi tên trang đó.' },
          { text: 'Trình duyệt gửi OPTIONS đi hỏi trước', why: 'Đó là preflight, hỏi trước khi gửi thư thật.' },
          { text: 'Access-Control-Allow-Origin', code: true, why: 'Header này ghi origin nào được đọc.' },
        ],
      },
      {
        concept: 'auth.proof-every-request', name: 'Xác thực',
        cases: [
          { text: 'curl gửi DELETE mà không có token', why: 'curl không theo luật CORS, phải để requireAuth chặn.' },
          { text: 'Authorization: Bearer <token>', code: true, why: 'Đây là bằng chứng cho biết ai gửi.' },
          { text: 'Server cần biết request này của ai', why: 'HTTP không nhớ ai, phải có bằng chứng.' },
        ],
      },
    ],
    source: ['S11 §6', 'S11 §23', 'S11 §24'],
  },
  {
    task: 'Câu này tả khoá chính, hay tả khoá ngoại?',
    apart: 'Khoá chính là số riêng của mỗi dòng. Khoá ngoại là số chép từ bảng khác, để trỏ về một dòng bên đó.',
    sides: [
      {
        concept: 'sql.keys', name: 'Khoá chính',
        cases: [
          { text: 'id SERIAL PRIMARY KEY', code: true, why: 'PRIMARY KEY nghĩa là khoá chính.' },
          { text: 'Mỗi dòng trong bảng có một số riêng', why: 'Trong một bảng, không hai dòng nào chung số này.' },
          { text: 'id của sân, nằm trong bảng pitches', why: 'Đây là số riêng của sân, ở bảng của nó.' },
        ],
      },
      {
        concept: 'sql.join', name: 'Khoá ngoại',
        cases: [
          { text: 'pitch_id INT REFERENCES pitches(id)', code: true, why: 'REFERENCES nghĩa là trỏ sang bảng pitches.' },
          { text: 'Chặn lượt đặt cho sân số 99 không có thật', why: 'Số chép sang phải có thật ở bảng kia.' },
          { text: 'Nhiều lượt đặt cùng ghi một số sân', why: 'Một sân được đặt nhiều lần nên số được lặp.' },
        ],
      },
    ],
    source: ['§7'],
  },
  {
    task: 'Câu này tả cột UNIQUE, hay tả code SELECT rồi mới INSERT?',
    apart: 'Code nhìn trước rồi mới ghi, ở giữa có khe hở. UNIQUE để database vừa kiểm vừa ghi, không có khe hở nào.',
    sides: [
      {
        concept: 'pay.txn-unique', name: 'UNIQUE',
        cases: [
          { text: 'Hai request cùng lúc, chỉ một dòng được ghi', why: 'Database chỉ nhận một, dòng trùng bị chặn.' },
          { text: 'Một route quên kiểm, dòng trùng vẫn bị chặn', why: 'Luật nằm ở bảng nên route nào cũng phải theo.' },
          { text: 'INSERT … ON CONFLICT DO NOTHING', code: true, why: 'Có UNIQUE thì database mới biết là trùng.' },
        ],
      },
      {
        concept: 'pay.check-then-insert', name: 'Kiểm bằng code',
        cases: [
          { text: 'Hai request cùng thấy chưa có, rồi cùng ghi', why: 'Lúc nhìn thì chưa có, lúc ghi đã có rồi.' },
          { text: 'Hai bước rời nhau, ở giữa có khe hở', why: 'Request khác chen được vào giữa hai bước.' },
          { text: 'Chạy thử một mình thì luôn đúng', why: 'Chỉ hỏng khi có hai request tới cùng lúc.' },
        ],
      },
    ],
    source: ['S11 §34a', '§10'],
  },
  {
    task: 'Cái nào chặn được: chữ ký, hay mã giao dịch UNIQUE?',
    apart: 'Chữ ký chặn thư giả. Mã giao dịch chặn thư thật nhưng gửi lặp lại.',
    sides: [
      {
        concept: 'pay.signature', name: 'Chữ ký',
        cases: [
          { text: 'Khách sửa status=fail thành ok', why: 'Sửa chữ thì chữ ký không khớp nữa.' },
          { text: 'Khách đổi số tiền trên địa chỉ', why: 'Không có khoá thì không ký lại cho khớp được.' },
          { text: 'Người lạ tự viết thư báo đã trả tiền', why: 'Người lạ không có khoá nên không ký được.' },
        ],
      },
      {
        concept: 'pay.idempotent', name: 'Mã giao dịch',
        cases: [
          { text: 'Cổng gửi lại đúng thư cũ', why: 'Thư thật nên chữ ký vẫn đúng, chỉ là lặp.' },
          { text: 'Khách bấm F5 ở trang kết quả', why: 'Địa chỉ y nguyên, chữ ký vẫn khớp.' },
          { text: 'Hai bản của một thư tới cùng lúc', why: 'Cùng một mã, chỉ bản đầu được ghi.' },
        ],
      },
    ],
    source: ['S11 §31', 'S11 §34'],
  },
  {
    task: 'Việc này là của seed, hay của migration?',
    apart: 'Seed đặt dữ liệu ban đầu vào bảng. Migration sửa hình dạng của bảng mà giữ nguyên dữ liệu.',
    sides: [
      {
        concept: 'seed.same-result', name: 'Seed',
        cases: [
          { text: 'Đặt vài sân mẫu để chơi thử', why: 'Đây là dữ liệu ban đầu.' },
          { text: 'Máy mới cần có sẵn tài khoản mẫu', why: 'Thêm dòng vào bảng, không sửa bảng.' },
          { text: 'Chạy hai lần vẫn chừng đó sân mẫu', why: 'Seed tốt chạy mấy lần cũng ra như nhau.' },
        ],
      },
      {
        concept: 'seed.migration', name: 'Migration',
        cases: [
          { text: 'ALTER TABLE bookings ADD COLUMN note TEXT', code: true, why: 'Thêm cột là sửa hình dạng của bảng.' },
          { text: 'Đổi bảng khi đã có booking thật', why: 'Chạy lại schema.sql có DROP TABLE là mất sạch.' },
          { text: 'Mỗi lần sửa bảng thì viết một file mới', why: 'File mới sửa bảng đang có, không dựng lại từ đầu.' },
        ],
      },
    ],
    source: ['S10 §19', 'S10 §24'],
  },
  {
    task: 'Câu này tả cột timestamptz, hay cột timestamp?',
    apart: 'timestamptz giữ một khoảnh khắc thật. timestamp chỉ giữ con số trên đồng hồ, không biết đồng hồ của nước nào.',
    sides: [
      {
        concept: 'time.moment', name: 'timestamptz',
        cases: [
          { text: 'Giữ đúng khoảnh khắc, ở đâu đọc cũng vậy', why: 'Giờ được đưa về giờ chung UTC.' },
          { text: 'Hợp để lưu lúc khách bấm đặt sân', why: 'Đó là một khoảnh khắc có thật.' },
          { text: 'Gửi 18:00+07, nó hiểu là 11:00 UTC', why: 'Nó đọc phần +07 rồi đổi về giờ chung.' },
        ],
      },
      {
        concept: 'time.show-in-zone', name: 'timestamp',
        cases: [
          { text: 'Gửi 18:00+07, nó bỏ mất phần +07', why: 'Nó chỉ giữ 18:00, cũng không báo lỗi.' },
          { text: 'Đọc ra 18:00, không biết giờ nước nào', why: 'Người đọc phải tự đoán, dễ lệch bảy tiếng.' },
          { text: 'Như ảnh chụp cái đồng hồ treo tường', why: 'Có con số, nhưng không biết đồng hồ ở đâu.' },
        ],
      },
    ],
    source: ['S10 §27', 'S10 §28'],
  },
  {
    task: 'Lỗi này là TypeError hay SyntaxError?',
    apart: 'SyntaxError: máy đọc không hiểu chữ viết. TypeError: chữ thì hiểu, nhưng làm việc đó trên thứ không hợp.',
    sides: [
      {
        concept: 'err.before-dot', name: 'TypeError',
        cases: [
          { text: 'null.ten', code: true, why: 'null không có gì bên trong để đọc.' },
          { text: 'gia is not a function', why: 'Thứ này không gọi được bằng dấu ( ).' },
          { text: 'Dòng trên chạy xong, tới dòng này mới ngã', why: 'Đọc được cả file rồi, lúc chạy mới gặp lỗi.' },
        ],
      },
      {
        concept: 'err.syntax-before', name: 'SyntaxError',
        cases: [
          { text: 'JSON.parse(\'<html>\')', code: true, why: 'Chữ này không phải JSON nên đọc không ra.' },
          { text: 'const a = { x: 1 y: 2 }', code: true, why: 'Quên dấu phẩy giữa hai ô.' },
          { text: 'Thiếu dấu }, cả file không chạy dòng nào', why: 'Máy phải đọc hiểu cả file rồi mới chạy.' },
        ],
      },
    ],
    source: ['S04 §17', '§4'],
  },
]
