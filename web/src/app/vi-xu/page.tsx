'use client';
import { BookOpen } from '@/components/pavilion-icons';
import { ReaderCenterShell } from '@/components/reader-center-shell';
import { CoinIcon } from '@/components/coin-icon';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { Coins, Plus, X, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { api, post, money } from '@/lib/api';
type Pack = { id: string; amountVnd: number; coins: number; label: string };
type Tx = {
  id: string;
  kind: string;
  delta: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
};
type Order = {
  id: string;
  amountVnd: number;
  coins: number;
  status: string;
  mock: boolean;
  provider?: string;
  qrUrl?: string;
  accountNumber?: string;
  bank?: string;
  accountName?: string;
  transferContent?: string;
  expiresAt?: string;
};
export default function Page() {
  const { user, loading, balance, refresh } = useAuth();
  const [packages, setPackages] = useState<Pack[]>([]),
    [txs, setTxs] = useState<Tx[]>([]),
    [order, setOrder] = useState<Order | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(''),
    [demo, setDemo] = useState(false);
  const [paymentMode, setPaymentMode] = useState('DISABLED');
  const credited = useRef('');
  const load = async () => {
    const [packs, config] = await Promise.all([
      api<{ data: Pack[] }>('/packages'),
      api<{ demo: boolean; paymentMode: string }>('/config'),
    ]);
    setPackages(packs.data);
    setDemo(config.demo);
    setPaymentMode(config.paymentMode);
    if (user) setTxs((await api<{ transactions: Tx[] }>('/me/wallet')).transactions);
  };
  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, [user]);
  useEffect(() => {
    setOrder(null);
    credited.current = '';
    if (!user) return;
    let active = true;
    const key = 'mtc:topup:' + user.id,
      id = sessionStorage.getItem(key);
    if (id)
      api<Order>('/me/topups/' + id)
        .then((next) => {
          if (active) setOrder((current) => current || next);
        })
        .catch(() => {
          if (active) sessionStorage.removeItem(key);
        });
    return () => {
      active = false;
    };
  }, [user?.id]);
  useEffect(() => {
    if (user && order) sessionStorage.setItem('mtc:topup:' + user.id, order.id);
  }, [order, user]);
  useEffect(() => {
    if (!order || order.mock || order.status !== 'PENDING') return;
    let active = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await api<Order>('/me/topups/' + order.id);
        if (active) setOrder((current) => (current?.id === next.id ? next : current));
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    };
    const timer = setInterval(() => void check(), 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [order?.id, order?.status, order?.mock]);
  useEffect(() => {
    if (order?.status === 'CREDITED' && credited.current !== order.id) {
      credited.current = order.id;
      setSuccess('Đã cộng ' + order.coins + ' xu vào ví.');
      void refresh();
      void load().catch((e) => setError(e.message));
    }
  }, [order?.id, order?.status]);
  const checkPayment = async () => {
    if (!order) return;
    setBusy(true);
    setError('');
    try {
      const next = await api<Order>('/me/topups/' + order.id);
      setOrder((current) => (current?.id === next.id ? next : current));
      if (next.status === 'PENDING')
        setSuccess(
          'Đang chờ xác nhận từ ngân hàng. Hệ thống sẽ tự cập nhật khi nhận được giao dịch.',
        );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const start = async (p: Pack) => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      setOrder(
        await api<Order>('/me/topups', {
          method: 'POST',
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: JSON.stringify({ packageId: p.id }),
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const confirm = async () => {
    if (!order) return;
    setBusy(true);
    try {
      await post(`/me/topups/${order.id}/simulate`);
      await refresh();
      await load();
      setSuccess(`Đã cộng ${order.coins} xu thử nghiệm vào ví.`);
      setOrder(null);
      if (user) sessionStorage.removeItem('mtc:topup:' + user.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ReaderCenterShell
      title="Nạp xu"
      description="Mở khóa những chương truyện bạn yêu thích tại Mộng Thư Các."
      icon={Coins}
      dark
    >
      {loading ? (
        <p className="loading-line">Đang mở ví…</p>
      ) : !user ? (
        <div className="empty-state">
          <CoinIcon size={48} />
          <h2>Ví xu của bạn</h2>
          <Link className="button" href="/dang-nhap?next=/vi-xu">
            Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          <div className="wallet-ribbon">
            <CoinIcon size={44} />
            <div>
              <span>Số dư hiện tại</span>
              <strong>{balance.toLocaleString('vi-VN')} Xu</strong>
            </div>
            <p>Mở một lần, đọc lại bất cứ khi nào.</p>
          </div>
          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="success-message" role="status">
              {success}
            </div>
          )}
          {order?.status === 'REVIEW_REQUIRED' && (
            <div className="notice">
              Giao dịch cần đối soát. <Link href="/ho-tro">Gửi yêu cầu hỗ trợ</Link> cùng mã đơn{' '}
              {order.id.slice(0, 8).toUpperCase()}.
            </div>
          )}
          <div className="wallet-layout">
            <section className="wallet-ornate">
              <h2>
                <Coins />
                Chọn gói nạp xu
              </h2>
              <div className="packages">
                {packages.map((p, i) => (
                  <button
                    className={'package ' + (order?.amountVnd === p.amountVnd ? 'selected' : '')}
                    key={p.id}
                    disabled={busy || paymentMode === 'DISABLED'}
                    onClick={() => void start(p)}
                  >
                    <div className="coin-stack">
                      <CoinIcon size={48} />
                      {i > 0 && <CoinIcon size={35} />}
                    </div>
                    <strong className="coins-big">{p.coins.toLocaleString('vi-VN')} Xu</strong>
                    <span>{p.label}</span>
                    <b className="package-price">{money(p.amountVnd)} đ</b>
                  </button>
                ))}
              </div>
            </section>
            <section className="wallet-ornate wallet-payment">
              <h2>
                <CheckCircle2 />
                Xác nhận nạp xu
              </h2>
              <div className="wallet-mode">
                {paymentMode === 'SEPAY'
                  ? 'Chuyển khoản VietQR qua SePay'
                  : paymentMode === 'MOCK'
                    ? 'Thanh toán thử nghiệm'
                    : 'Thanh toán chưa sẵn sàng'}
              </div>
              <div className="payment-preview">
                {order?.qrUrl && order.status === 'PENDING' ? (
                  <img
                    className="payment-qr"
                    src={order.qrUrl}
                    alt="QR chuyển khoản nạp xu"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <CoinIcon size={76} />
                )}
                <h3>{order ? order.coins + ' Xu' : 'Chọn gói xu bạn muốn nạp'}</h3>
                <p>
                  {order
                    ? money(order.amountVnd) + ' đ'
                    : 'Thông tin xác nhận sẽ hiển thị tại đây.'}
                </p>
                {order && (
                  <dl>
                    <div>
                      <dt>Mã đơn</dt>
                      <dd>{order.id.slice(0, 8).toUpperCase()}</dd>
                    </div>
                    <div>
                      <dt>Trạng thái</dt>
                      <dd>
                        {{
                          PENDING: order.mock ? 'Chờ xác nhận thử nghiệm' : 'Chờ chuyển khoản',
                          CREDITED: 'Đã cộng xu',
                          EXPIRED: 'Đơn đã hết hạn',
                          REVIEW_REQUIRED: 'Cần đối soát với quản trị viên',
                        }[order.status] || order.status}
                      </dd>
                    </div>
                    {!order.mock && (
                      <>
                        <div>
                          <dt>Ngân hàng</dt>
                          <dd>{order.bank}</dd>
                        </div>
                        <div>
                          <dt>Tài khoản nhận</dt>
                          <dd>{order.accountNumber}</dd>
                        </div>
                        <div>
                          <dt>Chủ tài khoản</dt>
                          <dd>{order.accountName}</dd>
                        </div>
                        <div>
                          <dt>Nội dung chuyển khoản</dt>
                          <dd className="transfer-code">
                            {order.transferContent}
                            <button
                              className="text-link"
                              type="button"
                              onClick={() => {
                                void navigator.clipboard
                                  .writeText(order.transferContent || '')
                                  .then(() => setSuccess('Đã sao chép nội dung chuyển khoản.'))
                                  .catch(() =>
                                    setError(
                                      'Chưa sao chép được. Vui lòng sao chép nội dung hiển thị.',
                                    ),
                                  );
                              }}
                            >
                              Sao chép
                            </button>
                          </dd>
                        </div>
                        <div>
                          <dt>Hiệu lực đến</dt>
                          <dd>
                            {order.expiresAt
                              ? new Date(order.expiresAt).toLocaleString('vi-VN')
                              : '—'}
                          </dd>
                        </div>
                      </>
                    )}
                  </dl>
                )}
              </div>
              <div className="payment-instructions">
                <h3>Hướng dẫn nạp xu</h3>
                <ol>
                  <li>Chọn gói xu bạn muốn nạp.</li>
                  <li>Kiểm tra số tiền và số xu của gói.</li>
                  <li>
                    {paymentMode === 'SEPAY'
                      ? 'Quét QR, giữ nguyên số tiền và nội dung chuyển khoản. Xu được cộng khi ngân hàng xác nhận.'
                      : 'Xác nhận nạp thử để kiểm tra tính năng.'}
                  </li>
                </ol>
                <p>
                  {paymentMode === 'SEPAY'
                    ? 'Nếu chuyển thiếu, thừa hoặc sau hạn, vui lòng liên hệ hỗ trợ để đối soát.'
                    : 'Không chuyển khoản tiền thật. Kết nối SePay chưa được cấu hình.'}
                </p>
              </div>
              <button
                className="button"
                disabled={
                  !order || busy || paymentMode === 'DISABLED' || order.status === 'CREDITED'
                }
                onClick={() => void (order?.mock ? confirm() : checkPayment())}
              >
                <CheckCircle2 size={18} />
                {busy
                  ? 'Đang xử lý…'
                  : order?.mock || paymentMode === 'MOCK'
                    ? 'Xác nhận nạp thử'
                    : 'Kiểm tra thanh toán'}
              </button>
            </section>
          </div>
          <section className="wallet-ornate wallet-history" id="lich-su">
            <h2>
              <BookOpen />
              Lịch sử giao dịch
            </h2>
            {txs.length ? (
              <div className="transactions">
                {txs.map((t) => (
                  <div className="transaction" key={t.id}>
                    {t.kind === 'TOPUP' ? <Plus size={20} /> : <BookOpen size={20} />}
                    <div>
                      <p>{t.description}</p>
                      <small>
                        {new Date(t.createdAt).toLocaleString('vi-VN')} · Số dư {t.balanceAfter} xu
                      </small>
                    </div>
                    <strong className={'delta ' + (t.delta < 0 ? 'negative' : '')}>
                      {t.delta > 0 ? '+' : ''}
                      {t.delta} xu
                    </strong>
                  </div>
                ))}
              </div>
            ) : (
              <p>Chưa có giao dịch.</p>
            )}
          </section>
        </>
      )}
    </ReaderCenterShell>
  );
}
