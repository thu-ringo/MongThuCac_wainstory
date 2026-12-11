'use client';
import { Feather, BookOpen } from '@/components/pavilion-icons';
import Link from 'next/link';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Plus,
  ImagePlus,
  X,
  Send,
  Save,
  Settings,
  Eye,
  Check,
  ChevronLeft,
  List,
  Users,
  Info,
  Image,
  Tags,
  CloudCheck,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { CoverCropper, type CoverAsset } from '@/components/cover-cropper';
import { StoryWorkspacePanel } from '@/components/story-workspace-panel';
import { PublicationSettings } from '@/components/publication-settings';
import { ChapterEditor } from '@/components/chapter-editor';
import { api, post } from '@/lib/api';
import { localDrafts, putDraft, dropDraft } from '@/lib/offline';
import type { Story, Chapter } from '@/lib/types';
type Draft = {
  id: string;
  title: string;
  html: string;
  version: number;
  policy: string;
  coinPrice: number;
  status: string;
};
const statuses: Record<string, string> = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  PUBLISHED: 'Đã phát hành',
  CHANGES_REQUESTED: 'Cần chỉnh sửa',
};
export default function Studio() {
  const { user, loading } = useAuth();
  const [publicationLocked,setPublicationLocked]=useState(false);
  const [stories, setStories] = useState<Story[]>([]),
    [selected, setSelected] = useState<Story | null>(null),
    [chapters, setChapters] = useState<Chapter[]>([]),
    [draft, setDraft] = useState<Draft | null>(null),
    [creating, setCreating] = useState(false),
    [title, setTitle] = useState(''),
    [synopsis, setSynopsis] = useState(''),
    [genre, setGenre] = useState('Văn học'),
    [cover, setCover] = useState<CoverAsset | null>(null),
    [file, setFile] = useState<File | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false),
    [saved, setSaved] = useState(''),
    [saving, setSaving] = useState(false);
  const [genreChoices, setGenreChoices] = useState([
    'Văn học',
    'Kỳ ảo',
    'Lãng mạn',
    'Ngôn tình',
    'Cổ trang',
    'Xuyên không',
    'Đời sống',
    'Phiêu lưu',
  ]);
  useEffect(() => {
    api<{ genres: string[] }>('/stories/taxonomy')
      .then((r) => setGenreChoices(r.genres))
      .catch(() => {});
  }, []);
  const [workspaceTab, setWorkspaceTab] = useState('chapters');
  const previewRef = useRef<HTMLDialogElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  useEffect(() => {
    if (previewOpen) previewRef.current?.showModal();
  }, [previewOpen]);
  const inputRef = useRef<HTMLInputElement>(null);
  const latest = useRef<Draft | null>(null),
    savingRef = useRef(false);
  latest.current = draft;
  const reload = useCallback(async () => {
    if (user?.role === 'USER') setStories((await api<{ data: Story[] }>('/author/stories')).data);
  }, [user]);
  useEffect(() => {
    void reload().catch((e) => setError(e.message));
  }, [reload]);
  const loadChapters = async (s: Story) => {
    setSelected(s);
    setDraft(null);setPublicationLocked(false);
    setDirty(false);
    setChapters((await api<{ data: Chapter[] }>(`/stories/${s.id}/chapters`)).data);
  };
  const choose = async (c: Chapter) => {
    if (dirty && !(await saveDraft())) return;
    setError('');
    const server = await api<Draft>(`/author/chapters/${c.id}/draft`);
    let local = user
      ? ((await localDrafts(user.id)).find((x) => x.key === user.id + ':' + c.id)?.body as
          Draft | undefined)
      : undefined;
    if (user) {
      try {
        const key = 'mtc:closing:' + user.id + ':' + c.id;
        const raw = localStorage.getItem(key);
        if (raw) {
          const closing = JSON.parse(raw) as Draft;
          if (closing.id === c.id && (!local || closing.version >= local.version)) {
            await putDraft(user.id, c.id, closing);
            local = closing;
          }
          localStorage.removeItem(key);
        }
      } catch {
        /* IndexedDB remains the primary local copy. */
      }
    }
    const different =
      local &&
      (local.html !== server.html ||
        local.title !== server.title ||
        local.policy !== server.policy ||
        local.coinPrice !== server.coinPrice);
    if (
      local &&
      different &&
      server.status !== 'SUBMITTED' &&
      (local.version === server.version ||
        window.confirm(
          'Có bản nháp trên thiết bị khác với bản máy chủ. Khôi phục nội dung trên thiết bị để xem lại trước khi lưu?',
        ))
    ) {
      setDraft({ ...local, version: server.version, status: server.status });
      setDirty(true);
      setSaved('Đã khôi phục bản lưu trên thiết bị.');
    } else {
      setDraft(server);
      setDirty(false);
      setSaved('');
    }
  };
  const deepLinkOpened = useRef('');
  useEffect(() => {
    if (user?.role !== 'USER' || !stories.length) return;
    const id = new URLSearchParams(window.location.search).get('chapter');
    if (!id || !/^[0-9a-f-]{36}$/i.test(id) || deepLinkOpened.current === user.id + ':' + id)
      return;
    deepLinkOpened.current = user.id + ':' + id;
    void (async () => {
      const c = (await api<{ data: Chapter }>('/chapters/' + id)).data;
      const s = stories.find((s) => s.id === c.storyId);
      if (!s) throw new Error('Không tìm thấy chương trong tác phẩm của bạn.');
      await loadChapters(s);
      await choose(c);
      setWorkspaceTab('chapters');
    })().catch((e) => setError(e.message));
  }, [stories, user]);
  const saveDraft = useCallback(async () => {
    const snapshot = latest.current;
    if (!snapshot) return false;
    if (savingRef.current) return false;
    savingRef.current = true;
    setSaving(true);
    try {
      const value = await api<{ version: number }>(`/author/chapters/${snapshot.id}/draft`, {
        method: 'PUT',
        body: JSON.stringify(snapshot),
      });
      setDraft((current) => {
        if (current?.id !== snapshot.id) return current;
        return { ...current, version: value.version };
      });
      if (
        latest.current?.id === snapshot.id &&
        latest.current.html === snapshot.html &&
        latest.current?.title === snapshot.title &&
        latest.current?.policy === snapshot.policy &&
        latest.current?.coinPrice === snapshot.coinPrice
      ) {
        setDirty(false);
        if (user) {
          try {
            localStorage.removeItem('mtc:closing:' + user.id + ':' + snapshot.id);
          } catch {}
          await dropDraft(user.id, snapshot.id);
        }
      } else if (user && latest.current?.id === snapshot.id) {
        await putDraft(user.id, snapshot.id, { ...latest.current, version: value.version });
      }
      setSaved(
        `Đã lưu lúc ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`,
      );
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [user]);
  useEffect(() => {
    if (!dirty || draft?.status === 'SUBMITTED') return;
    const timer = setTimeout(() => void saveDraft(), 1800);
    return () => clearTimeout(timer);
  }, [
    draft?.html,
    draft?.title,
    draft?.policy,
    draft?.coinPrice,
    dirty,
    saveDraft,
    draft?.version,
    draft?.status,
  ]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    const checkpoint = () => {
      const current = latest.current;
      if (!dirty || !user || !current) return;
      try {
        localStorage.setItem('mtc:closing:' + user.id + ':' + current.id, JSON.stringify(current));
      } catch {}
    };
    const onHidden = () => {
      if (document.hidden) checkpoint();
    };
    window.addEventListener('pagehide', checkpoint);
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('beforeunload', handler);
    return () => {
      window.removeEventListener('beforeunload', handler);
      window.removeEventListener('pagehide', checkpoint);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [dirty, user]);
  useEffect(() => {
    if (dirty && draft && user)
      void putDraft(user.id, draft.id, draft).catch(() =>
        setError('Không lưu được bản dự phòng trên thiết bị. Hãy lưu bản nháp lên máy chủ.'),
      );
  }, [dirty, draft, user]);
  useEffect(() => {
    const online = () => {
      if (latest.current) void saveDraft();
    };
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [saveDraft]);
  const edit = (patch: Partial<Draft>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setDirty(true);
    setError('');
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await post<{ data: Story }>('/author/stories', {
        title,
        synopsis,
        genre,
        coverId: cover?.id || null,
      });
      setCreating(false);
      setTitle('');
      setSynopsis('');
      setCover(null);
      await reload();
      await loadChapters(result.data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const add = async () => {
    if (!selected) return;
    if (dirty && !(await saveDraft())) return;
    setBusy(true);
    try {
      const result = await post<{ id: string }>(`/author/stories/${selected.id}/chapters`);
      const list = (await api<{ data: Chapter[] }>(`/stories/${selected.id}/chapters`)).data;
      setChapters(list);
      setDraft(await api<Draft>(`/author/chapters/${result.id}/draft`));
      setDirty(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      if (dirty && !(await saveDraft())) return;
      await post(`/author/chapters/${draft.id}/submit`);
      setDraft((d) => (d ? { ...d, status: 'SUBMITTED' } : d));
      setDirty(false);
      setSaved('Đã gửi kiểm duyệt. Bản đang phát hành không bị thay đổi.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      if (f.size > 10 * 1024 * 1024) {
        setError('Ảnh gốc tối đa 10 MB.');
        return;
      }
      if (!f.type.startsWith('image/')) {
        setError('Vui lòng chọn một hình ảnh.');
        return;
      }
      setFile(f);
    }
    e.target.value = '';
  };
  if (user?.role === 'ADMIN')
    return (
      <div className="empty-state">
        <h1>Khu vực quản trị</h1>
        <Link className="button" href="/quan-tri">
          Mở bảng điều khiển
        </Link>
      </div>
    );
  return (
    <div className="wrap studio-workspace moon-writing">
      <div className="page-header">
        <h1>
          <Feather /> Viết truyện
        </h1>
        <p>Nơi lưu giữ những câu chuyện của riêng bạn</p>
      </div>
      {loading ? (
        <div className="loading-line">Đang mở bàn viết…</div>
      ) : !user ? (
        <div className="empty-state">
          <Feather />
          <h3>Câu chuyện của bạn bắt đầu ở đây</h3>
          <Link href="/dang-nhap?next=/studio" className="button">
            Đăng nhập để sáng tác
          </Link>
        </div>
      ) : (
        <div className="studio-layout moon-writing-layout">
          <aside className="studio-sidebar writing-library">
            <h2 className="writing-panel-title">
              <ChevronLeft size={18} />
              Quản lý tác phẩm
            </h2>
            {selected && (
              <div className="studio-story-summary">
                <img
                  src={selected.coverUrl}
                  alt={'Bìa ' + selected.title}
                  width={76}
                  height={125}
                />
                <div>
                  <h2>{selected.title}</h2>
                  <span className="workspace-pill">
                    {statuses[selected.status] || selected.status}
                  </span>
                  <p>{chapters.length} chương</p>
                </div>
              </div>
            )}
            <label className="sr-only" htmlFor="writing-story">
              Chọn tác phẩm
            </label>
            <select
              id="writing-story"
              value={selected?.id || ''}
              onChange={async (e) => {
                const story = stories.find((s) => s.id === e.target.value);
                if (story && (!dirty || (await saveDraft()))) {
                  await loadChapters(story);
                  setWorkspaceTab('chapters');
                }
              }}
            >
              <option value="" disabled>
                Chọn tác phẩm của bạn
              </option>
              {stories.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <div className="writing-create-actions">
              <button
                className="button button-small"
                disabled={!selected || busy}
                onClick={() => {
                  setWorkspaceTab('chapters');
                  void add();
                }}
              >
                <Plus size={17} />
                Thêm chương
              </button>
              <button
                className="icon-button"
                aria-label="Tạo truyện mới"
                title="Tạo truyện mới"
                onClick={() => {
                  setCreating(true);
                  setError('');
                }}
              >
                <Plus size={20} />
              </button>
            </div>
            <nav className="studio-sections writing-sections" aria-label="Quản lý tác phẩm">
              {[
                [List, 'chapters', 'Danh sách chương'],
                [Info, 'information', 'Thông tin tác phẩm'],
                [Users, 'characters', 'Nhân vật'],
                [Image, 'cover', 'Bìa và hình ảnh'],
                [Settings, 'settings', 'Cài đặt đăng tải'],
              ].map(([Icon, id, label]) => {
                const Symbol = Icon as typeof List;
                return (
                  <button
                    key={String(id)}
                    disabled={!selected}
                    className={workspaceTab === id ? 'selected' : ''}
                    onClick={() => setWorkspaceTab(String(id))}
                  >
                    <Symbol size={16} />
                    {String(label)}
                  </button>
                );
              })}
            </nav>
            <div className="draft-chapters writing-chapters">
              <h3>
                Danh sách chương <small>({chapters.length})</small>
              </h3>
              {chapters.map((c) => (
                <button
                  key={c.id}
                  className={draft?.id === c.id ? 'selected' : ''}
                  onClick={() => {
                    setWorkspaceTab('chapters');
                    void choose(c);
                  }}
                >
                  <BookOpen size={16} />
                  <span>
                    {/^(chương|phần)\s*\d/i.test(c.title) ? c.title : `${c.sequence}. ${c.title}`}
                    <small>{statuses[c.status] || c.status}</small>
                  </span>
                  {['PUBLISHED', 'APPROVED'].includes(c.status) && (
                    <Check className="chapter-published" size={16} />
                  )}
                </button>
              ))}
              {!chapters.length && (
                <p className="small muted">Chương đầu tiên đang chờ bạn viết.</p>
              )}
            </div>
          </aside>
          <div className="writing-main">
            {error && (
              <div className="error-message" role="alert">
                {error}
              </div>
            )}
            {selected && workspaceTab !== 'chapters' ? (
              <StoryWorkspacePanel
                key={selected.id + workspaceTab}
                story={selected}
                tab={workspaceTab}
                onUpdated={(story) => {
                  setSelected(story);
                  void reload();
                }}
              />
            ) : !selected ? (
              <div className="panel empty-state">
                <Feather />
                <h3>Câu chuyện của bạn bắt đầu tại đây</h3>
                <p>Chọn tác phẩm hoặc tạo truyện mới để bắt đầu viết.</p>
                <button className="button" onClick={() => setCreating(true)}>
                  Tạo truyện mới
                </button>
              </div>
            ) : !draft ? (
              <div className="panel empty-state">
                <BookOpen />
                <h3>Mở một trang viết mới</h3>
                <p>Chọn một chương bên trái hoặc thêm chương mới.</p>
                <button className="button" disabled={busy} onClick={() => void add()}>
                  <Plus size={17} />
                  Thêm chương
                </button>
              </div>
            ) : (
              <section className="writing-editor-card studio-manuscript">
                <header className="writing-editor-heading">
                  <h2>
                    <Feather size={20} />
                    {draft.title || 'Chương chưa đặt tên'}
                  </h2>
                  <div className="writing-save-state">
                    <span className="workspace-pill">{statuses[draft.status] || draft.status}</span>
                    <small>
                      <CloudCheck size={15} />
                      {saving
                        ? 'Đang lưu…'
                        : dirty
                          ? 'Đang chờ tự lưu…'
                          : saved || 'Bản nháp đã được tải'}
                    </small>
                  </div>
                  <div className="writing-editor-actions">
                    <button
                      className="button button-light button-small"
                      disabled={saving || (draft.status === 'SUBMITTED' || publicationLocked)}
                      onClick={() => void saveDraft()}
                    >
                      <Save size={16} />
                      Lưu
                    </button>
                    <button
                      className="button button-light button-small"
                      onClick={() => setPreviewOpen(true)}
                    >
                      <Eye size={16} />
                      Xem trước
                    </button>
                    <button
                      className="button button-small"
                      disabled={busy || saving || (draft.status === 'SUBMITTED' || publicationLocked)}
                      onClick={() => void submit()}
                    >
                      <Send size={16} />
                      {(draft.status === 'SUBMITTED' || publicationLocked) ? 'Chờ duyệt' : 'Gửi duyệt'}
                    </button>
                  </div>
                </header>
                <ChapterEditor
                  key={draft.id}
                  initialHtml={draft.html}
                  title={draft.title}
                  onChange={(html) => edit({ html })}
                  readOnly={(draft.status === 'SUBMITTED' || publicationLocked)}
                />
                <footer className="writing-counts">
                  <span>
                    Số từ:{' '}
                    {draft.html
                      .replace(/<[^>]+>/g, ' ')
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean)
                      .length.toLocaleString('vi-VN')}
                    <i />
                    Số ký tự: {draft.html.replace(/<[^>]+>/g, '').length.toLocaleString('vi-VN')}
                  </span>
                  <span>
                    <CloudCheck size={15} />
                    Tự động lưu thay đổi
                  </span>
                </footer>
                <dialog
                  className="writing-preview"
                  ref={previewRef}
                  onClose={() => setPreviewOpen(false)}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) e.currentTarget.close();
                  }}
                >
                  <div className="modal-top">
                    <h2>Đọc thử chương</h2>
                    <button
                      className="icon-button"
                      aria-label="Đóng xem trước"
                      onClick={() => previewRef.current?.close()}
                    >
                      <X />
                    </button>
                  </div>
                  {previewOpen && (
                    <ChapterEditor
                      key={draft.id + draft.html}
                      initialHtml={draft.html}
                      title={draft.title}
                      onChange={() => {}}
                      readOnly
                    />
                  )}
                </dialog>
              </section>
            )}
          </div>
          {selected && draft && workspaceTab === 'chapters' && (
            <aside className="writing-options">
              <section className="writing-option-card">
                <h2>
                  <Settings size={19} />
                  Cài đặt chương
                </h2>
                <div className="field">
                  <label htmlFor="chapter-title">
                    Tên chương <span>*</span>
                  </label>
                  <input
                    id="chapter-title"
                    value={draft.title}
                    disabled={(draft.status === 'SUBMITTED' || publicationLocked)}
                    onChange={(e) => edit({ title: e.target.value })}
                    maxLength={200}
                  />
                </div>
                <div className="writing-status">
                  <span>Trạng thái</span>
                  <span className="workspace-pill">{statuses[draft.status] || draft.status}</span>
                </div>
                <div className="field draft-policy">
                  <label htmlFor="policy">Quyền đọc</label>
                  <select
                    id="policy"
                    value={draft.policy}
                    disabled={draft.policy === 'PUBLIC_PREVIEW' || (draft.status === 'SUBMITTED' || publicationLocked)}
                    onChange={(e) =>
                      edit({ policy: e.target.value, coinPrice: e.target.value === 'COIN' ? 1 : 0 })
                    }
                  >
                    {draft.policy === 'PUBLIC_PREVIEW' ? (
                      <option value="PUBLIC_PREVIEW">Ba chương đầu · Đọc trải nghiệm</option>
                    ) : (
                      <>
                        <option value="MEMBER_FREE">Miễn phí cho thành viên</option>
                        <option value="COIN">Mở bằng xu</option>
                      </>
                    )}
                  </select>
                </div>
                {draft.policy === 'COIN' && (
                  <div className="field">
                    <label htmlFor="chapter-price">Giá đọc chương</label>
                    <select
                      id="chapter-price"
                      aria-label="Giá xu"
                      value={draft.coinPrice}
                      disabled={(draft.status === 'SUBMITTED' || publicationLocked)}
                      onChange={(e) => edit({ coinPrice: +e.target.value })}
                    >
                      <option value={1}>1 xu</option>
                      <option value={2}>2 xu</option>
                    </select>
                  </div>
                )}
                <p className="writing-review-hint">
                  Chương sẽ được đăng sau khi quản trị viên duyệt.
                </p>
              </section>
              <PublicationSettings key={draft.id} chapterId={draft.id} storyId={selected.id} disabled={draft.status === 'SUBMITTED'} onLocked={setPublicationLocked} />
              <section className="writing-option-card">
                <h2>
                  <Tags size={19} />
                  Thể loại & thông tin
                </h2>
                <span className="workspace-pill">{selected.genre}</span>
                <button
                  className="writing-text-link"
                  onClick={() => setWorkspaceTab('information')}
                >
                  Chỉnh sửa thông tin tác phẩm →
                </button>
              </section>
              <section className="writing-option-card">
                <h2>
                  <ImagePlus size={19} />
                  Bìa & hình ảnh
                </h2>
                <button className="writing-cover-link" onClick={() => setWorkspaceTab('cover')}>
                  <img src={selected.coverUrl} alt="" />
                  <span>
                    <ImagePlus size={24} />
                    Quản lý ảnh bìa
                  </span>
                </button>
              </section>
              <section className="writing-option-card writing-feedback">
                <h2>
                  <Feather size={19} />
                  Phản hồi biên tập
                </h2>
                {draft.status === 'CHANGES_REQUESTED' && (
                  <p>Chương cần chỉnh sửa. Xem các đoạn được đánh dấu trước khi gửi lại.</p>
                )}
                <Link href={'/studio/phan-hoi/' + draft.id}>Xem highlight & phản hồi →</Link>
              </section>
            </aside>
          )}
        </div>
      )}

      {creating && (
        <div className="modal-backdrop">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="story-create-title"
          >
            <div className="modal-top">
              <h2 id="story-create-title">Một câu chuyện mới</h2>
              <button className="icon-button" aria-label="Đóng" onClick={() => setCreating(false)}>
                <X />
              </button>
            </div>
            <form onSubmit={create}>
              <div className="field">
                <label htmlFor="story-title">Tên truyện</label>
                <input
                  id="story-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                  maxLength={200}
                  placeholder="Đặt tên cho thế giới của bạn"
                />
              </div>
              <div className="field">
                <label htmlFor="story-synopsis">Đôi dòng giới thiệu</label>
                <textarea
                  id="story-synopsis"
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                  required
                  minLength={20}
                  maxLength={2000}
                  placeholder="Câu chuyện bắt đầu từ đâu?"
                />
              </div>
              <div className="field">
                <label htmlFor="genre">Thể loại</label>
                <select id="genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
                  {genreChoices.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Bìa truyện · 9:16</label>
                <button
                  type="button"
                  className="upload-tile"
                  onClick={() => inputRef.current?.click()}
                >
                  {cover ? (
                    <img src={cover.url} alt="Bìa vừa chỉnh" width={90} height={160} />
                  ) : (
                    <ImagePlus size={30} />
                  )}
                  <div>
                    <strong>{cover ? 'Thay ảnh bìa' : 'Chọn ảnh bìa'}</strong>
                    <p>Ảnh sẽ qua bước cắt khung 9:16.</p>
                  </div>
                </button>
                <input
                  className="sr-only"
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  onChange={pick}
                />
              </div>
              {error && <div className="error-message">{error}</div>}
              <div className="modal-actions">
                <button className="button" disabled={busy}>
                  {busy ? 'Đang tạo…' : 'Tạo truyện'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {file && (
        <CoverCropper
          file={file}
          onClose={() => setFile(null)}
          onSave={(asset) => {
            setCover(asset);
            setFile(null);
          }}
        />
      )}
    </div>
  );
}
