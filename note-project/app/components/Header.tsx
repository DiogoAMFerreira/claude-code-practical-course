import { getCurrentUser } from "@/lib/session";
import Link from "next/link";
import LogoutButton from "./LogoutButton";

const authLink =
  "px-3 py-1.5 text-sm rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-600";

export default async function Header() {
  const user = await getCurrentUser();

  return (
    <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
      <Link
        href={user ? "/dashboard" : "/"}
        className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 hover:text-neutral-600 dark:hover:text-neutral-400 transition-colors"
      >
        NextNotes
      </Link>
      {user ? (
        <LogoutButton />
      ) : (
        <nav aria-label="Account" className="flex shrink-0 gap-3">
          <Link
            href="/authenticate"
            className={`${authLink} text-neutral-600 dark:text-neutral-400 border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100`}
          >
            Log in
          </Link>
          <Link
            href="/authenticate?mode=signup"
            className={`${authLink} text-white dark:text-neutral-900 border-transparent bg-neutral-900 dark:bg-neutral-100 hover:bg-neutral-700 dark:hover:bg-neutral-300`}
          >
            Sign up
          </Link>
        </nav>
      )}
    </header>
  );
}
