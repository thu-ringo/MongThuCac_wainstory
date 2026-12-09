'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Search, Eye, Files } from 'lucide-react';
export type AdminReview = {
  id: string;
  title: string;
  story_title: string;
  author_name: string;
  sequence: number;
  policy: string;
  coin_price: number;
  draft_html: string;
  genre?: string;
  updated_at?: string;
};
export function AdminReviewTable({ items, error }: { items: AdminReview[]; error: string }) {
  const [query, setQuery] = useState('');
  const rows = items.filter((r) =>
    (r.title + ' ' + r.story_title + ' ' + r.author_name)
      .toLocaleLowerCase('vi')
      .includes(query.toLocaleLowerCase('vi')),
  );
  return (
    <section className="ornate-panel review-queue" id="ban-thao">
      <h2>
        <Files />
        Bản thảo chờ duyệt <span className="admin-badge">{items.length}</span>
      </h2>
      <div className="admin-toolbar">
        <label className="admin-search">
          <Search size={16} />
          <input
            aria-label="Tìm bản thảo"
            placeholder="Tìm theo tên bản thảo, tác giả…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <div className="admin-table-scroll">
        <table className="admin-data-table">
          <thead>
            <tr>
              {[
                '#',
                'Tiêu đề bản thảo',
                'Tác giả',
                'Thể loại',
                'Ngày gửi',
                'Trạng thái',
                'Thao tác',
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>{i + 1}</td>
                <td>
                  <strong>{r.story_title}</strong>
                  <br />
                  Chương {r.sequence}: {r.title}
                </td>
                <td>{r.author_name}</td>
                <td>
                  <span className="admin-badge">{r.genre || '—'}</span>
                </td>
                <td>{r.updated_at ? new Date(r.updated_at).toLocaleDateString('vi-VN') : '—'}</td>
                <td>
                  <span className="admin-badge pending">Chờ duyệt</span>
                </td>
                <td>
                  <Link
                    className="icon-button"
                    aria-label={'Xem bản thảo ' + r.title}
                    href={'/quan-tri/duyet/' + r.id}
                  >
                    <Eye size={17} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <div className="empty-state">
            <Files />
            <h3>Chưa có bản thảo phù hợp</h3>
          </div>
        )}
      </div>
    </section>
  );
}
