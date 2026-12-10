'use client';
import { BookOpen, Feather } from '@/components/pavilion-icons';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock3, Eye, Coins } from 'lucide-react';
import { api } from '@/lib/api';
type Row = {
  id: string;
  title: string;
  views: number;
  starts: number;
  active_seconds: number;
  sessions: number;
};
type Stats = {
  stories: Row[];
  unlocks: { id: string; title: string; unlocks: number; coins: number }[];
  notice: string;
};
export function AdminOverview({ pending }: { pending: number }) {
  const [stats, setStats] = useState<Stats | null>(null),
    [error, setError] = useState('');
  useEffect(() => {
    api<Stats>('/admin/analytics')
      .then(setStats)
      .catch(() => setError('Chưa tải được thống kê hệ thống.'));
  }, []);
  const views = stats?.stories.reduce((n, s) => n + Number(s.views), 0) || 0,
    minutes = Math.round(
      (stats?.stories.reduce((n, s) => n + Number(s.active_seconds), 0) || 0) / 60,
    ),
    coins = stats?.unlocks.reduce((n, s) => n + Number(s.coins), 0) || 0;
  const rows = [...(stats?.stories || [])]
      .sort((a, b) => Number(b.views) - Number(a.views))
      .slice(0, 6),
    max = Math.max(1, ...rows.map((r) => Number(r.views)));
  return (
    <section id="tong-quan">
      <header className="admin-cover">
        <Feather />
        <div>
          <h1>Tổng quan hệ thống</h1>
          <p>Quản lý và kiểm duyệt Mộng Thư Các</p>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="admin-stat-grid">
        {[
          [BookOpen, 'Bản thảo chờ duyệt', pending],
          [Eye, 'Lượt xem truyện', stats ? views : '—'],
          [Clock3, 'Phút đọc chủ động', stats ? minutes : '—'],
          [Coins, 'Xu mở chương', stats ? coins : '—'],
        ].map(([Icon, label, n]) => {
          const Symbol = Icon as typeof Eye;
          return (
            <article className="ornate-panel admin-stat" key={String(label)}>
              <Symbol />
              <div>
                <span>{String(label)}</span>
                <strong>{typeof n === 'number' ? n.toLocaleString('vi-VN') : String(n)}</strong>
                <small>{label === 'Bản thảo chờ duyệt' ? 'Hiện tại' : '30 ngày gần nhất'}</small>
              </div>
            </article>
          );
        })}
      </div>
      <div className="admin-summary-grid">
        <section className="ornate-panel">
          <h2>
            <Eye />
            Lượt đọc theo truyện · 30 ngày
          </h2>
          <div className="admin-bars">
            {rows.map((r) => (
              <div key={r.id}>
                <span>{r.title}</span>
                <div>
                  <i style={{ width: Math.max(1, (Number(r.views) / max) * 100) + '%' }} />
                </div>
                <strong>{Number(r.views).toLocaleString('vi-VN')}</strong>
              </div>
            ))}
          </div>
          {stats && !rows.length && (
            <p className="workspace-empty">Chưa có lượt đọc được ghi nhận.</p>
          )}
        </section>
        <section className="ornate-panel admin-quick">
          <h2>
            <Feather />
            Thao tác nhanh
          </h2>
          <Link href="#ban-thao">Duyệt bản thảo ({pending})</Link>
          <Link href="/studio">Tạo truyện mới</Link>
          <Link href="/thong-ke">Xem thống kê chi tiết</Link>
          <Link href="/#kham-pha">Xem kho truyện</Link>
        </section>
      </div>
    </section>
  );
}
