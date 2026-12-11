'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from './auth-provider';
import { SupportThread, supportLabels } from './support-thread';
type Ticket = { id: string; subject: string; status: string; created_at: string };
export function SupportInbox() {
  const { user } = useAuth(),
    params = useSearchParams();
  const [items, setItems] = useState<Ticket[]>([]),
    [selected, setSelected] = useState<string | null>(params.get('ticket')),
    [error, setError] = useState('');
  async function load() {
    if (user) setItems((await api<{ data: Ticket[] }>('/me/support')).data);
  }
  useEffect(() => {
    if (user) void load().catch((e) => setError(e.message));
    else {
      setItems([]);
      setSelected(null);
    }
  }, [user?.id]);
  useEffect(() => {
    setSelected(params.get('ticket'));
  }, [params]);
  useEffect(() => {
    const refresh = () => void load().catch((e) => setError(e.message));
    window.addEventListener('support-created', refresh);
    return () => window.removeEventListener('support-created', refresh);
  }, [user?.id]);
  return (
    <>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <div className="support-ticket-list">
        {items.map((t) => (
          <button
            type="button"
            key={t.id}
            className={selected === t.id ? 'selected' : ''}
            onClick={() => setSelected(selected === t.id ? null : t.id)}
          >
            <strong>{t.subject}</strong>
            <span>{supportLabels[t.status] || t.status}</span>
            <small>{new Date(t.created_at).toLocaleString('vi-VN')}</small>
          </button>
        ))}
      </div>
      {!items.length && <p>Chưa có yêu cầu hỗ trợ.</p>}
      {selected && user && (
        <SupportThread
          id={selected}
          onChanged={() => void load().catch((e) => setError(e.message))}
        />
      )}
    </>
  );
}
