import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import Header from "@/app/components/Header";
import NewNoteForm from "./NewNoteForm";

export default async function NewNotePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/authenticate");

  return (
    <>
      <Header />
      <main className="max-w-3xl mx-auto px-6 py-6">
        <NewNoteForm />
      </main>
    </>
  );
}
