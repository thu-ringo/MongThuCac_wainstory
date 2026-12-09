'use client';
import { useEffect, useState } from 'react';
import { BarChart3, ShieldCheck, X } from 'lucide-react';
import { setTrackingConsent, track, trackingAllowed } from '@/lib/tracking';
import { api } from '@/lib/api';
import { useAuth } from './auth-provider';
export function PrivacyControls() {
  const [open, setOpen] = useState(false),
    [allowed, setAllowed] = useState(false),
    [notice, setNotice] = useState('');
  const { user } = useAuth();
  useEffect(() => {

    setAllowed(trackingAllowed());
  }, []);
  const choose = (value: boolean) => {
    setTrackingConsent(value);
    setAllowed(value);
    setOpen(false);
  };
  return (
    <>
      <button
        className="privacy-toggle"
        onClick={() => setOpen(true)}
        aria-label="Tùy chọn quyền riêng tư"
      >
        <ShieldCheck size={16} />
      </button>
      {open && (
        <aside className="privacy-panel" aria-label="Tùy chọn thống kê">
          <div className="modal-top">
            <strong>
              <BarChart3 size={17} /> Trải nghiệm theo cách của bạn
            </strong>
            <button
              className="icon-button"
              aria-label="Đóng tùy chọn"
              onClick={() => setOpen(false)}
            >
              <X size={17} />
            </button>
          </div>
          <p>
            Cho phép ghi nhận lượt xem, thời gian đọc chủ động và mức hoàn thành chương để cải thiện
            thư viện và gợi ý truyện. Không ghi nội dung ghi chú, phím gõ hoặc dùng trình theo dõi
            quảng cáo.
          </p>
          <p className="small muted">
            Bạn có thể thay đổi bất cứ lúc nào. Thống kê đọc được giữ tối đa 90 ngày.
          </p>
          <div className="actions">
            <button className="button button-small" onClick={() => choose(true)}>
              Cho phép thống kê
            </button>
            <button className="button button-small button-light" onClick={() => choose(false)}>
              Chỉ dùng thiết yếu
            </button>
          </div>
          {user && (
            <button
              className="text-link small"
              onClick={async () => {
                try {
                  await api('/me/tracking', { method: 'DELETE' });
                  choose(false);
                  setNotice('Đã xóa thống kê gắn với tài khoản.');
                } catch {
                  setNotice('Chưa xóa được dữ liệu. Hãy thử lại.');
                }
              }}
            >
              Xóa thống kê của tôi
            </button>
          )}
          <small>{allowed ? 'Đang cho phép thống kê.' : 'Chưa cho phép thống kê.'}</small>
        </aside>
      )}
      {notice && (
        <button className="privacy-notice" onClick={() => setNotice('')}>
          {notice} ×
        </button>
      )}
    </>
  );
}
export function StoryTracking({ storyId }: { storyId: string }) {
  useEffect(() => {
    void track('STORY_VIEW', storyId);
    const change = () => void track('STORY_VIEW', storyId);
    window.addEventListener('tracking-consent-changed', change);
    return () => window.removeEventListener('tracking-consent-changed', change);
  }, [storyId]);
  return null;
}
export function ReadingTracking({ storyId, chapterId }: { storyId: string; chapterId: string }) {
  useEffect(() => {
    let lastActivity = Date.now(),
      lastTick = Date.now(),
      seconds = 0,
      completed = false;
    const active = () => {
      lastActivity = Date.now();
    };
    const start = () => {
      lastTick = Date.now();
      void track('READ_START', storyId, chapterId);
    };
    start();
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, active, { passive: true }));
    window.addEventListener('tracking-consent-changed', start);
    const timer = setInterval(() => {
      const now = Date.now(),
        delta = Math.min(30, Math.floor((now - lastTick) / 1000));
      lastTick = now;
      if (
        !trackingAllowed() ||
        document.visibilityState !== 'visible' ||
        now - lastActivity > 60000
      )
        return;
      seconds += delta;
      const body = document.querySelector('.reader-text');
      const box = body?.getBoundingClientRect();
      const percent = box
        ? Math.round(
            Math.min(100, Math.max(0, ((innerHeight - box.top) / Math.max(1, box.height)) * 100)),
          )
        : 0;
      void track('READ_TICK', storyId, chapterId, delta, percent);
      if (!completed && percent >= 95 && seconds >= 15) {
        completed = true;
        void track('CHAPTER_COMPLETE', storyId, chapterId, 0, 100);
      }
    }, 15000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, active));
      window.removeEventListener('tracking-consent-changed', start);
    };
  }, [storyId, chapterId]);
  return null;
}
