"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import {
  Bold,
  ListChecks,
  Italic,
  Code,
  List,
  ListOrdered,
  Heading2,
  Heading3,
  Quote,
  Minus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { filterSlashItems, triggerMatch, type Trigger } from "@/lib/slashMenu";
import { Props, ToolbarButtonProps } from "./TaskDescriptionEditor.types";
import { SLASH_ITEMS, type SlashItemId } from "./slashItems";

/** The `/` typed at the cursor, where its text sits in the document and where to draw the menu. */
type SlashState = { trigger: Trigger; from: number; to: number; query: string; top: number; left: number };

/** One line of the open menu: what it says, and what choosing it does once the typed text is out of the way. */
type Entry = { id: string; label: string; apply: (editor: Editor) => void };

const MAX_PICKS = 8;

const SLASH_LABEL_KEYS = {
  heading2: "slashHeading2",
  heading3: "slashHeading3",
  bullet: "slashBullet",
  ordered: "slashOrdered",
  task: "slashTask",
  quote: "slashQuote",
  code: "slashCode",
  divider: "slashDivider",
} as const satisfies Record<SlashItemId, string>;

/** Reads the slash text before the cursor, if the cursor is in a place where a block can start. */
function readSlash(editor: Editor, box: HTMLElement | null): SlashState | null {
  const { selection } = editor.state;
  if (!selection.empty) return null;
  const { $from } = selection;
  if (!$from.parent.isTextblock || $from.parent.type.name === "codeBlock") return null;
  if ($from.marks().some((mark) => mark.type.name === "code")) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
  const match = triggerMatch(before);
  if (!match) return null;
  const coords = editor.view.coordsAtPos(selection.from);
  const rect = box?.getBoundingClientRect();
  return {
    trigger: match.trigger,
    from: selection.from - match.length,
    to: selection.from,
    query: match.query,
    top: coords.bottom - (rect?.top ?? 0) + 4,
    left: Math.max(0, coords.left - (rect?.left ?? 0)),
  };
}

function ToolbarButton({
  onClick,
  active,
  title,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      title={title}
      className={`p-1.5 rounded-md transition-colors ${
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export function TaskDescriptionEditor({
  content,
  onSave,
  onCancel,
  loading,
  tickets = [],
  people = [],
}: Props) {
  const t = useTranslations("task");
  const tCommon = useTranslations("common");
  const boxRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [slash, setSlash] = useState<SlashState | null>(null);
  const [active, setActive] = useState(0);
  // Escape closes the menu for the `/` it was opened on; typing a new `/` opens it again.
  const dismissedAt = useRef<number | null>(null);
  const slashRef = useRef<SlashState | null>(null);
  const itemsRef = useRef<Entry[]>([]);
  const activeRef = useRef(0);
  const chooseRef = useRef<(index: number) => void>(() => {});

  const sync = (editor: Editor) => {
    const next = readSlash(editor, boxRef.current);
    if (!next) dismissedAt.current = null;
    const shown = next && dismissedAt.current !== next.from ? next : null;
    setSlash((previous) => {
      if (previous?.from !== shown?.from || previous?.query !== shown?.query) setActive(0);
      return shown;
    });
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: t("descriptionPlaceholder") }),
    ],
    content,
    onUpdate: ({ editor }) => sync(editor),
    onSelectionUpdate: ({ editor }) => sync(editor),
    editorProps: {
      attributes: {
        class:
          "prose prose-sm dark:prose-invert max-w-none min-h-24 px-3 py-2 text-sm outline-none focus:outline-none",
      },
      handleKeyDown: (_view, event) => {
        const open = slashRef.current;
        const items = itemsRef.current;
        if (!open || items.length === 0 || event.isComposing) return false;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          const step = event.key === "ArrowDown" ? 1 : -1;
          setActive((activeRef.current + step + items.length) % items.length);
          return true;
        }
        if (event.key === "Enter" || event.key === "Tab") {
          chooseRef.current(Math.min(activeRef.current, items.length - 1));
          return true;
        }
        if (event.key === "Escape") {
          dismissedAt.current = open.from;
          setSlash(null);
          return true;
        }
        return false;
      },
    },
  });

  // What the open menu lists: blocks after a `/` (and the two ways into the other menus), tickets after a `#`,
  // people after an `@`. Choosing an entry removes what was typed and puts its text in.
  const items: Entry[] = (() => {
    if (!slash) return [];
    if (slash.trigger === "/") {
      const blocks = SLASH_ITEMS.map((item) => ({
        id: item.id,
        label: t(SLASH_LABEL_KEYS[item.id]),
        keywords: item.keywords,
        apply: (editor: Editor) => item.run(editor),
      }));
      const more = [
        ...(tickets.length > 0
          ? [{ id: "ticket", label: t("slashLinkTicket"), keywords: "ticket link issue enlace", apply: (editor: Editor) => void editor.chain().focus().insertContent("#").run() }]
          : []),
        ...(people.length > 0
          ? [{ id: "person", label: t("slashMention"), keywords: "mention person people mencion persona", apply: (editor: Editor) => void editor.chain().focus().insertContent("@").run() }]
          : []),
      ];
      return filterSlashItems([...blocks, ...more], slash.query);
    }
    if (slash.trigger === "#") {
      const found = filterSlashItems(
        tickets.map((ticket) => ({ id: ticket.key, label: `${ticket.key} · ${ticket.title}`, keywords: ticket.key, apply: (editor: Editor) => void editor.chain().focus().insertContent(`#${ticket.key} `).run() })),
        slash.query,
      ).slice(0, MAX_PICKS);
      // A key typed out in full is already what the person wants: Enter stays a new line.
      return found.length === 1 && found[0]!.id.toLowerCase() === slash.query.toLowerCase() ? [] : found;
    }
    return filterSlashItems(
      people.map((person) => ({ id: person.id, label: person.name, keywords: "", apply: (editor: Editor) => void editor.chain().focus().insertContent(`@${person.name} `).run() })),
      slash.query,
    ).slice(0, MAX_PICKS);
  })();
  const shown = slash && items.length > 0 ? slash : null;
  const current = Math.min(active, Math.max(items.length - 1, 0));
  const listTitle = slash?.trigger === "#" ? t("pickTicketsTitle") : slash?.trigger === "@" ? t("pickPeopleTitle") : t("slashTitle");

  useEffect(() => {
    slashRef.current = shown;
    itemsRef.current = items;
    activeRef.current = current;
    chooseRef.current = (index) => {
      const entry = itemsRef.current[index];
      if (!editor || !entry || !slashRef.current) return;
      const { from, to } = slashRef.current;
      editor.chain().focus().deleteRange({ from, to }).run();
      entry.apply(editor);
    };
  });

  // The field announces the menu and its highlighted option to a screen reader.
  useEffect(() => {
    const dom = editor?.view.dom;
    if (!dom) return;
    if (shown) {
      dom.setAttribute("aria-controls", menuId);
      dom.setAttribute("aria-activedescendant", `${menuId}-${current}`);
    } else {
      dom.removeAttribute("aria-controls");
      dom.removeAttribute("aria-activedescendant");
    }
  });

  if (!editor) return null;

  return (
    <div ref={boxRef} className="relative flex flex-col gap-2 rounded-md border bg-transparent focus-within:ring-1 focus-within:ring-ring">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 border-b px-2 py-1.5">
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive("bold")}
          title={t("editorBold")}
        >
          <Bold size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive("italic")}
          title={t("editorItalic")}
        >
          <Italic size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleCode().run()}
          active={editor.isActive("code")}
          title={t("editorCode")}
        >
          <Code size={14} />
        </ToolbarButton>

        <div className="w-px h-4 bg-border mx-1" />

        <ToolbarButton
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          active={editor.isActive("heading", { level: 2 })}
          title={t("editorH2")}
        >
          <Heading2 size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
          active={editor.isActive("heading", { level: 3 })}
          title={t("editorH3")}
        >
          <Heading3 size={14} />
        </ToolbarButton>

        <div className="w-px h-4 bg-border mx-1" />

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive("bulletList")}
          title={t("editorBullet")}
        >
          <List size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive("orderedList")}
          title={t("editorOrdered")}
        >
          <ListOrdered size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          active={editor.isActive("taskList")}
          title={t("editorTask")}
        >
          <ListChecks size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          active={editor.isActive("blockquote")}
          title={t("editorQuote")}
        >
          <Quote size={14} />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          active={editor.isActive("codeBlock")}
          title={t("editorCodeBlock")}
        >
          <span className="text-xs font-mono font-bold">{"<>"}</span>
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          title={t("editorDivider")}
        >
          <Minus size={14} />
        </ToolbarButton>
      </div>

      {/* Editor area */}
      <EditorContent editor={editor} />

      {shown && (
        <div
          id={menuId}
          role="listbox"
          aria-label={listTitle}
          style={{ top: shown.top, left: Math.min(shown.left, 160) }}
          className="absolute z-20 w-60 max-w-[calc(100%-1rem)] overflow-hidden rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {items.map((item, index) => (
            <div
              key={item.id}
              id={`${menuId}-${index}`}
              role="option"
              aria-selected={index === current}
              // mousedown, not click: the editor must keep the focus and the cursor while a block is chosen.
              onMouseDown={(event) => {
                event.preventDefault();
                chooseRef.current(index);
              }}
              onMouseEnter={() => setActive(index)}
              className={`cursor-pointer rounded-md px-2.5 py-1.5 text-sm ${index === current ? "bg-accent text-accent-foreground" : ""}`}
            >
              {item.label}
            </div>
          ))}
        </div>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {shown ? `${items[current]!.label}, ${current + 1} / ${items.length}` : ""}
      </span>

      {/* Actions */}
      <div className="flex gap-2 px-3 pb-2">
        <Button
          size="sm"
          onClick={() => onSave(editor.getHTML())}
          disabled={loading}
        >
          {tCommon("save")}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={loading}>
          {tCommon("cancel")}
        </Button>
      </div>
    </div>
  );
}
