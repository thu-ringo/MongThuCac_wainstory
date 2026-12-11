'use client';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Headphones } from 'lucide-react';
import { api } from '@/lib/api';
import { PavilionWorkspace } from '@/components/pavilion-workspace';
import { useAuth } from '@/components/auth-provider';
import { SupportThread, supportLabels } from '@/components/support-thread';
type Data = {
  data: {
    id: string;
    subject: string;
    display_name: string;
    status: string;
    created_at: string;
    first_response_due_at: string | null;
    first_response_at: string | null;
  }[];
  total: number;
  overdue: number;
  responseHours: number;
  admins: { id: string; display_name: string }[];
};
export default function Page() {
  return (
    <Suspense fallback={<p>Đang mở hỗ trợ…</p>}>
      <Queue />
    </Suspense>
  );
}
function Queue() {
  const { user, loading } = useAuth(),
    params = useSearchParams();
  const [data, setData] = useState<Data | null>(null),
    [status, setStatus] = useState('all'),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState<string | null>(params.get('ticket')),
    [error, setError] = useState('');
  const load = useCallback(async () => {
    if (user?.role === 'ADMIN')
      setData(await api<Data>(`/admin/support?status=${status}&page=${page}`));
  }, [user?.id, user?.role, status, page]);
  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, [load]);
  useEffect(() => {
    setSelected(params.get('ticket'));
  }, [params]);
  return (
    <PavilionWorkspace kind="admin">
      {loading ? (
        <p>Đang tải…</p>
      ) : user?.role !== 'ADMIN' ? (
        <section className="ornate-panel">
          <h2>Bạn cần đăng nhập vào tài khoản quản trị viên</h2>
          <Link href="/dang-nhap?next=/quan-tri/ho-tro">Đăng nhập</Link>
        </section>
      ) : (
        <div className="security-page">
          <header className="center-banner">
            <Headphones />
            <div>
              <h1>Quản lý hỗ trợ</h1>
              <p>Tiếp nhận, trả lời và theo dõi yêu cầu của người dùng.</p>
            </div>
          </header>
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          <section className="ornate-panel">
            <div className="support-toolbar">
              <label>
                Lọc trạng thái
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="all">Tất cả</option>
                  {Object.entries(supportLabels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {data?.total || 0} yêu cầu · {data?.overdue || 0} yêu cầu quá mốc phản hồi
              </p>
            </div>
            <div className="withdraw-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Người gửi</th>
                    <th>Tiêu đề</th>
                    <th>Trạng thái</th>
                    <th>Thời gian</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data?.data.map((t) => (
                    <tr key={t.id}>
                      <td>{t.display_name}</td>
                      <td>{t.subject}</td>
                      <td>{supportLabels[t.status]}</td>
                      <td>{new Date(t.created_at).toLocaleString('vi-VN')}</td>
                      <td>
                        <button className="text-link" onClick={() => setSelected(t.id)}>
                          Mở yêu cầu
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                Trước
              </button>
              <span>{page + 1}</span>
              <button
                disabled={(page + 1) * 30 >= (data?.total || 0)}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          </section>
          {selected && (
            <SupportThread
              id={selected}
              admin
              agents={data?.admins || []}
              onChanged={() => void load().catch((e) => setError(e.message))}
            />
          )}
        </div>
      )}
    </PavilionWorkspace>
  );
}
