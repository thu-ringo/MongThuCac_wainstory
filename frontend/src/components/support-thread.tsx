'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, post, ApiError } from '@/lib/api';
import { AutoTextarea } from './auto-textarea';
export const supportLabels: Record<string, string> = {
  OPEN: 'Đã tiếp nhận',
  IN_PROGRESS: 'Đang xử lý',
  WAITING_USER: 'Chờ bạn bổ sung',
  RESOLVED: 'Đã giải quyết',
  CLOSED: 'Đã đóng',
};
type Ticket = {
  id: string;
  subject: string;
  body: string;
  status: string;
  version: number;
  assigned_to: string | null;
  first_response_due_at: string | null;
  first_response_at: string | null;
  messages: {
    id: string;
    body: string;
    staff: boolean;
    display_name: string;
    created_at: string;
  }[];
};
export function SupportThread({
  id,
  admin = false,
  agents = [],
  onChanged,
}: {
  id: string;
  admin?: boolean;
  agents?: { id: string; display_name: string }[];
  onChanged?: () => void;
}) {
  const [ticket, setTicket] = useState<Ticket | null>(null),
    [body, setBody] = useState(''),
    [state, setState] = useState('OPEN'),
    [assignee, setAssignee] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const mutation = useRef(''),
    epoch = useRef(0);
  const root = admin ? '/admin/support/' : '/me/support/';
  const load = useCallback(async () => {
    const version = ++epoch.current;
    const r = await api<Ticket>((admin ? '/admin/support/' : '/me/support/') + id);
    if (version === epoch.current) {
      setTicket(r);
      setState(r.status);
      setAssignee(r.assigned_to || '');
    }
  }, [id, admin]);
  useEffect(() => {
    setTicket(null);
    setError('');
    setBody('');
    setNotice('');
    void load().catch((e) => setError(e.message));
    return () => {
      epoch.current++;
    };
  }, [load]);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!ticket) return;
    setBusy(true);
    setError('');
    try {
      if (!mutation.current) mutation.current = crypto.randomUUID();
      await post(root + id + '/messages', {
        body,
        mutationId: mutation.current,
        version: ticket.version,
      });
      setBody('');
      mutation.current = '';
      await load();
      onChanged?.();
      setNotice('Đã gửi phản hồi.');
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') await load().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!ticket) return;
    setBusy(true);
    setError('');
    try {
      await api(root + id, {
        method: 'PUT',
        body: JSON.stringify({
          version: ticket.version,
          status: state,
          assignedTo: assignee || null,
        }),
      });
      await load();
      onChanged?.();
      setNotice('Đã cập nhật yêu cầu.');
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') await load().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ornate-panel support-thread">
      <h2>{ticket?.subject || 'Chi tiết yêu cầu hỗ trợ'}</h2>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {ticket && (
        <>
          <p className="admin-badge">{supportLabels[ticket.status] || ticket.status}</p>
          <p className="support-original">{ticket.body}</p>
          {ticket.first_response_due_at && !ticket.first_response_at && (
            <p className="muted">
              Mốc phản hồi dự kiến: {new Date(ticket.first_response_due_at).toLocaleString('vi-VN')}
            </p>
          )}
          <div className="support-messages">
            {ticket.messages.map((m) => (
              <article key={m.id} className={m.staff ? 'staff-message' : ''}>
                <header>
                  <strong>{m.display_name}</strong>
                  {m.staff && <span className="admin-badge">Đội hỗ trợ</span>}
                  <small>{new Date(m.created_at).toLocaleString('vi-VN')}</small>
                </header>
                <p>{m.body}</p>
              </article>
            ))}
          </div>
          {ticket.status !== 'CLOSED' && (
            <form onSubmit={send}>
              <label>
                {admin ? 'Trả lời người dùng' : 'Bổ sung nội dung'}
                <AutoTextarea
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    mutation.current = '';
                  }}
                  minLength={2}
                  maxLength={4000}
                  required
                />
              </label>
              <button className="button" disabled={busy || body.trim().length < 2}>
                Gửi phản hồi
              </button>
            </form>
          )}
          {admin && (
            <div className="support-management">
              <label>
                Trạng thái
                <select value={state} onChange={(e) => setState(e.target.value)}>
                  {Object.entries(supportLabels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Người phụ trách
                <select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                  <option value="">Chưa phân công</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.display_name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="button button-light"
                disabled={busy}
                onClick={() => void save()}
              >
                Cập nhật trạng thái
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
