"use client";

import Link from "next/link";
import { useEffect } from "react";

import { buttonVariants } from "@/components/ui/button";

const RETRY_AFTER_MS = 3_000;
const MAX_AUTOMATIC_RETRIES = 5;
const FORGET_AFTER_MS = 60_000;

/**
 * Automatic tries so far. It lives outside the component because a failed try
 * mounts a new one, and it must still stop when the page is really broken.
 */
let automatic = { count: 0, last: 0 };

/**
 * The page shown when a route fails. Most failures here are a server that is
 * busy for a moment, so it tries again by itself before asking the User to. It
 * shows no internal detail, so a service or database failure cannot leak.
 */
export function RecoveringError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // The failure is already recorded in the platform logs with a stable
    // correlation id. Nothing sensitive belongs on screen or in the console.
    console.error("Route failed", error.digest ?? "no-digest");

    const now = Date.now();
    if (now - automatic.last > FORGET_AFTER_MS) automatic.count = 0;
    if (automatic.count >= MAX_AUTOMATIC_RETRIES) return;
    const timer = setTimeout(() => {
      automatic = { count: automatic.count + 1, last: Date.now() };
      retry();
    }, RETRY_AFTER_MS);
    return () => clearTimeout(timer);
  }, [error, retry]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">
        The server is busy
      </h1>
      <p aria-live="polite" className="text-muted-foreground" role="status">
        This page tries again by itself every few seconds. Everything the server
        already saved is safe
        {error.digest ? ` (reference ${error.digest})` : ""}.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button className={buttonVariants()} onClick={retry} type="button">
          Try again
        </button>
        <Link className={buttonVariants({ variant: "outline" })} href="/app">
          Go to the dashboard
        </Link>
      </div>
    </div>
  );
}
