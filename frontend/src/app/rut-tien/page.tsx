'use client';

import Link from 'next/link';
import { LiveWithdrawal } from '@/components/live-withdrawal';
import { Suspense, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ArrowUpFromLine,
  Wallet,
  History,
  Info,
  Landmark,
  ShieldCheck,
  Clock3,
  CheckCircle2,
  Crown,
  Settings,
  X,
  ChevronRight,
} from 'lucide-react';
import { ReaderCenterShell } from '@/components/reader-center-shell';
import { CoinIcon } from '@/components/coin-icon';
import { useAuth } from '@/components/auth-provider';
import { money } from '@/lib/api';

type Withdrawal = {
  id: string;
  date: string;
  amount: number;
  bank: string;
  status: 'REQUESTED' | 'PAID';
  note: string;
};
const sampleHistory: Withdrawal[] = [
  {
    id: 'M0158',
    date: '2026-12-05T19:24:00+07:00',
    amount: 500000,
    bank: 'Vietcombank •••• 5678',
    status: 'PAID',
    note: 'Nhận tiền thành công',
  },
  {
    id: 'M0147',
    date: '2026-11-28T10:12:00+07:00',
    amount: 300000,
    bank: 'Vietcombank •••• 5678',
    status: 'PAID',
    note: 'Nhận tiền thành công',
  },
  {
    id: 'M0139',
    date: '2026-11-15T16:40:00+07:00',
    amount: 1000000,
    bank: 'Vietcombank •••• 5678',
    status: 'PAID',
    note: 'Đã đối soát',
  },
];

export default function Page() {
  return (
    <Suspense fallback={<p className="loading-line">Đang mở ví thu nhập…</p>}>
      <WithdrawalRoute />
    </Suspense>
  );
}

function WithdrawalRoute() {
  const preview = useSearchParams().get('preview') === '1';
  return preview ? <WithdrawalPage /> : <LiveWithdrawal />;
}

function WithdrawalPage() {
  const { user, loading, balance } = useAuth();
  const preview = useSearchParams().get('preview') === '1';
  const [tab, setTab] = useState<'withdraw' | 'history'>('withdraw');
  const [amountText, setAmountText] = useState('50.000');
  const [bank, setBank] = useState('vcb');
  const [accepted, setAccepted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [rows, setRows] = useState<Withdrawal[]>(sampleHistory);
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const banksDialog = useRef<HTMLDialogElement>(null);
  const available = preview ? 1280000 : 0;
  const amount = Number(amountText.replace(/\D/g, ''));
  const pending = preview && submitted;
  const availableNow = available - (pending ? rows[0].amount : 0);
  const validAmount = Number.isSafeInteger(amount) && amount >= 50000 && amount <= availableNow;
  const canSubmit = preview && validAmount && !!bank && !pending;
  const bankName = bank === 'vcb' ? 'Vietcombank •••• 5678' : 'Techcombank •••• 9021';
  const histories = preview ? rows : [];
  function chooseAmount(value: number) {
    setAmountText(value ? money(value) : '');
  }
  function openConfirmation() {
    if (!canSubmit) return;
    setAccepted(false);
    confirmDialog.current?.showModal();
  }
  function submitPreview() {
    if (!canSubmit || !accepted) return;
    setRows((current) => [
      {
        id: 'M' + String(Date.now()).slice(-6),
        date: new Date().toISOString(),
        amount,
        bank: bankName,
        status: 'REQUESTED',
        note: 'Yêu cầu mẫu · không chuyển tiền thật',
      },
      ...current,
    ]);
    setSubmitted(true);
    confirmDialog.current?.close();
  }
  return (
    <div className="withdrawal-page">
      <ReaderCenterShell
        title="Rút tiền về tài khoản"
        description="Chuyển thu nhập từ những câu chuyện của bạn về tài khoản ngân hàng."
        icon={Wallet}
      >
        {loading && !preview ? (
          <p className="loading-line">Đang mở ví thu nhập…</p>
        ) : !user && !preview ? (
          <section className="wallet-ornate withdraw-gate">
            <Wallet size={44} />
            <h2>Thu nhập từ những trang viết</h2>
            <p>Đăng nhập để xem thu nhập và các yêu cầu rút tiền của bạn.</p>
            <div>
              <Link className="button" href="/dang-nhap?next=/rut-tien">
                Đăng nhập
              </Link>
              <Link className="text-link" href="/rut-tien?preview=1">
                Xem trước giao diện
              </Link>
            </div>
          </section>
        ) : user?.role === 'ADMIN' && !preview ? (
          <section className="wallet-ornate withdraw-gate">
            <ShieldCheck size={44} />
            <h2>Ví thu nhập dành cho tác giả</h2>
            <p>Bạn đang sử dụng tài khoản quản trị viên.</p>
            <Link className="button" href="/rut-tien?preview=1">
              Xem trước giao diện tác giả
            </Link>
          </section>
        ) : (
          <>
            <div className="withdraw-preview" role="status">
              <Info size={18} />
              <span>
                {preview
                  ? 'Bản xem trước · Số dư, ngân hàng và lịch sử là dữ liệu mẫu. Mọi thao tác tại đây không chuyển tiền thật.'
                  : 'Rút thu nhập hiện chưa khả dụng. Bạn có thể xem trước giao diện trước khi dịch vụ được mở.'}
              </span>
              {!preview && (
                <Link href="/rut-tien?preview=1">
                  Xem trước <ChevronRight size={16} />
                </Link>
              )}
            </div>
            <div className="withdraw-layout">
              <section className="withdraw-card withdraw-form-card">
                <div className="withdraw-tabs" role="tablist" aria-label="Ví thu nhập">
                  <button
                    id="withdraw-tab"
                    role="tab"
                    aria-selected={tab === 'withdraw'}
                    aria-controls="withdraw-panel"
                    onClick={() => setTab('withdraw')}
                  >
                    <ArrowUpFromLine size={20} />
                    Rút tiền
                  </button>
                  <button
                    id="history-tab"
                    role="tab"
                    aria-selected={tab === 'history'}
                    aria-controls="history-panel"
                    onClick={() => setTab('history')}
                  >
                    <History size={20} />
                    Lịch sử rút tiền
                  </button>
                </div>
                {tab === 'withdraw' ? (
                  <div id="withdraw-panel" role="tabpanel" aria-labelledby="withdraw-tab">
                    <div className="withdraw-balance">
                      <Wallet size={29} />
                      <div>
                        <span>Số dư khả dụng để rút</span>
                        <strong>
                          {money(availableNow)} <small>VNĐ</small>
                        </strong>
                      </div>
                      <Info size={17} aria-label="Thu nhập khả dụng tách biệt với xu đọc truyện" />
                    </div>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        openConfirmation();
                      }}
                    >
                      <label htmlFor="withdraw-amount">
                        Nhập số tiền muốn rút <em>*</em>
                      </label>
                      <div className="withdraw-money-input">
                        <input
                          id="withdraw-amount"
                          inputMode="numeric"
                          autoComplete="off"
                          value={amountText}
                          onChange={(event) => {
                            const digits = event.target.value.replace(/\D/g, '').slice(0, 12);
                            setAmountText(digits ? money(Number(digits)) : '');
                          }}
                          aria-describedby="withdraw-amount-help"
                        />
                        <span>VNĐ</span>
                      </div>
                      <div className="withdraw-presets">
                        {[50000, 100000, 200000, 500000, 1000000].map((value) => (
                          <button
                            type="button"
                            key={value}
                            aria-pressed={amount === value}
                            onClick={() => chooseAmount(value)}
                          >
                            {money(value)}
                          </button>
                        ))}
                        <button type="button" onClick={() => chooseAmount(availableNow)}>
                          Tối đa
                        </button>
                      </div>
                      <p
                        id="withdraw-amount-help"
                        className={
                          'withdraw-hint ' + (preview && amount > availableNow ? 'invalid' : '')
                        }
                      >
                        <Info size={14} />
                        {preview && amount > availableNow
                          ? 'Số tiền vượt quá thu nhập khả dụng.'
                          : 'Hạn mức mẫu: từ 50.000 VNĐ. Chính sách chính thức sẽ được công bố khi mở rút tiền.'}
                      </p>
                      <div className="withdraw-field-heading">
                        <label htmlFor="withdraw-bank">
                          Chọn tài khoản nhận tiền <em>*</em>
                        </label>
                        <button type="button" onClick={() => banksDialog.current?.showModal()}>
                          <Settings size={15} />
                          Quản lý tài khoản
                        </button>
                      </div>
                      <div className="withdraw-bank-select">
                        <Landmark size={25} />
                        <select
                          id="withdraw-bank"
                          value={preview ? bank : ''}
                          disabled={!preview}
                          onChange={(event) => setBank(event.target.value)}
                        >
                          {!preview && <option value="">Chưa có tài khoản nhận tiền</option>}
                          <option value="vcb">Vietcombank — •••• 5678</option>
                          <option value="tcb">Techcombank — •••• 9021</option>
                        </select>
                      </div>
                      {preview && (
                        <p className="withdraw-bank-owner">Chủ tài khoản mẫu: Huỳnh Minh Thư</p>
                      )}
                      <div className="withdraw-calculation">
                        <span>
                          Số tiền rút <b>{money(amount || 0)} VNĐ</b>
                        </span>
                        <span>
                          Phí mẫu <b>0 VNĐ</b>
                        </span>
                        <span>
                          Thực nhận <strong>{money(amount || 0)} VNĐ</strong>
                        </span>
                      </div>
                      {submitted && (
                        <p className="withdraw-success" role="status">
                          <CheckCircle2 size={18} />
                          Đã tạo yêu cầu mẫu. Số tiền được chuyển sang chờ xử lý trong bản xem
                          trước.
                        </p>
                      )}
                      <button className="withdraw-primary" type="submit" disabled={!canSubmit}>
                        <ArrowUpFromLine size={19} />
                        {pending ? 'Đã có yêu cầu mẫu đang chờ' : 'Xác nhận rút tiền'}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div
                    id="history-panel"
                    role="tabpanel"
                    aria-labelledby="history-tab"
                    className="withdraw-history-summary"
                  >
                    <History size={38} />
                    <h2>Hành trình thu nhập của bạn</h2>
                    <p>
                      {histories.length
                        ? `${histories.length} yêu cầu trong lịch sử${preview ? ' mẫu' : ''}.`
                        : 'Chưa có yêu cầu rút tiền.'}
                    </p>
                    <a href="#withdraw-history">
                      Xem danh sách yêu cầu <ChevronRight size={17} />
                    </a>
                    <button type="button" onClick={() => setTab('withdraw')}>
                      Tạo yêu cầu rút tiền
                    </button>
                  </div>
                )}
              </section>
              <aside className="withdraw-aside">
                <section className="withdraw-card">
                  <h2>
                    <Info size={23} />
                    Thông tin rút tiền
                  </h2>
                  <ul className="withdraw-rules">
                    <li>
                      <Wallet />
                      <span>
                        Hạn mức tối thiểu: <b>50.000 VNĐ.</b>
                      </span>
                    </li>
                    <li>
                      <Clock3 />
                      <span>
                        Thời gian dự kiến: <b>1–3 ngày làm việc</b> sau khi hồ sơ hợp lệ.
                      </span>
                    </li>
                    <li>
                      <ShieldCheck />
                      <span>
                        Rút về tài khoản ngân hàng <b>chính chủ, đã xác minh.</b>
                      </span>
                    </li>
                    <li>
                      <Landmark />
                      <span>
                        Quản trị viên duyệt, chuyển khoản và đối soát trước khi xác nhận đã trả.
                      </span>
                    </li>
                  </ul>
                  <p className="withdraw-policy-note">
                    Tối thiểu 50 xu = 50.000 VNĐ. Phí và thời gian trong bản xem trước là tham khảo.
                  </p>
                </section>
                <section className="withdraw-card withdraw-income">
                  <h2>
                    <Crown size={23} />
                    Số dư & Thu nhập
                  </h2>
                  <dl>
                    <div>
                      <dt>
                        <CoinIcon size={24} />
                        Số dư xu
                      </dt>
                      <dd>
                        {money(preview ? 2350 : balance)} Xu <Link href="/vi-xu">Nạp xu</Link>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Wallet size={21} />
                        Thu nhập khả dụng
                      </dt>
                      <dd>{money(availableNow)} VNĐ</dd>
                    </div>
                    <div>
                      <dt>
                        <Clock3 size={21} />
                        Đang chờ xử lý
                      </dt>
                      <dd>{money(pending ? rows[0].amount : 0)} VNĐ</dd>
                    </div>
                    <div>
                      <dt>
                        <Crown size={21} />
                        Tổng đã nhận
                      </dt>
                      <dd>{money(preview ? 5430000 : 0)} VNĐ</dd>
                    </div>
                  </dl>
                  <p>
                    Xu dùng để mở chương. Chỉ thu nhập tác giả đủ điều kiện mới được rút về ngân
                    hàng.
                  </p>
                </section>
              </aside>
            </div>
            <section className="withdraw-card withdraw-history" id="withdraw-history">
              <div className="withdraw-section-heading">
                <h2>
                  <History size={24} />
                  Lịch sử rút tiền
                </h2>
                <span>
                  {histories.length} yêu cầu{preview ? ' mẫu' : ''}
                </span>
              </div>
              {histories.length ? (
                <div
                  className="withdraw-table-scroll"
                  tabIndex={0}
                  aria-label="Bảng lịch sử rút tiền"
                >
                  <table>
                    <thead>
                      <tr>
                        <th>Mã yêu cầu</th>
                        <th>Thời gian yêu cầu</th>
                        <th>Số tiền</th>
                        <th>Tài khoản nhận</th>
                        <th>Trạng thái</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {histories.map((row) => (
                        <tr key={row.id}>
                          <td>{row.id}</td>
                          <td>
                            {new Date(row.date).toLocaleString('vi-VN', {
                              timeZone: 'Asia/Ho_Chi_Minh',
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td>{money(row.amount)} VNĐ</td>
                          <td>{row.bank}</td>
                          <td>
                            <span
                              className={'withdraw-status ' + (row.status === 'PAID' ? 'paid' : '')}
                            >
                              {row.status === 'PAID' ? (
                                <CheckCircle2 size={14} />
                              ) : (
                                <Clock3 size={14} />
                              )}
                              {row.status === 'PAID' ? 'Đã chuyển' : 'Chờ duyệt'}
                            </span>
                          </td>
                          <td>{row.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="withdraw-empty">Các yêu cầu rút tiền của bạn sẽ xuất hiện tại đây.</p>
              )}
            </section>
          </>
        )}
      </ReaderCenterShell>
      <dialog ref={confirmDialog} className="withdraw-dialog">
        <button
          type="button"
          className="withdraw-dialog-close"
          aria-label="Đóng xác nhận"
          onClick={() => confirmDialog.current?.close()}
        >
          <X />
        </button>
        <Wallet size={35} />
        <h2>Xác nhận yêu cầu mẫu</h2>
        <p>Kiểm tra tài khoản và số tiền trước khi tiếp tục.</p>
        <dl>
          <div>
            <dt>Tài khoản nhận</dt>
            <dd>{bankName}</dd>
          </div>
          <div>
            <dt>Số tiền nhận</dt>
            <dd>{money(amount)} VNĐ</dd>
          </div>
        </dl>
        <label className="withdraw-consent">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
          />
          Tôi hiểu đây là dữ liệu mẫu, không chuyển tiền thật.
        </label>
        <div className="withdraw-dialog-actions">
          <button type="button" onClick={() => confirmDialog.current?.close()}>
            Quay lại
          </button>
          <button
            type="button"
            className="withdraw-primary"
            disabled={!accepted || !canSubmit}
            onClick={submitPreview}
          >
            Gửi yêu cầu mẫu
          </button>
        </div>
      </dialog>
      <dialog ref={banksDialog} className="withdraw-dialog">
        <button
          type="button"
          className="withdraw-dialog-close"
          aria-label="Đóng tài khoản ngân hàng"
          onClick={() => banksDialog.current?.close()}
        >
          <X />
        </button>
        <Landmark size={35} />
        <h2>Tài khoản nhận tiền</h2>
        <p>
          {preview
            ? 'Tài khoản minh họa đã che số. Chọn một tài khoản để xem giao diện.'
            : 'Chưa có tài khoản ngân hàng được xác minh. Dịch vụ rút tiền hiện chưa khả dụng.'}
        </p>
        {preview && (
          <div className="withdraw-bank-options">
            {[
              ['vcb', 'Vietcombank •••• 5678'],
              ['tcb', 'Techcombank •••• 9021'],
            ].map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={bank === id}
                onClick={() => {
                  setBank(id);
                  banksDialog.current?.close();
                }}
              >
                <Landmark size={22} />
                <span>
                  {label}
                  <small>Huỳnh Minh Thư · Tài khoản mẫu</small>
                </span>
                {bank === id && <CheckCircle2 size={19} />}
              </button>
            ))}
          </div>
        )}
        <p className="withdraw-policy-note">
          Không nhập số tài khoản hoặc thông tin ngân hàng thật trong bản xem trước.
        </p>
      </dialog>
    </div>
  );
}
