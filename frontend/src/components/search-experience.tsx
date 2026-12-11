'use client';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { post } from '@/lib/api';
import { useAuth } from './auth-provider';
import { StoryCard } from './story-card';
import type { Story } from '@/lib/types';

export function SearchExperience({
  query,
  genre,
  keywordIds,
}: {
  query: string;
  genre: string;
  keywordIds: string[];
}) {
  const { user } = useAuth();
  const [consent, setConsent] = useState(false);
  const [related, setRelated] = useState<Story[]>([]);
  const [notice, setNotice] = useState('');
  const preference = user && 'mtc:search-consent:' + user.id;
  useEffect(() => {
    try {
      setConsent(!!preference && sessionStorage.getItem(preference) === 'yes');
    } catch {
      setConsent(false);
    }
  }, [preference]);
  useEffect(() => {
    let active = true;
    setRelated([]);
    setNotice('');
    if (user && consent && query.trim().length >= 3 && query.length <= 200) {
      setNotice('Đang tìm thêm truyện gần với mô tả…');
      post<{ data: { story: Story }[] }>('/ai/search', { query, genre, consent })
        .then((result) => {
          if (active) {
            setRelated(result.data.map((hit) => hit.story));
            setNotice('');
          }
        })
        .catch(() => {
          if (active) setNotice('Tìm theo ý nghĩa đang tạm nghỉ. Kết quả từ khóa vẫn hiển thị.');
        });
    }
    return () => {
      active = false;
    };
  }, [user, consent, query, genre]);
  const additional = related.filter((story) => !keywordIds.includes(story.id));
  return (
    <div className="search-experience">
      {preference && (
        <label className="consent-check">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => {
              const enabled = event.target.checked;
              setConsent(enabled);
              try {
                sessionStorage.setItem(preference, enabled ? 'yes' : 'no');
              } catch {}
            }}
          />{' '}
          Cho phép dùng OpenAI để bổ sung truyện gần với mô tả trong phiên này
        </label>
      )}
      <span role="status">{notice}</span>
      {!!additional.length && (
        <section>
          <h3>Gần với mô tả của bạn</h3>
          <div className="story-grid">
            {additional.map((story, index) => (
              <StoryCard key={story.id} story={story} index={index} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
