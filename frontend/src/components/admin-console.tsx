'use client';
import { BookOpen, Feather } from '@/components/pavilion-icons';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AdminStoryEditor } from './admin-story-editor';
import { AdminTaxonomy } from './admin-taxonomy';
import { FinancePermissions } from './finance-permissions';
import { useSearchParams } from 'next/navigation';
import {
  Users,
  Files,
  Coins,
  Search,
  ChevronLeft,
  ChevronRight,
  ChartNoAxesCombined,
  ShieldCheck,
  Download,
  Settings,
  Database,
  ShoppingCart,
  Tags,
  Clock3,
} from 'lucide-react';
import { api } from '@/lib/api';
type Row = Record<string, string | number | boolean>;
type Data = {
  support: Row[];
  users: Row[];
  stories: Row[];
  genres: Row[];
  orders: Row[];
  topups: Row[];
  activity: Row[];
  daily: Row[];
  totals: Record<string, number>;
  system: Record<string, string | boolean>;
};
const labels: Record<string, string> = {
  overview: 'Tổng quan hệ thống',
  stories: 'Quản lý truyện / sách',
  reviews: 'Bản thảo chờ duyệt',
  genres: 'Thể loại & Thẻ',
  users: 'Quản lý người dùng',
  roles: 'Vai trò & Phân quyền',
  orders: 'Giao dịch & Bản quyền',
  plans: 'Gói thành viên',
  revenue: 'Doanh thu',
  reports: 'Thống kê & Báo cáo',
  settings: 'Cài đặt hệ thống',
};
const status: Record<string, string> = {
  CREDITED: 'Đã cộng xu',
  REVIEW_REQUIRED: 'Cần đối soát',
  PUBLISHED: 'Đang đăng',
  DRAFT: 'Bản nháp',
  COMPLETED: 'Hoàn thành',
  PAID: 'Hoàn tất',
  PENDING: 'Chờ xử lý',
  CANCELLED: 'Đã hủy',
  USER: 'Độc giả / Tác giả',
  ADMIN: 'Quản trị viên',
};
const date = (v: unknown) => (v ? new Date(String(v)).toLocaleDateString('vi-VN') : '—');
const num = (v: unknown) => Number(v || 0).toLocaleString('vi-VN');
const text = (v: unknown) => String(v ?? '');
export function AdminConsole({ children }: { children: React.ReactNode }) {
  const selected = useSearchParams().get('view') || 'overview',
    view = labels[selected] ? selected : 'overview';
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(''),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState(''),
    [page, setPage] = useState(1),
    [role, setRole] = useState('ADMIN'),
    [genre, setGenre] = useState(''),
    [transaction, setTransaction] = useState('orders');
  useEffect(() => {
    let active = true;
    api<Data>('/admin/workspace')
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    setQuery('');
    setFilter('');
    setPage(1);
  }, [view]);
  const source = data
    ? view === 'stories'
      ? data.stories
      : view === 'users'
        ? data.users
        : view === 'orders'
          ? transaction === 'topups'
            ? data.topups
            : data.orders
          : view === 'revenue'
            ? data.topups
            : data.activity
    : [];
  const rows = useMemo(
    () =>
      source.filter(
        (r) =>
          Object.values(r)
            .join(' ')
            .toLocaleLowerCase('vi')
            .includes(query.toLocaleLowerCase('vi')) &&
          (!filter || r.status === filter || r.role === filter || r.genre === filter),
      ),
    [source, query, filter],
  );
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const visible = rows.slice((Math.min(page, pages) - 1) * 10, Math.min(page, pages) * 10);
  const toolbar = (placeholder: string, options: string[] = []) => (
    <div className="admin-toolbar">
      <label className="admin-search">
        <Search size={16} />
        <input
          aria-label="Tìm trong danh sách"
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
      </label>
      {options.length > 0 && (
        <select
          aria-label="Lọc danh sách"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {status[o] || o}
            </option>
          ))}
        </select>
      )}
    </div>
  );
  const pagination = (
    <footer className="admin-pagination">
      <span>{num(rows.length)} kết quả · 10 / trang</span>
      <button aria-label="Trang trước" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
        <ChevronLeft size={16} />
      </button>
      <strong>
        {Math.min(page, pages)} / {pages}
      </strong>
      <button aria-label="Trang sau" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
        <ChevronRight size={16} />
      </button>
    </footer>
  );
  const table = (headers: string[], render: (r: Row, i: number) => React.ReactNode) => (
    <>
      <div className="admin-table-scroll">
        <table className="admin-data-table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r, i) => (
              <tr key={text(r.id) || i}>{render(r, i)}</tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="workspace-empty">Chưa có dữ liệu phù hợp.</p>}
      </div>
      {pagination}
    </>
  );
  const cards = (
    <div className="admin-stat-grid">
      {[
        [Users, 'Người dùng', data?.totals.users],
        [BookOpen, 'Tổng truyện', data?.totals.stories],
        [Files, 'Bản thảo chờ duyệt', data?.totals.pending],
        [ShoppingCart, 'Đơn mở chương', data?.totals.orders],
      ].map(([Icon, label, value]) => {
        const Symbol = Icon as typeof Users;
        return (
          <article className="ornate-panel admin-stat" key={String(label)}>
            <Symbol />
            <div>
              <span>{String(label)}</span>
              <strong>{data ? num(value) : '—'}</strong>
              <small>Dữ liệu hệ thống</small>
            </div>
          </article>
        );
      })}
    </div>
  );
  const chart = (
    <section className="ornate-panel admin-read-chart">
      <h2>
        <ChartNoAxesCombined />
        Lượt đọc truyện (30 ngày)
      </h2>
      {data?.daily.length ? (
        <>
          <svg viewBox="0 0 600 180" role="img" aria-label="Biểu đồ lượt bắt đầu đọc theo ngày">
            <defs>
              <linearGradient id="readFill" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#97569e" stopOpacity=".5" />
                <stop offset="1" stopColor="#97569e" stopOpacity=".03" />
              </linearGradient>
            </defs>
            {[30, 70, 110, 150].map((y) => (
              <path key={y} d={`M25 ${y}H585`} stroke="#e5cdc7" />
            ))}
            {(() => {
              const max = Math.max(1, ...data.daily.map((r) => Number(r.total)));
              const pts = data.daily.map(
                (r, i) =>
                  `${30 + (i * 540) / Math.max(1, data.daily.length - 1)},${150 - (Number(r.total) / max) * 125}`,
              );
              return (
                <>
                  <path
                    d={`M30 150 L${pts.join(' L')} L${30 + ((data.daily.length - 1) * 540) / Math.max(1, data.daily.length - 1)} 150Z`}
                    fill="url(#readFill)"
                  />
                  <polyline points={pts.join(' ')} fill="none" stroke="#85448f" strokeWidth="2.5" />
                  {data.daily.map((r, i) => (
                    <circle
                      key={i}
                      cx={30 + (i * 540) / Math.max(1, data.daily.length - 1)}
                      cy={150 - (Number(r.total) / max) * 125}
                      r="3.5"
                      fill="#fff5e8"
                      stroke="#85448f"
                    >
                      <title>
                        {date(r.read_date)}: {num(r.total)} lượt đọc
                      </title>
                    </circle>
                  ))}
                </>
              );
            })()}
          </svg>
          <p className="admin-chart-caption">
            {date(data.daily[0].read_date)} — {date(data.daily.at(-1)?.read_date)} ·{' '}
            {num(data.daily.reduce((s, r) => s + Number(r.total), 0))} lượt bắt đầu đọc
          </p>
        </>
      ) : (
        <p className="workspace-empty">Chưa có lượt đọc trong 30 ngày qua.</p>
      )}
    </section>
  );
  const genreChart = (
    <section className="ornate-panel">
      <h2>
        <Tags />
        Tỉ lệ truyện theo thể loại
      </h2>
      <div className="admin-genre-chart">
        <div
          className="admin-donut"
          style={{
            background: data?.genres.length
              ? `conic-gradient(${data.genres
                  .map((r, i) => {
                    let before = data.genres.slice(0, i).reduce((s, r) => s + Number(r.total), 0),
                      total = data.genres.reduce((s, r) => s + Number(r.total), 0);
                    return `${['#865087', '#d5afe0', '#eab784', '#b9a6d8', '#cda2b4', '#dbd0cc'][i % 6]} ${(before / total) * 100}% ${((before + Number(r.total)) / total) * 100}%`;
                  })
                  .join(',')})`
              : '#e8dbd8',
          }}
        >
          <span>
            <strong>{num(data?.totals.stories)}</strong>truyện
          </span>
        </div>
        <ul>
          {data?.genres.map((r, i) => (
            <li key={text(r.genre)}>
              <i
                style={{
                  background: ['#865087', '#d5afe0', '#eab784', '#b9a6d8', '#cda2b4', '#dbd0cc'][
                    i % 6
                  ],
                }}
              />
              {text(r.genre)}
              <b>{num(r.total)}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
  function exportReport() {
    if (!data) return;
    const content =
      '\uFEFF' +
      [
        ['Tên truyện', 'Thể loại', 'Trạng thái', 'Lượt bắt đầu đọc'],
        ...data.stories.map((r) => [r.title, r.genre, r.status, r.reads]),
      ]
        .map((r) => r.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','))
        .join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mong-thu-cac-bao-cao.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="admin-console">
      <header className="admin-cover">
        <Feather />
        <div>
          <h1>{labels[view]}</h1>
          <p>
            {view === 'overview'
              ? 'Quản lý, kiểm duyệt và phát triển cộng đồng Wain Story'
              : 'Quản trị hệ thống Wain Story'}
          </p>
        </div>
        {view === 'reports' && (
          <button className="button button-small" onClick={exportReport} disabled={!data}>
            <Download size={16} />
            Xuất báo cáo CSV
          </button>
        )}
      </header>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p role="status">Đang tải dữ liệu…</p>}
      {(view === 'overview' || view === 'reports') && (
        <>
          {cards}
          <div className="admin-charts-grid">
            {chart}
            {genreChart}
          </div>
          {view === 'reports' && (
            <section className="ornate-panel">
              <h2>
                <BookOpen />
                Top tác phẩm theo lượt đọc
              </h2>
              {[...(data?.stories || [])]
                .sort((a, b) => Number(b.reads) - Number(a.reads))
                .slice(0, 10)
                .map((r, i) => (
                  <div className="admin-top-story" key={text(r.id)}>
                    <b>{i + 1}</b>
                    <Link href={'/truyen/' + r.slug}>{text(r.title)}</Link>
                    <strong>{num(r.reads)}</strong>
                  </div>
                ))}
            </section>
          )}
        </>
      )}
      {view === 'overview' && (
        <section className="ornate-panel">
          <h2>
            <Clock3 />
            Hoạt động gần đây
          </h2>
          {toolbar('Tìm hoạt động…')}
          {table(['Thời gian', 'Loại', 'Nội dung', 'Người thực hiện'], (r) => (
            <>
              <td>{date(r.created_at)}</td>
              <td>
                <span className="admin-badge">{text(r.action)}</span>
              </td>
              <td>{text(r.detail) || '—'}</td>
              <td>{text(r.actor)}</td>
            </>
          ))}
        </section>
      )}
      {view === 'reviews' && children}
      {view === 'stories' && (
        <section className="ornate-panel">
          {toolbar('Tìm theo tên truyện, tác giả…', ['PUBLISHED', 'DRAFT', 'COMPLETED'])}
          {table(
            [
              '#',
              'Bìa',
              'Tên tác phẩm',
              'Tác giả',
              'Thể loại',
              'Lượt đọc',
              'Trạng thái',
              'Cập nhật',
              'Thao tác',
            ],
            (r, i) => (
              <>
                <td>{(page - 1) * 10 + i + 1}</td>
                <td>
                  <img className="admin-table-cover" src={text(r.cover_url)} alt="" />
                </td>
                <td>
                  <b>{text(r.title)}</b>
                </td>
                <td>{text(r.author_name)}</td>
                <td>
                  <span className="admin-badge">{text(r.genre)}</span>
                </td>
                <td>{num(r.reads)}</td>
                <td>
                  <span className="admin-badge green">
                    {status[text(r.status)] || text(r.status)}
                  </span>
                </td>
                <td>{date(r.updated_at)}</td>
                <td>
                  <AdminStoryEditor
                    id={text(r.id)}
                    onSaved={() => {
                      api<Data>('/admin/workspace')
                        .then(setData)
                        .catch((e) => setError(e.message));
                    }}
                  />
                  <Link className="admin-text-link" href={'/truyen/' + r.slug}>
                    Xem ↗
                  </Link>
                </td>
              </>
            ),
          )}
        </section>
      )}
      {view === 'users' && (
        <section className="ornate-panel">
          {toolbar('Tìm theo tên, email, ID…', ['ADMIN', 'USER'])}
          {table(['#', 'Tên hiển thị', 'Email', 'Vai trò', 'Ngày tham gia'], (r, i) => (
            <>
              <td>{(page - 1) * 10 + i + 1}</td>
              <td>
                <b>{text(r.display_name)}</b>
              </td>
              <td>{text(r.email)}</td>
              <td>
                <span className="admin-badge">{status[text(r.role)] || text(r.role)}</span>
              </td>
              <td>{date(r.created_at)}</td>
            </>
          ))}
        </section>
      )}
      {view === 'genres' && <AdminTaxonomy />}
      {view === 'roles' && <FinancePermissions />}
      {view === 'roles' && (
        <section className="ornate-panel">
          <div className="admin-split">
            <div>
              <h2>Vai trò hệ thống</h2>
              {['ADMIN', 'USER'].map((r) => (
                <button
                  className={'admin-choice ' + (role === r ? 'selected' : '')}
                  onClick={() => setRole(r)}
                  key={r}
                >
                  <ShieldCheck size={19} />
                  {status[r]}
                  <b>{num(data?.users.filter((u) => u.role === r).length)}</b>
                </button>
              ))}
            </div>
            <div>
              <h2>Chi tiết vai trò: {status[role]}</h2>
              <p>
                {role === 'ADMIN'
                  ? 'Quản lý nội dung, kiểm duyệt và theo dõi hệ thống.'
                  : 'Đọc, lưu truyện, viết và quản lý tác phẩm của mình.'}
              </p>
              <h3>Phân quyền</h3>
              <div className="admin-permissions">
                {(role === 'ADMIN'
                  ? [
                      'Quản lý nội dung',
                      'Kiểm duyệt bản thảo',
                      'Xem người dùng',
                      'Xem giao dịch',
                      'Thống kê & Báo cáo',
                      'Cài đặt hệ thống',
                    ]
                  : [
                      'Đọc và lưu truyện',
                      'Mở khóa chương bằng xu',
                      'Quản lý hồ sơ',
                      'Sáng tác tác phẩm',
                      'Gửi bản thảo kiểm duyệt',
                      'Ghi chú và bình luận',
                    ]
                ).map((p) => (
                  <label key={p}>
                    <ShieldCheck size={17} />
                    {p}
                  </label>
                ))}
              </div>
              <p className="admin-footnote">
                Quyền tài chính được cấp riêng và được kiểm tra lại ở máy chủ cho từng thao tác.
              </p>
            </div>
          </div>
        </section>
      )}
      {(view === 'orders' || view === 'revenue') && (
        <section className="ornate-panel">
          {view === 'orders' && (
            <div className="admin-tabs">
              {[
                ['orders', 'Đơn mua quyền đọc'],
                ['topups', 'Nạp xu'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={transaction === id}
                  onClick={() => {
                    setTransaction(id);
                    setPage(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <p className="admin-footnote">
            {data?.system.paymentMode === 'SEPAY'
              ? 'Giao dịch chuyển khoản SePay được xác nhận tại máy chủ.'
              : 'Môi trường thử nghiệm · Các khoản nạp chưa phải doanh thu thực nhận.'}
          </p>
          {toolbar('Tìm mã đơn, người dùng, tác phẩm…')}
          {table(
            [
              'Mã giao dịch',
              'Người mua',
              ...(view === 'orders' && transaction === 'orders'
                ? ['Tác phẩm', 'Chương', 'Xu']
                : ['Số tiền', 'Xu', 'Trạng thái']),
              'Thời gian',
            ],
            (r) => (
              <>
                <td title={text(r.id)}>{text(r.id).slice(0, 8).toUpperCase()}</td>
                <td>{text(r.display_name)}</td>
                {view === 'orders' && transaction === 'orders' ? (
                  <>
                    <td>{text(r.title)}</td>
                    <td>{text(r.chapter_title)}</td>
                    <td>{num(r.price_paid)} xu</td>
                  </>
                ) : (
                  <>
                    <td>{num(r.amount_vnd)} đ</td>
                    <td>{num(r.coins)}</td>
                    <td>
                      <span className="admin-badge">
                        {status[text(r.status)] || text(r.status)}
                      </span>
                    </td>
                  </>
                )}
                <td>{date(r.created_at)}</td>
              </>
            ),
          )}
        </section>
      )}
      {view === 'plans' && (
        <section className="ornate-panel admin-empty-panel">
          <BookOpen size={40} />
          <h2>Chưa có gói thành viên</h2>
          <p>
            Truyện hiện sử dụng chương miễn phí hoặc mở khóa bằng xu. Chưa áp dụng hình thức thuê
            bao.
          </p>
          <Link className="button" href="/quan-tri?view=orders">
            Xem đơn mua quyền đọc
          </Link>
        </section>
      )}
      {view === 'settings' && (
        <section className="ornate-panel">
          <h2>
            <Files />
            Yêu cầu hỗ trợ
          </h2>
          {data?.support?.length ? (
            data.support.map((r) => (
              <details className="admin-support-ticket" key={text(r.id)}>
                <summary>
                  {text(r.subject)} <span className="admin-badge">Đã tiếp nhận</span>
                </summary>
                <p>{text(r.body)}</p>
                <small>
                  {text(r.display_name)} · {text(r.email)} · {date(r.created_at)}
                </small>
              </details>
            ))
          ) : (
            <p className="workspace-empty">Chưa có yêu cầu hỗ trợ.</p>
          )}
        </section>
      )}
      {view === 'settings' && (
        <section className="ornate-panel">
          <h2>
            <Settings />
            Trạng thái & cấu hình hệ thống
          </h2>
          <div className="admin-settings-list">
            <div>
              <Database />
              Cơ sở dữ liệu
              <strong>{data?.system.database ? 'Đang hoạt động' : 'Đang kiểm tra'}</strong>
            </div>
            <div>
              <ShieldCheck />
              Bảo mật<strong>BCrypt · Phiên đăng nhập · CSRF</strong>
            </div>
            <div>
              <Coins />
              Thanh toán
              <strong>
                {data?.system.paymentMode === 'SEPAY' ? 'SePay' : 'Thử nghiệm (MOCK)'}
              </strong>
            </div>
            <div>
              <Files />
              Sao lưu<strong>{text(data?.system.backup)}</strong>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
