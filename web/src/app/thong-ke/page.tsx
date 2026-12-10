'use client';
import { BookOpen } from '@/components/pavilion-icons';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BarChart3, Clock3, Coins, Eye } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { api } from '@/lib/api';
type Row = {
  id: string;
  title: string;
  views: number;
  starts: number;
  completions: number;
  active_seconds: number;
  sessions: number;
};
type Stats = {
  days: number;
  stories: Row[];
  unlocks: { id: string; title: string; unlocks: number; coins: number }[];
  notice: string;
};
export default function Analytics() {
  const { user, loading } = useAuth();
  const [data, setData] = useState<Stats | null>(null),
    [error, setError] = useState('');
  useEffect(() => {
    if (user?.role === "ADMIN")
      api<Stats>(user.role === 'ADMIN' ? '/admin/analytics' : '/author/analytics')
        .then(setData)
        .catch((e) => setError(e.message));
  }, [user]);
  const sum = (key: keyof Row) => data?.stories.reduce((n, s) => n + Number(s[key] || 0), 0) || 0;
  const coins = data?.unlocks.reduce((n, s) => n + Number(s.coins), 0) || 0,
    max = Math.max(1, ...(data?.stories.map((s) => Number(s.active_seconds)) || []));
  return (
    <div className="wrap analytics-page">
      <div className="page-header">
        <span className="eyebrow">NHỮNG CÂU CHUYỆN ĐANG ĐƯỢC ĐỌC</span>
        <h1>Nhịp đọc Mộng Thư Các</h1>
        <p>
          {user?.role === 'ADMIN' ? 'Toàn bộ thư viện' : 'Những tác phẩm của bạn'} · 30 ngày gần
          nhất
        </p>
      </div>
      {loading ? (
        <p>Đang tải…</p>
      ) : user?.role !== "ADMIN" ? (
        <Link href="/dang-nhap?next=/thong-ke" className="button">
          Chỉ quản trị viên được xem thống kê
        </Link>
      ) : (
        <>
          {error && <div className="error-message">{error}</div>}
          <div className="metric-grid">
            {[
              [Eye, 'Lượt xem truyện', sum('views')],
              [BookOpen, 'Lượt bắt đầu chương', sum('starts')],
              [Clock3, 'Phút đọc chủ động', Math.round(sum('active_seconds') / 60)],
              [Coins, 'Xu mở khóa', coins],
            ].map(([Icon, label, value]) => {
              const Symbol = Icon as typeof Eye;
              return (
                <article className="metric-card" key={String(label)}>
                  <Symbol size={21} />
                  <span>{String(label)}</span>
                  <strong>{Number(value).toLocaleString('vi-VN')}</strong>
                </article>
              );
            })}
          </div>
          <div className="panel">
            <div className="section-heading">
              <h2>
                <BarChart3 size={23} /> Thời gian dành cho từng tác phẩm
              </h2>
            </div>
            {data?.stories.map((s) => (
              <div className="analytics-row" key={s.id}>
                <div>
                  <strong>{s.title}</strong>
                  <small>
                    {s.views} lượt xem · {s.sessions} phiên · {s.completions} lần đọc đến cuối
                    chương
                  </small>
                </div>
                <div className="metric-bar">
                  <i style={{ width: `${Math.max(1, (Number(s.active_seconds) / max) * 100)}%` }} />
                </div>
                <span>{Math.round(Number(s.active_seconds) / 60)} phút</span>
              </div>
            ))}
            <p className="small muted">{data?.notice}</p>
            <p className="small muted">
              Thống kê hành vi chỉ tính người đồng ý. Lượt hoàn thành là chỉ báo từ trình duyệt,
              không khẳng định người dùng đã đọc hiểu.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
