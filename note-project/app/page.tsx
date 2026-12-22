import { headers } from "next/headers";
import Link from "next/link";
import { auth } from "@/lib/auth";

const primaryLink =
  "px-5 py-2 text-sm font-medium text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-700 dark:hover:bg-neutral-300 transition-colors";
const secondaryLink =
  "px-5 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-600 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors";

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">NextNotes</h1>
      <p className="max-w-md text-neutral-600 dark:text-neutral-400">
        Write rich-text notes, keep them private, or share them with a public link.
      </p>
      <nav className="flex gap-3">
        {session ? (
          <Link href="/dashboard" className={primaryLink}>
            Go to dashboard
          </Link>
        ) : (
          <>
            <Link href="/authenticate?mode=signup" className={primaryLink}>
              Sign up
            </Link>
            <Link href="/authenticate" className={secondaryLink}>
              Log in
            </Link>
          </>
        )}
      </nav>
    </main>
  );
}
