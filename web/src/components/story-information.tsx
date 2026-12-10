'use client';
import { Feather, BookOpen } from '@/components/pavilion-icons';
import { useEffect, useState } from 'react';
import { UserRound, Star, Bookmark, Share2, Check, UserPlus } from 'lucide-react';
import type { Story } from '@/lib/types';
import { api, post } from '@/lib/api';
import { useAuth } from './auth-provider';
type Metrics = {
  reads: number;
  saves: number;
  rating: number;
  rating_count: number;
  myRating: number;
  following: boolean;
};
export function StoryInformation({ story }: { story: Story }) {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<Metrics | null>(null),
    [ratingOpen, setRatingOpen] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [shared, setShared] = useState(false);
  useEffect(() => {
    api<Metrics>('/stories/' + story.id + '/metrics')
      .then(setMetrics)
      .catch(() => {});
  }, [story.id, user]);
  async function follow() {
    if (!user) {
      location.href = '/dang-nhap?next=/truyen/' + story.slug;
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('/me/following/' + story.ownerId, {
        method: metrics?.following ? 'DELETE' : 'POST',
      });
      setMetrics((m) => (m ? { ...m, following: !m.following } : m));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function rate(stars: number) {
    if (!user) {
      location.href = '/dang-nhap?next=/truyen/' + story.slug;
      return;
    }
    setBusy(true);
    setError('');
    try {
      setMetrics(await post<Metrics>('/stories/' + story.id + '/rating', { stars }));
      setRatingOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="story-information">
      <h1>
        <Feather />
        {story.title}
      </h1>
      <div className="story-author-line">
        <UserRound size={20} />
        <strong>{story.authorName}</strong>
        {user?.id !== story.ownerId && (
          <button
            className="button button-light button-small"
            disabled={busy}
            onClick={() => void follow()}
          >
            {metrics?.following ? <Check size={15} /> : <UserPlus size={15} />}{' '}
            {metrics?.following ? 'Đang theo dõi' : 'Theo dõi tác giả'}
          </button>
        )}
      </div>
      <div className="genre-chips">
        <span>{story.genre}</span>
        {story.paid && <span>Có chương trả xu</span>}
      </div>
      <div className="story-metrics">
        <div>
          <BookOpen />
          <strong>{metrics ? metrics.reads.toLocaleString('vi-VN') : '—'}</strong>
          <small>Lượt đọc</small>
        </div>
        <button onClick={() => setRatingOpen((v) => !v)}>
          <Star />
          <strong>{metrics?.rating_count ? Number(metrics.rating).toFixed(1) : '—'}</strong>
          <small>{metrics?.rating_count || 0} đánh giá</small>
        </button>
        <div>
          <Bookmark />
          <strong>{metrics ? metrics.saves.toLocaleString('vi-VN') : '—'}</strong>
          <small>Đã lưu</small>
        </div>
        <div>
          <BookOpen />
          <strong>{story.chapterCount}</strong>
          <small>Chương</small>
        </div>
      </div>
      {ratingOpen && (
        <div className="story-rating-picker">
          <span>Đánh giá của bạn</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} aria-label={n + ' sao'} disabled={busy} onClick={() => void rate(n)}>
              <Star fill={(metrics?.myRating || 0) >= n ? 'currentColor' : 'none'} />
            </button>
          ))}
        </div>
      )}
      <h2>
        <BookOpen size={21} />
        Giới thiệu
      </h2>
      <p className="story-description">{story.synopsis}</p>
      <button
        className="story-share"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.href);
            setShared(true);
          } catch {
            setError('Chưa sao chép được liên kết. Bạn có thể sao chép trên thanh địa chỉ.');
          }
        }}
      >
        <Share2 size={16} />
        {shared ? 'Đã sao chép liên kết' : 'Chia sẻ truyện'}
      </button>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
    </section>
  );
}
