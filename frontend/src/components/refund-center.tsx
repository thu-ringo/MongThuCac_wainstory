'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, ShieldCheck, Wallet } from 'lucide-react';
import { api, money } from '@/lib/api';
import { useAuth } from './auth-provider';
import { useFinanceAuthorization, authorizedHeaders } from './finance-authorization';
import { ReaderCenterShell } from './reader-center-shell';
import { PavilionWorkspace } from './pavilion-workspace';
import { AutoTextarea } from './auto-textarea';
type Bank = { id: string; status: string; bank_code: string; account_masked: string };
type Order = {
  id: string;
  amount_vnd: number;
  coins: number;
  remaining_coins: number;
  created_at: string;
};
type Row = {
  id: string;
  topup_order_id: string;
  coins: number;
  amount_vnd: number;
  status: string;
  request_reason: string;
  reason: string;
  version: number;
  created_at: string;
  bank_code: string;
  account_masked: string;
  display_name?: string;
  bank_reference?: string;
  evidence_asset_id?: string;
};
type Data = {
  environment: string;
  ready?: boolean;
  orders?: Order[];
  requests: Row[];
  chapterRefunds?: {
    id: string;
    story_title: string;
    chapter_title: string;
    coins: number;
    gross_vnd: number;
    debt_created_vnd: number;
    created_at: string;
  }[];
};
type Purchase = {
  id: string;
  price_paid: number;
  story_title: string;
  chapter_title: string;
  buyer: string;
  author: string;
  author_vnd: number;
  platform_vnd: number;
  refunded_at: string | null;
};
const statuses: Record<string, string> = {
  REQUESTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  PROCESSING: 'Đang chuyển',
  RECONCILIATION_REQUIRED: 'Cần đối soát',
  PAID: 'Đã hoàn tiền',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
};
export function RefundCenter({ admin = false }: { admin?: boolean }) {
  const { user, loading } = useAuth(),
    { authorize } = useFinanceAuthorization();
  const [data, setData] = useState<Data | null>(null),
    [banks, setBanks] = useState<Bank[]>([]),
    [permissions, setPermissions] = useState<string[]>([]);
  const [order, setOrder] = useState(''),
    [bank, setBank] = useState(''),
    [coins, setCoins] = useState(''),
    [reason, setReason] = useState(''),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null),
    [action, setAction] = useState(''),
    [reference, setReference] = useState(''),
    [proof, setProof] = useState<File | null>(null),
    [unlockId, setUnlockId] = useState(''),
    [purchase, setPurchase] = useState<Purchase | null>(null),
    [confirmed, setConfirmed] = useState(false);
  const key = useRef('');
  const refresh = useCallback(async () => {
    if (!user) return;
    if (admin) {
      const [r, p] = await Promise.all([
        api<Data>('/admin/refunds'),
        api<{ permissions: string[] }>('/admin/finance-permissions/me'),
      ]);
      setData(r);
      setPermissions(p.permissions);
    } else {
      const [r, b] = await Promise.all([
        api<Data>('/me/refunds'),
        api<{ data: Bank[] }>('/author/bank-accounts'),
      ]);
      setData(r);
      setBanks(b.data.filter((x) => x.status === 'VERIFIED'));
    }
  }, [user?.id, admin]);
  useEffect(() => {
    setData(null);
    setPassword('');
    setSelected(null);
    setPurchase(null);
    if (user && (!admin || user.role === 'ADMIN')) void refresh().catch((e) => setError(e.message));
  }, [refresh, user?.id, user?.role, admin]);
  async function work(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
      setPassword('');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function request(e: React.FormEvent) {
    e.preventDefault();
    await work(async () => {
      if (!key.current) key.current = crypto.randomUUID();
      const fields = {
        topupOrderId: order,
        bankAccountId: bank,
        coins: Number(coins),
        reason,
        idempotencyKey: key.current,
      };
      const token = await authorize('REFUND_REQUEST', fields, password);
      await api('/me/refunds', {
        method: 'POST',
        headers: authorizedHeaders(token, { 'Idempotency-Key': key.current }),
        body: JSON.stringify({
          topupOrderId: order,
          bankAccountId: bank,
          coins: Number(coins),
          reason,
          password,
        }),
      });
      setNotice('Đã gửi yêu cầu xét hoàn tiền. Phần xu tương ứng được giữ lại.');
      key.current = '';
      setReason('');
      setCoins('');
    });
  }
  function choose(r: Row, a: string) {
    setSelected(r);
    setAction(a);
    setReference('');
    setProof(null);
    setReason('');
    setPassword('');
    setConfirmed(false);
  }
  async function handle(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !confirmed) return;
    await work(async () => {
      if (action === 'PAID' || action === 'FAILED') {
        if (!proof) throw new Error('Cần chứng từ PNG/JPEG dưới 2 MB.');
        const form = new FormData();
        form.set('file', proof);
        form.set('password', password);
        const asset = await api<{ id: string }>('/admin/finance/evidence', {
          method: 'POST',
          body: form,
        });
        const fields = {
          id: selected.id,
          version: selected.version,
          reference,
          amountVnd: action === 'FAILED' ? 0 : selected.amount_vnd,
          evidenceId: asset.id,
          failed: action === 'FAILED',
          reason,
        };
        const token = await authorize('REFUND_RECONCILE', fields, password);
        await api('/admin/refunds/' + selected.id + '/reconcile', {
          method: 'POST',
          headers: authorizedHeaders(token),
          body: JSON.stringify({ ...fields, password }),
        });
      } else {
        const fields = { id: selected.id, version: selected.version, action, reason };
        const token = await authorize('REFUND_ACTION', fields, password);
        await api('/admin/refunds/' + selected.id + '/action', {
          method: 'POST',
          headers: authorizedHeaders(token),
          body: JSON.stringify({ ...fields, password }),
        });
      }
      setSelected(null);
      setNotice('Đã cập nhật yêu cầu và nhật ký đối soát.');
    });
  }
  async function cancel(r: Row) {
    await work(async () => {
      const token = await authorize('REFUND_CANCEL', { id: r.id, version: r.version }, password);
      await api('/me/refunds/' + r.id + '/cancel', {
        method: 'POST',
        headers: authorizedHeaders(token),
        body: JSON.stringify({ version: r.version, password }),
      });
      setNotice('Đã hủy yêu cầu và trả lại xu.');
    });
  }
  async function reverse(e: React.FormEvent) {
    e.preventDefault();
    if (!purchase || !confirmed) return;
    await work(async () => {
      const token = await authorize('CHAPTER_REFUND', { id: purchase.id, reason }, password);
      await api('/admin/refunds/unlocks/' + purchase.id, {
        method: 'POST',
        headers: authorizedHeaders(token),
        body: JSON.stringify({ reason, password }),
      });
      setPurchase(null);
      setUnlockId('');
      setReason('');
      setConfirmed(false);
      setNotice('Đã hoàn xu, thu hồi quyền đọc của giao dịch và ghi bút toán bù doanh thu.');
    });
  }
  const content = (
    <div className="security-page refund-center">
      {admin && (
        <header className="center-banner">
          <RotateCcw />
          <div>
            <h1>{admin ? 'Hoàn tiền & Điều chỉnh' : 'Yêu cầu hoàn tiền'}</h1>
            <p>
              {admin
                ? 'Xét yêu cầu, đối soát khoản chi và theo dõi bút toán bù.'
                : 'Theo dõi yêu cầu hoàn phần xu chưa sử dụng.'}
            </p>
          </div>
        </header>
      )}
      {data?.environment === 'DEMO' && (
        <p className="withdraw-preview">Chế độ thử nghiệm · Không chuyển tiền thật.</p>
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="success-message">
          {notice}
        </p>
      )}
      {!admin && (
        <section className="ornate-panel">
          <h2>
            <Wallet /> Gửi yêu cầu xét hoàn tiền
          </h2>
          <p>
            Chỉ phần xu chưa sử dụng của đơn đã xác nhận mới đủ điều kiện gửi xét duyệt. Tiền được
            chuyển sau khi quản trị xác minh và đối soát.
          </p>
          <form onSubmit={request}>
            <label>
              Đơn nạp
              <select
                value={order}
                required
                onChange={(e) => {
                  setOrder(e.target.value);
                  key.current = '';
                }}
              >
                <option value="">Chọn đơn nạp</option>
                {data?.orders?.map((o) => (
                  <option value={o.id} key={o.id}>
                    {new Date(o.created_at).toLocaleDateString('vi-VN')} · {money(o.amount_vnd)}đ ·
                    còn {o.remaining_coins} xu
                  </option>
                ))}
              </select>
            </label>
            <label>
              Số xu đề nghị hoàn
              <input
                type="number"
                min={1}
                max={data?.orders?.find((o) => o.id === order)?.remaining_coins || 0}
                value={coins}
                onChange={(e) => {
                  setCoins(e.target.value);
                  key.current = '';
                }}
                required
              />
            </label>
            <p>Số tiền: {money((Number(coins) || 0) * 1000)} VNĐ</p>
            <label>
              Ngân hàng nhận tiền
              <select
                value={bank}
                required
                onChange={(e) => {
                  setBank(e.target.value);
                  key.current = '';
                }}
              >
                <option value="">Chọn ngân hàng đã xác minh</option>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bank_code} · {b.account_masked}
                  </option>
                ))}
              </select>
            </label>
            {!banks.length && <Link href="/rut-tien">Thêm tài khoản ngân hàng nhận tiền</Link>}
            <label>
              Lý do
              <AutoTextarea
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  key.current = '';
                }}
                minLength={10}
                maxLength={1000}
                required
              />
            </label>
            <label>
              Mật khẩu xác nhận
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                maxLength={72}
              />
            </label>
            <button className="button" disabled={busy || !order || !bank}>
              Gửi yêu cầu xét duyệt
            </button>
          </form>
        </section>
      )}
      <section className="ornate-panel">
        <h2>Yêu cầu hoàn tiền</h2>
        <div className="withdraw-table-scroll">
          <table>
            <thead>
              <tr>
                {admin && <th>Người yêu cầu</th>}
                <th>Thời gian</th>
                <th>Xu / Số tiền</th>
                <th>Ngân hàng</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {data?.requests.map((r) => (
                <tr key={r.id}>
                  {admin && <td>{r.display_name}</td>}
                  <td>{new Date(r.created_at).toLocaleString('vi-VN')}</td>
                  <td>
                    {r.coins} xu
                    <br />
                    {money(r.amount_vnd)}đ
                  </td>
                  <td>
                    {r.bank_code} · {r.account_masked}
                  </td>
                  <td>
                    {statuses[r.status]}
                    <small>{r.reason}</small>
                  </td>
                  <td>
                    {!admin && r.status === 'REQUESTED' && (
                      <button disabled={busy || !password} onClick={() => void cancel(r)}>
                        Hủy yêu cầu
                      </button>
                    )}
                    {admin && (
                      <>
                        {r.status === 'REQUESTED' && permissions.includes('APPROVE') && (
                          <>
                            <button onClick={() => choose(r, 'APPROVE')}>Duyệt</button>
                            <button onClick={() => choose(r, 'REJECT')}>Từ chối</button>
                          </>
                        )}
                        {r.status === 'APPROVED' && permissions.includes('EXECUTE') && (
                          <button onClick={() => choose(r, 'BEGIN')}>Bắt đầu chi thủ công</button>
                        )}
                        {r.status === 'PROCESSING' && permissions.includes('EXECUTE') && (
                          <button onClick={() => choose(r, 'UNKNOWN')}>Chưa rõ kết quả</button>
                        )}
                        {['PROCESSING', 'RECONCILIATION_REQUIRED'].includes(r.status) &&
                          permissions.includes('RECONCILE') && (
                            <button onClick={() => choose(r, 'PAID')}>Xác nhận đã hoàn</button>
                          )}
                        {r.status === 'RECONCILIATION_REQUIRED' &&
                          permissions.includes('RECONCILE') && (
                            <button onClick={() => choose(r, 'FAILED')}>
                              Xác nhận không chi tiền
                            </button>
                          )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data?.requests.length && <p>Chưa có yêu cầu hoàn tiền.</p>}
      </section>
      {admin && selected && (
        <section className="ornate-panel">
          <h2>
            Xử lý {selected.coins} xu · {statuses[selected.status]}
          </h2>
          <p>
            {selected.display_name} · {selected.bank_code} · {selected.account_masked}
          </p>
          <form onSubmit={handle}>
            <label>
              Ghi chú
              <AutoTextarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                minLength={['REJECT', 'FAILED'].includes(action) ? 10 : 0}
                maxLength={1000}
                required={['REJECT', 'FAILED'].includes(action)}
              />
            </label>
            {['PAID', 'FAILED'].includes(action) && (
              <>
                <label>
                  Mã ngân hàng
                  <input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    minLength={6}
                    maxLength={180}
                    required
                  />
                </label>
                <p>Số tiền xác nhận: {money(action === 'FAILED' ? 0 : selected.amount_vnd)} VNĐ</p>
                <label>
                  Chứng từ PNG/JPEG
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(e) => setProof(e.target.files?.[0] || null)}
                    required
                  />
                </label>
              </>
            )}
            <label>
              Mật khẩu xác nhận
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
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
              Tôi đã kiểm tra nội dung và chứng từ liên quan.
            </label>
            <div className="security-actions">
              <button
                className="button button-light"
                type="button"
                onClick={() => setSelected(null)}
              >
                Hủy thao tác
              </button>
              <button className="button" disabled={busy || !confirmed}>
                Tiếp tục xác nhận
              </button>
            </div>
          </form>
        </section>
      )}
      {admin && permissions.includes('APPROVE') && permissions.includes('RECONCILE') && (
        <section className="ornate-panel">
          <h2>Hoàn xu mở chương sau xác minh</h2>
          <p>
            Ghi bút toán bù 70/30. Nếu thu nhập đã chi, phần cần thu hồi được bù từ thu nhập tiếp
            theo; không sửa lịch sử giao dịch.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void work(async () => {
                setPurchase(await api<Purchase>('/admin/refunds/unlocks/' + unlockId.trim()));
                setReason('');
                setConfirmed(false);
              });
            }}
          >
            <label>
              Mã giao dịch mở chương
              <input
                value={unlockId}
                onChange={(e) => setUnlockId(e.target.value)}
                required
                pattern="[0-9a-fA-F-]{36}"
              />
            </label>
            <button className="button button-light" disabled={busy}>
              Tra cứu giao dịch
            </button>
          </form>
          {purchase && (
            <form onSubmit={reverse}>
              <p>
                {purchase.story_title} · {purchase.chapter_title}
              </p>
              <p>
                Độc giả: {purchase.buyer} · Tác giả: {purchase.author}
              </p>
              <p>
                {purchase.price_paid} xu · Tác giả {money(purchase.author_vnd)}đ · Nền tảng{' '}
                {money(purchase.platform_vnd)}đ
              </p>
              {purchase.refunded_at ? (
                <p>Giao dịch này đã được hoàn xu.</p>
              ) : (
                <>
                  <label>
                    Lý do đã xác minh
                    <AutoTextarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      minLength={10}
                      maxLength={1000}
                      required
                    />
                  </label>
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
                  <label className="security-check">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      required
                    />
                    Tôi đã xác minh căn cứ hoàn chương và thu hồi quyền đọc của giao dịch này.
                  </label>
                  <button className="button" disabled={busy || !confirmed}>
                    Xác nhận hoàn xu và điều chỉnh doanh thu
                  </button>
                </>
              )}
            </form>
          )}
        </section>
      )}
      {admin && !!data?.chapterRefunds?.length && (
        <section className="ornate-panel">
          <h2>Lịch sử điều chỉnh doanh thu</h2>
          <div className="withdraw-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Tác phẩm</th>
                  <th>Xu hoàn</th>
                  <th>Giá trị bù</th>
                  <th>Khoản cần thu hồi</th>
                </tr>
              </thead>
              <tbody>
                {data.chapterRefunds.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.story_title} · {r.chapter_title}
                    </td>
                    <td>{r.coins}</td>
                    <td>{money(r.gross_vnd)}đ</td>
                    <td>{money(r.debt_created_vnd)}đ</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
  if (admin)
    return (
      <PavilionWorkspace kind="admin">
        {loading ? (
          <p>Đang tải…</p>
        ) : user?.role === 'ADMIN' ? (
          content
        ) : (
          <section className="empty-state">
            <ShieldCheck />
            <h2>Bạn cần đăng nhập vào tài khoản quản trị viên</h2>
            <Link href="/dang-nhap?next=/quan-tri/hoan-tien">Đăng nhập</Link>
          </section>
        )}
      </PavilionWorkspace>
    );
  return (
    <ReaderCenterShell
      title="Hoàn tiền & Đối soát"
      description="Gửi yêu cầu, theo dõi trạng thái và kết quả xử lý."
      icon={RotateCcw}
    >
      {loading ? (
        <p>Đang tải…</p>
      ) : user?.role === 'USER' ? (
        content
      ) : (
        <section className="ornate-panel">
          <Link href="/dang-nhap?next=/hoan-tien">Đăng nhập tài khoản độc giả</Link>
        </section>
      )}
    </ReaderCenterShell>
  );
}
