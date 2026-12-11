import { ReviewWorkspace } from '@/components/review-workspace';
export const metadata = { title: 'Phản hồi biên tập' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReviewWorkspace chapterId={id} mode="author" />;
}
