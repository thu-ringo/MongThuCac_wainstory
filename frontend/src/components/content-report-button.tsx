'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Flag, X } from 'lucide-react';
import { useAuth } from './auth-provider';
import { AutoTextarea } from './auto-textarea';
import { post } from '@/lib/api';
export function ContentReportButton({
  storyId,
  chapterId,
  commentId,
}: {
  storyId: string;
  chapterId?: string;
  commentId?: string;
}) {
  const { user } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null),
    mutation = useRef('');
  const [category, setCategory] = useState('COPYRIGHT'),
    [details, setDetails] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (!mutation.current) mutation.current = crypto.randomUUID();
      await post('/me/reports', {
        storyId,
        chapterId: chapterId || null,
        commentId: commentId || null,
        targetKind: commentId ? 'COMMENT' : chapterId ? 'CHAPTER' : 'STORY',
        category,
        details,
        mutationId: mutation.current,
      });
      setDetails('');
      mutation.current = '';
      setSent(true);
      dialog.current?.close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="text-link content-report-button"
        onClick={() => {
          setError('');
          dialog.current?.showModal();
        }}
      >
        <Flag size={15} /> Báo cáo
      </button>
      {sent && (
        <span role="status" className="muted">
          Đã gửi báo cáo
        </span>
      )}
      <dialog ref={dialog} className="security-transaction-dialog content-report-dialog">
        <button
          type="button"
          className="security-close"
          aria-label="Đóng báo cáo"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>
          <Flag /> Báo cáo nội dung
        </h2>
        {user ? (
          <form onSubmit={submit}>
            <label>
              Loại vi phạm
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  mutation.current = '';
                }}
              >
                <option value="COPYRIGHT">Bản quyền</option>
                <option value="SPAM">Spam</option>
                <option value="HARASSMENT">Quấy rối hoặc xúc phạm</option>
                <option value="OTHER">Khác</option>
              </select>
            </label>
            <label>
              Mô tả và căn cứ
              <AutoTextarea
                value={details}
                onChange={(e) => {
                  setDetails(e.target.value);
                  mutation.current = '';
                }}
                minLength={10}
                maxLength={2000}
                required
              />
            </label>
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <button className="button" disabled={busy}>
              Gửi báo cáo
            </button>
            <Link href="/bao-cao">Theo dõi báo cáo của tôi</Link>
          </form>
        ) : (
          <Link className="button" href="/dang-nhap">
            Đăng nhập để gửi báo cáo
          </Link>
        )}
      </dialog>
    </>
  );
}
