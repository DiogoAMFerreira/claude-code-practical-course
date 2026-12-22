"use client";

import { updateNote } from "@/app/actions/notes";
import NoteForm from "@/app/components/NoteForm";

interface EditNoteFormProps {
  noteId: string;
  initialTitle: string;
  initialContentJson: string;
}

export default function EditNoteForm({
  noteId,
  initialTitle,
  initialContentJson,
}: EditNoteFormProps) {
  return (
    <NoteForm
      heading="Edit note"
      submitLabel="Save Changes"
      cancelHref={`/notes/${noteId}`}
      initialTitle={initialTitle}
      initialContentJson={initialContentJson}
      titleRequired
      onSave={(title, contentJson) => updateNote(noteId, title, contentJson)}
    />
  );
}
