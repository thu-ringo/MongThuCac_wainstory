'use client';
import { useState, useEffect, useCallback } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { RotateCw, X, Check, ZoomIn } from 'lucide-react';
import { api } from '@/lib/api';
export type CoverAsset = { id: string; url: string; width: number; height: number };
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Không đọc được ảnh.'));
    i.src = url;
  });
}
async function cropImage(url: string, area: Area, rotation: number, avatar: boolean) {
  const image = await loadImage(url);
  if (image.width * image.height > 24_000_000)
    throw new Error('Ảnh quá lớn để chỉnh trên thiết bị này. Vui lòng chọn ảnh dưới 24 megapixel.');
  const rad = (rotation * Math.PI) / 180;
  const width = Math.abs(Math.cos(rad) * image.width) + Math.abs(Math.sin(rad) * image.height);
  const height = Math.abs(Math.sin(rad) * image.width) + Math.abs(Math.cos(rad) * image.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Thiết bị chưa hỗ trợ chỉnh ảnh.');
  ctx.translate(width / 2, height / 2);
  ctx.rotate(rad);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  const output = document.createElement('canvas');
  output.width = avatar ? 256 : 720;
  output.height = avatar ? 256 : 1280;
  const target = output.getContext('2d')!;
  target.fillStyle = '#fff';
  target.fillRect(0, 0, output.width, output.height);
  target.imageSmoothingQuality = 'high';
  target.drawImage(
    canvas,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    output.width,
    output.height,
  );
  return await new Promise<Blob>((resolve, reject) =>
    output.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Không tạo được ảnh bìa.'))),
      'image/jpeg',
      0.92,
    ),
  );
}
export function CoverCropper({
  file,
  onClose,
  onSave,
  avatar = false,
}: {
  file: File;
  onClose: () => void;
  onSave: (asset: CoverAsset) => void;
  avatar?: boolean;
}) {
  const [url, setUrl] = useState(''),
    [crop, setCrop] = useState({ x: 0, y: 0 }),
    [zoom, setZoom] = useState(1),
    [rotation, setRotation] = useState(0),
    [area, setArea] = useState<Area | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const object = URL.createObjectURL(file);
    setUrl(object);
    return () => URL.revokeObjectURL(object);
  }, [file]);
  const completed = useCallback((_: Area, pixels: Area) => setArea(pixels), []);
  const save = async () => {
    if (!area) return;
    setBusy(true);
    setError('');
    try {
      const blob = await cropImage(url, area, rotation, avatar);
      const data = new FormData();
      data.append('file', blob, 'cover.jpg');
      const asset = await api<CoverAsset>(avatar ? '/avatars' : '/covers', {
        method: 'POST',
        body: data,
      });
      onSave(asset);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="crop-title">
        <div className="modal-top">
          <h2 id="crop-title">{avatar ? 'Một góc nhìn về bạn' : 'Một chiếc bìa vừa vặn'}</h2>
          <button
            className="icon-button"
            aria-label="Đóng chỉnh ảnh"
            disabled={busy}
            onClick={onClose}
          >
            <X />
          </button>
        </div>
        <p className="small">
          {avatar
            ? 'Kéo ảnh để chọn vùng hiển thị trong avatar. Ảnh được cắt vuông, hiển thị tròn.'
            : 'Kéo ảnh để chọn vùng giữ lại. Khung bìa cố định 9:16, ảnh không bị kéo giãn.'}
        </p>
        <div className="crop-area">
          {url && (
            <Cropper
              image={url}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={avatar ? 1 : 9 / 16}
              cropShape={avatar ? 'round' : 'rect'}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={completed}
            />
          )}
        </div>
        <div className="crop-controls">
          <ZoomIn size={18} />
          <input
            aria-label="Phóng to ảnh"
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(+e.target.value)}
          />
          <button
            className="button button-light button-small"
            onClick={() => setRotation((r) => (r + 90) % 360)}
          >
            <RotateCw size={16} />
            Xoay
          </button>
        </div>
        <p className="small muted">
          {avatar
            ? 'Ảnh đại diện sau khi lưu: 256 × 256 px.'
            : 'Bìa sau khi lưu: 720 × 1280 px. Kiểm tra để tên truyện không bị cắt mất.'}
        </p>
        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button className="button button-light" disabled={busy} onClick={onClose}>
            Hủy
          </button>
          <button className="button" disabled={busy || !area} onClick={save}>
            <Check size={17} />
            {busy ? 'Đang lưu ảnh…' : avatar ? 'Dùng ảnh này' : 'Dùng bìa này'}
          </button>
        </div>
      </div>
    </div>
  );
}
