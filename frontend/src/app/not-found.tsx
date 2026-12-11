import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="empty-state page-narrow">
      <h1>Chưa tìm thấy trang này</h1>
      <p>Hãy trở về thư viện và tìm một câu chuyện khác.</p>
      <Link className="button" href="/">
        Về khám phá
      </Link>
    </div>
  );
}
