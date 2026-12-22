"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function LogoutButton() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setFailed(false);
    setPending(true);

    // The client returns an error for server errors, but rejects when the server cannot be reached.
    const succeeded = await authClient.signOut().then(
      ({ error }) => !error,
      () => false
    );
    if (!succeeded) {
      setFailed(true);
      setPending(false);
      return;
    }

    // The button stays disabled until the login page is shown.
    router.push("/authenticate");
  }

  return (
    <div className="flex items-center gap-3">
      {failed && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          Could not log out. Please try again.
        </p>
      )}
      <button
        type="button"
        onClick={handleLogout}
        disabled={pending}
        className="px-3 py-1.5 text-sm text-neutral-600 dark:text-neutral-400 border border-neutral-300 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-600 disabled:opacity-50"
      >
        {pending ? "Logging out…" : "Logout"}
      </button>
    </div>
  );
}
