import { BookOpen } from '@/components/pavilion-icons';
import Link from 'next/link';

import type { Story } from '@/lib/types';
export function StoryCard({ story, index = 0 }: { story: Story; index?: number }) {
  return (
    <article
      className="story-card"
      style={{ '--card-delay': `${index * 45}ms` } as React.CSSProperties}
    >
      <Link href={`/truyen/${story.slug}`} className="cover-link">
        <div className="book-cover">
          <img
            src={story.coverUrl}
            alt={`Bìa ${story.title}`}
            width={360}
            height={640}
            loading={index < 3 ? 'eager' : 'lazy'}
          />
          <span className="book-spine" />
        </div>
        <span className={`cover-badge ${story.paid ? 'paid' : ''}`}>
          {story.paid ? 'Có chương dùng xu' : 'Đọc miễn phí'}
        </span>
      </Link>
      <div className="card-genre">{story.genre}</div>
      <h3>
        <Link href={`/truyen/${story.slug}`}>{story.title}</Link>
      </h3>
      <p className="card-author">{story.authorName}</p>
      <p className="card-meta">
        <BookOpen size={14} />
        {story.chapterCount} {story.sourceUrl ? 'phần đọc' : 'chương'}
        <span>{story.sourceUrl ? 'Tác phẩm tuyển chọn' : 'Đang phát hành'}</span>
      </p>
    </article>
  );
}
