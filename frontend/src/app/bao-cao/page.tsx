'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/auth-provider';
import { ReaderCenterShell } from '@/components/reader-center-shell';
const reportLabels: Record<string, string> = {
  OPEN: 'Đã tiếp nhận',
  IN_REVIEW: 'Đang rà soát',
  RESOLVED: 'Đã xử lý',
  DISMISSED: 'Không đủ căn cứ',
};
type Row = {
  id: string;
  target_kind: string;
  category: string;
  details: string;
  status: string;
  resolution: string;
  created_at: string;
};
export default function Page() {
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<Row[]>([]),
    [error, setError] = useState('');
  useEffect(() => {
    setRows([]);
    if (user)
      void api<{ data: Row[] }>('/me/reports')
        .then((r) => setRows(r.data))
        .catch((e) => setError(e.message));
  }, [user?.id]);
  return (
    <ReaderCenterShell
      title="Báo cáo của tôi"
      description="Theo dõi kết quả rà soát nội dung bạn đã báo cáo."
      icon={Flag}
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
          <Link className="button" href="/dang-nhap?next=/bao-cao">
            Đăng nhập
          </Link>
        ) : (
          <>
            {rows.map((r) => (
              <article className="ornate-panel" key={r.id}>
                <h2>Báo cáo #{r.id.slice(0, 8).toUpperCase()}</h2>
                <span className="admin-badge">{reportLabels[r.status]}</span>
                <p className="support-original">{r.details}</p>
                {r.resolution && (
                  <p>
                    <strong>Kết quả: </strong>
                    {r.resolution}
                  </p>
                )}
                <small>{new Date(r.created_at).toLocaleString('vi-VN')}</small>
              </article>
            ))}
            {!rows.length && (
              <section className="ornate-panel">
                <p>
                  Chưa có báo cáo. Bạn có thể dùng nút Báo cáo tại tác phẩm, chương hoặc bình luận
                  cần rà soát.
                </p>
                <Link href="/">Khám phá truyện</Link>
              </section>
            )}
          </>
        )}
      </div>
    </ReaderCenterShell>
  );
}
