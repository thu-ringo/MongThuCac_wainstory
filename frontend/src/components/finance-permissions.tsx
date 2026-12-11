'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {useFinanceAuthorization,authorizedHeaders} from './finance-authorization';

const labels: Record<string, string> = {
  VIEW: 'Xem tài chính',
  VERIFY_BANK: 'Xác minh ngân hàng',
  APPROVE: 'Duyệt yêu cầu rút',
  EXECUTE: 'Thực hiện chi',
  RECONCILE: 'Đối soát và chứng từ',
};
type Admin = { id: string; display_name: string; email: string };
type Data = {
  users: Admin[];
  permissions: string[];
  grants: { user_id: string; permission: string }[];
};
export function FinancePermissions() {
  const {authorize}=useFinanceAuthorization();
  const [mine, setMine] = useState<{
    owner: boolean;
    available: boolean;
    permissions: string[];
  } | null>(null);
  const [data, setData] = useState<Data | null>(null),
    [target, setTarget] = useState(''),
    [selected, setSelected] = useState<string[]>([]);
  const [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    void api<NonNullable<typeof mine>>('/admin/finance-permissions/me')
      .then(async (r) => {
        if (!active) return;
        setMine(r);
        if (r.owner) {
          const value = await api<Data>('/admin/finance-permissions');
          if (active) setData(value);
        }
      })
      .catch((e) => {
        if (active) setMessage(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  function choose(id: string) {
    setTarget(id);
    setPassword('');
    setSelected(data?.grants.filter((g) => g.user_id === id).map((g) => g.permission) || []);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const token=await authorize('FINANCE_GRANT',{id:target,permissions:[...new Set(selected)].sort().join(',')},password);
      await api('/admin/finance-permissions/' + target, {
        method: 'PUT',
        headers:authorizedHeaders(token),
        body: JSON.stringify({ permissions: selected, password }),
      });
      setPassword('');
      const r = await api<Data>('/admin/finance-permissions');
      setData(r);
      setSelected(r.grants.filter((g) => g.user_id === target).map((g) => g.permission));
      setMessage('Đã cập nhật quyền tài chính.');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ornate-panel">
      <h2>Phân quyền tài chính</h2>
      {mine && (
        <p>
          Quyền của bạn:{' '}
          {mine.permissions.map((p) => labels[p]).join(', ') || 'Chưa được cấp quyền tài chính'}
        </p>
      )}
      {mine && !mine.available && <p>Chưa thiết lập người phụ trách tài chính.</p>}
      {mine?.owner && data && (
        <form onSubmit={save} className="finance-permission-form">
          <label>
            Quản trị viên
            <select
              aria-label="Quản trị viên"
              value={target}
              onChange={(e) => choose(e.target.value)}
              required
            >
              <option value="">Chọn tài khoản</option>
              {data.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.display_name} · {u.email}
                </option>
              ))}
            </select>
          </label>
          <div className="admin-permissions">
            {data.permissions.map((p) => (
              <label key={p}>
                <input
                  type="checkbox"
                  checked={selected.includes(p)}
                  disabled={!target || busy}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked ? [...selected, p] : selected.filter((v) => v !== p),
                    )
                  }
                />
                {labels[p]}
              </label>
            ))}
          </div>
          <label>
            Mật khẩu xác nhận
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button className="button" disabled={!target || busy}>
            Lưu quyền tài chính
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
