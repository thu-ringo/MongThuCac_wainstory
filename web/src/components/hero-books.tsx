'use client';
import { BookOpen } from '@/components/pavilion-icons';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, MousePointer2 } from 'lucide-react';
import type { Story } from '@/lib/types';
import { BookPreview } from './book-preview';
export function HeroBooks({ stories }: { stories: Story[] }) {
  const [index, setIndex] = useState(0);
  const selected = stories[index];
  if (!selected) return null;
  const left = stories[(index + 1) % stories.length],
    right = stories[(index + 2) % stories.length];
  return (
    <div className="hero-gallery">
      <div className="gallery-halo" />
      <div className="gallery-orbit" />
      <div className="gallery-side-book side-left" aria-hidden="true">
        <img src={left.coverUrl} alt="" />
      </div>
      <div className="gallery-side-book side-right" aria-hidden="true">
        <img src={right.coverUrl} alt="" />
      </div>
      <div className="gallery-plinth" />
      <div className="gallery-main" key={selected.id}>
        <BookPreview
          coverUrl={selected.coverUrl}
          title={selected.title}
          synopsis={selected.synopsis}
          author={selected.authorName}
        />
      </div>
      <div className="gallery-caption">
        <span className="gallery-index">
          0{index + 1} <i>/ 0{stories.length}</i>
        </span>
        <Link href={`/truyen/${selected.slug}`}>
          <strong>{selected.title}</strong>
          <span>
            {selected.authorName}
            <ArrowUpRight size={15} />
          </span>
        </Link>
      </div>
      <div className="gallery-selectors" role="group" aria-label="Chọn sách nổi bật">
        {stories.map((s, i) => (
          <button
            key={s.id}
            aria-label={`Xem bìa ${s.title}`}
            aria-pressed={index === i}
            onClick={() => setIndex(i)}
          >
            <span />0{i + 1}
          </button>
        ))}
      </div>
      <span className="gallery-note">
        <MousePointer2 size={13} /> Xoay bìa. Mở trang. Bắt đầu một hành trình.
      </span>
      <span className="gallery-stamp">
        <BookOpen size={15} /> MỘT GÓC THƯ VIỆN
      </span>
    </div>
  );
}
