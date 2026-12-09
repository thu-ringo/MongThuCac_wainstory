'use client';
import { useEffect, useState } from 'react';
import { CoverCropper, type CoverAsset } from './cover-cropper';
import { api } from '@/lib/api';
import type { Story } from '@/lib/types';
type Notes = { characters: string; privateNotes: string; version: number };
export function StoryWorkspacePanel({
  story,
  tab,
  onUpdated,
}: {
  story: Story;
  tab: string;
  onUpdated: (s: Story) => void;
}) {
  const [title, setTitle] = useState(story.title),
    [synopsis, setSynopsis] = useState(story.synopsis),
    [genre, setGenre] = useState(story.genre),
    [cover, setCover] = useState<CoverAsset | null>(null),
    [file, setFile] = useState<File | null>(null);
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
  const [notes, setNotes] = useState<Notes | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    api<Notes>('/author/stories/' + story.id + '/workspace')
      .then((x) => {
        if (active) setNotes(x);
      })
      .catch(() => {
        if (active) setError('Chưa tải được ghi chú. Hãy mở lại tác phẩm.');
      });
    return () => {
      active = false;
    };
  }, [story.id]);
  async function save() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (tab === 'characters' || tab === 'settings') {
        if (!notes) return;
        setNotes(
          await api<Notes>('/author/stories/' + story.id + '/workspace', {
            method: 'PUT',
            body: JSON.stringify(notes),
          }),
        );
      } else {
        const result = await api<{ data: Story }>('/author/stories/' + story.id + '/information', {
          method: 'PUT',
          body: JSON.stringify({ title, synopsis, genre, coverId: cover?.id || null }),
        });
        onUpdated(result.data);
        setCover(null);
      }
      setNotice('Đã lưu thay đổi.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ornate-panel story-workspace-panel">
      <h2>
        {tab === 'information'
          ? 'Thông tin tác phẩm'
          : tab === 'characters'
            ? 'Nhân vật'
            : tab === 'cover'
              ? 'Bìa và hình ảnh'
              : 'Cài đặt đăng tải'}
      </h2>
      {tab === 'information' && (
        <>
          <label>
            Tên tác phẩm
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          </label>
          <label>
            Giới thiệu
            <textarea
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              maxLength={2000}
            />
          </label>
          <label>
            Thể loại
            <select value={genre} onChange={(e) => setGenre(e.target.value)}>
              {genreChoices.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {tab === 'characters' && (
        <label>
          Hồ sơ nhân vật
          <textarea
            className="character-notes"
            placeholder="Tên, vai trò, tính cách, mối quan hệ và hành trình của nhân vật…"
            value={notes?.characters || ''}
            disabled={!notes}
            maxLength={20000}
            onChange={(e) => setNotes((n) => (n ? { ...n, characters: e.target.value } : n))}
          />
        </label>
      )}
      {tab === 'cover' && (
        <>
          <img
            className="workspace-cover-preview"
            src={cover?.url || story.coverUrl}
            alt="Bìa tác phẩm"
            width={160}
            height={284}
          />
          <label>
            Chọn ảnh bìa
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  if (f.size > 10 * 1024 * 1024) setError('Ảnh tối đa 10 MB.');
                  else setFile(f);
                }
                e.target.value = '';
              }}
            />
          </label>
          <p>Ảnh qua bước cắt khung 9:16 trước khi lưu.</p>
        </>
      )}
      {tab === 'settings' && (
        <>
          <div className="publication-guide">
            <h3>Quy trình đăng tải</h3>
            <p>Lưu nháp → Gửi kiểm duyệt → Công bố</p>
            <p>
              Ba chương đầu được đọc trải nghiệm. Quyền đọc miễn phí hoặc giá 1–2 xu được đặt trong
              từng chương và duyệt cùng nội dung.
            </p>
          </div>
          <label>
            Ghi chú kế hoạch đăng tải
            <textarea
              value={notes?.privateNotes || ''}
              disabled={!notes}
              maxLength={20000}
              onChange={(e) => setNotes((n) => (n ? { ...n, privateNotes: e.target.value } : n))}
            />
          </label>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <button
        className="button"
        type="button"
        disabled={busy || ((tab === 'characters' || tab === 'settings') && !notes)}
        onClick={() => void save()}
      >
        {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
      </button>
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
    </section>
  );
}
