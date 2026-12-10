'use client';
import { AutoTextarea } from './auto-textarea';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MessageCircle, Send, UserRound } from 'lucide-react';
import { api, post } from '@/lib/api';
import { useAuth } from './auth-provider';
type Comment = { id: string; body: string; displayName: string; createdAt: string };
export function StoryComments({ storyId }: { storyId: string }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<Comment[]>([]),
    [total, setTotal] = useState(0),
    [body, setBody] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api<{ data: Comment[]; total?: number }>('/stories/' + storyId + '/comments')
      .then((r) => {
        if (active) {
          setRows(r.data);
          setTotal(r.total ?? r.data.length);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [storyId]);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await post('/stories/' + storyId + '/comments', { body });
      setBody('');
      const result = await api<{ data: Comment[]; total?: number }>(
        '/stories/' + storyId + '/comments',
      );
      setRows(result.data);
      setTotal(result.total ?? result.data.length);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ornate-panel reader-comments">
      <h2>
        <MessageCircle />
        Bình luận ({total.toLocaleString('vi-VN')})
      </h2>
      {user ? (
        <form className="story-comment-composer" onSubmit={send}>
          <div className="comment-avatar" aria-hidden="true">
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <UserRound size={22} />}
          </div>
          <div className="comment-input-row">
            <AutoTextarea
              aria-label="Bình luận của bạn"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              minLength={2}
              maxLength={2000}
              placeholder="Viết bình luận của bạn…"
              rows={1}
            />
            <button className="button button-small" disabled={busy || body.trim().length < 2}>
              <Send size={16} />
              Gửi
            </button>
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
      {rows.map((r) => (
        <article key={r.id}>
          <UserRound size={28} />
          <div>
            <strong>{r.displayName}</strong>
            <small>{new Date(r.createdAt).toLocaleString('vi-VN')}</small>
            <p>{r.body}</p>
          </div>
        </article>
      ))}
    </section>
  );
}
