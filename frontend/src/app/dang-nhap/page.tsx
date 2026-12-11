'use client';
import { useState, Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Apple, Eye, EyeOff, MailCheck, ShieldCheck } from 'lucide-react';
import { post, ApiError } from '@/lib/api';
import { useAuth } from '@/components/auth-provider';
type Challenge = { challengeId: string; resendAfterSeconds: number; message: string };
function AuthForm() {
  const [mfaRequired,setMfaRequired]=useState(false),[mfaCode,setMfaCode]=useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [register, setRegister] = useState(false),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [name, setName] = useState(''),
    [otp, setOtp] = useState(''),
    [challenge, setChallenge] = useState<Challenge | null>(null),
    [cooldown, setCooldown] = useState(0),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const { refresh } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((x) => Math.max(0, x - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const enter = async () => {
    await post('/auth/login', { email, password, code:mfaCode });
    await refresh();
    const next = params.get('next');
    router.push(next?.startsWith('/') && !next.startsWith('//') ? next : '/');
    router.refresh();
  };
  const requestOtp = async () => {
    const next = await post<Challenge>('/auth/register/request-otp', {
      email,
      password,
      displayName: name,
    });
    setChallenge(next);
    setCooldown(next.resendAfterSeconds);
    setOtp('');
    setNotice(next.message);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (register) {
        if (challenge) {
          await post('/auth/register/verify', { challengeId: challenge.challengeId, otp });
          await enter();
        } else await requestOtp();
      } else await enter();
    } catch (e) {
      if(e instanceof ApiError && e.code==='MFA_REQUIRED') setMfaRequired(true);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const resend = async () => {
    setError('');
    setBusy(true);
    try {
      await requestOtp();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const mode = (value: boolean) => {
    setMfaRequired(false);setMfaCode('');
    setRegister(value);
    setChallenge(null);
    setOtp('');
    setError('');
    setNotice('');
  };
  return (
    <div className="auth-scene">
      <div className="auth-shell">
        <div className="auth-panel">
          <div className="form-tabs">
            <button
              className={!register ? 'selected' : ''}
              disabled={busy}
              aria-pressed={!register}
              onClick={() => {
                mode(false);
                setShowPassword(false);
              }}
            >
              Đăng nhập
            </button>
            <button
              className={register ? 'selected' : ''}
              disabled={busy}
              aria-pressed={register}
              onClick={() => {
                mode(true);
                setShowPassword(false);
              }}
            >
              Đăng ký
            </button>
          </div>
          {challenge ? (
            <MailCheck className="auth-symbol" size={38} />
          ) : (
            <ShieldCheck className="auth-symbol" size={32} />
          )}
          <h1>
            {challenge ? 'Xác thực email của bạn' : register ? 'Đăng ký' : 'Chào mừng trở lại!'}
          </h1>
          <p className="small">
            {challenge ? (
              <>
                Nhập mã 6 chữ số được gửi đến <strong>{email}</strong>. Mã có hiệu lực 5 phút.
              </>
            ) : register ? (
              'Xác thực email để hoàn tất đăng ký.'
            ) : (
              'Chào mừng bạn trở lại Wain Story.'
            )}
          </p>
          <form onSubmit={submit}>
            {challenge ? (
              <>
                <div className="field">
                  <label htmlFor="otp">Mã OTP</label>
                  <input
                    className="otp-input"
                    id="otp"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    placeholder="000000"
                    autoFocus
                  />
                </div>
                <p className="small muted">Không chia sẻ mã xác thực với người khác.</p>
              </>
            ) : (
              <>
                {register && (
                  <div className="field">
                    <label htmlFor="name">Tên hiển thị</label>
                    <input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      minLength={2}
                      maxLength={120}
                      autoComplete="name"
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="email">Email</label>
                  <input
                    id="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                  />
                </div>
                <div className="field">
                  <label htmlFor="password">Mật khẩu</label>
                  <div className="auth-password">
                    <input
                      id="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={register ? 10 : 1}
                      maxLength={72}
                      autoComplete={register ? 'new-password' : 'current-password'}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {register && <small className="muted">Ít nhất 10 ký tự.</small>}
                </div>
              </>
            )}
            {notice && (
              <div className="notice" role="status">
                {notice}
              </div>
            )}
            {!register && mfaRequired && <label className="field">Mã xác thực hai bước<input autoComplete="one-time-code" value={mfaCode} onChange={e=>setMfaCode(e.target.value)} maxLength={24} required /></label>}
            {!register && <Link className="text-link" href="/quen-mat-khau">Quên mật khẩu?</Link>}
            {error && (
              <div role="alert" className="error-message">
                {error}
              </div>
            )}
            <button className="button full-width" disabled={busy}>
              {busy
                ? 'Đang xử lý…'
                : challenge
                  ? 'Xác thực và bắt đầu'
                  : register
                    ? 'Gửi mã xác thực'
                    : 'Đăng nhập'}
            </button>
          </form>
          {challenge && (
            <div className="otp-actions">
              <button
                className="text-link"
                disabled={busy || cooldown > 0}
                onClick={() => void resend()}
              >
                {cooldown ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã'}
              </button>
              <button
                className="text-link"
                disabled={busy}
                onClick={() => {
                  setChallenge(null);
                  setNotice('');
                  setError('');
                }}
              >
                Đổi email
              </button>
            </div>
          )}
          {!challenge && (
            <div className="auth-social-section">
              <div className="auth-divider">
                <span>Hoặc đăng nhập với</span>
              </div>
              <div className="auth-socials" aria-label="Đăng nhập mạng xã hội chưa kết nối">
                <button
                  type="button"
                  disabled
                  aria-label="Google chưa kết nối"
                  title="Google chưa kết nối"
                >
                  <span className="social-google" aria-hidden="true">
                    G
                  </span>
                </button>
                <button
                  type="button"
                  disabled
                  aria-label="Facebook chưa kết nối"
                  title="Facebook chưa kết nối"
                >
                  <span className="social-facebook" aria-hidden="true">
                    f
                  </span>
                </button>
                <button
                  type="button"
                  disabled
                  aria-label="Apple chưa kết nối"
                  title="Apple chưa kết nối"
                >
                  <Apple aria-hidden="true" size={27} fill="currentColor" />
                </button>
              </div>
              <div className="auth-switch">
                <span>{register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    mode(!register);
                    setShowPassword(false);
                  }}
                >
                  {register ? 'Đăng nhập' : 'Đăng ký ngay'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default function Page() {
  return (
    <Suspense fallback={<div className="loading-line">Đang mở trang…</div>}>
      <AuthForm />
    </Suspense>
  );
}
