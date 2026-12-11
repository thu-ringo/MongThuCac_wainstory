'use client';
import { BookOpen } from '@/components/pavilion-icons';
import { StoryComments } from './story-comments';
import { ContentReportButton } from './content-report-button';
import { CoinIcon } from '@/components/coin-icon';
import Link from 'next/link';
import { useEffect, useState, useRef, useCallback } from 'react';
import { LockKeyhole, List, Settings2, Minus, Plus, X, Bookmark } from 'lucide-react';
import { api, post, ApiError } from '@/lib/api';
import type { Chapter, ChapterContent, Story } from '@/lib/types';
import { useAuth } from './auth-provider';
import { ReadingTracking } from './tracking';
type ReaderPrefs = { fontSize: number; theme: string; font?: string; width?: string };
export function Reader({ chapterId }: { chapterId: string }) {
  const { user, loading, balance, refresh } = useAuth();
  const [content, setContent] = useState<ChapterContent | null>(null),
    [chapters, setChapters] = useState<Chapter[]>([]),
    [story, setStory] = useState<Story | null>(null),
    [error, setError] = useState<ApiError | null>(null),
    [busy, setBusy] = useState(false),
    [panel, setPanel] = useState(''),
    [notice, setNotice] = useState(''),
    [sync, setSync] = useState('Đã sẵn sàng'),
    [prefs, setPrefs] = useState<ReaderPrefs>({ fontSize: 19, theme: 'light' }),
    [conflict, setConflict] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null),
    progressVersion = useRef(0),
    currentBlock = useRef<string | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    syncedRef = useRef(false);
  useEffect(() => {
    try {
      const value = localStorage.getItem('chamtrang-reader-prefs');
      if (value) {
        const v = JSON.parse(value);
        setPrefs({
          fontSize: Math.max(15, Math.min(30, Number(v.fontSize) || 19)),
          theme: ['light', 'sepia', 'dark'].includes(v.theme) ? v.theme : 'light',
          font: v.font === 'sans' ? 'sans' : 'serif',
          width: ['narrow', 'normal', 'wide'].includes(v.width) ? v.width : 'normal',
        });
      }
    } catch {}
  }, []);
  const preferences = (next: ReaderPrefs) => {
    setPrefs(next);
    localStorage.setItem('chamtrang-reader-prefs', JSON.stringify(next));
  };
  const load = useCallback(async () => {
    setError(null);
    setContent(null);
    setNotice('');
    syncedRef.current = false;
    try {
      const result = (await api<{ data: ChapterContent }>(`/chapters/${chapterId}/content`)).data;
      setContent(result);
      const s = (await api<{ data: Story }>(`/stories/${result.chapter.storyId}`)).data;
      setStory(s);
      setChapters((await api<{ data: Chapter[] }>(`/stories/${s.id}/chapters`)).data);
      if (user) {
        const progress = await api<{ version: number; chapterId?: string; blockId?: string }>(
          `/me/progress/${s.id}`,
        );
        progressVersion.current = progress.version;
        if (progress.chapterId === chapterId && progress.blockId) {
          currentBlock.current = progress.blockId;
          setTimeout(
            () => document.getElementById(progress.blockId!)?.scrollIntoView({ block: 'center' }),
            150,
          );
        }
      }
      setTimeout(() => {
        syncedRef.current = true;
      }, 300);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError('ERROR', (e as Error).message, 500));
      try {
        const c = (await api<{ data: Chapter }>(`/chapters/${chapterId}`)).data;
        const s = (await api<{ data: Story }>(`/stories/${c.storyId}`)).data;
        setStory(s);
        setChapters((await api<{ data: Chapter[] }>(`/stories/${s.id}/chapters`)).data);
      } catch {}
    }
  }, [chapterId, user]);
  useEffect(() => {
    if (!loading) void load();
  }, [loading, load]);
  const savePosition = useCallback(
    async (force = false) => {
      if (!user || !content || !currentBlock.current || !syncedRef.current) return;
      try {
        setSync('Đang đồng bộ…');
        if (force) {
          progressVersion.current = (
            await api<{ version: number }>(`/me/progress/${content.chapter.storyId}`)
          ).version;
        }
        const res = await api<{ version: number }>(`/me/progress/${content.chapter.storyId}`, {
          method: 'PUT',
          body: JSON.stringify({
            chapterId,
            blockId: currentBlock.current,
            version: progressVersion.current,
          }),
        });
        progressVersion.current = res.version;
        setConflict(false);
        setSync('Đã đồng bộ');
      } catch (e) {
        if (e instanceof ApiError && e.code === 'PROGRESS_CONFLICT') {
          setConflict(true);
          setSync('Vị trí trên thiết bị khác đã thay đổi');
        } else setSync('Chưa đồng bộ vị trí');
      }
    },
    [user, content, chapterId],
  );
  useEffect(() => {
    if (!content) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            currentBlock.current = e.target.id;
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => void savePosition(), 2500);
          }
      },
      { rootMargin: '-10% 0px -65% 0px' },
    );
    bodyRef.current?.querySelectorAll('[data-reader-block]').forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [content, savePosition]);
  const unlock = async () => {
    if (!current) return;
    setBusy(true);
    setNotice('');
    try {
      await post(`/chapters/${chapterId}/unlock`, { expectedPrice: current.coinPrice });
      await refresh();
      await load();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const current = chapters.find((c) => c.id === chapterId);
  const protectedChapter =
    !!content &&
    content.chapter.policy === 'COIN' &&
    content.chapter.sequence > 3 &&
    user?.id !== story?.ownerId &&
    user?.role !== 'ADMIN';
  const at = chapters.findIndex((c) => c.id === chapterId);
  const previous = chapters[at - 1],
    next = chapters[at + 1];
  return (
    <div className={`reader-shell theme-${prefs.theme} width-${prefs.width || 'normal'}`}>
      {content && <ReadingTracking storyId={content.chapter.storyId} chapterId={chapterId} />}
      <div className="reader-toolbar">
        <Link href={story ? `/truyen/${story.slug}` : '/'}>
          <BookOpen size={17} />
          {story?.title || 'Trở về thư viện'}
        </Link>
        <div className="reader-tools">
          <button
            className="icon-button"
            title="Mục lục"
            onClick={() => setPanel(panel === 'chapters' ? '' : 'chapters')}
          >
            <List size={19} />
          </button>
          <button
            className="icon-button"
            title="Cài đặt đọc"
            onClick={() => setPanel(panel === 'settings' ? '' : 'settings')}
          >
            <Settings2 size={18} />
          </button>
        </div>
      </div>
      <div className="reader-page-grid">
        <aside className="reader-story-sidebar ornate-panel">
          {story && (
            <>
              <Link href={'/truyen/' + story.slug}>
                <img
                  className="reader-story-cover"
                  src={story.coverUrl}
                  alt={'Bìa ' + story.title}
                />
                <h2>{story.title}</h2>
              </Link>
              <p>{story.authorName}</p>
              <span className="admin-badge">{story.genre}</span>
            </>
          )}
          <h3>
            <BookOpen size={18} />
            Danh sách chương
          </h3>
          <nav aria-label="Danh sách chương">
            {chapters.map((c) => (
              <Link
                key={c.id}
                href={'/doc/' + c.id}
                aria-current={c.id === chapterId ? 'page' : undefined}
              >
                Chương {c.sequence}: {c.title}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="reader-main-column">
          {error ? (
            <div className="gate-card panel">
              {error.code === 'CHAPTER_LOCKED' ? <CoinIcon size={28} /> : <LockKeyhole />}
              <h2>
                {error.code === 'CHAPTER_LOCKED'
                  ? 'Câu chuyện vẫn còn ở phía trước'
                  : error.code === 'LOGIN_REQUIRED'
                    ? 'Một chương mới đang chờ bạn'
                    : 'Chưa mở được trang này'}
              </h2>
              <p>{error.message}</p>
              {notice && (
                <div className="error-message" role="alert">
                  {notice}
                </div>
              )}
              {!user ? (
                <Link className="button" href={`/dang-nhap?next=/doc/${chapterId}`}>
                  Đăng nhập để đọc tiếp
                </Link>
              ) : error.code === 'CHAPTER_LOCKED' ? (
                <>
                  <p className="small">
                    Ví của bạn có <strong>{balance} xu</strong>. Đã mở một lần, đọc lại không mất
                    thêm xu.
                  </p>
                  <button className="button" disabled={busy} onClick={unlock}>
                    <CoinIcon size={17} />
                    {busy ? 'Đang mở…' : `Mở chương · ${current?.coinPrice || 0} xu`}
                  </button>
                  <Link href="/vi-xu" className="button button-light">
                    Nạp thêm xu
                  </Link>
                </>
              ) : (
                <button className="button" onClick={() => void load()}>
                  Thử lại
                </button>
              )}
            </div>
          ) : !content ? (
            <div className="loading-line">Đang mở trang sách…</div>
          ) : (
            <div className="reader-body">
              <Link
                className="reader-story-title"
                href={story ? '/truyen/' + story.slug : '/kham-pha'}
              >
                {story?.title}
              </Link>
              <div className="reader-kicker">
                {story?.authorName} ·{' '}
                {content.chapter.sequence <= 3 ? 'TỰ DO KHÁM PHÁ' : 'ĐỌC THEO NHỊP CỦA BẠN'}
              </div>
              <h1>{content.chapter.title}</h1>
              {conflict && (
                <div className="notice">
                  Tiến độ đã thay đổi trên thiết bị khác.{' '}
                  <button
                    className="button button-small button-light"
                    onClick={() => void savePosition(true)}
                  >
                    Giữ vị trí tại đây
                  </button>
                </div>
              )}
              {notice && <div className="error-message">{notice}</div>}
              <div
                className={'reader-text' + (protectedChapter ? ' reader-text-protected' : '')}
                onCopy={protectedChapter ? (e) => e.preventDefault() : undefined}
                onCut={protectedChapter ? (e) => e.preventDefault() : undefined}
                onContextMenu={protectedChapter ? (e) => e.preventDefault() : undefined}
                onDragStart={protectedChapter ? (e) => e.preventDefault() : undefined}
                ref={bodyRef}
                style={{
                  fontSize: prefs.fontSize,
                  fontFamily: prefs.font === 'sans' ? 'var(--sans)' : 'var(--serif)',
                }}
              >
                {content.blocks.map((b) => (
                  <p id={b.id} data-reader-block key={b.id}>
                    {b.text}
                  </p>
                ))}
                {protectedChapter && (
                  <span className="reader-watermark" aria-hidden="true">
                    Wain Story · {user?.handle || user?.id.slice(0, 8)}
                  </span>
                )}
              </div>
              <div className="reader-bottom">
                {previous ? (
                  <Link className="button button-light" href={`/doc/${previous.id}`}>
                    Phần trước
                  </Link>
                ) : (
                  <Link className="button button-light" href={`/truyen/${content.storySlug}`}>
                    Về mục lục
                  </Link>
                )}
                {next ? (
                  <Link className="button" href={`/doc/${next.id}`}>
                    Đọc tiếp
                  </Link>
                ) : (
                  <Link className="button" href={`/truyen/${content.storySlug}`}>
                    Khép lại câu chuyện
                  </Link>
                )}
              </div>

              <div className="reader-progress">
                {user ? sync : 'Đăng nhập để lưu tiến độ và ghi chú giữa các thiết bị.'}
              </div>
            </div>
          )}
          {story && content && <><ContentReportButton storyId={story.id} chapterId={chapterId} /><StoryComments storyId={story.id} /></>}
        </div>
        <aside className="reader-settings-column">
          <section className="ornate-panel">
            <h2>
              <Settings2 />
              Tùy chỉnh đọc
            </h2>
            <label>Cỡ chữ</label>
            <div className="reader-size-controls">
              <button
                className="icon-button"
                aria-label="Giảm cỡ chữ"
                disabled={prefs.fontSize <= 15}
                onClick={() =>
                  preferences({ ...prefs, fontSize: Math.max(15, prefs.fontSize - 1) })
                }
              >
                <Minus size={18} />
              </button>
              <strong>{prefs.fontSize}</strong>
              <button
                className="icon-button"
                aria-label="Tăng cỡ chữ"
                disabled={prefs.fontSize >= 30}
                onClick={() =>
                  preferences({ ...prefs, fontSize: Math.min(30, prefs.fontSize + 1) })
                }
              >
                <Plus size={18} />
              </button>
            </div>
            <label>Kiểu nền</label>
            <div className="reader-theme-choices">
              {[
                ['light', 'Sáng'],
                ['dark', 'Tối'],
                ['sepia', 'Giấy'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={prefs.theme === id}
                  onClick={() => preferences({ ...prefs, theme: id })}
                >
                  {label}
                </button>
              ))}
            </div>
            <label htmlFor="reader-font-inline">Kiểu chữ</label>
            <select
              id="reader-font-inline"
              value={prefs.font || 'serif'}
              onChange={(e) => preferences({ ...prefs, font: e.target.value })}
            >
              <option value="serif">Lora</option>
              <option value="sans">Be Vietnam Pro</option>
            </select>
            <label>Chiều rộng dòng</label>
            <div className="reader-theme-choices">
              {[
                ['narrow', 'Hẹp'],
                ['normal', 'Vừa'],
                ['wide', 'Rộng'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={(prefs.width || 'normal') === id}
                  onClick={() => preferences({ ...prefs, width: id })}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
          <section className="ornate-panel">
            <h2>
              <BookOpen />
              Thông tin chương
            </h2>
            <dl>
              <div>
                <dt>Số từ</dt>
                <dd>
                  {content
                    ? content.blocks
                        .reduce((n, b) => n + b.text.trim().split(/\s+/).filter(Boolean).length, 0)
                        .toLocaleString('vi-VN')
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Thời gian đọc ước tính</dt>
                <dd>
                  {content
                    ? '~ ' +
                      Math.max(
                        1,
                        Math.ceil(
                          content.blocks.reduce(
                            (n, b) => n + b.text.trim().split(/\s+/).length,
                            0,
                          ) / 220,
                        ),
                      ) +
                      ' phút'
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Trạng thái</dt>
                <dd>
                  {content ? 'Đã đăng' : error?.code === 'CHAPTER_LOCKED' ? 'Chưa mở khóa' : '—'}
                </dd>
              </div>
            </dl>
          </section>
          {next && (
            <section className="ornate-panel">
              <h2>Chương tiếp theo</h2>
              <Link href={'/doc/' + next.id}>{next.title} →</Link>
            </section>
          )}
        </aside>
      </div>
      {panel && (
        <aside className="reader-aside">
          <div className="modal-top">
            <h3>{panel === 'chapters' ? 'Mục lục' : 'Cách bạn muốn đọc'}</h3>
            <button className="icon-button" aria-label="Đóng bảng" onClick={() => setPanel('')}>
              <X size={19} />
            </button>
          </div>
          {panel === 'chapters' &&
            chapters.map((c) => (
              <Link
                className="chapter-row"
                key={c.id}
                onClick={() => setPanel('')}
                href={`/doc/${c.id}`}
              >
                <span className="chapter-no">{c.sequence}</span>
                <strong>{c.title}</strong>
                {c.policy === 'COIN' && !c.unlocked && <CoinIcon size={14} />}
              </Link>
            ))}
          {panel === 'settings' && (
            <>
              <div className="field">
                <label>Cỡ chữ · {prefs.fontSize}px</label>
                <div className="reader-tools">
                  <button
                    className="button button-light"
                    onClick={() =>
                      preferences({ ...prefs, fontSize: Math.max(15, prefs.fontSize - 1) })
                    }
                  >
                    <Minus size={17} />
                  </button>
                  <button
                    className="button button-light"
                    onClick={() =>
                      preferences({ ...prefs, fontSize: Math.min(30, prefs.fontSize + 1) })
                    }
                  >
                    <Plus size={17} />
                  </button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="reader-theme">Màu nền</label>
                <select
                  id="reader-theme"
                  value={prefs.theme}
                  onChange={(e) => preferences({ ...prefs, theme: e.target.value })}
                >
                  <option value="light">Giấy sáng</option>
                  <option value="sepia">Giấy ấm</option>
                  <option value="dark">Đêm yên tĩnh</option>
                </select>
              </div>
              <p className="small">
                Khi đọc chương, hiệu ứng 3D được tắt để bạn tập trung vào câu chữ.
              </p>
            </>
          )}
        </aside>
      )}
    </div>
  );
}
