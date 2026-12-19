import { useEditor, EditorContent } from "@tiptap/react";
import { useEffect } from "react";
import type { JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2 } from "lucide-react";

type Props = {
  value: string;
  onChange: (value: string) => void;
};

// Parse stored article JSON safely while retaining support for older plain-text drafts.
function parseContent(value: string): JSONContent {
  try {
    const parsed = JSON.parse(value) as JSONContent;
    if (parsed?.type === "doc") return parsed;
  } catch {
    // Older drafts may contain plain text; convert each paragraph into a Tiptap node.
  }

  return {
    type: "doc",
    content: value.split(/\\n\\s*\\n/).filter(Boolean).map((paragraph) => ({
      type: "paragraph",
      content: [{ type: "text", text: paragraph }],
    })),
  };
}

const toolbarButton = "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

// Rich Tiptap editor for Newsroom article content, using the Academy's installed editor extensions.
export default function NewsroomRichTextEditor({ value, onChange }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false, autolink: true, defaultProtocol: "https" }),
      Image.configure({ inline: false, allowBase64: false }),
    ],
    content: parseContent(value),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none min-h-[320px] px-4 py-3 text-slate-800 outline-none dark:prose-invert dark:text-slate-100 sm:prose-base",
      },
    },
    onCreate: ({ editor: currentEditor }) => onChange(JSON.stringify(currentEditor.getJSON())),
    onUpdate: ({ editor: currentEditor }) => onChange(JSON.stringify(currentEditor.getJSON())),
  });

  // Keep the editor synchronized when an administrator switches between existing articles.\n  useEffect(() => {\n    if (!editor) return;\n    const nextContent = parseContent(value);\n    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(nextContent)) {\n      editor.commands.setContent(nextContent, { emitUpdate: false });\n    }\n  }, [editor, value]);\n\n  // Apply a formatting command while keeping the editor focused.
  function run(command: () => void) {
    if (editor) command();
  }

  // Prompt for an external image URL and insert it at the current cursor.
  function insertImage() {
    if (!editor) return;
    const src = window.prompt("Enter the image URL");
    if (src?.trim()) editor.chain().focus().setImage({ src: src.trim(), alt: "Article image" }).run();
  }

  // Prompt for a hyperlink and apply it to the selected text.
  function insertLink() {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Enter the link URL", previous ?? "https://");
    if (href === null) return;
    if (!href.trim()) editor.chain().focus().unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: href.trim() }).run();
  }

  if (!editor) {
    return <div className="min-h-[380px] animate-pulse rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950" aria-label="Loading rich text editor" />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-900">
        <button type="button" className={toolbarButton} title="Bold" aria-label="Bold" onClick={() => run(() => editor.chain().focus().toggleBold().run())}><Bold size={16} /></button>
        <button type="button" className={toolbarButton} title="Italic" aria-label="Italic" onClick={() => run(() => editor.chain().focus().toggleItalic().run())}><Italic size={16} /></button>
        <span className="mx-1 h-6 border-l border-slate-200 dark:border-slate-700" />
        <button type="button" className={toolbarButton} title="Heading 2" aria-label="Heading 2" onClick={() => run(() => editor.chain().focus().toggleHeading({ level: 2 }).run())}><Heading2 size={16} /></button>
        <button type="button" className={toolbarButton} title="Heading 3" aria-label="Heading 3" onClick={() => run(() => editor.chain().focus().toggleHeading({ level: 3 }).run())}><Heading3 size={16} /></button>
        <button type="button" className={toolbarButton} title="Bullet list" aria-label="Bullet list" onClick={() => run(() => editor.chain().focus().toggleBulletList().run())}><List size={16} /></button>
        <button type="button" className={toolbarButton} title="Numbered list" aria-label="Numbered list" onClick={() => run(() => editor.chain().focus().toggleOrderedList().run())}><ListOrdered size={16} /></button>
        <button type="button" className={toolbarButton} title="Blockquote" aria-label="Blockquote" onClick={() => run(() => editor.chain().focus().toggleBlockquote().run())}><Quote size={16} /></button>
        <span className="mx-1 h-6 border-l border-slate-200 dark:border-slate-700" />
        <button type="button" className={toolbarButton} title="Insert link" aria-label="Insert link" onClick={insertLink}><Link2 size={16} /></button>
        <button type="button" className={toolbarButton} title="Insert image" aria-label="Insert image" onClick={insertImage}><ImagePlus size={16} /></button>
        <span className="ml-auto flex gap-1">
          <button type="button" className={toolbarButton} title="Undo" aria-label="Undo" disabled={!editor.can().undo()} onClick={() => run(() => editor.chain().focus().undo().run())}><Undo2 size={16} /></button>
          <button type="button" className={toolbarButton} title="Redo" aria-label="Redo" disabled={!editor.can().redo()} onClick={() => run(() => editor.chain().focus().redo().run())}><Redo2 size={16} /></button>
        </span>
      </div>
      <EditorContent editor={editor} />
      <div className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400 dark:border-slate-800">Rich text · Headings · Lists · Links · Images</div>
    </div>
  );
}
