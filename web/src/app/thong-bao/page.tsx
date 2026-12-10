'use client';
import { BookOpen } from '@/components/pavilion-icons';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { UserPlus, Bell, MessageCircle, Coins, Megaphone, CheckCheck, Check, Clock3 } from 'lucide-react';
import { ReaderCenterShell } from '@/components/reader-center-shell';
import { useAuth } from '@/components/auth-provider';
import { api, post } from '@/lib/api';
type Notice = {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  href: string;
  created_at: string;
  read: boolean;
};
const categories = [
  ['all', 'Tất cả', Bell],
  ['chapter', 'Cập nhật truyện', BookOpen],
  ['comment', 'Bình luận', MessageCircle],
  ['wallet', 'Giao dịch xu', Coins],
  ['follow', 'Theo dõi', UserPlus],
  ['system', 'Hệ thống', Megaphone],
  ['review', 'Kiểm duyệt', BookOpen],
] as const;
export default function Page() {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<Notice[]>([]),
    [category, setCategory] = useState('all'),
    [unread, setUnread] = useState(false),
    [page, setPage] = useState(1),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState(true);
  useEffect(() => {
    if (!user) {
      setItems([]);
      setPending(false);
      return;
    }
    let active = true;
    setPending(true);
    api<{ data: Notice[] }>('/me/notifications')
      .then((r) => {
        if (active) setItems(r.data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setPending(false);
      });
    return () => {
      active = false;
    };
  }, [user]);
  async function mark(ids: string[]) {
    if (!ids.length) return;
    setBusy(true);
    setError('');
    try {
      await post('/me/notifications/read', { ids });
      setItems((x) => x.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const rows = items.filter(
      (n) => (category === 'all' || category === n.category) && (!unread || !n.read),
    ),
    pages = Math.max(1, Math.ceil(rows.length / 10)),
    current = Math.min(page, pages);
  return (
    <ReaderCenterShell
      title="Thông báo"
      description="Cập nhật mới nhất từ Mộng Thư Các"
      icon={Bell}
    >
      <section className="ornate-panel notification-panel">
        <div className="ornate-heading">
          <h2>
            <Bell />
            Tất cả thông báo ({items.length})
          </h2>
          <button
            className="button button-light button-small"
            disabled={busy || !items.some((n) => !n.read)}
            onClick={() => void mark(items.filter((n) => !n.read).map((n) => n.id))}
          >
            <CheckCheck size={17} />
            Đánh dấu tất cả đã đọc
          </button>
        </div>
        <div className="center-tabs compact">
          {categories.map(([id, label, Icon]) => (
            <button
              key={id}
              aria-pressed={category === id}
              onClick={() => {
                setCategory(id);
                setPage(1);
              }}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
          <label className="unread-switch">
            <input
              type="checkbox"
              checked={unread}
              onChange={(e) => {
                setUnread(e.target.checked);
                setPage(1);
              }}
            />
            Chưa đọc
          </label>
        </div>
        {error && (
          <p role="alert" className="error-message">
            {error}
          </p>
        )}
        {loading || pending ? (
          <p className="loading-line">Đang tải thông báo…</p>
        ) : !user ? (
          <div className="empty-state">
            <Bell />
            <h2>Thông báo của bạn</h2>
            <Link className="button" href="/dang-nhap?next=/thong-bao">
              Đăng nhập
            </Link>
          </div>
        ) : rows.length ? (
          <div className="notification-list">
            {rows.slice((current - 1) * 10, current * 10).map((n) => {
              const Icon = categories.find((c) => c[0] === n.category)?.[2] || Bell;
              return (
                <article key={n.id} className={n.read ? '' : 'is-unread'}>
                  <Icon className="notice-symbol" size={25} />
                  <Link
                    href={n.href}
                    onClick={() => {
                      if (!n.read) void mark([n.id]);
                    }}
                  >
                    <strong>{n.title}</strong>
                    <p>{n.subtitle}</p>
                  </Link>
                  <time>
                    <Clock3 size={14} />
                    {new Date(n.created_at).toLocaleString('vi-VN')}
                  </time>
                  <button
                    className="icon-button"
                    aria-label={n.read ? 'Đã đọc' : 'Đánh dấu đã đọc'}
                    disabled={busy || n.read}
                    onClick={() => void mark([n.id])}
                  >
                    {n.read ? <Check size={18} /> : <i className="unread-dot" />}
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <Bell />
            <h2>Chưa có thông báo</h2>
            <p>Cập nhật truyện đã lưu, bình luận và giao dịch sẽ xuất hiện tại đây.</p>
          </div>
        )}
        <footer className="admin-pagination">
          <span>{rows.length} thông báo</span>
          <button
            disabled={current <= 1}
            onClick={() => setPage((p) => p - 1)}
            aria-label="Trang trước"
          >
            ‹
          </button>
          <strong>
            {current} / {pages}
          </strong>
          <button
            disabled={current >= pages}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Trang sau"
          >
            ›
          </button>
        </footer>
      </section>
    </ReaderCenterShell>
  );
}
