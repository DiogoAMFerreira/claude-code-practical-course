"use client";

import { createNote } from "@/app/actions/notes";
import NoteForm from "@/app/components/NoteForm";

export default function NewNoteForm() {
  return (
    <NoteForm
      heading="New note"
      submitLabel="Save Note"
      cancelHref="/dashboard"
      onSave={createNote}
    />
  );
}
