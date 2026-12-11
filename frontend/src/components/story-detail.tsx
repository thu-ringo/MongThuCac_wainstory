'use client';
import { BookOpen } from '@/components/pavilion-icons';
import { CoinIcon } from '@/components/coin-icon';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bookmark, LockKeyhole, Check } from 'lucide-react';
import type { Story, Chapter } from '@/lib/types';
import { api } from '@/lib/api';
import { useAuth } from './auth-provider';
import { StoryTracking } from './tracking';
import { StoryComments } from './story-comments';
import { ContentReportButton } from './content-report-button';
export function StoryDetail({ story }: { story: Story }) {
  const { user } = useAuth();
  const [chapters, setChapters] = useState<Chapter[]>([]),
    [saved, setSaved] = useState(false),
    [error, setError] = useState('');
  const [continueId, setContinueId] = useState('');
  useEffect(() => {
    api<{ data: Chapter[] }>(`/stories/${story.id}/chapters`)
      .then((x) => setChapters(x.data))
      .catch((e) => setError(e.message));
    api<{ data: Story; saved: boolean }>(`/stories/${story.id}`)
      .then((x) => setSaved(x.saved))
      .catch(() => {});
    if (user)
      api<{ chapterId?: string }>(`/me/progress/${story.id}`)
        .then((x) => setContinueId(x.chapterId || ''))
        .catch(() => {});
  }, [story.id, user]);
  const save = async () => {
    if (!user) {
      location.href = `/dang-nhap?next=/truyen/${story.slug}`;
      return;
    }
    try {
      await api(`/me/library/${story.id}`, { method: saved ? 'DELETE' : 'POST' });
      setSaved(!saved);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <StoryTracking storyId={story.id} />
      <div className="story-actions">
        {chapters[0] && (
          <Link className="button" href={`/doc/${continueId || chapters[0].id}`}>
            <BookOpen size={18} />
            {continueId ? 'Tiếp tục đọc' : 'Bắt đầu đọc'}
          </Link>
        )}
        <button className="button button-light" onClick={save}>
          <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'Đã lưu thư viện' : 'Lưu vào thư viện'}
        </button>
      </div>
      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}
      <div className="chapter-section" id="muc-luc">
        <div className="chapter-heading">
          <h2>Mục lục</h2>
          <span className="small muted">
            {chapters.length} {story.sourceUrl ? 'phần đọc' : 'chương'}
          </span>
        </div>
        <div className="chapter-list">
          {chapters.map((c) => (
            <Link key={c.id} href={`/doc/${c.id}`} className="chapter-row">
              <span className="chapter-no">{String(c.sequence).padStart(2, '0')}</span>
              <span>
                <strong>{c.volumeTitle && <small>{c.volumeTitle} · </small>}{c.title}</strong>
                <small>
                  {c.sequence <= 3
                    ? 'Tự do khám phá'
                    : c.policy === 'COIN'
                      ? 'Mở một lần, đọc lại bất cứ lúc nào'
                      : 'Miễn phí cho thành viên'}
                </small>
              </span>
              <span className="chapter-access">
                {c.unlocked ? (
                  <>
                    <Check size={14} />
                    Đã mở
                  </>
                ) : c.policy === 'COIN' && c.sequence > 3 ? (
                  <>
                    <CoinIcon size={14} />
                    {c.coinPrice} xu
                  </>
                ) : c.sequence > 3 && !user ? (
                  <>
                    <LockKeyhole size={14} />
                    Đăng nhập
                  </>
                ) : (
                  <BookOpen size={14} />
                )}
              </span>
            </Link>
          ))}
          {!chapters.length && <div className="loading-line">Chưa có chương được công bố.</div>}
        </div>
      </div>
      <ContentReportButton storyId={story.id} />
      <StoryComments storyId={story.id} />
    </>
  );
}
