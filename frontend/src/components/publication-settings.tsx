'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, post } from '@/lib/api';
type Volume = { id: string; title: string; position: number; version: number };
type Settings = {
  version: number;
  volumeId: string | null;
  publishAt: string | null;
  volumes: Volume[];
  release: { id: string; title: string; publish_at: string } | null;
};
export function PublicationSettings({
  chapterId,
  storyId,
  disabled,
  onLocked,
}: {
  chapterId: string;
  storyId: string;
  disabled: boolean;
  onLocked: (value: boolean) => void;
}) {
  const [data, setData] = useState<Settings | null>(null),
    [at, setAt] = useState(''),
    [volume, setVolume] = useState(''),
    [title, setTitle] = useState(''),
    [position, setPosition] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    const r = await api<Settings>(`/author/chapters/${chapterId}/publication`);
    setData(r);
    setVolume(r.volumeId || '');
    if (r.publishAt) {
      const d = new Date(r.publishAt);
      setAt(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    } else setAt('');
    onLocked(!!r.release);
    setPosition(Math.max(0, ...r.volumes.map((v) => v.position)) + 1);
  }, [chapterId, onLocked]);
  useEffect(() => {
    setData(null);
    setError('');
    setNotice('');
    void load().catch((e) => setError(e.message));
  }, [load]);
  async function action(work: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
      await load();
      setNotice('Đã lưu cài đặt công bố.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="writing-option-card publication-settings">
      <h2>Lịch đăng & tập truyện</h2>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {data?.release ? (
        <>
          <p>
            Đã duyệt, chờ đăng:{' '}
            <strong>{new Date(data.release.publish_at).toLocaleString('vi-VN')}</strong>
          </p>
          <button
            type="button"
            className="button button-light"
            disabled={busy}
            onClick={() =>
              void action(() =>
                api(`/author/chapters/${chapterId}/publication/${data.release!.id}`, {
                  method: 'DELETE',
                }),
              )
            }
          >
            Hủy lịch để chỉnh sửa
          </button>
        </>
      ) : (
        data && (
          <>
            <label>
              Tập truyện
              <select
                disabled={disabled || busy}
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
              >
                <option value="">Chưa phân tập</option>
                {data.volumes.map((v) => (
                  <option key={v.id} value={v.id}>
                    Tập {v.position}: {v.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Thời điểm đăng
              <input
                type="datetime-local"
                disabled={disabled || busy}
                value={at}
                onChange={(e) => setAt(e.target.value)}
              />
            </label>
            <p className="small muted">
              Để trống để đăng khi được duyệt. Chỉ chương đã duyệt mới được đăng theo lịch.
            </p>
            <button
              type="button"
              className="button button-small"
              disabled={disabled || busy}
              onClick={() =>
                void action(() =>
                  api(`/author/chapters/${chapterId}/publication`, {
                    method: 'PUT',
                    body: JSON.stringify({
                      version: data.version,
                      volumeId: volume || null,
                      publishAt: at ? new Date(at).toISOString() : null,
                    }),
                  }),
                )
              }
            >
              Lưu lịch & tập
            </button>
          </>
        )
      )}
      <details>
        <summary>Quản lý các tập</summary>
        <label>
          Tên tập mới
          <input maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Thứ tự
          <input
            type="number"
            min={1}
            max={1000}
            value={position}
            onChange={(e) => setPosition(+e.target.value)}
          />
        </label>
        <button
          type="button"
          className="button button-small"
          disabled={busy || !title.trim()}
          onClick={() =>
            void action(async () => {
              await post(`/author/stories/${storyId}/volumes`, { title, position });
              setTitle('');
            })
          }
        >
          Thêm tập
        </button>
        {data?.volumes.map((v) => (
          <div className="volume-management" key={v.id}>
            <span>
              {v.position}. {v.title}
            </span>
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={() => {
                const name = window.prompt('Tên tập', v.title);
                if (name)
                  void action(() =>
                    api(`/author/stories/${storyId}/volumes/${v.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({
                        title: name,
                        position: v.position,
                        version: v.version,
                      }),
                    }),
                  );
              }}
            >
              Đổi tên
            </button>
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={() => {
                if (window.confirm('Xóa tập này? Chỉ xóa được tập chưa có chương.'))
                  void action(() =>
                    api(`/author/stories/${storyId}/volumes/${v.id}`, { method: 'DELETE' }),
                  );
              }}
            >
              Xóa
            </button>
          </div>
        ))}
      </details>
    </section>
  );
}
