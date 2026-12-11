'use client';
import Link from 'next/link';
import { useFinanceAuthorization,authorizedHeaders } from './finance-authorization';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Wallet,
  History,
  Landmark,
  Info,
  Plus,
  X,
  ShieldCheck,
  ArrowUpFromLine,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { ReaderCenterShell } from '@/components/reader-center-shell';
import { api, money, post } from '@/lib/api';
type Bank = {
  id: string;
  bank_code: string;
  holder_name: string;
  account_masked: string;
  status: string;
};
type Row = {
  id: string;
  amount_vnd: number;
  status: string;
  reason: string;
  version: number;
  created_at: string;
  bank_code: string;
  account_masked: string;
};
type Summary = {
  environment: string;
  ready: boolean;
  availableVnd: number;
  reservedVnd: number;
  paidVnd: number;
  minimumVnd: number;
  coinValueVnd: number;
};
const labels: Record<string, string> = {
  REQUESTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  PROCESSING: 'Đang chuyển',
  RECONCILIATION_REQUIRED: 'Cần đối soát',
  PAID: 'Đã chuyển',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
  PENDING: 'Chờ xác minh',
  VERIFIED: 'Đã xác minh',
};
export const earnedCoins = (vnd: number) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(vnd / 1000);
export function LiveWithdrawal() {
  const {authorize}=useFinanceAuthorization();
  const { user, loading, balance } = useAuth();
  const [summary, setSummary] = useState<Summary | null>(null),
    [banks, setBanks] = useState<Bank[]>([]),
    [rows, setRows] = useState<Row[]>([]),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [amount, setAmount] = useState('50.000'),
    [bank, setBank] = useState('');
  const [password, setPassword] = useState(''),
    [bankCode, setBankCode] = useState(''),
    [holder, setHolder] = useState(''),
    [account, setAccount] = useState(''),
    [action, setAction] = useState<'BANK' | 'REQUEST' | 'CANCEL'>('REQUEST'),
    [cancel, setCancel] = useState<Row | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const key = useRef('');
  const requestEpoch = useRef(0);
  const refresh = useCallback(async () => {
    if (user?.role !== 'USER') return;
    const epoch = ++requestEpoch.current;
    const [s, b, h] = await Promise.all([
      api<Summary>('/author/earnings/summary'),
      api<{ data: Bank[] }>('/author/bank-accounts'),
      api<{ data: Row[] }>('/author/withdrawals'),
    ]);
    if (epoch !== requestEpoch.current) return;
    setSummary(s);
    setBanks(b.data);
    setRows(h.data);
    setBank((current) => current || b.data.find((x) => x.status === 'VERIFIED')?.id || '');
  }, [user?.id, user?.role]);
  useEffect(() => {
    requestEpoch.current++;
    dialog.current?.close();
    setPassword('');
    setAccount('');
    setHolder('');
    setBankCode('');
    setBank('');
    setNotice('');
    setError('');
    setSummary(null);
    setBanks([]);
    setRows([]);
    void refresh().catch((e) => setError(e.message));
    return () => {
      requestEpoch.current++;
    };
  }, [refresh]);
  const value = Number(amount.replace(/\D/g, ''));
  const pending = rows.some((r) =>
    ['REQUESTED', 'APPROVED', 'PROCESSING', 'RECONCILIATION_REQUIRED'].includes(r.status),
  );
  const bankValid = banks.some((b) => b.id === bank && b.status === 'VERIFIED');
  const canSubmit =
    !!summary?.ready &&
    value >= 50000 &&
    value % 1000 === 0 &&
    value <= summary.availableVnd &&
    bankValid &&
    !pending &&
    !busy;
  function open(which: 'BANK' | 'REQUEST' | 'CANCEL', row?: Row) {
    setAction(which);
    setCancel(row || null);
    setPassword('');
    setError('');
    if (which === 'REQUEST') key.current = crypto.randomUUID();
    dialog.current?.showModal();
  }
  async function send() {
    if (!user) return;
    setBusy(true);
    setError('');
    try {
      if (action === 'BANK') {
        const fields={bankCode,holderName:holder,accountNumber:account};
        const token=await authorize('BANK_ADD',fields,password);
        await api('/author/bank-accounts',{method:'POST',headers:authorizedHeaders(token),body:JSON.stringify({...fields,password})});
        setAccount('');
        setNotice(
          'Đã thêm ngân hàng. Quản trị viên sẽ kiểm tra thông tin chính chủ trước khi bạn rút tiền.',
        );
      } else if (action === 'REQUEST') {
        if (!canSubmit) throw new Error('Kiểm tra số dư, mức rút và ngân hàng đã xác minh.');
        const token=await authorize('WITHDRAW_REQUEST',{bankAccountId:bank,amountVnd:value,idempotencyKey:key.current},password);
        await api('/author/withdrawals', {
          method: 'POST',
          headers: authorizedHeaders(token,{'Idempotency-Key':key.current}),
          body: JSON.stringify({ bankAccountId: bank, amountVnd: value, password }),
        });
        setNotice('Đã gửi yêu cầu. Số xu thu nhập tương ứng được giữ lại để chờ duyệt.');
      } else if (cancel) {
        const token=await authorize('WITHDRAW_CANCEL',{id:cancel.id,version:cancel.version},password);
        await api(`/author/withdrawals/${cancel.id}/cancel`,{method:'POST',headers:authorizedHeaders(token),body:JSON.stringify({version:cancel.version,password})});
        setNotice('Đã hủy yêu cầu và trả lại thu nhập khả dụng.');
      }
      setPassword('');
      dialog.current?.close();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="withdrawal-page">
      <ReaderCenterShell
        title="Rút tiền về tài khoản"
        description="Chuyển thu nhập từ những câu chuyện của bạn về tài khoản ngân hàng."
        icon={Wallet}
      >
        {loading ? (
          <p>Đang mở ví thu nhập…</p>
        ) : !user ? (
          <section className="wallet-ornate withdraw-gate">
            <Wallet size={40} />
            <h2>Thu nhập từ những trang viết</h2>
            <Link className="button" href="/dang-nhap?next=/rut-tien">
              Đăng nhập
            </Link>
          </section>
        ) : user.role === 'ADMIN' ? (
          <section className="wallet-ornate withdraw-gate">
            <ShieldCheck />
            <h2>Bạn đang sử dụng tài khoản quản trị</h2>
            <Link className="button" href="/quan-tri/rut-tien">
              Quản lý yêu cầu rút tiền
            </Link>
          </section>
        ) : (
          <>
            {summary?.environment === 'DEMO' && (
              <div className="withdraw-preview">
                <Info size={18} />
                <span>
                  Chế độ thử nghiệm · Thu nhập và yêu cầu được lưu trong hệ thống, không chuyển tiền
                  thật. Xu thử nghiệm không trở thành tiền có thể chi trả thật.
                </span>
              </div>
            )}
            {summary && !summary.ready && (
              <p className="withdraw-preview">
                Dịch vụ rút tiền chưa được mở. Thu nhập của bạn vẫn được ghi nhận.
              </p>
            )}
            {error && !dialog.current?.open && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="success-message" role="status">
                {notice}
              </p>
            )}
            <div className="withdraw-layout">
              <section className="withdraw-card withdraw-form-card">
                <div className="withdraw-tabs">
                  <button aria-selected="true">
                    <ArrowUpFromLine size={19} />
                    Rút tiền
                  </button>
                  <a href="#withdraw-history">
                    <History size={19} />
                    Lịch sử rút tiền
                  </a>
                </div>
                <div className="withdraw-balance">
                  <Wallet />
                  <div>
                    <span>Xu thu nhập khả dụng</span>
                    <strong>{earnedCoins(summary?.availableVnd || 0)} Xu</strong>
                    <small>Tương đương {money(summary?.availableVnd || 0)} VNĐ</small>
                  </div>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    open('REQUEST');
                  }}
                >
                  <label htmlFor="income-amount">
                    Số tiền muốn rút <em>*</em>
                  </label>
                  <div className="withdraw-money-input">
                    <input
                      id="income-amount"
                      inputMode="numeric"
                      value={amount}
                      onChange={(e) => {
                        const n = e.target.value.replace(/\D/g, '').slice(0, 12);
                        setAmount(n ? money(Number(n)) : '');
                      }}
                    />
                    <span>VNĐ</span>
                  </div>
                  <div className="withdraw-presets">
                    {[50000, 100000, 200000, 500000, 1000000].map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={n === value}
                        onClick={() => setAmount(money(n))}
                      >
                        {money(n)}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setAmount(money(Math.floor((summary?.availableVnd || 0) / 1000) * 1000))
                      }
                    >
                      Tối đa
                    </button>
                  </div>
                  <p className="withdraw-hint">
                    Rút {earnedCoins(value)} xu thu nhập · Tối thiểu 50 xu = 50.000 VNĐ.
                  </p>
                  <div className="withdraw-field-heading">
                    <label htmlFor="income-bank">
                      Ngân hàng nhận tiền <em>*</em>
                    </label>
                    <button type="button" disabled={!summary?.ready} onClick={() => open('BANK')}>
                      <Plus size={15} />
                      Thêm tài khoản
                    </button>
                  </div>
                  <div className="withdraw-bank-select">
                    <Landmark />
                    <select id="income-bank" value={bank} onChange={(e) => setBank(e.target.value)}>
                      <option value="">Chọn ngân hàng đã xác minh</option>
                      {banks
                        .filter((b) => b.status === 'VERIFIED')
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.bank_code} — {b.account_masked} · {b.holder_name}
                          </option>
                        ))}
                    </select>
                  </div>
                  {banks
                    .filter((b) => b.status !== 'VERIFIED')
                    .map((b) => (
                      <p key={b.id} className="withdraw-hint">
                        {b.bank_code} · {b.account_masked}: {labels[b.status] || b.status}
                      </p>
                    ))}
                  <div className="withdraw-calculation">
                    <span>
                      Xu rút<b>{earnedCoins(value)} Xu</b>
                    </span>
                    <span>
                      Tỷ giá<b>1 Xu = 1.000 VNĐ</b>
                    </span>
                    <span>
                      Nhận về<strong>{money(value)} VNĐ</strong>
                    </span>
                  </div>
                  {pending && (
                    <p className="withdraw-hint">
                      Bạn đang có một yêu cầu chờ xử lý. Hãy kiểm tra lịch sử bên dưới.
                    </p>
                  )}
                  <button type="submit" className="withdraw-primary" disabled={!canSubmit}>
                    <ArrowUpFromLine size={18} />
                    Xác nhận rút tiền
                  </button>
                </form>
              </section>
              <aside className="withdraw-aside">
                <section className="withdraw-card">
                  <h2>
                    <Info />
                    Thông tin rút tiền
                  </h2>
                  <ul className="withdraw-rules">
                    <li>
                      <Wallet />
                      <span>
                        Tối thiểu <b>50 xu thu nhập = 50.000 VNĐ.</b>
                      </span>
                    </li>
                    <li>
                      <CheckCircle2 />
                      <span>
                        10 người mua mới chương 2 xu: tác giả được <b>14 xu</b>, nền tảng được 6 xu.
                      </span>
                    </li>
                    <li>
                      <ShieldCheck />
                      <span>
                        Chỉ dùng thu nhập từ giao dịch mua chương. Xu nạp để đọc không thể rút.
                      </span>
                    </li>
                    <li>
                      <Landmark />
                      <span>
                        Ngân hàng chính chủ đã xác minh; quản trị duyệt, chuyển khoản thủ công và
                        đối soát.
                      </span>
                    </li>
                  </ul>
                </section>
                <section className="withdraw-card withdraw-income">
                  <h2>
                    <Wallet />
                    Số dư & Thu nhập
                  </h2>
                  <dl>
                    <div>
                      <dt>Xu để đọc truyện</dt>
                      <dd>{money(balance)} Xu</dd>
                    </div>
                    <div>
                      <dt>Xu thu nhập khả dụng</dt>
                      <dd>{earnedCoins(summary?.availableVnd || 0)} Xu</dd>
                    </div>
                    <div>
                      <dt>Đang giữ để rút</dt>
                      <dd>{earnedCoins(summary?.reservedVnd || 0)} Xu</dd>
                    </div>
                    <div>
                      <dt>Tổng đã nhận</dt>
                      <dd>{money(summary?.paidVnd || 0)} VNĐ</dd>
                    </div>
                  </dl>
                </section>
              </aside>
            </div>
            <section className="withdraw-card withdraw-history" id="withdraw-history">
              <h2>
                <History />
                Lịch sử rút tiền
              </h2>
              <div className="withdraw-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Xu rút</th>
                      <th>Số tiền</th>
                      <th>Ngân hàng</th>
                      <th>Trạng thái</th>
                      <th>Ghi chú</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td>{new Date(r.created_at).toLocaleString('vi-VN')}</td>
                        <td>{earnedCoins(r.amount_vnd)} Xu</td>
                        <td>{money(r.amount_vnd)} VNĐ</td>
                        <td>
                          {r.bank_code} · {r.account_masked}
                        </td>
                        <td>
                          <span
                            className={'withdraw-status ' + (r.status === 'PAID' ? 'paid' : '')}
                          >
                            {labels[r.status] || r.status}
                          </span>
                        </td>
                        <td>{r.reason || '—'}</td>
                        <td>
                          {r.status === 'REQUESTED' && (
                            <button onClick={() => open('CANCEL', r)}>Hủy yêu cầu</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && <p className="withdraw-empty">Chưa có yêu cầu rút tiền.</p>}
            </section>
          </>
        )}
      </ReaderCenterShell>
      <dialog ref={dialog} className="withdraw-dialog" onClose={() => setPassword('')}>
        <button
          className="withdraw-dialog-close"
          aria-label="Đóng"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>
          {action === 'BANK'
            ? 'Thêm ngân hàng'
            : action === 'CANCEL'
              ? 'Hủy yêu cầu rút'
              : 'Xác nhận rút thu nhập'}
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          {action === 'BANK' ? (
            <>
              <label>
                Ngân hàng
                <input
                  required
                  maxLength={40}
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  placeholder="Ví dụ: VCB"
                />
              </label>
              <label>
                Họ tên chủ tài khoản
                <input
                  required
                  minLength={3}
                  maxLength={160}
                  value={holder}
                  onChange={(e) => setHolder(e.target.value)}
                />
              </label>
              <label>
                Số tài khoản
                <input
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6,30}"
                  maxLength={30}
                  value={account}
                  onChange={(e) => setAccount(e.target.value.replace(/\D/g, ''))}
                />
              </label>
            </>
          ) : (
            <p>
              {action === 'CANCEL'
                ? 'Số xu đang giữ sẽ được trả lại ví thu nhập.'
                : `${earnedCoins(value)} xu = ${money(value)} VNĐ. ${banks.find((b) => b.id === bank)?.bank_code || ''} · ${banks.find((b) => b.id === bank)?.account_masked || ''}.`}
            </p>
          )}
          <label>
            Mật khẩu xác nhận
            <input
              type="password"
              autoComplete="current-password"
              required
              maxLength={100}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <button className="withdraw-primary" type="submit" disabled={busy}>
            {busy
              ? 'Đang xử lý…'
              : action === 'BANK'
                ? 'Lưu và chờ xác minh'
                : action === 'CANCEL'
                  ? 'Xác nhận hủy'
                  : 'Gửi yêu cầu rút'}
          </button>
        </form>
      </dialog>
    </div>
  );
}
