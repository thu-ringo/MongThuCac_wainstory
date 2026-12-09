'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  House,
  BookOpen,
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
} from 'lucide-react';
export function AdminNavigation() {
  const view = useSearchParams().get('view') || 'overview';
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
      ],
    },
  ];
  const item = (id: string, label: string, Icon: typeof House) => (
    <Link key={id} href={'/quan-tri?view=' + id} aria-current={view === id ? 'page' : undefined}>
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
      {item('settings', 'Cài đặt hệ thống', Settings)}
    </>
  );
}
