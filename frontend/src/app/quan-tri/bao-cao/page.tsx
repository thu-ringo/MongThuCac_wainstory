'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/auth-provider';
import { PavilionWorkspace } from '@/components/pavilion-workspace';
import { AutoTextarea } from '@/components/auto-textarea';
const labels: Record<string, string> = {
  OPEN: 'Đã tiếp nhận',
  IN_REVIEW: 'Đang rà soát',
  RESOLVED: 'Đã xử lý',
  DISMISSED: 'Không đủ căn cứ',
};
type Row = {
  id: string;
  story_title: string;
  reporter: string;
  target_kind: string;
  category: string;
  details: string;
  target_excerpt: string;
  status: string;
  resolution: string;
  version: number;
  created_at: string;
};
export default function Page() {
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<Row[]>([]),
    [total, setTotal] = useState(0),
    [page, setPage] = useState(0),
    [filter, setFilter] = useState('all'),
    [selected, setSelected] = useState<Row | null>(null),
    [state, setState] = useState('IN_REVIEW'),
    [resolution, setResolution] = useState(''),
    [action, setAction] = useState('NONE'),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    if (user?.role !== 'ADMIN') return;
    const r = await api<{ data: Row[]; total: number }>(
      `/admin/reports?status=${filter}&page=${page}`,
    );
    setRows(r.data);
    setTotal(r.total);
  }, [user?.id, user?.role, filter, page]);
  useEffect(() => {
    setSelected(null);
    void load().catch((e) => setError(e.message));
  }, [load]);
  function choose(r: Row) {
    setSelected(r);
    setState(r.status === 'OPEN' ? 'IN_REVIEW' : r.status);
    setResolution(r.resolution);
    setAction('NONE');
    setConfirmed(false);
    setNotice('');
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await api('/admin/reports/' + selected.id, {
        method: 'PUT',
        body: JSON.stringify({ version: selected.version, status: state, resolution, action }),
      });
      setSelected(null);
      setNotice('Đã lưu kết quả, nhật ký và thông báo cho người liên quan.');
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <PavilionWorkspace kind="admin">
      {loading ? (
        <p>Đang tải…</p>
      ) : user?.role !== 'ADMIN' ? (
        <section className="ornate-panel">
          <h2>Bạn cần đăng nhập vào tài khoản quản trị viên</h2>
          <Link href="/dang-nhap?next=/quan-tri/bao-cao">Đăng nhập</Link>
        </section>
      ) : (
        <div className="security-page">
          <header className="center-banner">
            <Flag />
            <div>
              <h1>Báo cáo vi phạm</h1>
              <p>Rà soát căn cứ, xử lý nội dung và phản hồi kết quả.</p>
            </div>
          </header>
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          <section className="ornate-panel">
            <label>
              Lọc trạng thái
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">Tất cả</option>
                {Object.entries(labels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <div className="withdraw-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Tác phẩm</th>
                    <th>Người báo cáo</th>
                    <th>Trạng thái</th>
                    <th>Ngày gửi</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.story_title}</td>
                      <td>{r.reporter}</td>
                      <td>{labels[r.status]}</td>
                      <td>{new Date(r.created_at).toLocaleDateString('vi-VN')}</td>
                      <td>
                        <button className="text-link" onClick={() => choose(r)}>
                          Rà soát
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <button disabled={!page} onClick={() => setPage((p) => p - 1)}>
                Trước
              </button>
              <span>{page + 1}</span>
              <button disabled={(page + 1) * 30 >= total} onClick={() => setPage((p) => p + 1)}>
                Sau
              </button>
            </div>
          </section>
          {selected && (
            <section className="ornate-panel">
              <h2>{selected.story_title}</h2>
              <p className="support-original">{selected.details}</p>
              <blockquote className="support-original">{selected.target_excerpt}</blockquote>
              <form onSubmit={save}>
                <label>
                  Trạng thái xử lý
                  <select
                    value={state}
                    onChange={(e) => {
                      setState(e.target.value);
                      setAction('NONE');
                    }}
                  >
                    {Object.entries(labels)
                      .filter(([k]) => k !== 'OPEN')
                      .map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Kết quả phản hồi người báo cáo
                  <AutoTextarea
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                    minLength={state === 'IN_REVIEW' ? 0 : 10}
                    maxLength={2000}
                    required={state !== 'IN_REVIEW'}
                  />
                </label>
                <label>
                  Xử lý nội dung
                  <select
                    value={action}
                    disabled={state !== 'RESOLVED'}
                    onChange={(e) => {
                      setAction(e.target.value);
                      setConfirmed(false);
                    }}
                  >
                    <option value="NONE">Giữ nguyên nội dung</option>
                    {selected.target_kind !== 'COMMENT' && (
                      <option value="HIDE_STORY">Tạm ẩn tác phẩm</option>
                    )}
                    {selected.target_kind === 'CHAPTER' && (
                      <option value="HIDE_CHAPTER">Tạm ẩn chương được báo cáo</option>
                    )}
                    {selected.target_kind === 'COMMENT' && (
                      <option value="REMOVE_COMMENT">Xóa nội dung bình luận</option>
                    )}
                  </select>
                </label>
                {action !== 'NONE' && (
                  <label className="security-check">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      required
                    />
                    Tôi đã kiểm tra căn cứ và xác nhận thay đổi khả năng hiển thị nội dung.
                  </label>
                )}
                <button className="button" disabled={busy || (action !== 'NONE' && !confirmed)}>
                  Lưu kết quả rà soát
                </button>
              </form>
            </section>
          )}
        </div>
      )}
    </PavilionWorkspace>
  );
}
