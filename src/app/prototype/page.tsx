import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PrototypeBoard } from "@/features/prototype/prototype-board";

export const metadata: Metadata = {
  title: "Live Auction prototypes",
  robots: { follow: false, index: false },
};

/**
 * Throwaway comparison board for choosing Live Auction components. It runs on
 * demo data only and does not exist in a deployed build.
 */
export default function PrototypePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <PrototypeBoard />;
}
