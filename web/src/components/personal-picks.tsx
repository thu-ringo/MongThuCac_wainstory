'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, ArrowUpRight } from 'lucide-react';
import { useAuth } from './auth-provider';
import { api } from '@/lib/api';
import type { Story } from '@/lib/types';
import { StoryCard } from './story-card';
export function PersonalPicks() {
  const { user } = useAuth();
  const [stories, setStories] = useState<Story[]>([]);
  useEffect(() => {
    if (user)
      api<{ data: Story[] }>('/me/recommendations')
        .then((x) => setStories(x.data.slice(0, 4)))
        .catch(() => setStories([]));
    else setStories([]);
  }, [user]);
  if (!user || !stories.length) return null;
  return (
    <section className="personal-picks wrap">
      <div className="section-heading">
        <div>
          <span className="eyebrow">
            <Heart size={13} /> MỘT CHÚT GIỐNG VỚI GU CỦA BẠN
          </span>
          <h2>Theo nhịp đọc của {user.displayName}</h2>
        </div>
        <Link className="text-link" href="/tai-khoan">
          Chỉnh sở thích
          <ArrowUpRight size={15} />
        </Link>
      </div>
      <p className="small muted">
        Dựa trên sở thích và lịch sử đọc bạn cho phép lưu. Bạn luôn có thể khám phá điều khác ở thư
        viện.
      </p>
      <div className="story-grid">
        {stories.map((s, i) => (
          <StoryCard key={s.id} story={s} index={i} />
        ))}
      </div>
    </section>
  );
}
