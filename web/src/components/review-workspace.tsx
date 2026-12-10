'use client';
import { Feather } from '@/components/pavilion-icons';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Highlighter, MessageSquareText, Check, Send, Trash2, ArrowLeft, Save, RefreshCw } from 'lucide-react';
import { useAuth } from './auth-provider';
import { api, post } from '@/lib/api';
type Anchor = { blockId: string; start: number; end: number; quote: string };
type Block = { id: string; type: string; text: string };
type Comment = {
  id: string;
  anchors: Anchor[];
  body: string;
  color: string;
  reviewer_name: string;
  reviewer_id: string;
  author_reply: string;
  addressed: boolean;
  created_at: string;
};
type Round = {
  id: string;
  round_number: number;
  draft_version: number;
  title: string;
  status: string;
  summary?: string;
  blocks: Block[];
};
type Feedback = {
  chapterId: string;
  storyTitle: string;
  authorName: string;
  currentStatus: string;
  latestRoundId: string | null;
  round: Round | null;
  rounds: Round[];
  comments: Comment[];
};
const labels: Record<string, string> = {
  SUBMITTED: 'Đang chờ duyệt',
  CHANGES_REQUESTED: 'Cần chỉnh sửa',
  APPROVED: 'Đã duyệt & công bố',
};
function marked(block: Block, comments: Comment[], active: string) {
  const highlights = comments.flatMap((c) =>
    c.anchors
      .filter((a) => a.blockId === block.id)
      .map((a) => ({ ...a, color: c.color, id: c.id })),
  );
  const points = [
    ...new Set([0, block.text.length, ...highlights.flatMap((a) => [a.start, a.end])]),
  ].sort((a, b) => a - b);
  return points.slice(0, -1).map((start, i) => {
    const end = points[i + 1],
      hits = highlights.filter((a) => a.start < end && a.end > start),
      hit = hits.find((a) => a.id === active) || hits[0];
    return hit ? (
      <mark
        className={'review-mark ' + hit.color + (hit.id === active ? ' active' : '')}
        key={start}
        data-comment={hit.id}
      >
        {block.text.slice(start, end)}
      </mark>
    ) : (
      <span key={start}>{block.text.slice(start, end)}</span>
    );
  });
}
export function ReviewWorkspace({
  chapterId,
  mode,
}: {
  chapterId: string;
  mode: 'admin' | 'author';
}) {
  const { user, loading } = useAuth();
  const admin = mode === 'admin',
    base = admin ? '/admin' : '/author';
  const [data, setData] = useState<Feedback | null>(null),
    [selectedRound, setSelectedRound] = useState(''),
    [selection, setSelection] = useState<Anchor[]>([]),
    [body, setBody] = useState(''),
    [color, setColor] = useState('yellow'),
    [note, setNote] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [active, setActive] = useState(''),
    [replies, setReplies] = useState<Record<string, string>>({});
  const textRef = useRef<HTMLDivElement>(null);
  const permitted = user && (admin ? user.role === 'ADMIN' : user.role === 'USER');
  const load = useCallback(async () => {
    const r = await api<Feedback>(
      `${base}/chapters/${chapterId}/review-feedback${selectedRound ? '?round=' + selectedRound : ''}`,
    );
    setData(r);
    setNote(r.round?.summary || '');
    setReplies(Object.fromEntries(r.comments.map((c) => [c.id, c.author_reply || ''])));
    setSelection([]);
    setActive('');
  }, [base, chapterId, selectedRound]);
  useEffect(() => {
    if (permitted) void load().catch((e) => setError(e.message));
  }, [load, permitted]);
  const current =
    !!data?.round &&
    data.latestRoundId === data.round.id &&
    data.currentStatus === 'SUBMITTED' &&
    data.round.status === 'SUBMITTED';
  function capture() {
    if (!admin || !current || !data?.round) return;
    const sel = window.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) {
      setSelection([]);
      return;
    }
    const range = sel.getRangeAt(0),
      container = textRef.current;
    if (!container?.contains(range.startContainer) || !container.contains(range.endContainer))
      return;
    const anchors: Anchor[] = [];
    for (const p of container.querySelectorAll<HTMLElement>('[data-review-block]')) {
      if (!range.intersectsNode(p)) continue;
      const text = p.textContent || '';
      let start = 0,
        end = text.length;
      if (p.contains(range.startContainer)) {
        const prefix = document.createRange();
        prefix.selectNodeContents(p);
        prefix.setEnd(range.startContainer, range.startOffset);
        start = prefix.toString().length;
      }
      if (p.contains(range.endContainer)) {
        const prefix = document.createRange();
        prefix.selectNodeContents(p);
        prefix.setEnd(range.endContainer, range.endOffset);
        end = prefix.toString().length;
      }
      if (end > start)
        anchors.push({
          blockId: p.dataset.reviewBlock!,
          start,
          end,
          quote: text.slice(start, end),
        });
    }
    setSelection(anchors);
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.round) return;
    setBusy(true);
    setError('');
    try {
      setData(
        await post<Feedback>(`/admin/chapters/${chapterId}/review-comments`, {
          roundId: data.round.id,
          anchors: selection,
          body,
          color,
        }),
      );
      setBody('');
      setSelection([]);
      window.getSelection()?.removeAllRanges();
      setNotice('Đã lưu highlight và nhận xét.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function decide(approve: boolean) {
    if (!data?.round) return;
    setBusy(true);
    setError('');
    try {
      await post(`/admin/chapters/${chapterId}/decision`, {
        approve,
        note,
        reviewRoundId: data.round.id,
      });
      await load();
      setNotice(
        approve
          ? 'Đã duyệt và công bố chương truyện.'
          : 'Đã gửi yêu cầu chỉnh sửa cùng phản hồi cho tác giả.',
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    setBusy(true);
    setError('');
    try {
      setData(
        await api<Feedback>(`/admin/chapters/${chapterId}/review-comments/${id}`, {
          method: 'DELETE',
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function reply(c: Comment, addressed: boolean) {
    setBusy(true);
    setError('');
    try {
      setData(
        await api<Feedback>(`/author/chapters/${chapterId}/review-comments/${c.id}/reply`, {
          method: 'PUT',
          body: JSON.stringify({ reply: replies[c.id] || '', addressed }),
        }),
      );
      setNotice('Đã lưu phản hồi của bạn.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function focus(c: Comment) {
    setActive(c.id);
    textRef.current
      ?.querySelector(`[data-review-block="${c.anchors[0]?.blockId}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  return (
    <div className="editorial-review-page">
      <header className="center-banner">
        <Feather />
        <div>
          <h1>{admin ? 'Phòng kiểm duyệt' : 'Phản hồi biên tập'}</h1>
          <p>
            {data?.storyTitle || 'Bản thảo chương truyện'}
            {data?.authorName ? ' · ' + data.authorName : ''}
          </p>
        </div>
        <Link
          className="review-back"
          href={admin ? '/quan-tri?view=reviews' : '/studio?chapter=' + chapterId}
        >
          <ArrowLeft size={16} />
          {admin ? 'Danh sách bản thảo' : 'Chỉnh sửa chương'}
        </Link>
      </header>
      {loading ? (
        <p className="loading-line">Đang mở bản thảo…</p>
      ) : !permitted ? (
        <div className="empty-state">
          <h2>{admin ? 'Bạn cần đăng nhập vào tài khoản quản trị viên' : 'Bạn cần đăng nhập vào tài khoản tác giả'}</h2>
          <Link className="button" href="/dang-nhap">
            Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="success-message">
              {notice}
            </p>
          )}
          <div className="review-topline">
            <div>
              <strong>{data?.round?.title || 'Chưa có lượt gửi duyệt'}</strong>
              {data?.round && (
                <span className="admin-badge">
                  {labels[data.round.status] || data.round.status}
                </span>
              )}
            </div>
            <label>
              Lịch sử gửi duyệt
              <select
                aria-label="Lượt gửi duyệt"
                value={data?.round?.id || ''}
                onChange={(e) => setSelectedRound(e.target.value)}
              >
                {data?.rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    Lần {r.round_number} · {labels[r.status] || r.status}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="icon-button"
              aria-label="Tải lại phản hồi"
              disabled={busy}
              onClick={() => void load().catch((e) => setError(e.message))}
            >
              <RefreshCw size={18} />
            </button>
          </div>
          {data?.round ? (
            <div className="review-workbench">
              <article className="ornate-panel review-manuscript">
                <div className="review-paper-heading">
                  <BookHeading admin={admin} current={current} />
                  <small>
                    Bản gửi lần {data.round.round_number} · Phiên bản nháp{' '}
                    {data.round.draft_version}
                  </small>
                </div>
                <h2>{data.round.title}</h2>
                <div
                  ref={textRef}
                  className="review-text"
                  onMouseUp={capture}
                  onTouchEnd={() => setTimeout(capture, 50)}
                  onKeyUp={capture}
                  onClick={(e) => {
                    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-comment]')
                      ?.dataset.comment;
                    if (id) setActive(id);
                  }}
                >
                  {data.round.blocks.map((b) => (
                    <p
                      key={b.id}
                      data-review-block={b.id}
                      className={
                        b.type === 'h2' || b.type === 'h3' ? 'review-paragraph-heading' : ''
                      }
                    >
                      {marked(b, data.comments, active)}
                    </p>
                  ))}
                </div>
              </article>
              <aside className="review-feedback-column">
                {admin && current && (
                  <form className="ornate-panel review-add-comment" onSubmit={add}>
                    <h2>
                      <Highlighter />
                      Đánh dấu & Nhận xét
                    </h2>
                    <p className="review-help">
                      Bôi chọn một hoặc nhiều dòng trên bản thảo để ghi nhận xét.
                    </p>
                    {selection.length ? (
                      <blockquote>{selection.map((a) => a.quote).join(' … ')}</blockquote>
                    ) : (
                      <p className="review-selection-empty">Chưa chọn đoạn văn</p>
                    )}
                    <div className="review-color-picker">
                      {[
                        ['yellow', 'Vàng'],
                        ['pink', 'Hồng'],
                        ['purple', 'Tím'],
                      ].map(([id, label]) => (
                        <button
                          type="button"
                          key={id}
                          className={id}
                          aria-label={'Highlight màu ' + label.toLowerCase()}
                          aria-pressed={color === id}
                          onClick={() => setColor(id)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      aria-label="Nhận xét đoạn đã chọn"
                      required
                      maxLength={1500}
                      rows={4}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Điểm cần sửa và gợi ý cho tác giả…"
                    />
                    <button className="button" disabled={busy || !selection.length}>
                      <Save size={17} />
                      Lưu nhận xét
                    </button>
                  </form>
                )}
                <section className="ornate-panel review-comments">
                  <h2>
                    <MessageSquareText />
                    Nhận xét ({data.comments.length})
                  </h2>
                  {data.comments.map((c) => (
                    <article key={c.id} className={active === c.id ? 'selected' : ''}>
                      <header>
                        <strong>{c.reviewer_name}</strong>
                        <span className={'admin-badge ' + (c.addressed ? 'green' : '')}>
                          {c.addressed ? 'Tác giả đã xử lý' : 'Cần xem lại'}
                        </span>
                      </header>
                      <button
                        type="button"
                        className={'review-quote ' + c.color}
                        onClick={() => focus(c)}
                      >
                        {c.anchors.map((a) => a.quote).join(' … ')}
                      </button>
                      <p>{c.body}</p>
                      <small>{new Date(c.created_at).toLocaleString('vi-VN')}</small>
                      {admin ? (
                        <>
                          {c.author_reply && (
                            <div className="author-review-reply">
                              <strong>Tác giả phản hồi</strong>
                              <p>{c.author_reply}</p>
                            </div>
                          )}
                          {current && c.reviewer_id === user?.id && (
                            <button
                              className="review-delete"
                              type="button"
                              disabled={busy}
                              onClick={() => void remove(c.id)}
                            >
                              <Trash2 size={14} />
                              Xóa nhận xét
                            </button>
                          )}
                        </>
                      ) : (
                        <div className="review-reply-form">
                          <textarea
                            aria-label={'Phản hồi nhận xét ' + c.id}
                            maxLength={1500}
                            value={replies[c.id] || ''}
                            onChange={(e) => setReplies({ ...replies, [c.id]: e.target.value })}
                            placeholder="Bạn đã sửa như thế nào?"
                          />
                          <div className="actions">
                            <button
                              className="button button-light button-small"
                              type="button"
                              disabled={busy}
                              onClick={() => void reply(c, c.addressed)}
                            >
                              Lưu phản hồi
                            </button>
                            <button
                              className="button button-small"
                              type="button"
                              disabled={busy}
                              onClick={() => void reply(c, !c.addressed)}
                            >
                              <Check size={15} />
                              {c.addressed ? 'Mở lại' : 'Đã xử lý'}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                  {!data.comments.length && (
                    <p className="review-help">Chưa có nhận xét theo đoạn.</p>
                  )}
                </section>
                {data.round.summary && (
                  <section className="ornate-panel review-summary">
                    <h2>Nhận xét chung</h2>
                    <p>{data.round.summary}</p>
                  </section>
                )}
                {admin && current && (
                  <section className="ornate-panel review-decision">
                    <h2>
                      <Feather />
                      Quyết định kiểm duyệt
                    </h2>
                    <textarea
                      aria-label="Nhận xét chung của quản trị viên"
                      maxLength={2000}
                      rows={4}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Nhận xét chung hoặc yêu cầu sửa…"
                    />
                    <button
                      className="button"
                      type="button"
                      disabled={busy}
                      onClick={() => void decide(true)}
                    >
                      <Check size={18} />
                      Duyệt & công bố
                    </button>
                    <button
                      className="button button-light"
                      type="button"
                      disabled={busy}
                      onClick={() => void decide(false)}
                    >
                      <Send size={17} />
                      Gửi lại tác giả chỉnh sửa
                    </button>
                  </section>
                )}
                {!admin && (
                  <Link className="button review-edit-link" href={'/studio?chapter=' + chapterId}>
                    <Feather size={17} />
                    {data.currentStatus === 'SUBMITTED'
                      ? 'Về phòng sáng tác'
                      : 'Sửa bản nháp & gửi duyệt lại'}
                  </Link>
                )}
              </aside>
            </div>
          ) : (
            <div className="empty-state">
              <MessageSquareText />
              <h2>Chưa có phản hồi kiểm duyệt</h2>
              <p>Gửi chương từ phòng sáng tác để bắt đầu kiểm duyệt.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
function BookHeading({ admin, current }: { admin: boolean; current: boolean }) {
  return (
    <span className="review-paper-label">
      <Highlighter size={17} />
      {admin && current ? 'Bôi chọn đoạn để highlight' : 'Bản chụp nội dung đã gửi kiểm duyệt'}
    </span>
  );
}
