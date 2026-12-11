'use client';
import { BookOpen, Trophy, Feather } from '@/components/pavilion-icons';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Compass, Search, Heart, LayoutGrid, List, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import type { Story } from '@/lib/types';
import { api } from '@/lib/api';
import { SearchExperience } from '@/components/search-experience';
const genreIcons: Record<string, string> = {
  'Văn học': '✎',
  'Kỳ ảo': '✧',
  'Lãng mạn': '❀',
  'Ngôn tình': '♡',
  'Cổ trang': '♜',
  'Xuyên không': '⌛',
  'Đời sống': '☕',
  'Phiêu lưu': '⌖',
};
const genres = [
  'Cổ trang',
  'Ngôn tình',
  'Xuyên không',
  'Kỳ ảo',
  'Lãng mạn',
  'Văn học',
  'Đời sống',
  'Phiêu lưu',
];
export function HomeCatalog() {
  const params = useSearchParams(),
    router = useRouter();
  const q = params.get('q') || '',
    genre = params.get('genre') || '',
    price = params.get('price') || 'all',
    length = params.get('length') || 'all',
    sort = params.get('sort') || 'updated',
    page = Math.max(0, parseInt(params.get('page') || '0') || 0);
  const [input, setInput] = useState(q),
    [data, setData] = useState<Story[]>([]),
    [total, setTotal] = useState(0),
    [pending, setPending] = useState(true),
    [error, setError] = useState(''),
    [layout, setLayout] = useState('grid'),
    [period, setPeriod] = useState('week'),
    [ranking, setRanking] = useState<{ story: Story; score: number }[]>([]);
  function change(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    router.push('/?' + next.toString() + '#kham-pha', { scroll: false });
  }
  useEffect(() => {
    setInput(q);
  }, [q]);
  useEffect(() => {
    let active = true;
    setPending(true);
    setError('');
    api<{ data: Story[]; total: number }>(
      '/stories/discover?' +
        new URLSearchParams({ q, genre, price, length, sort, page: String(page) }),
    )
      .then((r) => {
        if (active) {
          setData(r.data);
          setTotal(r.total);
        }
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
  }, [q, genre, price, length, sort, page]);
  useEffect(() => {
    let active = true;
    api<{ data: { story: Story; score: number }[] }>('/stories/rankings?period=' + period)
      .then((r) => {
        if (active) setRanking(r.data.slice(0, 5));
      })
      .catch(() => {
        if (active) setRanking([]);
      });
    return () => {
      active = false;
    };
  }, [period]);
  const pages = Math.max(1, Math.ceil(total / 8));
  return (
    <section className="discover-page home-catalog" id="kham-pha">
      <div className="discover-layout">
        <aside className="discover-sidebar ornate-panel">
          <Link className="selected" href="/#kham-pha">
            <Compass />
            Tất cả truyện
          </Link>
          <button onClick={() => change('sort', 'updated')}>
            <BookOpen />
            Truyện mới
          </button>
          <button onClick={() => change('sort', 'reads')}>
            <Flame />
            Truyện nổi bật
          </button>
          <Link href="/thu-vien?tab=favorites">
            <Heart />
            Truyện yêu thích
          </Link>
          <h2 id="the-loai">
            <BookOpen size={20} />
            Thể loại
          </h2>
          <button aria-pressed={!genre} onClick={() => change('genre', '')}>
            Tất cả thể loại
          </button>
          {genres.map((g) => (
            <button key={g} aria-pressed={genre === g} onClick={() => change('genre', g)}>
              <span className="home-genre-icon" aria-hidden="true">
                {genreIcons[g] || '❖'}
              </span>
              {g}
            </button>
          ))}
        </aside>
        <section className="discover-results">
          <form
            className="discover-search"
            onSubmit={(e) => {
              e.preventDefault();
              change('q', input.trim());
            }}
          >
            <Search />
            <input
              aria-label="Tìm truyện, tác giả, thể loại"
              placeholder="Tìm truyện, tác giả, thể loại, từ khóa…"
              value={input}
              maxLength={200}
              onChange={(e) => setInput(e.target.value)}
            />
            <button className="button button-small">Tìm kiếm</button>
          </form>
          <div className="center-toolbar">
            <select
              aria-label="Lọc thể loại"
              value={genre}
              onChange={(e) => change('genre', e.target.value)}
            >
              <option value="">Tất cả thể loại</option>
              {genres.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select
              aria-label="Lọc phí đọc"
              value={price}
              onChange={(e) => change('price', e.target.value)}
            >
              <option value="all">Tất cả hình thức đọc</option>
              <option value="free">Miễn phí</option>
              <option value="paid">Có chương trả xu</option>
            </select>
            <select
              aria-label="Lọc độ dài"
              value={length}
              onChange={(e) => change('length', e.target.value)}
            >
              <option value="all">Tất cả độ dài</option>
              <option value="short">Đến 10 chương</option>
              <option value="long">Trên 10 chương</option>
            </select>
            <select
              aria-label="Sắp xếp truyện"
              value={sort}
              onChange={(e) => change('sort', e.target.value)}
            >
              <option value="updated">Mới cập nhật</option>
              <option value="title">Tên truyện A–Z</option>
              <option value="reads">Lượt đọc</option>
            </select>
            <div className="view-switch">
              <button
                aria-label="Dạng lưới"
                aria-pressed={layout === 'grid'}
                onClick={() => setLayout('grid')}
              >
                <LayoutGrid size={18} />
              </button>
              <button
                aria-label="Dạng danh sách"
                aria-pressed={layout === 'list'}
                onClick={() => setLayout('list')}
              >
                <List size={18} />
              </button>
            </div>
          </div>
          <SearchExperience
            key={q + genre}
            query={q}
            genre={genre}
            keywordIds={data.map((s) => s.id)}
          />
          <h2 className="discover-heading">
            <BookOpen />
            {q ? 'Kết quả tìm truyện' : 'Truyện dành cho bạn'}
            <small>{total} truyện</small>
          </h2>
          {error ? (
            <p className="error-message" role="alert">
              {error}
            </p>
          ) : pending ? (
            <p className="loading-line">Đang tìm truyện…</p>
          ) : data.length ? (
            <div className={'discover-book-grid ' + (layout === 'list' ? 'list-view' : '')}>
              {data.map((s) => (
                <article className="personal-book ornate-panel" key={s.id}>
                  <Link href={'/truyen/' + s.slug}>
                    <img src={s.coverUrl} alt={'Bìa ' + s.title} />
                  </Link>
                  <div>
                    <h2>
                      <Link href={'/truyen/' + s.slug}>{s.title}</Link>
                    </h2>
                    <p className="book-byline">
                      <Feather size={13} />
                      {s.authorName}
                    </p>
                    <span className="admin-badge">{s.genre}</span>
                    <p className="discovery-synopsis">{s.synopsis}</p>
                    <p className="book-byline">
                      <BookOpen size={14} />
                      {s.chapterCount} chương · {s.paid ? 'Có chương trả xu' : 'Miễn phí'}
                    </p>
                    <Link href={'/truyen/' + s.slug} className="button button-small">
                      Đọc ngay
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Search />
              <h2>Chưa có truyện phù hợp</h2>
              <Link href="/kham-pha">Xem tất cả truyện</Link>
            </div>
          )}
          <footer className="admin-pagination">
            <button
              aria-label="Trang trước"
              disabled={page === 0}
              onClick={() => change('page', String(page - 1))}
            >
              <ChevronLeft size={17} />
            </button>
            {Array.from(
              { length: Math.min(5, pages) },
              (_, i) => Math.max(0, Math.min(page - 2, pages - 5)) + i,
            ).map((p) => (
              <button
                className={page === p ? 'selected' : ''}
                key={p}
                onClick={() => change('page', String(p))}
              >
                {p + 1}
              </button>
            ))}
            <button
              aria-label="Trang sau"
              disabled={page + 1 >= pages}
              onClick={() => change('page', String(page + 1))}
            >
              <ChevronRight size={17} />
            </button>
          </footer>
        </section>
        <aside className="discover-ranking">
          <section className="ornate-panel">
            <h2>
              <Trophy />
              Bảng xếp hạng
            </h2>
            <div className="admin-tabs">
              {[
                ['week', 'Tuần'],
                ['month', 'Tháng'],
                ['all', 'Tất cả'],
              ].map(([id, label]) => (
                <button key={id} aria-pressed={period === id} onClick={() => setPeriod(id)}>
                  {label}
                </button>
              ))}
            </div>
            {ranking.map((r, i) => (
              <Link className="mini-ranking" key={r.story.id} href={'/truyen/' + r.story.slug}>
                <b>{i + 1}</b>
                <img src={r.story.coverUrl} alt="" />
                <div>
                  <strong>{r.story.title}</strong>
                  <small>{r.score.toLocaleString('vi-VN')} lượt đọc</small>
                </div>
              </Link>
            ))}
            <Link className="button button-light button-small" href="/bang-xep-hang">
              Xem thêm →
            </Link>
          </section>
          <section className="ornate-panel hot-keywords">
            <h2>
              <Flame />
              Từ khóa hot
            </h2>
            <div className="genre-chips">
              {['Cổ trang', 'Xuyên không', 'Ngôn tình', 'Kỳ ảo', 'Lãng mạn', 'Phiêu lưu'].map(
                (g) => (
                  <button key={g} aria-pressed={genre === g} onClick={() => change('genre', g)}>
                    #{g}
                  </button>
                ),
              )}
            </div>
          </section>
        </aside>
      </div>
    </section>
  );
}
