import { useEditor, EditorContent } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";

// Render stored Newsroom Tiptap JSON with the same document extensions used by the admin editor.
export default function NewsroomArticleContent({ content }: { content: unknown }) {
  const document = content && typeof content === "object" && (content as { type?: string }).type === "doc"
    ? content as JSONContent
    : { type: "doc", content: [] } as JSONContent;

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: true, HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" } }),
      Image.configure({ inline: false, allowBase64: false }),
    ],
    content: document,
    editable: false,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "prose prose-sm prose-slate mt-6 max-w-none text-sm leading-6 dark:prose-invert prose-p:my-4 prose-p:text-sm prose-p:leading-6 prose-li:text-sm prose-li:leading-6 prose-headings:font-bold prose-img:rounded-xl",
      },
    },
  });

  return <EditorContent editor={editor} />;
}
