'use client';
import Link from 'next/link';
import { useAuth } from './auth-provider';
import { Suspense } from 'react';
import { AdminNavigation } from './admin-navigation';
import {
  House,
  BookOpen,
  Feather,
  Library,
  UserRound,
  ChartNoAxesCombined,
  Wallet,
  Settings,
  Files,
} from 'lucide-react';
export function PavilionWorkspace({
  kind,
  children,
  onEdit,
}: {
  kind: 'admin' | 'profile';
  children: React.ReactNode;
  onEdit?: () => void;
}) {
  const admin = kind === 'admin';
  const { user } = useAuth();
  const links = admin
    ? [
        [House, 'Tổng quan', '#tong-quan'],
        [Files, 'Bản thảo chờ duyệt', '#ban-thao'],
        [BookOpen, 'Kho truyện', '/#kham-pha'],
        [ChartNoAxesCombined, 'Thống kê đọc', '/thong-ke'],
        [Settings, 'Tài khoản', '/tai-khoan'],
      ]
    : [
        [UserRound, 'Trang cá nhân', '#ho-so'],
        [UserRound, 'Hồ sơ của tôi', '#ho-so'],
        [Feather, 'Tác phẩm của tôi', '#tac-pham'],
        [Library, 'Tủ sách', '#tu-sach'],
        [BookOpen, 'Lịch sử đọc', '#lich-su-doc'],
        [Files, 'Ghi chú & Đánh giá', '#ghi-chu'],
        [Wallet, 'Giao dịch mua', '/vi-xu'],
        [Settings, 'Cài đặt tài khoản', '#ho-so'],
      ];
  return (
    <div className={'pavilion-workspace ' + kind + '-workspace'}>
      <aside className="workspace-sidebar">
        <Link href="/" className="workspace-logo">
          <img src="/moon-wordmark.webp" alt="Mộng Thư Các" width={220} height={48} />
        </Link>
        <p>{admin ? 'Quản trị hệ thống' : 'Trang cá nhân'}</p>
        <nav aria-label={admin ? 'Điều hướng quản trị' : 'Điều hướng hồ sơ'}>
          {admin ? (
            <Suspense fallback={<span>Đang mở menu…</span>}>
              <AdminNavigation />
            </Suspense>
          ) : (
            links
              .filter(([, label]) => user?.role !== 'ADMIN' || label !== 'Tác phẩm của tôi')
              .map(([Icon, label, href]) => {
                const Symbol = Icon as typeof House;
                if (!admin && String(label) === 'Cài đặt tài khoản' && onEdit)
                  return (
                    <button type="button" key={String(label)} onClick={onEdit}>
                      <Symbol size={19} />
                      {String(label)}
                    </button>
                  );
                return (
                  <Link href={String(href)} key={String(label)}>
                    <Symbol size={19} />
                    {String(label)}
                  </Link>
                );
              })
          )}
        </nav>
      </aside>
      <div className="workspace-content">{children}</div>
    </div>
  );
}
