"use client";

import { Editor, useEditorState } from "@tiptap/react";

type Props = { editor: Editor | null };

type ButtonProps = {
  onClick: () => void;
  active?: boolean;
  disabled: boolean;
  label: string;
  title: string;
};

function ToolbarButton({ onClick, active, disabled, label, title }: ButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`px-2 py-1 text-sm rounded transition-colors ${
        active
          ? "bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-900"
          : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700"
      } disabled:opacity-40 disabled:cursor-not-allowed`}
    >
      {label}
    </button>
  );
}

export default function EditorToolbar({ editor }: Props) {
  const disabled = !editor;
  // isActive() is not reactive in React; subscribe to the editor state instead.
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive("bold") ?? false,
      italic: editor?.isActive("italic") ?? false,
      paragraph: editor?.isActive("paragraph") ?? false,
      h1: editor?.isActive("heading", { level: 1 }) ?? false,
      h2: editor?.isActive("heading", { level: 2 }) ?? false,
      h3: editor?.isActive("heading", { level: 3 }) ?? false,
      bulletList: editor?.isActive("bulletList") ?? false,
      orderedList: editor?.isActive("orderedList") ?? false,
      code: editor?.isActive("code") ?? false,
      codeBlock: editor?.isActive("codeBlock") ?? false,
    }),
  });

  return (
    <div className="flex flex-wrap gap-1 px-2 py-1.5 border-b border-neutral-300 dark:border-neutral-700">
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleBold().run()}
        active={active?.bold}
        disabled={disabled}
        label="B"
        title="Bold"
      />
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleItalic().run()}
        active={active?.italic}
        disabled={disabled}
        label="I"
        title="Italic"
      />
      <span className="w-px bg-neutral-300 dark:bg-neutral-700 mx-0.5" />
      <ToolbarButton
        onClick={() => editor?.chain().focus().setParagraph().run()}
        active={active?.paragraph}
        disabled={disabled}
        label="P"
        title="Paragraph"
      />
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
        active={active?.h1}
        disabled={disabled}
        label="H1"
        title="Heading 1"
      />
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        active={active?.h2}
        disabled={disabled}
        label="H2"
        title="Heading 2"
      />
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
        active={active?.h3}
        disabled={disabled}
        label="H3"
        title="Heading 3"
      />
      <span className="w-px bg-neutral-300 dark:bg-neutral-700 mx-0.5" />
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleBulletList().run()}
        active={active?.bulletList}
        disabled={disabled}
        label="List"
        title="Bullet List"
      />
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        active={active?.orderedList}
        disabled={disabled}
        label="1."
        title="Numbered List"
      />
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleCode().run()}
        active={active?.code}
        disabled={disabled}
        label="<>"
        title="Inline Code"
      />
      <ToolbarButton
        onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        active={active?.codeBlock}
        disabled={disabled}
        label="```"
        title="Code Block"
      />
      <ToolbarButton
        onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        disabled={disabled}
        label="—"
        title="Horizontal Rule"
      />
    </div>
  );
}
