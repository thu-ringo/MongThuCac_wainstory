'use client';
import { BookOpen } from '@/components/pavilion-icons';
import Link from 'next/link';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Library, Bookmark, Heart, Clock3, Search, LayoutGrid, List, Play, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { ReaderCenterShell } from '@/components/reader-center-shell';
import { api } from '@/lib/api';
import type { Story } from '@/lib/types';
type Item = {
  story: Story;
  chapterId: string | null;
  chapterTitle: string | null;
  sequence: number;
  chapters: number;
  saved: boolean;
  favorite: boolean;
  updatedAt: string | null;
};
function PersonalLibrary() {
  const { user, loading } = useAuth();
  const params = useSearchParams();
  const [items, setItems] = useState<Item[]>([]),
    [tab, setTab] = useState('reading'),
    [query, setQuery] = useState(''),
    [sort, setSort] = useState('updated'),
    [layout, setLayout] = useState('grid'),
    [page, setPage] = useState(1),
    [error, setError] = useState(''),
    [pending, setPending] = useState(true),
    [busy, setBusy] = useState('');
  useEffect(() => {
    setTab(params.get('tab') === 'favorites' ? 'favorites' : 'reading');
    setPage(1);
  }, [params]);
  useEffect(() => {
    if (!user) {
      setItems([]);
      setPending(false);
      return;
    }
    let active = true;
    setPending(true);
    api<{ data: Item[] }>('/me/reading-library')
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
  async function toggle(item: Item, favorite: boolean) {
    setBusy(item.story.id);
    setError('');
    try {
      await api((favorite ? '/me/favorites/' : '/me/library/') + item.story.id, {
        method: (favorite ? item.favorite : item.saved) ? 'DELETE' : 'POST',
      });
      setItems((x) =>
        x.map((i) =>
          i.story.id === item.story.id
            ? { ...i, ...(favorite ? { favorite: !i.favorite } : { saved: !i.saved }) }
            : i,
        ),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }
  const filtered = items
    .filter(
      (i) =>
        (tab === 'favorites' ? i.favorite : tab === 'saved' ? i.saved : !!i.chapterId) &&
        (i.story.title + ' ' + i.story.authorName)
          .toLocaleLowerCase('vi')
          .includes(query.toLocaleLowerCase('vi')),
    )
    .sort((a, b) =>
      sort === 'title'
        ? a.story.title.localeCompare(b.story.title, 'vi')
        : Date.parse(b.updatedAt || b.story.updatedAt) -
          Date.parse(a.updatedAt || a.story.updatedAt),
    );
  const pages = Math.max(1, Math.ceil(filtered.length / 6));
  const current = Math.min(page, pages);
  return (
    <ReaderCenterShell
      title="Thư viện cá nhân"
      description="Quản lý những bộ truyện bạn đang đọc, lưu giữ và yêu thích."
    >
      <div className="center-tabs">
        {[
          ['reading', 'Truyện đang đọc', BookOpen],
          ['saved', 'Đã lưu', Bookmark],
          ['favorites', 'Yêu thích', Heart],
          ['history', 'Lịch sử đọc', Clock3],
        ].map(([id, label, Icon]) => {
          const Symbol = Icon as typeof Library;
          return (
            <button
              key={String(id)}
              aria-pressed={tab === id}
              onClick={() => {
                setTab(String(id));
                setPage(1);
              }}
            >
              <Symbol size={20} />
              {String(label)}{' '}
              <span>
                (
                {
                  items.filter((i) =>
                    id === 'saved' ? i.saved : id === 'favorites' ? i.favorite : !!i.chapterId,
                  ).length
                }
                )
              </span>
            </button>
          );
        })}
      </div>
      {!loading && !user ? (
        <div className="empty-state">
          <Library />
          <h2>Thư viện dành riêng cho bạn</h2>
          <Link className="button" href="/dang-nhap?next=/thu-vien">
            Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          <div className="center-toolbar">
            <label className="admin-search">
              <Search size={18} />
              <input
                value={query}
                aria-label="Tìm trong thư viện"
                placeholder="Tìm trong thư viện của bạn…"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <select
              aria-label="Sắp xếp thư viện"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="updated">Cập nhật mới nhất</option>
              <option value="title">Tên truyện A–Z</option>
            </select>
            <div className="view-switch">
              <button
                aria-label="Dạng lưới"
                aria-pressed={layout === 'grid'}
                onClick={() => setLayout('grid')}
              >
                <LayoutGrid size={20} />
              </button>
              <button
                aria-label="Dạng danh sách"
                aria-pressed={layout === 'list'}
                onClick={() => setLayout('list')}
              >
                <List size={20} />
              </button>
            </div>
          </div>
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          {pending || loading ? (
            <p className="loading-line">Đang mở thư viện…</p>
          ) : filtered.length ? (
            <div className={'personal-library-grid ' + (layout === 'list' ? 'list-view' : '')}>
              {filtered.slice((current - 1) * 6, current * 6).map((item) => {
                const s = item.story,
                  percent = item.chapters
                    ? Math.min(100, Math.round((item.sequence / item.chapters) * 100))
                    : 0;
                return (
                  <article className="personal-book ornate-panel" key={s.id}>
                    <Link href={'/truyen/' + s.slug}>
                      <img src={s.coverUrl} alt={'Bìa ' + s.title} />
                    </Link>
                    <div>
                      <h2>
                        <Link href={'/truyen/' + s.slug}>{s.title}</Link>
                      </h2>
                      <p className="book-byline">{s.authorName}</p>
                      <span className="admin-badge">{s.genre}</span>
                      {item.chapterId ? (
                        <>
                          <div className="book-progress">
                            <i style={{ width: percent + '%' }} />
                          </div>
                          <small>
                            Chương {item.sequence} / {item.chapters}
                          </small>
                          <p className="last-chapter">
                            <BookOpen size={14} />
                            {item.chapterTitle}
                          </p>
                        </>
                      ) : (
                        <p className="last-chapter">Chưa bắt đầu đọc</p>
                      )}
                      <div className="personal-book-actions">
                        <Link
                          className="button button-small"
                          href={item.chapterId ? '/doc/' + item.chapterId : '/truyen/' + s.slug}
                        >
                          <Play size={14} />
                          {item.chapterId ? 'Tiếp tục đọc' : 'Đọc ngay'}
                        </Link>
                        <button
                          className="icon-button"
                          aria-label={item.saved ? 'Bỏ lưu truyện' : 'Lưu truyện'}
                          aria-pressed={item.saved}
                          disabled={busy === s.id}
                          onClick={() => void toggle(item, false)}
                        >
                          <Bookmark size={19} fill={item.saved ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={item.favorite ? 'Bỏ yêu thích' : 'Yêu thích truyện'}
                          aria-pressed={item.favorite}
                          disabled={busy === s.id}
                          onClick={() => void toggle(item, true)}
                        >
                          <Heart size={19} fill={item.favorite ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <Library />
              <h2>Chưa có truyện trong mục này</h2>
              <Link className="button" href="/kham-pha">
                Khám phá truyện
              </Link>
            </div>
          )}
          <footer className="admin-pagination">
            <span>{filtered.length} truyện</span>
            <button
              aria-label="Trang trước"
              disabled={current <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <strong>
              {current} / {pages}
            </strong>
            <button
              aria-label="Trang sau"
              disabled={current >= pages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </footer>
        </>
      )}
    </ReaderCenterShell>
  );
}
export default function Page() {
  return (
    <Suspense fallback={<p>Đang mở thư viện…</p>}>
      <PersonalLibrary />
    </Suspense>
  );
}
