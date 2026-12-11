'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, UserRound, ThumbsUp, Reply, Trash2 } from 'lucide-react';
import { api, post } from '@/lib/api';
import { useAuth } from './auth-provider';
import { AutoTextarea } from './auto-textarea';
import { ContentReportButton } from './content-report-button';
type Comment = {
  id: string;
  body: string;
  displayName: string;
  createdAt: string;
  parentId?: string | null;
  deleted?: boolean;
  likes: number;
  liked: boolean;
  replyCount: number;
  canDelete: boolean;
};
type Page = { data: Comment[]; total: number; nextCursor: string | null };
export function StoryComments({ storyId }: { storyId: string }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<Comment[]>([]),
    [total, setTotal] = useState(0),
    [cursor, setCursor] = useState<string | null>(null),
    [body, setBody] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [generation, setGeneration] = useState(0),
    [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const mutation = useRef(''),
    epoch = useRef(0);
  const load = useCallback(
    async (before: string | null = null, append = false) => {
      const version = epoch.current;
      setLoading(true);
      try {
        const r = await api<Page>(
          '/stories/' + storyId + '/comments' + (before ? '?before=' + before : ''),
        );
        if (version !== epoch.current) return;
        setRows((old) => (append ? [...old, ...r.data] : r.data));
        setTotal(r.total);
        setCursor(r.nextCursor);
      } finally {
        if (version === epoch.current) setLoading(false);
      }
    },
    [storyId, user?.id],
  );
  useEffect(() => {
    epoch.current++;
    mutation.current = '';
    setRows([]);
    setReplyTo(null);
    setCursor(null);
    setBody('');
    setError('');
    const version = epoch.current;
    void load().catch((e) => {
      if (version === epoch.current) setError(e.message);
    });
    return () => {
      epoch.current++;
    };
  }, [load]);
  async function changed() {
    await load();
    setGeneration((x) => x + 1);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (!mutation.current) mutation.current = crypto.randomUUID();
      await post('/stories/' + storyId + '/comments', {
        body,
        parentId: replyTo?.id || null,
        mutationId: mutation.current,
      });
      mutation.current = '';
      setBody('');
      setReplyTo(null);
      await changed();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function reply(id: string, name: string) {
    setReplyTo({ id, name });
    mutation.current = '';
    document.getElementById('comment-input-' + storyId)?.focus();
  }
  return (
    <section className="ornate-panel reader-comments">
      <h2>
        <MessageCircle /> Bình luận ({total.toLocaleString('vi-VN')})
      </h2>
      {user ? (
        <form className="story-comment-composer" onSubmit={send}>
          <div className="comment-avatar" aria-hidden="true">
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <UserRound size={22} />}
          </div>
          <div className="comment-composer-main">
            {replyTo && (
              <p className="comment-reply-target">
                Trả lời {replyTo.name}
                <button
                  type="button"
                  onClick={() => {
                    setReplyTo(null);
                    mutation.current = '';
                  }}
                >
                  Hủy trả lời
                </button>
              </p>
            )}
            <div className="comment-input-row">
              <AutoTextarea
                id={'comment-input-' + storyId}
                aria-label="Bình luận của bạn"
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  mutation.current = '';
                }}
                minLength={2}
                maxLength={2000}
                required
                placeholder="Viết bình luận của bạn…"
                rows={1}
              />
              <button className="button button-small" disabled={busy || body.trim().length < 2}>
                <Send size={16} /> Gửi
              </button>
            </div>
          </div>
        </form>
      ) : (
        <Link href="/dang-nhap">Đăng nhập để bình luận</Link>
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {rows.map((row) => (
        <CommentThread
          key={row.id + ':' + generation}
          storyId={storyId}
          row={row}
          onReply={reply}
          onChanged={changed}
        />
      ))}
      {cursor && (
        <button
          className="button button-light"
          disabled={loading}
          onClick={() => void load(cursor, true).catch((e) => setError(e.message))}
        >
          {loading ? 'Đang tải…' : 'Xem thêm bình luận'}
        </button>
      )}
      {!rows.length && !loading && <p>Chưa có bình luận. Hãy chia sẻ cảm nhận của bạn.</p>}
    </section>
  );
}
function CommentThread({
  storyId,
  row,
  onReply,
  onChanged,
}: {
  storyId: string;
  row: Comment;
  onReply: (id: string, name: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false),
    [replies, setReplies] = useState<Comment[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false);
  async function load(before: string | null = null) {
    setLoading(true);
    setError('');
    try {
      const r = await api<Page>(
        `/stories/${storyId}/comments?parentId=${row.id}` + (before ? '&before=' + before : ''),
      );
      setReplies((old) => (before ? [...old, ...r.data] : r.data));
      setCursor(r.nextCursor);
      setOpen(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="comment-thread">
      <CommentRow
        storyId={storyId}
        row={row}
        rootId={row.id}
        onReply={onReply}
        onChanged={onChanged}
      />
      {row.replyCount > 0 && (
        <button
          className="text-link comment-replies-toggle"
          disabled={loading}
          onClick={() => (open ? setOpen(false) : void load())}
        >
          {open ? 'Ẩn phản hồi' : `Xem ${row.replyCount} phản hồi`}
        </button>
      )}
      {open && (
        <div className="comment-replies">
          {replies.map((r) => (
            <CommentRow
              key={r.id}
              storyId={storyId}
              row={r}
              rootId={row.id}
              onReply={onReply}
              onChanged={onChanged}
            />
          ))}
          {cursor && (
            <button className="text-link" disabled={loading} onClick={() => void load(cursor)}>
              Xem thêm phản hồi
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
    </div>
  );
}
function CommentRow({
  storyId,
  row,
  rootId,
  onReply,
  onChanged,
}: {
  storyId: string;
  row: Comment;
  rootId: string;
  onReply: (id: string, name: string) => void;
  onChanged: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [likes, setLikes] = useState(row.likes || 0),
    [liked, setLiked] = useState(!!row.liked),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function like() {
    setBusy(true);
    setError('');
    try {
      const r = await api<{ likes: number; liked: boolean }>(
        `/stories/${storyId}/comments/${row.id}/like`,
        { method: liked ? 'DELETE' : 'POST' },
      );
      setLikes(r.likes);
      setLiked(r.liked);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!window.confirm('Xóa nội dung bình luận này? Các phản hồi liên quan vẫn được giữ.')) return;
    setBusy(true);
    try {
      await api(`/stories/${storyId}/comments/${row.id}`, { method: 'DELETE' });
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <article className="community-comment">
      <UserRound size={26} />
      <div className="community-comment-main">
        <strong>{row.displayName}</strong>
        <small>{new Date(row.createdAt).toLocaleString('vi-VN')}</small>
        <p>{row.body}</p>
        {!row.deleted && (
          <div className="comment-actions">
            <button
              type="button"
              aria-pressed={liked}
              disabled={!user || busy}
              onClick={() => void like()}
            >
              <ThumbsUp size={15} /> {likes.toLocaleString('vi-VN')}
            </button>
            {user && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onReply(rootId, row.displayName)}
              >
                <Reply size={15} /> Trả lời
              </button>
            )}
            {row.canDelete && (
              <button type="button" disabled={busy} onClick={() => void remove()}>
                <Trash2 size={15} /> Xóa
              </button>
            )}
            <ContentReportButton storyId={storyId} commentId={row.id} />
          </div>
        )}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
