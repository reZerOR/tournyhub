"use client";

import { RecoveringError } from "@/components/recovering-error";

/**
 * Catches what the authenticated boundary cannot: the shell's own layout, which
 * reads the session, and the pages outside it such as sign-in.
 */
export default function RootError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main className="flex min-h-svh flex-col justify-center">
      <RecoveringError {...props} />
    </main>
  );
}
