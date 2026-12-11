'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/auth-provider';
import { PavilionWorkspace } from '@/components/pavilion-workspace';
import { useFinanceAuthorization, authorizedHeaders } from '@/components/finance-authorization';
import { AutoTextarea } from '@/components/auto-textarea';
type Proposal = {
  id: string;
  transaction_id: string;
  order_id: string;
  evidence_id: string;
  reason: string;
  status: string;
  version: number;
  proposed_name: string;
  proposed_by: string;
  amount_vnd: number;
  coins: number;
  recipient_name: string;
  review_reason: string;
};
type Data = {
  data: {
    transaction_id: string;
    order_id: string | null;
    amount_vnd: number;
    bank_reference: string;
    result: string;
    created_at: string;
  }[];
  total: number;
  proposals: Proposal[];
  orders: {
    id: string;
    amount_vnd: number;
    coins: number;
    transfer_code: string;
    display_name: string;
  }[];
};
const labels: Record<string, string> = {
  LATE_PAYMENT: 'Chuyển khoản sau hạn',
  INVALID_DATE: 'Cần xác minh ngày',
  AMOUNT_MISMATCH: 'Số tiền không khớp',
  ACCOUNT_MISMATCH: 'Tài khoản không khớp',
  REVIEW_REQUIRED: 'Cần tra soát',
  UNMATCHED: 'Chưa khớp đơn',
  AMBIGUOUS_CONTENT: 'Nội dung có nhiều mã',
  PROPOSED: 'Chờ người thứ hai duyệt',
  APPLIED: 'Đã cộng xu',
  REJECTED: 'Đã từ chối',
};
export default function Page() {
  const { user, loading } = useAuth(),
    { authorize } = useFinanceAuthorization();
  const [data, setData] = useState<Data | null>(null),
    [page, setPage] = useState(0),
    [permissions, setPermissions] = useState<string[]>([]),
    [transaction, setTransaction] = useState(''),
    [order, setOrder] = useState(''),
    [file, setFile] = useState<File | null>(null),
    [password, setPassword] = useState(''),
    [reason, setReason] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [selected, setSelected] = useState<Proposal | null>(null),
    [confirmed, setConfirmed] = useState(false);
  const load = useCallback(async () => {
    if (user?.role !== 'ADMIN') return;
    const [r, p] = await Promise.all([
      api<Data>('/admin/payment-reconciliation?page=' + page),
      api<{ permissions: string[] }>('/admin/finance-permissions/me'),
    ]);
    setData(r);
    setPermissions(p.permissions);
  }, [user?.id, user?.role, page]);
  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, [load]);
  async function work(run: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await run();
      setPassword('');
      setReason('');
      setConfirmed(false);
      setSelected(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function propose(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !confirmed) return;
    await work(async () => {
      const form = new FormData();
      form.set('file', file!);
      form.set('password', password);
      const proof = await api<{ id: string }>('/admin/finance/evidence', {
        method: 'POST',
        body: form,
      });
      const fields = { transactionId: transaction, orderId: order, evidenceId: proof.id, reason };
      const token = await authorize('PAYMENT_PROPOSE', fields, password);
      await api('/admin/payment-reconciliation', {
        method: 'POST',
        headers: authorizedHeaders(token),
        body: JSON.stringify({ ...fields, password }),
      });
      setFile(null);
      setNotice('Đã lập đề xuất. Một nhân sự tài chính khác cần xác nhận.');
    });
  }
  async function decide(approve: boolean) {
    if (!selected || !confirmed) return;
    await work(async () => {
      const fields = { id: selected.id, version: selected.version, approve, reason };
      const token = await authorize('PAYMENT_DECIDE', fields, password);
      await api('/admin/payment-reconciliation/' + selected.id, {
        method: 'POST',
        headers: authorizedHeaders(token),
        body: JSON.stringify({ ...fields, password }),
      });
      setNotice(approve ? 'Đã đối soát và cộng xu đúng một lần.' : 'Đã từ chối đề xuất.');
    });
  }
  return (
    <PavilionWorkspace kind="admin">
      {loading ? (
        <p>Đang tải…</p>
      ) : user?.role !== 'ADMIN' ? (
        <section className="ornate-panel">
          <h2>Bạn cần đăng nhập vào tài khoản quản trị viên</h2>
          <Link href="/dang-nhap?next=/quan-tri/doi-soat">Đăng nhập</Link>
        </section>
      ) : (
        <div className="security-page">
          <header className="center-banner">
            <div>
              <h1>Đối soát nạp xu</h1>
              <p>Kiểm tra khoản chuyển thực nhận trước khi xử lý ngoại lệ.</p>
            </div>
          </header>
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          {data && (
            <>
              <section className="ornate-panel">
                <h2>Giao dịch cần tra soát ({data.total})</h2>
                <p>
                  Khoản thừa hoặc thiếu tiền chưa được cộng xu. Đối chiếu sao kê và liên hệ người
                  nạp; chỉ đề xuất cộng xu khi số tiền khớp đúng một đơn.
                </p>
                <div className="withdraw-table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>SePay</th>
                        <th>Số tiền</th>
                        <th>Tham chiếu</th>
                        <th>Vấn đề</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {data.data.map((r) => (
                        <tr key={r.transaction_id}>
                          <td>{r.transaction_id}</td>
                          <td>{r.amount_vnd.toLocaleString('vi-VN')} đ</td>
                          <td>{r.bank_reference}</td>
                          <td>{labels[r.result] || r.result}</td>
                          <td>
                            <button
                              className="text-link"
                              disabled={busy || !permissions.includes('RECONCILE')}
                              onClick={() => {
                                setTransaction(r.transaction_id);
                                setOrder(r.order_id || '');
                                setSelected(null);
                                setReason('');
                                setConfirmed(false);
                              }}
                            >
                              Lập đề xuất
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
                  <button
                    disabled={(page + 1) * 30 >= data.total}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Sau
                  </button>
                </div>
              </section>
              {transaction && !selected && (
                <form className="ornate-panel" onSubmit={propose}>
                  <h2>Đề xuất cho giao dịch {transaction}</h2>
                  <label>
                    Mã đơn nạp
                    <input
                      value={order}
                      onChange={(e) => setOrder(e.target.value)}
                      list="reconcile-orders"
                      required
                    />
                  </label>
                  <datalist id="reconcile-orders">
                    {data.orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.display_name} · {o.amount_vnd.toLocaleString('vi-VN')} đ · {o.coins} xu
                      </option>
                    ))}
                  </datalist>
                  <label>
                    Căn cứ xác minh
                    <AutoTextarea
                      minLength={10}
                      maxLength={1000}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Chứng từ ngân hàng
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      required
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  <label>
                    Mật khẩu hiện tại
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </label>
                  <label className="security-check">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      required
                    />
                    Tôi đã kiểm tra người nạp, đơn nạp, số tiền và sao kê.
                  </label>
                  <button className="button" disabled={busy || !confirmed}>
                    Gửi đề xuất đối soát
                  </button>
                </form>
              )}
              <section className="ornate-panel">
                <h2>Đề xuất đối soát</h2>
                {data.proposals.map((p) => (
                  <article className="support-original" key={p.id}>
                    <strong>
                      SePay {p.transaction_id} · {labels[p.status]}
                    </strong>
                    <p>
                      {p.recipient_name} · {p.amount_vnd.toLocaleString('vi-VN')} đ · {p.coins} xu
                    </p>
                    <p>Người đề xuất: {p.proposed_name}</p>
                    <p>{p.reason}</p>
                    <a href={'/api/v1/admin/finance/evidence/' + p.evidence_id}>Tải chứng từ</a>
                    {p.status === 'PROPOSED' &&
                      p.proposed_by !== user.id &&
                      permissions.includes('APPROVE') &&
                      permissions.includes('RECONCILE') && (
                        <button
                          className="button button-small"
                          disabled={busy}
                          onClick={() => {
                            setSelected(p);
                            setConfirmed(false);
                            setReason('');
                          }}
                        >
                          Kiểm tra đề xuất
                        </button>
                      )}
                    {p.review_reason && <p>Kết quả: {p.review_reason}</p>}
                  </article>
                ))}
                {!data.proposals.length && <p>Chưa có đề xuất.</p>}
              </section>
              {selected && (
                <section className="ornate-panel">
                  <h2>Xác nhận độc lập: SePay {selected.transaction_id}</h2>
                  <p>
                    {selected.recipient_name} · {selected.amount_vnd.toLocaleString('vi-VN')} đ ·{' '}
                    {selected.coins} xu
                  </p>
                  <label>
                    Nhận xét
                    <AutoTextarea
                      maxLength={1000}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <label>
                    Mật khẩu hiện tại
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <label className="security-check">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    Tôi đã đối chiếu chứng từ độc lập và xác nhận đúng người nhận xu.
                  </label>
                  <div className="security-actions">
                    <button
                      className="button"
                      disabled={busy || !confirmed || !password}
                      onClick={() => void decide(true)}
                    >
                      Xác nhận cộng xu
                    </button>
                    <button
                      className="button button-light"
                      disabled={busy || !confirmed || !password || reason.trim().length < 10}
                      onClick={() => void decide(false)}
                    >
                      Từ chối
                    </button>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </PavilionWorkspace>
  );
}
