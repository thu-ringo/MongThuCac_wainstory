import { Reader } from '@/components/reader';
export const metadata = { title: 'Một khoảng lặng để đọc' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Reader key={id} chapterId={id} />;
}
