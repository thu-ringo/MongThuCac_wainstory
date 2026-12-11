import { Suspense } from 'react';
import { publicApi } from '@/lib/server';
import type { Story } from '@/lib/types';
import { Pavilion } from '@/components/pavilion';
import { HomeCatalog } from '@/components/home-catalog';
import { MoonShelf } from '@/components/moon-shelf';
import { PersonalPicks } from '@/components/personal-picks';
export const dynamic = 'force-dynamic';
export default async function Home() {
  let stories: Story[] = [];
  try {
    stories = (await publicApi<{ data: Story[] }>('/stories?size=24')).data;
  } catch {}
  const featured = [...stories].sort(
    (a, b) => Number(b.slug === 'duoi-bong-hoang-lan') - Number(a.slug === 'duoi-bong-hoang-lan'),
  );
  return (
    <>
      <Pavilion stories={featured.slice(0, 5)} />
      <Suspense fallback={<div className="loading-line">Đang mở thư viện truyện…</div>}>
        <HomeCatalog />
      </Suspense>
      <PersonalPicks />
      <MoonShelf stories={stories.slice(0, 8)} />
    </>
  );
}
