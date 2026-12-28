import { useEditor, EditorContent } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";

// Render stored Newsroom Tiptap JSON with readable editorial typography.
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
        class: [
          "newsroom-prose",
          "prose prose-slate max-w-none dark:prose-invert",
          "prose-p:my-5 prose-p:text-[17px] prose-p:leading-[1.8] md:prose-p:text-[18px]",
          "prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-slate-950 dark:prose-headings:text-white",
          "prose-h2:mt-10 prose-h2:mb-4 prose-h2:text-2xl md:prose-h2:text-[28px]",
          "prose-h3:mt-8 prose-h3:mb-3 prose-h3:text-xl md:prose-h3:text-[22px]",
          "prose-li:text-[17px] prose-li:leading-[1.8] md:prose-li:text-[18px]",
          "prose-ul:my-5 prose-ol:my-5 prose-li:my-2",
          "prose-blockquote:my-8 prose-blockquote:border-l-4 prose-blockquote:border-indigo-300 prose-blockquote:pl-5 prose-blockquote:text-lg prose-blockquote:leading-relaxed",
          "prose-a:font-medium prose-a:text-indigo-600 prose-a:underline-offset-4 hover:prose-a:text-indigo-800 dark:prose-a:text-indigo-300",
          "prose-img:my-8 prose-img:w-full prose-img:rounded-2xl prose-img:object-cover",
          "prose-hr:my-10 prose-hr:border-slate-200 dark:prose-hr:border-slate-700",
          "[&_strong]:font-semibold",
        ].join(" "),
      },
    },
  });

  return <EditorContent editor={editor} />;
}
