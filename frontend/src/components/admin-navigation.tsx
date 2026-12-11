'use client';
import { BookOpen } from '@/components/pavilion-icons';
import Link from 'next/link';
import { useSearchParams, usePathname } from 'next/navigation';
import {
  House,
  Files,
  Tags,
  Users,
  ShieldCheck,
  Wallet,
  ShoppingCart,
  Coins,
  ChartNoAxesCombined,
  Settings,
  ChevronDown,
  LibraryBig,
  Headphones,
  Flag,
} from 'lucide-react';
export function AdminNavigation() {
  const params = useSearchParams();
  const pathname = usePathname();
  const view = pathname.startsWith('/quan-tri/rut-tien')
    ? 'withdrawals'
    : pathname.startsWith('/quan-tri/hoan-tien')
      ? 'refunds'
      : pathname.startsWith('/quan-tri/doi-soat')
        ? 'payment-reconciliation'
        : pathname.startsWith('/quan-tri/ho-tro')
          ? 'support'
          : pathname.startsWith('/quan-tri/bao-cao')
            ? 'violations'
            : params.get('view') || 'overview';
  const groups = [
    {
      label: 'Quản lý nội dung',
      icon: LibraryBig,
      items: [
        ['stories', 'Truyện / Sách', BookOpen],
        ['reviews', 'Bản thảo chờ duyệt', Files],
        ['genres', 'Thể loại & Thẻ', Tags],
      ],
    },
    {
      label: 'Quản lý người dùng',
      icon: Users,
      items: [
        ['users', 'Danh sách người dùng', Users],
        ['roles', 'Vai trò & Phân quyền', ShieldCheck],
      ],
    },
    {
      label: 'Giao dịch & Bản quyền',
      icon: Wallet,
      items: [
        ['orders', 'Đơn mua quyền đọc', ShoppingCart],
        ['plans', 'Gói thành viên', BookOpen],
        ['revenue', 'Doanh thu', Coins],
        ['withdrawals', 'Rút thu nhập tác giả', Wallet],
        ['refunds', 'Hoàn tiền & Điều chỉnh', Coins],
        ['payment-reconciliation', 'Đối soát nạp xu', Wallet],
      ],
    },
  ];
  const item = (id: string, label: string, Icon: typeof House) => (
    <Link
      key={id}
      href={
        id === 'withdrawals'
          ? '/quan-tri/rut-tien'
          : id === 'refunds'
            ? '/quan-tri/hoan-tien'
            : id === 'payment-reconciliation'
              ? '/quan-tri/doi-soat'
              : id === 'support'
                ? '/quan-tri/ho-tro'
                : id === 'violations'
                  ? '/quan-tri/bao-cao'
                  : '/quan-tri?view=' + id
      }
      aria-current={view === id ? 'page' : undefined}
    >
      <Icon size={18} />
      {label}
    </Link>
  );
  return (
    <>
      {item('overview', 'Tổng quan', House)}
      {groups.map((g) => (
        <details key={g.label} open>
          <summary>
            <g.icon size={19} />
            {g.label}
            <ChevronDown size={14} />
          </summary>
          <div>
            {g.items.map(([id, label, Icon]) =>
              item(String(id), String(label), Icon as typeof House),
            )}
          </div>
        </details>
      ))}
      {item('reports', 'Thống kê & Báo cáo', ChartNoAxesCombined)}
      {item('support', 'Hỗ trợ khách hàng', Headphones)}
      {item('violations', 'Báo cáo vi phạm', Flag)}
      {item('settings', 'Cài đặt hệ thống', Settings)}
    </>
  );
}
