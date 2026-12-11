'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  UserRound,
  Library,
  Heart,
  Clock3,
  Coins,
  Settings,
  Headphones,
  Bell,
  Wallet,
  Flag,
  ChartNoAxesCombined,
} from 'lucide-react';
import { useAuth } from './auth-provider';
export function ReaderCenterShell({
  title,
  description,
  icon: Icon = Library,
  children,
  dark = true,
}: {
  title: string;
  description: string;
  icon?: typeof Library;
  children: React.ReactNode;
  dark?: boolean;
}) {
  const { user } = useAuth();
  return (
    <div className={'reader-center account-night ' + (dark ? 'center-night' : '')}>
      <aside className="center-sidebar">
        <div className="center-identity">
          <Link href="/tai-khoan" className="center-avatar">
            {user?.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <UserRound size={42} />}
          </Link>
          <h2>{user?.displayName || 'Khách ghé thăm'}</h2>
          <p>{user?.handle ? '@' + user.handle : 'Wain Story'}</p>
          <span>
            {!user ? 'Khách' : user.role === 'ADMIN' ? 'Quản trị viên' : 'Độc giả & Tác giả'}
          </span>
        </div>
        <Suspense fallback={<nav aria-label="Góc cá nhân">Đang mở menu…</nav>}>
          <AccountNavigation />
        </Suspense>
      </aside>
      <div className="center-main">
        <header className="center-banner">
          <Icon />
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

function AccountNavigation() {
  const { user } = useAuth();
  const path = usePathname(),
    params = useSearchParams();
  const [hash, setHash] = useState('');
  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [path]);
  function selected(href: string) {
    if (href === '/thu-vien?tab=favorites')
      return path === '/thu-vien' && params.get('tab') === 'favorites';
    if (href === '/thu-vien') return path === '/thu-vien' && params.get('tab') !== 'favorites';
    if (href === '/vi-xu#lich-su') return path === '/vi-xu' && hash === '#lich-su';
    if (href === '/vi-xu') return path === '/vi-xu' && hash !== '#lich-su';
    if (href === '/tai-khoan?edit=1') return path === '/tai-khoan' && params.get('edit') === '1';
    if (href === '/tai-khoan') return path === '/tai-khoan' && params.get('edit') !== '1';
    return path === href;
  }
  return (
    <nav aria-label="Góc cá nhân">
      {[
        [UserRound, 'Thông tin cá nhân', '/tai-khoan'],
        [Library, 'Thư viện cá nhân', '/thu-vien'],
        [Heart, 'Truyện yêu thích', '/thu-vien?tab=favorites'],
        [Clock3, 'Lịch sử giao dịch', '/vi-xu#lich-su'],
        [Coins, 'Nạp xu', '/vi-xu'],
        ...(user?.role === 'USER' ? [[Wallet, 'Hoàn tiền & Đối soát', '/hoan-tien']] : []),
        ...(user?.role === 'USER' ? [[ChartNoAxesCombined, 'Thu nhập tác giả', '/thu-nhap']] : []),
        ...(user?.role === 'USER' ? [[Wallet, 'Rút thu nhập', '/rut-tien']] : []),
        [Bell, 'Thông báo', '/thong-bao'],
        [Headphones, 'Hỗ trợ & Liên hệ', '/ho-tro'],
        [Flag, 'Báo cáo của tôi', '/bao-cao'],
        [Settings, 'Cài đặt tài khoản', '/bao-mat'],
      ].map(([Icon, label, href]) => {
        const Symbol = Icon as typeof Library;
        return (
          <Link
            href={String(href)}
            key={String(label)}
            className={selected(String(href)) ? 'selected' : ''}
            onClick={() => setHash(new URL(String(href), window.location.origin).hash)}
          >
            <Symbol size={20} />
            {String(label)}
          </Link>
        );
      })}
    </nav>
  );
}
