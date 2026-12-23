import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

const INITIAL_CONTENT = `
<h2>I. Introduction</h2>
<p>Welcome to the <strong>Law Journal</strong> manuscript editor. Authors draft legal research articles directly online with structured headings, quotations, and citations.</p>
<blockquote>“Justice is the constant and perpetual wish to render to every one his due.” — Justinian</blockquote>
<p>Try editing this sample text or toggling bold, italic, headings, and blockquotes above.</p>
`;

export function TiptapSandbox() {
  const editor = useEditor({
    extensions: [StarterKit],
    content: INITIAL_CONTENT,
    editorProps: {
      attributes: {
        class: 'prose max-w-none min-h-[180px] p-4 text-sm leading-relaxed text-stone-800',
      },
    },
  });

  if (!editor) {
    return null;
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap gap-2 border-b border-stone-200 bg-stone-50 px-3 py-2">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`rounded px-2.5 py-1 text-xs font-medium ${
            editor.isActive('bold')
              ? 'bg-blue-900 text-white'
              : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-100'
          }`}
        >
          Bold
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`rounded px-2.5 py-1 text-xs font-medium ${
            editor.isActive('italic')
              ? 'bg-blue-900 text-white'
              : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-100'
          }`}
        >
          Italic
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={`rounded px-2.5 py-1 text-xs font-medium ${
            editor.isActive('heading', { level: 2 })
              ? 'bg-blue-900 text-white'
              : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-100'
          }`}
        >
          Section Heading
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={`rounded px-2.5 py-1 text-xs font-medium ${
            editor.isActive('blockquote')
              ? 'bg-blue-900 text-white'
              : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-100'
          }`}
        >
          Quotation
        </button>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
