'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {useFinanceAuthorization,authorizedHeaders} from '@/components/finance-authorization';
import { Wallet, ShieldCheck, Landmark, History, X } from 'lucide-react';
import { PavilionWorkspace } from '@/components/pavilion-workspace';
import { useAuth } from '@/components/auth-provider';
import { api, money, post } from '@/lib/api';
type Bank = {
  id: string;
  author_id: string;
  bank_code: string;
  holder_name: string;
  account_masked: string;
  status: string;
  display_name: string;
};
type Request = {
  id: string;
  author_id: string;
  bank_account_id: string;
  amount_vnd: number;
  status: string;
  version: number;
  bank_code: string;
  holder_name: string;
  account_masked: string;
  display_name: string;
  reason: string;
  bank_reference?: string;
  evidence_asset_id?: string;
};
type Data = {
  environment: string;
  ready: boolean;
  permissions: string[];
  accounts: Bank[];
  requests: Request[];
};
const statuses: Record<string, string> = {
  REQUESTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  PROCESSING: 'Đang chuyển',
  RECONCILIATION_REQUIRED: 'Cần đối soát',
  PAID: 'Đã chuyển',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
};
export default function Page() {
  const {authorize}=useFinanceAuthorization();
  const { user, loading } = useAuth();
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [action, setAction] = useState(''),
    [bank, setBank] = useState<Bank | null>(null),
    [request, setRequest] = useState<Request | null>(null),
    [password, setPassword] = useState(''),
    [reason, setReason] = useState(''),
    [reference, setReference] = useState(''),
    [amount, setAmount] = useState(''),
    [proof, setProof] = useState<File | null>(null),
    [revealed, setRevealed] = useState(''),
    [confirmed, setConfirmed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const requestEpoch = useRef(0);
  const refresh = useCallback(async () => {
    if (user?.role !== 'ADMIN') return;
    const epoch = ++requestEpoch.current;
    const value = await api<Data>('/admin/finance');
    if (epoch === requestEpoch.current) setData(value);
  }, [user?.id, user?.role]);
  useEffect(() => {
    requestEpoch.current++;
    dialog.current?.close();
    setData(null);
    setRevealed('');
    setPassword('');
    setProof(null);
    setBank(null);
    setRequest(null);
    setError('');
    setNotice('');
    void refresh().catch((e) => setError(e.message));
    return () => {
      requestEpoch.current++;
    };
  }, [refresh]);
  function open(a: string, b?: Bank, r?: Request) {
    setAction(a);
    setBank(b || null);
    setRequest(r || null);
    setPassword('');
    setReason('');
    setReference('');
    setProof(null);
    setRevealed('');
    setError('');
    setConfirmed(false);
    setAmount(a === 'FAILED' ? '0' : r ? String(r.amount_vnd) : '');
    dialog.current?.showModal();
  }
  async function send() {
    if (!confirmed) return;
    setBusy(true);
    setError('');
    try {
      if(action==='REVEAL' && bank){
        const token=await authorize('BANK_REVEAL',{id:bank.id},password);
        const r=await api<{accountNumber:string}>(`/admin/finance/bank-accounts/${bank.id}/reveal`,{method:'POST',headers:authorizedHeaders(token),body:JSON.stringify({password})});
        setRevealed(r.accountNumber);setPassword('');return;
      }
      if(action==='VERIFY' && bank){
        const token=await authorize('BANK_VERIFY',{id:bank.id},password);
        await api(`/admin/finance/bank-accounts/${bank.id}/verify`,{method:'POST',headers:authorizedHeaders(token),body:JSON.stringify({password})});
      }else if(['PAID','FAILED'].includes(action)&&request){
        if(!proof)throw new Error('Cần tải chứng từ chuyển khoản.');
        const form=new FormData();form.set('file',proof);form.set('password',password);
        const e=await api<{id:string}>('/admin/finance/evidence',{method:'POST',body:form});
        const fields={id:request.id,version:request.version,reference,amountVnd:Number(amount),evidenceId:e.id,...(action==='FAILED'?{reason}:{})};
        const token=await authorize(action==='FAILED'?'PAYOUT_FAILED':'PAYOUT_CONFIRM',fields,password);
        await api(`/admin/finance/withdrawals/${request.id}/${action==='FAILED'?'resolve-failed':'confirm'}`,{method:'POST',headers:authorizedHeaders(token),body:JSON.stringify({version:request.version,reference,amountVnd:Number(amount),evidenceId:e.id,password,reason})});
      }else if(request){
        const token=await authorize('WITHDRAW_ACTION',{id:request.id,version:request.version,action,reason},password);
        await api(`/admin/finance/withdrawals/${request.id}/action`,{method:'POST',headers:authorizedHeaders(token),body:JSON.stringify({version:request.version,action,reason,password})});
      }
      setPassword('');
      dialog.current?.close();
      setNotice(
        data?.environment === 'DEMO'
          ? 'Đã cập nhật nghiệp vụ thử nghiệm, không chuyển tiền thật.'
          : 'Đã cập nhật trạng thái và nhật ký giao dịch.',
      );
      await refresh();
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
        <section className="empty-state">
          <ShieldCheck />
          <h2>Bạn cần đăng nhập vào tài khoản quản trị viên</h2>
          <Link href="/dang-nhap?next=/quan-tri/rut-tien" className="button">
            Đăng nhập quản trị
          </Link>
        </section>
      ) : (
        <div className="withdraw-admin">
          <header className="center-banner">
            <Wallet />
            <div>
              <h1>Quản lý rút thu nhập</h1>
              <p>Duyệt hồ sơ, chuyển khoản ngân hàng và đối soát từng yêu cầu.</p>
            </div>
          </header>
          {data?.environment === 'DEMO' && (
            <p className="withdraw-preview">
              Chế độ thử nghiệm · Không thực hiện hoặc yêu cầu chuyển tiền thật. Tất cả xác nhận tại
              đây là mô phỏng nghiệp vụ.
            </p>
          )}
          {!data?.ready && <p className="withdraw-preview">Dịch vụ chi trả đang đóng.</p>}
          {notice && (
            <p className="success-message" role="status">
              {notice}
            </p>
          )}
          {error && !dialog.current?.open && <p className="error-message">{error}</p>}
          <section className="withdraw-card">
            <h2>
              <Landmark />
              Tài khoản nhận tiền
            </h2>
            <div className="withdraw-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Tác giả</th>
                    <th>Ngân hàng</th>
                    <th>Chủ tài khoản</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.accounts.map((b) => (
                    <tr key={b.id}>
                      <td>{b.display_name}</td>
                      <td>
                        {b.bank_code} · {b.account_masked}
                      </td>
                      <td>{b.holder_name}</td>
                      <td>{b.status === 'VERIFIED' ? 'Đã xác minh' : 'Chờ xác minh'}</td>
                      <td>
                        <button
                          disabled={
                            !data.permissions.includes('EXECUTE') &&
                            !data.permissions.includes('VERIFY_BANK')
                          }
                          onClick={() => open('REVEAL', b)}
                        >
                          Xem số tài khoản
                        </button>
                        {b.status === 'PENDING' && data.permissions.includes('VERIFY_BANK') && (
                          <button onClick={() => open('VERIFY', b)}>Xác minh chính chủ</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data?.accounts.length && <p>Chưa có ngân hàng chờ xác minh.</p>}
          </section>
          <section className="withdraw-card withdraw-history">
            <h2>
              <History />
              Yêu cầu rút tiền
            </h2>
            <div className="withdraw-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Tác giả</th>
                    <th>Xu / VNĐ</th>
                    <th>Ngân hàng nhận</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.requests.map((r) => (
                    <tr key={r.id}>
                      <td>{r.display_name}</td>
                      <td>
                        {r.amount_vnd / 1000} Xu
                        <br />
                        {money(r.amount_vnd)} VNĐ
                      </td>
                      <td>
                        {r.bank_code} · {r.account_masked}
                        <br />
                        {r.holder_name}
                      </td>
                      <td>
                        {statuses[r.status] || r.status}
                        <br />
                        <small>{r.reason}</small>
                      </td>
                      <td>
                        {r.status === 'REQUESTED' && data.permissions.includes('APPROVE') && (
                          <>
                            <button onClick={() => open('APPROVE', undefined, r)}>Duyệt</button>
                            <button onClick={() => open('REJECT', undefined, r)}>Từ chối</button>
                          </>
                        )}
                        {r.status === 'APPROVED' && data.permissions.includes('EXECUTE') && (
                          <button onClick={() => open('BEGIN', undefined, r)}>
                            Bắt đầu chi thủ công
                          </button>
                        )}
                        {['PROCESSING', 'RECONCILIATION_REQUIRED'].includes(r.status) &&
                          data.permissions.includes('RECONCILE') && (
                            <>
                              <button onClick={() => open('PAID', undefined, r)}>
                                Đối soát & xác nhận đã trả
                              </button>
                            </>
                          )}
                        {r.status === 'PROCESSING' && data.permissions.includes('EXECUTE') && (
                          <button onClick={() => open('UNKNOWN', undefined, r)}>
                            Chưa rõ kết quả
                          </button>
                        )}
                        {r.status === 'RECONCILIATION_REQUIRED' &&
                          data.permissions.includes('RECONCILE') && (
                            <button onClick={() => open('FAILED', undefined, r)}>
                              Ngân hàng xác nhận không chi tiền
                            </button>
                          )}
                        {r.evidence_asset_id && (
                          <a href={`/api/v1/admin/finance/evidence/${r.evidence_asset_id}`}>
                            Tải chứng từ riêng
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data?.requests.length && <p>Chưa có yêu cầu rút tiền.</p>}
          </section>
        </div>
      )}
      <dialog
        ref={dialog}
        className="withdraw-dialog"
        onClose={() => {
          setPassword('');
          setRevealed('');
          setProof(null);
        }}
      >
        <button
          className="withdraw-dialog-close"
          aria-label="Đóng"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>
          {action === 'FAILED'
            ? 'Xác nhận ngân hàng không chi tiền'
            : action === 'PAID'
              ? 'Đối soát chi trả'
              : action === 'REVEAL'
                ? 'Xem tài khoản nhận'
                : action === 'VERIFY'
                  ? 'Xác minh chính chủ'
                  : 'Xác nhận thao tác'}
        </h2>
        {revealed ? (
          <>
            <p>
              {bank?.bank_code} · {bank?.holder_name}
            </p>
            <strong>{revealed}</strong>
            <p>Số tài khoản chỉ hiển thị trong phiên này. Đóng hộp thoại sau khi đối chiếu.</p>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <p>
              {bank
                ? `${bank.bank_code} · ${bank.account_masked} · ${bank.holder_name}`
                : request
                  ? `${request.display_name} · ${money(request.amount_vnd)} VNĐ · ${request.bank_code} ${request.account_masked}`
                  : ''}
            </p>
            {['PAID', 'FAILED'].includes(action) && (
              <>
                <label>
                  Mã giao dịch ngân hàng
                  <input
                    required
                    pattern="[A-Za-z0-9:/_.-]{6,180}"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                  />
                </label>
                <label>
                  Số tiền thực nhận (VNĐ)
                  <input
                    required
                    inputMode="numeric"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
                  />
                </label>
                <label>
                  Chứng từ PNG/JPEG dưới 2 MB
                  <input
                    type="file"
                    required
                    accept="image/png,image/jpeg"
                    onChange={(e) => setProof(e.target.files?.[0] || null)}
                  />
                </label>
              </>
            )}
            {['REJECT', 'UNKNOWN', 'FAILED'].includes(action) && (
              <label>
                Lý do
                <textarea
                  required
                  minLength={action === 'FAILED' ? 10 : 5}
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
            )}
            <label>
              Mật khẩu quản trị
              <input
                required
                type="password"
                autoComplete="current-password"
                maxLength={100}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label className="withdraw-consent">
              <input
                required
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              {action === 'FAILED'
                ? 'Tôi đã đối chiếu với ngân hàng và xác nhận không có tiền được chi. Chứng từ chỉ là hồ sơ đối chiếu.'
                : action === 'PAID'
                  ? 'Tôi đã đối chiếu số tiền, tài khoản và mã ngân hàng; ảnh chứng từ không thay thế việc kiểm tra sao kê.'
                  : action === 'VERIFY'
                    ? 'Tôi đã kiểm tra thông tin tài khoản chính chủ.'
                    : 'Tôi đã kiểm tra thông tin và xác nhận đúng yêu cầu.'}
            </label>
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <button className="withdraw-primary" disabled={busy || !confirmed}>
              {busy ? 'Đang xử lý…' : 'Xác nhận'}
            </button>
          </form>
        )}
      </dialog>
    </PavilionWorkspace>
  );
}
