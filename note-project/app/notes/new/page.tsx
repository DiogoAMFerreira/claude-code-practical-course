import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Header from "@/app/components/Header";
import NewNoteForm from "./NewNoteForm";

export default async function NewNotePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/authenticate");

  return (
    <>
      <Header />
      <main className="max-w-3xl mx-auto px-6 py-6">
        <NewNoteForm />
      </main>
    </>
  );
}
