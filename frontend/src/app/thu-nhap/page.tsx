'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/auth-provider';
import { ReaderCenterShell } from '@/components/reader-center-shell';
type Income = {
  summary: {
    environment: string;
    availableVnd: number;
    reservedVnd: number;
    paidVnd: number;
    recoverableDebtVnd: number;
  };
  totals: {
    purchases: number;
    gross_coins: number;
    gross_vnd: number;
    author_vnd: number;
    platform_vnd: number;
    recovered_vnd: number;
  };
  reversedVnd: number;
  data: {
    id: string;
    story_title: string;
    chapter_title: string;
    coins_spent: number;
    gross_vnd: number;
    author_vnd: number;
    platform_vnd: number;
    debt_recovered_vnd: number;
    adjusted_vnd: number;
    reversed_at: string | null;
    created_at: string;
  }[];
  daily: { day_bucket: string; purchases: number; author_vnd: number }[];
};
const money = (n: number) => n.toLocaleString('vi-VN') + ' đ';
export default function Page() {
  const { user, loading } = useAuth(),
    [data, setData] = useState<Income | null>(null),
    [page, setPage] = useState(0),
    [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setData(null);
    if (user?.role === 'USER')
      void api<Income>('/author/income?page=' + page)
        .then((r) => {
          if (live) setData(r);
        })
        .catch((e) => {
          if (live) setError(e.message);
        });
    return () => {
      live = false;
    };
  }, [user?.id, user?.role, page]);
  return (
    <ReaderCenterShell
      title="Thu nhập tác giả"
      description="Theo dõi doanh thu mở chương và các khoản đối soát."
      icon={ChartNoAxesCombined}
    >
      <div className="security-page">
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        {loading ? (
          <p>Đang tải…</p>
        ) : !user ? (
          <Link className="button" href="/dang-nhap?next=/thu-nhap">
            Đăng nhập
          </Link>
        ) : user.role !== 'USER' ? (
          <p>
            Thống kê này dành cho tài khoản độc giả và tác giả. Quản trị viên xem báo cáo tại trang
            quản trị.
          </p>
        ) : data ? (
          <>
            {data.summary.environment === 'DEMO' && (
              <p className="admin-badge">Dữ liệu thử nghiệm · Không có giá trị rút tiền thật</p>
            )}
            <div className="income-summary">
              {[
                ['Thu nhập khả dụng', data.summary.availableVnd],
                ['Đang giữ để rút', data.summary.reservedVnd],
                ['Đã chi trả', data.summary.paidVnd],
                ['Khoản cần thu hồi', data.summary.recoverableDebtVnd],
              ].map(([label, value]) => (
                <section className="ornate-panel" key={String(label)}>
                  <h2>{label}</h2>
                  <strong>{money(Number(value))}</strong>
                </section>
              ))}
            </div>
            <section className="ornate-panel">
              <h2>Chia sẻ doanh thu</h2>
              <p>
                {data.totals.purchases.toLocaleString('vi-VN')} lượt mở chương ·{' '}
                {data.totals.gross_coins.toLocaleString('vi-VN')} xu
              </p>
              <p>
                Doanh thu gộp: {money(data.totals.gross_vnd)} · Phần tác giả 70%:{' '}
                {money(data.totals.author_vnd)} · Phần nền tảng 30%:{' '}
                {money(data.totals.platform_vnd)}
              </p>
              <p>
                Đã đảo thu nhập do hoàn chương: {money(data.reversedVnd)} · Đã bù khoản thu hồi:{' '}
                {money(data.totals.recovered_vnd)}
              </p>
              <Link className="button" href="/rut-tien">
                Rút thu nhập
              </Link>
            </section>
            <section className="ornate-panel">
              <h2>Thu nhập gộp tác giả trong 30 ngày (ngày UTC)</h2>
              {data.daily.length ? (
                <div className="income-daily">
                  {data.daily.map((d) => (
                    <div key={d.day_bucket}>
                      <time>{d.day_bucket}</time>
                      <meter
                        min={0}
                        max={Math.max(1, ...data.daily.map((x) => x.author_vnd))}
                        value={d.author_vnd}
                      />
                      <span>{money(d.author_vnd)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p>Chưa có lượt mở chương tạo thu nhập.</p>
              )}
            </section>
            <section className="ornate-panel">
              <h2>Chi tiết từng lượt mở chương</h2>
              <div className="withdraw-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      <th>Tác phẩm / Chương</th>
                      <th>Xu</th>
                      <th>Thu nhập 70%</th>
                      <th>Đối soát</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.map((e) => (
                      <tr key={e.id}>
                        <td>{new Date(e.created_at).toLocaleString('vi-VN')}</td>
                        <td>
                          {e.story_title}
                          <br />
                          {e.chapter_title}
                        </td>
                        <td>{e.coins_spent}</td>
                        <td>{money(e.author_vnd)}</td>
                        <td>
                          {e.reversed_at
                            ? 'Đã hoàn chương'
                            : e.debt_recovered_vnd
                              ? 'Đã bù khoản thu hồi'
                              : e.adjusted_vnd
                                ? 'Đã điều chỉnh'
                                : 'Đã ghi nhận'}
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
                  disabled={(page + 1) * 30 >= data.totals.purchases}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                </button>
              </div>
            </section>
          </>
        ) : (
          <p>Đang tải thu nhập…</p>
        )}
      </div>
    </ReaderCenterShell>
  );
}
