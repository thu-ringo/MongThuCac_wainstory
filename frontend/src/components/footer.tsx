'use client';
import { useAuth } from './auth-provider';
import Link from 'next/link';
export function Footer() {
  const { user } = useAuth();
  return (
    <footer className="footer">
      <div>
        <Link href="/" className="footer-brand">
          <img src="/branding/wain-story-wordmark.webp" alt="Wain Story" width={300} height={64} />
        </Link>
        <p>
          Chuyến hành trình qua những câu chuyện.
          <br />
          Lưu giữ những câu chuyện, kết nối những người yêu truyện.
        </p>
      </div>
      <div className="footer-links">
        <strong>Khám phá</strong>
        <Link href="/#kham-pha">Kho truyện</Link>
        <Link href="/#the-loai">Thể loại</Link>
        <Link href="/#ke-sach">Thư viện 3D</Link>
      </div>
      <div className="footer-links">
        <strong>Thành viên</strong>
        {user?.role === 'ADMIN' ? (
          <Link href="/quan-tri">Trang quản trị</Link>
        ) : (
          <Link href="/studio">Viết truyện</Link>
        )}
        <Link href="/thu-vien">Tủ sách của tôi</Link>
        <Link href="/tai-khoan">Tài khoản</Link>
        <Link href="/ho-tro">Hỗ trợ & Liên hệ</Link>
      </div>
    </footer>
  );
}
