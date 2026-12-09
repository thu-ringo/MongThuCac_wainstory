import Link from 'next/link';
import { Trophy, BookOpen, Bookmark } from 'lucide-react';
import { publicApi } from '@/lib/server';
import type { Story } from '@/lib/types';
export const dynamic = 'force-dynamic';
export default async function Ranking({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; metric?: string }>;
}) {
  const query = await searchParams,
    period = ['week', 'month', 'all'].includes(query.period || '') ? query.period! : 'week',
    metric = query.metric === 'saves' ? 'saves' : 'reads';
  let rows: { story: Story; score: number }[] = [],
    failed = false;
  try {
    rows = (
      await publicApi<{ data: typeof rows }>(
        '/stories/rankings?period=' + period + '&metric=' + metric,
      )
    ).data;
  } catch {
    failed = true;
  }
  const href = (p: string, m: string) =>
    '/bang-xep-hang?' + new URLSearchParams({ period: p, metric: m });
  return (
    <div className="ranking-page wrap">
      <header>
        <Trophy />
        <h1>Bảng xếp hạng</h1>
        <p>Những câu chuyện được độc giả tìm đọc và lưu giữ</p>
      </header>
      <nav className="ranking-filters" aria-label="Bộ lọc xếp hạng">
        <div>
          {[
            ['week', 'Tuần này'],
            ['month', '30 ngày'],
            ['all', 'Tất cả'],
          ].map(([id, label]) => (
            <Link
              key={id}
              href={href(id, metric)}
              aria-current={id === period ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
        <div>
          {[
            ['reads', 'Đọc nhiều'],
            ['saves', 'Lưu nhiều'],
          ].map(([id, label]) => (
            <Link
              key={id}
              href={href(period, id)}
              aria-current={id === metric ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
      </nav>
      {failed ? (
        <p role="alert">Chưa tải được bảng xếp hạng. Vui lòng thử lại.</p>
      ) : (
        <div className="ranking-list">
          {rows.map(({ story, score }, i) => (
            <article className="ornate-panel ranking-row" key={story.id}>
              <strong className="ranking-place">
                {i < 3 ? <Trophy /> : i + 1}
                {i < 3 && <span>{i + 1}</span>}
              </strong>
              <Link href={'/truyen/' + story.slug}>
                <img src={story.coverUrl} alt={story.title} width={80} height={142} />
              </Link>
              <div>
                <h2>
                  <Link href={'/truyen/' + story.slug}>{story.title}</Link>
                </h2>
                <p>
                  {story.authorName} · {story.genre}
                </p>
                <p className="ranking-description">{story.synopsis}</p>
              </div>
              <span className="ranking-score">
                {metric === 'reads' ? <BookOpen size={18} /> : <Bookmark size={18} />}
                <strong>{Number(score).toLocaleString('vi-VN')}</strong>
                {metric === 'reads' ? 'lượt đọc' : 'lượt lưu'}
              </span>
            </article>
          ))}
        </div>
      )}
      <p className="ranking-method">
        Lượt đọc tính theo phiên và chương từ thống kê đã được cho phép; lượt lưu tính theo tủ sách.
        Các truyện bằng điểm được xếp theo lần cập nhật.
      </p>
    </div>
  );
}
