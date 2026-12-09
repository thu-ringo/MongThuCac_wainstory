'use client';
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { PavilionWorkspace } from '@/components/pavilion-workspace';
import { AdminReviewTable, type AdminReview } from '@/components/admin-review-table';
import { AdminConsole } from '@/components/admin-console';
import { api } from '@/lib/api';
export default function Page() {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<AdminReview[]>([]),
    [error, setError] = useState('');
  useEffect(() => {
    if (user?.role === 'ADMIN')
      api<{ data: AdminReview[] }>('/admin/reviews')
        .then((r) => setItems(r.data))
        .catch((e) => setError(e.message));
  }, [user]);
  return (
    <PavilionWorkspace kind="admin">
      {loading ? (
        <p className="loading-line">Đang tải…</p>
      ) : user?.role !== 'ADMIN' ? (
        <div className="empty-state">
          <ShieldCheck />
          <h3>Khu vực quản trị</h3>
          <Link href="/dang-nhap?next=/quan-tri" className="button">
            Đăng nhập quản trị
          </Link>
        </div>
      ) : (
        <div className="admin-dashboard">
          <Suspense fallback={<p>Đang mở bảng điều khiển…</p>}>
            <AdminConsole>
              <AdminReviewTable items={items} error={error} />
            </AdminConsole>
          </Suspense>
        </div>
      )}
    </PavilionWorkspace>
  );
}
