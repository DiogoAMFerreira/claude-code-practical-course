import Link from "next/link";
import type { ComponentProps } from "react";

export default function BackLink(props: Omit<ComponentProps<typeof Link>, "href" | "children">) {
  return (
    <Link
      {...props}
      href="/dashboard"
      className="inline-flex items-center gap-1.5 mb-4 py-1 text-sm text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
    >
      <span aria-hidden="true">←</span>
      All notes
    </Link>
  );
}
