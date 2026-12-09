'use client';
import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Italic,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Undo2,
  Redo2,
  Strikethrough,
  Maximize,
} from 'lucide-react';
export function ChapterEditor({
  initialHtml,
  onChange,
  readOnly = false,
  title,
}: {
  initialHtml: string;
  onChange: (html: string) => void;
  readOnly?: boolean;
  title?: string;
}) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: initialHtml,
    immediatelyRender: false,
    editable: !readOnly,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [readOnly, editor]);
  return (
    <div className="editor-area">
      <div className="editor-toolbar">
        <select
          aria-label="Kiểu đoạn văn"
          disabled={readOnly}
          value={editor?.isActive('heading', { level: 2 }) ? 'heading' : 'paragraph'}
          onChange={(e) =>
            e.target.value === 'heading'
              ? editor?.chain().focus().setHeading({ level: 2 }).run()
              : editor?.chain().focus().setParagraph().run()
          }
        >
          <option value="paragraph">Đoạn văn</option>
          <option value="heading">Tiêu đề</option>
        </select>
        <button
          type="button"
          title="In đậm"
          className={editor?.isActive('bold') ? 'active' : ''}
          disabled={readOnly}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold size={17} />
        </button>
        <button
          type="button"
          title="In nghiêng"
          disabled={readOnly}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic size={17} />
        </button>
        <button
          type="button"
          title="Đề mục"
          disabled={readOnly}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 size={18} />
        </button>
        <button
          type="button"
          title="Danh sách"
          disabled={readOnly}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List size={18} />
        </button>
        <button
          type="button"
          title="Trích dẫn"
          disabled={readOnly}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote size={16} />
        </button>
        <button
          type="button"
          title="Gạch ngang"
          disabled={readOnly}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        >
          <Strikethrough size={17} />
        </button>
        <button
          type="button"
          title="Danh sách đánh số"
          disabled={readOnly}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={17} />
        </button>
        <button
          type="button"
          title="Hoàn tác"
          disabled={readOnly}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          title="Làm lại"
          disabled={readOnly}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <Redo2 size={16} />
        </button>
        <button
          type="button"
          title="Toàn màn hình soạn thảo"
          className="editor-fullscreen"
          onClick={(e) => {
            const area = e.currentTarget.closest('.editor-area') as HTMLElement | null;
            if (document.fullscreenElement) void document.exitFullscreen();
            else void area?.requestFullscreen();
          }}
        >
          <Maximize size={17} />
          <span>Toàn màn hình</span>
        </button>
      </div>
      {title && (
        <div className="manuscript-title">
          <span>❧</span>
          <h2>{title}</h2>
          <span>❧</span>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
