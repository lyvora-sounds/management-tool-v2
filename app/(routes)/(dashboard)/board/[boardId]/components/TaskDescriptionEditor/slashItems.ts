import type { Editor } from "@tiptap/react";

export type SlashItemId = "heading2" | "heading3" | "bullet" | "ordered" | "task" | "quote" | "code" | "divider";

type SlashItem = { id: SlashItemId; keywords: string; run: (editor: Editor) => void };

/** The blocks the `/` menu offers, in order. The labels are translated (`task.slash.<id>`); the keywords also work in English. */
export const SLASH_ITEMS: readonly SlashItem[] = [
  { id: "heading2", keywords: "heading title h2 header titulo", run: (e) => void e.chain().focus().setHeading({ level: 2 }).run() },
  { id: "heading3", keywords: "heading subtitle h3 header subtitulo", run: (e) => void e.chain().focus().setHeading({ level: 3 }).run() },
  { id: "bullet", keywords: "bullet list ul unordered viñetas lista", run: (e) => void e.chain().focus().toggleBulletList().run() },
  { id: "ordered", keywords: "numbered ordered list ol numerada lista", run: (e) => void e.chain().focus().toggleOrderedList().run() },
  { id: "task", keywords: "task todo checklist checkbox check tareas lista", run: (e) => void e.chain().focus().toggleTaskList().run() },
  { id: "quote", keywords: "quote blockquote cita", run: (e) => void e.chain().focus().setBlockquote().run() },
  { id: "code", keywords: "code block pre snippet codigo", run: (e) => void e.chain().focus().setCodeBlock().run() },
  { id: "divider", keywords: "divider line rule hr separator separador linea", run: (e) => void e.chain().focus().setHorizontalRule().run() },
];
