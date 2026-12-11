import { ReviewWorkspace } from '@/components/review-workspace';
export const metadata = { title: 'Kiểm duyệt bản thảo' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReviewWorkspace chapterId={id} mode="admin" />;
}
