'use client';
import { BookOpen, Feather } from '@/components/pavilion-icons';
import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, ZoomIn, ZoomOut, List } from 'lucide-react';

type Props = { title: string; author: string; synopsis: string; coverUrl: string };
export default function BookExperience({ title, author, synopsis, coverUrl }: Props) {
  const [open, setOpen] = useState(false),
    [size, setSize] = useState(1),
    [angle, setAngle] = useState(0),
    [pitch, setPitch] = useState(0),
    [dragging, setDragging] = useState(false),
    [full, setFull] = useState(false);
  const room = useRef<HTMLElement>(null),
    start = useRef<number | null>(null),
    dragged = useRef(false),
    baseAngle = useRef(0),
    startY = useRef(0),
    basePitch = useRef(0);
  useEffect(() => {
    const update = () => setFull(document.fullscreenElement === room.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  const turn = () => {
    setOpen((v) => !v);
    setAngle(0);
    setPitch(0);
  };
  return (
    <section ref={room} className="hall-room" aria-label="Phòng đọc 3D">
      <div className="hall-sign">
        <Feather size={18} />
        Phòng đọc · Sách 3D
      </div>
      <div
        className="folio-stage"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('.folio-text') && e.pointerType === 'touch') return;
          start.current = e.clientX;
          baseAngle.current = angle;
          startY.current = e.clientY;
          basePitch.current = pitch;
          dragged.current = false;
        }}
        onPointerMove={(e) => {
          if (start.current !== null) {
            const delta = e.clientX - start.current;
            if (Math.abs(delta) > 5 || Math.abs(e.clientY - startY.current) > 5) {
              dragged.current = true;
              setDragging(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              setAngle(baseAngle.current + delta * 0.65);
              setPitch(basePitch.current - (e.clientY - startY.current) * 0.5);
            }
          }
        }}
        onPointerUp={() => {
          start.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          start.current = null;
          setDragging(false);
          dragged.current = false;
        }}
      >
        <div
          className={'folio ' + (open ? 'unfolded' : 'folded') + (dragging ? ' is-dragging' : '')}
          style={
            {
              '--tilt': angle + 'deg',
              '--pitch': pitch + 'deg',
              '--print': size + 'em',
              '--book-scale': size,
            } as React.CSSProperties
          }
        >
          <div className="folio-back" aria-hidden="true">
            <span>{title}</span>
            <small>{author}</small>
          </div>
          <div className="folio-pages-top" aria-hidden="true" />
          <div className="folio-pages-bottom" aria-hidden="true" />
          <div className="folio-pages-edge" aria-hidden="true" />
          <div className="folio-spine" aria-hidden="true">
            {title}
          </div>
          <div className="folio-paper" aria-hidden={!open} inert={!open}>
            <div className="folio-text">
              <span>Giới thiệu</span>
              <h2>{title}</h2>
              <i>{author}</i>
              <hr />
              <p>{synopsis}</p>
            </div>
          </div>
          <button
            className="folio-leaf"
            aria-label={open ? 'Khép bìa sách' : 'Mở bìa xem giới thiệu'}
            aria-expanded={open}
            onClick={(e) => {
              if (!dragged.current || e.detail === 0) turn();
              dragged.current = false;
            }}
          >
            <span className="leaf-front">
              <img src={coverUrl} alt={'Bìa ' + title} draggable={false} />
            </span>
            <span className="leaf-inside">
              <img src={coverUrl} alt="" draggable={false} />
            </span>
          </button>
        </div>
      </div>
      <nav className="folio-tools" aria-label="Điều khiển sách">
        <button
          onClick={() => {
            setAngle(0);
            setPitch(0);
          }}
        >
          Đặt lại góc
        </button>
        <button onClick={turn}>
          <BookOpen />
          {open ? 'Khép bìa' : 'Mở giới thiệu'}
        </button>
        <button
          disabled={!open || size >= 1.6}
          onClick={() => setSize((v) => Math.min(1.6, v + 0.2))}
        >
          <ZoomIn />
          Phóng chữ
        </button>
        <button
          disabled={!open || size <= 0.8}
          onClick={() => setSize((v) => Math.max(0.8, v - 0.2))}
        >
          <ZoomOut />
          Thu chữ
        </button>
        <button
          onClick={async () => {
            try {
              if (full) await document.exitFullscreen();
              else await room.current?.requestFullscreen();
            } catch {}
          }}
        >
          {full ? <Minimize /> : <Maximize />}Toàn màn hình
        </button>
        <a
          href="#muc-luc"
          onClick={() => {
            if (full) void document.exitFullscreen();
          }}
        >
          <List />
          Mục lục
        </a>
      </nav>
    </section>
  );
}
