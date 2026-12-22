"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

// The error prop is not used on purpose: its message can contain internal details.
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleRetry() {
    // reset() alone renders the failed server response again, so load the page from the server too.
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <div role="alert" className="space-y-2">
        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
          Something went wrong
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400">This page could not be loaded.</p>
      </div>
      <button
        type="button"
        onClick={handleRetry}
        disabled={pending}
        className="px-5 py-2 text-sm font-medium text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-700 dark:hover:bg-neutral-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:opacity-50"
      >
        {pending ? "Trying again…" : "Try again"}
      </button>
    </main>
  );
}
