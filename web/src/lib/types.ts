export type User = {
  handle?: string;
  avatarUrl?: string;
  id: string;
  email: string;
  displayName: string;
  role: 'USER' | 'ADMIN';
  bio?: string;
};
export type Story = {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  ownerId: string;
  synopsis: string;
  genre: string;
  coverUrl: string;
  status: string;
  monetized: boolean;
  sourceUrl?: string;
  attribution?: string;
  chapterCount: number;
  paid: boolean;
  updatedAt: string;
};
export type Chapter = {
  id: string;
  storyId: string;
  sequence: number;
  title: string;
  status: string;
  policy: string;
  coinPrice: number;
  revisionId?: string;
  unlocked: boolean;
  accessible: boolean;
  draftVersion: number;
  reviewNote?: string;
};
export type Block = { id: string; type: string; text: string };
export type ChapterContent = {
  chapter: Chapter;
  revisionId: string;
  blocks: Block[];
  attribution?: string;
  storyTitle: string;
  storySlug: string;
};
export type Anchor = { blockId: string; start: number; end: number; quote: string };
export type Annotation = {
  id: string;
  chapterId: string;
  revisionId: string;
  anchors: Anchor[];
  note: string;
  color: string;
  createdAt: string;
};
