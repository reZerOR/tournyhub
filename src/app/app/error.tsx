"use client";

import { RecoveringError } from "@/components/recovering-error";

/** Catches a failure inside the authenticated shell, which stays on screen. */
export default function AppError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <RecoveringError {...props} />;
}
