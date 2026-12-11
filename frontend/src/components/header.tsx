'use client';
import { Trophy, BookOpen, Feather } from '@/components/pavilion-icons';
import { AccountMenu } from './account-menu';
import { CoinIcon } from '@/components/coin-icon';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { House, Bell, Headphones, Compass, Search, Coins, Library, Menu, X, LogOut, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from './auth-provider';
export function Header() {
  const { user, balance, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="Wain Story, trang chủ">
          <img className="moon-wordmark" src="/branding/wain-story-wordmark.webp" alt="Wain Story" />{' '}
        </Link>
        <form className="pavilion-search" action="/#kham-pha">
          <input
            aria-label="Tìm truyện"
            name="q"
            maxLength={200}
            placeholder="Tìm truyện, tác giả, thể loại…"
          />
          <button aria-label="Tìm truyện" type="submit">
            <Search size={18} />
          </button>
        </form>
        <nav className={open ? 'main-nav is-open' : 'main-nav'} aria-label="Điều hướng chính">
          <Link
            onClick={() => setOpen(false)}
            className={pathname === '/' ? 'active' : ''}
            href="/"
          >
            <House size={17} />
            Trang chủ
          </Link>
          <Link
            onClick={() => setOpen(false)}
            className={pathname === '/thu-vien' ? 'active' : ''}
            href="/thu-vien"
          >
            <Library size={17} />
            Thư viện
          </Link>
          {user?.role !== 'ADMIN' && (
            <Link
              onClick={() => setOpen(false)}
              className={pathname.startsWith('/studio') ? 'active' : ''}
              href="/studio"
            >
              <Feather size={17} />
              Viết truyện
            </Link>
          )}

          <Link
            href="/bang-xep-hang"
            className={pathname.startsWith('/bang-xep-hang') ? 'active' : ''}
            aria-current={pathname.startsWith('/bang-xep-hang') ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            <Trophy size={17} />
            Bảng xếp hạng
          </Link>
          {user?.role === 'ADMIN' && (
            <Link onClick={() => setOpen(false)} href="/quan-tri">
              <ShieldCheck size={17} />
              Kiểm duyệt
            </Link>
          )}
          {user && (
            <button
              className="mobile-logout"
              onClick={async () => {
                await logout();
                setOpen(false);
                router.push('/');
                router.refresh();
              }}
            >
              <LogOut size={17} />
              Đăng xuất
            </button>
          )}
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <Link className="coin-pill" href="/vi-xu">
                <CoinIcon size={17} />
                {balance}
                <span>xu</span>
              </Link>
              <Link className="header-bell icon-button" href="/thong-bao" aria-label="Thông báo">
                <Bell size={21} />
              </Link>
              <AccountMenu />
            </>
          ) : (
            <Link href="/dang-nhap" className="button button-small">
              Đăng nhập
            </Link>
          )}
          <button
            className="icon-button mobile-menu"
            aria-label={open ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
