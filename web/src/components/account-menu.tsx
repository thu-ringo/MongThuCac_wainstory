'use client';
import { BookOpen } from '@/components/pavilion-icons';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { UserRound, Library, LogOut, Coins, Wallet, Settings, ShieldCheck, Headphones, Bell } from 'lucide-react';
import { useAuth } from './auth-provider';
export function AccountMenu() {
  const { user, logout } = useAuth();
  const details = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname(),
    router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!details.current?.contains(e.target as Node) && details.current)
        details.current.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && details.current?.open) {
        details.current.open = false;
        details.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  useEffect(() => {
    if (details.current) details.current.open = false;
  }, [pathname]);
  if (!user) return null;
  const close = () => {
    if (details.current) details.current.open = false;
  };
  async function exit() {
    setBusy(true);
    setError('');
    try {
      const done = await logout();
      if (done) {
        close();
        router.push('/');
        router.refresh();
      }
    } catch {
      setError('Chưa thể đăng xuất. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details ref={details} className="account-dropdown">
      <summary className="avatar" aria-label="Mở menu tài khoản" title={user.displayName}>
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" width={34} height={34} />
        ) : (
          user.displayName.charAt(0)
        )}
      </summary>
      <nav className="account-popup" aria-label="Tài khoản của tôi">
        <div className="account-card-top">
          <div className="account-portrait">
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <UserRound size={32} />}
          </div>
          <div>
            <strong>{user.displayName}</strong>
            <span>{user.role === 'ADMIN' ? 'Quản trị viên' : 'Độc giả & Tác giả'}</span>
          </div>
        </div>
        <Link href="/tai-khoan" onClick={close}>
          <UserRound size={18} />
          Thông tin cá nhân
        </Link>
        <Link href="/thu-vien" onClick={close}>
          <Library size={18} />
          Tủ truyện
        </Link>
        <Link href="/vi-xu#lich-su" onClick={close}>
          <Coins size={18} />
          Lịch sử nạp xu
        </Link>
        {user.role === 'USER' && (
          <Link href="/rut-tien" onClick={close}>
            <Wallet size={18} />
            Rút thu nhập
          </Link>
        )}
        <Link href="/thong-bao" onClick={close}>
          <Bell size={18} />
          Thông báo
        </Link>
        {user.role === 'ADMIN' && (
          <Link href="/quan-tri" onClick={close}>
            <ShieldCheck size={18} />
            Trang quản trị
          </Link>
        )}
        <Link href="/tai-khoan?edit=1" onClick={close}>
          <Settings size={18} />
          Cài đặt
        </Link>
        <Link href="/ho-tro" onClick={close}>
          <Headphones size={18} />
          Hỗ trợ & Liên hệ
        </Link>
        <button type="button" disabled={busy} onClick={() => void exit()}>
          <LogOut size={18} />
          {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </button>
        {error && <p role="alert">{error}</p>}
      </nav>
    </details>
  );
}
