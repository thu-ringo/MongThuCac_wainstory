'use client';
import { BookOpen, Feather } from '@/components/pavilion-icons';
import Link from 'next/link';
import { ReaderCenterShell } from '@/components/reader-center-shell';
import { Suspense, useState } from 'react';
import { SupportInbox } from '@/components/support-inbox';
import {
  Headphones,
  Search,
  UserRound,
  Coins,
  ShieldCheck,
  Settings,
  Send,
  MessageCircle,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { api, post } from '@/lib/api';
const categories = [
  ['general', 'Câu hỏi thường gặp', BookOpen],
  ['account', 'Tài khoản & Bảo mật', UserRound],
  ['reading', 'Đọc truyện', BookOpen],
  ['writing', 'Viết & Đăng truyện', Feather],
  ['payment', 'Nạp xu & Thanh toán', Coins],
  ['copyright', 'Quy định & Bản quyền', ShieldCheck],
  ['technical', 'Kỹ thuật & Lỗi hệ thống', Settings],
] as const;
const faqs = [
  [
    'payment',
    'Làm thế nào để nạp xu vào tài khoản?',
    'Mở Nạp xu trong menu tài khoản, chọn gói và làm theo thông tin thanh toán hiển thị. Nếu có mã QR, chuyển đúng số tiền và nội dung; xu được cộng sau khi giao dịch được xác nhận. Gói nạp thử được ghi rõ và không dùng tiền thật.',
  ],
  [
    'writing',
    'Làm sao để đăng truyện lên Wain Story?',
    'Đăng nhập bằng tài khoản độc giả/tác giả, mở Viết truyện, tạo tác phẩm và ảnh bìa 9:16. Nội dung chương tự lưu; khi hoàn tất hãy gửi kiểm duyệt để công bố.',
  ],
  [
    'account',
    'Vì sao tôi chưa nhận được mã xác thực email?',
    'Kiểm tra địa chỉ email, mục Thư rác và Quảng cáo. Mã có thời hạn; nếu vẫn không nhận được, gửi yêu cầu hỗ trợ cùng thời điểm bạn đã thử. Không gửi mật khẩu hoặc mã xác thực.',
  ],
  [
    'reading',
    'Khách có thể đọc bao nhiêu chương?',
    'Ba chương đầu được mở cho khách. Từ chương tiếp theo, bạn cần đăng nhập; chương trả phí yêu cầu mở khóa bằng xu. Chương đã mua có thể đọc lại.',
  ],
  [
    'account',
    'Bao lâu tôi được đổi ID công khai?',
    'Bạn được đổi ID tối đa một lần trong 7 ngày. Tên hiển thị và các thông tin hồ sơ khác có thể chỉnh trong hộp thoại Chỉnh sửa hồ sơ.',
  ],
  [
    'copyright',
    'Tôi muốn báo cáo truyện vi phạm, liên hệ ở đâu?',
    'Chọn Quy định & Bản quyền và gửi yêu cầu, nêu tên truyện, đường dẫn và lý do. Chỉ đăng tải nội dung mà bạn có quyền sử dụng.',
  ],
  [
    'technical',
    'Tôi bật nhạc nhưng chưa nghe thấy âm thanh?',
    'Bấm nút phát hoặc chọn bản nhạc để trình duyệt cho phép âm thanh. Kiểm tra âm lượng trong hộp nhạc, trạng thái tắt tiếng của tab và thiết bị đầu ra.',
  ],
  [
    'reading',
    'Tiến độ và ghi chú được lưu như thế nào?',
    'Khi đăng nhập, tiến độ được đồng bộ theo tài khoản. Ghi chú khi mất mạng được giữ trên thiết bị và gửi lại khi kết nối trở lại.',
  ],
];
export default function Page() {
  const { user } = useAuth();
  const [category, setCategory] = useState('general'),
    [query, setQuery] = useState(''),
    [subject, setSubject] = useState(''),
    [body, setBody] = useState(''),
    [error, setError] = useState(''),
    [success, setSuccess] = useState(''),
    [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const result = await post<{ id: string }>('/me/support', { subject, body, category });
      setSuccess('Đã tiếp nhận yêu cầu #' + result.id.slice(0, 8).toUpperCase());
      setSubject('');
      setBody('');
      window.dispatchEvent(new Event('support-created'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const rows = faqs.filter(
    ([cat, q, a]) =>
      (category === 'general' || cat === category) &&
      (q + ' ' + a).toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')),
  );
  return (
    <ReaderCenterShell
      title="Hỗ trợ & Liên hệ"
      description="Tìm câu trả lời và gửi yêu cầu hỗ trợ trong quá trình trải nghiệm Wain Story."
      icon={Headphones}
    >
      <div className="support-page">
        <div className="support-search-strip">
          <label className="support-search">
            <Search size={22} />
            <input
              placeholder="Tìm kiếm câu hỏi, hướng dẫn hoặc vấn đề bạn gặp phải…"
              aria-label="Tìm câu hỏi hỗ trợ"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        <div className="support-columns">
          <aside className="ornate-panel support-categories">
            <h2>
              <BookOpen />
              Danh mục trợ giúp
            </h2>
            {categories.map(([id, label, Icon]) => (
              <button key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>
                <Icon size={22} />
                {label}
              </button>
            ))}
          </aside>
          <section className="ornate-panel support-faq">
            <h2>
              <HelpCircle />
              Câu hỏi thường gặp
            </h2>
            {rows.map(([cat, q, a], i) => (
              <details key={q} open={i === 0}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
            {!rows.length && <p>Chưa có câu trả lời phù hợp. Bạn có thể gửi yêu cầu ở bên cạnh.</p>}
          </section>
          <section className="ornate-panel support-form">
            <h2>
              <Send />
              Gửi yêu cầu hỗ trợ
            </h2>
            <p>Mô tả vấn đề để chúng tôi có thể kiểm tra và hỗ trợ bạn.</p>
            {user ? (
              <form onSubmit={send}>
                <label>
                  Tiêu đề yêu cầu *
                  <input
                    required
                    minLength={5}
                    maxLength={180}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Ví dụ: Chưa nhận được mã xác thực"
                  />
                </label>
                <label>
                  Nội dung chi tiết *
                  <textarea
                    required
                    minLength={10}
                    maxLength={1000}
                    rows={6}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Mô tả vấn đề và các bước thực hiện. Không gửi mật khẩu hoặc mã OTP."
                  />
                  <small>{body.length} / 1000</small>
                </label>
                {error && (
                  <p className="error-message" role="alert">
                    {error}
                  </p>
                )}
                {success && (
                  <p className="success-message" role="status">
                    {success}
                  </p>
                )}
                <button className="button" disabled={busy}>
                  <Send size={18} />
                  {busy ? 'Đang gửi…' : 'Gửi yêu cầu'}
                </button>
              </form>
            ) : (
              <div className="empty-state">
                <UserRound />
                <Link className="button" href="/dang-nhap?next=/ho-tro">
                  Đăng nhập để gửi yêu cầu
                </Link>
              </div>
            )}
          </section>
        </div>
        <section className="ornate-panel support-history">
          <h2>
            <MessageCircle />
            Yêu cầu của bạn
          </h2>
          <Suspense fallback={<p>Đang tải yêu cầu…</p>}>
            <SupportInbox />
          </Suspense>
        </section>
      </div>
    </ReaderCenterShell>
  );
}
