'use client';
import dynamic from 'next/dynamic';
const Experience = dynamic(() => import('./book-experience'), {
  ssr: false,
  loading: () => <div className="book-loading">Đang mở cuốn sách…</div>,
});
export function BookPreview(props: {
  coverUrl: string;
  title: string;
  synopsis: string;
  author: string;
}) {
  return <Experience {...props} />;
}
