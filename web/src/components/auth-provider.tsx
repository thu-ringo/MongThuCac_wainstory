'use client';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, post } from '@/lib/api';
import type { User } from '@/lib/types';
import { queued, clearUser, localDrafts } from '@/lib/offline';
type Auth = {
  user: User | null;
  loading: boolean;
  balance: number;
  refresh: () => Promise<void>;
  logout: () => Promise<boolean>;
};
const Context = createContext<Auth>({
  user: null,
  loading: true,
  balance: 0,
  refresh: async () => {},
  logout: async () => true,
});
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(0);
  const refresh = useCallback(async () => {
    try {
      const value = await api<{ user: User }>('/auth/me');
      setUser(value.user.id ? value.user : null);
      if (value.user.id) {
        const wallet = await api<{ balance: number }>('/me/wallet');
        setBalance(wallet.balance);
      } else setBalance(0);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const listener = () => void refresh();
    window.addEventListener('wallet-changed', listener);
    window.addEventListener('focus', listener);
    return () => {
      window.removeEventListener('wallet-changed', listener);
      window.removeEventListener('focus', listener);
    };
  }, [refresh]);
  const logout = async () => {
    if (user) {
      const pending = await queued(user.id).catch(() => []);
      const drafts = await localDrafts(user.id).catch(() => []);
      if (
        (pending.length || drafts.length) &&
        !window.confirm(
          'Bạn còn ghi chú hoặc bản nháp chưa đồng bộ. Đăng xuất sẽ xóa bản lưu trên thiết bị này. Tiếp tục?',
        )
      )
        return false;
      await post('/auth/logout');
      await clearUser(user.id).catch(() => {});
      try {
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith('mtc:closing:' + user.id + ':')) localStorage.removeItem(key);
        }
      } catch {}
    }
    setUser(null);
    setBalance(0);
    sessionStorage.clear();
    window.dispatchEvent(new Event('auth-logout'));
    return true;
  };
  return (
    <Context.Provider value={{ user, loading, balance, refresh, logout }}>
      {children}
    </Context.Provider>
  );
}
export const useAuth = () => useContext(Context);
