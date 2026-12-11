'use client';
import Link from 'next/link';
import { useBookRotation } from './use-book-rotation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Story } from '@/lib/types';
export function Pavilion({ stories }: { stories: Story[] }) {
  const { index, select, paused, toggle, events } = useBookRotation(
    Math.max(1, stories.length),
    3000,
  );
  const active = stories[index];
  const count = Math.max(1, stories.length);
  const href = active ? '/truyen/' + active.slug : '#kham-pha';
  return (
    <section className="pavilion pavilion-centered">
      <div className="pavilion-title">
        <h1>
          <img
            className="wain-hero-logo"
            src="/branding/wain-story-logo.webp"
            alt="Wain Story"
            width={1536}
            height={1024}
            fetchPriority="high"
          />
        </h1>
        <p>Chuyến hành trình qua những câu chuyện</p>
      </div>
      <div className="pavilion-row">
        <div className="banner-surround">
          <div className="banner-wings" aria-hidden="true">
            {[stories[(index + count - 1) % count], stories[(index + 1) % count]].map(
              (s, i) => s && <img key={i} src={s.coverUrl} alt="" />,
            )}
          </div>
          <div className="pavilion-banner" {...events}>
            <img
              key={index}
              className={active ? 'actual-cover' : 'romance-art'}
              src={active ? active.coverUrl : '/mtc-romance.webp'}
              alt={active ? 'Bìa ' + active.title : ''}
            />
            <div className="pavilion-copy" key={'copy' + index}>
              <small>{active?.genre || 'TUYỂN TẬP'}</small>
              <h2>{active?.title || 'Thư phòng tháng này'}</h2>
              <p>{active?.synopsis || 'Khám phá những câu chuyện trong thư viện Wain Story.'}</p>
              <Link href={href}>{active ? 'Đọc ngay' : 'Khám phá truyện'} →</Link>
            </div>
            {stories.length > 0 && (
              <>
                <button
                  aria-label="Truyện trước"
                  onClick={() => select((index + count - 1) % count)}
                >
                  <ChevronLeft />
                </button>
                <button aria-label="Truyện tiếp theo" onClick={() => select((index + 1) % count)}>
                  <ChevronRight />
                </button>
              </>
            )}
          </div>
          <div className="banner-dots">
            {stories.map((s, i) => (
              <button
                key={s.id}
                aria-label={'Giới thiệu ' + s.title}
                aria-pressed={i === index}
                onClick={() => select(i)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
