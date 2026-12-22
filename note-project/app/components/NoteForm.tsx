"use client";

import { useEditor, EditorContent, getSchema } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import BackLink from "@/app/components/BackLink";
import EditorToolbar from "@/app/components/EditorToolbar";
import { MAX_TITLE_LENGTH } from "@/lib/note-validation";
import { parseTipTapDocument, type TipTapNode } from "@/lib/tiptap-document";

const extensions = [
  StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
  Placeholder.configure({ placeholder: "Start writing…" }),
];
const schema = getSchema(extensions);

/** Returns null if the editor cannot load the content. TipTap itself would silently show an empty document. */
function parseEditorContent(contentJson: string): TipTapNode | null {
  const doc = parseTipTapDocument(contentJson);
  if (!doc) return null;
  try {
    schema.nodeFromJSON(doc);
    return doc;
  } catch {
    return null;
  }
}

interface NoteFormProps {
  heading: string;
  submitLabel: string;
  cancelHref: string;
  initialTitle?: string;
  initialContentJson?: string;
  titleRequired?: boolean;
  onSave: (title: string, contentJson: string) => Promise<{ error: string } | void>;
}

export default function NoteForm({
  heading,
  submitLabel,
  cancelHref,
  initialTitle = "",
  initialContentJson,
  titleRequired,
  onSave,
}: NoteFormProps) {
  const [title, setTitle] = useState(initialTitle);
  const [initialContent] = useState(() =>
    initialContentJson === undefined ? "" : parseEditorContent(initialContentJson)
  );
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const contentChanged = useRef(false);

  const editor = useEditor({
    extensions,
    content: initialContent,
    immediatelyRender: false,
    // The editable element itself is tall, so clicking anywhere in the box focuses it.
    editorProps: {
      attributes: {
        class: "min-h-[50vh] px-5 py-4",
        role: "textbox",
        "aria-label": "Note content",
        "aria-multiline": "true",
      },
    },
    onUpdate: () => {
      contentChanged.current = true;
    },
  });

  const hasChanges = () => contentChanged.current || title !== initialTitle;

  // Warns before a reload or tab close. In-app links are covered by confirmLeave.
  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (contentChanged.current || title !== initialTitle) e.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [title, initialTitle]);

  function confirmLeave(e: React.MouseEvent) {
    if (hasChanges() && !window.confirm("Discard your unsaved changes?")) e.preventDefault();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError("");
    const contentJson = JSON.stringify(editor?.getJSON() ?? { type: "doc", content: [] });
    startTransition(async () => {
      try {
        const result = await onSave(title, contentJson);
        if (result?.error) setError(result.error);
      } catch (err) {
        // The redirect after a successful save also rejects the call; Next.js has to handle it.
        unstable_rethrow(err);
        setError("Could not save the note. Check your connection and try again.");
      }
    });
  }

  function handleShortcut(e: React.KeyboardEvent<HTMLFormElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      e.currentTarget.requestSubmit();
    }
  }

  // Enter in the title moves on to the body instead of saving a half-written note.
  function handleTitleKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    editor?.commands.focus("start");
  }

  return (
    <form onSubmit={handleSubmit} onKeyDown={handleShortcut} className="flex flex-col">
      <div>
        <BackLink onClick={confirmLeave} />
      </div>
      <h1 className="mb-4 text-sm font-medium text-neutral-500 dark:text-neutral-400">{heading}</h1>

      {initialContent === null && (
        <p
          role="status"
          className="mb-4 rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
        >
          The content of this note could not be loaded, so the editor is empty. Saving replaces the
          stored content.
        </p>
      )}

      <div className="border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-sm bg-white dark:bg-neutral-900 focus-within:border-neutral-400 dark:focus-within:border-neutral-500 transition-colors">
        <input
          type="text"
          aria-label="Title"
          placeholder="Note title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={handleTitleKeyDown}
          required={titleRequired}
          maxLength={MAX_TITLE_LENGTH}
          autoFocus={!initialTitle}
          className="w-full px-5 pt-5 pb-3 text-2xl font-semibold bg-transparent text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-600 focus:outline-none"
        />
        <div className="sticky top-0 z-10 bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-700">
          <EditorToolbar editor={editor} />
        </div>
        <div className="prose prose-neutral dark:prose-invert max-w-none [&_.tiptap]:outline-none">
          <EditorContent editor={editor} />
        </div>
      </div>

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 py-3 bg-background">
        {error && (
          <p role="alert" className="w-full text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <p className="mr-auto text-xs text-neutral-500 dark:text-neutral-400">
          <kbd className="font-mono">Ctrl/⌘ + S</kbd> to save
        </p>
        <Link
          href={cancelHref}
          onClick={confirmLeave}
          className="px-5 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-600 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="disabled:opacity-50 px-5 py-2 text-sm font-medium text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-700 dark:hover:bg-neutral-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
