import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { publicApi } from '@/lib/server';
import type { Story } from '@/lib/types';
import { BookPreview } from '@/components/book-preview';
import { StoryInformation } from '@/components/story-information';
import { StoryDetail } from '@/components/story-detail';

export const dynamic = 'force-dynamic';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { data } = await publicApi<{ data: Story }>(`/stories/${encodeURIComponent(slug)}`);
    return { title: data.title, description: data.synopsis };
  } catch {
    return { title: 'Câu chuyện' };
  }
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let story: Story;
  try {
    story = (await publicApi<{ data: Story }>(`/stories/${encodeURIComponent(slug)}`)).data;
  } catch {
    notFound();
  }
  return <article className="reading-hall story-detail-layout">
    <BookPreview coverUrl={story.coverUrl} title={story.title} author={story.authorName} synopsis={story.synopsis}/>
    <section className="hall-index"><StoryInformation story={story}/><StoryDetail story={story}/></section>
  </article>;
}