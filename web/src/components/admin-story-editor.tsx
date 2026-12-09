'use client';
import { useEffect, useRef, useState } from 'react';
import { PenLine, Save, X } from 'lucide-react';
import { api } from '@/lib/api';
import type { Story } from '@/lib/types';
export function AdminStoryEditor({ id, onSaved }: { id: string; onSaved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [story, setStory] = useState<Story | null>(null),
    [genres, setGenres] = useState<string[]>([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    setError('');
    try {
      const [s, t] = await Promise.all([
        api<{ data: Story }>('/stories/' + id),
        api<{ genres: string[] }>('/stories/taxonomy'),
      ]);
      setStory(s.data);
      setGenres(t.genres);
      dialog.current?.showModal();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!story) return;
    setBusy(true);
    setError('');
    try {
      await api('/admin/workspace/stories/' + id, { method: 'PUT', body: JSON.stringify(story) });
      onSaved();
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
        className="icon-button"
        aria-label="Chỉnh sửa tác phẩm"
        onClick={() => void open()}
        disabled={busy}
      >
        <PenLine size={17} />
      </button>
      {error && !dialog.current?.open && <span role="alert">{error}</span>}
      <dialog ref={dialog} className="admin-edit-dialog" aria-label="Chỉnh sửa tác phẩm">
        <header>
          <h2>
            <PenLine size={22} />
            Chỉnh sửa tác phẩm
          </h2>
          <button
            className="icon-button"
            type="button"
            aria-label="Đóng chỉnh sửa tác phẩm"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </header>
        {story && (
          <form onSubmit={save}>
            <label>
              Tên tác phẩm
              <input
                required
                minLength={3}
                maxLength={200}
                value={story.title}
                onChange={(e) => setStory({ ...story, title: e.target.value })}
              />
            </label>
            <label>
              Thể loại
              <select
                value={story.genre}
                onChange={(e) => setStory({ ...story, genre: e.target.value })}
              >
                {genres.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <label>
              Trạng thái
              <select
                value={story.status}
                onChange={(e) => setStory({ ...story, status: e.target.value })}
              >
                <option value="PUBLISHED">Hiển thị công khai</option>
                <option value="DRAFT">Ẩn khỏi thư viện công khai</option>
              </select>
            </label>
            <label>
              Giới thiệu
              <textarea
                required
                minLength={20}
                maxLength={2000}
                rows={5}
                value={story.synopsis}
                onChange={(e) => setStory({ ...story, synopsis: e.target.value })}
              />
            </label>
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                className="button button-light"
                onClick={() => dialog.current?.close()}
              >
                Hủy
              </button>
              <button className="button" disabled={busy}>
                <Save size={17} />
                Lưu thay đổi
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
