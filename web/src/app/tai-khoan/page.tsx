'use client';
import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { X, Camera, Check, Heart, ShieldCheck, UserRound, Clock3, Save } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { CoverCropper, type CoverAsset } from '@/components/cover-cropper';
import { api } from '@/lib/api';
import { ReaderCenterShell } from '@/components/reader-center-shell';
import { ProfileOverview } from '@/components/profile-overview';
import type { User } from '@/lib/types';
type Settings = {
  details?: Record<string, string>;
  user: User;
  location: string;
  interests: string[];
  version: number;
  handleChangeAvailableAt: string | null;
  canChangeHandle: boolean;
};
const genres = [
  'Văn học',
  'Kỳ ảo',
  'Lãng mạn',
  'Ngôn tình',
  'Cổ trang',
  'Xuyên không',
  'Đời sống',
  'Phiêu lưu',
];
const avatars = [
  ['sage', 'Khu vườn'],
  ['ocean', 'Biển xanh'],
  ['peach', 'Nắng hồng'],
  ['plum', 'Chiều tím'],
  ['amber', 'Mật ong'],
  ['cloud', 'Mây trắng'],
];
function Profile() {
  const query = useSearchParams();
  const { user, loading, refresh } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null),
    [name, setName] = useState(''),
    [handle, setHandle] = useState(''),
    [bio, setBio] = useState(''),
    [location, setLocation] = useState(''),
    [interests, setInterests] = useState<string[]>([]),
    [preset, setPreset] = useState<string | null>(null),
    [avatar, setAvatar] = useState<CoverAsset | null>(null),
    [file, setFile] = useState<File | null>(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [extra, setExtra] = useState<Record<string, string>>({}),
    [editTab, setEditTab] = useState('personal');
  const hydrate = (value: Settings) => {
    setSettings(value);
    setExtra(value.details || {});
    setName(value.user.displayName);
    setHandle(value.user.handle || '');
    setBio(value.user.bio || '');
    setLocation(value.location);
    setInterests(value.interests);
    setPreset(null);
    setAvatar(null);
  };
  useEffect(() => {
    if (user?.id)
      api<Settings>('/me/profile')
        .then(hydrate)
        .catch((e) => setError(e.message));
    else setSettings(null);
  }, [user?.id]);
  useEffect(() => {
    if (settings && query.get('edit') === '1') dialog.current?.showModal();
  }, [settings, query]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<Settings>('/me/profile', {
        method: 'PUT',
        body: JSON.stringify({
          displayName: name,
          handle,
          bio,
          location,
          interests,
          avatarId: avatar?.id || null,
          avatarPreset: preset,
          version: settings.version,
          details: extra,
        }),
      });
      hydrate(result);
      await refresh();
      setNotice('Đã lưu hồ sơ và sở thích đọc của bạn.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const toggle = (genre: string) =>
    setInterests((value) =>
      value.includes(genre) ? value.filter((x) => x !== genre) : [...value, genre],
    );
  const picture = avatar?.url || (preset ? `/avatars/${preset}.svg` : settings?.user.avatarUrl);
  return (
    <ReaderCenterShell
      title="Thông tin cá nhân"
      description="Hồ sơ, tủ truyện và hành trình đọc của bạn tại Mộng Thư Các."
      icon={UserRound}
    >
      {loading ? (
        <p>Đang mở hồ sơ…</p>
      ) : !user ? (
        <div className="empty-state">
          <UserRound />
          <h3>Hãy để thư viện nhận ra bạn</h3>
          <Link href="/dang-nhap?next=/tai-khoan" className="button">
            Đăng nhập
          </Link>
        </div>
      ) : !settings ? (
        <div className="loading-line">{error || 'Đang tải hồ sơ…'}</div>
      ) : (
        <>
          <ProfileOverview
            user={settings.user}
            location={settings.location}
            interests={settings.interests}
            onEdit={() => dialog.current?.showModal()}
            coverPreset={settings.details?.coverPreset}
          />
          <dialog
            ref={dialog}
            className="profile-edit-modal"
            aria-labelledby="edit-profile-heading"
          >
            <header>
              <h2 id="edit-profile-heading">Chỉnh sửa hồ sơ</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Đóng chỉnh sửa hồ sơ"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </header>

            <form onSubmit={save} className={'profile-layout profile-tab-' + editTab}>
              <aside className="profile-identity panel">
                <nav className="profile-modal-tabs">
                  {[
                    ['personal', 'Thông tin cá nhân'],
                    ['cover', 'Ảnh bìa trang cá nhân'],
                    ['social', 'Liên kết mạng xã hội'],
                    ['security', 'Bảo mật tài khoản'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={editTab === id ? 'selected' : ''}
                      onClick={() => setEditTab(id)}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                <div className="profile-picture">
                  {picture ? (
                    <img src={picture} alt="Ảnh đại diện của bạn" width={144} height={144} />
                  ) : (
                    <span>{name.charAt(0) || 'B'}</span>
                  )}
                  <button
                    type="button"
                    aria-label="Tải ảnh đại diện"
                    onClick={() => input.current?.click()}
                  >
                    <Camera size={18} />
                  </button>
                </div>
                <h2>{name || 'Bạn đọc'}</h2>
                <p>@{settings.user.handle}</p>
                <span className="profile-verified">
                  <ShieldCheck size={14} />
                  Email đã xác thực
                </span>
                <input
                  ref={input}
                  type="file"
                  accept="image/jpeg,image/png"
                  className="sr-only"
                  onChange={(e) => {
                    const image = e.target.files?.[0];
                    if (image) {
                      if (image.size > 10 * 1024 * 1024) setError('Ảnh gốc tối đa 10 MB.');
                      else setFile(image);
                    }
                    e.target.value = '';
                  }}
                />
                <div className="avatar-options">
                  {avatars.map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      title={label}
                      aria-label={`Avatar ${label}`}
                      aria-pressed={
                        preset === id ||
                        (!preset && !avatar && settings.user.avatarUrl === `/avatars/${id}.svg`)
                      }
                      onClick={() => {
                        setPreset(id);
                        setAvatar(null);
                      }}
                    >
                      <img src={`/avatars/${id}.svg`} alt="" width={44} height={44} />
                      {preset === id && <Check size={12} />}
                    </button>
                  ))}
                </div>
                <button type="button" className="text-link" onClick={() => input.current?.click()}>
                  <Camera size={15} />
                  Chọn ảnh từ thiết bị
                </button>
                <p className="small muted">JPEG hoặc PNG. Bạn có thể cắt ảnh trước khi lưu.</p>
                <div className="profile-shortcuts">
                  <Link href="/thu-vien">Thư viện của tôi ↗</Link>
                  <Link href="/studio">Góc sáng tác ↗</Link>
                  <Link href="/thong-ke">Thống kê tác phẩm ↗</Link>
                </div>
              </aside>
              <div className="profile-fields">
                <section className="panel">
                  <div className="profile-section-title">
                    <UserRound size={19} />
                    <h2>Thông tin cơ bản</h2>
                  </div>
                  <div className="profile-form-grid">
                    <div className="field">
                      <label htmlFor="profile-name">Tên hiển thị</label>
                      <input
                        id="profile-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        minLength={2}
                        maxLength={120}
                        autoComplete="nickname"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="profile-handle">ID công khai</label>
                      <div className="handle-input">
                        <span>@</span>
                        <input
                          id="profile-handle"
                          value={handle}
                          onChange={(e) => setHandle(e.target.value.toLowerCase())}
                          disabled={!settings.canChangeHandle}
                          required
                          minLength={3}
                          maxLength={24}
                          pattern="[a-z][a-z0-9_]{2,23}"
                        />
                      </div>
                      <small className="muted">
                        <Clock3 size={12} />{' '}
                        {settings.canChangeHandle
                          ? 'Được đổi tối đa một lần trong 7 ngày.'
                          : `Có thể đổi lại vào ${new Date(settings.handleChangeAvailableAt!).toLocaleString('vi-VN')}.`}
                      </small>
                    </div>
                    <div className="field">
                      <label htmlFor="profile-email">Email</label>
                      <input id="profile-email" value={settings.user.email} readOnly type="email" />
                      <small className="muted">Email gắn với tài khoản đã xác thực.</small>
                    </div>
                    <div className="field">
                      <label htmlFor="profile-location">Nơi ở (không bắt buộc)</label>
                      <input
                        id="profile-location"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        maxLength={80}
                        placeholder="Ví dụ: Thành phố Hồ Chí Minh"
                        autoComplete="address-level2"
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="profile-bio">Đôi dòng về bạn</label>
                    <textarea
                      id="profile-bio"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      maxLength={2000}
                      placeholder="Một người thích đọc sách bên khung cửa sổ…"
                    />
                  </div>
                </section>
                <section className="panel">
                  <div className="profile-section-title">
                    <Heart size={19} />
                    <h2>Gu đọc của bạn</h2>
                  </div>
                  <p className="small">
                    Chọn những thể loại bạn thích. Mộng Thư Các kết hợp lựa chọn này và lịch sử đọc
                    được bạn cho phép để sắp xếp gợi ý.
                  </p>
                  <div className="interest-options">
                    {genres.map((genre) => (
                      <label className={interests.includes(genre) ? 'selected' : ''} key={genre}>
                        <input
                          type="checkbox"
                          checked={interests.includes(genre)}
                          onChange={() => toggle(genre)}
                        />
                        <span>{genre}</span>
                        {interests.includes(genre) && <Check size={14} />}
                      </label>
                    ))}
                  </div>
                  <p className="small muted">
                    Bạn có thể đổi sở thích bất cứ lúc nào. Không bắt buộc bật thống kê hành vi để
                    dùng sở thích đã chọn.
                  </p>
                </section>
                {error && (
                  <div className="error-message" role="alert">
                    {error}
                  </div>
                )}
                {notice && (
                  <div className="notice" role="status">
                    {notice}
                  </div>
                )}
                <section className="profile-extra panel">
                  <h2>
                    {editTab === 'social'
                      ? 'Liên kết mạng xã hội'
                      : editTab === 'security'
                        ? 'Bảo mật tài khoản'
                        : 'Thông tin bổ sung'}
                  </h2>
                  <div hidden={editTab !== 'cover'}>
                    <h3>Ảnh bìa trang cá nhân</h3>
                    <div className="profile-cover-presets">
                      {[
                        ['moon', '/ho-cung-dien-trang-tim.webp'],
                        ['pavilion', '/thu-cac-dem-trang.webp'],
                        ['library', '/thu-phong-den-am.webp'],
                      ].map(([id, src]) => (
                        <button
                          key={id}
                          type="button"
                          aria-label={'Chọn bìa ' + id}
                          aria-pressed={(extra.coverPreset || 'moon') === id}
                          onClick={() => setExtra({ ...extra, coverPreset: id })}
                        >
                          <img src={src} alt="" width={160} height={80} />
                        </button>
                      ))}
                    </div>
                  </div>
                  {editTab === 'personal' && (
                    <div className="profile-form-grid">
                      <label>
                        Số điện thoại
                        <input
                          value={extra.phone || ''}
                          onChange={(e) => setExtra({ ...extra, phone: e.target.value })}
                          maxLength={30}
                        />
                      </label>
                      <label>
                        Ngày sinh
                        <input
                          type="date"
                          value={extra.birthday || ''}
                          onChange={(e) => setExtra({ ...extra, birthday: e.target.value })}
                        />
                      </label>
                      <label>
                        Giới tính
                        <select
                          value={extra.gender || ''}
                          onChange={(e) => setExtra({ ...extra, gender: e.target.value })}
                        >
                          <option value="">Không chia sẻ</option>
                          <option>Nam</option>
                          <option>Nữ</option>
                          <option>Khác</option>
                        </select>
                      </label>
                    </div>
                  )}
                  {editTab === 'social' && (
                    <div className="profile-form-grid">
                      {['website', 'facebook'].map((key) => (
                        <label key={key}>
                          {key === 'website' ? 'Website' : 'Facebook'}
                          <input
                            type="url"
                            placeholder="https://"
                            value={extra[key] || ''}
                            onChange={(e) => setExtra({ ...extra, [key]: e.target.value })}
                            maxLength={500}
                          />
                        </label>
                      ))}
                    </div>
                  )}
                  {editTab === 'security' && (
                    <>
                      <p>Mật khẩu được bảo vệ bằng BCrypt. Email hiện tại đã xác thực.</p>
                      <p>ID công khai được đổi tối đa một lần mỗi 7 ngày.</p>
                    </>
                  )}
                </section>
                <div className="profile-save">
                  <button
                    type="button"
                    className="button button-light"
                    onClick={() => {
                      hydrate(settings);
                      dialog.current?.close();
                    }}
                  >
                    Hủy
                  </button>
                  <span className="small muted">
                    Hồ sơ và sở thích chỉ được cập nhật khi bạn lưu.
                  </span>
                  <button className="button" disabled={busy}>
                    <Save size={16} />
                    {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
                  </button>
                </div>
              </div>
            </form>
            {file && (
              <CoverCropper
                file={file}
                avatar
                onClose={() => setFile(null)}
                onSave={(asset) => {
                  setAvatar(asset);
                  setPreset(null);
                  setFile(null);
                }}
              />
            )}
          </dialog>
        </>
      )}
    </ReaderCenterShell>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="loading-line">Đang mở hồ sơ…</p>}>
      <Profile />
    </Suspense>
  );
}
