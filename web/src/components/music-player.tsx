'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Headphones,
  SkipBack,
  SkipForward,
  Music2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
  Check,
  CloudRain,
  Leaf,
  Moon,
} from 'lucide-react';
import type { AmbientTrack } from '@/lib/ambient-audio';
import { AmbientAudio } from '@/lib/ambient-audio';
const tracks = [
  {
    id: 'garden' as AmbientTrack,
    title: 'Một khu vườn yên',
    detail: 'Giai điệu trong trẻo · Nhẹ nhàng',
    Icon: Leaf,
  },
  {
    id: 'rain' as AmbientTrack,
    title: 'Mưa bên khung cửa',
    detail: 'Nốt nhạc chậm · Tiếng mưa êm',
    Icon: CloudRain,
  },
  {
    id: 'night' as AmbientTrack,
    title: 'Dưới ánh đèn vàng',
    detail: 'Nhịp thư thả · Dành cho đêm muộn',
    Icon: Moon,
  },
];
export function MusicPlayer() {
  const [open, setOpen] = useState(false),
    [playing, setPlaying] = useState(false),
    [track, setTrack] = useState<AmbientTrack>('garden'),
    [volume, setVolume] = useState(0.35),
    [error, setError] = useState('');
  const audio = useRef<AmbientAudio | null>(null);
  useEffect(() => {
    const switchPanel = (event: Event) => {
      if ((event as CustomEvent<string>).detail === 'chat') setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mtc:widget-open', switchPanel);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('mtc:widget-open', switchPanel);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  const current = tracks.find((x) => x.id === track)!;
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('chamtrang-music') || '{}');
      if (tracks.some((t) => t.id === saved.track)) setTrack(saved.track);
      if (typeof saved.volume === 'number') setVolume(Math.max(0, Math.min(1, saved.volume)));
    } catch {}
    const logout = () => {
      audio.current?.pause();
      setPlaying(false);
    };
    window.addEventListener('auth-logout', logout);
    return () => {
      window.removeEventListener('auth-logout', logout);
      void audio.current?.close();
    };
  }, []);
  const remember = (nextTrack: AmbientTrack, nextVolume: number) => {
    try {
      localStorage.setItem(
        'chamtrang-music',
        JSON.stringify({ track: nextTrack, volume: nextVolume }),
      );
    } catch {}
  };
  const start = async (next: AmbientTrack) => {
    setError('');
    try {
      if (!audio.current) audio.current = new AmbientAudio();
      const audibleVolume = volume || 0.35;
      if (!volume) setVolume(audibleVolume);
      audio.current.volume(audibleVolume);
      await audio.current.play(next);
      setTrack(next);
      setPlaying(true);
      remember(next, volume);
    } catch (e) {
      setError((e as Error).message);
      setPlaying(false);
    }
  };
  const toggle = () => {
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
    } else void start(track);
  };
  const select = (next: AmbientTrack) => {
    setTrack(next);
    remember(next, volume);
    void start(next);
  };
  const changeVolume = (value: number) => {
    setVolume(value);
    audio.current?.volume(value);
    remember(track, value);
  };
  return (
    <div className="music-widget">
      <button
        className={`music-launcher ${playing ? 'is-playing' : ''}`}
        aria-label={playing ? 'Nhạc nền đang bật · Mở điều khiển' : 'Mở nhạc nền thư giãn'}
        aria-expanded={open}
        onClick={() => {
          if (!open) window.dispatchEvent(new CustomEvent('mtc:widget-open', { detail: 'music' }));
          setOpen((x) => !x);
          if (!open && !playing) void start(track);
        }}
      >
        {playing ? (
          <span className="music-bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <Music2 size={18} />
        )}
        <span>{playing ? 'Đang thả mình' : 'Một chút nhạc'}</span>
      </button>
      {open && (
        <aside className="music-panel" aria-label="Nhạc nền đọc sách">
          <div className="modal-top">
            <div>
              <h3>
                <Headphones size={24} /> Đọc cùng một chút nhạc
              </h3>
            </div>
            <button
              className="icon-button"
              aria-label="Thu gọn nhạc nền"
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <div className="music-track-list">
            {tracks.map(({ id, title, detail, Icon }) => (
              <button
                key={id}
                className={track === id ? 'selected' : ''}
                aria-pressed={track === id}
                onClick={() => select(id)}
              >
                <span className="track-art">
                  <Icon size={23} />
                </span>
                <span>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                </span>
                {track === id && <Check size={16} />}
              </button>
            ))}
          </div>
          <div className="music-now">
            <img
              className="music-cover"
              src="/ho-cung-dien-trang-tim.webp"
              alt=""
              width={76}
              height={76}
            />
            <span>
              <strong>{current.title}</strong>
              <small>{playing ? 'Đang phát · Không lời' : 'Đang tạm dừng'}</small>
            </span>
            <button
              className="music-play"
              aria-label={playing ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
              onClick={toggle}
            >
              {playing ? <Pause size={22} /> : <Play size={22} />}
            </button>
          </div>
          <div className="music-skip">
            <button
              className="icon-button"
              aria-label="Bản nhạc trước"
              onClick={() => select(tracks[(tracks.findIndex((t) => t.id === track) + 2) % 3].id)}
            >
              <SkipBack size={21} />
            </button>
            <span>Nhạc nền không lời</span>
            <button
              className="icon-button"
              aria-label="Bản nhạc tiếp theo"
              onClick={() => select(tracks[(tracks.findIndex((t) => t.id === track) + 1) % 3].id)}
            >
              <SkipForward size={21} />
            </button>
          </div>
          <div className="music-volume">
            <button
              className="icon-button"
              aria-label={volume ? 'Tắt âm nhạc nền' : 'Bật âm nhạc nền'}
              onClick={() => changeVolume(volume ? 0 : 0.35)}
            >
              {volume ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => changeVolume(Number(e.target.value))}
              aria-label="Âm lượng nhạc nền"
            />
            <span>{Math.round(volume * 100)}%</span>
          </div>
          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
