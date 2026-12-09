'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bookmark, Star, ChevronRight, ChevronLeft } from 'lucide-react';
import type { Story } from '@/lib/types';
import { api } from '@/lib/api';
import { useAuth } from './auth-provider';
import { useBookRotation } from './use-book-rotation';

function ShelfDetails({ book }: { book: Story }) {
  const { user, loading } = useAuth();
  const [saved, setSaved] = useState<boolean | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setSaved(null);
    setError('');
    if (!user) {
      setSaved(false);
      return;
    }
    api<{ saved: boolean }>('/stories/' + book.id)
      .then((result) => {
        if (active) setSaved(result.saved);
      })
      .catch(() => {
        if (active) setError('Chưa tải được trạng thái tủ sách.');
      });
    return () => {
      active = false;
    };
  }, [book.id, user]);
  async function save() {
    if (!user) {
      location.href = '/dang-nhap?next=' + encodeURIComponent('/#ke-sach');
      return;
    }
    if (saved || busy || saved === null) return;
    setBusy(true);
    setError('');
    try {
      await api('/me/library/' + book.id, { method: 'POST' });
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="shelf-label">
      <h3>{book.title}</h3>
      <p>
        <span>Tác giả</span> {book.authorName}
      </p>
      <p>
        <span>Thể loại</span> {book.genre}
      </p>
      <div className="shelf-rating" aria-label="Chưa có đánh giá">
        <span aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} size={18} />
          ))}
        </span>
        <small>Chưa có đánh giá</small>
      </div>
      <div className="shelf-actions">
        <Link href={'/truyen/' + book.slug}>Đọc ngay</Link>
        <button
          onClick={() => void save()}
          disabled={loading || busy || (!!user && saved === null) || saved === true}
        >
          <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
          {busy ? 'Đang thêm…' : saved ? 'Đã thêm vào tủ sách' : 'Thêm vào tủ sách'}
        </button>
      </div>
      {error && (
        <p className="shelf-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export function MoonShelf({ stories }: { stories: Story[] }) {
  const rotation = useBookRotation(stories.length, 3000);
  const book = stories[rotation.index];
  if (!book) return null;
  const relative = (step: number) => (rotation.index + stories.length + step) % stories.length;
  return (
    <section id="ke-sach" className="moon-shelf wrap" aria-label="Thư viện 3D" {...rotation.events}>
      <header>
        <h2>Thư viện 3D</h2>
        <span>Kệ sách</span>
      </header>
      <div className="shelf-room">
        <div className="shelf-stage" key={book.id}>
          {stories.length > 1 && (
            <>
              <img className="shelf-left" alt="" src={stories[relative(-1)].coverUrl} />
              <img className="shelf-right" alt="" src={stories[relative(1)].coverUrl} />
            </>
          )}
          <Link href={'/truyen/' + book.slug} className="shelf-volume">
            <img src={book.coverUrl} alt={'Bìa ' + book.title} />
          </Link>
        </div>
        <div className="shelf-details">
          <ShelfDetails key={book.id} book={book} />
          {stories.length > 1 && (
            <div className="shelf-controls">
              <button aria-label="Sách trước" onClick={() => rotation.select(relative(-1))}>
                <ChevronLeft />
              </button>
              <div className="shelf-dots">
                {stories.map((s, i) => (
                  <button
                    key={s.id}
                    aria-label={'Xem ' + s.title}
                    aria-pressed={i === rotation.index}
                    onClick={() => rotation.select(i)}
                  />
                ))}
              </div>
              <button aria-label="Sách tiếp theo" onClick={() => rotation.select(relative(1))}>
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
