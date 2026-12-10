'use client';
import { BookOpen, Feather } from '@/components/pavilion-icons';
import { useEffect, useState } from 'react';
import { Tags, Plus, Save, Heart, Moon } from 'lucide-react';
import { api, post } from '@/lib/api';
type Entry = {
  id: string;
  kind: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  version: number;
  total: number;
};
type Data = { genres: string[]; data: Entry[] };
export function AdminTaxonomy() {
  const [data, setData] = useState<Data>({ genres: [], data: [] }),
    [kind, setKind] = useState('GENRE'),
    [form, setForm] = useState<Partial<Entry>>({
      name: '',
      description: '',
      color: '#895685',
      icon: 'book',
    }),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api<Data>('/stories/taxonomy')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  const entries =
    kind === 'GENRE'
      ? data.genres.map(
          (name) =>
            data.data.find((e) => e.kind === kind && e.name === name) ||
            ({
              name,
              kind,
              description: '',
              icon: 'book',
              color: '#895685',
              version: 0,
              total: 0,
            } as Entry),
        )
      : data.data.filter((e) => e.kind === kind);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const d = await post<Data>('/admin/taxonomy', { ...form, kind, version: form.version || 0 });
      setData(d);
      setForm(d.data.find((r) => r.name === form.name && r.kind === kind) || form);
      setNotice('Đã lưu danh mục.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ornate-panel admin-taxonomy">
      <div className="ornate-heading">
        <div className="admin-tabs">
          {[
            ['GENRE', 'Thể loại'],
            ['TAG', 'Thẻ'],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-pressed={kind === id}
              onClick={() => {
                setKind(id);
                setForm({ name: '', description: '', color: '#895685', icon: 'book' });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          className="button button-small"
          onClick={() => setForm({ name: '', description: '', color: '#895685', icon: 'book' })}
        >
          <Plus size={16} />
          Thêm {kind === 'GENRE' ? 'thể loại' : 'thẻ'}
        </button>
      </div>
      <div className="admin-split">
        <div>
          {entries.map((r) => (
            <button
              className={'admin-choice ' + (form.name === r.name ? 'selected' : '')}
              key={r.name}
              onClick={() => {
                setForm(r);
                setNotice('');
                setError('');
              }}
            >
              <Tags size={17} />
              {r.name}
              <b>{r.id ? r.total : ''}</b>
            </button>
          ))}
        </div>
        <form className="taxonomy-form" onSubmit={save}>
          <h2>
            <BookOpen />
            Thêm / Chỉnh sửa {kind === 'GENRE' ? 'thể loại' : 'thẻ'}
          </h2>
          <label>
            Tên {kind === 'GENRE' ? 'thể loại' : 'thẻ'} *
            <input
              required
              maxLength={80}
              value={form.name || ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <div className="taxonomy-display">
            <label>
              Biểu tượng
              <select
                value={form.icon || 'book'}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
              >
                <option value="book">Quyển sách</option>
                <option value="heart">Trái tim</option>
                <option value="feather">Bút lông</option>
                <option value="moon">Trăng</option>
              </select>
            </label>
            <label>
              Màu hiển thị
              <input
                aria-label="Màu hiển thị"
                type="color"
                value={form.color || '#895685'}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
              />
            </label>
          </div>
          <label>
            Mô tả
            <textarea
              maxLength={1000}
              rows={4}
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="success-message">
              {notice}
            </p>
          )}
          <div className="actions">
            <button
              type="button"
              className="button button-light"
              onClick={() => setForm({ name: '', description: '', color: '#895685', icon: 'book' })}
            >
              Hủy
            </button>
            <button className="button" disabled={busy}>
              <Save size={17} />
              Lưu thay đổi
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
