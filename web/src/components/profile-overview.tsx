'use client';
import { BookOpen, Feather } from '@/components/pavilion-icons';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Library, Heart, UserRound, MapPin, Mail, PenLine } from 'lucide-react';
import { api } from '@/lib/api';
import type { Story, User } from '@/lib/types';
export function ProfileOverview({
  user,
  location,
  interests,
  onEdit,
  coverPreset,
}: {
  user: User;
  location: string;
  interests: string[];
  onEdit: () => void;
  coverPreset?: string;
}) {
  const [dashboard, setDashboard] = useState<{
    joinedAt: string;
    activeSeconds: number;
    readStories: number;
    following: number;
    savedStories: number;
    works: number;
    comments: number;
    history: { title: string; chapter_id: string; updated_at: string }[];
    notes: {
      id: string;
      note: string;
      chapter_title: string;
      chapter_id: string;
      story_title: string;
    }[];
  } | null>(null);
  useEffect(() => {
    api<any>('/me/dashboard')
      .then(setDashboard)
      .catch(() => {});
  }, [user.id]);
  const [library, setLibrary] = useState<Story[]>([]),
    [works, setWorks] = useState<Story[]>([]),
    [pending, setPending] = useState(true),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setPending(true);
    Promise.allSettled([
      api<{ data: Story[] }>('/me/library'),
      user.role === 'ADMIN'
        ? Promise.resolve({ data: [] as Story[] })
        : api<{ data: Story[] }>('/author/stories'),
    ]).then(([saved, authored]) => {
      if (!active) return;
      if (saved.status === 'fulfilled') setLibrary(saved.value.data);
      if (authored.status === 'fulfilled') setWorks(authored.value.data);
      if (saved.status === 'rejected' || authored.status === 'rejected')
        setError('Chưa tải đủ tủ sách và tác phẩm.');
      setPending(false);
    });
    return () => {
      active = false;
    };
  }, [user.id]);
  return (
    <>
      <header
        className="profile-cover"
        id="ho-so"
        style={{
          backgroundImage:
            'linear-gradient(90deg,#37233dcc,#43324a30),url(' +
            ({
              moon: '/ho-cung-dien-trang-tim.webp',
              pavilion: '/thu-cac-dem-trang.webp',
              library: '/thu-phong-den-am.webp',
            }[coverPreset || ('moon' as 'moon')] || '/ho-cung-dien-trang-tim.webp') +
            ')',
        }}
      >
        <button
          type="button"
          aria-label="Chỉnh sửa ảnh đại diện"
          className="profile-cover-avatar"
          onClick={onEdit}
        >
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" width={130} height={130} />
          ) : (
            <UserRound size={65} />
          )}
        </button>
        <div>
          <h1>{user.displayName}</h1>
          <p>@{user.handle}</p>
          <span className="workspace-pill">
            {user.role === 'ADMIN' ? 'Quản trị viên' : 'Độc giả & Tác giả'}
          </span>
          {user.bio && <blockquote>{user.bio}</blockquote>}
        </div>
        <button type="button" className="profile-edit-link" onClick={onEdit}>
          <PenLine size={16} />
          Chỉnh sửa hồ sơ
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="profile-dashboard-grid">
        <section className="ornate-panel basic-info">
          <h2>
            <Feather />
            Thông tin cơ bản
          </h2>
          <dl>
            <div>
              <dt>
                <UserRound />
                Họ và tên
              </dt>
              <dd>{user.displayName}</dd>
            </div>
            <div>
              <dt>Ngày tham gia</dt>
              <dd>
                {dashboard?.joinedAt
                  ? new Date(dashboard.joinedAt).toLocaleDateString('vi-VN')
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>
                <MapPin />
                Nơi ở
              </dt>
              <dd>{location || 'Chưa cập nhật'}</dd>
            </div>
            <div>
              <dt>
                <Mail />
                Email
              </dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>
                <PenLine />
                Giới thiệu
              </dt>
              <dd>{user.bio || 'Chưa có giới thiệu'}</dd>
            </div>
          </dl>
        </section>
        <section className="ornate-panel">
          <h2>
            <BookOpen />
            Thống kê đọc sách
          </h2>
          <div className="profile-stat-tiles">
            {[
              [BookOpen, 'Giờ đọc', dashboard ? Math.round(dashboard.activeSeconds / 3600) : '—'],
              [BookOpen, 'Cuốn đã đọc', dashboard?.readStories ?? '—'],
              [Heart, 'Đang theo dõi', dashboard?.following ?? '—'],
              [Library, 'Truyện đã lưu', library.length],
            ].map(([Icon, label, n]) => {
              const Symbol = Icon as typeof Library;
              return (
                <div key={String(label)}>
                  <Symbol />
                  <strong>{pending ? '…' : String(n)}</strong>
                  <span>{String(label)}</span>
                </div>
              );
            })}
          </div>
          <h3 className="achievement-heading">Thành tựu</h3>
          <div className="achievement-list">
            {[
              [BookOpen, 'Độc Giả Chăm Chỉ', 30, dashboard?.readStories || 0, 'Đọc 30 truyện'],
              [Feather, 'Tác Giả Mới', 1, works.length, 'Đăng tác phẩm đầu tiên'],
              [Library, 'Người Sưu Tầm', 100, library.length, 'Lưu 100 truyện'],
              [Heart, 'Bình Luận Viên', 50, dashboard?.comments || 0, 'Bình luận 50 lần'],
            ].map(([Icon, label, target, value, hint]) => {
              const Symbol = Icon as typeof Library;
              return (
                <div
                  key={String(label)}
                  className={Number(value) >= Number(target) ? 'earned' : ''}
                >
                  <Symbol size={26} />
                  <strong>{String(label)}</strong>
                  <small>{String(hint)}</small>
                  <span>
                    {String(value)}/{String(target)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="interest-summary">
            {interests.map((g) => (
              <span key={g}>{g}</span>
            ))}
          </div>
        </section>
        <section className="ornate-panel" id="tu-sach">
          <div className="ornate-heading">
            <h2>
              <Library />
              Tủ sách của tôi
            </h2>
            <Link href="/thu-vien">Xem tất cả →</Link>
          </div>
          <div className="mini-library">
            {library.slice(0, 4).map((s) => (
              <Link href={'/truyen/' + s.slug} key={s.id}>
                <img src={s.coverUrl} alt={s.title} width={100} height={178} />
                <span>{s.title}</span>
              </Link>
            ))}
          </div>
          {!pending && !library.length && (
            <p className="workspace-empty">
              Tủ sách đang trống. <Link href="/#kham-pha">Khám phá truyện →</Link>
            </p>
          )}
        </section>
        {user.role !== 'ADMIN' && (
          <section className="ornate-panel" id="tac-pham">
            <div className="ornate-heading">
              <h2>
                <Feather />
                Tác phẩm của tôi
              </h2>
              <Link href="/studio">Quản lý tác phẩm →</Link>
            </div>
            {works.slice(0, 3).map((s) => (
              <Link className="profile-work" key={s.id} href="/studio">
                <img src={s.coverUrl} alt="" width={62} height={100} />
                <div>
                  <h3>{s.title}</h3>
                  <p>
                    {s.genre} · {s.chapterCount} chương
                  </p>
                  <span className="workspace-pill">
                    {s.status === 'PUBLISHED' ? 'Đã phát hành' : 'Đang sáng tác'}
                  </span>
                </div>
              </Link>
            ))}
            {!pending && !works.length && (
              <p className="workspace-empty">
                Bạn chưa có tác phẩm. <Link href="/studio">Bắt đầu viết →</Link>
              </p>
            )}
          </section>
        )}
      </div>
      <section id="lich-su-doc" className="ornate-panel profile-secondary">
        <h2>Lịch sử đọc</h2>
        {dashboard?.history.length ? (
          dashboard.history.map((row) => (
            <Link className="history-row" key={row.chapter_id} href={'/doc/' + row.chapter_id}>
              <strong>{row.title}</strong>
              <span>{new Date(row.updated_at).toLocaleDateString('vi-VN')} · Đọc tiếp →</span>
            </Link>
          ))
        ) : (
          <p>Chưa có lịch sử đọc.</p>
        )}
      </section>
      <section id="ghi-chu" className="ornate-panel profile-secondary">
        <h2>Ghi chú & Đánh giá</h2>
        {dashboard?.notes.length ? (
          dashboard.notes.map((row) => (
            <Link className="history-row" key={row.id} href={'/doc/' + row.chapter_id}>
              <div>
                <strong>
                  {row.story_title} · {row.chapter_title}
                </strong>
                <p>{row.note}</p>
              </div>
            </Link>
          ))
        ) : (
          <p>Chưa có ghi chú đã lưu.</p>
        )}
      </section>
    </>
  );
}
