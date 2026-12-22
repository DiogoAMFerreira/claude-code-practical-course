import { getCurrentUser } from "@/lib/session";
import { redirect, notFound } from "next/navigation";
import Header from "@/app/components/Header";
import EditNoteForm from "./EditNoteForm";
import { getNoteById } from "@/lib/notes";

interface EditNotePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditNotePage({ params }: EditNotePageProps) {
  const user = await getCurrentUser();
  if (!user) redirect("/authenticate");

  const { id } = await params;
  const note = getNoteById(user.id, id);
  if (!note) notFound();

  return (
    <>
      <Header />
      <main className="max-w-3xl mx-auto px-6 py-6">
        <EditNoteForm
          noteId={note.id}
          initialTitle={note.title}
          initialContentJson={note.contentJson}
        />
      </main>
    </>
  );
}
