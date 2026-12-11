'use client';
import Link from 'next/link';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from './auth-provider';
import { ShieldCheck, X } from 'lucide-react';
import { api, post } from '@/lib/api';
type Data = Record<string, string | number | boolean | null | undefined>;
type Pending = {
  intent: string;
  data: Record<string, string>;
  password: string;
  details: string[];
  enabled: boolean;
  resolve: (token: string) => void;
  reject: (error: Error) => void;
};
const Context = createContext<{
  authorize: (intent: string, data: Data, password: string) => Promise<string>;
}>({
  authorize: async () => {
    throw new Error('Chưa mở được bước xác thực giao dịch.');
  },
});
export function FinanceAuthorizationProvider({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    { user } = useAuth();
  const epoch = useRef(0),
    preparing = useRef(false);
  const [pending, setPending] = useState<Pending | null>(null),
    [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    current = useRef<Pending | null>(null);
  useEffect(() => {
    current.current = pending;
    if (pending) {
      setCode('');
      setError('');
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [pending]);
  useEffect(() => {
    epoch.current++;
    current.current?.reject(new Error('Phiên xác nhận đã thay đổi.'));
    current.current = null;
    preparing.current = false;
    setPending(null);
    setCode('');
    setBusy(false);
    return () => {
      epoch.current++;
      current.current?.reject(new Error('Đã hủy xác thực giao dịch.'));
      current.current = null;
      preparing.current = false;
    };
  }, [path, user?.id]);
  function cancel() {
    if (busy) return;
    current.current?.reject(new Error('Đã hủy xác thực giao dịch.'));
    current.current = null;
    setPending(null);
    setCode('');
  }
  async function authorize(intent: string, raw: Data, password: string) {
    if (current.current || preparing.current)
      throw new Error('Hãy hoàn tất giao dịch đang xác nhận.');
    preparing.current = true;
    const generation = epoch.current;
    try {
      const data = Object.fromEntries(
        Object.entries(raw).map(([k, v]) => [k, v == null ? '' : String(v)]),
      );
      const preview = await post<{ details: string[]; mfaEnabled: boolean }>(
        '/me/transaction-authorizations/preview',
        { intent, data },
      );
      if (generation !== epoch.current) throw new Error('Phiên xác nhận đã thay đổi.');
      return await new Promise<string>((resolve, reject) => {
        const p = {
          intent,
          data,
          password,
          details: preview.details,
          enabled: preview.mfaEnabled,
          resolve,
          reject,
        };
        current.current = p;
        setPending(p);
      });
    } finally {
      if (generation === epoch.current) preparing.current = false;
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const active = current.current;
    if (!active) return;
    setBusy(true);
    setError('');
    try {
      const r = await post<{ token: string }>('/me/transaction-authorizations', {
        intent: active.intent,
        data: active.data,
        password: active.password,
        code,
      });
      if (current.current !== active) return;
      active.resolve(r.token);
      current.current = null;
      setPending(null);
      setCode('');
    } catch (e) {
      if (current.current === active) setError((e as Error).message);
    } finally {
      if (current.current === active || !current.current) setBusy(false);
    }
  }
  return (
    <Context.Provider value={{ authorize }}>
      {children}
      <dialog
        ref={dialog}
        className="security-transaction-dialog"
        onCancel={(e) => {
          e.preventDefault();
          cancel();
        }}
      >
        <button
          className="security-close"
          aria-label="Hủy xác nhận giao dịch"
          onClick={cancel}
          disabled={busy}
        >
          <X />
        </button>
        <h2>
          <ShieldCheck /> Xác nhận giao dịch
        </h2>
        {pending?.details.map((d, i) => (
          <p key={i}>{d}</p>
        ))}
        {pending?.enabled ? (
          <form onSubmit={submit}>
            <label>
              Mã từ ứng dụng xác thực
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="one-time-code"
                maxLength={24}
                required
                autoFocus
              />
            </label>
            {error && (
              <p role="alert" className="error-message">
                {error}
              </p>
            )}
            <div className="security-actions">
              <button
                type="button"
                className="button button-light"
                onClick={cancel}
                disabled={busy}
              >
                Hủy
              </button>
              <button className="button" disabled={busy || !code}>
                {busy ? 'Đang xác thực…' : 'Xác nhận'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <p>Hãy bật xác thực hai bước trước khi thực hiện giao dịch tài chính.</p>
            <Link className="button" href="/bao-mat" onClick={cancel}>
              Thiết lập bảo mật
            </Link>
          </>
        )}
      </dialog>
    </Context.Provider>
  );
}
export const useFinanceAuthorization = () => useContext(Context);
export async function checksum(file: File) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');
}
export function authorizedHeaders(token: string, extra: Record<string, string> = {}) {
  return { 'X-Transaction-Authorization': token, ...extra };
}
