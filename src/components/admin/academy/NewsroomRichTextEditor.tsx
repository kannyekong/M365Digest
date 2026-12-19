import { useEditor, EditorContent } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import type { ReactNode } from "react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2, Strikethrough, Code, Minus } from "lucide-react";

type Props = {
  value: string;
  onChange: (value: string) => void;
};

// Convert stored JSON or legacy plain text into a valid Tiptap document.
function parseContent(value: string): JSONContent {
  try {
    const parsed = JSON.parse(value) as JSONContent;
    if (parsed?.type === "doc") return parsed;
  } catch {
    // Legacy drafts are converted into paragraphs below.
  }

  return {
    type: "doc",
    content: value.trim()
      ? value.split(/\n\s*\n/).filter(Boolean).map((paragraph) => ({
          type: "paragraph",
          content: [{ type: "text", text: paragraph }],
        }))
      : [{ type: "paragraph" }],
  };
}

const baseButton = "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800";
const inactiveButton = "border-transparent dark:border-transparent";
const activeButton = "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300";

// Reusable Newsroom Tiptap composer with stable editing state and visible formatting styles.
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
        "aria-label": "Newsroom article body",
        class: "min-h-[320px] px-4 py-4 text-sm leading-7 text-slate-800 outline-none dark:text-slate-100 sm:text-base [&_p]:my-3 [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-7 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-7 [&_li]:my-1 [&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_a]:text-indigo-600 [&_a]:underline [&_img]:my-4 [&_img]:max-h-[420px] [&_img]:rounded-xl [&_hr]:my-6 [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:dark:bg-slate-800",
      },
    },
    onUpdate: ({ editor: currentEditor }) => onChange(JSON.stringify(currentEditor.getJSON())),
  });

  // Insert an image at the current cursor position.
  function insertImage() {
    if (!editor) return;
    const src = window.prompt("Enter the image URL");
    if (src?.trim()) editor.chain().focus().setImage({ src: src.trim(), alt: "Article image" }).run();
  }

  // Apply or remove a hyperlink on the selected text.
  function insertLink() {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Enter the link URL", previous ?? "https://");
    if (href === null) return;
    if (!href.trim()) editor.chain().focus().unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: href.trim() }).run();
  }

  // Render a toolbar action with a visual active state based on the current selection.
  function toolButton(label: string, icon: ReactNode, active: boolean, action: () => void, disabled = false) {
    return (
      <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled}
        className={baseButton + " " + (active ? activeButton : inactiveButton)}
        onMouseDown={(event) => event.preventDefault()}
        onClick={action}>
        {icon}
      </button>
    );
  }

  if (!editor) {
    return <div className="min-h-[380px] animate-pulse rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950" aria-label="Loading rich text editor" />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-900">
        {toolButton("Bold", <Bold size={16} />, editor.isActive("bold"), () => editor.chain().focus().toggleBold().run())}
        {toolButton("Italic", <Italic size={16} />, editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run())}
        {toolButton("Strikethrough", <Strikethrough size={16} />, editor.isActive("strike"), () => editor.chain().focus().toggleStrike().run())}
        {toolButton("Inline code", <Code size={16} />, editor.isActive("code"), () => editor.chain().focus().toggleCode().run())}
        <span className="mx-1 h-6 border-l border-slate-200 dark:border-slate-700" />
        {toolButton("Heading 2", <Heading2 size={16} />, editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
        {toolButton("Heading 3", <Heading3 size={16} />, editor.isActive("heading", { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run())}
        {toolButton("Bullet list", <List size={16} />, editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run())}
        {toolButton("Numbered list", <ListOrdered size={16} />, editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run())}
        {toolButton("Blockquote", <Quote size={16} />, editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run())}
        {toolButton("Horizontal divider", <Minus size={16} />, false, () => editor.chain().focus().setHorizontalRule().run())}
        <span className="mx-1 h-6 border-l border-slate-200 dark:border-slate-700" />
        {toolButton("Insert link", <Link2 size={16} />, editor.isActive("link"), insertLink)}
        {toolButton("Insert image", <ImagePlus size={16} />, false, insertImage)}
        <span className="ml-auto flex gap-1">
          {toolButton("Undo", <Undo2 size={16} />, false, () => editor.chain().focus().undo().run(), !editor.can().undo())}
          {toolButton("Redo", <Redo2 size={16} />, false, () => editor.chain().focus().redo().run(), !editor.can().redo())}
        </span>
      </div>
      <EditorContent editor={editor} />
      <div className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400 dark:border-slate-800">Rich text · Headings · Lists · Links · Images · Code</div>
    </div>
  );
}
